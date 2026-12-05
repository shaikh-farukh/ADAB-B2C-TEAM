const crypto = require('crypto');
const pool = require('../db');
const { getAuthenticatedUserId } = require('./auth');

// Default TTL: 10 minutes (600,000 ms)
const DEFAULT_TTL_MS = 10 * 60 * 1000;

/**
 * Builds a user-scoped key that fits safely within idempotency_keys.key VARCHAR(255).
 */
function buildScopedIdempotencyKey(userId, rawKey) {
  const cleanKey = String(rawKey).trim();
  const safeSuffix = cleanKey.length > 200
    ? crypto.createHash('sha256').update(cleanKey).digest('hex')
    : cleanKey;
  return `${userId}:${safeSuffix}`;
}

/**
 * Creates SHA-256 fingerprint of request method, path, and sanitized body
 */
function createRequestFingerprint(req) {
  const method = req.method || 'POST';
  const url = req.originalUrl || req.url || '';
  const body = req.body || {};

  // Clone and sanitize transient / random fields if any
  const normalizedBody = { ...body };
  delete normalizedBody._t;
  delete normalizedBody.timestamp;

  const serialized = `${method}:${url}:${JSON.stringify(normalizedBody)}`;
  return crypto.createHash('sha256').update(serialized).digest('hex');
}

/**
 * PostgreSQL-backed Idempotency Middleware (scoped by user_id).
 * Intercepts requests with `x-idempotency-key` header (or body fallback).
 * Prevents double-submissions, protects in-flight execution, and replays cached responses.
 *
 * @param {Object} options
 * @param {number} [options.ttlMs=600000] - Expiration window in milliseconds
 * @param {boolean} [options.required=false] - If true, rejects requests lacking idempotency key
 */
function idempotencyMiddleware(options = {}) {
  const ttlMs = Number(options.ttlMs) > 0 ? Number(options.ttlMs) : DEFAULT_TTL_MS;
  const isRequired = Boolean(options.required);

  return async function (req, res, next) {
    try {
      // 1. Extract idempotency key from headers or request body
      const rawKey =
        req.headers['x-idempotency-key'] ||
        req.headers['idempotency-key'] ||
        (req.body && req.body.idempotency_key);

      const idempotencyKey = rawKey ? String(rawKey).trim() : null;

      if (!idempotencyKey) {
        if (isRequired) {
          return res.status(400).json({
            status: 'error',
            code: 'IDEMPOTENCY_KEY_REQUIRED',
            message: 'An "x-idempotency-key" header is required for this operation.'
          });
        }
        return next();
      }

      // 2. Scope key strictly to the authenticated user
      const userId = getAuthenticatedUserId(req);
      if (!userId) {
        return res.status(401).json({
          status: 'error',
          success: false,
          code: 'AUTH_REQUIRED',
          message: 'Authentication required to use idempotency keys.'
        });
      }

      const scopedKey = buildScopedIdempotencyKey(userId, idempotencyKey);
      const requestPath = String(req.originalUrl || req.url || '').slice(0, 255);
      const fingerprint = createRequestFingerprint(req);
      const processingBody = JSON.stringify({
        __idempotency_state: 'PROCESSING',
        __idempotency_fingerprint: fingerprint
      });

      // 3. Remove expired key if present, then atomically acquire PROCESSING lock
      await pool.query(
        `DELETE FROM idempotency_keys
         WHERE key = $1 AND user_id = $2 AND locked_until <= NOW()`,
        [scopedKey, userId]
      );

      let insertRes = await pool.query(
        `INSERT INTO idempotency_keys (key, user_id, request_path, response_status_code, response_body, locked_until)
         VALUES ($1, $2, $3, 0, $4::jsonb, NOW() + ($5 * INTERVAL '1 millisecond'))
         ON CONFLICT (key) DO NOTHING
         RETURNING id`,
        [scopedKey, userId, requestPath, processingBody, ttlMs]
      );

      if (insertRes.rows.length === 0) {
        const existingRes = await pool.query(
          `SELECT id, key, user_id, request_path, response_status_code, response_body, locked_until
           FROM idempotency_keys
           WHERE key = $1 AND user_id = $2
           LIMIT 1`,
          [scopedKey, userId]
        );

        if (existingRes.rows.length > 0) {
          const existing = existingRes.rows[0];
          const storedFingerprint =
            existing.response_body &&
            (existing.response_body.__idempotency_fingerprint || existing.response_body.fingerprint);

          // Detect payload tampering / mismatched request
          if (
            (storedFingerprint && storedFingerprint !== fingerprint) ||
            (existing.request_path && existing.request_path !== requestPath)
          ) {
            return res.status(422).json({
              status: 'error',
              code: 'IDEMPOTENCY_PAYLOAD_MISMATCH',
              message: `Idempotency key "${idempotencyKey}" was previously used with a different request payload.`
            });
          }

          // Detect in-flight concurrent execution
          if (existing.response_status_code === 0 || existing.response_status_code === 102) {
            return res.status(409).json({
              status: 'error',
              code: 'CONCURRENT_REQUEST',
              message: `A request with idempotency key "${idempotencyKey}" is currently being processed. Please wait for the initial submission to complete.`
            });
          }

          // Replay cached response
          const replayBody =
            existing.response_body && existing.response_body.__idempotency_state === 'RESOLVED'
              ? existing.response_body.body
              : existing.response_body;

          res.setHeader('x-idempotent-replay', 'true');
          res.setHeader('x-idempotency-key', idempotencyKey);
          return res.status(existing.response_status_code).json(replayBody);
        }

        // Transient race where expired/5xx row was deleted concurrently; attempt acquire once more
        insertRes = await pool.query(
          `INSERT INTO idempotency_keys (key, user_id, request_path, response_status_code, response_body, locked_until)
           VALUES ($1, $2, $3, 0, $4::jsonb, NOW() + ($5 * INTERVAL '1 millisecond'))
           ON CONFLICT (key) DO NOTHING
           RETURNING id`,
          [scopedKey, userId, requestPath, processingBody, ttlMs]
        );

        if (insertRes.rows.length === 0) {
          return res.status(409).json({
            status: 'error',
            code: 'CONCURRENT_REQUEST',
            message: `A request with idempotency key "${idempotencyKey}" is currently being processed. Please wait for the initial submission to complete.`
          });
        }
      }

      res.setHeader('x-idempotency-key', idempotencyKey);

      // 4. Intercept response completion to persist response in PostgreSQL
      const originalJson = res.json.bind(res);
      const originalSend = res.send.bind(res);

      let captured = false;

      const persistResponse = async (body) => {
        if (captured) return;
        captured = true;

        const statusCode = res.statusCode || 200;

        try {
          // Only cache non-5xx responses (don't permanently lock transient 5xx crashes)
          if (statusCode < 500) {
            let parsedBody = body;
            if (typeof body === 'string') {
              try {
                parsedBody = JSON.parse(body);
              } catch (_) {
                parsedBody = body;
              }
            }

            const storedPayload = JSON.stringify({
              __idempotency_state: 'RESOLVED',
              __idempotency_fingerprint: fingerprint,
              body: parsedBody
            });

            await pool.query(
              `UPDATE idempotency_keys
               SET response_status_code = $1,
                   response_body = $2::jsonb,
                   locked_until = NOW() + ($3 * INTERVAL '1 millisecond')
               WHERE key = $4 AND user_id = $5`,
              [statusCode, storedPayload, ttlMs, scopedKey, userId]
            );
          } else {
            await pool.query(
              `DELETE FROM idempotency_keys WHERE key = $1 AND user_id = $2`,
              [scopedKey, userId]
            );
          }
        } catch (persistErr) {
          console.error('Idempotency key persistence failed:', persistErr.message);
        }
      };

      res.json = function (data) {
        if (captured) return originalJson(data);
        persistResponse(data).finally(() => originalJson(data));
        return res;
      };

      res.send = function (data) {
        if (captured) return originalSend(data);
        persistResponse(data).finally(() => originalSend(data));
        return res;
      };

      res.on('close', () => {
        if (!captured) {
          captured = true;
          pool.query(
            `DELETE FROM idempotency_keys WHERE key = $1 AND user_id = $2 AND response_status_code = 0`,
            [scopedKey, userId]
          ).catch(() => {});
        }
      });

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

/**
 * Retrieve current idempotency record from PostgreSQL (useful for tests and inspection)
 */
async function getIdempotencyRecord(key, userId = null) {
  if (!key) return null;
  if (userId) {
    const scopedKey = buildScopedIdempotencyKey(userId, key);
    const res = await pool.query(
      `SELECT * FROM idempotency_keys WHERE key = $1 AND user_id = $2 LIMIT 1`,
      [scopedKey, userId]
    );
    return res.rows[0] || null;
  }
  const res = await pool.query(
    `SELECT * FROM idempotency_keys WHERE key = $1 LIMIT 1`,
    [String(key).trim()]
  );
  return res.rows[0] || null;
}

/**
 * Clear idempotency records from PostgreSQL (useful for tests)
 */
async function clearIdempotencyStore(userId = null) {
  if (userId) {
    await pool.query(`DELETE FROM idempotency_keys WHERE user_id = $1`, [userId]);
    return;
  }
  await pool.query(`DELETE FROM idempotency_keys`);
}

module.exports = {
  idempotencyMiddleware,
  getIdempotencyRecord,
  clearIdempotencyStore,
  createRequestFingerprint,
  buildScopedIdempotencyKey
};

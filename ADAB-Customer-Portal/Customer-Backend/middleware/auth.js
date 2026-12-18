const path = require('path');
const crypto = require('crypto');
const dotenv = require('dotenv');
const jwt = require('jsonwebtoken');

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET && process.env.JWT_SECRET.trim();
if (!JWT_SECRET) {
  throw new Error('Missing JWT_SECRET in .env: set process.env.JWT_SECRET before starting the server.');
}

const pool = require('../db');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function hashAuthToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

/**
 * Verifies that a session-bound JWT (carrying `sid`) still has an active, non-expired row in `sessions`.
 */
async function verifyActiveSession(decoded, token) {
  if (!decoded || !decoded.sid) {
    return true;
  }
  const uid = decoded.id || decoded.userId || decoded.customerId || decoded.sub;
  if (typeof uid !== 'string' || !UUID_REGEX.test(uid.trim()) || !UUID_REGEX.test(String(decoded.sid).trim())) {
    return false;
  }
  const tokenHash = hashAuthToken(token);
  const res = await pool.query(
    `SELECT id FROM sessions
     WHERE id = $1 AND user_id = $2 AND refresh_token_hash = $3 AND expires_at > NOW()
     LIMIT 1`,
    [String(decoded.sid).trim(), uid.trim(), tokenHash]
  );
  return res.rows.length > 0;
}

/**
 * Extract and verify the customer UUID from req.user / req.userId
 * or a signed Authorization: Bearer <JWT> header.
 * Never trusts x-user-id, x-customer-id, query params, or request body fields.
 */
function getAuthenticatedUserId(req) {
  if (req.userId && typeof req.userId === 'string' && UUID_REGEX.test(req.userId.trim())) {
    return req.userId.trim();
  }

  if (req.customerId && typeof req.customerId === 'string' && UUID_REGEX.test(req.customerId.trim())) {
    return req.customerId.trim();
  }

  if (req.user && typeof req.user === 'object') {
    const uid = req.user.id || req.user.userId || req.user.customerId || req.user.sub;
    if (typeof uid === 'string' && UUID_REGEX.test(uid.trim())) {
      return uid.trim();
    }
  }

  const authHeader = req.headers && req.headers['authorization'];
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7).trim();
    if (token) {
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        const tokenUserId = decoded.id || decoded.userId || decoded.customerId || decoded.sub;
        if (typeof tokenUserId === 'string' && UUID_REGEX.test(tokenUserId.trim())) {
          req.user = decoded;
          req.userId = tokenUserId.trim();
          req.customerId = tokenUserId.trim();
          return req.userId;
        }
      } catch {
        return null;
      }
    }
  }

  return null;
}

/**
 * Controller-level guard helper: returns authenticated user UUID or sends HTTP 401 and returns null.
 */
function requireAuthenticatedUser(req, res) {
  const userId = getAuthenticatedUserId(req);
  if (!userId) {
    res.status(401).json({
      status: 'error',
      success: false,
      code: 'AUTH_REQUIRED',
      message: 'Authentication required. Please log in or provide a valid access token.'
    });
    return null;
  }
  return userId;
}

/**
 * Express middleware that requires a valid signed JWT Bearer token and an active backend session.
 * Rejects missing, malformed, expired, revoked, or forged tokens with HTTP 401.
 */
async function requireAuth(req, res, next) {
  const authHeader = req.headers && req.headers['authorization'];
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      status: 'error',
      success: false,
      code: 'AUTH_REQUIRED',
      message: 'Authentication required. Please log in or provide a valid access token.'
    });
  }

  const token = authHeader.substring(7).trim();
  if (!token) {
    return res.status(401).json({
      status: 'error',
      success: false,
      code: 'AUTH_REQUIRED',
      message: 'Authentication required. Please log in or provide a valid access token.'
    });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch {
    return res.status(401).json({
      status: 'error',
      success: false,
      code: 'TOKEN_INVALID',
      message: 'Session expired or invalid. Please log in again.'
    });
  }

  const uid = decoded.id || decoded.userId || decoded.customerId || decoded.sub;
  if (typeof uid !== 'string' || !UUID_REGEX.test(uid.trim())) {
    return res.status(401).json({
      status: 'error',
      success: false,
      code: 'TOKEN_INVALID',
      message: 'Session expired or invalid. Please log in again.'
    });
  }

  try {
    const isSessionActive = await verifyActiveSession(decoded, token);
    if (!isSessionActive) {
      return res.status(401).json({
        status: 'error',
        success: false,
        code: 'TOKEN_REVOKED',
        message: 'Session has been logged out or expired. Please log in again.'
      });
    }
  } catch (err) {
    return next(err);
  }

  const validId = uid.trim();
  req.user = decoded;
  req.userId = validId;
  req.customerId = validId;
  return next();
}

/**
 * Express middleware for routes supporting both authenticated customers and guests.
 * - No Authorization header: continues as guest without setting user identity.
 * - Valid JWT + active session: sets req.user, req.userId, and req.customerId.
 * - Malformed, expired, invalid, or revoked JWT: responds HTTP 401 (never downgrades to guest).
 */
async function optionalAuth(req, res, next) {
  const authHeader = req.headers && req.headers['authorization'];
  if (authHeader === undefined || authHeader === null || (typeof authHeader === 'string' && authHeader.trim() === '')) {
    return next();
  }

  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      status: 'error',
      success: false,
      code: 'TOKEN_INVALID',
      message: 'Session expired or invalid. Please log in again.'
    });
  }

  const token = authHeader.substring(7).trim();
  if (!token) {
    return res.status(401).json({
      status: 'error',
      success: false,
      code: 'TOKEN_INVALID',
      message: 'Session expired or invalid. Please log in again.'
    });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch (err) {
    const isExpired = err && err.name === 'TokenExpiredError';
    return res.status(401).json({
      status: 'error',
      success: false,
      code: isExpired ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID',
      message: 'Session expired or invalid. Please log in again.'
    });
  }

  const uid = decoded.id || decoded.userId || decoded.customerId || decoded.sub;
  if (typeof uid !== 'string' || !UUID_REGEX.test(uid.trim())) {
    return res.status(401).json({
      status: 'error',
      success: false,
      code: 'TOKEN_INVALID',
      message: 'Session expired or invalid. Please log in again.'
    });
  }

  try {
    const isSessionActive = await verifyActiveSession(decoded, token);
    if (!isSessionActive) {
      return res.status(401).json({
        status: 'error',
        success: false,
        code: 'TOKEN_REVOKED',
        message: 'Session has been logged out or expired. Please log in again.'
      });
    }
  } catch (err) {
    return next(err);
  }

  const validId = uid.trim();
  req.user = decoded;
  req.userId = validId;
  req.customerId = validId;
  return next();
}

/**
 * Middleware factory enforcing an allowed user role/userType from the verified JWT.
 */
function requireRole(...allowedRoles) {
  const normalizedAllowed = allowedRoles.map((r) => String(r).toUpperCase());
  return (req, res, next) => {
    const role = String(req.user?.userType || req.user?.user_type || req.user?.role || '').toUpperCase();
    if (!role || !normalizedAllowed.includes(role)) {
      return res.status(403).json({
        status: 'error',
        success: false,
        code: 'FORBIDDEN',
        message: 'Access denied. You do not have permission to perform this action.'
      });
    }
    return next();
  };
}

module.exports = {
  JWT_SECRET,
  requireAuth,
  optionalAuth,
  requireRole,
  getAuthenticatedUserId,
  requireAuthenticatedUser,
  verifyActiveSession,
  hashAuthToken
};


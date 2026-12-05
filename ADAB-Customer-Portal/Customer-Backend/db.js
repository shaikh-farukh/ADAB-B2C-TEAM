const path = require('path');
const dotenv = require('dotenv');
const dns = require('dns');
const net = require('net');
const { Pool } = require('pg');

// Robust fallback DNS resolver (Cloudflare 1.1.1.1 & Google 8.8.8.8)
// Guarantees fast, reliable resolution of remote cloud databases (Neon DB) even when local Wi-Fi router DNS returns REFUSED or EAI_AGAIN
const fallbackResolver = new dns.Resolver();
fallbackResolver.setServers(['1.1.1.1', '1.0.0.1', '8.8.8.8', '8.8.4.4']);

const originalLookup = dns.lookup;
dns.lookup = (hostname, options, callback) => {
  if (typeof options === 'function') { callback = options; options = { family: 4 }; }
  else if (typeof options === 'object') { options = { ...options, family: 4 }; }
  else { options = { family: 4 }; }

  originalLookup(hostname, options, (err, address, family) => {
    if (!err && address) {
      return callback(null, address, family);
    }
    // If local DNS resolver fails or times out (EAI_AGAIN / REFUSED)
    if (hostname && (hostname.includes('neon.tech') || err?.code === 'EAI_AGAIN' || err?.code === 'ENOTFOUND')) {
      fallbackResolver.resolve4(hostname, (fallbackErr, addresses) => {
        if (!fallbackErr && addresses && addresses.length > 0) {
          if (options && options.all) {
            return callback(null, addresses.map(a => ({ address: a, family: 4 })));
          }
          return callback(null, addresses[0], 4);
        }
        return callback(err || fallbackErr, address, family);
      });
    } else {
      return callback(err, address, family);
    }
  });
};

// Load environment variables reliably from backend directory, falling back to root.
// In test mode (NODE_ENV === 'test'), only allow .env.test or TEST_DATABASE_URL / TEST_DB_*
// so automated tests NEVER mutate the shared Neon database configured in .env.
const isTestEnv = process.env.NODE_ENV === 'test';
if (isTestEnv) {
  dotenv.config({ path: path.resolve(__dirname, '.env.test'), quiet: true });
}

const explicitTestDatabaseUrl = process.env.TEST_DATABASE_URL?.trim() || (isTestEnv ? process.env.DATABASE_URL?.trim() : '');
const explicitTestDbHost = process.env.TEST_DB_HOST?.trim() || (isTestEnv ? process.env.DB_HOST?.trim() : '');
const explicitTestDbUser = process.env.TEST_DB_USER?.trim() || (isTestEnv ? process.env.DB_USER?.trim() : '');
const explicitTestDbPassword = process.env.TEST_DB_PASSWORD !== undefined
  ? process.env.TEST_DB_PASSWORD
  : (isTestEnv ? process.env.DB_PASSWORD : undefined);
const explicitTestDbName = process.env.TEST_DB_NAME?.trim() || (isTestEnv ? process.env.DB_NAME?.trim() : '');
const explicitTestDbPort = process.env.TEST_DB_PORT || (isTestEnv ? process.env.DB_PORT : undefined);

// Snapshot primary .env database config before loading .env so we can guard against accidental reuse in test mode
dotenv.config({ path: path.resolve(__dirname, '.env'), quiet: true });
dotenv.config({ quiet: true });

// Fixes slow IPv6 fallback when connecting to remote database
if (net.setDefaultAutoSelectFamilyAttemptTimeout) {
  net.setDefaultAutoSelectFamilyAttemptTimeout(1000);
}

// Determine SSL settings
function getSslConfiguration() {
  const mode = (process.env.DB_SSL_MODE || '').toLowerCase().trim();
  const dbSsl = (process.env.DB_SSL || '').toLowerCase().trim();
  const rejectUnauthorizedEnv = process.env.DB_SSL_REJECT_UNAUTHORIZED;

  if (mode === 'disable' || mode === 'false' || dbSsl === 'false' || dbSsl === 'disable') {
    return false;
  }

  // Neon DB pooler requires rejectUnauthorized: false unless a CA cert is supplied
  if (mode === 'no-verify' || rejectUnauthorizedEnv === 'false' || !process.env.DB_CA_CERT) {
    return { rejectUnauthorized: false };
  }

  const sslConfig = {
    rejectUnauthorized: true,
  };

  if (process.env.DB_CA_CERT) {
    sslConfig.ca = process.env.DB_CA_CERT;
  }

  return sslConfig;
}

const ssl = getSslConfiguration();

// Settings shared by both setups
const baseConfig = {
  family: 4,
  max: Number(process.env.DB_MAX_CONNECTIONS) || 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 30000,
  keepAlive: true,
};

let pool;

if (isTestEnv) {
  const primaryUrl = process.env.DATABASE_URL?.trim();
  const hasTestUrl = Boolean(explicitTestDatabaseUrl);
  const hasTestVars = Boolean(explicitTestDbHost && explicitTestDbUser && explicitTestDbPassword !== undefined);

  if (hasTestUrl && primaryUrl && explicitTestDatabaseUrl === primaryUrl && process.env.ALLOW_TEST_ON_PRIMARY_DB !== 'true') {
    throw new Error(
      'Refusing to run tests against primary DATABASE_URL. Configure a separate TEST_DATABASE_URL or .env.test.'
    );
  }

  if (hasTestUrl || hasTestVars) {
    const testPoolConfig = hasTestUrl
      ? {
          ...baseConfig,
          connectionString: explicitTestDatabaseUrl,
          ...(ssl !== undefined ? { ssl } : {})
        }
      : {
          ...baseConfig,
          host: explicitTestDbHost,
          user: explicitTestDbUser,
          password: explicitTestDbPassword,
          database: explicitTestDbName || 'adab_customer_test',
          port: Number(explicitTestDbPort) || 5432,
          ssl,
        };
    pool = new Pool(testPoolConfig);
    pool.on('error', (err) => {
      console.error('❌ Unexpected database error on Customer Portal test client:', err);
    });
  } else {
    const unconfiguredTestPoolError = () => new Error(
      'Test database is not configured. Set TEST_DATABASE_URL (or create Customer-Backend/.env.test) to run database integration tests without touching the shared database.'
    );
    pool = {
      isTestUnconfigured: true,
      query: async () => { throw unconfiguredTestPoolError(); },
      connect: async () => { throw unconfiguredTestPoolError(); },
      end: async () => {},
      on: () => {}
    };
  }
} else {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  const requiredDbVars = ['DB_HOST', 'DB_USER', 'DB_PASSWORD'];
  const missingDbVars = requiredDbVars.filter((key) => !process.env[key]?.trim());

  if (!databaseUrl && missingDbVars.length > 0) {
    throw new Error(
      `Missing database configuration in .env: set DATABASE_URL or provide ${missingDbVars.join(', ')}.`
    );
  }

  const poolConfig = databaseUrl
    ? {
        ...baseConfig,
        connectionString: databaseUrl,
        ...(ssl !== undefined ? { ssl } : {})
      }
    : {
        ...baseConfig,
        host: process.env.DB_HOST.trim(),
        user: process.env.DB_USER.trim(),
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME || 'neondb',
        port: Number(process.env.DB_PORT) || 5432,
        ssl,
      };

  pool = new Pool(poolConfig);

  // Test the connection at startup
  pool.query('SELECT 1')
    .then(() => console.log('✅ Customer Portal database connected successfully'))
    .catch((err) => console.error('❌ Error connecting to Customer Portal database:', err.message || err));

  pool.on('error', (err) => {
    console.error('❌ Unexpected database error on Customer Portal client:', err);
  });
}

module.exports = pool;

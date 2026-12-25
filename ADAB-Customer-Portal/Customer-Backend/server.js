const pool = require('./db');

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const dotenv = require('dotenv');
dotenv.config();

// Route imports
const catalogRoutes = require('./routes/catalog');
const customerRoutes = require('./routes/customer');
const wishlistRoutes = require('./routes/wishlist');
const authRoutes = require('./routes/authRoutes');
const cartRoutes = require('./routes/cartRoutes');
const checkoutRoutes = require('./routes/checkoutRoutes');
const orderRoutes = require('./routes/orderRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const productRoutes = require('./routes/productRoutes');
const supportRoutes = require('./routes/supportRoutes');
const rewardRoutes = require('./routes/rewardRoutes');
const returnRoutes = require('./routes/returnRoutes');
const refundRoutes = require('./routes/refundRoutes');
const webhookRoutes = require('./routes/webhookRoutes');
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('./docs/swagger');

const app = express();
const PORT = process.env.PORT || 5002;
const isProd = process.env.NODE_ENV === 'production';

// Disable weak ETags for dynamic REST APIs (prevents HTTP 304 conditional cache matches)
app.set('etag', false);

// Security HTTP headers (allow Swagger UI inline assets only on /api-docs)
app.use((req, res, next) => {
  if (req.path.startsWith('/api-docs')) {
    return helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    })(req, res, next);
  }
  return helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })(req, res, next);
});

// Restrict CORS to configured frontend origins from .env
function getAllowedCorsOrigins() {
  const raw = [
    process.env.CORS_ORIGINS,
    process.env.FRONTEND_URL,
    process.env.CLIENT_URL
  ]
    .filter(Boolean)
    .join(',');

  const configured = raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (configured.length > 0) {
    return configured;
  }

  return isProd
    ? []
    : [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'http://localhost:3000',
        'http://localhost:8081',
        'http://127.0.0.1:8081',
        'http://localhost:19006',
      ];
}

app.use(cors({
  origin(origin, callback) {
    if (!origin) {
      return callback(null, true);
    }
    const normalizedOrigin = origin.trim().replace(/\/+$/, '');
    const allowedOrigins = getAllowedCorsOrigins();
    if (allowedOrigins.includes(normalizedOrigin)) {
      return callback(null, true);
    }
    const err = new Error(`Origin ${origin} is not allowed by CORS`);
    err.status = 403;
    return callback(err);
  },
  credentials: true
}));

app.use(express.json({
  limit: '1mb',
  verify: (req, res, buf) => {
    req.rawBody = buf; // Needed for payment webhook signature verification
  }
}));
app.use(express.urlencoded({ limit: '1mb', extended: true }));

// Rate limiting on auth endpoints to mitigate OTP/login brute-forcing
const authRateLimiter = rateLimit({
  windowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT_MAX) || 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    success: false,
    code: 'RATE_LIMITED',
    message: 'Too many authentication attempts. Please try again after 15 minutes.'
  }
});

// Dynamic REST APIs Cache-Control headers
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
});

const deprecatedMount = (canonicalBase) => (req, res, next) => {
  console.warn(`[DEPRECATED] ${req.method} ${req.originalUrl}`);
  res.set('Deprecation', 'true');
  if (!res.getHeader('X-Canonical-Endpoint')) {
    res.set('X-Canonical-Endpoint', `${canonicalBase}${req.url === '/' ? '' : req.url}`);
  }
  next();
};

// API V1 Mounting (canonical) + unversioned /api aliases for backward compatibility
app.use('/api/v1/auth', authRateLimiter, authRoutes);
app.use('/api/auth', authRateLimiter, deprecatedMount('/api/v1/auth'), authRoutes);
app.use('/api/v1/catalog', catalogRoutes);
app.use('/api/catalog', deprecatedMount('/api/v1/catalog'), catalogRoutes);
app.use('/api/v1/customers', customerRoutes);
app.use('/api/customers', deprecatedMount('/api/v1/customers'), customerRoutes);
app.use('/api/v1/wishlist', deprecatedMount('/api/v1/customers/me/wishlist'), wishlistRoutes);
app.use('/api/wishlist', deprecatedMount('/api/v1/customers/me/wishlist'), wishlistRoutes);

app.use('/api/v1/cart', cartRoutes);
app.use('/api/cart', deprecatedMount('/api/v1/cart'), cartRoutes);
app.use('/api/v1/checkout', checkoutRoutes);
app.use('/api/checkout', deprecatedMount('/api/v1/checkout'), checkoutRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/orders', deprecatedMount('/api/v1/orders'), orderRoutes);
app.use('/api/v1/payments', paymentRoutes);
app.use('/api/payments', deprecatedMount('/api/v1/payments'), paymentRoutes);
app.use('/api/v1/webhooks', webhookRoutes);
app.use('/api/webhooks', deprecatedMount('/api/v1/webhooks'), webhookRoutes);
app.use('/api/v1/returns', returnRoutes);
app.use('/api/returns', deprecatedMount('/api/v1/returns'), returnRoutes);
app.use('/api/v1/refunds', refundRoutes);
app.use('/api/refunds', deprecatedMount('/api/v1/refunds'), refundRoutes);
app.use('/api/v1/reviews', reviewRoutes);
app.use('/api/reviews', deprecatedMount('/api/v1/reviews'), reviewRoutes);
app.use('/api/v1/products', deprecatedMount('/api/v1/catalog/products'), productRoutes);
app.use('/api/products', deprecatedMount('/api/v1/catalog/products'), productRoutes);
app.use('/api/v1/support', supportRoutes);
app.use('/api/support', deprecatedMount('/api/v1/support'), supportRoutes);
app.use('/api/v1/rewards', rewardRoutes);
app.use('/api/rewards', deprecatedMount('/api/v1/rewards'), rewardRoutes);

// Swagger OpenAPI 3.0 Documentation UI & JSON Endpoints
const swaggerUiOptions = {
  customCss: `
    .swagger-ui .topbar { background-color: #18753C; padding: 10px 0; }
    .swagger-ui .topbar a span { display: inline-block; font-weight: 800; color: #ffffff; }
    .swagger-ui .info .title { color: #18753C; }
    .swagger-ui .btn.authorize { background-color: #18753C; color: #ffffff; border-color: #18753C; }
    .swagger-ui .btn.authorize svg { fill: #ffffff; }
  `,
  customSiteTitle: 'ADAB Customer Portal — Interactive API Docs'
};

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument, swaggerUiOptions));
app.get('/api-docs.json', (req, res) => res.json(swaggerDocument));
app.get('/api/v1/docs/swagger.json', (req, res) => res.json(swaggerDocument));
app.get('/docs', (req, res) => res.redirect('/api-docs'));

// Health check with DB test
app.get('/api/health', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW() as db_time');
    res.json({
      status: 'ok',
      service: 'ADAB-Customer-Portal Backend',
      db_time: result.rows[0].db_time
    });
  } catch (err) {
    console.error('Health check DB error:', err.message);
    res.status(500).json({
      status: 'error',
      message: 'Database connection failed'
    });
  }
});

// 404 Handler for unknown routes
app.use((req, res) => {
  res.status(404).json({
    status: 'error',
    message: `Endpoint ${req.method} ${req.originalUrl} not found`
  });
});

// Centralized Error Handling Middleware
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  const status = err.status || 500;
  res.status(status).json({
    status: 'error',
    message: status >= 500 && isProd
      ? 'An unexpected internal server error occurred'
      : (err.message || 'An unexpected internal server error occurred')
  });
});

// Start server + graceful shutdown (only when run directly)
if (require.main === module) {
  const server = app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });

  // Keep event loop active on Windows daemon tasks
  const keepAlive = setInterval(() => {}, 60000);

  const shutdown = (signal) => {
    clearInterval(keepAlive);
    console.log(`${signal} received. Shutting down...`);
    server.close(async () => {
      await pool.end();
      console.log('Database pool closed.');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref(); // force exit after 10s
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

module.exports = app;

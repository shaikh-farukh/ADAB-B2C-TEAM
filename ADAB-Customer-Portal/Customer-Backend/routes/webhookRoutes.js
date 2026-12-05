const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { requireAuth, requireRole } = require('../middleware/auth');

// 21. POST /api/v1/webhooks/razorpay
router.post('/razorpay', paymentController.handleUniversalWebhook);

// 22. POST /api/v1/webhooks/stripe
router.post('/stripe', paymentController.handleUniversalWebhook);

// 23. POST /api/v1/webhooks/paypal
router.post('/paypal', paymentController.handleUniversalWebhook);

// 24. POST /api/v1/webhooks/payment/:provider/replay (admin-only)
router.post('/payment/:provider/replay', requireAuth, requireRole('ADMIN'), paymentController.replayWebhook);

module.exports = router;

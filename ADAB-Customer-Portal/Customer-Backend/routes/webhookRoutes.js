const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');

// 21. POST /api/v1/webhooks/razorpay
router.post('/razorpay', paymentController.handleUniversalWebhook);

// 22. POST /api/v1/webhooks/stripe
router.post('/stripe', paymentController.handleUniversalWebhook);

// 23. POST /api/v1/webhooks/paypal
router.post('/paypal', paymentController.handleUniversalWebhook);

// 24. POST /api/v1/webhooks/payment/:provider/replay
router.post('/payment/:provider/replay', paymentController.replayWebhook);

// Generic /:provider fallback
router.post('/:provider', paymentController.handleUniversalWebhook);

module.exports = router;

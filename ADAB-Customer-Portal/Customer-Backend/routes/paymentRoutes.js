const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { idempotencyMiddleware } = require('../middleware/idempotency');

// --- 1. Static and Collection Routes (MUST BE BEFORE /:id) ---
// 14. GET /api/v1/payments/providers
router.get('/providers', paymentController.getProviders);

// 15. POST /api/v1/payments/orders
router.post('/orders', idempotencyMiddleware(), paymentController.createOrder);

// Webhook endpoint (legacy / convenience)
router.post('/webhook', paymentController.handleWebhook);

// --- 2. Parameterized Routes (/:id) ---
// 16. GET /api/v1/payments/:id/status
router.get('/:id/status', paymentController.getStatus);

// 17. POST /api/v1/payments/:id/capture
router.post('/:id/capture', idempotencyMiddleware(), paymentController.capture);

// 18. POST /api/v1/payments/:id/cancel
router.post('/:id/cancel', idempotencyMiddleware(), paymentController.cancel);

// 19. POST /api/v1/payments/:id/refund
router.post('/:id/refund', idempotencyMiddleware(), paymentController.refund);

// 20. GET /api/v1/payments/:id/refunds
router.get('/:id/refunds', paymentController.getRefunds);

// Legacy Confirmation & Retry Endpoints
router.post('/:id/confirm', idempotencyMiddleware(), paymentController.confirmPayment);
router.post('/:id/retry', idempotencyMiddleware(), paymentController.retryPayment);

// GET /api/v1/payments/:id (base payment details)
router.get('/:id', paymentController.getPayment);

module.exports = router;

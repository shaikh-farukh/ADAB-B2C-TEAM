const express = require('express');
const router = express.Router();
const checkoutController = require('../controllers/checkoutController');
const { idempotencyMiddleware } = require('../middleware/idempotency');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

// --- Phase 2: Enterprise Multi-Seller Checkout & Order Locking Routes ---
router.get('/summary', checkoutController.getSummary);
router.post('/address', checkoutController.lockAddress);
router.post('/delivery-slot', checkoutController.selectDeliverySlot);
router.post('/shipping-method', checkoutController.selectShippingMethod);
router.post('/payment-method', checkoutController.selectPaymentMethod);
router.post('/validate', checkoutController.validateCheckout);
router.post('/idempotency-check', checkoutController.idempotencyCheck);

// --- Core Checkout & Legacy Endpoints ---
router.post('/preview', checkoutController.previewCheckout);
router.get('/delivery-slots', checkoutController.getDeliverySlots);
router.get('/serviceability', checkoutController.checkServiceability);
router.post('/serviceability', checkoutController.checkServiceability);
router.post('/payment-intent', idempotencyMiddleware(), checkoutController.createPaymentIntent);
router.post('/place-order', idempotencyMiddleware(), checkoutController.placeOrder);

module.exports = router;


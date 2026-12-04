const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');

// Phase 1 Enterprise Routes (must be defined before /items/:id)
// 1. GET /api/v1/cart/items: Get cart items with seller grouping
router.get('/items', cartController.getGroupedItems);

// 2. POST /api/v1/cart/items/bulk: Add or update multiple cart items atomically
router.post('/items/bulk', cartController.bulkAddItems);

// 3. POST /api/v1/cart/items/merge: Merge guest cart into authenticated cart
router.post('/items/merge', cartController.mergeGuestCartItems);

// 4. DELETE /api/v1/cart/items: Clear entire cart
router.delete('/items', cartController.clearCartItems);

// 5. POST /api/v1/cart/validate-stock: Validate stock before checkout
router.post('/validate-stock', cartController.validateStock);

// 6. POST /api/v1/cart/estimate-delivery: Estimate delivery charges per seller
router.post('/estimate-delivery', cartController.estimateDeliveryCharges);

// Baseline Cart Routes
router.get('/', cartController.getCart);
router.post('/items', cartController.addItem);
router.patch('/items/:id', cartController.updateItem);
router.delete('/items/:id', cartController.removeItem);
router.get('/summary', cartController.getCartSummary);

router.post('/validate', cartController.validateCart);

// Coupon endpoints
router.get('/coupons', cartController.getAvailableCoupons);
router.post('/coupon', cartController.applyCoupon);
router.delete('/coupon', cartController.removeCoupon);

// Session merge endpoint alias
router.post('/merge', cartController.mergeCart);

module.exports = router;

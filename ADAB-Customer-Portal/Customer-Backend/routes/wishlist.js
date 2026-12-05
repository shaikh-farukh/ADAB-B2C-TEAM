const express = require('express');
const router = express.Router();
const customerController = require('../controllers/customerController');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

const deprecatedWishlistAlias = (canonicalEndpoint) => (req, res, next) => {
  res.set('Deprecation', 'true');
  res.set('X-Canonical-Endpoint', canonicalEndpoint);
  next();
};

const ensureMatchingUserParam = (req, res, next) => {
  if (req.params.userId && req.params.userId !== req.userId) {
    return res.status(403).json({
      status: 'error',
      success: false,
      message: 'Access denied. Cannot access another customer’s wishlist.'
    });
  }
  return next();
};

// Legacy adapter routes forwarding to canonical customerController wishlist actions
router.get('/:userId', ensureMatchingUserParam, deprecatedWishlistAlias('/api/v1/customers/me/wishlist'), (req, res) => {
  customerController.getWishlist(req, res);
});

router.post('/', deprecatedWishlistAlias('/api/v1/customers/me/wishlist/items'), (req, res) => {
  if (req.body.listingId && !req.body.productId) req.body.productId = req.body.listingId;
  customerController.addWishlistItem(req, res);
});

router.delete('/', deprecatedWishlistAlias('/api/v1/customers/me/wishlist/items/:id'), (req, res) => {
  const id = req.body.itemId || req.body.listingId || req.body.productId;
  req.params.id = id;
  customerController.removeWishlistItem(req, res);
});

router.post('/items/:listingId/move-to-cart/:userId', ensureMatchingUserParam, deprecatedWishlistAlias('/api/v1/customers/me/wishlist/items/:id/move-to-cart'), (req, res) => {
  req.params.id = req.params.listingId;
  customerController.moveWishlistItemToCart(req, res);
});

module.exports = router;

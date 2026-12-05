const express = require('express');
const customerController = require('../controllers/customerController');
const orderController = require('../controllers/orderController');
const returnController = require('../controllers/returnController');
const reviewController = require('../controllers/reviewController');
const supportController = require('../controllers/supportController');
const rewardController = require('../controllers/rewardController');
const { requireAuth, requireRole } = require('../middleware/auth');
const router = express.Router();

const deprecatedCustomerAlias = (canonicalEndpoint) => (req, res, next) => {
  res.set('Deprecation', 'true');
  res.set('X-Canonical-Endpoint', canonicalEndpoint);
  next();
};

// --- 1. Customer Profile ---
router.get('/me', requireAuth, customerController.getProfile);
router.patch('/me', requireAuth, customerController.updateProfile);
router.get('/me/profile', requireAuth, customerController.getProfile);
router.patch('/me/profile', requireAuth, customerController.updateProfile);
router.post('/me/upload/sign', requireAuth, customerController.getUploadSignature);
router.post('/me/profile/avatar/sign', requireAuth, customerController.getAvatarUploadSignature);
router.post('/me/profile/avatar', requireAuth, customerController.uploadAvatar);
router.delete('/me/profile/avatar', requireAuth, customerController.removeAvatar);

// --- 2. Shopping Preferences ---
router.get('/me/preferences', requireAuth, customerController.getPreferences);
router.patch('/me/preferences', requireAuth, customerController.updatePreferences);

// --- 3. Customer Settings ---
router.get('/me/settings', requireAuth, customerController.getSettings);
router.patch('/me/settings', requireAuth, customerController.updateSettings);

// --- 4. Notification Preferences ---
router.get('/me/notification-preferences', requireAuth, customerController.getNotificationPreferences);
router.patch('/me/notification-preferences', requireAuth, customerController.updateNotificationPreferences);
router.get('/me/notifications/preferences', requireAuth, deprecatedCustomerAlias('/api/v1/customers/me/notification-preferences'), customerController.getNotificationPreferences);
router.patch('/me/notifications/preferences', requireAuth, deprecatedCustomerAlias('/api/v1/customers/me/notification-preferences'), customerController.updateNotificationPreferences);
router.patch('/me/notifications', requireAuth, deprecatedCustomerAlias('/api/v1/customers/me/notification-preferences'), customerController.updateNotificationPreferences);

// --- 5. Recently Viewed History ---
router.get('/me/recently-viewed', requireAuth, customerController.getRecentlyViewed);
router.post('/me/recently-viewed', requireAuth, customerController.recordRecentlyViewed);
router.delete('/me/recently-viewed/:id', requireAuth, customerController.removeRecentlyViewed);

// --- 6. Addresses & Serviceability (Static before Parameter) ---
router.get('/me/addresses', requireAuth, customerController.getAddresses);
router.post('/me/addresses', requireAuth, customerController.addAddress);
router.post('/me/addresses/validate', requireAuth, customerController.validateAddress);
router.get('/me/addresses/:id/serviceability', requireAuth, customerController.checkAddressServiceability);
router.get('/me/addresses/:id/map-preview', requireAuth, customerController.getAddressMapPreview);
router.patch('/me/addresses/:id', requireAuth, customerController.updateAddress);
router.delete('/me/addresses/:id', requireAuth, customerController.deleteAddress);

// --- 7. Payment Methods & Wallet ---
router.get('/me/payment-methods', requireAuth, customerController.getPaymentMethods);
router.post('/me/payment-methods', requireAuth, customerController.addPaymentMethod);
router.get('/me/payment-methods/:id', requireAuth, customerController.getPaymentMethodById);
router.patch('/me/payment-methods/:id', requireAuth, customerController.updatePaymentMethod);
router.post('/me/payment-methods/:id/default', requireAuth, customerController.setDefaultPaymentMethod);
router.delete('/me/payment-methods/:id', requireAuth, customerController.deletePaymentMethod);
router.get('/me/wallet', requireAuth, customerController.getWallet);

// --- 8. Wishlist (Bulk before Parameter) ---
router.get('/me/wishlist', requireAuth, customerController.getWishlist);
router.get('/me/wishlist/count', requireAuth, customerController.getWishlistCount);
router.post('/me/wishlist/items', requireAuth, customerController.addWishlistItem);
router.post('/me/wishlist/items/bulk', requireAuth, customerController.bulkAddWishlistItems);
router.delete('/me/wishlist/items/bulk', requireAuth, customerController.bulkRemoveWishlistItems);
router.get('/me/wishlist/items/:id', requireAuth, customerController.getWishlistItemById);
router.delete('/me/wishlist/items/:id', requireAuth, customerController.removeWishlistItem);
router.post('/me/wishlist/items/:id/move-to-cart', requireAuth, customerController.moveWishlistItemToCart);

// --- 9. Notifications (Day 4/6) ---
router.get('/me/notifications', requireAuth, customerController.getNotifications);
router.get('/me/notifications/unread-count', requireAuth, customerController.getUnreadNotificationCount);
router.patch('/me/notifications/:id/read', requireAuth, customerController.markNotificationRead);
router.post('/me/notifications/:id/read', requireAuth, customerController.markNotificationRead);
router.post('/me/notifications/read-all', requireAuth, customerController.markAllNotificationsRead);
router.patch('/me/notifications/read-all', requireAuth, customerController.markAllNotificationsRead);

// --- 10. Customer Orders (Day 4 canonical endpoints: /api/v1/customers/me/orders/*) ---
router.get('/me/orders', requireAuth, orderController.getOrders);
router.get('/me/orders/:id', requireAuth, orderController.getOrder);
router.post('/me/orders/:id/cancel', requireAuth, orderController.cancelOrder);
router.post('/me/orders/:id/reorder', requireAuth, orderController.reorderOrder);
router.get('/me/orders/:id/status-history', requireAuth, orderController.getOrderStatusHistory);
router.get('/me/orders/:id/shipments', requireAuth, orderController.getOrderShipments);
router.get('/me/orders/:id/tracking', requireAuth, orderController.getOrderTracking);
router.get('/me/orders/:id/invoice', requireAuth, orderController.getOrderInvoice);
router.patch('/me/orders/:id/status', requireAuth, requireRole('ADMIN', 'SELLER', 'STAFF'), orderController.updateOrderStatus);
router.post('/me/orders/:id/status', requireAuth, requireRole('ADMIN', 'SELLER', 'STAFF'), orderController.updateOrderStatus);

// Phase 4 Enterprise Order Endpoints
router.get('/me/orders/:id/payment', requireAuth, orderController.getOrderPayment);
router.get('/me/orders/:id/invoice/download', requireAuth, orderController.downloadInvoice);
router.post('/me/orders/:id/cancel/preview', requireAuth, orderController.cancelPreview);
router.post('/me/orders/:id/cancel/confirm', requireAuth, orderController.cancelConfirm);
router.post('/me/orders/:id/reorder/validate', requireAuth, orderController.validateReorder);
router.get('/me/orders/:id/items', requireAuth, orderController.getOrderItems);
router.get('/me/orders/:id/shipments/:shipmentId', requireAuth, orderController.getShipmentPackage);
router.get('/me/orders/:id/delivery-eta', requireAuth, orderController.getOrderDeliveryEta);

// --- 11. Returns & Refunds (Day 5 Task 1 & Phase 5 Reverse Logistics Enterprise Endpoints) ---
router.post('/me/orders/:id/return', requireAuth, returnController.createOrderReturn);
router.post('/me/orders/:id/return/eligibility', requireAuth, returnController.checkReturnEligibility);
router.post('/orders/:id/return/eligibility', requireAuth, returnController.checkReturnEligibility);

router.get('/me/returns', requireAuth, returnController.getCustomerReturns);
router.get('/me/returns/:id', requireAuth, returnController.getReturnById);
router.post('/me/returns/upload-sign', requireAuth, (req, res) => {
  req.body = { ...req.body, service: 'returns' };
  customerController.getUploadSignature(req, res);
});
router.post('/me/returns/:id/cancel', requireAuth, returnController.cancelReturn);
router.post('/me/returns/:id/cancel/confirm', requireAuth, returnController.confirmCancelReturn);
router.post('/returns/:id/cancel/confirm', requireAuth, returnController.confirmCancelReturn);

router.post('/me/returns/:id/label', requireAuth, returnController.generateReturnLabel);
router.post('/returns/:id/label', requireAuth, returnController.generateReturnLabel);

router.post('/me/returns/:id/pickup', requireAuth, returnController.scheduleReturnPickup);
router.post('/returns/:id/pickup', requireAuth, returnController.scheduleReturnPickup);

router.get('/me/returns/:id/status-history', requireAuth, returnController.getReturnStatusHistory);
router.get('/returns/:id/status-history', requireAuth, returnController.getReturnStatusHistory);

router.post('/me/returns/:id/evidence', requireAuth, returnController.uploadReturnEvidence);
router.patch('/me/returns/:id/status', requireAuth, requireRole('ADMIN', 'SELLER', 'STAFF'), returnController.updateReturnStatus);
router.post('/me/returns/:id/status', requireAuth, requireRole('ADMIN', 'SELLER', 'STAFF'), returnController.updateReturnStatus);
router.patch('/returns/:id/status', requireAuth, requireRole('ADMIN', 'SELLER', 'STAFF'), returnController.updateReturnStatus);
router.post('/returns/:id/status', requireAuth, requireRole('ADMIN', 'SELLER', 'STAFF'), returnController.updateReturnStatus);

// Refunds & Disputes
router.get('/me/refunds/summary', requireAuth, returnController.getCustomerRefundsSummary);
router.get('/refunds/summary', requireAuth, returnController.getCustomerRefundsSummary);
router.get('/me/refunds', requireAuth, returnController.getCustomerRefunds);
router.get('/me/refunds/:id', requireAuth, returnController.getRefundById);
router.get('/refunds/:id', requireAuth, returnController.getRefundById);
router.post('/me/refunds/:id/dispute', requireAuth, returnController.raiseRefundDispute);
router.post('/refunds/:id/dispute', requireAuth, returnController.raiseRefundDispute);

// --- 12. Verified Reviews (Day 5 Task 2 canonical endpoints & Phase 6 APIs 43-47) ---
router.get('/me/reviews/pending', requireAuth, reviewController.getPendingReviews);
router.get('/me/reviews', requireAuth, reviewController.getCustomerReviews);
router.post('/me/reviews/upload-sign', requireAuth, reviewController.getReviewUploadSignature);
router.post('/me/reviews/:id/media', requireAuth, reviewController.uploadReviewMedia);
router.get('/me/reviews/:id', requireAuth, reviewController.getCustomerReviewById); // API 43
router.patch('/me/reviews/:id', requireAuth, reviewController.updateReview); // API 44
router.delete('/me/reviews/:id', requireAuth, reviewController.deleteReview); // API 45
router.post('/me/reviews/:id/helpful', requireAuth, reviewController.markReviewHelpful); // API 46
router.delete('/me/reviews/:id/helpful', requireAuth, reviewController.unmarkReviewHelpful); // API 47

// --- 13. Help & Support Tickets (Day 5 Task 3 & Phase 6 API 48) ---
router.post('/me/support/upload-sign', requireAuth, (req, res) => {
  req.body = { ...req.body, service: 'support' };
  customerController.getUploadSignature(req, res);
});
router.post('/me/support/tickets', requireAuth, supportController.createTicket);
router.get('/me/support/tickets', requireAuth, supportController.getCustomerTickets);
router.get('/me/support/tickets/:id/status', requireAuth, supportController.getTicketStatusAndSla); // API 48
router.get('/me/support/tickets/:id', requireAuth, supportController.getTicketDetails);
router.post('/me/support/tickets/:id/messages', requireAuth, supportController.sendTicketMessage);
router.patch('/me/support/tickets/:id', requireAuth, supportController.updateTicketStatus);

// --- 14. Rewards Ledger (Day 5 Task 4 canonical endpoints) ---
router.get('/me/rewards', requireAuth, rewardController.getRewardsSummary);
router.get('/me/rewards/ledger', requireAuth, rewardController.getRewardsLedger);
router.post('/me/rewards/redeem', requireAuth, rewardController.redeemRewardPoints);

module.exports = router;

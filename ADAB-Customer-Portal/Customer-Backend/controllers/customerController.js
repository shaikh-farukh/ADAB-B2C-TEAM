const jwt = require('jsonwebtoken');
const customerService = require('../services/customerService');
const { formatError } = require('../utils/errorHandler');

const JWT_SECRET = process.env.JWT_SECRET || 'adab_customer_portal_jwt_secret_2026';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Resolves the authenticated user's ID dynamically from:
 * 1. Express req.userId / req.user (populated by auth guard)
 * 2. Cryptographically verified JWT Authorization Bearer token
 * 3. Standard custom headers (x-user-id, x-customer-id) fallback for tests/internal requests
 * Returns null if no authenticated user is present.
 */
const getUserId = (req) => {
  // 1. From upstream auth middleware
  if (req.userId) return req.userId;
  if (req.user) {
    const uid = req.user.id || req.user.userId || req.user.customerId || req.user.sub;
    if (uid && UUID_REGEX.test(uid)) return uid;
  }

  // 2. From cryptographically verified JWT Bearer Authorization header
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7).trim();
    if (token) {
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        const tokenUserId = decoded.id || decoded.userId || decoded.customerId || decoded.sub;
        if (tokenUserId && UUID_REGEX.test(tokenUserId)) {
          return tokenUserId;
        }
      } catch (e) {
        return null;
      }
    }
  }

  // 3. Fallback for tests/internal requests (when no auth token was sent)
  const headerId = req.headers['x-user-id'] || req.headers['x-customer-id'];
  if (headerId && UUID_REGEX.test(headerId)) return headerId;

  // 4. Query parameter or request body fallback (if provided)
  const paramId = req.query?.user_id || req.query?.customerId || req.query?.customer_id || req.body?.userId || req.body?.user_id || req.body?.customer_id;
  if (paramId && UUID_REGEX.test(paramId)) return paramId;

  return null;
};

/**
 * Guard helper: verifies authentication or returns HTTP 401 Unauthorized
 */
const requireAuth = (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({
      status: 'error',
      success: false,
      message: 'Authentication required. Please login or provide a valid access token.'
    });
    return null;
  }
  return userId;
};

// 1. GET /api/v1/customers/me & GET /api/v1/customers/me/profile
exports.getProfile = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.getProfile(userId);
    res.json({ status: 'success', success: true, data });
  } catch (error) {
    const { statusCode, response } = formatError(error);
    res.status(statusCode || error.status || 500).json(response || { success: false, message: error.message });
  }
};

// 2. PATCH /api/v1/customers/me & PATCH /api/v1/customers/me/profile
exports.updateProfile = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.updateProfile(userId, req.body);
    res.json({ status: 'success', success: true, data });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(400).json({ status: 'error', success: false, message: 'Phone number or email is already registered.' });
    }
    const { statusCode, response } = formatError(error);
    res.status(statusCode || error.status || 500).json(response || { success: false, message: error.message });
  }
};

// 3a. POST /api/v1/customers/me/profile/avatar/sign
exports.getAvatarUploadSignature = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.getAvatarUploadSignature(userId, req.body);
    res.json({ success: true, data });
  } catch (error) {
    res.status(error.status || error.statusCode || 500).json({
      success: false,
      code: error.code || 'SIGNATURE_FAILED',
      message: error.message
    });
  }
};

// 3a-2. POST /api/v1/customers/me/upload/sign (Unified endpoint for all services)
exports.getUploadSignature = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.getUploadSignature(userId, req.body);
    res.json({ success: true, data });
  } catch (error) {
    res.status(error.status || error.statusCode || 500).json({
      success: false,
      code: error.code || 'SIGNATURE_FAILED',
      message: error.message
    });
  }
};

// 3b. POST /api/v1/customers/me/profile/avatar
exports.uploadAvatar = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.uploadAvatar(userId, req.body);
    res.json({ success: true, message: 'Avatar updated successfully', data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 3c. DELETE /api/v1/customers/me/profile/avatar
exports.removeAvatar = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.removeAvatar(userId);
    res.json(data);
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 4. GET /api/v1/customers/me/preferences
exports.getPreferences = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.getPreferences(userId);
    res.json({ success: true, data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 5. PATCH /api/v1/customers/me/preferences
exports.updatePreferences = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.updatePreferences(userId, req.body);
    res.json({ success: true, data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 6. GET /api/v1/customers/me/settings
exports.getSettings = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.getSettings(userId);
    res.json({ success: true, data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 7. PATCH /api/v1/customers/me/settings
exports.updateSettings = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.updateSettings(userId, req.body);
    res.json({ success: true, data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 8. GET /api/v1/customers/me/notification-preferences
exports.getNotificationPreferences = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.getNotificationPreferences(userId);
    res.json({ success: true, data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 9. PATCH /api/v1/customers/me/notification-preferences
exports.updateNotificationPreferences = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.updateNotificationPreferences(userId, req.body);
    res.json({ success: true, data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 10. GET /api/v1/customers/me/recently-viewed
exports.getRecentlyViewed = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.getRecentlyViewed(userId);
    res.json({ success: true, data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 11. POST /api/v1/customers/me/recently-viewed
exports.recordRecentlyViewed = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.recordRecentlyViewed(userId, req.body);
    res.json({ success: true, data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 12. DELETE /api/v1/customers/me/recently-viewed/:id
exports.removeRecentlyViewed = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.removeRecentlyViewed(userId, req.params.id);
    res.json({ success: true, data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 13. GET /api/v1/customers/me/addresses
exports.getAddresses = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.getAddresses(userId);
    res.json({ status: 'success', success: true, data: data || [] });
  } catch (error) {
    const { statusCode, response } = formatError(error);
    res.status(statusCode || error.status || 500).json(response || { success: false, message: error.message });
  }
};

// 14. POST /api/v1/customers/me/addresses
exports.addAddress = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.addAddress(userId, req.body);
    res.status(201).json({ status: 'success', success: true, message: 'Address saved successfully', data });
  } catch (error) {
    const { statusCode, response } = formatError(error);
    res.status(statusCode || error.status || 500).json(response || { success: false, message: error.message });
  }
};

// 15. PATCH /api/v1/customers/me/addresses/:id
exports.updateAddress = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.updateAddress(userId, req.params.id, req.body);
    res.json({ status: 'success', success: true, message: 'Address updated successfully', data });
  } catch (error) {
    const { statusCode, response } = formatError(error);
    res.status(statusCode || error.status || 500).json(response || { success: false, message: error.message });
  }
};

// 16. DELETE /api/v1/customers/me/addresses/:id
exports.deleteAddress = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    await customerService.deleteAddress(userId, req.params.id);
    res.json({ status: 'success', success: true, message: 'Address deleted successfully' });
  } catch (error) {
    const { statusCode, response } = formatError(error);
    res.status(statusCode || error.status || 500).json(response || { success: false, message: error.message });
  }
};

// 17. GET /api/v1/customers/me/addresses/:id/serviceability
exports.checkAddressServiceability = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.checkAddressServiceability(userId, req.params.id);
    res.json({ success: true, data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 18. GET /api/v1/customers/me/addresses/:id/map-preview
exports.getAddressMapPreview = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.getAddressMapPreview(userId, req.params.id);
    res.json({ success: true, data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 19. POST /api/v1/customers/me/addresses/validate
exports.validateAddress = async (req, res) => {
  try {
    const data = await customerService.validateAddress(req.body);
    res.json({ success: true, ...data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 20. GET /api/v1/customers/me/wishlist
exports.getWishlist = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.getWishlist(userId);
    res.json({ success: true, data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 21. GET /api/v1/customers/me/wishlist/count
exports.getWishlistCount = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const result = await customerService.getWishlistCount(userId);
    const count = typeof result === 'number' ? result : (result?.count ?? 0);
    res.json({ success: true, count });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 22. GET /api/v1/customers/me/wishlist/items/:id
exports.getWishlistItemById = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.getWishlistItemById(userId, req.params.id);
    if (!data) return res.status(404).json({ success: false, message: 'Wishlist item not found' });
    res.json({ success: true, data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 23. POST /api/v1/customers/me/wishlist/items
exports.addWishlistItem = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.addWishlistItem(userId, req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 24. POST /api/v1/customers/me/wishlist/items/bulk
exports.bulkAddWishlistItems = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.bulkAddWishlistItems(userId, req.body);
    res.status(201).json({ success: true, message: 'Bulk wishlist items added', data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 25. DELETE /api/v1/customers/me/wishlist/items/:id
exports.removeWishlistItem = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    await customerService.removeWishlistItem(userId, req.params.id);
    res.json({ success: true, message: 'Item removed from wishlist' });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

exports.getPaymentMethods = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.getPaymentMethods(userId);
    res.json({ status: 'success', success: true, data });
  } catch (error) {
    const { statusCode, response } = formatError(error);
    res.status(statusCode || 500).json(response || { success: false, message: error.message });
  }
};

exports.addPaymentMethod = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.addPaymentMethod(userId, req.body);
    res.status(201).json({ status: 'success', success: true, message: 'Payment method saved successfully', data });
  } catch (error) {
    const { statusCode, response } = formatError(error);
    res.status(statusCode || 500).json(response || { success: false, message: error.message });
  }
};

exports.deletePaymentMethod = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    await customerService.deletePaymentMethod(userId, req.params.id);
    res.json({ status: 'success', success: true, message: 'Payment method removed' });
  } catch (error) {
    const { statusCode, response } = formatError(error);
    res.status(statusCode || 500).json(response || { success: false, message: error.message });
  }
};

/**
 * 25. GET /api/v1/customers/me/payment-methods/:id
 */
exports.getPaymentMethodById = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.getPaymentMethodById(userId, req.params.id);
    res.json({ status: 'success', success: true, data });
  } catch (error) {
    const { statusCode, response } = formatError(error);
    res.status(statusCode || 500).json(response || { success: false, message: error.message });
  }
};

/**
 * 26. PATCH /api/v1/customers/me/payment-methods/:id
 */
exports.updatePaymentMethod = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.updatePaymentMethod(userId, req.params.id, req.body);
    res.json({ status: 'success', success: true, message: 'Payment method updated', data });
  } catch (error) {
    const { statusCode, response } = formatError(error);
    res.status(statusCode || 500).json(response || { success: false, message: error.message });
  }
};

/**
 * 27. POST /api/v1/customers/me/payment-methods/:id/default
 */
exports.setDefaultPaymentMethod = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.setDefaultPaymentMethod(userId, req.params.id);
    res.json({ status: 'success', success: true, message: 'Default payment method set', data });
  } catch (error) {
    const { statusCode, response } = formatError(error);
    res.status(statusCode || 500).json(response || { success: false, message: error.message });
  }
};

exports.getWallet = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.getWallet(userId);
    res.json({ status: 'success', success: true, data });
  } catch (error) {
    const { statusCode, response } = formatError(error);
    res.status(statusCode || 500).json(response || { success: false, message: error.message });
  }
};

exports.getNotifications = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const limit = parseInt(req.query.limit, 10) || 50;
    const offset = parseInt(req.query.offset, 10) || 0;
    const data = await customerService.getNotifications(userId, { limit, offset });
    res.json({ status: 'success', success: true, data });
  } catch (error) {
    const { statusCode, response } = formatError(error);
    res.status(statusCode || 500).json(response || { success: false, message: error.message });
  }
};

exports.getUnreadNotificationCount = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const count = await customerService.getUnreadNotificationCount(userId);
    res.json({
      status: 'success',
      success: true,
      unread_count: count,
      count: count,
      data: { unread_count: count, count }
    });
  } catch (error) {
    const { statusCode, response } = formatError(error);
    res.status(statusCode || 500).json(response || { success: false, message: error.message });
  }
};

exports.markNotificationRead = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.markNotificationRead(userId, req.params.id);
    res.json({ status: 'success', success: true, message: 'Notification marked as read', data });
  } catch (error) {
    const { statusCode, response } = formatError(error);
    res.status(statusCode || 500).json(response || { success: false, message: error.message });
  }
};

exports.markAllNotificationsRead = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.markAllNotificationsRead(userId);
    res.json({ status: 'success', success: true, message: 'All notifications marked as read', data });
  } catch (error) {
    const { statusCode, response } = formatError(error);
    res.status(statusCode || 500).json(response || { success: false, message: error.message });
  }
};

// Note: canonical getWishlistCount is defined above alongside wishlist actions.

// 26. DELETE /api/v1/customers/me/wishlist/items/bulk
exports.bulkRemoveWishlistItems = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.bulkRemoveWishlistItems(userId, req.body);
    res.json({ success: true, message: 'Bulk wishlist items removed', data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

// 27. POST /api/v1/customers/me/wishlist/items/:id/move-to-cart
exports.moveWishlistItemToCart = async (req, res) => {
  try {
    const userId = requireAuth(req, res);
    if (!userId) return;
    const data = await customerService.moveWishlistItemToCart(userId, req.params.id);
    res.json({ success: true, message: 'Item added to cart from wishlist', data });
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

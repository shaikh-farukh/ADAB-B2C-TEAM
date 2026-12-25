import axios from 'axios';
import { apiRequest, resolveBackendOrigin } from '../api/client';
import { getOrCreateSessionToken, isValidUuid } from './storage';

export function generateIdempotencyKey(prefix = 'idem') {
  const ts = Date.now();
  const rand = Math.random().toString(36).substring(2, 10);
  const entropy = Math.random().toString(36).substring(2, 6);
  return `${prefix}_${ts}_${rand}_${entropy}`;
}

export const HealthAPI = {
  check: async () => {
    const res = await axios.get(`${resolveBackendOrigin()}/api/health`, {
      timeout: 5000,
    });
    return res.data;
  },
};

export const CatalogAPI = {
  getSellers: (params = {}) => apiRequest('/catalog/sellers', { params }),
  getSellerById: (id, params = {}) =>
    apiRequest(`/catalog/sellers/${id}`, { params }),
  getPopularSearches: () => apiRequest('/catalog/search/popular'),
  getSearchSuggestions: (q) =>
    apiRequest('/catalog/search/suggestions', { params: { q } }),
  getSearchFilters: (q = '') =>
    apiRequest('/catalog/search/filters', { params: q ? { q } : {} }),
  searchProducts: (params = {}) => apiRequest('/catalog/search', { params }),
  recordSearchFeedback: (payload) =>
    apiRequest('/catalog/search/feedback', { method: 'POST', body: payload }),
  getFilters: () => apiRequest('/catalog/filters'),
  getCategories: () => apiRequest('/catalog/categories'),
  getCategoryTree: () => apiRequest('/catalog/categories/tree'),
  getBanners: () => apiRequest('/catalog/banners'),
  getBrands: () => apiRequest('/catalog/brands'),
  getBrandProducts: (slug) =>
    apiRequest(`/catalog/brands/${encodeURIComponent(slug)}/products`),
  getDeals: (params = {}) => apiRequest('/catalog/deals', { params }),
  getDealCategories: () => apiRequest('/catalog/deals/categories'),
  getDealById: (id) => apiRequest(`/catalog/deals/${id}`),
  getPromotions: () => apiRequest('/catalog/promotions'),
  getRecommended: () => apiRequest('/catalog/recommended'),
  getHome: (params = {}) => apiRequest('/catalog/home', { params }),
  getProducts: (params = {}) => apiRequest('/catalog/products', { params }),
  getProductById: (id) => apiRequest(`/catalog/products/${id}`),
  getProductSellers: (id) => apiRequest(`/catalog/products/${id}/sellers`),
  getRelatedProducts: (id) => apiRequest(`/catalog/products/${id}/related`),
  getFrequentlyBoughtTogether: (id) =>
    apiRequest(`/catalog/products/${id}/frequently-bought-together`),
};

export const CartAPI = {
  getCart: () => apiRequest('/cart'),
  getCoupons: () => apiRequest('/cart/coupons'),
  addItem: (listingId, quantity = 1) =>
    apiRequest('/cart/items', {
      method: 'POST',
      body: { listing_id: listingId, quantity },
    }),
  updateItem: (itemId, delta) =>
    apiRequest(`/cart/items/${itemId}`, {
      method: 'PATCH',
      body: { delta },
    }),
  removeItem: (itemId) =>
    apiRequest(`/cart/items/${itemId}`, {
      method: 'DELETE',
    }),
  clearCart: () =>
    apiRequest('/cart/items', {
      method: 'DELETE',
    }),
  applyCoupon: (couponCode) =>
    apiRequest('/cart/coupon', {
      method: 'POST',
      body: { coupon_code: couponCode },
    }),
  removeCoupon: () =>
    apiRequest('/cart/coupon', {
      method: 'DELETE',
    }),
  validateCart: (payload = {}) =>
    apiRequest('/cart/validate', {
      method: 'POST',
      body: payload,
    }),
  estimateDelivery: (pincode, deliverySpeed = 'STANDARD') =>
    apiRequest('/cart/estimate-delivery', {
      method: 'POST',
      body: { pincode, delivery_speed: deliverySpeed },
    }),
  mergeCartItems: (customerId, guestSessionToken) =>
    apiRequest('/cart/items/merge', {
      method: 'POST',
      body: { customer_id: customerId, guest_session_token: guestSessionToken },
    }),
};

export const WishlistAPI = {
  getWishlist: () => apiRequest('/customers/me/wishlist'),
  addItem: (listingId) =>
    apiRequest('/customers/me/wishlist/items', {
      method: 'POST',
      body: { productId: listingId, listingId, listing_id: listingId },
    }),
  removeItem: (listingId) =>
    apiRequest(`/customers/me/wishlist/items/${listingId}`, {
      method: 'DELETE',
    }),
  moveToCart: (listingId) =>
    apiRequest(`/customers/me/wishlist/items/${listingId}/move-to-cart`, {
      method: 'POST',
    }),
};

export const CheckoutAPI = {
  preview: (deliverySpeed = 'EXPRESS_30M', couponCode = null) =>
    apiRequest('/checkout/preview', {
      method: 'POST',
      body: { delivery_speed: deliverySpeed, coupon_code: couponCode },
    }),
  checkServiceability: (payload = {}) =>
    apiRequest('/checkout/serviceability', {
      method: 'POST',
      body: payload,
    }),
  getDeliverySlots: (params = {}) =>
    apiRequest('/checkout/delivery-slots', { params }),
  placeOrder: (orderPayload = {}, idempotencyKey = null) => {
    const key =
      idempotencyKey ||
      orderPayload?.idempotency_key ||
      generateIdempotencyKey('ord');
    return apiRequest('/checkout/place-order', {
      method: 'POST',
      headers: { 'x-idempotency-key': key },
      body: { ...orderPayload, idempotency_key: key },
    });
  },
};

export const PaymentAPI = {
  getProviders: () => apiRequest('/payments/providers'),
  confirm: (paymentId, payload = {}, idempotencyKey = null) => {
    const key =
      idempotencyKey ||
      payload?.idempotency_key ||
      generateIdempotencyKey('conf');
    return apiRequest(`/payments/${paymentId}/confirm`, {
      method: 'POST',
      headers: { 'x-idempotency-key': key },
      body: payload,
    });
  },
  retry: (paymentId, payload = {}) =>
    apiRequest(`/payments/${paymentId}/retry`, {
      method: 'POST',
      headers: { 'x-idempotency-key': generateIdempotencyKey('retry') },
      body: payload,
    }),
};

export const RewardAPI = {
  getRewardsSummary: () => apiRequest('/customers/me/rewards'),
  getLedger: (params = {}) =>
    apiRequest('/customers/me/rewards/ledger', { params }),
};

export const OrderAPI = {
  getOrders: (userId) => {
    const validId = userId && isValidUuid(String(userId)) ? String(userId) : null;
    return apiRequest(
      validId ? `/customers/me/orders?customer_id=${validId}` : '/customers/me/orders'
    );
  },
  getOrderById: (orderId) => apiRequest(`/customers/me/orders/${orderId}`),
  getTracking: (orderId) => apiRequest(`/customers/me/orders/${orderId}/tracking`),
  getStatusHistory: (orderId) =>
    apiRequest(`/customers/me/orders/${orderId}/status-history`),
  getDeliveryEta: (orderId) =>
    apiRequest(`/customers/me/orders/${orderId}/delivery-eta`),
  getOrderItems: (orderId) =>
    apiRequest(`/customers/me/orders/${orderId}/items`),
  getOrderPayment: (orderId) =>
    apiRequest(`/customers/me/orders/${orderId}/payment`),
  getInvoice: (orderId) => apiRequest(`/customers/me/orders/${orderId}/invoice`),
  downloadInvoice: (orderId) =>
    apiRequest(`/customers/me/orders/${orderId}/invoice/download`),
  cancelOrder: (orderId, reason) =>
    apiRequest(`/customers/me/orders/${orderId}/cancel`, {
      method: 'POST',
      body: { reason },
    }),
  cancelPreview: (orderId, payload = {}) =>
    apiRequest(`/customers/me/orders/${orderId}/cancel/preview`, {
      method: 'POST',
      body: payload,
    }),
  cancelConfirm: (orderId, payload = {}) =>
    apiRequest(`/customers/me/orders/${orderId}/cancel/confirm`, {
      method: 'POST',
      body: payload,
    }),
  validateReorder: (orderId) =>
    apiRequest(`/customers/me/orders/${orderId}/reorder/validate`, {
      method: 'POST',
    }),
  reorder: (orderId) =>
    apiRequest(`/customers/me/orders/${orderId}/reorder`, {
      method: 'POST',
    }),
};

export const CustomerAPI = {
  getProfile: () => apiRequest('/customers/me'),
  updateProfile: (payload) =>
    apiRequest('/customers/me', {
      method: 'PATCH',
      body: payload,
    }),
  getAddresses: () => apiRequest('/customers/me/addresses'),
  addAddress: (payload) =>
    apiRequest('/customers/me/addresses', {
      method: 'POST',
      body: payload,
    }),
  updateAddress: (addressId, payload) =>
    apiRequest(`/customers/me/addresses/${addressId}`, {
      method: 'PATCH',
      body: payload,
    }),
  deleteAddress: (addressId) =>
    apiRequest(`/customers/me/addresses/${addressId}`, {
      method: 'DELETE',
    }),
  checkAddressServiceability: (addressId) =>
    apiRequest(`/customers/me/addresses/${addressId}/serviceability`),
  getPaymentMethods: () => apiRequest('/customers/me/payment-methods'),
  addPaymentMethod: (payload) =>
    apiRequest('/customers/me/payment-methods', {
      method: 'POST',
      body: payload,
    }),
  deletePaymentMethod: (id) =>
    apiRequest(`/customers/me/payment-methods/${id}`, {
      method: 'DELETE',
    }),
  setDefaultPaymentMethod: (id) =>
    apiRequest(`/customers/me/payment-methods/${id}/default`, {
      method: 'POST',
    }),
  getWallet: () => apiRequest('/customers/me/wallet'),
  getNotifications: () => apiRequest('/customers/me/notifications'),
  getUnreadNotificationCount: () =>
    apiRequest('/customers/me/notifications/unread-count'),
  markNotificationRead: (id) =>
    apiRequest(`/customers/me/notifications/${id}/read`, {
      method: 'PATCH',
    }),
  markAllNotificationsRead: () =>
    apiRequest('/customers/me/notifications/read-all', {
      method: 'POST',
    }),
  getNotificationPreferences: () =>
    apiRequest('/customers/me/notification-preferences'),
  updateNotificationPreferences: (payload) =>
    apiRequest('/customers/me/notification-preferences', {
      method: 'PATCH',
      body: payload,
    }),
  getRecentlyViewed: () => apiRequest('/customers/me/recently-viewed'),
  recordRecentlyViewed: (productId) =>
    apiRequest('/customers/me/recently-viewed', {
      method: 'POST',
      body: { productId },
    }),
  markReviewHelpful: (reviewId) =>
    apiRequest(`/customers/me/reviews/${reviewId}/helpful`, {
      method: 'POST',
    }),
};

export const ReturnAPI = {
  getReturns: () => apiRequest('/customers/me/returns'),
  getRefunds: () => apiRequest('/customers/me/refunds'),
  getRefundsSummary: () => apiRequest('/customers/me/refunds/summary'),
};

export const SupportAPI = {
  getTickets: (params = {}) =>
    apiRequest('/customers/me/support/tickets', { params }),
  createTicket: (payload) =>
    apiRequest('/customers/me/support/tickets', {
      method: 'POST',
      body: payload,
    }),
  sendMessage: (ticketId, payload) =>
    apiRequest(`/customers/me/support/tickets/${ticketId}/messages`, {
      method: 'POST',
      body: payload,
    }),
};

export const AuthAPI = {
  login: async (email, password, sessionToken = null) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: {
        email,
        password,
        session_token: sessionToken || (await getOrCreateSessionToken()),
      },
    }),
  sendLoginOtp: (email) =>
    apiRequest('/auth/send-login-otp', {
      method: 'POST',
      body: { email },
    }),
  verifyLoginOtp: async (email, otp, sessionToken = null) =>
    apiRequest('/auth/verify-login-otp', {
      method: 'POST',
      body: {
        email,
        otp,
        session_token: sessionToken || (await getOrCreateSessionToken()),
      },
    }),
  register: async (userData, sessionToken = null) =>
    apiRequest('/auth/register', {
      method: 'POST',
      body: {
        ...userData,
        session_token: sessionToken || (await getOrCreateSessionToken()),
      },
    }),
  sendRegistrationOtp: (email, phone, fullName) =>
    apiRequest('/auth/send-registration-otp', {
      method: 'POST',
      body: { email, phone, full_name: fullName },
    }),
  verifyRegistrationOtp: (email, otp) =>
    apiRequest('/auth/verify-registration-otp', {
      method: 'POST',
      body: { email, otp },
    }),
  forgotPassword: (email) =>
    apiRequest('/auth/forgot-password', {
      method: 'POST',
      body: { email },
    }),
  resetPassword: (email, otp, newPassword) =>
    apiRequest('/auth/reset-password', {
      method: 'POST',
      body: { email, otp, new_password: newPassword },
    }),
};

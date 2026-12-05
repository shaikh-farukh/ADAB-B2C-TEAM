/**
 * API client for ADAB Customer Portal
 * Connects to Customer-Backend on port 5002
 */

import axios from 'axios';
import api from '../api/api';

const API_BASE_URL = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) || '/api/v1';

// Get or initialize persistent session token for guest/logged-in cart
export function getSessionToken() {
  let token = localStorage.getItem('adab_session_token');
  if (!token) {
    token = 'session_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
    localStorage.setItem('adab_session_token', token);
  }
  return token;
}

// Reset and rotate session token (e.g. on user logout to prevent session fixation / cart bleeding)
export function resetSessionToken() {
  const token = 'session_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
  try {
    localStorage.setItem('adab_session_token', token);
  } catch {
    // Ignore storage errors
  }
  return token;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Dynamically extracts the authenticated user ID from localStorage or JWT
export function getCurrentUserId() {
  let userId = localStorage.getItem('userId') ||
               localStorage.getItem('user_id') ||
               localStorage.getItem('adab_user_id');

  if (!userId) {
    try {
      const rawUser = localStorage.getItem('user') || localStorage.getItem('adab_user');
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        userId = parsed.id || parsed.userId || parsed._id;
      }
    } catch {
      // Ignore JSON parse errors
    }
  }

  // Fallback: decode JWT payload if present
  if (!userId) {
    const token = localStorage.getItem('token') ||
                  localStorage.getItem('access_token') ||
                  localStorage.getItem('adab_token') ||
                  localStorage.getItem('jwt');
    if (token && token.includes('.')) {
      try {
        const payloadBase64 = token.split('.')[1];
        const decoded = JSON.parse(atob(payloadBase64));
        userId = decoded.id || decoded.userId || decoded.customerId || decoded.sub;
      } catch {
        // Ignore JWT decode errors
      }
    }
  }

  // If userId is not a valid UUID (e.g. legacy mock "1"), clear and ignore it
  if (userId && !UUID_REGEX.test(userId)) {
    if (userId === '1' || userId === 'user-1') {
      localStorage.removeItem('userId');
      localStorage.removeItem('user_id');
      localStorage.removeItem('adab_user_id');
    }
    return null;
  }

  return userId || null;
}

// Dynamically prepares auth headers for live requests
export function getAuthHeaders() {
  const token = localStorage.getItem('adab_auth_token') ||
                localStorage.getItem('token') ||
                localStorage.getItem('access_token') ||
                localStorage.getItem('adab_token') ||
                localStorage.getItem('jwt');

  const userId = getCurrentUserId();
  const headers = {};

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (userId) {
    headers['x-user-id'] = userId;
    headers['x-customer-id'] = userId;
  }

  try {
    const rawAddress = localStorage.getItem('adab_selected_address') || localStorage.getItem('selectedAddress');
    if (rawAddress) {
      const address = typeof rawAddress === 'string' ? JSON.parse(rawAddress) : rawAddress;
      if (address) {
        if (address.latitude) headers['x-customer-latitude'] = String(address.latitude);
        if (address.longitude) headers['x-customer-longitude'] = String(address.longitude);
        if (address.pincode || address.postal_code || address.zip) {
          headers['x-customer-pincode'] = String(address.pincode || address.postal_code || address.zip);
        }
        if (address.city) headers['x-customer-city'] = String(address.city);
      }
    }
  } catch {
    // Ignore JSON parse errors
  }

  return headers;
}

export async function apiRequest(endpoint, options = {}) {
  const method = options.method || 'GET';
  const body = options.body ? (typeof options.body === 'string' ? JSON.parse(options.body) : options.body) : undefined;

  try {
    const response = await api.request({
      url: endpoint,
      method,
      headers: options.headers || {},
      data: body,
      params: options.params,
      skipCache: options.skipCache
    });
    return response.data;
  } catch (error) {
    const err = new Error(error.response?.data?.message || error.message || 'API request failed');
    err.status = error.response?.status;
    err.code = error.response?.data?.code || (error.response?.data?.data && error.response?.data?.data.coupon_status);
    err.details = error.response?.data?.data;
    throw err;
  }
}

// Cart APIs (Baseline & Phase 1 Enterprise Expansion)
export const CartAPI = {
  getCart: () => apiRequest('/cart'),
  getCoupons: () => apiRequest('/cart/coupons'),
  addItem: (listingId, quantity = 1) =>
    apiRequest('/cart/items', {
      method: 'POST',
      body: JSON.stringify({ listing_id: listingId, quantity })
    }),
  updateItem: (itemId, delta) =>
    apiRequest(`/cart/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify({ delta })
    }),
  removeItem: (itemId) =>
    apiRequest(`/cart/items/${itemId}`, {
      method: 'DELETE'
    }),
  getSummary: () => apiRequest('/cart/summary'),
  applyCoupon: (couponCode) =>
    apiRequest('/cart/coupon', {
      method: 'POST',
      body: JSON.stringify({ coupon_code: couponCode })
    }),
  removeCoupon: () =>
    apiRequest('/cart/coupon', {
      method: 'DELETE'
    }),
  validateCart: (payload = {}) =>
    apiRequest('/cart/validate', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  mergeCart: (customerId, sessionToken) =>
    apiRequest('/cart/merge', {
      method: 'POST',
      body: JSON.stringify({ customer_id: customerId, session_token: sessionToken })
    }),

  // Phase 1 Enterprise Additions
  // 1. GET /api/v1/cart/items - Grouped by Seller with delivery thresholds
  getItems: () => apiRequest('/cart/items'),

  // 2. POST /api/v1/cart/items/bulk - Atomic bulk add/update
  bulkAddItems: (items) =>
    apiRequest('/cart/items/bulk', {
      method: 'POST',
      body: JSON.stringify({ items })
    }),

  // 3. POST /api/v1/cart/items/merge - Merge guest cart into customer account
  mergeCartItems: (customerId, sessionToken) =>
    apiRequest('/cart/items/merge', {
      method: 'POST',
      body: JSON.stringify({ customer_id: customerId, guest_session_token: sessionToken })
    }),

  // 4. DELETE /api/v1/cart/items - Clear entire cart
  clearCart: () =>
    apiRequest('/cart/items', {
      method: 'DELETE'
    }),

  // 5. POST /api/v1/cart/validate-stock - Pre-checkout real-time warehouse inventory check
  validateStock: (payload = {}) =>
    apiRequest('/cart/validate-stock', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  // 6. POST /api/v1/cart/estimate-delivery - Dynamic pincode delivery fee calculation
  estimateDelivery: (pincode, deliverySpeed = 'STANDARD') =>
    apiRequest('/cart/estimate-delivery', {
      method: 'POST',
      body: JSON.stringify({ pincode, delivery_speed: deliverySpeed })
    })
};

// Checkout & Orders APIs (Phase 2 Multi-Seller Expansion)
export const CheckoutAPI = {
  getSummary: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/checkout/summary${query ? `?${query}` : ''}`);
  },
  lockAddress: (payload = {}) =>
    apiRequest('/checkout/address', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  selectDeliverySlot: (payload = {}) =>
    apiRequest('/checkout/delivery-slot', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  selectShippingMethod: (payload = {}) =>
    apiRequest('/checkout/shipping-method', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  selectPaymentMethod: (payload = {}) =>
    apiRequest('/checkout/payment-method', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  validateCheckout: (payload = {}) =>
    apiRequest('/checkout/validate', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  checkIdempotency: (key, payload = {}) => {
    const idempKey = key || payload?.idempotency_key || generateIdempotencyKey('chk');
    return apiRequest('/checkout/idempotency-check', {
      method: 'POST',
      headers: { 'x-idempotency-key': idempKey },
      body: JSON.stringify({ key: idempKey, ...payload })
    });
  },
  preview: (deliverySpeed = 'EXPRESS_30M', couponCode = null) =>
    apiRequest('/checkout/preview', {
      method: 'POST',
      body: JSON.stringify({ delivery_speed: deliverySpeed, coupon_code: couponCode })
    }),
  getDeliverySlots: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/checkout/delivery-slots${query ? `?${query}` : ''}`);
  },
  checkServiceability: (payload = {}) =>
    apiRequest('/checkout/serviceability', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  createPaymentIntent: (intentPayload = {}, idempotencyKey = null) => {
    const key = idempotencyKey || generateIdempotencyKey('pi');
    return apiRequest('/checkout/payment-intent', {
      method: 'POST',
      headers: { 'x-idempotency-key': key },
      body: JSON.stringify(intentPayload)
    });
  },
  placeOrder: (orderPayload = {}, idempotencyKey = null) => {
    const key = idempotencyKey || orderPayload?.idempotency_key || generateIdempotencyKey('ord');
    return apiRequest('/checkout/place-order', {
      method: 'POST',
      headers: { 'x-idempotency-key': key },
      body: JSON.stringify({ ...orderPayload, idempotency_key: key })
    });
  }
};

/**
 * Robust Client-Side Idempotency Key Generator (Day 3 Frontend Task 5)
 * Combines standard RFC4122 v4 UUID with microsecond timestamp fallback
 */
export function generateIdempotencyKey(prefix = 'idem') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  const timestamp = Date.now();
  const rand = Math.random().toString(36).substring(2, 10);
  const entropy = Math.random().toString(36).substring(2, 6);
  return `${prefix}_${timestamp}_${rand}_${entropy}`;
}

// Payment APIs (Day 3 Backend Task 2 & Phase 3 Production Payment Gateways Expansion)
export const PaymentAPI = {
  getProviders: () => apiRequest('/payments/providers'),
  createPaymentOrder: (payload = {}, idempotencyKey = null) => {
    const key = idempotencyKey || payload?.idempotency_key || generateIdempotencyKey('ord');
    return apiRequest('/payments/orders', {
      method: 'POST',
      headers: { 'x-idempotency-key': key },
      body: JSON.stringify({ ...payload, idempotency_key: key })
    });
  },
  getStatus: (paymentId) => apiRequest(`/payments/${paymentId}/status`),
  capturePayment: (paymentId, payload = {}, idempotencyKey = null) => {
    const key = idempotencyKey || payload?.idempotency_key || generateIdempotencyKey('cap');
    return apiRequest(`/payments/${paymentId}/capture`, {
      method: 'POST',
      headers: { 'x-idempotency-key': key },
      body: JSON.stringify({ ...payload, idempotency_key: key })
    });
  },
  cancelPayment: (paymentId, payload = {}) =>
    apiRequest(`/payments/${paymentId}/cancel`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  refundPayment: (paymentId, payload = {}, idempotencyKey = null) => {
    const key = idempotencyKey || payload?.idempotency_key || generateIdempotencyKey('rfnd');
    return apiRequest(`/payments/${paymentId}/refund`, {
      method: 'POST',
      headers: { 'x-idempotency-key': key },
      body: JSON.stringify({ ...payload, idempotency_key: key })
    });
  },
  getRefunds: (paymentId) => apiRequest(`/payments/${paymentId}/refunds`),
  replayWebhook: (provider, payload = {}) =>
    apiRequest(`/webhooks/payment/${provider}/replay`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getPayment: (paymentId) => apiRequest(`/payments/${paymentId}`),
  confirm: (paymentId, payload = {}, idempotencyKey = null) => {
    const key = idempotencyKey || payload?.idempotency_key || generateIdempotencyKey('conf');
    return apiRequest(`/payments/${paymentId}/confirm`, {
      method: 'POST',
      headers: { 'x-idempotency-key': key },
      body: JSON.stringify(payload)
    });
  },
  retry: (paymentId, payload = {}, idempotencyKey = null) => {
    const key = idempotencyKey || payload?.idempotency_key || generateIdempotencyKey('retry');
    return apiRequest(`/payments/${paymentId}/retry`, {
      method: 'POST',
      headers: { 'x-idempotency-key': key },
      body: JSON.stringify(payload)
    });
  }
};

export const WebhookAPI = {
  replay: (provider, payload = {}) =>
    apiRequest(`/webhooks/payment/${provider}/replay`, {
      method: 'POST',
      body: JSON.stringify(payload)
    })
};

export const OrderAPI = {
  getOrders: (userId) => {
    const validId = userId && UUID_REGEX.test(userId) ? userId : null;
    return apiRequest(validId ? `/customers/me/orders?customer_id=${validId}` : '/customers/me/orders');
  },
  getCustomerOrders: (userId) => OrderAPI.getOrders(userId),
  getOrderById: (orderId) => apiRequest(`/customers/me/orders/${orderId}`),
  cancelOrder: (orderId, reason = '') =>
    apiRequest(`/customers/me/orders/${orderId}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    }),
  reorder: (orderId) =>
    apiRequest(`/customers/me/orders/${orderId}/reorder`, {
      method: 'POST'
    }),
  getStatusHistory: (orderId) => apiRequest(`/customers/me/orders/${orderId}/status-history`),
  getShipments: (orderId) => apiRequest(`/customers/me/orders/${orderId}/shipments`),
  getTracking: (orderId) => apiRequest(`/customers/me/orders/${orderId}/tracking`),
  getInvoice: (orderId) => apiRequest(`/customers/me/orders/${orderId}/invoice`),
  // Phase 4 Enterprise Order Lifecycle & Tracking APIs
  getOrderPayment: (orderId) => apiRequest(`/customers/me/orders/${orderId}/payment`),
  downloadInvoice: (orderId) => apiRequest(`/customers/me/orders/${orderId}/invoice/download`),
  cancelPreview: (orderId, payload = {}) =>
    apiRequest(`/customers/me/orders/${orderId}/cancel/preview`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  cancelConfirm: (orderId, payload = {}) =>
    apiRequest(`/customers/me/orders/${orderId}/cancel/confirm`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  validateReorder: (orderId) =>
    apiRequest(`/customers/me/orders/${orderId}/reorder/validate`, {
      method: 'POST'
    }),
  getOrderItems: (orderId) => apiRequest(`/customers/me/orders/${orderId}/items`),
  getShipmentPackage: (orderId, shipmentId) =>
    apiRequest(`/customers/me/orders/${orderId}/shipments/${shipmentId}`),
  getDeliveryEta: (orderId) => apiRequest(`/customers/me/orders/${orderId}/delivery-eta`)
};

/**
 * Universal Direct Client-to-Cloudinary Upload Helper
 * Handles 'reviews', 'profile', 'returns', and 'support' photo uploads
 * Automatically obtains signed signature and performs signed multipart upload
 */
export async function uploadFileToCloudinary(file, service = 'profile', contextId = null) {
  if (!file) {
    throw new Error('No file provided for upload.');
  }

  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  const lowerName = (file.name || '').toLowerCase();
  const hasValidExt =
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg') ||
    lowerName.endsWith('.png') ||
    lowerName.endsWith('.webp');

  if (!allowedTypes.includes(file.type) && !hasValidExt) {
    throw new Error('Only JPG, JPEG, PNG, and WebP images are allowed.');
  }

  const maxBytes = service === 'profile' || service === 'avatar'
    ? 5 * 1024 * 1024
    : 10 * 1024 * 1024;

  if (file.size > maxBytes) {
    const limitMb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(`File size exceeds ${limitMb} MB limit. Please select a smaller photo.`);
  }

  // 1. Request signed upload parameters from backend
  const signRes = await apiRequest('/customers/me/upload/sign', {
    method: 'POST',
    body: JSON.stringify({
      service,
      fileType: file.type || 'image/jpeg',
      fileSize: file.size,
      contextId
    })
  });

  const signData = signRes?.data || signRes;
  if (!signData?.uploadUrl || !signData?.signature) {
    throw new Error('Failed to obtain Cloudinary upload authorization from backend.');
  }

  // 2. Direct client-to-Cloudinary signed upload
  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', signData.apiKey);
  formData.append('timestamp', signData.timestamp);
  formData.append('signature', signData.signature);
  formData.append('folder', signData.folder);
  formData.append('public_id', signData.publicId);

  const uploadRes = await fetch(signData.uploadUrl, {
    method: 'POST',
    body: formData
  });

  if (!uploadRes.ok) {
    const errJson = await uploadRes.json().catch(() => ({}));
    throw new Error(errJson?.error?.message || `Cloudinary upload failed with status ${uploadRes.status}`);
  }

  const result = await uploadRes.json();
  return {
    secureUrl: result.secure_url || result.url,
    url: result.secure_url || result.url,
    publicId: result.public_id,
    width: result.width,
    height: result.height,
    format: result.format,
    folder: signData.folder,
    service
  };
}

// Return & Refund APIs (Day 5 Task 1)
export const ReturnAPI = {
  createReturn: (orderId, returnPayload) =>
    apiRequest(`/customers/me/orders/${orderId}/return`, {
      method: 'POST',
      body: JSON.stringify(returnPayload)
    }),
  getReturns: () => apiRequest('/customers/me/returns'),
  getReturnById: (returnId) => apiRequest(`/customers/me/returns/${returnId}`),
  cancelReturn: (returnId) =>
    apiRequest(`/customers/me/returns/${returnId}/cancel`, {
      method: 'POST'
    }),
  uploadEvidence: (returnId, payload) =>
    apiRequest(`/customers/me/returns/${returnId}/evidence`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getUploadSignature: (fileType, fileSize, contextId = null) =>
    apiRequest('/customers/me/returns/upload-sign', {
      method: 'POST',
      body: JSON.stringify({ fileType, fileSize, contextId })
    }),
  uploadImageToCloudinary: (file, contextId = null) =>
    uploadFileToCloudinary(file, 'returns', contextId),
  getRefunds: () => apiRequest('/customers/me/refunds'),
  getRefundById: (refundId) => apiRequest(`/customers/me/refunds/${refundId}`),

  // Phase 5 Enterprise Reverse Logistics & Disputes
  checkEligibility: (orderId, items = []) =>
    apiRequest(`/customers/me/orders/${orderId}/return/eligibility`, {
      method: 'POST',
      body: JSON.stringify({ items })
    }),
  generateLabel: (returnId) =>
    apiRequest(`/customers/me/returns/${returnId}/label`, {
      method: 'POST'
    }),
  schedulePickup: (returnId, pickupPayload = {}) =>
    apiRequest(`/customers/me/returns/${returnId}/pickup`, {
      method: 'POST',
      body: JSON.stringify(pickupPayload)
    }),
  confirmCancel: (returnId, payload = {}) =>
    apiRequest(`/customers/me/returns/${returnId}/cancel/confirm`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getStatusHistory: (returnId) =>
    apiRequest(`/customers/me/returns/${returnId}/status-history`),
  getRefundsSummary: () =>
    apiRequest('/customers/me/refunds/summary'),
  raiseDispute: (refundId, disputePayload = {}) =>
    apiRequest(`/customers/me/refunds/${refundId}/dispute`, {
      method: 'POST',
      body: JSON.stringify(disputePayload)
    })
};

// Verified Customer Reviews APIs (Day 5 Task 2 & Phase 6 APIs 43-47)
export const ReviewAPI = {
  getPendingReviews: () => apiRequest('/customers/me/reviews/pending'),
  createReview: (productId, reviewPayload) =>
    apiRequest(`/catalog/products/${productId}/reviews`, {
      method: 'POST',
      body: JSON.stringify(reviewPayload)
    }),
  getProductReviews: (productId, params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/catalog/products/${productId}/reviews${query ? `?${query}` : ''}`);
  },
  getReviewById: (reviewId) =>
    apiRequest(`/customers/me/reviews/${reviewId}`),
  updateReview: (reviewId, payload) =>
    apiRequest(`/customers/me/reviews/${reviewId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  deleteReview: (reviewId) =>
    apiRequest(`/customers/me/reviews/${reviewId}`, {
      method: 'DELETE'
    }),
  markReviewHelpful: (reviewId) =>
    apiRequest(`/customers/me/reviews/${reviewId}/helpful`, {
      method: 'POST'
    }),
  unmarkReviewHelpful: (reviewId) =>
    apiRequest(`/customers/me/reviews/${reviewId}/helpful`, {
      method: 'DELETE'
    }),
  uploadMedia: (reviewId, payload) =>
    apiRequest(`/customers/me/reviews/${reviewId}/media`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getUploadSignature: (fileType, fileSize, contextId = null) =>
    apiRequest('/customers/me/reviews/upload-sign', {
      method: 'POST',
      body: JSON.stringify({ fileType, fileSize, contextId })
    }),
  uploadImageToCloudinary: (file, contextId = null) =>
    uploadFileToCloudinary(file, 'reviews', contextId),
  getMyReviews: () => apiRequest('/customers/me/reviews')
};

// Help & Support Tickets APIs (Day 5 Task 3 & Phase 6 API 48)
export const SupportAPI = {
  createTicket: (ticketPayload) =>
    apiRequest('/customers/me/support/tickets', {
      method: 'POST',
      body: JSON.stringify(ticketPayload)
    }),
  getTickets: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/customers/me/support/tickets${query ? `?${query}` : ''}`);
  },
  getTicketDetails: (ticketId) =>
    apiRequest(`/customers/me/support/tickets/${ticketId}`),
  getTicketStatusAndSla: (ticketId) =>
    apiRequest(`/customers/me/support/tickets/${ticketId}/status`),
  sendMessage: (ticketId, messagePayload) =>
    apiRequest(`/customers/me/support/tickets/${ticketId}/messages`, {
      method: 'POST',
      body: JSON.stringify(messagePayload)
    }),
  updateTicket: (ticketId, updatePayload) =>
    apiRequest(`/customers/me/support/tickets/${ticketId}`, {
      method: 'PATCH',
      body: JSON.stringify(updatePayload)
    }),
  getUploadSignature: (fileType, fileSize, contextId = null) =>
    apiRequest('/customers/me/support/upload-sign', {
      method: 'POST',
      body: JSON.stringify({ fileType, fileSize, contextId })
    }),
  uploadImageToCloudinary: (file, contextId = null) =>
    uploadFileToCloudinary(file, 'support', contextId)
};

// Rewards Ledger APIs (Day 5 Task 4)
export const RewardAPI = {
  getRewardsSummary: () => apiRequest('/customers/me/rewards'),
  getLedger: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/customers/me/rewards/ledger${query ? `?${query}` : ''}`);
  },
  redeemPoints: (redemptionPayload) =>
    apiRequest('/customers/me/rewards/redeem', {
      method: 'POST',
      body: JSON.stringify(redemptionPayload)
    })
};

// Catalog Discovery, Search, Categories, Brands, Deals & Sellers APIs (Canonical Mahi Spec)
export const CatalogAPI = {
  getProducts: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/catalog/products${query ? `?${query}` : ''}`);
  },
  getProductById: (id) => apiRequest(`/catalog/products/${id}`),
  getProductSellers: (id) => apiRequest(`/catalog/products/${id}/sellers`),
  getRelatedProducts: (id) => apiRequest(`/catalog/products/${id}/related`),
  getProductAvailability: (id) => apiRequest(`/catalog/products/${id}/availability`),
  getProductVariants: (id) => apiRequest(`/catalog/products/${id}/variants`),
  getProductPrice: (id) => apiRequest(`/catalog/products/${id}/price`),
  getProductMedia: (id) => apiRequest(`/catalog/products/${id}/media`),
  getProductSpecifications: (id) => apiRequest(`/catalog/products/${id}/specifications`),
  getFrequentlyBoughtTogether: (id) => apiRequest(`/catalog/products/${id}/frequently-bought-together`),
  searchProducts: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/catalog/search${query ? `?${query}` : ''}`);
  },
  getSearchSuggestions: (q = '') =>
    apiRequest(`/catalog/search/suggestions?q=${encodeURIComponent(q)}`),
  getSearchFilters: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/catalog/search/filters${query ? `?${query}` : ''}`);
  },
  getPopularSearches: () => apiRequest('/catalog/search/popular'),
  recordSearchFeedback: (payload) =>
    apiRequest('/catalog/search/feedback', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getFilters: () => apiRequest('/catalog/filters'),
  getHome: () => apiRequest('/catalog/home'),
  getBanners: () => apiRequest('/catalog/banners'),
  getRecommended: () => apiRequest('/catalog/recommended'),
  getCategories: () => apiRequest('/catalog/categories'),
  getCategoryTree: () => apiRequest('/catalog/categories/tree'),
  getCategoryChildren: (id) => apiRequest(`/catalog/categories/${id}/children`),
  getProductsByCategory: (slug, params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/catalog/categories/${slug}/products${query ? `?${query}` : ''}`);
  },
  getBrands: () => apiRequest('/catalog/brands'),
  getBrandProducts: (slug, params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/catalog/brands/${slug}/products${query ? `?${query}` : ''}`);
  },
  getDeals: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/catalog/deals${query ? `?${query}` : ''}`);
  },
  getFeaturedDeals: () => apiRequest('/catalog/deals/featured'),
  getDealCategories: () => apiRequest('/catalog/deals/categories'),
  getDealById: (id) => apiRequest(`/catalog/deals/${id}`),
  getPromotions: () => apiRequest('/catalog/promotions'),
  getSellers: (params = {}) => {
    const searchParams = new URLSearchParams();
    if (params && typeof params === 'object') {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          searchParams.append(k, String(v));
        }
      });
    }
    const query = searchParams.toString();
    return apiRequest(`/catalog/sellers${query ? `?${query}` : ''}`, { params });
  },
  getSellerById: (id, params = {}) => {
    const searchParams = new URLSearchParams();
    if (params && typeof params === 'object') {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          searchParams.append(k, String(v));
        }
      });
    }
    const query = searchParams.toString();
    return apiRequest(`/catalog/sellers/${id}${query ? `?${query}` : ''}`, { params });
  },
  getSellerProducts: (id, params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/catalog/sellers/${id}/products${query ? `?${query}` : ''}`);
  },
  getSellerSummary: (id) => apiRequest(`/catalog/sellers/${id}/summary`),
  getSellerRatings: (id) => apiRequest(`/catalog/sellers/${id}/ratings`),
  getSellerReviews: (id) => apiRequest(`/catalog/sellers/${id}/reviews`)
};

export const catalogAPI = CatalogAPI;

// Wishlist APIs (Canonical Mahi Spec - Dynamic auth, zero hardcoded IDs)
export const WishlistAPI = {
  getWishlist: async () => {
    try {
      const res = await apiRequest('/customers/me/wishlist');
      const items = res.data || [];
      return {
        success: true,
        wishlist: Array.isArray(items) ? items.map(item => item.productId || item.id) : [],
        items: items
      };
    } catch {
      return { success: false, wishlist: [], items: [] };
    }
  },
  getCount: () => apiRequest('/customers/me/wishlist/count'),
  getItem: (id) => apiRequest(`/customers/me/wishlist/items/${id}`),
  addItem: (arg1, arg2) => {
    const listingId = arg2 !== undefined ? arg2 : arg1;
    return apiRequest('/customers/me/wishlist/items', {
      method: 'POST',
      body: JSON.stringify({ productId: listingId, listingId })
    });
  },
  bulkAddItems: (productIds = []) =>
    apiRequest('/customers/me/wishlist/items/bulk', {
      method: 'POST',
      body: JSON.stringify({ productIds })
    }),
  bulkRemoveItems: (productIds = []) =>
    apiRequest('/customers/me/wishlist/items/bulk', {
      method: 'DELETE',
      body: JSON.stringify({ productIds })
    }),
  removeItem: (arg1, arg2) => {
    const listingId = arg2 !== undefined ? arg2 : arg1;
    return apiRequest(`/customers/me/wishlist/items/${listingId}`, {
      method: 'DELETE'
    });
  },
  moveToCart: (arg1, arg2) => {
    const listingId = arg2 !== undefined ? arg2 : arg1;
    return apiRequest(`/customers/me/wishlist/items/${listingId}/move-to-cart`, {
      method: 'POST'
    });
  }
};

// Customer Profile & Address APIs (Day 3 Backend Task 4 + Canonical Mahi Spec)
export const CustomerAPI = {
  getProfile: () => apiRequest('/customers/me'),
  updateProfile: (profile) =>
    apiRequest('/customers/me', {
      method: 'PATCH',
      body: JSON.stringify(profile)
    }),
  uploadAvatar: (avatarUrl, publicId = null) => {
    const payload = typeof avatarUrl === 'string'
      ? { avatarUrl, publicId }
      : avatarUrl;
    return apiRequest('/customers/me/profile/avatar', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  getUploadSignature: (service = 'profile', fileType, fileSize, contextId = null) =>
    apiRequest('/customers/me/upload/sign', {
      method: 'POST',
      body: JSON.stringify({ service, fileType, fileSize, contextId })
    }),
  getAvatarUploadSignature: (fileType, fileSize) =>
    apiRequest('/customers/me/profile/avatar/sign', {
      method: 'POST',
      body: JSON.stringify({ fileType, fileSize })
    }),
  removeAvatar: () =>
    apiRequest('/customers/me/profile/avatar', {
      method: 'DELETE'
    }),
  uploadImageToCloudinary: async (file) => {
    // Client-side validation: formats and max 2 MB
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const lowerName = (file.name || '').toLowerCase();
    const hasValidExt = lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg') || lowerName.endsWith('.png') || lowerName.endsWith('.webp');
    if (!allowedTypes.includes(file.type) && !hasValidExt) {
      throw new Error('Only JPG, JPEG, PNG, and WebP files are allowed.');
    }
    const maxSize = 2 * 1024 * 1024; // 2 MB
    if (file.size > maxSize) {
      throw new Error('File size exceeds 2 MB limit. Please select a smaller photo.');
    }

    // 1. Request signed parameters from backend
    const signRes = await CustomerAPI.getAvatarUploadSignature(file.type, file.size);
    const signData = signRes.data || signRes;

    if (!signData?.uploadUrl || !signData?.signature) {
      throw new Error('Failed to generate Cloudinary upload signature from backend.');
    }

    // 2. Direct client-to-Cloudinary signed upload
    const formData = new FormData();
    formData.append('file', file);
    formData.append('api_key', signData.apiKey);
    formData.append('timestamp', signData.timestamp);
    formData.append('signature', signData.signature);
    formData.append('folder', signData.folder);
    formData.append('public_id', signData.publicId);

    const uploadRes = await fetch(signData.uploadUrl, {
      method: 'POST',
      body: formData
    });

    if (!uploadRes.ok) {
      const errJson = await uploadRes.json().catch(() => ({}));
      throw new Error(errJson?.error?.message || `Cloudinary upload failed with status ${uploadRes.status}`);
    }

    const result = await uploadRes.json();
    return {
      avatarUrl: result.secure_url || result.url,
      publicId: result.public_id
    };
  },
  getPreferences: () => apiRequest('/customers/me/preferences'),
  updatePreferences: (preferences) =>
    apiRequest('/customers/me/preferences', {
      method: 'PATCH',
      body: JSON.stringify(preferences)
    }),
  getSettings: () => apiRequest('/customers/me/settings'),
  updateSettings: (settings) =>
    apiRequest('/customers/me/settings', {
      method: 'PATCH',
      body: JSON.stringify(settings)
    }),
  getRecentlyViewed: () => apiRequest('/customers/me/recently-viewed'),
  recordRecentlyViewed: (payload) =>
    apiRequest('/customers/me/recently-viewed', {
      method: 'POST',
      body: JSON.stringify(typeof payload === 'string' ? { productId: payload } : payload)
    }),
  removeRecentlyViewed: (id) =>
    apiRequest(`/customers/me/recently-viewed/${id}`, {
      method: 'DELETE'
    }),
  getAddresses: () => apiRequest('/customers/me/addresses'),
  addAddress: (addressData) =>
    apiRequest('/customers/me/addresses', {
      method: 'POST',
      body: JSON.stringify(addressData)
    }),
  validateAddress: (addressData) =>
    apiRequest('/customers/me/addresses/validate', {
      method: 'POST',
      body: JSON.stringify(addressData)
    }),
  checkAddressServiceability: (addressId) =>
    apiRequest(`/customers/me/addresses/${addressId}/serviceability`),
  getAddressMapPreview: (addressId) =>
    apiRequest(`/customers/me/addresses/${addressId}/map-preview`),
  updateAddress: (addressId, addressData) =>
    apiRequest(`/customers/me/addresses/${addressId}`, {
      method: 'PATCH',
      body: JSON.stringify(addressData)
    }),
  deleteAddress: (addressId) =>
    apiRequest(`/customers/me/addresses/${addressId}`, {
      method: 'DELETE'
    }),
  getPaymentMethods: () => apiRequest('/customers/me/payment-methods'),
  getPaymentMethodById: (id) => apiRequest(`/customers/me/payment-methods/${id}`),
  addPaymentMethod: (cardData) =>
    apiRequest('/customers/me/payment-methods', {
      method: 'POST',
      body: JSON.stringify(cardData)
    }),
  updatePaymentMethod: (id, cardData) =>
    apiRequest(`/customers/me/payment-methods/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(cardData)
    }),
  setDefaultPaymentMethod: (id) =>
    apiRequest(`/customers/me/payment-methods/${id}/default`, {
      method: 'POST'
    }),
  deletePaymentMethod: (id) =>
    apiRequest(`/customers/me/payment-methods/${id}`, {
      method: 'DELETE'
    }),
  getWallet: () => apiRequest('/customers/me/wallet'),
  // Notifications APIs (Day 4)
  getNotifications: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/customers/me/notifications${query ? `?${query}` : ''}`);
  },
  getUnreadNotificationCount: () => apiRequest('/customers/me/notifications/unread-count'),
  markNotificationRead: (notificationId) =>
    apiRequest(`/customers/me/notifications/${notificationId}/read`, {
      method: 'PATCH'
    }),
  markAllNotificationsRead: () =>
    apiRequest('/customers/me/notifications/read-all', {
      method: 'POST'
    }),
  getNotificationPreferences: () => apiRequest('/customers/me/notification-preferences'),
  updateNotificationPreferences: (prefs) =>
    apiRequest('/customers/me/notification-preferences', {
      method: 'PATCH',
      body: JSON.stringify(prefs)
    })
};

// Customer Authentication APIs
export const AuthAPI = {
  login: (email, password, sessionToken = null) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, session_token: sessionToken || getSessionToken() })
    }),
  sendLoginOtp: (email) =>
    apiRequest('/auth/send-login-otp', {
      method: 'POST',
      body: JSON.stringify({ email })
    }),
  verifyLoginOtp: (email, otp, sessionToken = null) =>
    apiRequest('/auth/verify-login-otp', {
      method: 'POST',
      body: JSON.stringify({ email, otp, session_token: sessionToken || getSessionToken() })
    }),
  register: (userData, sessionToken = null) =>
    apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ ...userData, session_token: sessionToken || getSessionToken() })
    }),
  googleAuth: (googleData, sessionToken = null) =>
    apiRequest('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ ...googleData, session_token: sessionToken || getSessionToken() })
    }),
  forgotPassword: (email) =>
    apiRequest('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email })
    }),
  resetPassword: (email, otp, newPassword) =>
    apiRequest('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, otp, new_password: newPassword })
    }),
  sendRegistrationOtp: (email, phone, fullName) =>
    apiRequest('/auth/send-registration-otp', {
      method: 'POST',
      body: JSON.stringify({ email, phone, full_name: fullName })
    }),
  verifyRegistrationOtp: (email, otp) =>
    apiRequest('/auth/verify-registration-otp', {
      method: 'POST',
      body: JSON.stringify({ email, otp })
    }),
  getCurrentUser: () => apiRequest('/auth/me')
};


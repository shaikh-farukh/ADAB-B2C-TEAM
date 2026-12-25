import { sellerApi } from './api';

const idempotency = (key: string) => ({
  headers: { 'Idempotency-Key': `${key}-${Math.floor(Date.now() / 5000)}` },
});

/**
 * Exact API wrapper matching ADAB-Shop-Portal/Shop-Frontend.
 */
export const sellerLiveService = {
  // Auth
  login: (identifier: string, password: string) => {
    const isEmail = identifier.includes('@');
    return sellerApi.post('/auth/login', isEmail ? { email: identifier, password } : { phone: identifier, password });
  },
  loginWithOtp: (phone: string, otp: string) => sellerApi.post('/auth/login-otp', { phone, otp }),
  sendOtp: (payload: { phone?: string; email?: string }) => sellerApi.post('/auth/send-otp', payload),
  signup: (payload: { phone: string; password: string; full_name?: string; email?: string; store_name?: string }) =>
    sellerApi.post('/auth/signup', payload),

  // Profile / Store / Settings / Onboarding
  getProfile: () => sellerApi.get('/profile'),
  updateProfile: (data: any) => sellerApi.patch('/profile', data),
  getStore: () => sellerApi.get('/store'),
  updateStore: (data: any) => sellerApi.patch('/store', data),
  getSettings: () => sellerApi.get('/settings'),
  updateSettings: (data: any) => sellerApi.patch('/settings', data),
  getOnboarding: () => sellerApi.get('/onboarding'),
  saveOnboardingStep: (slug: string, data: any) => sellerApi.post(`/onboarding/step/${slug}`, data),
  submitOnboarding: (data: any = {}) => sellerApi.post('/onboarding/submit', data),

  // Listings / Products / Pricing
  getListings: (params?: any) => sellerApi.get('/listings', { params }),
  createListing: (data: any) => sellerApi.post('/listings', data),
  updateListing: (id: string, data: any) => sellerApi.patch(`/listings/${id}/update-listing`, data),
  deleteListing: (id: string) => sellerApi.delete(`/listings/${id}/delete-listing`),
  batchDeleteListings: (ids: string[]) => sellerApi.post('/listings/batch-delete', { ids }),
  submitListing: (id: string) => sellerApi.post(`/listings/${id}/submit`, {}),
  publishListing: (id: string) => sellerApi.post(`/listings/${id}/publish`, {}),
  getListingIssues: (id: string) => sellerApi.get(`/listings/${id}/issues`),
  toggleListingB2B: (id: string) => sellerApi.post(`/listings/${id}/toggle-b2b`),
  getPricing: () => sellerApi.get('/pricing'),
  updateBulkPricing: (updates: any[]) => sellerApi.post('/pricing/bulk', { updates }),
  updateListingPricing: (listingId: string, data: any) => sellerApi.patch(`/pricing/${listingId}/update-price`, data),
  getPricingHistory: () => sellerApi.get('/pricing/history'),
  schedulePricing: (listingId: string, data: any) => sellerApi.post(`/pricing/${listingId}/schedule`, data),
  deleteSchedule: (listingId: string) => sellerApi.delete(`/pricing/${listingId}/schedule`),

  // Orders & POS
  getOrders: () => sellerApi.get('/orders'),
  updateOrderStatus: (orderId: string, status: string, driverId?: string | null) =>
    sellerApi.patch(`/orders/${orderId}/status`, { status, driverId }, idempotency(`order-${orderId}-${status}`)),
  getB2BOrders: () => sellerApi.get('/b2b-orders'),
  updateB2BOrderStatus: (orderId: string, status: string, meta: any = {}) =>
    sellerApi.patch(`/b2b-orders/${encodeURIComponent(orderId)}/status`, { status, ...meta }, idempotency(`b2b-${orderId}-${status}`)),
  placePurchaseOrder: (orderData: any) => sellerApi.post('/purchase-orders', orderData),
  checkoutPOS: (cart: any[], paymentMethod: string, customerPhone?: string) =>
    sellerApi.post('/pos/checkout-sale', { cart, paymentMethod, customerPhone }),

  // Returns
  getReturns: () => sellerApi.get('/returns'),
  updateReturnStatus: (returnId: string, status: string, rejectionReason?: string) =>
    sellerApi.patch(`/returns/${encodeURIComponent(returnId)}/status`, { status, rejectionReason }, idempotency(`ret-${returnId}-${status}`)),

  // Marketing / Coupons / Points
  getCoupons: () => sellerApi.get('/coupons'),
  createCoupon: (data: any) => sellerApi.post('/coupons', data),
  updateCoupon: (id: string, data: any) => sellerApi.patch(`/coupons/${id}`, data),
  deleteCoupon: (id: string) => sellerApi.delete(`/coupons/${id}`),
  getPromotions: () => sellerApi.get('/promotions'),
  createPromotion: (data: any) => sellerApi.post('/promotions', data),
  checkPromotionOverlap: (data: any) => sellerApi.post('/promotions/check-overlap', data),
  updatePromotion: (id: string, data: any) => sellerApi.patch(`/promotions/${id}`, data),
  deletePromotion: (id: string) => sellerApi.delete(`/promotions/${id}`),
  getPoints: () => sellerApi.get('/points'),
  getCreditTerms: () => sellerApi.get('/credit-terms'),
  updateCreditGiveTerms: (data: any) => sellerApi.put('/credit-terms/give', data),
  updateCreditBuyLimits: (data: any) => sellerApi.put('/credit-terms/buy', data),

  // Finance & Credit
  getFinanceSummary: () => sellerApi.get('/finance/financial-summary'),
  getFinanceTransactions: () => sellerApi.get('/finance/transactions'),
  getFinanceSettlements: () => sellerApi.get('/finance/settlements'),
  withdrawToBank: () => sellerApi.post('/finance/withdraw', {}, idempotency('finance-withdraw')),
  getKhata: () => sellerApi.get('/finance/khata-ledger'),
  getCreditBalance: () => sellerApi.get('/credit-balance'),
  payKhataOrder: (poId: string) =>
    sellerApi.post(`/finance/khata/${encodeURIComponent(poId)}/pay`, {}, idempotency(`khata-pay-${poId}`)),
  createRazorpayOrder: (data: { amount: number; context_type?: string; metadata?: any }) =>
    sellerApi.post('/payments/razorpay/create-order', data),
  verifyRazorpayPayment: (data: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) =>
    sellerApi.post('/payments/razorpay/verify', data),
  reportRazorpayFailure: (data: { razorpay_order_id: string; reason?: string }) =>
    sellerApi.post('/payments/razorpay/failure', data),
  getRazorpayTransactions: () => sellerApi.get('/payments/razorpay/transactions'),

  // Discovery / Brands / Notifications / Messages
  getNearbyCatalog: (params?: any) => sellerApi.get('/nearby-catalog', { params }),
  getNearbyStores: (params?: any) => sellerApi.get('/nearby-stores', { params }),
  getOtherStoreBrands: (params?: any) => sellerApi.get('/other-store-brands', { params }),
  addOtherStoreBrandToMyStore: (data: any) => sellerApi.post('/other-store-brands/add-to-store', data),
  getIncomingResaleRequests: () => sellerApi.get('/other-store-brands/incoming-requests'),
  approveResaleRequest: (orderId: string) => sellerApi.post(`/other-store-brands/requests/${orderId}/approve`),
  declineResaleRequest: (orderId: string, reason: string) => sellerApi.post(`/other-store-brands/requests/${orderId}/decline`, { reason }),
  confirmAndPayResaleOrder: (orderId: string, data: any) => sellerApi.post(`/other-store-brands/orders/${orderId}/confirm-pay`, data),
  getNotifications: () => sellerApi.get('/notifications'),
  markAllNotificationsRead: () => sellerApi.post('/notifications/read-all', {}),
  getThreads: () => sellerApi.get('/messages/threads'),
  sendThreadMessage: (threadId: string, content: string) =>
    sellerApi.post(`/messages/threads/${threadId}/messages`, { content }),
  // Finance & Credit Apply
  submitCreditApply: (data: any) => sellerApi.post('/finance/credit-apply', data),
  getBankPartners: () => sellerApi.get('/finance/bank-partners'),
  getCreditApplications: () => sellerApi.get('/finance/credit-applications'),

  // National FMCG Master Catalog
  getMasterCatalog: (params?: any) => sellerApi.get('/catalog/master', { params }),
  getMasterProductById: (id: string) => sellerApi.get(`/catalog/${id}/product-details`),
  adoptMasterCatalogItem: (data: any) => sellerApi.post('/catalog/adopt', data),
  orderRestockCases: (data: any) => sellerApi.post('/catalog/restock', data),
  bulkOrderRestockCases: (data: any) => sellerApi.post('/catalog/bulk-restock', data),

  getRecommendations: () => sellerApi.get('/recommendations'),
  getAnalytics: () => sellerApi.get('/analytics'),
  getGstrReport: (params?: any) => sellerApi.get('/analytics/gstr', { params }),
  getDashboardMetrics: () => sellerApi.get('/dashboard'),
};

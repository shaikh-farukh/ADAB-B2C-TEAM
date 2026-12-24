import api from './api';

const ONBOARDING_STAGE_SLUGS = {
  1: 'stage-1-store-profile',
  2: 'stage-2-business-kyc',
  3: 'stage-3-bank-settlement',
  4: 'stage-4-store-operations',
  5: 'stage-5-b2b-credit-terms',
  6: 'stage-6-starter-catalog', // deprecated: superseded by FMCG master catalog
  7: 'stage-7-final-submission', // backward compatible alias for /seller/onboarding/submit
};

const sellerService = {
  login: (phone, password, extra = {}) => {
    return api.post('/seller/auth/login', { phone, password, ...extra });
  },

  loginWithOtp: (phone, otp, extra = {}) => {
    return api.post('/seller/auth/login-otp', { phone, otp, ...extra });
  },

  signup: (phone, password, extra = {}) => {
    return api.post('/seller/auth/signup', { phone, password, ...extra });
  },

  sendOtp: (payload) => {
    return api.post('/seller/auth/send-otp', payload);
  },

  verifyOtp: (payload) => {
    return api.post('/seller/auth/verify-otp', payload);
  },

  resetPassword: (payload) => {
    return api.post('/seller/auth/reset-password', payload);
  },

  loginWithGoogle: (payload) => {
    return api.post('/seller/auth/google', payload);
  },

  getOnboarding: () => {
    return api.get('/seller/onboarding');
  },

  saveOnboardingStep: (stepNum, data) => {
    if (Number(stepNum) === 7 || stepNum === 'stage-7-final-submission') {
      return api.post('/seller/onboarding/submit', data);
    }
    const slug = ONBOARDING_STAGE_SLUGS[stepNum] || ONBOARDING_STAGE_SLUGS[Number(stepNum)] || stepNum;
    return api.post(`/seller/onboarding/step/${slug}`, data);
  },

  submitOnboarding: (data = {}) => {
    return api.post('/seller/onboarding/submit', data);
  },

  getProfile: () => {
    return api.get('/seller/profile');
  },
  
  updateProfile: (data) => {
    return api.patch('/seller/profile', data);
  },
  
  getStore: () => {
    return api.get('/seller/store');
  },

  updateStore: (data) => {
    return api.patch('/seller/store', data);
  },

  getSettings: () => {
    return api.get('/seller/settings');
  },

  updateSettings: (data) => {
    return api.patch('/seller/settings', data);
  },

  getDashboardMetrics: () => {
    return api.get('/seller/dashboard');
  },

  getUnreadNotificationsCount: () => {
    return api.get('/seller/notifications/unread-count');
  },

  getNotifications: () => {
    return api.get('/seller/notifications');
  },

  getNotificationsSince: (timestamp) => {
    return api.get(`/seller/notifications/since?since=${encodeURIComponent(timestamp)}`);
  },

  markNotificationRead: (id) => {
    return api.post(`/seller/notifications/${id}/read`, {});
  },

  markAllNotificationsRead: () => {
    return api.post('/seller/notifications/read-all', {});
  },

  getCreditTerms: () => {
    return api.get('/seller/credit-terms');
  },

  updateCreditGiveTerms: (data) => {
    return api.put('/seller/credit-terms/give', data);
  },

  updateCreditBuyLimits: (data) => {
    return api.put('/seller/credit-terms/buy', data);
  }
};

export default sellerService;

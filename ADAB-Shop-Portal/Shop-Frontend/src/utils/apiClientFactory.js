import axios from 'axios';

const DEFAULT_API_ORIGIN = 'http://localhost:5003';
const isTestEnv = typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.MODE === 'test';

/**
 * Normalize VITE_API_URL (or legacy VITE_API_BASE_URL fallback) to a backend origin
 * and derive consistent /api/v1 and /api/v1/seller base URLs regardless of whether
 * the env var omits or includes /api, /api/v1, or /api/v1/seller.
 */
export const resolveApiBaseUrls = (env = (typeof import.meta !== 'undefined' ? import.meta.env : undefined)) => {
  const rawCandidate = env?.VITE_API_URL || env?.VITE_API_BASE_URL || '';
  const trimmed = typeof rawCandidate === 'string' ? rawCandidate.trim() : '';

  const origin = trimmed
    ? trimmed
        .replace(/\/+$/, '')
        .replace(/(\/api\/v1\/seller|\/api\/v1|\/api)$/i, '')
        .replace(/\/+$/, '')
    : DEFAULT_API_ORIGIN;

  return {
    origin,
    apiV1Url: `${origin}/api/v1`,
    sellerApiUrl: `${origin}/api/v1/seller`,
  };
};

// Shared cache & in-flight map across all frontend API clients so mutations via
// sellerService/listingService also invalidate cached reads in sellerApi/listingApi.
const sharedResponseCache = new Map();
const sharedInFlightRequests = new Map();

export const clearSharedApiCache = (pattern) => {
  if (!pattern) {
    sharedResponseCache.clear();
    return;
  }
  const regex = typeof pattern === 'string' ? new RegExp(pattern) : pattern;
  for (const key of sharedResponseCache.keys()) {
    if (regex.test(key)) {
      sharedResponseCache.delete(key);
    }
  }
};

const normalizeCanonicalPath = (url = '', scopePrefix = '') => {
  if (!url) return scopePrefix || '/';
  if (/^https?:\/\//i.test(url)) return url;
  const normalizedUrl = url.startsWith('/') ? url : `/${url}`;
  return `${scopePrefix}${normalizedUrl}`;
};

const resolveDefaultTtl = (url, disableCache) => {
  if (disableCache) return 0; // Ensure test isolation
  if (url.includes('/categories') || url.includes('/bank-partners')) return 300000; // 5 mins
  if (url.includes('/nearby-stores')) return 120000; // 2 mins
  if (url.includes('/credit-balance') || url.includes('/credit-terms')) return 60000; // 1 min
  if (url.includes('/finance') || url.includes('/points') || url.includes('/settings') || url.includes('/profile') || url.includes('/store')) return 30000; // 30s
  // Operational endpoints: 15s cache allows instant cross-page sidebar navigation without duplicate queries
  if (
    url.includes('/orders') ||
    url.includes('/b2b-orders') ||
    url.includes('/returns') ||
    url.includes('/listings') ||
    url.includes('/catalog') ||
    url.includes('/nearby-catalog') ||
    url.includes('/other-store-brands') ||
    url.includes('/pricing') ||
    url.includes('/promotions') ||
    url.includes('/coupons') ||
    url.includes('/recommendations')
  ) {
    return 15000;
  }
  return 0;
};

const invalidateMatchingCache = (url) => {
  if (!url) return;
  if (url.includes('/orders')) clearSharedApiCache(/(orders|points)/);
  if (url.includes('/b2b-orders') || url.includes('/purchase-orders') || url.includes('/resale')) {
    clearSharedApiCache(/(b2b-orders|purchase-orders|credit-balance|nearby-catalog|other-store-brands|points)/);
  }
  if (url.includes('/returns')) clearSharedApiCache(/returns/);
  if (url.includes('/listings') || url.includes('/catalog') || url.includes('/pos')) {
    clearSharedApiCache(/(listings|catalog|points)/);
  }
  if (url.includes('/pricing')) clearSharedApiCache(/(pricing|listings)/);
  if (url.includes('/promotions') || url.includes('/coupons')) clearSharedApiCache(/(promotions|coupons)/);
  if (url.includes('/credit-terms')) clearSharedApiCache(/credit-terms/);
  if (url.includes('/credit-apply')) clearSharedApiCache(/(credit-balance|credit-applications)/);
  if (url.includes('/finance') || url.includes('/withdraw') || url.includes('/khata')) {
    clearSharedApiCache(/(finance|credit-balance)/);
  }
  if (url.includes('/profile') || url.includes('/store') || url.includes('/settings')) {
    clearSharedApiCache(/(profile|store|settings|onboarding)/);
  }
};

/**
 * Build a configured Axios client with JWT injection, 401 redirect handling,
 * and shared TTL caching / in-flight request deduplication.
 */
export const createCachedApiClient = ({
  baseURL,
  cacheScopePrefix = '',
  disableCache = isTestEnv,
  adapter,
} = {}) => {
  const instance = axios.create({
    baseURL,
    headers: {
      'Content-Type': 'application/json',
    },
    timeout: 30000,
    ...(adapter ? { adapter } : {}),
  });

  // Request Interceptor: Attach JWT token strictly (never inject spoofable identity headers)
  instance.interceptors.request.use(
    (config) => {
      const token = localStorage.getItem('seller_token') || localStorage.getItem('token');
      if (token) {
        config.headers['Authorization'] = `Bearer ${token}`;
      }
      return config;
    },
    (error) => Promise.reject(error)
  );

  // Response Interceptor: Handle global errors and auto-logout on 401
  instance.interceptors.response.use(
    (response) => response.data,
    (error) => {
      if (error.response && error.response.status === 401) {
        const isAuthPath =
          window.location.pathname.includes('/login') ||
          window.location.pathname.includes('/register') ||
          window.location.pathname.includes('/auth');
        if (!isAuthPath) {
          localStorage.removeItem('seller_token');
          localStorage.removeItem('token');
          localStorage.removeItem('seller_user');
          localStorage.removeItem('seller_user_id');
          localStorage.removeItem('seller_store_id');
          window.location.href = '/login';
        }
      }
      console.error('API Error:', error.response?.data || error.message);
      return Promise.reject(error);
    }
  );

  const originalGet = instance.get.bind(instance);
  instance.get = (url, config = {}) => {
    const canonicalUrl = normalizeCanonicalPath(url, cacheScopePrefix);
    const paramsKey = config.params ? JSON.stringify(config.params) : '';
    const key = `get:${canonicalUrl}:${paramsKey}`;

    const bypassCache =
      disableCache ||
      config.skipCache === true ||
      config.headers?.['Cache-Control'] === 'no-cache' ||
      (config.params && config.params._t);

    const ttl = config.cacheTTL !== undefined ? config.cacheTTL : resolveDefaultTtl(canonicalUrl, disableCache);

    if (!bypassCache && ttl > 0 && sharedResponseCache.has(key)) {
      const entry = sharedResponseCache.get(key);
      if (Date.now() < entry.expiresAt) {
        return Promise.resolve(JSON.parse(JSON.stringify(entry.data)));
      }
      sharedResponseCache.delete(key);
    }

    if (sharedInFlightRequests.has(key)) {
      return sharedInFlightRequests.get(key);
    }

    const promise = originalGet(url, config)
      .then((result) => {
        if (!bypassCache && ttl > 0 && result !== undefined) {
          sharedResponseCache.set(key, {
            data: result,
            expiresAt: Date.now() + ttl,
          });
        }
        return result;
      })
      .finally(() => {
        sharedInFlightRequests.delete(key);
      });

    sharedInFlightRequests.set(key, promise);
    return promise;
  };

  ['post', 'patch', 'put', 'delete'].forEach((method) => {
    const originalMethod = instance[method].bind(instance);
    instance[method] = (url, ...args) => {
      invalidateMatchingCache(normalizeCanonicalPath(url, cacheScopePrefix));
      return originalMethod(url, ...args);
    };
  });

  return instance;
};

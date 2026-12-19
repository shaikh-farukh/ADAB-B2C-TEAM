import axios from 'axios';

// Create an Axios instance pointing to the API baseline
export const api = axios.create({
  baseURL: '/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

function getStorage(key) {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
  } catch {
    // ignore
  }
  return null;
}

function removeStorage(key) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

// Request interceptor to automatically attach live authentication credentials
api.interceptors.request.use((config) => {
  // 1. Bearer Token (from signup/login)
  const token = getStorage('adab_auth_token') ||
    getStorage('token') ||
    getStorage('access_token') ||
    getStorage('adab_token') ||
    getStorage('jwt');

  // 2. User ID (from localStorage user profile or direct id)
  let userId = getStorage('userId') ||
    getStorage('user_id') ||
    getStorage('adab_user_id');

  if (!userId) {
    try {
      const rawUser = getStorage('user') || getStorage('adab_user');
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        userId = parsed.id || parsed.userId || parsed._id;
      }
    } catch {
      // Ignore JSON parse errors
    }
  }

  // 3. Fallback: decode JWT payload if present
  if (!userId && token && token.includes('.')) {
    try {
      const payloadBase64 = token.split('.')[1];
      const decoded = JSON.parse(atob(payloadBase64));
      userId = decoded.id || decoded.userId || decoded.customerId || decoded.sub;
    } catch {
      // Ignore JWT decode errors
    }
  }

  const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (userId && !UUID_REGEX.test(userId)) {
    if (userId === '1' || userId === 'user-1') {
      removeStorage('userId');
      removeStorage('user_id');
      removeStorage('adab_user_id');
    }
    userId = null;
  }

  // If unauthenticated, do not attach a fake user ID so address/orders are not leaked
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  if (userId) {
    config.headers['x-user-id'] = userId;
    config.headers['x-customer-id'] = userId;
  }

  // 4. Session Token for guest cart coordination
  const sessionToken = getStorage('adab_session_token');
  if (sessionToken) {
    config.headers['x-session-token'] = sessionToken;
  }

  // 5. Selected Delivery Location for distance filtering & store visibility
  try {
    const rawAddress = getStorage('adab_selected_address') || getStorage('selectedAddress');
    if (rawAddress) {
      const address = typeof rawAddress === 'string' ? JSON.parse(rawAddress) : rawAddress;
      if (address) {
        if (address.latitude) config.headers['x-customer-latitude'] = String(address.latitude);
        if (address.longitude) config.headers['x-customer-longitude'] = String(address.longitude);
        if (address.pincode || address.postal_code || address.zip) {
          config.headers['x-customer-pincode'] = String(address.pincode || address.postal_code || address.zip);
        }
        if (address.city) config.headers['x-customer-city'] = String(address.city);
      }
    }
  } catch {
    // Ignore JSON parse errors
  }

  return config;
});

/**
 * ============================================================================
 * UNIFIED IN-FLIGHT DEDUPLICATION & METADATA RESPONSE CACHING
 * ============================================================================
 * 1. In-flight request deduplication prevents concurrent identical GET calls
 *    triggered during initial mount, StrictMode double-rendering, or sub-component mounting.
 * 2. Short-lived memory cache for slow-changing catalog metadata eliminates
 *    duplicate round-trips when switching between Home, Browse, Shops, and Categories tabs.
 * 3. Automatic cache invalidation on mutations (cart updates, orders, addresses).
 */

const pendingRequests = new Map();
const apiCache = new Map();

// Endpoints with designated TTL (in ms) for memory caching
const CACHE_CONFIG = {
  '/catalog/sellers': 60000,
  '/catalog/banners': 60000,
  '/catalog/categories': 60000,
  '/catalog/categories/tree': 60000,
  '/catalog/brands': 60000,
  '/catalog/filters': 60000,
  '/catalog/recommended': 60000,
  '/catalog/deals': 60000,
  '/catalog/deals/featured': 60000,
  '/catalog/deals/categories': 60000,
  '/catalog/search/popular': 60000,
  '/catalog/search/trending': 60000,
  '/cart/coupons': 30000,
  '/customers/me': 30000,
  '/customers/me/addresses': 60000
};

export function clearApiCache(pattern = null) {
  if (!pattern) {
    apiCache.clear();
    return;
  }
  for (const key of apiCache.keys()) {
    if (key.includes(pattern)) {
      apiCache.delete(key);
    }
  }
}

function normalizePath(url) {
  if (!url) return '';
  const noQuery = url.split('?')[0];
  return noQuery.startsWith('/api/v1') ? noQuery.replace('/api/v1', '') : noQuery;
}

function getCacheTTL(url) {
  if (!url) return 0;
  const cleanUrl = normalizePath(url);
  return CACHE_CONFIG[cleanUrl] || 0;
}

function getRequestKey(method, url, config = {}) {
  const normMethod = (method || 'GET').toUpperCase();
  const rawUrl = url || config.url || '';
  const cleanUrl = normalizePath(rawUrl);

  let queryString = '';
  if (rawUrl.includes('?')) {
    queryString = rawUrl.split('?')[1] || '';
  }
  if (config.params) {
    try {
      const keys = Object.keys(config.params).sort();
      const pStr = keys.map((k) => `${k}=${encodeURIComponent(config.params[k])}`).join('&');
      queryString = queryString ? `${queryString}&${pStr}` : pStr;
    } catch {
      queryString = queryString ? `${queryString}&${config.params}` : String(config.params);
    }
  }

  const isPublicCatalog = cleanUrl.startsWith('/catalog/') || cleanUrl === '/cart/coupons';

  let locationContext = '';
  try {
    const rawAddress = getStorage('adab_selected_address') || getStorage('selectedAddress');
    if (rawAddress) {
      const addr = typeof rawAddress === 'string' ? JSON.parse(rawAddress) : rawAddress;
      locationContext = `${addr?.latitude || ''}_${addr?.longitude || ''}_${addr?.pincode || addr?.postal_code || ''}_${addr?.city || ''}`;
    }
  } catch {
    // Ignore JSON parse error
  }

  let authContext = 'public';
  if (!isPublicCatalog) {
    try {
      const token = getStorage('adab_auth_token') || getStorage('token');
      const uid = getStorage('userId') || getStorage('user_id');
      if (uid) authContext = uid;
      else if (token) authContext = token.slice(-16);
      else authContext = 'guest';
    } catch {
      authContext = 'guest';
    }
  }

  return `${normMethod}:${cleanUrl}:${queryString}:${authContext}:${locationContext}`;
}

function cloneResponse(res) {
  if (!res) return res;
  return {
    ...res,
    data: res.data !== null && typeof res.data === 'object'
      ? (Array.isArray(res.data) ? [...res.data] : { ...res.data })
      : res.data
  };
}

// Preserve original Axios request
const rawRequest = api.request.bind(api);

// Enhance api.request with in-flight deduplication & catalog caching
api.request = function customRequest(configOrUrl, maybeConfig) {
  let config;
  if (typeof configOrUrl === 'string') {
    config = maybeConfig || {};
    config.url = configOrUrl;
  } else {
    config = configOrUrl || {};
  }

  const method = (config.method || 'GET').toUpperCase();
  const rawUrl = config.url || '';
  const url = rawUrl.startsWith('/api/v1') ? rawUrl.replace('/api/v1', '') : rawUrl;

  // Mutations invalidate relevant caches
  if (method !== 'GET') {
    if (url.startsWith('/cart')) {
      clearApiCache('/cart/coupons');
    }
    if (url.startsWith('/customers/me/addresses')) {
      clearApiCache('/customers/me/addresses');
    }
    if (url.startsWith('/customers/me') || url.startsWith('/checkout') || url.startsWith('/orders') || url.startsWith('/payments')) {
      clearApiCache('/customers/me');
    }
    return rawRequest(config);
  }

  const key = getRequestKey(method, url, config);

  // 1. Check TTL cache
  const ttl = getCacheTTL(url);
  if (ttl > 0 && !config.skipCache) {
    const cached = apiCache.get(key);
    if (cached && (Date.now() - cached.timestamp < cached.ttl)) {
      return Promise.resolve(cloneResponse(cached.response));
    }
  }

  // 2. Check in-flight requests (concurrent deduplication)
  if (pendingRequests.has(key)) {
    return pendingRequests.get(key);
  }

  // 3. Issue new network request
  const requestPromise = rawRequest(config)
    .then((response) => {
      if (ttl > 0 && !config.skipCache && response?.status >= 200 && response?.status < 300) {
        apiCache.set(key, {
          response: cloneResponse(response),
          timestamp: Date.now(),
          ttl
        });
      }
      return response;
    })
    .finally(() => {
      pendingRequests.delete(key);
    });

  pendingRequests.set(key, requestPromise);
  return requestPromise;
};

// Ensure all HTTP method shortcuts route through customRequest (cache + deduplication + invalidation)
api.get = function customGet(url, config) {
  return api.request({ ...(config || {}), method: 'get', url });
};
['delete', 'head', 'options'].forEach((methodName) => {
  api[methodName] = function customNoBody(url, config) {
    return api.request({ ...(config || {}), method: methodName, url });
  };
});
['post', 'put', 'patch'].forEach((methodName) => {
  api[methodName] = function customWithBody(url, data, config) {
    return api.request({ ...(config || {}), method: methodName, url, data });
  };
});

export default api;

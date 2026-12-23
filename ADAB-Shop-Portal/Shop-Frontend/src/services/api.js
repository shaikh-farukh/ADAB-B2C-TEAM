import { createCachedApiClient, resolveApiBaseUrls, clearSharedApiCache } from '../utils/apiClientFactory';

const { apiV1Url } = resolveApiBaseUrls();

export const clearApiCache = clearSharedApiCache;

const api = createCachedApiClient({
  baseURL: apiV1Url,
  cacheScopePrefix: '',
});

export default api;

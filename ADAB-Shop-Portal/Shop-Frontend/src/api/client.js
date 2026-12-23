import { createCachedApiClient, resolveApiBaseUrls, clearSharedApiCache } from '../utils/apiClientFactory';

const { sellerApiUrl } = resolveApiBaseUrls();

export const clearApiClientCache = clearSharedApiCache;

const client = createCachedApiClient({
  baseURL: sellerApiUrl,
  cacheScopePrefix: '/seller',
});

export default client;

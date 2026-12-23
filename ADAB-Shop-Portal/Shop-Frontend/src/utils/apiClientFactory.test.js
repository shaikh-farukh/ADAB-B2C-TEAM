import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  resolveApiBaseUrls,
  createCachedApiClient,
  clearSharedApiCache,
} from './apiClientFactory';
import client from '../api/client';
import api from '../services/api';

describe('resolveApiBaseUrls', () => {
  it('defaults to localhost:5003 when env variables are empty or missing', () => {
    expect(resolveApiBaseUrls({})).toEqual({
      origin: 'http://localhost:5003',
      apiV1Url: 'http://localhost:5003/api/v1',
      sellerApiUrl: 'http://localhost:5003/api/v1/seller',
    });

    expect(resolveApiBaseUrls({ VITE_API_URL: '   ' })).toEqual({
      origin: 'http://localhost:5003',
      apiV1Url: 'http://localhost:5003/api/v1',
      sellerApiUrl: 'http://localhost:5003/api/v1/seller',
    });
  });

  it('derives consistent /api/v1 and /api/v1/seller URLs from origin, /api, /api/v1, or /api/v1/seller', () => {
    const expected = {
      origin: 'https://shop-api.adab.in',
      apiV1Url: 'https://shop-api.adab.in/api/v1',
      sellerApiUrl: 'https://shop-api.adab.in/api/v1/seller',
    };

    expect(resolveApiBaseUrls({ VITE_API_URL: 'https://shop-api.adab.in' })).toEqual(expected);
    expect(resolveApiBaseUrls({ VITE_API_URL: 'https://shop-api.adab.in/' })).toEqual(expected);
    expect(resolveApiBaseUrls({ VITE_API_URL: 'https://shop-api.adab.in/api' })).toEqual(expected);
    expect(resolveApiBaseUrls({ VITE_API_URL: 'https://shop-api.adab.in/api/' })).toEqual(expected);
    expect(resolveApiBaseUrls({ VITE_API_URL: 'https://shop-api.adab.in/api/v1' })).toEqual(expected);
    expect(resolveApiBaseUrls({ VITE_API_URL: 'https://shop-api.adab.in/api/v1/' })).toEqual(expected);
    expect(resolveApiBaseUrls({ VITE_API_URL: 'https://shop-api.adab.in/api/v1/seller' })).toEqual(expected);
    expect(resolveApiBaseUrls({ VITE_API_URL: 'https://shop-api.adab.in/api/v1/seller/' })).toEqual(expected);
  });

  it('preserves gateway path prefixes and supports relative proxy roots', () => {
    expect(resolveApiBaseUrls({ VITE_API_URL: 'https://gw.adab.in/shop/api/v1/seller/' })).toEqual({
      origin: 'https://gw.adab.in/shop',
      apiV1Url: 'https://gw.adab.in/shop/api/v1',
      sellerApiUrl: 'https://gw.adab.in/shop/api/v1/seller',
    });

    expect(resolveApiBaseUrls({ VITE_API_URL: '/' })).toEqual({
      origin: '',
      apiV1Url: '/api/v1',
      sellerApiUrl: '/api/v1/seller',
    });

    expect(resolveApiBaseUrls({ VITE_API_URL: '/api/v1' })).toEqual({
      origin: '',
      apiV1Url: '/api/v1',
      sellerApiUrl: '/api/v1/seller',
    });
  });

  it('uses legacy VITE_API_BASE_URL when VITE_API_URL is absent, prioritizing VITE_API_URL', () => {
    expect(resolveApiBaseUrls({ VITE_API_BASE_URL: 'https://legacy.adab.in/api' })).toEqual({
      origin: 'https://legacy.adab.in',
      apiV1Url: 'https://legacy.adab.in/api/v1',
      sellerApiUrl: 'https://legacy.adab.in/api/v1/seller',
    });

    expect(
      resolveApiBaseUrls({
        VITE_API_URL: 'https://primary.adab.in',
        VITE_API_BASE_URL: 'https://legacy.adab.in/api',
      })
    ).toEqual({
      origin: 'https://primary.adab.in',
      apiV1Url: 'https://primary.adab.in/api/v1',
      sellerApiUrl: 'https://primary.adab.in/api/v1/seller',
    });
  });

  it('configures exported api and client instances consistently', () => {
    expect(api.defaults.baseURL.endsWith('/api/v1')).toBe(true);
    expect(client.defaults.baseURL).toBe(`${api.defaults.baseURL}/seller`);
  });
});

describe('createCachedApiClient shared cache & invalidation', () => {
  beforeEach(() => {
    clearSharedApiCache();
    localStorage.clear();
  });

  it('shares TTL cache and invalidates across seller (/seller) and root (/api/v1) clients', async () => {
    let callCount = 0;
    const mockAdapter = vi.fn(async (config) => ({
      data: { ok: true, call: ++callCount, url: `${config.baseURL}${config.url}` },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }));

    const { apiV1Url, sellerApiUrl } = resolveApiBaseUrls({ VITE_API_URL: 'https://api.adab.in' });
    const sellerClient = createCachedApiClient({
      baseURL: sellerApiUrl,
      cacheScopePrefix: '/seller',
      disableCache: false,
      adapter: mockAdapter,
    });
    const rootApi = createCachedApiClient({
      baseURL: apiV1Url,
      cacheScopePrefix: '',
      disableCache: false,
      adapter: mockAdapter,
    });

    const first = await sellerClient.get('/listings');
    const second = await rootApi.get('/seller/listings');

    expect(first).toEqual({ ok: true, call: 1, url: 'https://api.adab.in/api/v1/seller/listings' });
    expect(second).toEqual(first);
    expect(mockAdapter).toHaveBeenCalledTimes(1);

    await rootApi.patch('/seller/listings/123/update-listing', { price: 99 });
    const afterMutation = await sellerClient.get('/listings');

    expect(afterMutation.call).toBe(3);
    expect(mockAdapter).toHaveBeenCalledTimes(3);
  });

  it('injects Authorization bearer token and skips cache on skipCache or _t param', async () => {
    localStorage.setItem('seller_token', 'jwt-abc-123');
    const mockAdapter = vi.fn(async (config) => ({
      data: { auth: config.headers.Authorization },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }));

    const sellerClient = createCachedApiClient({
      baseURL: 'https://api.adab.in/api/v1/seller',
      cacheScopePrefix: '/seller',
      disableCache: false,
      adapter: mockAdapter,
    });

    const res1 = await sellerClient.get('/orders');
    const res2 = await sellerClient.get('/orders', { skipCache: true });
    const res3 = await sellerClient.get('/orders', { params: { _t: 12345 } });

    expect(res1.auth).toBe('Bearer jwt-abc-123');
    expect(res2.auth).toBe('Bearer jwt-abc-123');
    expect(res3.auth).toBe('Bearer jwt-abc-123');
    expect(mockAdapter).toHaveBeenCalledTimes(3);
  });
});

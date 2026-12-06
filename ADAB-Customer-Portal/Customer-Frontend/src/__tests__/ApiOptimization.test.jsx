import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import api, { clearApiCache } from '../api/api';
import { CartAPI } from '../services/api';

describe('Customer Portal API Optimization & In-Flight Deduplication', () => {
  let originalAdapter;

  beforeEach(() => {
    clearApiCache();
    originalAdapter = api.defaults.adapter;
  });

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('1. Deduplicates concurrent in-flight GET requests to the same endpoint', async () => {
    let networkCallCount = 0;

    api.defaults.adapter = async (config) => {
      networkCallCount++;
      // Simulate small network latency
      await new Promise((r) => setTimeout(r, 15));
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: { success: true, data: [{ id: 'seller-1', name: 'Fresh Mart' }] }
      };
    };

    // Fire two identical GET calls concurrently
    const [res1, res2] = await Promise.all([
      api.get('/catalog/sellers'),
      api.get('/catalog/sellers')
    ]);

    expect(res1.data.success).toBe(true);
    expect(res2.data.success).toBe(true);
    expect(res1.data.data).toEqual(res2.data.data);

    // Should only execute 1 network call
    expect(networkCallCount).toBe(1);
  });

  it('2. Serves static catalog metadata from memory cache within TTL window', async () => {
    let networkCallCount = 0;

    api.defaults.adapter = async (config) => {
      networkCallCount++;
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: { success: true, data: [{ id: 'cat-1', name: 'Dairy & Eggs' }] }
      };
    };

    // First call: fresh fetch
    const firstRes = await api.get('/catalog/categories');
    expect(firstRes.data.success).toBe(true);
    expect(networkCallCount).toBe(1);

    // Second call: should serve from cache
    const secondRes = await api.get('/catalog/categories');
    expect(secondRes.data.success).toBe(true);
    expect(secondRes.data.data).toEqual(firstRes.data.data);
    expect(networkCallCount).toBe(1); // networkCallCount did NOT increment
  });

  it('3. Respects skipCache option when force refresh is requested', async () => {
    let networkCallCount = 0;

    api.defaults.adapter = async (config) => {
      networkCallCount++;
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: { success: true, data: [{ id: 'banner-1', title: 'Special Offer' }] }
      };
    };

    // First call
    await api.get('/catalog/banners');
    expect(networkCallCount).toBe(1);

    // Second call with skipCache
    await api.get('/catalog/banners', { skipCache: true });
    expect(networkCallCount).toBe(2);
  });

  it('4. Clears cache when clearApiCache() is invoked', async () => {
    let networkCallCount = 0;

    api.defaults.adapter = async (config) => {
      networkCallCount++;
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: { success: true, data: [{ id: 's-1' }] }
      };
    };

    await api.get('/catalog/sellers');
    expect(networkCallCount).toBe(1);

    clearApiCache();

    await api.get('/catalog/sellers');
    expect(networkCallCount).toBe(2);
  });

  it('5. Unified CartAPI.getCoupons shares deduplication and cache with api.get', async () => {
    let networkCallCount = 0;

    api.defaults.adapter = async (config) => {
      networkCallCount++;
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: { status: 'success', data: { coupons: [{ code: 'SAVE10', discount: 10 }] } }
      };
    };

    // Calling via CartAPI service
    const serviceCoupons = await CartAPI.getCoupons();
    expect(serviceCoupons.status).toBe('success');
    expect(networkCallCount).toBe(1);

    // Subsequent call via api.get receives cached coupons
    const directCoupons = await api.get('/cart/coupons');
    expect(directCoupons.data.status).toBe('success');
    expect(networkCallCount).toBe(1);
  });

  it('6. Caches /catalog/deals and /catalog/brands across Home, Offers, and Brands navigation', async () => {
    let dealsCalls = 0;
    let brandsCalls = 0;

    api.defaults.adapter = async (config) => {
      if (String(config.url).includes('/catalog/deals')) {
        dealsCalls++;
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: [{ id: 'deal-1' }] } };
      }
      brandsCalls++;
      return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: [{ id: 'brand-1', slug: 'amul' }] } };
    };

    await api.get('/catalog/deals');
    await api.get('/catalog/deals');
    await api.get('/catalog/brands');
    await api.get('/catalog/brands');

    expect(dealsCalls).toBe(1);
    expect(brandsCalls).toBe(1);
  });

  it('7. Invalidates /customers/me/addresses cache automatically after address mutation', async () => {
    let getCalls = 0;

    api.defaults.adapter = async (config) => {
      if ((config.method || 'GET').toUpperCase() === 'GET') {
        getCalls++;
        return { status: 200, statusText: 'OK', headers: {}, config, data: { status: 'success', data: [{ id: 'addr-1' }] } };
      }
      return { status: 201, statusText: 'Created', headers: {}, config, data: { status: 'success', data: { id: 'addr-2' } } };
    };

    await api.get('/customers/me/addresses');
    await api.get('/customers/me/addresses');
    expect(getCalls).toBe(1);

    await api.post('/customers/me/addresses', { city: 'Ahmedabad' });
    await api.get('/customers/me/addresses');
    expect(getCalls).toBe(2);
  });
});

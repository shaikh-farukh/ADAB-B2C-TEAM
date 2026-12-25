import { b2bApi } from './api';

/**
 * Exact API wrapper matching adab_b2b_standalone/frontend/services/*.ts.
 */
export const b2bLiveService = {
  // Auth
  login: (email: string, password: string) => b2bApi.post('/auth/login', { email, password }),
  signup: (payload: {
    full_name: string;
    email: string;
    mobile: string;
    company_name: string;
    role: 'manufacturer' | 'distributor' | 'shop';
    password: string;
  }) => b2bApi.post('/auth/signup', payload),
  requestOtp: (email: string) => b2bApi.post('/auth/otp/request', { email }),
  verifyOtp: (email: string, otp: string) => b2bApi.post('/auth/otp/verify', { email, otp }),
  getProfile: () => b2bApi.get('/auth/profile'),

  // Manufacturer
  getMfgProducts: (params?: any) => b2bApi.get('/manufacturers/products', { params }),
  addMfgProduct: (payload: any) => b2bApi.post('/manufacturers/products', payload),
  updateMfgProduct: (id: string, payload: any) => b2bApi.put(`/manufacturers/products/${id}`, payload),
  toggleMfgProductStatus: (id: string, status: 'active' | 'inactive') =>
    b2bApi.patch(`/manufacturers/products/${id}/status`, { status }),
  updateMfgWarehouse: (id: string, payload: { north_hub: number; south_hub: number; central_hub: number }) =>
    b2bApi.put(`/manufacturers/products/${id}/warehouses`, payload),

  getMfgOrders: (params?: any) => b2bApi.get('/manufacturers/orders', { params }),
  updateMfgOrderStatus: (id: string, status: string, notes?: string) =>
    b2bApi.patch(`/manufacturers/orders/${id}/status`, { status, notes }),
  acceptMfgOrder: (id: string, notes?: string) =>
    b2bApi.patch(`/manufacturers/orders/${id}/accept`, { notes }),
  dispatchMfgOrder: (id: string, payload: any) =>
    b2bApi.patch(`/manufacturers/orders/${id}/dispatch`, payload),

  // Distributor
  getDistInventory: () => b2bApi.get('/distributors/inventory'),
  publishDistProduct: (payload: { product_id: number; price: number; stock_quantity: number; is_published: boolean }) =>
    b2bApi.post('/distributors/inventory/publish', payload),
  getDistShopOrders: (status?: string) =>
    b2bApi.get('/distributors/shop-orders', { params: status && status !== 'all' ? { status } : {} }),
  acceptDistShopOrder: (id: string, notes?: string) =>
    b2bApi.patch(`/distributors/shop-orders/${id}/accept`, { notes }),
  packDistShopOrder: (id: string, notes?: string) =>
    b2bApi.patch(`/distributors/shop-orders/${id}/mark-packed`, { notes }),
  dispatchDistShopOrder: (id: string, payload: any) =>
    b2bApi.patch(`/distributors/shop-orders/${id}/dispatch`, payload),
  deliverDistShopOrder: (id: string, notes?: string) =>
    b2bApi.patch(`/distributors/shop-orders/${id}/mark-delivered`, { notes }),

  // Campaigns
  getCampaigns: () => b2bApi.get('/campaigns'),
  createCampaign: (payload: any) => b2bApi.post('/campaigns', payload),

  // Manufacturer Distributors, Requests, Territories, Settlements & Ledger
  getMfgDistributors: (params?: any) => b2bApi.get('/manufacturers/distributors', { params }),
  getMfgDistributorById: (id: string) => b2bApi.get(`/manufacturers/distributors/${id}`),
  getMfgRequests: (params?: any) => b2bApi.get('/manufacturers/requests', { params }),
  acceptMfgRequest: (id: string | number) => b2bApi.patch(`/manufacturers/requests/${id}/accept`),
  rejectMfgRequest: (id: string | number) => b2bApi.patch(`/manufacturers/requests/${id}/reject`),
  getMfgTerritories: () => b2bApi.get('/manufacturers/distributors/territories'),
  assignMfgTerritory: (payload: any) => b2bApi.post('/manufacturers/distributors/territories', payload),
  deleteMfgTerritory: (id: string) => b2bApi.delete(`/manufacturers/distributors/territories/${id}`),
  getSettlements: (manufacturerId?: string | number) =>
    b2bApi.get('/settlements', { params: manufacturerId ? { manufacturer_id: manufacturerId } : {} }),

  // Distributor Manufacturers, Requests, Catalog, Cart, Orders & Territory
  getDistManufacturers: (params?: any) => b2bApi.get('/distributors/manufacturers', { params }),
  getDistManufacturerById: (id: string) => b2bApi.get(`/distributors/manufacturers/${id}`),
  sendDistPartnershipRequest: (payload: { manufacturer_id: number; name: string; description: string }) =>
    b2bApi.post('/distributors/requests', payload),
  getDistRequestStatus: () => b2bApi.get('/distributors/requests/my-status'),
  createDistRFQ: (payload: any) => b2bApi.post('/distributors/requests', { ...payload, request_type: 'RFQ' }),
  getDistCatalog: (params?: any) => b2bApi.get('/distributors/catalog', { params }),
  addToDistCart: (payload: { product_id: number; quantity: number }) => b2bApi.post('/distributors/cart', payload),
  getDistTerritory: () => b2bApi.get('/distributors/territory'),
  updateDistTerritory: (pincodes: string[]) => b2bApi.put('/distributors/territory', { pincodes }),

  // Fleet / Logistics (shared B2B)
  getLogisticsProviders: () => b2bApi.get('/logistics-providers'),
  createLogisticsProvider: (data: any) => b2bApi.post('/logistics-providers', data),
  toggleLogisticsProvider: (id: string, status: 'active' | 'inactive') =>
    b2bApi.patch(`/logistics-providers/${id}/status`, { status }),
  getDrivers: () => b2bApi.get('/drivers'),
  createDriver: (data: any) => b2bApi.post('/drivers', data),
  getVehicles: () => b2bApi.get('/vehicles'),
  createVehicle: (data: any) => b2bApi.post('/vehicles', data),
};

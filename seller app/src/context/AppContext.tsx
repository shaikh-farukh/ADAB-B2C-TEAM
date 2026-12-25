import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import {
  AuditLog,
  CampaignItem,
  CartItem,
  CreditTx,
  DeliveryZone,
  FleetDriver,
  FleetVehicle,
  LogisticsProvider,
  MessageThread,
  NotificationItem,
  OfferItem,
  OrderRecord,
  OrderStatus,
  PartnerEntity,
  Product,
  ReturnRequest,
  UserProfile,
  UserRole,
} from '../types';
import {
  AuthSource,
  clearAuthSession,
  extractArray,
  getApiErrorMessage,
  loadAuthSession,
  saveAuthSession,
} from '../services/api';
import { sellerLiveService } from '../services/sellerLiveService';
import { b2bLiveService } from '../services/b2bLiveService';
import {
  mapCampaign,
  mapDriver,
  mapNotification,
  mapOffer,
  mapOrder,
  mapPartner,
  mapProduct,
  mapProvider,
  mapReturn,
  mapThread,
  mapTx,
  mapVehicle,
} from '../utils/mappers';

const EMPTY_USER: UserProfile = {
  name: '',
  businessName: '',
  email: '',
  phone: '',
  kycApproved: false,
  kycSteps: { step1: false, step2: false, step3: false, step4: false, step5: false },
  storeOpen: true,
  language: 'English',
  notificationsEnabled: true,
  roles: ['seller', 'distributor', 'manufacturer'],
  pointsBalance: 0,
  creditLimit: 0,
  creditUsed: 0,
};

interface AppContextValue {
  isAuthenticated: boolean;
  isDemoMode: boolean;
  authSource: AuthSource | null;
  loading: boolean;
  error: string | null;
  role: UserRole;
  user: UserProfile;
  products: Product[];
  cart: CartItem[];
  posCart: CartItem[];
  orders: OrderRecord[];
  transactions: CreditTx[];
  returns: ReturnRequest[];
  offers: OfferItem[];
  notifications: NotificationItem[];
  threads: MessageThread[];
  partners: PartnerEntity[];
  drivers: FleetDriver[];
  vehicles: FleetVehicle[];
  providers: LogisticsProvider[];
  zones: DeliveryZone[];
  auditLogs: AuditLog[];
  campaigns: CampaignItem[];

  // Actions
  login: (identifier: string, password: string) => Promise<void>;
  signup: (name: string, businessName: string, email: string, phone: string, password?: string) => Promise<void>;
  logout: () => void;
  switchRole: (role: UserRole) => void;
  refreshAllData: () => Promise<void>;
  updateUser: (patch: Partial<UserProfile>) => Promise<void>;
  completeKycStep: (step: keyof UserProfile['kycSteps']) => Promise<void>;

  // Catalog / Cart / POS
  addToCart: (product: Product, qty?: number) => void;
  updateCartQty: (productId: string, qty: number) => void;
  clearCart: () => void;
  addToPos: (product: Product) => void;
  updatePosQty: (productId: string, qty: number) => void;
  completePosSale: (paymentMethod: string) => Promise<OrderRecord | null>;
  placeOrder: (paymentMethod: string, partyName?: string) => Promise<OrderRecord | null>;

  // Products / Inventory
  adjustStock: (productId: string, delta: number) => Promise<void>;
  toggleProductActive: (productId: string) => Promise<void>;
  addProduct: (p: Omit<Product, 'id' | 'rating' | 'active'>) => Promise<void>;
  updateProductPrice: (productId: string, price: number, wholesalePrice: number) => Promise<void>;

  // Orders / Returns
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  updateReturnStatus: (returnId: string, status: ReturnRequest['status']) => Promise<void>;

  // Credit / Offers / Campaigns
  recordPayment: (amount: number, title: string) => Promise<void>;
  toggleOffer: (offerId: string) => Promise<void>;
  toggleCampaign: (campaignId: string) => Promise<void>;
  toggleProvider: (providerId: string) => Promise<void>;
  toggleZone: (zoneId: string) => void;
  updatePartnerStatus: (partnerId: string, status: 'Approved' | 'Rejected') => void;

  // Comms / Notifications
  markAllNotificationsRead: () => Promise<void>;
  sendMessage: (threadId: string, text: string) => Promise<void>;
  redeemPoints: (cost: number, rewardName: string) => boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authSource, setAuthSource] = useState<AuthSource | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState<UserRole>('seller');

  // NO demo/mock data seeded — populated exclusively from live database backends
  const [user, setUser] = useState<UserProfile>(EMPTY_USER);
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [posCart, setPosCart] = useState<CartItem[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [transactions, setTransactions] = useState<CreditTx[]>([]);
  const [returns, setReturns] = useState<ReturnRequest[]>([]);
  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [threads, setThreads] = useState<MessageThread[]>([]);
  const [partners, setPartners] = useState<PartnerEntity[]>([]);
  const [drivers, setDrivers] = useState<FleetDriver[]>([]);
  const [vehicles, setVehicles] = useState<FleetVehicle[]>([]);
  const [providers, setProviders] = useState<LogisticsProvider[]>([]);
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);

  const refreshAllData = useCallback(async (targetRole: UserRole = role) => {
    setLoading(true);
    setError(null);
    const errors: string[] = [];

    if (targetRole === 'seller') {
      const results = await Promise.allSettled([
        sellerLiveService.getProfile(),
        sellerLiveService.getStore(),
        sellerLiveService.getListings(),
        sellerLiveService.getOrders(),
        sellerLiveService.getReturns(),
        sellerLiveService.getCoupons(),
        sellerLiveService.getNotifications(),
        sellerLiveService.getThreads(),
        sellerLiveService.getFinanceTransactions(),
        sellerLiveService.getCreditBalance(),
        sellerLiveService.getPoints(),
        sellerLiveService.getNearbyStores(),
        sellerLiveService.getOtherStoreBrands(),
      ]);

      const [profR, storeR, listR, ordR, retR, coupR, notifR, thrR, txR, credR, ptsR, nearR, brandR] = results;

      if (profR.status === 'fulfilled') {
        const p = profR.value.data?.data ?? profR.value.data ?? {};
        const s = storeR.status === 'fulfilled' ? storeR.value.data?.data ?? storeR.value.data ?? {} : {};
        setUser((prev) => ({
          ...prev,
          name: p.full_name ?? p.name ?? prev.name,
          email: p.email ?? prev.email,
          phone: p.phone ?? prev.phone,
          businessName: s.store_name ?? p.store_name ?? prev.businessName,
          kycApproved: Boolean(s.is_kyc_approved ?? p.is_kyc_approved ?? prev.kycApproved),
          storeOpen: s.is_open !== undefined ? Boolean(s.is_open) : prev.storeOpen,
        }));
      } else {
        errors.push(`Seller profile: ${getApiErrorMessage(profR.reason)}`);
      }

      if (listR.status === 'fulfilled') setProducts(extractArray(listR.value.data).map(mapProduct));
      if (ordR.status === 'fulfilled') setOrders(extractArray(ordR.value.data).map(mapOrder));
      if (retR.status === 'fulfilled') setReturns(extractArray(retR.value.data).map(mapReturn));
      if (coupR.status === 'fulfilled') setOffers(extractArray(coupR.value.data).map(mapOffer));
      if (notifR.status === 'fulfilled') setNotifications(extractArray(notifR.value.data).map(mapNotification));
      if (thrR.status === 'fulfilled') setThreads(extractArray(thrR.value.data).map(mapThread));
      if (txR.status === 'fulfilled') setTransactions(extractArray(txR.value.data).map(mapTx));

      if (credR.status === 'fulfilled') {
        const c = credR.value.data?.data ?? credR.value.data ?? {};
        setUser((prev) => ({
          ...prev,
          creditLimit: Number(c.credit_limit ?? c.limit ?? prev.creditLimit),
          creditUsed: Number(c.used_credit ?? c.used ?? prev.creditUsed),
        }));
      }
      if (ptsR.status === 'fulfilled') {
        const pts = ptsR.value.data?.data ?? ptsR.value.data ?? {};
        setUser((prev) => ({ ...prev, pointsBalance: Number(pts.balance ?? pts.points ?? prev.pointsBalance) }));
      }
      const nextPartners: PartnerEntity[] = [];
      if (nearR.status === 'fulfilled') nextPartners.push(...extractArray(nearR.value.data).map((r) => mapPartner(r, 'store')));
      if (brandR.status === 'fulfilled') nextPartners.push(...extractArray(brandR.value.data).map((r) => mapPartner(r, 'brand')));
      if (nextPartners.length > 0) setPartners(nextPartners);
    } else if (targetRole === 'distributor') {
      const results = await Promise.allSettled([
        b2bLiveService.getProfile(),
        b2bLiveService.getDistInventory(),
        b2bLiveService.getDistShopOrders(),
        b2bLiveService.getDistManufacturers(),
        b2bLiveService.getLogisticsProviders(),
        b2bLiveService.getDrivers(),
        b2bLiveService.getVehicles(),
      ]);
      const [profR, invR, ordR, mfgR, provR, drvR, vehR] = results;
      if (profR.status === 'fulfilled') {
        const p = profR.value.data?.data ?? profR.value.data ?? {};
        setUser((prev) => ({
          ...prev,
          name: p.full_name ?? p.name ?? prev.name,
          email: p.email ?? prev.email,
          phone: p.mobile ?? p.phone ?? prev.phone,
          businessName: p.company_name ?? prev.businessName,
        }));
      } else {
        errors.push(`B2B profile: ${getApiErrorMessage(profR.reason)}`);
      }
      if (invR.status === 'fulfilled') setProducts(extractArray(invR.value.data).map(mapProduct));
      if (ordR.status === 'fulfilled') setOrders(extractArray(ordR.value.data).map(mapOrder));
      if (mfgR.status === 'fulfilled') setPartners(extractArray(mfgR.value.data).map((r) => mapPartner(r, 'manufacturer')));
      if (provR.status === 'fulfilled') setProviders(extractArray(provR.value.data).map(mapProvider));
      if (drvR.status === 'fulfilled') setDrivers(extractArray(drvR.value.data).map(mapDriver));
      if (vehR.status === 'fulfilled') setVehicles(extractArray(vehR.value.data).map(mapVehicle));
    } else {
      const results = await Promise.allSettled([
        b2bLiveService.getProfile(),
        b2bLiveService.getMfgProducts(),
        b2bLiveService.getMfgOrders(),
        b2bLiveService.getMfgDistributors(),
        b2bLiveService.getMfgRequests(),
        b2bLiveService.getCampaigns(),
        b2bLiveService.getLogisticsProviders(),
        b2bLiveService.getDrivers(),
        b2bLiveService.getVehicles(),
      ]);
      const [profR, prodR, ordR, distR, reqR, campR, provR, drvR, vehR] = results;
      if (profR.status === 'fulfilled') {
        const p = profR.value.data?.data ?? profR.value.data ?? {};
        setUser((prev) => ({
          ...prev,
          name: p.full_name ?? p.name ?? prev.name,
          email: p.email ?? prev.email,
          phone: p.mobile ?? p.phone ?? prev.phone,
          businessName: p.company_name ?? prev.businessName,
        }));
      } else {
        errors.push(`B2B profile: ${getApiErrorMessage(profR.reason)}`);
      }
      if (prodR.status === 'fulfilled') setProducts(extractArray(prodR.value.data).map(mapProduct));
      if (ordR.status === 'fulfilled') setOrders(extractArray(ordR.value.data).map(mapOrder));
      const nextPartners: PartnerEntity[] = [];
      if (distR.status === 'fulfilled') nextPartners.push(...extractArray(distR.value.data).map((r) => mapPartner(r, 'distributor')));
      if (reqR.status === 'fulfilled') nextPartners.push(...extractArray(reqR.value.data).map((r) => mapPartner({ ...r, status: r.status || 'Pending' }, 'distributor')));
      setPartners(nextPartners);
      if (campR.status === 'fulfilled') setCampaigns(extractArray(campR.value.data).map(mapCampaign));
      if (provR.status === 'fulfilled') setProviders(extractArray(provR.value.data).map(mapProvider));
      if (drvR.status === 'fulfilled') setDrivers(extractArray(drvR.value.data).map(mapDriver));
      if (vehR.status === 'fulfilled') setVehicles(extractArray(vehR.value.data).map(mapVehicle));
    }

    if (errors.length > 0) setError(errors.join('\n'));
    setLoading(false);
  }, [role]);

  // Restore saved live session token if present
  useEffect(() => {
    loadAuthSession().then(({ token, source }) => {
      if (token && source) {
        setAuthSource(source);
        setIsAuthenticated(true);
        const initialRole: UserRole = source === 'seller' ? 'seller' : 'distributor';
        setRole(initialRole);
        refreshAllData(initialRole);
      }
    });
  }, []);

  const login = async (identifier: string, password: string) => {
    setLoading(true);
    setError(null);
    let lastErr: unknown = null;

    // 1. Try Seller Backend (:5003)
    try {
      const res = await sellerLiveService.login(identifier.trim(), password);
      const token = res.data?.token ?? res.data?.data?.token ?? res.data?.accessToken;
      if (!token) throw new Error('Seller login response did not include an auth token.');
      await saveAuthSession(token, 'seller');
      setAuthSource('seller');
      setRole('seller');
      setIsAuthenticated(true);
      await refreshAllData('seller');
      return;
    } catch (err) {
      lastErr = err;
    }

    // 2. Try B2B Backend (:5000)
    try {
      const res = await b2bLiveService.login(identifier.trim(), password);
      const token = res.data?.token ?? res.data?.data?.token ?? res.data?.accessToken;
      const roleFromServer = String(res.data?.user?.role ?? res.data?.data?.role ?? 'distributor').toLowerCase();
      const resolvedRole: UserRole =
        roleFromServer === 'manufacturer' ? 'manufacturer' : roleFromServer === 'shop' ? 'seller' : 'distributor';
      if (token) {
        await saveAuthSession(token, 'b2b');
      }
      setAuthSource('b2b');
      setRole(resolvedRole);
      setIsAuthenticated(true);
      await refreshAllData(resolvedRole);
      return;
    } catch (err) {
      lastErr = err;
    }

    setLoading(false);
    const msg = getApiErrorMessage(lastErr, 'Invalid credentials or backends are not running.');
    setError(msg);
    Alert.alert('Login Failed', msg);
    throw new Error(msg);
  };

  const signup = async (name: string, businessName: string, email: string, phone: string, password = 'ChangeMe@123') => {
    setLoading(true);
    try {
      await sellerLiveService.signup({
        phone,
        password,
        full_name: name,
        email,
        store_name: businessName,
      });
      await login(phone || email, password);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Signup failed.');
      Alert.alert('Signup Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    clearAuthSession();
    setIsAuthenticated(false);
    setAuthSource(null);
    setUser(EMPTY_USER);
    setProducts([]);
    setOrders([]);
    setTransactions([]);
    setReturns([]);
    setOffers([]);
    setNotifications([]);
    setThreads([]);
    setPartners([]);
    setDrivers([]);
    setVehicles([]);
    setProviders([]);
    setCampaigns([]);
    setCart([]);
    setPosCart([]);
  };

  const switchRole = (next: UserRole) => {
    setRole(next);
    if (isAuthenticated) refreshAllData(next);
  };

  const updateUser = async (patch: Partial<UserProfile>) => {
    try {
      if (role === 'seller') {
        if (patch.storeOpen !== undefined) await sellerLiveService.updateStore({ is_open: patch.storeOpen });
        if (patch.businessName !== undefined) await sellerLiveService.updateStore({ store_name: patch.businessName });
        if (patch.language !== undefined || patch.notificationsEnabled !== undefined) {
          await sellerLiveService.updateSettings({
            language: patch.language,
            notifications_enabled: patch.notificationsEnabled,
          });
        }
      }
      setUser((prev) => ({ ...prev, ...patch }));
    } catch (err) {
      Alert.alert('Update Failed', getApiErrorMessage(err));
    }
  };

  const completeKycStep = async (step: keyof UserProfile['kycSteps']) => {
    const slugMap = {
      step1: 'stage-1-store-profile',
      step2: 'stage-2-business-kyc',
      step3: 'stage-3-bank-settlement',
      step4: 'stage-4-store-operations',
      step5: 'stage-5-b2b-credit-terms',
    };
    try {
      await sellerLiveService.saveOnboardingStep(slugMap[step], {});
      setUser((prev) => ({ ...prev, kycSteps: { ...prev.kycSteps, [step]: true } }));
    } catch (err) {
      Alert.alert('KYC Step Failed', getApiErrorMessage(err));
    }
  };

  const addToCart = (product: Product, qty = 1) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        return prev.map((c) => (c.product.id === product.id ? { ...c, qty: c.qty + qty } : c));
      }
      return [...prev, { product, qty: Math.max(qty, product.moq || 1) }];
    });
  };

  const updateCartQty = (productId: string, qty: number) => {
    setCart((prev) =>
      qty <= 0 ? prev.filter((c) => c.product.id !== productId) : prev.map((c) => (c.product.id === productId ? { ...c, qty } : c))
    );
  };

  const clearCart = () => setCart([]);

  const addToPos = (product: Product) => {
    setPosCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) return prev.map((c) => (c.product.id === product.id ? { ...c, qty: c.qty + 1 } : c));
      return [...prev, { product, qty: 1 }];
    });
  };

  const updatePosQty = (productId: string, qty: number) => {
    setPosCart((prev) =>
      qty <= 0 ? prev.filter((c) => c.product.id !== productId) : prev.map((c) => (c.product.id === productId ? { ...c, qty } : c))
    );
  };

  const completePosSale = async (paymentMethod: string) => {
    try {
      const res = await sellerLiveService.checkoutPOS(
        posCart.map((c) => ({ productId: c.product.id, quantity: c.qty, price: c.product.price })),
        paymentMethod
      );
      setPosCart([]);
      await refreshAllData('seller');
      return mapOrder(res.data?.data ?? res.data ?? {});
    } catch (err) {
      Alert.alert('POS Sale Failed', getApiErrorMessage(err));
      return null;
    }
  };

  const placeOrder = async (paymentMethod: string) => {
    try {
      const res = await sellerLiveService.placePurchaseOrder({
        items: cart.map((c) => ({ productId: c.product.id, quantity: c.qty, price: c.product.wholesalePrice })),
        paymentMethod,
      });
      setCart([]);
      await refreshAllData(role);
      return mapOrder(res.data?.data ?? res.data ?? {});
    } catch (err) {
      Alert.alert('Order Failed', getApiErrorMessage(err));
      return null;
    }
  };

  const adjustStock = async (productId: string, delta: number) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    const nextStock = Math.max(0, prod.stock + delta);
    try {
      if (role === 'manufacturer') {
        await b2bLiveService.updateMfgProduct(productId, { stock_quantity: nextStock });
      } else {
        await sellerLiveService.updateListing(productId, { stock_quantity: nextStock });
      }
      await refreshAllData(role);
    } catch (err) {
      Alert.alert('Stock Update Failed', getApiErrorMessage(err));
    }
  };

  const toggleProductActive = async (productId: string) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    const nextStatus = prod.active ? 'inactive' : 'active';
    try {
      if (role === 'manufacturer') {
        await b2bLiveService.toggleMfgProductStatus(productId, nextStatus);
      } else {
        await sellerLiveService.updateListing(productId, { status: nextStatus, is_active: !prod.active });
      }
      await refreshAllData(role);
    } catch (err) {
      Alert.alert('Toggle Failed', getApiErrorMessage(err));
    }
  };

  const addProduct = async (p: Omit<Product, 'id' | 'rating' | 'active'>) => {
    try {
      if (role === 'manufacturer') {
        await b2bLiveService.addMfgProduct({
          name: p.name,
          sku: p.sku,
          mrp: p.mrp,
          price: p.wholesalePrice,
          stock_quantity: p.stock,
          moq: p.moq,
        });
      } else {
        await sellerLiveService.createListing({
          title: p.name,
          sku: p.sku,
          mrp: p.mrp,
          selling_price: p.price,
          wholesale_price: p.wholesalePrice,
          stock_quantity: p.stock,
          moq: p.moq,
        });
      }
      await refreshAllData(role);
    } catch (err) {
      Alert.alert('Add Product Failed', getApiErrorMessage(err));
    }
  };

  const updateProductPrice = async (productId: string, price: number, wholesalePrice: number) => {
    try {
      if (role === 'manufacturer') {
        await b2bLiveService.updateMfgProduct(productId, { price: wholesalePrice });
      } else {
        await sellerLiveService.updateListingPricing(productId, { selling_price: price, wholesale_price: wholesalePrice });
      }
      await refreshAllData(role);
    } catch (err) {
      Alert.alert('Price Update Failed', getApiErrorMessage(err));
    }
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      if (role === 'manufacturer') {
        await b2bLiveService.updateMfgOrderStatus(orderId, status.toLowerCase());
      } else if (role === 'distributor') {
        if (status === 'Packing') await b2bLiveService.packDistShopOrder(orderId);
        else if (status === 'In Transit' || status === 'Dispatched') await b2bLiveService.dispatchDistShopOrder(orderId, {});
        else if (status === 'Delivered') await b2bLiveService.deliverDistShopOrder(orderId);
        else await b2bLiveService.acceptDistShopOrder(orderId);
      } else {
        await sellerLiveService.updateOrderStatus(orderId, status.toLowerCase());
      }
      await refreshAllData(role);
    } catch (err) {
      Alert.alert('Order Update Failed', getApiErrorMessage(err));
    }
  };

  const updateReturnStatus = async (returnId: string, status: ReturnRequest['status']) => {
    try {
      await sellerLiveService.updateReturnStatus(returnId, status.toLowerCase());
      await refreshAllData('seller');
    } catch (err) {
      Alert.alert('Return Update Failed', getApiErrorMessage(err));
    }
  };

  const recordPayment = async (amount: number, title: string) => {
    try {
      // Find first due transaction to pay via Khata endpoint, or create a Razorpay order
      const dueTx = transactions.find((t) => t.status === 'Due');
      if (dueTx && dueTx.ref) {
        await sellerLiveService.payKhataOrder(dueTx.ref);
      } else {
        await sellerLiveService.createRazorpayOrder({
          amount,
          context_type: 'credit_repayment',
          metadata: { title },
        });
      }
      await refreshAllData(role);
      Alert.alert('Payment Initiated', `Payment request for ₹${amount.toLocaleString('en-IN')} sent to backend.`);
    } catch (err) {
      Alert.alert('Payment Failed', getApiErrorMessage(err));
    }
  };

  const toggleOffer = async (offerId: string) => {
    const offer = offers.find((o) => o.id === offerId);
    if (!offer) return;
    try {
      await sellerLiveService.updateCoupon(offerId, { is_active: !offer.active });
      await refreshAllData('seller');
    } catch (err) {
      Alert.alert('Offer Update Failed', getApiErrorMessage(err));
    }
  };

  const toggleCampaign = async () => {
    await refreshAllData(role);
  };

  const toggleProvider = async (providerId: string) => {
    const p = providers.find((x) => x.id === providerId);
    if (!p) return;
    try {
      await b2bLiveService.toggleLogisticsProvider(providerId, p.active ? 'inactive' : 'active');
      await refreshAllData(role);
    } catch (err) {
      Alert.alert('Provider Update Failed', getApiErrorMessage(err));
    }
  };

  const toggleZone = (zoneId: string) =>
    setZones((prev) => prev.map((z) => (z.id === zoneId ? { ...z, active: !z.active } : z)));

  const updatePartnerStatus = async (partnerId: string, status: 'Approved' | 'Rejected') => {
    try {
      if (role === 'manufacturer') {
        if (status === 'Approved') await b2bLiveService.acceptMfgRequest(partnerId);
        else await b2bLiveService.rejectMfgRequest(partnerId);
        await refreshAllData('manufacturer');
      } else {
        setPartners((prev) => prev.map((p) => (p.id === partnerId ? { ...p, status } : p)));
      }
    } catch (err) {
      Alert.alert('Request Update Failed', getApiErrorMessage(err));
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await sellerLiveService.markAllNotificationsRead();
      await refreshAllData(role);
    } catch (err) {
      Alert.alert('Error', getApiErrorMessage(err));
    }
  };

  const sendMessage = async (threadId: string, text: string) => {
    try {
      await sellerLiveService.sendThreadMessage(threadId, text);
      await refreshAllData('seller');
    } catch (err) {
      Alert.alert('Message Failed', getApiErrorMessage(err));
    }
  };

  const redeemPoints = () => false;

  return (
    <AppContext.Provider
      value={{
        isAuthenticated,
        isDemoMode: false,
        authSource,
        loading,
        error,
        role,
        user,
        products,
        cart,
        posCart,
        orders,
        transactions,
        returns,
        offers,
        notifications,
        threads,
        partners,
        drivers,
        vehicles,
        providers,
        zones,
        auditLogs,
        campaigns,
        login,
        signup,
        logout,
        switchRole,
        refreshAllData,
        updateUser,
        completeKycStep,
        addToCart,
        updateCartQty,
        clearCart,
        addToPos,
        updatePosQty,
        completePosSale,
        placeOrder,
        adjustStock,
        toggleProductActive,
        addProduct,
        updateProductPrice,
        updateOrderStatus,
        updateReturnStatus,
        recordPayment,
        toggleOffer,
        toggleCampaign,
        toggleProvider,
        toggleZone,
        updatePartnerStatus,
        markAllNotificationsRead,
        sendMessage,
        redeemPoints,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

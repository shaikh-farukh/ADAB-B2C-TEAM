import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import {
  CartAPI,
  CustomerAPI,
  HealthAPI,
  OrderAPI,
  CatalogAPI,
  WishlistAPI,
} from '../services/api';
import {
  STORAGE_KEYS,
  getJsonStorage,
  getOrCreateSessionToken,
  isValidUuid,
  resetSessionToken,
  setJsonStorage,
} from '../services/storage';

const AppContext = createContext(null);

const EMPTY_CART = {
  cart: null,
  items: [],
  stores: [],
  summary: { subtotal: 0, grand_total: 0, delivery_fee: 29, discount: 0 },
};

const EMPTY_HOME = {
  banners: [],
  categories: [],
  recommended: [],
  deals: [],
  dealCategories: [],
  featuredStores: [],
};

const INACTIVE_ORDER_STATUSES = new Set([
  'DELIVERED',
  'CANCELLED',
  'RETURNED',
  'REFUNDED',
  'FAILED',
]);

function buildLocationParams(loc) {
  if (!loc) return {};
  const params = {};
  if (loc.latitude) params.latitude = loc.latitude;
  if (loc.longitude) params.longitude = loc.longitude;
  const pin = loc.pincode || loc.postal_code || loc.zip;
  if (pin) params.pincode = pin;
  if (loc.city) params.city = loc.city;
  return params;
}

export function AppProvider({ children }) {
  const [bootstrapped, setBootstrapped] = useState(false);
  const [backendStatus, setBackendStatus] = useState({
    connected: false,
    checking: true,
    dbTime: null,
    error: null,
  });

  const [currentUser, setCurrentUser] = useState(null);
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [guestLocation, setGuestLocation] = useState(null);

  const [cartData, setCartData] = useState(EMPTY_CART);
  const [loadingCart, setLoadingCart] = useState(false);
  const [busyCartIds, setBusyCartIds] = useState({});
  const [selectedDeliverySpeed, setSelectedDeliverySpeed] = useState('EXPRESS_30M');
  const [validationIssues, setValidationIssues] = useState([]);
  const [wishlist, setWishlist] = useState([]);

  const [ordersList, setOrdersList] = useState([]);
  const [lastPlacedOrder, setLastPlacedOrder] = useState(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [points, setPoints] = useState(0);
  const [walletBalance, setWalletBalance] = useState(0);

  const [nearbyStores, setNearbyStores] = useState([]);
  const [storeCount, setStoreCount] = useState(null);
  const [homeCatalog, setHomeCatalog] = useState(EMPTY_HOME);
  const [brands, setBrands] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [loadingLocationData, setLoadingLocationData] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState([]);
  const [trendingSearches, setTrendingSearches] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [suggestionsError, setSuggestionsError] = useState(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [toastMessage, setToastMessage] = useState(null);
  const toastTimerRef = useRef(null);
  const isMountedRef = useRef(true);
  const didInitRef = useRef(false);

  const currentUserRef = useRef(currentUser);
  const selectedAddressRef = useRef(selectedAddress);
  const guestLocationRef = useRef(guestLocation);
  const storeCountRef = useRef(storeCount);
  const cartItemsCountRef = useRef(0);

  currentUserRef.current = currentUser;
  selectedAddressRef.current = selectedAddress;
  guestLocationRef.current = guestLocation;
  storeCountRef.current = storeCount;
  cartItemsCountRef.current = Array.isArray(cartData?.items) ? cartData.items.length : 0;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = useCallback((message) => {
    if (!message) return;
    setToastMessage(String(message));
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) setToastMessage(null);
    }, 2600);
  }, []);

  const checkBackendHealth = useCallback(async () => {
    try {
      const data = await HealthAPI.check();
      if (!isMountedRef.current) return false;
      const ok = data?.status === 'ok';
      setBackendStatus({
        connected: ok,
        checking: false,
        dbTime: data?.db_time || null,
        error: ok ? null : 'Backend reported unhealthy status',
      });
      return ok;
    } catch (err) {
      if (!isMountedRef.current) return false;
      setBackendStatus({
        connected: false,
        checking: false,
        dbTime: null,
        error: err.message || 'Unable to reach Customer-Backend',
      });
      return false;
    }
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      setLoadingCart(true);
      const res = await CartAPI.getCart();
      if (isMountedRef.current && res?.status === 'success' && res?.data) {
        setCartData({
          cart: res.data.cart || null,
          items: Array.isArray(res.data.items) ? res.data.items : [],
          stores: Array.isArray(res.data.stores) ? res.data.stores : [],
          summary: res.data.summary || EMPTY_CART.summary,
        });
      }
    } catch {
      // Keep current cart state when offline
    } finally {
      if (isMountedRef.current) setLoadingCart(false);
    }
  }, []);

  const refreshWishlist = useCallback(async (userOverride = null) => {
    const user = userOverride || currentUserRef.current;
    if (!user?.id) {
      if (isMountedRef.current) setWishlist([]);
      return;
    }
    try {
      const res = await WishlistAPI.getWishlist();
      const raw = Array.isArray(res) ? res : res?.wishlist || res?.data || [];
      if (isMountedRef.current && Array.isArray(raw)) {
        setWishlist(
          raw
            .map((item) =>
              typeof item === 'object'
                ? item.productId || item.listing_id || item.product_id || item.id
                : item
            )
            .filter(Boolean)
        );
      }
    } catch {
      // Ignore wishlist fetch error
    }
  }, []);

  const refreshOrders = useCallback(async (userOverride = null) => {
    const user = userOverride || currentUserRef.current;
    const uid = user?.id || user?.userId;
    if (!uid || !isValidUuid(String(uid))) {
      if (isMountedRef.current) setOrdersList([]);
      return;
    }
    try {
      const res = await OrderAPI.getOrders(uid);
      if (isMountedRef.current) {
        setOrdersList(res?.status === 'success' && Array.isArray(res?.data) ? res.data : []);
      }
    } catch {
      if (isMountedRef.current) setOrdersList([]);
    }
  }, []);

  const refreshNotifications = useCallback(async (userOverride = null) => {
    const user = userOverride || currentUserRef.current;
    if (!user?.id) {
      if (isMountedRef.current) setUnreadNotifications(0);
      return;
    }
    try {
      const res = await CustomerAPI.getUnreadNotificationCount();
      const count =
        typeof res?.data?.unread_count === 'number'
          ? res.data.unread_count
          : typeof res?.unread_count === 'number'
          ? res.unread_count
          : typeof res?.data === 'number'
          ? res.data
          : 0;
      if (isMountedRef.current) setUnreadNotifications(count);
    } catch {
      if (isMountedRef.current) setUnreadNotifications(0);
    }
  }, []);

  const refreshCustomerStats = useCallback(async (userOverride = null) => {
    const user = userOverride || currentUserRef.current;
    if (!user?.id) {
      if (isMountedRef.current) {
        setPoints(0);
        setWalletBalance(0);
      }
      return;
    }
    try {
      const profRes = await CustomerAPI.getProfile();
      if (!isMountedRef.current || !profRes?.data) return;
      if (typeof profRes.data.points === 'number') setPoints(profRes.data.points);
      if (typeof profRes.data.wallet_balance === 'number') {
        setWalletBalance(profRes.data.wallet_balance);
      }
    } catch {
      // Ignore profile fetch error
    }
  }, []);

  const refreshSavedAddresses = useCallback(async (userOverride = null) => {
    const user = userOverride || currentUserRef.current;
    if (!user?.id) {
      if (isMountedRef.current) setSavedAddresses([]);
      return [];
    }
    try {
      setLoadingAddresses(true);
      const res = await CustomerAPI.getAddresses();
      const list = res?.status === 'success' && Array.isArray(res?.data) ? res.data : [];
      if (isMountedRef.current) setSavedAddresses(list);
      return list;
    } catch {
      if (isMountedRef.current) setSavedAddresses([]);
      return [];
    } finally {
      if (isMountedRef.current) setLoadingAddresses(false);
    }
  }, []);

  const refreshLocationCatalog = useCallback(
    async (locOverride = null) => {
      const activeLoc =
        locOverride || selectedAddressRef.current || guestLocationRef.current;
      const params = buildLocationParams(activeLoc);

      setLoadingLocationData(true);
      try {
        const [sellersRes, homeRes, dealsRes, dealCatsRes, brandsRes, couponsRes, promosRes] =
          await Promise.all([
            CatalogAPI.getSellers(params),
            CatalogAPI.getHome(params),
            CatalogAPI.getDeals({ ...params, limit: 50 }).catch(() => null),
            CatalogAPI.getDealCategories().catch(() => null),
            CatalogAPI.getBrands().catch(() => null),
            CartAPI.getCoupons().catch(() => null),
            CatalogAPI.getPromotions().catch(() => null),
          ]);

        let stores = [];
        if (isMountedRef.current && sellersRes?.success && Array.isArray(sellersRes?.data)) {
          stores = sellersRes.data;
          setNearbyStores(stores);
          setStoreCount(stores.length);
        }

        let catalogData = EMPTY_HOME;
        if (isMountedRef.current && homeRes?.success && homeRes?.data) {
          const fullDeals =
            dealsRes?.success && Array.isArray(dealsRes?.data) && dealsRes.data.length > 0
              ? dealsRes.data
              : Array.isArray(homeRes.data.deals)
              ? homeRes.data.deals
              : [];
          const dealCategories =
            dealCatsRes?.success && Array.isArray(dealCatsRes?.data)
              ? dealCatsRes.data
              : [];
          catalogData = {
            banners: Array.isArray(homeRes.data.banners) ? homeRes.data.banners : [],
            categories: Array.isArray(homeRes.data.categories) ? homeRes.data.categories : [],
            recommended: Array.isArray(homeRes.data.recommended) ? homeRes.data.recommended : [],
            deals: fullDeals,
            dealCategories,
            featuredStores: Array.isArray(homeRes.data.featuredStores)
              ? homeRes.data.featuredStores
              : [],
          };
          setHomeCatalog(catalogData);
        }

        if (isMountedRef.current && brandsRes?.success && Array.isArray(brandsRes?.data)) {
          setBrands(brandsRes.data);
        }
        if (isMountedRef.current && couponsRes?.data?.coupons) {
          setCoupons(couponsRes.data.coupons);
        }
        if (isMountedRef.current && promosRes?.success && Array.isArray(promosRes?.data)) {
          setPromotions(promosRes.data);
        }

        return {
          stores,
          storesCount: stores.length,
          recommendedCount: catalogData.recommended.length,
          categoriesCount: catalogData.categories.length,
        };
      } catch {
        return null;
      } finally {
        if (isMountedRef.current) setLoadingLocationData(false);
      }
    },
    []
  );

  const refreshStoreCount = useCallback(
    async (locOverride = null) => {
      const result = await refreshLocationCatalog(locOverride);
      return result?.storesCount ?? storeCountRef.current;
    },
    [refreshLocationCatalog]
  );

  const refreshTrendingSearches = useCallback(async () => {
    try {
      const res = await CatalogAPI.getPopularSearches();
      const list = res?.data ?? res;
      if (isMountedRef.current && Array.isArray(list)) {
        setTrendingSearches(
          list.filter((t) => typeof t === 'string' && t.trim()).slice(0, 8)
        );
      }
    } catch {
      // Keep empty when offline
    }
  }, []);

  useEffect(() => {
    if (didInitRef.current) return undefined;
    didInitRef.current = true;
    let active = true;
    async function init() {
      await getOrCreateSessionToken();
      const [savedUser, savedAddress, savedGuestLoc, savedRecent] = await Promise.all([
        getJsonStorage(STORAGE_KEYS.USER),
        getJsonStorage(STORAGE_KEYS.SELECTED_ADDRESS),
        getJsonStorage(STORAGE_KEYS.GUEST_LOCATION),
        getJsonStorage(STORAGE_KEYS.RECENT_SEARCHES),
      ]);

      if (!active) return;

      if (savedUser) setCurrentUser(savedUser);
      if (savedUser && savedAddress) setSelectedAddress(savedAddress);
      if (savedGuestLoc) setGuestLocation(savedGuestLoc);
      if (Array.isArray(savedRecent)) {
        setRecentSearches(
          savedRecent.filter((s) => typeof s === 'string' && s.trim()).slice(0, 6)
        );
      }
      setBootstrapped(true);

      await Promise.all([
        checkBackendHealth(),
        refreshCart(),
        refreshTrendingSearches(),
        refreshLocationCatalog(savedUser && savedAddress ? savedAddress : savedGuestLoc),
      ]);

      if (savedUser?.id) {
        const [addresses] = await Promise.all([
          refreshSavedAddresses(savedUser),
          refreshOrders(savedUser),
          refreshNotifications(savedUser),
          refreshCustomerStats(savedUser),
          refreshWishlist(savedUser),
        ]);
        if (active && !savedAddress && Array.isArray(addresses) && addresses.length > 0) {
          const def = addresses.find((a) => a.is_default) || addresses[0];
          setSelectedAddress(def);
          await setJsonStorage(STORAGE_KEYS.SELECTED_ADDRESS, def);
          await refreshLocationCatalog(def);
        }
      }
    }

    init();
    return () => {
      active = false;
    };
  }, [
    checkBackendHealth,
    refreshCart,
    refreshCustomerStats,
    refreshLocationCatalog,
    refreshNotifications,
    refreshOrders,
    refreshSavedAddresses,
    refreshTrendingSearches,
    refreshWishlist,
  ]);

  useEffect(() => {
    if (!currentUser?.id) return undefined;
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') {
        refreshNotifications(currentUser);
        refreshOrders(currentUser);
      }
    }, 60000);
    return () => clearInterval(interval);
  }, [currentUser, refreshNotifications, refreshOrders]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length <= 1) {
      setSuggestions([]);
      setSuggestionsError(null);
      setSuggestionsLoading(false);
      return undefined;
    }

    const timer = setTimeout(async () => {
      setSuggestionsLoading(true);
      setSuggestionsError(null);
      try {
        const res = await CatalogAPI.getSearchSuggestions(trimmed);
        if (!isMountedRef.current) return;
        const list = Array.isArray(res?.data) ? res.data : [];
        setSuggestions(list);
      } catch {
        if (!isMountedRef.current) return;
        setSuggestions([]);
        setSuggestionsError('Could not load search suggestions.');
      } finally {
        if (isMountedRef.current) setSuggestionsLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const setItemBusy = (listingId, flag) => {
    setBusyCartIds((prev) => {
      const next = { ...prev };
      if (flag) next[listingId] = true;
      else delete next[listingId];
      return next;
    });
  };

  const getCartItemForListing = useCallback(
    (listingId) =>
      (cartData.items || []).find(
        (it) =>
          String(it.listing_id || '') === String(listingId) ||
          String(it.product_id || '') === String(listingId)
      ) || null,
    [cartData.items]
  );

  const addToCart = useCallback(
    async (product) => {
      const listingId = product?.listing_id || product?.id;
      const label = product?.name || product?.title || 'Item';
      if (!listingId) return;

      setItemBusy(listingId, true);
      try {
        const res = await CartAPI.addItem(listingId, 1);
        if (isMountedRef.current && res?.status === 'success' && res?.data) {
          setValidationIssues([]);
          setCartData((prev) => ({
            ...prev,
            items: Array.isArray(res.data.items) ? res.data.items : prev.items,
            stores: Array.isArray(res.data.stores) ? res.data.stores : prev.stores,
            summary: res.data.summary || prev.summary,
          }));
          showToast(`Added ${label} to cart`);
        } else {
          await refreshCart();
        }
      } catch (err) {
        showToast(err.message || 'Could not add item to cart');
      } finally {
        if (isMountedRef.current) setItemBusy(listingId, false);
      }
    },
    [refreshCart, showToast]
  );

  const incrementCartItem = useCallback(
    async (product) => {
      const listingId = product?.listing_id || product?.id;
      if (!listingId) return;
      const existing = getCartItemForListing(listingId);
      if (!existing) {
        await addToCart(product);
        return;
      }

      setItemBusy(listingId, true);
      try {
        const res = await CartAPI.updateItem(existing.id, 1);
        if (isMountedRef.current && res?.status === 'success' && res?.data) {
          setValidationIssues([]);
          setCartData((prev) => ({
            ...prev,
            items: Array.isArray(res.data.items) ? res.data.items : prev.items,
            stores: Array.isArray(res.data.stores) ? res.data.stores : prev.stores,
            summary: res.data.summary || prev.summary,
          }));
        } else {
          await refreshCart();
        }
      } catch (err) {
        showToast(err.message || 'Could not update quantity');
      } finally {
        if (isMountedRef.current) setItemBusy(listingId, false);
      }
    },
    [addToCart, getCartItemForListing, refreshCart, showToast]
  );

  const decrementCartItem = useCallback(
    async (product) => {
      const listingId = product?.listing_id || product?.id;
      if (!listingId) return;
      const existing = getCartItemForListing(listingId);
      if (!existing) return;

      setItemBusy(listingId, true);
      try {
        const res = await CartAPI.updateItem(existing.id, -1);
        if (isMountedRef.current && res?.status === 'success' && res?.data) {
          setValidationIssues([]);
          setCartData((prev) => ({
            ...prev,
            items: Array.isArray(res.data.items) ? res.data.items : prev.items,
            stores: Array.isArray(res.data.stores) ? res.data.stores : prev.stores,
            summary: res.data.summary || prev.summary,
          }));
        } else {
          await refreshCart();
        }
      } catch (err) {
        showToast(err.message || 'Could not update quantity');
      } finally {
        if (isMountedRef.current) setItemBusy(listingId, false);
      }
    },
    [getCartItemForListing, refreshCart, showToast]
  );

  const updateCartItemById = useCallback(
    async (cartItemId, delta) => {
      if (!cartItemId) return;
      try {
        setValidationIssues([]);
        const res = await CartAPI.updateItem(cartItemId, delta);
        if (isMountedRef.current && res?.status === 'success' && res?.data) {
          setCartData((prev) => ({
            ...prev,
            items: Array.isArray(res.data.items) ? res.data.items : prev.items,
            stores: Array.isArray(res.data.stores) ? res.data.stores : prev.stores,
            summary: res.data.summary || prev.summary,
          }));
        } else {
          await refreshCart();
        }
      } catch (err) {
        showToast(err.message || 'Could not update item quantity');
      }
    },
    [refreshCart, showToast]
  );

  const clearCart = useCallback(async () => {
    try {
      setLoadingCart(true);
      await CartAPI.clearCart();
      setCartData(EMPTY_CART);
      setValidationIssues([]);
      showToast('Cart cleared');
      await refreshCart();
    } catch (err) {
      showToast(err.message || 'Could not clear cart');
    } finally {
      if (isMountedRef.current) setLoadingCart(false);
    }
  }, [refreshCart, showToast]);

  const applyCoupon = useCallback(
    async (code) => {
      const res = await CartAPI.applyCoupon(code);
      await refreshCart();
      const saved = res?.data?.summary?.discount || res?.data?.discount || 0;
      showToast(saved > 0 ? `Saved ₹${saved} with ${code}!` : `Coupon ${code} applied`);
      return res?.data;
    },
    [refreshCart, showToast]
  );

  const removeCoupon = useCallback(async () => {
    await CartAPI.removeCoupon();
    await refreshCart();
    showToast('Coupon removed');
  }, [refreshCart, showToast]);

  const toggleWishlist = useCallback(
    async (product, onRequireAuth) => {
      const listingId = product?.listing_id || product?.id;
      if (!listingId) return;
      if (!currentUser) {
        showToast('Please sign in to save items to your wishlist');
        if (onRequireAuth) onRequireAuth();
        return;
      }

      const isSaved = wishlist.includes(listingId);
      try {
        if (isSaved) {
          await WishlistAPI.removeItem(listingId);
          if (isMountedRef.current) {
            setWishlist((prev) => prev.filter((id) => id !== listingId));
            showToast('Removed from wishlist');
          }
        } else {
          await WishlistAPI.addItem(listingId);
          if (isMountedRef.current) {
            setWishlist((prev) =>
              prev.includes(listingId) ? prev : [...prev, listingId]
            );
            showToast('Saved to wishlist');
          }
        }
      } catch (err) {
        showToast(err.message || 'Could not update wishlist');
      }
    },
    [currentUser, showToast, wishlist]
  );

  const moveToCartFromWishlist = useCallback(
    async (listingId, name = 'item') => {
      if (!listingId || !currentUser) return;
      try {
        try {
          await WishlistAPI.moveToCart(listingId);
        } catch {
          await CartAPI.addItem(listingId, 1);
          await WishlistAPI.removeItem(listingId).catch(() => {});
        }
        if (isMountedRef.current) {
          setWishlist((prev) => prev.filter((id) => id !== listingId));
        }
        await refreshCart();
        showToast(`Moved ${name} to cart`);
      } catch (err) {
        showToast(err.message || 'Could not move item to cart');
      }
    },
    [currentUser, refreshCart, showToast]
  );

  const handleOrderCompleted = useCallback(
    async (placedOrder) => {
      setLastPlacedOrder(placedOrder);
      setCartData(EMPTY_CART);
      setValidationIssues([]);
      await Promise.all([
        refreshCart(),
        refreshOrders(),
        refreshNotifications(),
        refreshCustomerStats(),
      ]);
      showToast('Order placed successfully!');
    },
    [
      refreshCart,
      refreshCustomerStats,
      refreshNotifications,
      refreshOrders,
      showToast,
    ]
  );

  const addRecentSearch = useCallback((term) => {
    const clean = String(term || '').trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [
        clean,
        ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, 6);
      setJsonStorage(STORAGE_KEYS.RECENT_SEARCHES, next);
      return next;
    });
  }, []);

  const removeRecentSearch = useCallback((term) => {
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item !== term);
      setJsonStorage(STORAGE_KEYS.RECENT_SEARCHES, next);
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    setJsonStorage(STORAGE_KEYS.RECENT_SEARCHES, null);
  }, []);

  const selectGuestLocation = useCallback(
    async (loc) => {
      setGuestLocation(loc);
      if (currentUser && selectedAddress) {
        setSelectedAddress(null);
        await setJsonStorage(STORAGE_KEYS.SELECTED_ADDRESS, null);
      }
      await setJsonStorage(STORAGE_KEYS.GUEST_LOCATION, loc);
      const summary = await refreshLocationCatalog(loc);
      const countText =
        summary && typeof summary.storesCount === 'number'
          ? ` · ${summary.storesCount} ${summary.storesCount === 1 ? 'shop' : 'shops'} nearby`
          : '';
      if (loc?.city) {
        showToast(
          `Delivering to ${loc.city}${loc.pincode ? ` (${loc.pincode})` : ''}${countText}`
        );
      }
      return summary;
    },
    [currentUser, selectedAddress, refreshLocationCatalog, showToast]
  );

  const selectSavedAddress = useCallback(
    async (addr) => {
      if (!addr) return null;
      setSelectedAddress(addr);
      await setJsonStorage(STORAGE_KEYS.SELECTED_ADDRESS, addr);
      const summary = await refreshLocationCatalog(addr);
      const areaLabel = String(
        addr.address_line || addr.area_name || addr.city || 'your area'
      ).split(',')[0];
      const countText =
        summary && typeof summary.storesCount === 'number'
          ? ` · ${summary.storesCount} ${summary.storesCount === 1 ? 'shop' : 'shops'} nearby`
          : '';
      showToast(`Delivering to ${addr.label || 'Home'} (${areaLabel})${countText}`);
      return summary;
    },
    [refreshLocationCatalog, showToast]
  );

  const saveNewAddress = useCallback(
    async (payload) => {
      const res = await CustomerAPI.addAddress(payload);
      const created = res?.data;
      const list = await refreshSavedAddresses(currentUser);
      const chosen = created
        ? list.find((a) => a.id === created.id) || created
        : list[0];
      if (chosen) {
        await selectSavedAddress(chosen);
      }
      return chosen;
    },
    [currentUser, refreshSavedAddresses, selectSavedAddress]
  );

  const loginSuccess = useCallback(
    async (user, token, initialAddress = null) => {
      const sessionToken = await getOrCreateSessionToken();
      if (token) {
        await AsyncStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
      }
      if (user?.id) {
        await AsyncStorage.setItem(STORAGE_KEYS.USER_ID, String(user.id));
      }
      await setJsonStorage(STORAGE_KEYS.USER, user);
      setCurrentUser(user);

      if (sessionToken && user?.id && cartItemsCountRef.current > 0) {
        try {
          await CartAPI.mergeCartItems(user.id, sessionToken);
        } catch {
          // Guest cart merge optional when empty
        }
      }

      const [addresses] = await Promise.all([
        refreshSavedAddresses(user),
        refreshCart(),
        refreshOrders(user),
        refreshNotifications(user),
        refreshCustomerStats(user),
        refreshWishlist(user),
      ]);

      if (initialAddress) {
        setSelectedAddress(initialAddress);
        await setJsonStorage(STORAGE_KEYS.SELECTED_ADDRESS, initialAddress);
        await refreshLocationCatalog(initialAddress);
      } else if (Array.isArray(addresses) && addresses.length > 0) {
        const def = addresses.find((a) => a.is_default) || addresses[0];
        setSelectedAddress(def);
        await setJsonStorage(STORAGE_KEYS.SELECTED_ADDRESS, def);
        await refreshLocationCatalog(def);
      }

      showToast(`Welcome to ADAB, ${user?.name || user?.full_name || 'Customer'}!`);
    },
    [
      refreshCart,
      refreshCustomerStats,
      refreshLocationCatalog,
      refreshNotifications,
      refreshOrders,
      refreshSavedAddresses,
      refreshWishlist,
      showToast,
    ]
  );

  const logout = useCallback(async () => {
    await AsyncStorage.multiRemove([
      STORAGE_KEYS.AUTH_TOKEN,
      STORAGE_KEYS.USER,
      STORAGE_KEYS.USER_ID,
      STORAGE_KEYS.SELECTED_ADDRESS,
    ]);
    await resetSessionToken();
    setCurrentUser(null);
    setSelectedAddress(null);
    setSavedAddresses([]);
    setWishlist([]);
    setOrdersList([]);
    setLastPlacedOrder(null);
    setPoints(0);
    setWalletBalance(0);
    setUnreadNotifications(0);
    setCartData(EMPTY_CART);
    await Promise.all([refreshCart(), refreshLocationCatalog(guestLocation)]);
    showToast('You have been logged out successfully.');
  }, [guestLocation, refreshCart, refreshLocationCatalog, showToast]);

  const updateCurrentUserState = useCallback(async (patch = {}) => {
    setCurrentUser((prev) => {
      if (!prev) return prev;
      const merged = { ...prev, ...patch };
      setJsonStorage(STORAGE_KEYS.USER, merged);
      return merged;
    });
  }, []);

  const totalItemCount = useMemo(
    () => (cartData.items || []).reduce((acc, it) => acc + Number(it.quantity || 0), 0),
    [cartData.items]
  );

  const grandTotal = useMemo(
    () => Number(cartData.summary?.grand_total ?? cartData.summary?.subtotal ?? 0),
    [cartData.summary]
  );

  const displayStoreName = useMemo(() => {
    const names = [
      ...new Set(
        (cartData.items || []).map((it) => it.store_name || it.store || 'ADAB Store')
      ),
    ];
    if (names.length > 1) return `${names.length} shops`;
    return names[0] || 'View cart';
  }, [cartData.items]);

  const activeOrder = useMemo(() => {
    if (!currentUser) return null;
    return (
      (ordersList || []).find((o) => {
        const status = String(o?.order_status || '').toUpperCase();
        return status && !INACTIVE_ORDER_STATUSES.has(status);
      }) || null
    );
  }, [currentUser, ordersList]);

  const hasActiveOrder = Boolean(activeOrder);

  const value = useMemo(
    () => ({
      bootstrapped,
      backendStatus,
      checkBackendHealth,
      currentUser,
      selectedAddress,
      savedAddresses,
      loadingAddresses,
      refreshSavedAddresses,
      selectSavedAddress,
      saveNewAddress,
      guestLocation,
      selectGuestLocation,
      nearbyStores,
      storeCount,
      homeCatalog,
      brands,
      coupons,
      promotions,
      loadingLocationData,
      refreshLocationCatalog,
      refreshStoreCount,
      cartData,
      loadingCart,
      busyCartIds,
      selectedDeliverySpeed,
      setSelectedDeliverySpeed,
      validationIssues,
      setValidationIssues,
      refreshCart,
      getCartItemForListing,
      addToCart,
      incrementCartItem,
      decrementCartItem,
      updateCartItemById,
      clearCart,
      applyCoupon,
      removeCoupon,
      wishlist,
      refreshWishlist,
      toggleWishlist,
      moveToCartFromWishlist,
      totalItemCount,
      grandTotal,
      displayStoreName,
      ordersList,
      activeOrder,
      hasActiveOrder,
      lastPlacedOrder,
      setLastPlacedOrder,
      handleOrderCompleted,
      refreshOrders,
      unreadNotifications,
      refreshNotifications,
      points,
      setPoints,
      walletBalance,
      searchQuery,
      setSearchQuery,
      recentSearches,
      addRecentSearch,
      removeRecentSearch,
      clearRecentSearches,
      trendingSearches,
      suggestions,
      suggestionsLoading,
      suggestionsError,
      showSuggestions,
      setShowSuggestions,
      toastMessage,
      showToast,
      loginSuccess,
      updateCurrentUserState,
      logout,
    }),
    [
      bootstrapped,
      backendStatus,
      checkBackendHealth,
      currentUser,
      selectedAddress,
      savedAddresses,
      loadingAddresses,
      refreshSavedAddresses,
      selectSavedAddress,
      saveNewAddress,
      guestLocation,
      selectGuestLocation,
      nearbyStores,
      storeCount,
      homeCatalog,
      brands,
      coupons,
      promotions,
      loadingLocationData,
      refreshLocationCatalog,
      refreshStoreCount,
      cartData,
      loadingCart,
      busyCartIds,
      selectedDeliverySpeed,
      validationIssues,
      refreshCart,
      getCartItemForListing,
      addToCart,
      incrementCartItem,
      decrementCartItem,
      updateCartItemById,
      clearCart,
      applyCoupon,
      removeCoupon,
      wishlist,
      refreshWishlist,
      toggleWishlist,
      moveToCartFromWishlist,
      totalItemCount,
      grandTotal,
      displayStoreName,
      ordersList,
      activeOrder,
      hasActiveOrder,
      lastPlacedOrder,
      handleOrderCompleted,
      refreshOrders,
      unreadNotifications,
      refreshNotifications,
      points,
      walletBalance,
      searchQuery,
      recentSearches,
      addRecentSearch,
      removeRecentSearch,
      clearRecentSearches,
      trendingSearches,
      suggestions,
      suggestionsLoading,
      suggestionsError,
      showSuggestions,
      toastMessage,
      showToast,
      loginSuccess,
      updateCurrentUserState,
      logout,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}

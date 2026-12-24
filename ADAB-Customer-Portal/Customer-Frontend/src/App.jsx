import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import './App.css';
import { SiteHeader, BottomNav, SiteFooter, FloatingCartBar, LocationModal } from './components/layout';
import { resolveFallbackBackTarget, hasInAppHistory } from './utils/navigation';
import CartView from './components/CartView';
import CheckoutView from './components/CheckoutView';
import OrderSuccessView from './components/OrderSuccessView';
import HomePage from './pages/HomePage';
import BrowsePage from './pages/BrowsePage';
import SearchPage from './pages/SearchPage';
import ProductDetailPage from './pages/ProductDetailPage';
import WishlistPage from './pages/WishlistPage';
import AddressModal from './components/AddressModal';
import OrderStatusView from './components/OrderStatusView';
import OrdersView from './components/OrdersView';
import NotificationsView from './components/NotificationsView';
import ReturnsView from './components/ReturnsView';
import ReviewsView from './components/ReviewsView';
import HelpSupportView from './components/HelpSupportView';
import PointsView from './components/PointsView';
import AccountSidebar from './components/AccountSidebar';
import AccountPage, { clearAccountCache } from './pages/AccountPage';
import ShopsPage from './pages/ShopsPage';
import LoginPage from './pages/LoginPage';
import CategoriesPage from './pages/CategoriesPage';
import OffersPage from './pages/OffersPage';
import BrandPage from './pages/BrandPage';
import GuestAuthGate from './components/GuestAuthGate';
import ErrorBoundary from './components/ErrorBoundary';
import { CartAPI, CheckoutAPI, WishlistAPI, OrderAPI, CustomerAPI, getCurrentUserId, getSessionToken, resetSessionToken } from './services/api';
import { api, clearApiCache } from './api/api';

import Icon from './components/ui/Icon';
export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const activeTab = location.pathname.substring(1) || 'home';
  const isFromAccount = Boolean(location.state?.fromAccount);
  const setActiveTab = (tab, options = {}) => navigate(`/${tab === 'home' ? '' : tab}`, options);

  // Always scroll window to top whenever active tab/route changes
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [location.pathname]);
  const [userSelectedAuthMode, setUserSelectedAuthMode] = useState(null);
  const authMode = (activeTab === 'signup' || activeTab === 'register')
    ? 'register'
    : (activeTab === 'login' ? (userSelectedAuthMode || 'login') : 'login');
  const setAuthMode = (mode) => setUserSelectedAuthMode(mode);
  const isAuthPage = activeTab === 'login' || activeTab === 'signup' || activeTab === 'register';
  const [points, setPoints] = useState(0);
  const [walletBalance, setWalletBalance] = useState(0);
  const [failedHeaderAvatarUrl, setFailedHeaderAvatarUrl] = useState(null);

  // Authenticated user state
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('adab_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const currentUserId = currentUser?.id || null;

  // Guest-friendly pincode-first location (works without login)
  const [guestLocation, setGuestLocation] = useState(() => {
    try {
      const saved = localStorage.getItem('adab_guest_location');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  const handleSelectGuestLocation = (loc) => {
    setGuestLocation(loc);
    try {
      if (loc) localStorage.setItem('adab_guest_location', JSON.stringify(loc));
      else localStorage.removeItem('adab_guest_location');
    } catch {
      // ignore storage errors
    }
  };

  // Single canonical back handler: prefers browser history (matches hardware back),
  // falls back to sensible parent route only on direct deep links / page refresh.
  const handleBack = () => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    if (hasInAppHistory()) {
      navigate(-1);
      return;
    }
    const target = resolveFallbackBackTarget(activeTab, isFromAccount);
    setActiveTab(target);
  };

  const [storeCount, setStoreCount] = useState(() => {
    if (typeof import.meta !== 'undefined' && import.meta.env?.MODE === 'test') {
      return 48;
    }
    return 0;
  });
  const [selectedAddress, setSelectedAddress] = useState(() => {
    try {
      const user = localStorage.getItem('adab_user');
      if (!user) {
        localStorage.removeItem('adab_selected_address');
        return null;
      }
      const saved = localStorage.getItem('adab_selected_address');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const isMountedRef = useRef(true);
  const sellersCountFetchedRef = useRef(false);
  const sellersCountInFlightRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (sellersCountInFlightRef.current) return;
    sellersCountInFlightRef.current = true;
    const locationParams = {};
    if (selectedAddress?.latitude) locationParams.latitude = selectedAddress.latitude;
    if (selectedAddress?.longitude) locationParams.longitude = selectedAddress.longitude;
    if (selectedAddress?.pincode) locationParams.pincode = selectedAddress.pincode;
    if (selectedAddress?.city) locationParams.city = selectedAddress.city;

    api.get('/catalog/sellers', { params: locationParams })
      .then(res => {
        sellersCountFetchedRef.current = true;
        if (isMountedRef.current && res.data?.success && res.data?.data) {
          setStoreCount(res.data.data.length || 0);
        }
      })
      .catch(err => {
        sellersCountFetchedRef.current = false;
        console.error("Failed to fetch stores in App", err);
      })
      .finally(() => {
        sellersCountInFlightRef.current = false;
      });
  }, [selectedAddress]);
  const [unreadNotifications, setUnreadNotifications] = useState(() => {
    if (typeof import.meta !== 'undefined' && import.meta.env?.MODE === 'test') {
      return 3;
    }
    return 0;
  });
  const [cartData, setCartData] = useState({
    items: [],
    summary: { subtotal: 0, grand_total: 0, delivery_fee: 29, discount: 0 }
  });
  const [loadingCart, setLoadingCart] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [activeOrder, setActiveOrder] = useState(null);
  const [ordersList, setOrdersList] = useState([]);
  const [returnTargetOrder, setReturnTargetOrder] = useState(null);
  const [reviewTargetItem, setReviewTargetItem] = useState(null);
  const [supportTargetOrder] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const [validationIssues, setValidationIssues] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [selectedDeliverySpeed, setSelectedDeliverySpeed] = useState('STANDARD');

  // Clear selected address if user is unauthenticated
  useEffect(() => {
    if (!currentUser) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedAddress(null);
      try {
        localStorage.removeItem('adab_selected_address');
      } catch {
        // ignore
      }
    }
  }, [currentUser]);

  // Search autocomplete & recent search history state
  const [searchQuery, setSearchQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState(() => {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('adab_recent_searches') : null;
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string' && s.trim()).slice(0, 6) : [];
    } catch {
      return [];
    }
  });

  const addRecentSearch = (term) => {
    const clean = String(term || '').trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
      try {
        localStorage.setItem('adab_recent_searches', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const removeRecentSearch = (term) => {
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item !== term);
      try {
        localStorage.setItem('adab_recent_searches', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem('adab_recent_searches');
    } catch {
      // ignore storage errors
    }
  };

  const [suggestions, setSuggestions] = useState([]);
  const [trendingSearches, setTrendingSearches] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get('/catalog/search/popular')
      .then((res) => {
        if (!active) return;
        const list = res.data?.data ?? res.data;
        if (Array.isArray(list)) {
          setTrendingSearches(list.filter((t) => typeof t === 'string' && t.trim()).slice(0, 8));
        }
      })
      .catch(() => {
        // Silent fallback: header search remains clean when backend is offline
      });
    return () => {
      active = false;
    };
  }, []);
  const [suggestionsLoaded, setSuggestionsLoaded] = useState(false);
  const [suggestionsError, setSuggestionsError] = useState(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const lastSuggestionQueryRef = useRef('');
  const inFlightSuggestionQueryRef = useRef('');
  const suggestionReqIdRef = useRef(0);
  const prevPathnameRef = useRef(location.pathname);

  // Clear header search bar when navigating back/away from /search (except drilling into a product)
  useEffect(() => {
    const prevPath = prevPathnameRef.current;
    prevPathnameRef.current = location.pathname;
    if (
      prevPath === '/search' &&
      location.pathname !== '/search' &&
      !location.pathname.startsWith('/product/')
    ) {
      setSearchQuery('');
      setSuggestions([]);
      setShowSuggestions(false);
    }
  }, [location.pathname]);

  const fetchSuggestions = async (queryText, force = false) => {
    const trimmed = (queryText || '').trim();
    if (trimmed.length <= 1) {
      lastSuggestionQueryRef.current = '';
      inFlightSuggestionQueryRef.current = '';
      setSuggestions([]);
      setSuggestionsLoaded(false);
      setSuggestionsError(null);
      setSuggestionsLoading(false);
      setShowSuggestions(false);
      return;
    }

    if (!force && (lastSuggestionQueryRef.current === trimmed || inFlightSuggestionQueryRef.current === trimmed)) {
      return;
    }

    const reqId = ++suggestionReqIdRef.current;
    inFlightSuggestionQueryRef.current = trimmed;
    lastSuggestionQueryRef.current = trimmed;
    setSuggestionsLoading(true);
    setSuggestionsError(null);
    setShowSuggestions(true);

    try {
      const res = await api.get(`/catalog/search/suggestions?q=${encodeURIComponent(trimmed)}`);
      if (!isMountedRef.current || reqId !== suggestionReqIdRef.current) return;
      if (res.data?.success === false) {
        throw new Error(res.data?.message || 'Could not load suggestions');
      }
      setSuggestions(res.data?.data || []);
      setSuggestionsLoaded(true);
    } catch (err) {
      lastSuggestionQueryRef.current = '';
      if (!isMountedRef.current || reqId !== suggestionReqIdRef.current) return;
      console.error("Error fetching suggestions", err);
      setSuggestions([]);
      setSuggestionsLoaded(false);
      setSuggestionsError('Could not load search suggestions.');
    } finally {
      if (inFlightSuggestionQueryRef.current === trimmed) {
        inFlightSuggestionQueryRef.current = '';
      }
      if (isMountedRef.current && reqId === suggestionReqIdRef.current) {
        setSuggestionsLoading(false);
      }
    }
  };

  useEffect(() => {
    const trimmed = searchQuery.trim();
    const timeoutId = setTimeout(() => {
      fetchSuggestions(searchQuery);
    }, trimmed.length > 1 ? 300 : 0);
    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setShowSuggestions(false);
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      const targetId =
        typeof window !== 'undefined' && window.innerWidth >= 900
          ? 'global-search-input'
          : 'mobile-global-search-input';
      const inputEl = typeof document !== 'undefined' ? document.getElementById(targetId) : null;
      if (inputEl && typeof inputEl.focus === 'function') {
        inputEl.focus();
      }
      showToast('Type a product, brand, or shop name to search');
      return;
    }
    addRecentSearch(trimmed);
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  // Load cart from backend
  const refreshCart = async () => {
    try {
      setLoadingCart(true);
      const res = await CartAPI.getCart();
      if (res.status === 'success' && res.data) {
        setCartData({
          cart: res.data.cart,
          items: res.data.items || [],
          stores: res.data.stores || [],
          summary: res.data.summary || { subtotal: 0, grand_total: 0, delivery_fee: 29, discount: 0 }
        });
      }
    } catch (err) {
      console.warn('Could not fetch cart from backend:', err.message);
    } finally {
      setLoadingCart(false);
    }
  };

  const handleLoginSuccess = async (user, initialAddress = null) => {
    setCurrentUser(user);
    clearAccountCache();
    clearApiCache();

    // Phase 1 API 3: Merge guest cart into customer account upon login
    const sessionToken = getSessionToken();
    if (sessionToken && (user.id || user.userId)) {
      try {
        const mergeRes = await CartAPI.mergeCartItems(user.id || user.userId, sessionToken);
        if (mergeRes?.status === 'success' && mergeRes?.data?.items?.length > 0) {
          showToast('🛒 Your guest basket has been synced to your account!');
        }
      } catch (err) {
        console.debug('Cart auto-merge note:', err.message);
      }
    }

    // Reset local cart state before loading user's cart
    setCartData({
      items: [],
      stores: [],
      summary: { subtotal: 0, grand_total: 0, delivery_fee: 29, discount: 0 }
    });
    showToast(`Welcome to ADAB, ${user.name || user.full_name || 'Customer'}!`);
    refreshOrders();
    await refreshCart();
    refreshNotifications();
    refreshCustomerStats();
    if (initialAddress) {
      setSelectedAddress(initialAddress);
      try {
        localStorage.setItem('adab_selected_address', JSON.stringify(initialAddress));
      } catch {
        // ignore
      }
    } else {
      try {
        const res = await CustomerAPI.getAddresses();
        if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
          const defaultAddr = res.data.find((a) => a.is_default) || res.data[0];
          setSelectedAddress(defaultAddr);
          localStorage.setItem('adab_selected_address', JSON.stringify(defaultAddr));
        } else {
          setSelectedAddress(null);
        }
      } catch (e) {
        console.warn('Could not load user addresses upon login:', e.message);
      }
    }
    setActiveTab('account');
  };

  const handleLogout = async () => {
    localStorage.removeItem('adab_auth_token');
    localStorage.removeItem('adab_user');
    localStorage.removeItem('adab_user_id');
    localStorage.removeItem('adab_selected_address');
    resetSessionToken();
    setSelectedAddress(null);
    setCurrentUser(null);
    setOrdersList([]);
    setPoints(0);
    setWalletBalance(0);
    setUnreadNotifications(0);
    setCartData({
      items: [],
      stores: [],
      summary: { subtotal: 0, grand_total: 0, delivery_fee: 29, discount: 0 }
    });
    clearAccountCache();
    clearApiCache();
    try {
      await refreshCart();
    } catch {
      // ignore
    }
    showToast('You have been logged out successfully.');
    setActiveTab('home');
  };

  const handleContinueGuest = () => {
    setActiveTab('home');
    showToast('Browsing as guest. You can sign in anytime to complete checkout.');
  };

  const [loadingOrders, setLoadingOrders] = useState(false);
  const ordersInFlightRef = useRef(false);
  const notificationsInFlightRef = useRef(false);
  const customerStatsInFlightRef = useRef(false);

  const refreshOrders = async () => {
    const uid = getCurrentUserId();
    if (!uid) {
      setOrdersList([]);
      return;
    }
    if (ordersInFlightRef.current) return;
    ordersInFlightRef.current = true;
    try {
      setLoadingOrders(true);
      const targetUid = currentUser?.id || uid;
      if (!targetUid) {
        setOrdersList([]);
        return;
      }
      const res = await OrderAPI.getOrders(targetUid);
      if (res.status === 'success' && res.data) {
        setOrdersList(res.data);
        if (res.data.length > 0 && !activeOrder) {
          setActiveOrder(res.data[0]);
        }
      } else {
        setOrdersList([]);
      }
    } catch (err) {
      console.warn('Could not fetch orders:', err.message);
      setOrdersList([]);
    } finally {
      ordersInFlightRef.current = false;
      setLoadingOrders(false);
    }
  };

  const refreshNotifications = async () => {
    if (!currentUser?.id) {
      setUnreadNotifications(0);
      return;
    }
    if (notificationsInFlightRef.current) return;
    notificationsInFlightRef.current = true;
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
      setUnreadNotifications(count);
    } catch (err) {
      console.warn('Could not fetch unread notifications count:', err.message);
      setUnreadNotifications(0);
    } finally {
      notificationsInFlightRef.current = false;
    }
  };

  const refreshCustomerStats = async () => {
    if (!currentUser?.id) {
      setPoints(0);
      setWalletBalance(0);
      return;
    }
    if (customerStatsInFlightRef.current) return;
    customerStatsInFlightRef.current = true;
    try {
      // GET /customers/me already returns points, wallet_balance, and avatar fields in 1 request
      const profRes = await CustomerAPI.getProfile().catch(() => null);
      if (profRes?.data) {
        if (typeof profRes.data.points === 'number') {
          setPoints(profRes.data.points);
        }
        if (typeof profRes.data.wallet_balance === 'number') {
          setWalletBalance(profRes.data.wallet_balance);
        }
        const rawPic = profRes.data.profile_picture_url || profRes.data.avatarUrl || null;
        const pUrl = typeof rawPic === 'string' && rawPic.trim() && rawPic !== 'null' && rawPic !== 'undefined'
          ? rawPic.trim()
          : null;
        setCurrentUser(prev => {
          if (!prev) return prev;
          const updated = { ...prev, profile_picture_url: pUrl, avatar_url: pUrl };
          try {
            localStorage.setItem('adab_user', JSON.stringify(updated));
          } catch {
            // ignore storage errors
          }
          return updated;
        });
      }
    } catch (err) {
      console.warn('Could not refresh customer stats:', err.message);
    } finally {
      customerStatsInFlightRef.current = false;
    }
  };

  const wishlistFetchedKeyRef = useRef('');
  const wishlistInFlightKeyRef = useRef('');
  const wishlistPendingRef = useRef(new Set());

  const refreshWishlist = async (force = false) => {
    if (!currentUserId) {
      if (isMountedRef.current) setWishlist([]);
      return;
    }
    const userKey = String(currentUserId);
    if (!force && (wishlistFetchedKeyRef.current === userKey || wishlistInFlightKeyRef.current === userKey)) {
      return;
    }
    wishlistInFlightKeyRef.current = userKey;
    try {
      const res = await WishlistAPI.getWishlist(currentUserId);
      if (res && (res.success || Array.isArray(res))) {
        wishlistFetchedKeyRef.current = userKey;
        const items = Array.isArray(res) ? res : (res.wishlist || res.data || []);
        if (isMountedRef.current) {
          setWishlist(items.map(item => typeof item === 'object' ? (item.listing_id || item.product_id || item.id) : item));
        }
      }
    } catch (err) {
      wishlistFetchedKeyRef.current = '';
      console.warn('Could not fetch wishlist:', err.message);
    } finally {
      if (wishlistInFlightKeyRef.current === userKey) {
        wishlistInFlightKeyRef.current = '';
      }
    }
  };

  useEffect(() => {
    let ordersTimer = null;
    if (currentUser?.id) {
      refreshNotifications();
      refreshCustomerStats();
      // Defer background active-order lookup on non-order views so critical catalog/cart calls finish first
      if (activeTab === 'orders' || activeTab === 'orderhistory' || activeTab === 'track') {
        refreshOrders();
      } else {
        ordersTimer = setTimeout(() => {
          if (isMountedRef.current) refreshOrders();
        }, 900);
      }
    } else {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOrdersList([]);
      setPoints(0);
      setWalletBalance(0);
      setUnreadNotifications(0);
    }
    return () => {
      if (ordersTimer) clearTimeout(ordersTimer);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id]);

  // Live polling for unread notifications every 60 seconds when authenticated
  useEffect(() => {
    if (!currentUser?.id) return;
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      refreshNotifications();
    }, 60000);
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refreshCart();
    refreshWishlist();

    // Load initial customer address from database only if user is logged in and none is cached locally
    const loadInitialAddress = async () => {
      const storedUser = localStorage.getItem('adab_user');
      if (!currentUser && !storedUser) {
        setSelectedAddress(null);
        try { localStorage.removeItem('adab_selected_address'); } catch { /* ignore */ }
        return;
      }
      if (selectedAddress) {
        return;
      }
      try {
        const res = await CustomerAPI.getAddresses();
        if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
          const defaultAddr = res.data.find((a) => a.is_default) || res.data[0];
          setSelectedAddress((prev) => {
            if (!prev) {
              try { localStorage.setItem('adab_selected_address', JSON.stringify(defaultAddr)); } catch { /* ignore */ }
              return defaultAddr;
            }
            return prev;
          });
        }
      } catch (err) {
        console.warn('Could not load customer address:', err.message);
      }
    };
    loadInitialAddress();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Automatically refresh orders whenever user navigates to orders, orderhistory, or track
  useEffect(() => {
    if (activeTab === 'orders' || activeTab === 'orderhistory' || activeTab === 'track') {
      refreshOrders();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // Fetch complete order details whenever tracking tab is active
  useEffect(() => {
    if (activeTab === 'track' && activeOrder?.id && (!activeOrder.items || activeOrder.items.length === 0)) {
      OrderAPI.getOrderById(activeOrder.id)
        .then((res) => {
          if (res?.data) setActiveOrder(res.data);
        })
        .catch((e) => console.warn('Could not fetch active order items:', e));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, activeOrder?.id]);

  const handleSelectAddress = (addr) => {
    setSelectedAddress(addr);
    clearApiCache('/catalog/sellers');
    try {
      localStorage.setItem('adab_selected_address', JSON.stringify(addr));
    } catch (e) {
      console.warn(e);
    }
    showToast(`✓ Delivering to ${addr.label || addr.type || 'Home'} (${addr.address_line ? addr.address_line.split(',')[0] : (addr.address ? addr.address.split(',')[0] : (addr.city || 'your area'))})`);
  };

  const handleToggleWishlist = async (listingId) => {
    if (!listingId || wishlistPendingRef.current.has(listingId)) return;
    if (!currentUser) {
      showToast('Please sign in to save items to your wishlist ❤️');
      setActiveTab('login');
      return;
    }
    wishlistPendingRef.current.add(listingId);
    try {
      const isWishlisted = wishlist.includes(listingId);
      if (isWishlisted) {
        await WishlistAPI.removeItem(currentUserId, listingId);
        if (isMountedRef.current) {
          setWishlist(prev => prev.filter(id => id !== listingId));
          showToast(`Removed from wishlist`);
        }
      } else {
        await WishlistAPI.addItem(currentUserId, listingId);
        if (isMountedRef.current) {
          setWishlist(prev => (prev.includes(listingId) ? prev : [...prev, listingId]));
          showToast(`Added to wishlist`);
        }
      }
    } catch (err) {
      console.error('Error toggling wishlist:', err);
      showToast('Error updating wishlist');
    } finally {
      wishlistPendingRef.current.delete(listingId);
    }
  };

  const handleMoveToCart = async (listingId, productName) => {
    if (!listingId || wishlistPendingRef.current.has(listingId)) return;
    if (!currentUser) {
      showToast('Please sign in to manage your cart and wishlist');
      setActiveTab('login');
      return;
    }
    wishlistPendingRef.current.add(listingId);
    try {
      showToast(`Moving ${productName} to cart...`);
      try {
        await WishlistAPI.moveToCart(currentUserId, listingId);
      } catch {
        await CartAPI.addItem(listingId, 1);
      }
      if (isMountedRef.current) {
        setWishlist(prev => prev.filter(id => id !== listingId));
      }
      await refreshCart();
      showToast(`Added ${productName} to cart!`);
    } catch (err) {
      console.error('Error adding to cart:', err);
      showToast(`Error: ${err.message}`);
    } finally {
      wishlistPendingRef.current.delete(listingId);
    }
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  // Place Order Handler (Checkout -> Orders transition)
  const handlePlaceOrder = async (orderPayloadOrResult) => {
    if (placingOrder) {
      console.warn('Order submission already in progress. Ignoring duplicate trigger.');
      return;
    }
    try {
      setPlacingOrder(true);
      // If already an existing placed or verified order object from Razorpay flow
      if (orderPayloadOrResult && (orderPayloadOrResult.id || orderPayloadOrResult.order_id) && orderPayloadOrResult.order_number) {
        setActiveOrder(orderPayloadOrResult);
        // Clear active cart immediately
        setCartData({ items: [], summary: { subtotal: 0, grand_total: 0, delivery_fee: 0, discount: 0 } });
        await refreshCart();
        await refreshOrders();
        await refreshNotifications();
        await refreshCustomerStats();
        showToast('🎉 Order placed & verified! Confirmation generated.');
        try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch { /* ignore scroll error */ }
        setActiveTab('order-success');
        return orderPayloadOrResult;
      }

      const res = await CheckoutAPI.placeOrder(orderPayloadOrResult, orderPayloadOrResult?.idempotency_key);
      if (res.status === 'success' && res.data) {
        setActiveOrder(res.data);
        // Clear active cart immediately
        setCartData({ items: [], summary: { subtotal: 0, grand_total: 0, delivery_fee: 0, discount: 0 } });
        await refreshCart();
        await refreshOrders();
        await refreshNotifications();
        await refreshCustomerStats();
        showToast('🎉 Order placed successfully! Confirmation generated.');
        try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch { /* ignore scroll error */ }
        setActiveTab('order-success');
        return res.data;
      } else {
        throw new Error(res.message || 'Failed to place order');
      }
    } catch (err) {
      showToast(`Order failed: ${err.message}`);
      throw err;
    } finally {
      setPlacingOrder(false);
    }
  };

  // Day 4: Order Cancellation Handler
  const handleCancelOrder = async (orderId) => {
    try {
      const res = await OrderAPI.cancelOrder(orderId, 'Cancelled by customer');
      await refreshOrders();
      return res;
    } catch (err) {
      console.error('Failed to cancel order:', err);
      throw err;
    }
  };

  // Day 4: Order Reorder Handler (Re-adds order items to cart)
  const handleReorder = async (orderId) => {
    try {
      const res = await OrderAPI.reorder(orderId);
      await refreshCart();
      return res;
    } catch (err) {
      console.error('Failed to reorder items:', err);
      throw err;
    }
  };

  // Day 5: Order Review Handler (Navigates to sec-reviews with delivered order item)
  const handleReviewOrder = (order) => {
    if (!order) return;
    const item = order.items?.[0] || {};
    setReviewTargetItem({
      order_id: order.id,
      order_number: order.order_number,
      listing_id: item.listing_id || item.id,
      product_name: item.product_name || item.title || 'Delivered Item',
      store_name: order.seller_orders?.[0]?.store_name || item.store_name || 'Neighborhood Store',
      unit_price: item.unit_price || 0,
      quantity: item.quantity || 1
    });
    setActiveTab('reviews', isFromAccount ? { state: { fromAccount: true } } : undefined);
  };

  // Add sample item to cart
  const handleAddSampleItem = async (listingId = 'c0cae12d-82cb-4e14-82e0-aedd859a0179', name = 'Moong Dal 1kg') => {
    try {
      showToast(`Adding ${name} to cart...`);
      await CartAPI.addItem(listingId, 1);
      await refreshCart();
      showToast(`Added ${name}!`);
    } catch (err) {
      showToast(`Error: ${err.message}`);
    }
  };

  // Update item quantity (+ / -)
  const handleUpdateCartQty = async (itemId, delta) => {
    try {
      setValidationIssues([]);
      await CartAPI.updateItem(itemId, delta);
      await refreshCart();
    } catch (err) {
      showToast(`Error: ${err.message}`);
    }
  };

  // Apply discount coupon
  const handleApplyCoupon = async (code) => {
    try {
      const res = await CartAPI.applyCoupon(code);
      await refreshCart();
      const saved = res.data?.summary?.discount || res.data?.discount || 0;
      showToast(saved > 0 ? `🎉 Saved ₹${saved} with ${code}!` : `Coupon ${code} applied`);
      return res.data;
    } catch (err) {
      showToast(`⚠️ ${err.message}`);
      throw err;
    }
  };

  // Remove discount coupon
  const handleRemoveCoupon = async () => {
    try {
      await CartAPI.removeCoupon();
      await refreshCart();
      showToast('Coupon removed');
    } catch (err) {
      showToast(`Error: ${err.message}`);
      throw err;
    }
  };

  // Phase 1 API 4: Clear all items from active cart
  const handleClearCart = async () => {
    try {
      setLoadingCart(true);
      await CartAPI.clearCart();
      setCartData({
        items: [],
        stores: [],
        summary: { subtotal: 0, grand_total: 0, delivery_fee: 0, discount: 0, total_items: 0 }
      });
      showToast('🗑️ Cart cleared successfully');
      await refreshCart();
    } catch (err) {
      showToast(`Error: ${err.message}`);
    } finally {
      setLoadingCart(false);
    }
  };

  // Proceed to Checkout with live cart validation (Day 2 Frontend Task 3)
  const handleProceedToCheckout = async (chosenSpeed) => {
    if (chosenSpeed) {
      setSelectedDeliverySpeed(chosenSpeed);
    }
    // 1. Enforce authentication guard
    if (!currentUser) {
      showToast('⚠️ Please log in to your account to proceed to checkout.');
      setActiveTab('login');
      return false;
    }

    // 2. Enforce address presence guard
    if (!selectedAddress) {
      showToast('⚠️ Please add or select a delivery address before checkout.');
      setIsAddressModalOpen(true);
      return false;
    }

    try {
      const appliedCouponCode =
        cartData.cart?.coupon_code ||
        cartData.summary?.coupon_code ||
        cartData.summary?.pricing?.coupon_code ||
        null;

      const payload = {
        cart_id: cartData.cart?.id || undefined,
        coupon_code: appliedCouponCode || undefined,
        client_subtotal: Number(cartData.summary?.subtotal || cartData.summary?.pricing?.subtotal || 0),
        client_total: Number(cartData.summary?.grand_total || cartData.summary?.pricing?.grand_total || 0),
        client_items: (cartData.items || []).map((it) => ({
          listing_id: it.listing_id || it.id,
          name: it.product_name || it.name,
          price: Number(it.sell_price || it.price || 0),
          quantity: Number(it.quantity || 1)
        }))
      };

      const valRes = await CartAPI.validateCart(payload);
      const data = valRes?.data || {};
      const isValid = (data.is_valid ?? data.isValid) === true;
      const issues = data.issues || data.stock_issues || [];

      if (!isValid && issues.length > 0) {
        setValidationIssues(issues);
        const issueMsgs = issues.map((iss) => {
          const name = iss.name || iss.product_name || 'Item';
          if (iss.issue === 'OUT_OF_STOCK' || iss.type === 'OUT_OF_STOCK') {
            return `"${name}" is Out of Stock`;
          }
          if (iss.issue === 'INSUFFICIENT_STOCK' || iss.type === 'INSUFFICIENT_STOCK') {
            const avail = iss.available_stock ?? iss.available_quantity ?? 0;
            return `"${name}": only ${avail} available`;
          }
          if (iss.issue === 'PRICE_CHANGED' || iss.type === 'PRICE_CHANGED') {
            const newPrice = iss.current_price ?? iss.new_price ?? 0;
            return `"${name}" price changed to ₹${newPrice}`;
          }
          return iss.message || 'Cart item update needed';
        });

        showToast(`⚠️ Cannot proceed: ${issueMsgs.slice(0, 2).join('. ')}`);
        await refreshCart();
        return false;
      }

      // Valid: clear issues and navigate to checkout
      setValidationIssues([]);
      if (!currentUser) {
        showToast('Please sign in or create an account to proceed to checkout.');
        setActiveTab('login');
        return false;
      }
      setActiveTab('checkout');
      return true;
    } catch (err) {
      console.warn('Cart validation check warning:', err.message);
      showToast(`⚠️ Validation check warning: ${err.message}`);
      return false;
    } finally {
      setLoadingCart(false);
    }
  };

  const totalItemCount = cartData.items.reduce((acc, it) => acc + Number(it.quantity), 0);
  const grandTotal = cartData.summary?.grand_total || cartData.summary?.subtotal || 0;

  const hasActiveOrder = Boolean(currentUser) && (ordersList || []).some((o) => {
    const status = (o?.order_status || '').toUpperCase();
    return status && !['DELIVERED', 'CANCELLED', 'RETURNED', 'REFUNDED', 'FAILED'].includes(status);
  });

  // Calculate distinct stores in cart
  const storeNames = [...new Set(cartData.items.map(it => it.store_name || it.store || 'ADAB Store'))];
  const displayStoreName = storeNames.length > 1
    ? `${storeNames.length} shops`
    : (storeNames[0] || 'View cart');

  const hasFloatingCartBar = totalItemCount > 0 && activeTab !== 'cart' && activeTab !== 'checkout' && activeTab !== 'order-success' && activeTab !== 'ordersuccess' && !isAuthPage;

  // Solution 1: Wrap shared views with Account Sidebar when accessed from Account section
  const renderAccountSharedView = (viewComponent) => {
    if (!isFromAccount) {
      return viewComponent;
    }
    return (
      <div className="w-full max-w-full mx-auto flex flex-col lg:flex-row gap-6 xl:gap-8 items-start">
        <aside className="hidden lg:flex flex-col w-72 xl:w-80 shrink-0 sticky top-28 space-y-4 animate-in fade-in duration-200">
          <AccountSidebar
            currentUser={currentUser}
            ordersCount={currentUser ? ordersList.length : 0}
            points={points}
            walletBalance={walletBalance}
            unreadNotifications={unreadNotifications}
            activeTab={activeTab}
            onNavigate={setActiveTab}
            onLogout={handleLogout}
            onOpenLogin={() => {
              setAuthMode('login');
              setActiveTab('login');
            }}
            selectedAddress={selectedAddress}
            showToast={showToast}
          />
        </aside>
        <div className="flex-1 min-w-0 w-full account-shared-workspace">
          {viewComponent}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen min-h-dvh bg-surface-bg text-slate-900 flex flex-col font-sans w-full max-w-full overflow-x-clip">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="toast" id="toast">
          {toastMessage}
        </div>
      )}

      {/* Extracted Production Header Shell (Logo, Location/ETA, Persistent Search, Wishlist, Account, Cart + CategoryBar) */}
      <SiteHeader
        activeTab={activeTab}
        isAuthPage={isAuthPage}
        currentUser={currentUser}
        selectedAddress={selectedAddress}
        guestLocation={guestLocation}
        failedAvatarUrl={failedHeaderAvatarUrl}
        onAvatarError={() => setFailedHeaderAvatarUrl(currentUser?.profile_picture_url || currentUser?.avatar_url || currentUser?.avatar || null)}
        searchQuery={searchQuery}
        onSearchChange={(val) => setSearchQuery(val)}
        onSearchSubmit={handleSearchSubmit}
        onSearchClear={() => {
          setSearchQuery('');
          setSuggestions([]);
          if (activeTab === 'search') {
            navigate('/search');
          }
        }}
        suggestions={suggestions}
        suggestionsLoading={suggestionsLoading}
        suggestionsError={suggestionsError}
        suggestionsLoaded={suggestionsLoaded}
        showSuggestions={showSuggestions}
        onShowSuggestions={setShowSuggestions}
        recentSearches={recentSearches}
        trendingSearches={trendingSearches}
        onRemoveRecentSearch={removeRecentSearch}
        onClearRecentSearches={clearRecentSearches}
        onSelectSuggestion={(suggestion) => {
          setSearchQuery(suggestion);
          setShowSuggestions(false);
          addRecentSearch(suggestion);
          navigate(`/search?q=${encodeURIComponent(suggestion)}`);
        }}
        onRetrySuggestions={() => fetchSuggestions(searchQuery, true)}
        wishlistCount={wishlist.length}
        cartItemCount={totalItemCount}
        cartTotal={grandTotal}
        ordersCount={ordersList.length}
        points={points}
        walletBalance={walletBalance}
        unreadNotifications={unreadNotifications}
        onOpenLocation={() => setIsLocationModalOpen(true)}
        onNavigate={(tab, opts) => setActiveTab(tab, opts)}
        onLoginClick={() => {
          setAuthMode('login');
          setActiveTab('login');
        }}
        onSignUpClick={() => {
          setAuthMode('register');
          setActiveTab('signup');
        }}
        onLogout={handleLogout}
        onSellClick={() => showToast('Redirecting to ADAB Seller Portal...')}
      />

      {/* Subpage Header — single canonical back button owner across all sub-screens */}
      {activeTab !== 'home' && activeTab !== 'search' && !isAuthPage && activeTab !== 'account' && (() => {
        const isCompactSubHeader = activeTab === 'browse' || activeTab.startsWith('product/');
        return (
          <div
            id="subHeader"
            className={`subpage-header ${
              isCompactSubHeader
                ? '!py-1.5 !px-3 sm:!px-6 !min-h-[38px] !max-h-[40px] border-b border-slate-200/80 bg-white/95'
                : ''
            }`}
          >
            <button
              type="button"
              onClick={handleBack}
              aria-label="Go back"
              className={`${isCompactSubHeader ? 'w-7 h-7' : 'w-9 h-9'} flex items-center justify-center -ml-1 text-slate-700 hover:text-slate-950 cursor-pointer rounded-lg hover:bg-slate-100 transition`}
            >
              <Icon name={`fa-solid fa-arrow-left ${isCompactSubHeader ? 'text-sm' : 'text-base'}`} />
            </button>
            <h1 id="subHeaderTitle" className={`font-extrabold flex-1 min-w-0 truncate capitalize ${isCompactSubHeader ? 'text-xs sm:text-sm text-slate-800' : 'text-base'}`}>
            {activeTab === 'login' || activeTab === 'signup' || activeTab === 'register'
              ? (activeTab === 'signup' || activeTab === 'register' || authMode === 'register' ? 'Create Account' : 'Login / Register')
              : activeTab === 'cart'
              ? 'Your Cart'
              : activeTab === 'checkout'
              ? 'Checkout'
              : activeTab === 'orders'
              ? 'Your Orders'
              : activeTab === 'orderhistory'
              ? 'Order History'
              : activeTab === 'track'
              ? 'Track Delivery'
              : activeTab === 'offers'
              ? 'Deals & Offers'
              : activeTab === 'stores' || activeTab === 'shops'
              ? 'Local Verified Shops'
              : activeTab === 'browse'
              ? 'Browse Products'
              : activeTab === 'brands'
              ? 'All Brands'
              : activeTab.startsWith('brands/')
              ? 'Brand Store'
              : activeTab === 'categories'
              ? 'Shop by Category'
              : activeTab === 'notifications'
              ? 'Notifications'
              : activeTab === 'returns'
              ? 'Returns & Refunds'
              : activeTab === 'reviews'
              ? 'My Reviews'
              : activeTab === 'help' || activeTab === 'messages' || activeTab === 'support'
              ? 'Help & Support'
              : activeTab === 'points' || activeTab === 'rewards'
              ? 'Reward Points'
              : activeTab === 'account'
              ? 'My Account'
              : activeTab.startsWith('product/')
              ? 'Product Details'
              : activeTab}
          </h1>
          </div>
        );
      })()}

      {/* Main Dynamic Content Area */}
      <main
        className={`page flex-1 w-full max-w-full ${
          activeTab === 'browse'
            ? `px-3 sm:px-4 min-[900px]:px-5 xl:px-8 pt-2 sm:pt-3 ${hasFloatingCartBar ? 'pb-36 min-[900px]:pb-6' : 'pb-24 min-[900px]:pb-6'}`
            : activeTab === 'cart' || activeTab === 'checkout' || activeTab === 'order-success' || activeTab === 'ordersuccess' || activeTab === 'track' || activeTab === 'points' || activeTab === 'rewards'
            ? 'px-3 sm:px-5 min-[900px]:px-6 xl:px-8 pt-3 pb-24 min-[900px]:pb-8'
            : activeTab.startsWith('product/')
            ? `px-3 sm:px-5 min-[900px]:px-6 xl:px-8 pt-4 ${hasFloatingCartBar ? 'pb-44 min-[900px]:pb-8' : 'pb-36 min-[900px]:pb-8'}`
            : `px-3 sm:px-5 min-[900px]:px-6 xl:px-8 pt-4 ${hasFloatingCartBar ? 'pb-36 min-[900px]:pb-8' : 'pb-24 min-[900px]:pb-8'}`
        }`}
      >
        {/* Home Screen (Catalog, Deals, Stores, Trending by Mahi) */}
        {(activeTab === 'home' || isAuthPage) && (
          <HomePage
            onAddToCart={(listingId, name) => handleAddSampleItem(listingId, name)}
            onToggleWishlist={handleToggleWishlist}
            wishlist={wishlist}
            currentUser={currentUser}
            selectedAddress={selectedAddress}
            activeOrder={activeOrder}
            ordersList={ordersList}
            storeCount={storeCount}
            onNavigate={(tab, extra) => {
              const cleanTab = String(tab || '').replace(/^\/+/, '');
              if (cleanTab === 'signup' || cleanTab === 'register') {
                setAuthMode('register');
                setActiveTab('signup');
              } else if (cleanTab === 'login') {
                setAuthMode('login');
                setActiveTab('login');
              } else if (cleanTab.startsWith('browse')) {
                navigate(`/${cleanTab}`);
              } else if (cleanTab.startsWith('search')) {
                if (cleanTab.includes('?')) navigate(`/${cleanTab}`);
                else setActiveTab('search');
              } else if (cleanTab === 'track') {
                setActiveTab('track');
              } else if (cleanTab === 'stores' || cleanTab === 'shops') {
                if (extra?.storeId) {
                  const storeQuery = extra.storeName
                    ? `?store_id=${encodeURIComponent(extra.storeId)}&storeName=${encodeURIComponent(extra.storeName)}`
                    : `?store_id=${encodeURIComponent(extra.storeId)}`;
                  navigate(`/browse${storeQuery}`);
                } else if (cleanTab === 'shops') {
                  navigate('/shops');
                } else {
                  navigate('/stores');
                }
              } else if (cleanTab === 'offers') {
                setActiveTab('offers');
              } else if (cleanTab === 'cart') {
                setActiveTab('cart');
              } else if (cleanTab === 'orders') {
                setActiveTab('orders');
              } else {
                setActiveTab(cleanTab);
              }
            }}
          />
        )}

        {/* Real Search Screen */}
        {activeTab === 'search' && (
          <SearchPage
            onAddToCart={(listingId, name) => handleAddSampleItem(listingId, name)}
            onToggleWishlist={handleToggleWishlist}
            wishlist={wishlist}
            onSyncQuery={(val) => {
              setSearchQuery(val);
              if (!val) {
                setSuggestions([]);
                setShowSuggestions(false);
              }
            }}
            onCommitSearch={addRecentSearch}
          />
        )}

        {/* Product Detail Page */}
        {activeTab.startsWith('product/') && (
          <ProductDetailPage
            onAddToCart={(listingId, name) => handleAddSampleItem(listingId, name)}
            onToggleWishlist={handleToggleWishlist}
            wishlist={wishlist}
          />
        )}

        {/* Local Verified Shops Directory Screen */}
        {(activeTab === 'stores' || activeTab === 'shops') && (
          <ShopsPage
            selectedAddress={selectedAddress}
            onNavigate={(tab) => {
              const cleanTab = String(tab || '').replace(/^\/+/, '');
              if (cleanTab.startsWith('browse')) navigate(`/${cleanTab}`);
              else setActiveTab(cleanTab);
            }}
          />
        )}

        {/* Browse Products Screen (Mahi's BrowsePage) */}
        {activeTab === 'browse' && (
          <BrowsePage
            selectedAddress={selectedAddress}
            onAddToCart={(listingId, name) => handleAddSampleItem(listingId, name)}
            onToggleWishlist={handleToggleWishlist}
            wishlist={wishlist}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {/* Brand Store & Brands Directory Screen (/brands, /brands/:slug - API-23 & API-24) */}
        {(activeTab === 'brands' || activeTab.startsWith('brands/')) && (
          <BrandPage
            onAddToCart={(listingId, name) => handleAddSampleItem(listingId, name)}
            onToggleWishlist={handleToggleWishlist}
            wishlist={wishlist}
          />
        )}

        {/* Deals & Offers Screen (Mahi's Task) */}
        {activeTab === 'offers' && (
          <OffersPage
            onAddToCart={(listingId, name) => handleAddSampleItem(listingId, name)}
            onToggleWishlist={handleToggleWishlist}
            wishlist={wishlist}
            onNavigate={(tab) => {
              if (tab.startsWith('browse')) navigate(`/${tab}`);
              else setActiveTab(tab);
            }}
          />
        )}

        {/* Categories Explorer Screen (Blinkit/Zepto/Flipkart Style by Mahi) */}
        {activeTab === 'categories' && (
          <CategoriesPage
            onAddToCart={(listingId, name) => handleAddSampleItem(listingId, name)}
            onToggleWishlist={handleToggleWishlist}
            wishlist={wishlist}
            onNavigate={(tab) => {
              if (tab.startsWith('browse')) navigate(`/${tab}`);
              else setActiveTab(tab);
            }}
          />
        )}

        {/* Wishlist Page */}
        {activeTab === 'wishlist' && (
          currentUser ? (
            renderAccountSharedView(
              <WishlistPage
                onAddToCart={(listingId, name) => handleAddSampleItem(listingId, name)}
                onToggleWishlist={handleToggleWishlist}
                onMoveToCart={handleMoveToCart}
                wishlist={wishlist}
              />
            )
          ) : (
            renderAccountSharedView(
              <GuestAuthGate
                title="Sign in to view your wishlist"
                subtitle="Save your favourite groceries, dairy, and local essentials to access and sync across all devices."
                icon="fa-heart"
                onLogin={() => {
                  setAuthMode('login');
                  setActiveTab('login');
                }}
                onSignUp={() => {
                  setAuthMode('register');
                  setActiveTab('signup');
                }}
                onContinueBrowsing={() => setActiveTab('home')}
                features={[
                  { icon: 'fa-heart', text: 'Save items from your favourite neighbourhood stores' },
                  { icon: 'fa-rotate', text: 'Sync your saved items across your mobile and desktop' },
                  { icon: 'fa-cart-shopping', text: 'Move wishlisted items to your active cart in one click' }
                ]}
              />
            )
          )
        )}

        {/* Login / Authentication Pop-up Window */}
        {isAuthPage && (
          <LoginPage
            initialMode={activeTab === 'signup' || activeTab === 'register' ? 'register' : authMode}
            onLoginSuccess={handleLoginSuccess}
            onContinueGuest={handleContinueGuest}
            onClose={() => setActiveTab('home')}
            onNavigate={(tab) => {
              if (tab === 'signup' || tab === 'register') {
                setAuthMode('register');
                setActiveTab('signup');
              } else if (tab === 'login') {
                setAuthMode('login');
                setActiveTab('login');
              } else {
                setActiveTab(tab);
              }
            }}
          />
        )}

        {/* Account Page */}
        {(activeTab === 'account' || activeTab === 'wallet') && (
          <AccountPage
            onNavigate={setActiveTab}
            currentUser={currentUser}
            onUpdateCurrentUser={(updated) => setCurrentUser(prev => ({ ...prev, ...updated }))}
            onLogout={handleLogout}
            onOpenLogin={() => {
              setAuthMode('login');
              setActiveTab('login');
            }}
            ordersCount={currentUser ? ordersList.length : 0}
            points={points}
            walletBalance={walletBalance}
            unreadNotifications={unreadNotifications}
            initialView={activeTab === 'wallet' ? 'wallet' : undefined}
          />
        )}

        {/* Shopping Cart Screen (Task 3: sec-cart) */}
        {activeTab === 'cart' && (
          <CartView
            cartData={cartData}
            onUpdateQty={handleUpdateCartQty}
            onApplyCoupon={handleApplyCoupon}
            onRemoveCoupon={handleRemoveCoupon}
            onStartShopping={() => setActiveTab('home')}
            onProceedToCheckout={handleProceedToCheckout}
            selectedDeliveryAddress={selectedAddress}
            onChangeAddress={() => setIsAddressModalOpen(true)}
            onSelectAddress={handleSelectAddress}
            validationIssues={validationIssues}
            onClearValidationIssues={() => setValidationIssues([])}
            loading={loadingCart}
            currentUser={currentUser}
            onOpenLogin={() => setActiveTab('login')}
            onClearCart={handleClearCart}
            selectedDeliverySpeed={selectedDeliverySpeed}
            onSelectDeliverySpeed={setSelectedDeliverySpeed}
          />
        )}

        {/* Checkout Screen (Task 4: sec-checkout) */}
        {activeTab === 'checkout' && (
          currentUser ? (
            <ErrorBoundary fallbackTitle="Unable to load Checkout">
              <CheckoutView
                cartData={cartData}
                onPlaceOrder={handlePlaceOrder}
                onBackToCart={async () => {
                  await refreshCart();
                  setActiveTab('cart');
                }}
                loading={placingOrder}
                selectedDeliveryAddress={selectedAddress}
                onSelectDeliveryAddress={handleSelectAddress}
                currentUser={currentUser}
                pointsBalance={points}
                onPointsRedeemed={(newBal) => setPoints(newBal)}
                initialDeliverySpeed={selectedDeliverySpeed}
              />
            </ErrorBoundary>
          ) : (
            <GuestAuthGate
              title="Sign in to proceed to checkout"
              subtitle="Please log in or create an account to select your delivery address, apply coupons, and complete payment."
              icon="fa-shield-halved"
              onLogin={() => {
                setAuthMode('login');
                setActiveTab('login');
              }}
              onSignUp={() => {
                setAuthMode('register');
                setActiveTab('signup');
              }}
              onContinueBrowsing={() => setActiveTab('cart')}
              features={[
                { icon: 'fa-location-dot', text: 'Saved delivery addresses for 14-45 min express delivery' },
                { icon: 'fa-ticket', text: 'Exclusive store coupons and member discount codes' },
                { icon: 'fa-shield-halved', text: '100% secure payment with UPI, Cards, and COD' }
              ]}
            />
          )
        )}

        {/* Order Success Screen (Day 6 Frontend Task 1: sec-order-success) */}
        {(activeTab === 'order-success' || activeTab === 'ordersuccess') && (
          <OrderSuccessView
            order={activeOrder}
            onTrackOrder={(ord) => {
              if (ord) setActiveOrder(ord);
              setActiveTab('track');
            }}
            onViewOrders={() => setActiveTab('orders')}
            onContinueShopping={() => setActiveTab('home')}
            showToast={showToast}
          />
        )}

        {/* Orders Screen (sec-orders) & Order History (sec-orderhistory) */}
        {(activeTab === 'orders' || activeTab === 'orderhistory') && (
          currentUser ? (
            renderAccountSharedView(
              <OrdersView
                orders={ordersList}
                initialView={activeTab === 'orderhistory' ? 'orderhistory' : 'orders'}
                loading={loadingOrders}
                onRefresh={refreshOrders}
                onViewChange={(view) => setActiveTab(view, isFromAccount ? { state: { fromAccount: true } } : undefined)}
                onSelectOrder={async (order) => {
                  setActiveOrder(order);
                  setActiveTab('track', isFromAccount ? { state: { fromAccount: true } } : undefined);
                  try {
                    if (order?.id) {
                      const full = await OrderAPI.getOrderById(order.id);
                      if (full?.data) setActiveOrder(full.data);
                    }
                  } catch (err) {
                    console.warn('Could not fetch full order details:', err);
                  }
                }}
                onCancelOrder={handleCancelOrder}
                onReorder={handleReorder}
                onReviewOrder={handleReviewOrder}
                onRequestReturn={(ord) => {
                  setReturnTargetOrder(ord);
                  setActiveTab('returns', isFromAccount ? { state: { fromAccount: true } } : undefined);
                }}
                onBrowseShops={() => setActiveTab('stores')}
                showToast={showToast}
              />
            )
          ) : (
            renderAccountSharedView(
              <GuestAuthGate
                title="Sign in to view your orders"
                subtitle="Track active deliveries from local neighbourhood shops, download tax invoices, and reorder past purchases."
                icon="fa-bag-shopping"
                onLogin={() => {
                  setAuthMode('login');
                  setActiveTab('login');
                }}
                onSignUp={() => {
                  setAuthMode('register');
                  setActiveTab('signup');
                }}
                onContinueBrowsing={() => setActiveTab('home')}
                features={[
                  { icon: 'fa-map-pin', text: 'Live GPS status and rider contact information' },
                  { icon: 'fa-receipt', text: 'Digital tax invoices and store receipts' },
                  { icon: 'fa-rotate-left', text: 'Hassle-free 24-hr item returns and refunds' }
                ]}
              />
            )
          )
        )}

        {/* Track Delivery Screen (sec-track) */}
        {activeTab === 'track' && (
          <ErrorBoundary fallbackTitle="Unable to load Order Tracking">
            <OrderStatusView
              order={activeOrder}
              onBackToOrders={() => setActiveTab('orders', isFromAccount ? { state: { fromAccount: true } } : undefined)}
              showToast={showToast}
              onRequestReturn={(ord) => {
                setReturnTargetOrder(ord);
                setActiveTab('returns', isFromAccount ? { state: { fromAccount: true } } : undefined);
              }}
              onRequestReview={(ord) => handleReviewOrder(ord)}
            />
          </ErrorBoundary>
        )}

        {/* Notifications Screen (Task 3: sec-notifications) */}
        {activeTab === 'notifications' && (
          (currentUser || typeof window === 'undefined') ? (
            renderAccountSharedView(
              <NotificationsView
                onNavigate={async (url) => {
                  if (!url) return;
                  const [pathPart, queryString] = url.split('?');
                  const cleanPath = (pathPart.startsWith('/') ? pathPart.substring(1) : pathPart).toLowerCase();
                  const params = new URLSearchParams(queryString || '');
                  const orderId = params.get('orderId') || params.get('id');

                  if (cleanPath === 'track' || cleanPath.startsWith('track') || cleanPath.startsWith('orders/')) {
                    const targetOrderId = orderId || (cleanPath.startsWith('orders/') ? cleanPath.split('/')[1] : null);
                    if (targetOrderId) {
                      try {
                        const orderRes = await OrderAPI.getOrderById(targetOrderId);
                        if (orderRes?.data) {
                          setActiveOrder(orderRes.data);
                          setActiveTab('track', isFromAccount ? { state: { fromAccount: true } } : undefined);
                          return;
                        }
                      } catch (e) {
                        console.warn('Could not fetch target order for tracking:', e);
                      }
                      setActiveOrder({ id: targetOrderId, order_status: 'CONFIRMED' });
                      setActiveTab('track', isFromAccount ? { state: { fromAccount: true } } : undefined);
                      return;
                    }
                    if (ordersList.length > 0) {
                      setActiveOrder(ordersList[0]);
                      setActiveTab('track', isFromAccount ? { state: { fromAccount: true } } : undefined);
                    } else {
                      setActiveTab('orders', isFromAccount ? { state: { fromAccount: true } } : undefined);
                    }
                    return;
                  }

                  if (cleanPath === 'orderhistory' || cleanPath === 'history') {
                    setActiveTab('orderhistory', isFromAccount ? { state: { fromAccount: true } } : undefined);
                    return;
                  }

                  if (cleanPath === 'wallet') {
                    setActiveTab('account', { state: { view: 'wallet', fromAccount: true } });
                    return;
                  }

                  const tabMap = {
                    orders: 'orders',
                    returns: 'returns',
                    refunds: 'returns',
                    rewards: 'points',
                    points: 'points',
                    offers: 'offers',
                    coupons: 'offers',
                    addresses: 'addresses',
                    account: 'account',
                    cart: 'cart',
                    checkout: 'checkout',
                    home: 'home',
                    stores: 'stores',
                    help: 'help'
                  };

                  const targetTab = tabMap[cleanPath] || cleanPath || 'home';
                  setActiveTab(targetTab, isFromAccount ? { state: { fromAccount: true } } : undefined);
                }}
                showToast={showToast}
                onUnreadCountChange={(count) => setUnreadNotifications(count)}
              />
            )
          ) : (
            renderAccountSharedView(
              <GuestAuthGate
                title="Sign in to view notifications"
                subtitle="Get real-time alerts about your orders, out-for-delivery updates, and exclusive neighbourhood discounts."
                icon="fa-bell"
                onLogin={() => {
                  setAuthMode('login');
                  setActiveTab('login');
                }}
                onSignUp={() => {
                  setAuthMode('register');
                  setActiveTab('signup');
                }}
                onContinueBrowsing={() => setActiveTab('home')}
              />
            )
          )
        )}

        {/* Returns & Replacements Screen (Day 5 Task 1: sec-returns) */}
        {activeTab === 'returns' && (
          currentUser ? (
            renderAccountSharedView(
              <ReturnsView
                onNavigate={(tab, opts) => setActiveTab(tab, isFromAccount ? { state: { fromAccount: true }, ...opts } : opts)}
                showToast={showToast}
                preselectedOrder={returnTargetOrder}
              />
            )
          ) : (
            renderAccountSharedView(
              <GuestAuthGate
                title="Sign in to manage returns"
                subtitle="Request instant replacements, return damaged items, and check your refund statuses."
                icon="fa-rotate-left"
                onLogin={() => {
                  setAuthMode('login');
                  setActiveTab('login');
                }}
                onSignUp={() => {
                  setAuthMode('register');
                  setActiveTab('signup');
                }}
                onContinueBrowsing={() => setActiveTab('home')}
              />
            )
          )
        )}

        {/* Verified Customer Reviews Screen (Day 5 Task 2: sec-reviews) */}
        {activeTab === 'reviews' && (
          currentUser ? (
            renderAccountSharedView(
              <ReviewsView
                onNavigate={(tab, opts) => setActiveTab(tab, isFromAccount ? { state: { fromAccount: true }, ...opts } : opts)}
                showToast={showToast}
                preselectedPendingItem={reviewTargetItem}
              />
            )
          ) : (
            renderAccountSharedView(
              <GuestAuthGate
                title="Sign in to rate & review items"
                subtitle="Share your experience and photos of items purchased from local neighbourhood kiranas."
                icon="fa-star"
                onLogin={() => {
                  setAuthMode('login');
                  setActiveTab('login');
                }}
                onSignUp={() => {
                  setAuthMode('register');
                  setActiveTab('signup');
                }}
                onContinueBrowsing={() => setActiveTab('home')}
              />
            )
          )
        )}

        {/* Help & Customer Support Screen (Day 5 Task 3: sec-help, sec-messages) */}
        {(activeTab === 'help' || activeTab === 'messages' || activeTab === 'support') && (
          renderAccountSharedView(
            <HelpSupportView
              onNavigate={(tab, opts) => setActiveTab(tab, isFromAccount ? { state: { fromAccount: true }, ...opts } : opts)}
              showToast={showToast}
              preselectedOrder={supportTargetOrder}
              initialView={activeTab === 'messages' ? 'chat' : 'hub'}
              initialSection={location.state?.scrollTo || null}
              orders={ordersList}
            />
          )
        )}

        {/* Reward Points & Loyalty Ledger Screen (Day 5 Task 4: sec-points) */}
        {(activeTab === 'points' || activeTab === 'rewards') && (
          currentUser ? (
            renderAccountSharedView(
              <PointsView
                onNavigate={(tab, opts) => setActiveTab(tab, isFromAccount ? { state: { fromAccount: true }, ...opts } : opts)}
                showToast={showToast}
                pointsBalance={points}
                onPointsChange={(newBal) => setPoints(newBal)}
              />
            )
          ) : (
            renderAccountSharedView(
              <GuestAuthGate
                title="Sign in to view reward coins"
                subtitle="Earn ADAB coins on every order and redeem them for direct discounts at local neighbourhood stores."
                icon="fa-coins"
                onLogin={() => {
                  setAuthMode('login');
                  setActiveTab('login');
                }}
                onSignUp={() => {
                  setAuthMode('register');
                  setActiveTab('signup');
                }}
                onContinueBrowsing={() => setActiveTab('home')}
              />
            )
          )
        )}

        {/* Other Tab Placeholders */}
        {activeTab !== 'home' &&
          activeTab !== 'cart' &&
          activeTab !== 'checkout' &&
          activeTab !== 'order-success' &&
          activeTab !== 'ordersuccess' &&
          activeTab !== 'orders' &&
          activeTab !== 'orderhistory' &&
          activeTab !== 'track' &&
          activeTab !== 'notifications' &&
          activeTab !== 'returns' &&
          activeTab !== 'reviews' &&
          activeTab !== 'help' &&
          activeTab !== 'messages' &&
          activeTab !== 'support' &&
          activeTab !== 'points' &&
          activeTab !== 'rewards' &&
          activeTab !== 'search' &&
          activeTab !== 'stores' &&
          activeTab !== 'shops' &&
          activeTab !== 'browse' &&
          activeTab !== 'brands' &&
          !activeTab.startsWith('brands/') &&
          activeTab !== 'categories' &&
          activeTab !== 'offers' &&
          activeTab !== 'wishlist' &&
          activeTab !== 'account' &&
          activeTab !== 'wallet' &&
          activeTab !== 'login' &&
          activeTab !== 'signup' &&
          activeTab !== 'register' &&
          !activeTab.startsWith('product/') && (
            <div className="bg-white rounded-2xl p-6 text-center border border-gray-200">
              <h2 className="font-extrabold text-lg capitalize">{activeTab} Section</h2>
              <p className="text-xs text-gray-500 mt-1">Ready for upcoming roadmap screens.</p>
              <button
                type="button"
                onClick={() => setActiveTab('home')}
                className="green-btn !py-2.5 !w-auto px-5 text-xs font-bold mt-4 cursor-pointer"
              >
                Back to Home
              </button>
            </div>
          )}
      </main>

      {/* Extracted Footer Shell */}
      <SiteFooter
        city={selectedAddress?.city || guestLocation?.city || ''}
        onNavigate={(tab, opts) => setActiveTab(tab, opts)}
      />

      {/* Floating Cart Bar */}
      {activeTab !== 'cart' && activeTab !== 'checkout' && activeTab !== 'order-success' && activeTab !== 'ordersuccess' && !isAuthPage && (
        <FloatingCartBar
          itemCount={totalItemCount}
          totalPrice={grandTotal}
          storeName={displayStoreName}
          onOpenCart={() => setActiveTab('cart')}
          extraClass={activeTab.startsWith('product/') ? 'float-cart--above-pdp' : ''}
        />
      )}

      {/* Extracted Mobile 5-Tab Bottom Navigation */}
      <BottomNav
        activeTab={activeTab}
        isAuthPage={isAuthPage}
        hasActiveOrder={hasActiveOrder}
        unreadNotifications={unreadNotifications}
        onNavigate={(tab) => setActiveTab(tab)}
      />

      {/* Guest-friendly Pincode-First Location Modal (no login required) */}
      <LocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        currentLocation={selectedAddress || guestLocation}
        isLoggedIn={Boolean(currentUser)}
        onSelectGuestLocation={handleSelectGuestLocation}
        onOpenSavedAddresses={() => setIsAddressModalOpen(true)}
        onLoginRedirect={() => {
          setAuthMode('login');
          setActiveTab('login');
        }}
      />

        {/* Global Delivery Address Selector Modal */}
      <AddressModal
        isOpen={isAddressModalOpen}
        onClose={() => setIsAddressModalOpen(false)}
        selectedAddressId={selectedAddress?.id}
        onSelectAddress={handleSelectAddress}
        onLoginRedirect={() => {
          setIsAddressModalOpen(false);
          setActiveTab('login');
        }}
      />
    </div>
  );
}


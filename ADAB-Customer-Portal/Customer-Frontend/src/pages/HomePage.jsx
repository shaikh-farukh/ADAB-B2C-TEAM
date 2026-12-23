import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/api';
import { catalogAPI } from '../services/api';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, RefreshCw, ShieldCheck, RotateCcw, Award, ArrowUpRight, Sparkles, Tag, Copy, Check } from 'lucide-react';
import { getCategoryImage } from '../utils/categoryHelper';
import { formatStoreName, RETURN_WINDOW_FRESH, RETURN_WINDOW_STANDARD } from '../constants/branding';
import ProductCard from '../components/ProductCard';
import StoreCard from '../components/StoreCard';

import Icon from '../components/ui/Icon';
let homeDataCache = {};

const BRAND_PALETTES = [
  'from-emerald-600 to-green-700',
  'from-blue-600 to-sky-700',
  'from-amber-600 to-yellow-700',
  'from-purple-600 to-indigo-700',
  'from-rose-600 to-pink-700',
  'from-teal-600 to-emerald-700',
  'from-orange-600 to-amber-700',
  'from-cyan-600 to-blue-700'
];

function getBrandPalette(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return BRAND_PALETTES[Math.abs(hash) % BRAND_PALETTES.length];
}

function isValidLogoUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const lower = url.toLowerCase().trim();
  if (
    lower === '' ||
    lower.includes('placeholder') ||
    lower.includes('via.placeholder') ||
    lower === 'null' ||
    lower === 'undefined'
  ) {
    return false;
  }
  return true;
}

function BrandHomeChip({ brand, onClick }) {
  const [imgFailed, setImgFailed] = useState(!isValidLogoUrl(brand?.logo_url));
  const name = brand?.name || brand?.slug || 'Brand';
  const initial = name.trim().charAt(0).toUpperCase();
  const palette = getBrandPalette(name);

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col items-center shrink-0 w-20 sm:w-24 focus:outline-none cursor-pointer"
      title={`Shop ${name} products`}
    >
      <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-white border border-gray-200/90 group-hover:border-emerald-500/80 shadow-xs group-hover:shadow-md transition-all duration-200 p-2 flex items-center justify-center overflow-hidden">
        {!imgFailed && isValidLogoUrl(brand?.logo_url) ? (
          <img
            src={brand.logo_url}
            alt={name}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
          />
        ) : (
          <div className={`w-full h-full rounded-xl bg-gradient-to-br ${palette} text-white font-black text-xl sm:text-2xl flex items-center justify-center select-none shadow-xs group-hover:scale-105 transition-transform duration-200`}>
            {initial}
          </div>
        )}
      </div>
      <span className="text-xs font-bold text-gray-800 group-hover:text-brand-green text-center mt-2 truncate w-full transition">
        {name}
      </span>
    </button>
  );
}
/* =========================================================================
   1. VISUAL CATEGORY CARD (Professional Merchandising - Zero Raw Emojis)
   ========================================================================= */
function VisualCategoryCard({ cat, index, onClick }) {
  const catImage = getCategoryImage(cat);
  const [failedImageUrl, setFailedImageUrl] = useState(null);
  const showImage = Boolean(catImage) && failedImageUrl !== catImage;

  const tints = [
    'bg-[#EEF7F0] text-brand-700',
    'bg-[#EFF6FF] text-sky-700',
    'bg-[#FEF7EA] text-amber-700',
    'bg-[#FFF1F2] text-rose-700',
    'bg-[#F0FDFA] text-teal-700',
    'bg-[#F5F3FF] text-violet-700',
  ];
  const tint = tints[index % tints.length];

  return (
    <button
      type="button"
      onClick={onClick}
      className="group shrink-0 w-[104px] sm:w-[116px] md:w-auto flex flex-col items-center text-center cursor-pointer focus:outline-none"
    >
      <div
        className={`relative w-full aspect-square rounded-2xl ${tint} overflow-hidden ring-1 ring-slate-200/70 group-hover:ring-brand-400/70 group-hover:shadow-card-hover transition-all duration-300 flex items-center justify-center`}
      >
        {showImage ? (
          <img
            src={catImage}
            alt={cat.name}
            loading="eager"
            onError={() => setFailedImageUrl(catImage)}
            className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-300"
          />
        ) : (
          <span className="text-2xl font-extrabold opacity-80 select-none">
            {(cat.name || 'C').trim().charAt(0).toUpperCase()}
          </span>
        )}
      </div>

      <span className="mt-2.5 text-xs sm:text-[13px] font-semibold text-slate-800 group-hover:text-brand-700 line-clamp-2 leading-snug break-words transition-colors px-0.5">
        {cat.name}
      </span>
    </button>
  );
}

/* =========================================================================
   MAIN HOMEPAGE COMPONENT
   ========================================================================= */
export default function HomePage({
  onAddToCart,
  onNavigate,
  onToggleWishlist,
  wishlist,
  selectedAddress,
  activeOrder,
  ordersList
}) {
  const cityName = selectedAddress?.city || '';
  const [banners, setBanners] = useState(homeDataCache.banners || []);
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);
  const [recommended, setRecommended] = useState(homeDataCache.recommended || []);
  const [categories, setCategories] = useState(homeDataCache.categories || []);
  const [brands, setBrands] = useState(homeDataCache.brands || []);
  const [stores, setStores] = useState(homeDataCache.stores || []);
  const [coupons, setCoupons] = useState(homeDataCache.coupons || []);
  const [promotions, setPromotions] = useState(homeDataCache.promotions || []);
  const [latestOrder, setLatestOrder] = useState(homeDataCache.latestOrder || null);
  const [copiedCoupon, setCopiedCoupon] = useState(null);

  const [storesLoading, setStoresLoading] = useState(!homeDataCache.stores);
  const [storesLoaded, setStoresLoaded] = useState(Boolean(homeDataCache.stores));
  const [storesError, setStoresError] = useState(null);

  const [categoriesLoading, setCategoriesLoading] = useState(!homeDataCache.categories);
  const [categoriesError, setCategoriesError] = useState(null);

  const [brandsLoading, setBrandsLoading] = useState(!homeDataCache.brands);

  const [dealsLoading, setDealsLoading] = useState(!homeDataCache.promotions);
  const [dealsError, setDealsError] = useState(null);

  const [recommendedLoading, setRecommendedLoading] = useState(!homeDataCache.recommended);
  const [recommendedError, setRecommendedError] = useState(null);

  const [ordersLoaded, setOrdersLoaded] = useState(Boolean(homeDataCache.ordersChecked));

  const fetchedRefs = useRef({
    banners: Boolean(homeDataCache.banners),
    stores: Boolean(homeDataCache.stores),
    categories: Boolean(homeDataCache.categories),
    brands: Boolean(homeDataCache.brands),
    deals: Boolean(homeDataCache.promotions),
    recommended: Boolean(homeDataCache.recommended),
    orders: Boolean(homeDataCache.ordersChecked)
  });
  const inFlightRefs = useRef({
    banners: false,
    stores: false,
    categories: false,
    brands: false,
    deals: false,
    recommended: false,
    orders: false
  });
  const isMountedRef = useRef(true);
  const bannerTouchStartXRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadBanners = useCallback(async (force = false) => {
    if (inFlightRefs.current.banners) return;
    if (!force && fetchedRefs.current.banners) return;
    fetchedRefs.current.banners = true;
    inFlightRefs.current.banners = true;
    try {
      const res = await api.get('/catalog/banners');
      if (!isMountedRef.current) return;
      const list = res?.data?.data ?? res?.data;
      if (Array.isArray(list) && list.length > 0) {
        homeDataCache.banners = list;
        setBanners(list);
      }
    } catch {
      // Keep existing/default fallback banners safely
    } finally {
      inFlightRefs.current.banners = false;
    }
  }, []);

  useEffect(() => {
    if (!banners || banners.length <= 1) return;
    const timer = setInterval(() => {
      setActiveBannerIdx(prev => (prev + 1) % banners.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [banners]);

  const loadStores = useCallback(async (force = false) => {
    if (inFlightRefs.current.stores) return;
    if (!force && fetchedRefs.current.stores) return;
    fetchedRefs.current.stores = true;
    inFlightRefs.current.stores = true;
    if (force) {
      delete homeDataCache.stores;
      setStoresLoading(true);
      setStoresError(null);
    }
    try {
      const locationParams = {};
      if (selectedAddress?.latitude) locationParams.latitude = selectedAddress.latitude;
      if (selectedAddress?.longitude) locationParams.longitude = selectedAddress.longitude;
      if (selectedAddress?.pincode) locationParams.pincode = selectedAddress.pincode;
      if (selectedAddress?.city) locationParams.city = selectedAddress.city;

      const res = await api.get('/catalog/sellers', { params: locationParams });
      if (!isMountedRef.current) return;
      const list = res?.data?.data ?? res?.data;
      const sts = Array.isArray(list) ? list : [];
      homeDataCache.stores = sts;
      setStores(sts);
      setStoresLoaded(true);
      setStoresError(null);
    } catch (err) {
      fetchedRefs.current.stores = false;
      if (!isMountedRef.current) return;
      console.error('Error loading stores on Home:', err);
      setStoresError(err.response?.data?.message || 'Unable to load local stores.');
    } finally {
      inFlightRefs.current.stores = false;
      if (isMountedRef.current) setStoresLoading(false);
    }
  }, [selectedAddress]);

  const loadCategories = useCallback(async (force = false) => {
    if (inFlightRefs.current.categories) return;
    if (!force && fetchedRefs.current.categories) return;
    fetchedRefs.current.categories = true;
    inFlightRefs.current.categories = true;
    if (force) {
      delete homeDataCache.categories;
      setCategoriesLoading(true);
      setCategoriesError(null);
    }
    try {
      const res = await api.get('/catalog/categories');
      if (!isMountedRef.current) return;
      const list = res?.data?.data ?? res?.data;
      const cats = Array.isArray(list) ? list : [];
      homeDataCache.categories = cats;
      setCategories(cats);
      setCategoriesError(null);
    } catch (err) {
      fetchedRefs.current.categories = false;
      if (!isMountedRef.current) return;
      console.error('Error loading categories on Home:', err);
      setCategoriesError(err.response?.data?.message || 'Unable to load categories.');
    } finally {
      inFlightRefs.current.categories = false;
      if (isMountedRef.current) setCategoriesLoading(false);
    }
  }, []);

  const loadDeals = useCallback(async (force = false) => {
    if (inFlightRefs.current.deals) return;
    if (!force && fetchedRefs.current.deals) return;
    fetchedRefs.current.deals = true;
    inFlightRefs.current.deals = true;
    if (force) {
      delete homeDataCache.promotions;
      delete homeDataCache.coupons;
      setDealsLoading(true);
      setDealsError(null);
    }
    try {
      const [promoSettled, couponSettled] = await Promise.allSettled([
        api.get('/catalog/deals'),
        api.get('/cart/coupons')
      ]);
      if (promoSettled.status === 'rejected') {
        throw promoSettled.reason;
      }
      if (!isMountedRef.current) return;
      const pmsRaw = promoSettled.value?.data?.data ?? promoSettled.value?.data;
      const pms = Array.isArray(pmsRaw) ? pmsRaw : [];
      const cpsRaw =
        couponSettled.status === 'fulfilled'
          ? (couponSettled.value?.data?.data?.coupons ?? couponSettled.value?.data?.coupons)
          : [];
      const cps = Array.isArray(cpsRaw) ? cpsRaw : [];
      homeDataCache.promotions = pms;
      homeDataCache.coupons = cps;
      setPromotions(pms);
      setCoupons(cps);
      setDealsError(null);
    } catch (err) {
      fetchedRefs.current.deals = false;
      if (!isMountedRef.current) return;
      console.error('Error loading deals on Home:', err);
      setDealsError(err.response?.data?.message || 'Unable to load deals & offers.');
    } finally {
      inFlightRefs.current.deals = false;
      if (isMountedRef.current) setDealsLoading(false);
    }
  }, []);

  const loadRecommended = useCallback(async (force = false) => {
    if (inFlightRefs.current.recommended) return;
    if (!force && fetchedRefs.current.recommended) return;
    fetchedRefs.current.recommended = true;
    inFlightRefs.current.recommended = true;
    if (force) {
      delete homeDataCache.recommended;
      setRecommendedLoading(true);
      setRecommendedError(null);
    }
    try {
      const res = await api.get('/catalog/recommended');
      if (!isMountedRef.current) return;
      const list = res?.data?.data ?? res?.data;
      const rec = Array.isArray(list) ? list : [];
      homeDataCache.recommended = rec;
      setRecommended(rec);
      setRecommendedError(null);
    } catch (err) {
      fetchedRefs.current.recommended = false;
      if (!isMountedRef.current) return;
      console.error('Error loading recommended products on Home:', err);
      setRecommendedError(err.response?.data?.message || 'Unable to load trending products.');
    } finally {
      inFlightRefs.current.recommended = false;
      if (isMountedRef.current) setRecommendedLoading(false);
    }
  }, []);

  // Fetch Brands dynamically via GET /api/v1/catalog/brands (API-23)
  const loadBrands = useCallback(async (force = false) => {
    if (inFlightRefs.current.brands) return;
    if (!force && fetchedRefs.current.brands) return;
    fetchedRefs.current.brands = true;
    inFlightRefs.current.brands = true;
    if (force) {
      delete homeDataCache.brands;
      setBrandsLoading(true);
    }
    try {
      const res = await catalogAPI.getBrands();
      if (!isMountedRef.current) return;
      const list = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      homeDataCache.brands = list;
      setBrands(list);
    } catch (err) {
      // Fail silently without breaking the homepage experience
      fetchedRefs.current.brands = false;
      if (!isMountedRef.current) return;
      console.warn('Silent fallback for homepage brands:', err.message);
    } finally {
      inFlightRefs.current.brands = false;
      if (isMountedRef.current) setBrandsLoading(false);
    }
  }, []);

  const loadActiveOrder = useCallback(async () => {
    // If activeOrder prop or ordersList is provided from App.jsx, reuse directly without fetching
    if (activeOrder !== undefined) {
      homeDataCache.latestOrder = activeOrder;
      homeDataCache.ordersChecked = true;
      fetchedRefs.current.orders = true;
      setLatestOrder(activeOrder);
      setOrdersLoaded(true);
      return;
    }
    if (Array.isArray(ordersList)) {
      const active = ordersList.find(o =>
        ['PLACED', 'CONFIRMED', 'ACCEPTED', 'PREPARING', 'PACKED', 'DISPATCHED', 'OUT_FOR_DELIVERY', 'IN_TRANSIT'].includes(o.order_status?.toUpperCase())
      ) || null;
      homeDataCache.latestOrder = active;
      homeDataCache.ordersChecked = true;
      fetchedRefs.current.orders = true;
      setLatestOrder(active);
      setOrdersLoaded(true);
      return;
    }

    if (inFlightRefs.current.orders || fetchedRefs.current.orders) return;
    const isAuthenticated = Boolean(
      typeof localStorage !== 'undefined' &&
      (localStorage.getItem('adab_user') || localStorage.getItem('adab_auth_token'))
    );
    if (!isAuthenticated) {
      fetchedRefs.current.orders = true;
      homeDataCache.ordersChecked = true;
      setOrdersLoaded(true);
      return;
    }
    fetchedRefs.current.orders = true;
    inFlightRefs.current.orders = true;
    try {
      const res = await api.get('/customers/me/orders');
      if (!isMountedRef.current) return;
      const orders = res?.data?.data ?? res?.data ?? [];
      const active = Array.isArray(orders)
        ? (orders.find(o =>
            ['PLACED', 'CONFIRMED', 'ACCEPTED', 'PREPARING', 'PACKED', 'DISPATCHED', 'OUT_FOR_DELIVERY', 'IN_TRANSIT'].includes(o.order_status?.toUpperCase())
          ) || null)
        : null;
      homeDataCache.latestOrder = active;
      homeDataCache.ordersChecked = true;
      setLatestOrder(active);
      setOrdersLoaded(true);
    } catch {
      if (isMountedRef.current) {
        homeDataCache.ordersChecked = true;
        setOrdersLoaded(true);
      }
    } finally {
      inFlightRefs.current.orders = false;
    }
  }, [activeOrder, ordersList]);

  useEffect(() => {
    if (activeOrder !== undefined) {
      let active = true;
      Promise.resolve().then(() => {
        if (active) setLatestOrder(activeOrder);
      });
      return () => {
        active = false;
      };
    }
  }, [activeOrder]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadBanners(false);
    loadStores(false);
    loadCategories(false);
    loadBrands(false);
    loadDeals(false);
    loadRecommended(false);
    loadActiveOrder();
  }, [loadBanners, loadStores, loadCategories, loadBrands, loadDeals, loadRecommended, loadActiveOrder]);

  const lastAddressKeyRef = useRef(null);
  useEffect(() => {
    const addrKey = selectedAddress ? `${selectedAddress.id || ''}_${selectedAddress.latitude || ''}_${selectedAddress.longitude || ''}_${selectedAddress.pincode || ''}_${selectedAddress.city || ''}` : 'guest';
    if (lastAddressKeyRef.current !== null && lastAddressKeyRef.current !== addrKey) {
      loadStores(true);
    }
    lastAddressKeyRef.current = addrKey;
  }, [selectedAddress, loadStores]);

  const go = (path, extra) => {
    const cleanPath = String(path || '').replace(/^\/+/, '');
    if (onNavigate) {
      onNavigate(cleanPath, extra);
    } else if (extra?.storeId) {
      navigate(`/browse?store_id=${encodeURIComponent(extra.storeId)}${extra.storeName ? `&storeName=${encodeURIComponent(extra.storeName)}` : ''}`);
    } else {
      navigate('/' + cleanPath);
    }
  };

  const copyCouponCode = (code) => {
    if (!code) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(code).catch(() => {});
      }
      setCopiedCoupon(code);
      setTimeout(() => setCopiedCoupon(null), 2500);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const parentCategories = categories
    .filter((cat) => cat && (cat.parent_id === null || cat.parent_id === undefined))
    .slice(0, 12);

  const visibleCoupons = coupons.slice(0, 3);
  const topCoupon = visibleCoupons[0] || null;
  const remainingCoupons = visibleCoupons.slice(1);
  const visiblePromos = promotions.slice(0, 3);

  const discountedProducts = recommended.filter((p) => Number(p?.mrp) > Number(p?.price));
  const priceDropPicks = discountedProducts.slice(0, 4);

  const isActiveOrder =
    ordersLoaded &&
    latestOrder &&
    ['PLACED', 'CONFIRMED', 'ACCEPTED', 'PREPARING', 'PACKED', 'DISPATCHED', 'OUT_FOR_DELIVERY', 'IN_TRANSIT'].includes(
      latestOrder.order_status?.toUpperCase()
    );

  const pastOrderItems =
    ordersLoaded && Array.isArray(ordersList)
      ? ordersList
          .flatMap((o) => (Array.isArray(o.items) ? o.items : []))
          .filter((item) => item && (item.listing_id || item.product_id || item.id))
          .reduce((acc, item) => {
            const id = item.listing_id || item.product_id || item.id;
            if (!acc.seen.has(id) && acc.list.length < 5) {
              acc.seen.add(id);
              acc.list.push({
                id,
                name: item.product_name || item.name || 'Item',
                price: Number(item.unit_price ?? item.price ?? 0),
                mrp: Number(item.mrp ?? item.unit_price ?? item.price ?? 0),
                image: item.image_url || item.image || '',
                sellerName: item.store_name || item.sellerName || 'Verified Shop',
                store_id: item.store_id || null,
                reviews: 0,
              });
            }
            return acc;
          }, { seen: new Set(), list: [] }).list
      : [];

  const quickJumpCategories = parentCategories.slice(0, 3);
  const hasBentoSideCards = Boolean(topCoupon) || stores.length > 0 || quickJumpCategories.length > 0;
  const topCouponDiscount = topCoupon
    ? topCoupon.discount_type === 'PERCENTAGE'
      ? `${parseInt(topCoupon.discount_value)}% OFF`
      : `₹${parseInt(topCoupon.discount_value)} OFF`
    : '';

  return (
    <div className="pt-2 sm:pt-3 pb-6 space-y-8 sm:space-y-10">
      {/* ================================================================
          1. EDITORIAL BENTO HERO (Carousel + Live Coupon Ticket + Kirana Card)
      ================================================================ */}
      {banners && banners.length > 0 && (
        <section
          aria-label="Featured highlights"
          className={`grid grid-cols-1 gap-4 ${hasBentoSideCards ? 'lg:grid-cols-12' : ''}`}
        >
          {/* Main Cinematic Carousel */}
          <div
            className={`relative rounded-3xl overflow-hidden shadow-card-hover bg-slate-950 group ${
              hasBentoSideCards ? 'lg:col-span-8' : ''
            }`}
            onTouchStart={(e) => {
              bannerTouchStartXRef.current = e.touches?.[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (bannerTouchStartXRef.current === null || banners.length <= 1) return;
              const endX = e.changedTouches?.[0]?.clientX;
              if (typeof endX !== 'number') return;
              const deltaX = endX - bannerTouchStartXRef.current;
              bannerTouchStartXRef.current = null;
              if (Math.abs(deltaX) > 40) {
                setActiveBannerIdx((prev) =>
                  deltaX < 0 ? (prev + 1) % banners.length : prev === 0 ? banners.length - 1 : prev - 1
                );
              }
            }}
          >
            <div className="relative h-[220px] sm:h-[300px] lg:h-[350px] w-full overflow-hidden">
              {banners.map((banner, idx) => {
                const isActive = idx === activeBannerIdx;
                const hasImage = Boolean(banner.image_url);
                return (
                  <div
                    key={banner.id || idx}
                    className={`absolute inset-0 transition-opacity duration-500 ease-in-out cursor-pointer ${
                      isActive ? 'opacity-100 z-10 pointer-events-auto' : 'opacity-0 z-0 pointer-events-none'
                    }`}
                    onClick={() => {
                      if (banner.target_url) {
                        window.open(banner.target_url, '_blank', 'noopener,noreferrer');
                      } else if (banner.target_screen) {
                        if (/^https?:\/\//i.test(banner.target_screen)) {
                          window.open(banner.target_screen, '_blank', 'noopener,noreferrer');
                        } else {
                          go(banner.target_screen);
                        }
                      } else {
                        go('offers');
                      }
                    }}
                  >
                    {hasImage ? (
                      <img
                        src={banner.image_url}
                        alt={banner.title || 'Featured promotion'}
                        loading="eager"
                        className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-700"
                        onError={(e) => {
                          e.target.style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="w-full h-full hero-mesh-emerald" />
                    )}

                    {/* Layered Cinematic Scrim */}
                    <div className="absolute inset-0 bg-linear-to-t from-slate-950/90 via-slate-950/45 to-slate-950/15 md:bg-linear-to-r md:from-slate-950/90 md:via-slate-950/55 md:to-transparent flex items-end md:items-center">
                      <div className="p-5 sm:p-8 lg:p-10 max-w-lg text-white">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-extrabold tracking-wider uppercase bg-accent-500 text-white mb-3 shadow-sm">
                          <Sparkles className="w-3 h-3 text-amber-200" aria-hidden="true" />
                          {banner.badge || 'Featured'}
                        </span>
                        <h2 className="text-xl sm:text-3xl lg:text-[38px] font-extrabold tracking-[-0.03em] leading-[1.08] line-clamp-2">
                          {banner.title}
                        </h2>
                        {banner.subtitle && (
                          <p className="mt-2 text-xs sm:text-sm text-slate-200/95 font-medium line-clamp-2 max-w-md leading-relaxed">
                            {banner.subtitle}
                          </p>
                        )}
                        <span className="mt-4 sm:mt-5 inline-flex items-center gap-2 bg-white text-slate-950 font-bold text-xs sm:text-sm px-5 py-2.5 rounded-full shadow-lg hover:bg-brand-50 transition-all group/cta">
                          <span>Shop Now</span>
                          <Icon name="arrow-right" className="text-[11px] group-hover/cta:translate-x-0.5 transition-transform" />
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {banners.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveBannerIdx((prev) => (prev === 0 ? banners.length - 1 : prev - 1));
                  }}
                  className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 border border-white/25 text-white items-center justify-center backdrop-blur-md transition shadow-md opacity-0 group-hover:opacity-100 cursor-pointer"
                  aria-label="Previous Banner"
                >
                  <Icon name="chevron-left" className="text-xs" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveBannerIdx((prev) => (prev + 1) % banners.length);
                  }}
                  className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 border border-white/25 text-white items-center justify-center backdrop-blur-md transition shadow-md opacity-0 group-hover:opacity-100 cursor-pointer"
                  aria-label="Next Banner"
                >
                  <Icon name="chevron-right" className="text-xs" />
                </button>

                <div className="absolute bottom-4 right-5 z-20 flex items-center gap-1.5 bg-slate-950/40 px-2.5 py-1.5 rounded-full backdrop-blur-md border border-white/15">
                  {banners.map((_, dotIdx) => (
                    <button
                      key={dotIdx}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveBannerIdx(dotIdx);
                      }}
                      className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                        dotIdx === activeBannerIdx ? 'w-6 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/80'
                      }`}
                      aria-label={`Go to slide ${dotIdx + 1}`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Right Stacked Bento Editorial Cards */}
          {hasBentoSideCards && (
            <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 lg:grid-rows-2 gap-4">
              {/* Top Card: Perforated Live Coupon Ticket (or Offers Spotlight) */}
              {dealsLoading && !topCoupon ? (
                <div className="rounded-3xl bg-slate-200/80 animate-pulse min-h-[160px]" aria-hidden="true" />
              ) : dealsError && !topCoupon ? (
                <div className="rounded-3xl bg-red-50 border border-red-200 p-5 flex flex-col justify-between min-h-[160px] text-xs text-red-700">
                  <span className="flex items-center gap-2 font-medium">
                    <AlertCircle className="w-4 h-4 shrink-0" /> {dealsError}
                  </span>
                  <button
                    type="button"
                    onClick={() => loadDeals(true)}
                    className="self-start px-3 py-1.5 bg-white border border-red-200 rounded-xl font-bold text-red-800 hover:bg-red-100 transition inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" /> Retry
                  </button>
                </div>
              ) : topCoupon ? (
                <div className="ticket-card coupon-vibrant rounded-3xl p-5 text-white flex flex-col justify-between shadow-card-hover overflow-hidden">
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/20 border border-white/30 text-white backdrop-blur-xs">
                      <Tag className="w-3 h-3" aria-hidden="true" />
                      Live Coupon
                    </span>
                    <span className="text-[11px] font-bold text-orange-100">
                      {topCoupon.min_order_value > 0 ? `Min ₹${parseInt(topCoupon.min_order_value)}` : 'No minimum'}
                    </span>
                  </div>

                  <div className="my-2">
                    <div className="text-3xl lg:text-[34px] font-extrabold tracking-[-0.03em] text-white leading-none drop-shadow-xs">
                      {topCouponDiscount}
                    </div>
                    <p className="text-xs text-orange-50 mt-1 font-medium">
                      Instant saving on your local grocery order
                    </p>
                  </div>

                  <div className="pt-3 border-t border-dashed border-white/40 flex items-center justify-between gap-2">
                    <code className="px-2.5 py-1 rounded-lg bg-white/20 border border-white/35 text-xs font-extrabold tracking-wider text-white">
                      {topCoupon.code}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyCouponCode(topCoupon.code)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-orange-50 text-slate-950 text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                    >
                      {copiedCoupon === topCoupon.code ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-brand-700" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-accent-600" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => go('offers')}
                  className="hero-mesh-warm rounded-3xl border border-orange-200/80 p-5 flex flex-col justify-between text-left shadow-card hover:shadow-card-hover transition-all cursor-pointer group"
                >
                  <span className="inline-flex self-start items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-accent-500 text-white">
                    <Tag className="w-3 h-3" aria-hidden="true" />
                    Price Drops
                  </span>
                  <div>
                    <div className="text-2xl font-extrabold tracking-tight text-slate-950">
                      Daily Store Deals
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      Save directly on discounted kirana essentials
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-accent-600">
                    Explore deals
                    <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" aria-hidden="true" />
                  </span>
                </button>
              )}

              {/* Bottom Card: Neighbourhood Kiranas Quick-Jump */}
              <div className="hero-mesh-emerald rounded-3xl p-5 text-white flex flex-col justify-between shadow-card">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-brand-300">
                      {cityName ? `Shopping in ${cityName}` : 'Neighbourhood Market'}
                    </div>
                    <h3 className="text-lg font-extrabold tracking-tight leading-snug mt-0.5">
                      {stores.length > 0
                        ? `${stores.length} Verified Local ${stores.length === 1 ? 'Shop' : 'Shops'}`
                        : 'Verified Local Shops'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => go('stores')}
                    aria-label="Browse all stores"
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {quickJumpCategories.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {quickJumpCategories.map((cat) => (
                      <button
                        key={cat.id || cat.slug}
                        type="button"
                        onClick={() => go(`browse?category=${encodeURIComponent(cat.slug || cat.name)}`)}
                        className="px-2.5 py-1 rounded-full bg-white/12 hover:bg-white/25 border border-white/20 text-[11px] font-semibold text-white transition-colors cursor-pointer truncate max-w-full"
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-brand-100 mt-2">
                    Order fresh essentials direct from trusted stores near you.
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ACTIVE ORDER TRACKING BANNER (logged-in users with in-progress order only) */}
      {isActiveOrder && (
        <div
          onClick={() => go('track')}
          className="cursor-pointer hero-mesh-emerald text-white rounded-3xl p-4 sm:p-5 flex items-center gap-4 shadow-card hover:shadow-card-hover transition-all"
        >
          <div className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center text-lg shrink-0">
            <Icon name="motorcycle" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white/20 text-white uppercase tracking-wide">
                {latestOrder.order_status === 'PLACED' ? 'In Progress' : latestOrder.order_status}
              </span>
              <span className="text-xs text-brand-100 truncate">
                Order #{latestOrder.order_number || (latestOrder.id && latestOrder.id.slice(0, 8))}
              </span>
            </div>
            <div className="font-bold text-sm mt-0.5 truncate">
              {formatStoreName(latestOrder.seller_orders?.[0]?.store_name || stores[0]?.name || 'Local Store')}
            </div>
          </div>
          <span className="px-4 py-2 rounded-full bg-white text-brand-800 font-bold text-xs shrink-0 inline-flex items-center gap-1 whitespace-nowrap">
            Track <Icon name="arrow-right" className="text-[10px]" />
          </span>
        </div>
      )}

      {/* ================================================================
          2. STUDIO-GRADE CATEGORY TILES (borderless imagery, balanced 5x2)
      ================================================================ */}
      {categoriesLoading && categories.length === 0 ? (
        <section aria-label="Loading categories">
          <div className="flex overflow-x-auto hide-scroll gap-3 pb-1 md:grid md:grid-cols-5 md:overflow-visible">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="shrink-0 w-[104px] md:w-auto aspect-square bg-slate-200 rounded-2xl animate-pulse" />
            ))}
          </div>
        </section>
      ) : categoriesError && categories.length === 0 ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs text-red-700">
          <span className="flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" /> {categoriesError}
          </span>
          <button
            type="button"
            disabled={categoriesLoading}
            onClick={() => loadCategories(true)}
            className="px-3 py-1.5 bg-white border border-red-200 rounded-xl font-bold text-red-800 hover:bg-red-100 transition inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <RefreshCw className={`w-3 h-3 ${categoriesLoading ? 'animate-spin' : ''}`} /> Retry
          </button>
        </div>
      ) : parentCategories.length > 0 ? (
        <section aria-labelledby="home-categories-heading">
          <div className="flex items-end justify-between mb-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-brand-700">
                Daily Aisles
              </span>
              <h2 id="home-categories-heading" className="text-xl sm:text-2xl font-extrabold tracking-[-0.03em] text-slate-950 leading-tight">
                Shop by Category
              </h2>
            </div>
            <button
              type="button"
              onClick={() => go('categories')}
              className="inline-flex items-center gap-1 text-brand-700 text-xs sm:text-sm font-bold hover:underline cursor-pointer whitespace-nowrap"
            >
              See all →
            </button>
          </div>
          <div className="flex overflow-x-auto hide-scroll gap-3 sm:gap-4 pb-1 md:grid md:grid-cols-5 md:gap-5 lg:grid-cols-10 lg:gap-4 md:overflow-visible md:pb-0">
            {parentCategories.map((cat, i) => (
              <VisualCategoryCard
                key={cat.id || i}
                cat={cat}
                index={i}
                onClick={() => go(`browse?category=${encodeURIComponent(cat.slug || cat.name)}`)}
              />
            ))}
          </div>
        </section>
      ) : null}

      {/* ================================================================
          3. SUNLIT PRICE-DROPS SPOTLIGHT (editorial split — real discounted items only)
      ================================================================ */}
      {priceDropPicks.length > 0 && (
        <section
          aria-labelledby="home-pricedrops-heading"
          className="hero-mesh-warm rounded-3xl border border-orange-200/70 p-3.5 sm:p-6 lg:p-7 shadow-card"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-center">
            <div className="lg:col-span-3 flex flex-col items-start justify-center">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.08em] px-2.5 py-1 rounded-full bg-accent-500 text-white shadow-2xs">
                <Tag className="w-3 h-3" aria-hidden="true" />
                Verified Savings
              </span>
              <h2 id="home-pricedrops-heading" className="text-xl sm:text-2xl lg:text-[28px] font-extrabold tracking-[-0.03em] text-slate-950 leading-[1.12] mt-1">
                Today&apos;s Price Drops
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed max-w-xs">
                Real discounts below MRP from neighbourhood merchants.
              </p>
              <button
                type="button"
                onClick={() => go('offers')}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-950 hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-xs"
              >
                <span>All deals</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className={`lg:col-span-9 grid grid-cols-2 gap-2.5 sm:gap-4 ${priceDropPicks.length >= 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
              {priceDropPicks.map((product) => (
                <ProductCard
                  key={`drop-${product.id}`}
                  product={product}
                  onAddToCart={onAddToCart}
                  onToggleWishlist={onToggleWishlist}
                  wishlist={wishlist}
                  onNavigate={go}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Extra Coupon Tickets / Promotions (only if more than 1 coupon or promos exist) */}
      {(remainingCoupons.length > 0 || (coupons.length === 0 && visiblePromos.length > 0)) && (
        <section aria-label="More offers" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {remainingCoupons.map((cp, idx) => (
            <div
              key={cp.code || idx}
              className="ticket-card rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex items-center justify-between gap-4 shadow-card"
            >
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-accent-600">Coupon</span>
                <div className="text-xl font-extrabold text-slate-950">
                  {cp.discount_type === 'PERCENTAGE'
                    ? `${parseInt(cp.discount_value)}% OFF`
                    : `Flat ₹${parseInt(cp.discount_value)} OFF`}
                </div>
                <div className="text-xs text-slate-500">
                  {cp.min_order_value > 0 ? `Min order ₹${parseInt(cp.min_order_value)}` : 'No minimum order'}
                </div>
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                <code className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-extrabold tracking-wider text-slate-900">
                  {cp.code}
                </code>
                <button
                  type="button"
                  onClick={() => copyCouponCode(cp.code)}
                  className="text-xs font-bold text-brand-700 hover:underline cursor-pointer"
                >
                  {copiedCoupon === cp.code ? 'Copied!' : 'Copy code'}
                </button>
              </div>
            </div>
          ))}
          {coupons.length === 0 && visiblePromos.map((promo, idx) => (
            <div
              key={promo.id || idx}
              onClick={() => go('offers')}
              className="rounded-2xl hero-mesh-emerald p-5 text-white flex items-center justify-between gap-3 cursor-pointer shadow-card hover:shadow-card-hover transition"
            >
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-brand-300">
                  {promo.promo_type || 'Offer'}
                </span>
                <div className="font-extrabold text-lg leading-tight truncate mt-0.5">{promo.title}</div>
                {promo.store_name && (
                  <div className="text-xs text-brand-100 mt-0.5 truncate">{formatStoreName(promo.store_name)}</div>
                )}
              </div>
              <span className="px-4 py-2 rounded-full bg-white text-slate-950 font-bold text-xs shrink-0">
                View →
              </span>
            </div>
          ))}
        </section>
      )}

      {/* 4. ORDER AGAIN (logged-in users only, hidden when no past items exist) */}
      {pastOrderItems.length > 0 && (
        <section aria-labelledby="home-reorder-heading">
          <div className="flex items-end justify-between mb-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-brand-700">
                Quick Restock
              </span>
              <h2 id="home-reorder-heading" className="text-xl sm:text-2xl font-extrabold tracking-[-0.03em] text-slate-950 leading-tight">
                Order Again
              </h2>
            </div>
            <button
              type="button"
              onClick={() => go('orders')}
              className="text-brand-700 text-xs sm:text-sm font-bold hover:underline cursor-pointer whitespace-nowrap"
            >
              Past orders →
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
            {pastOrderItems.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
                wishlist={wishlist}
                onNavigate={go}
              />
            ))}
          </div>
        </section>
      )}

      {/* 5. TRENDING PRODUCTS (shared ProductCard, balanced shelf) */}
      {recommendedLoading && recommended.length === 0 ? (
        <section aria-label="Loading products">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="animate-pulse bg-slate-200 rounded-2xl aspect-[3/4]" />
            ))}
          </div>
        </section>
      ) : recommendedError && recommended.length === 0 ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs text-red-700">
          <span className="flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" /> {recommendedError}
          </span>
          <button
            type="button"
            disabled={recommendedLoading}
            onClick={() => loadRecommended(true)}
            className="px-3 py-1.5 bg-white border border-red-200 rounded-xl font-bold text-red-800 hover:bg-red-100 transition inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <RefreshCw className={`w-3 h-3 ${recommendedLoading ? 'animate-spin' : ''}`} /> Retry
          </button>
        </div>
      ) : recommended.length > 0 ? (
        <section aria-labelledby="home-trending-heading">
          <div className="flex items-end justify-between mb-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-brand-700">
                Customer Picks
              </span>
              <h2 id="home-trending-heading" className="text-xl sm:text-2xl font-extrabold tracking-[-0.03em] text-slate-950 leading-tight">
                Trending Near You
              </h2>
            </div>
            <button
              type="button"
              onClick={() => go('browse')}
              className="text-brand-700 text-xs sm:text-sm font-bold hover:underline cursor-pointer whitespace-nowrap"
            >
              Browse all →
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
            {recommended.slice(0, 10).map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
                wishlist={wishlist}
                onNavigate={go}
              />
            ))}
          </div>
        </section>
      ) : null}

      {/* 6. NEARBY VERIFIED STORES (hides itself when loaded with 0 stores) */}
      {(storesLoading || storesError || !storesLoaded || stores.length > 0) && (
        <section aria-labelledby="home-stores-heading">
          <div className="flex items-end justify-between mb-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-brand-700">
                Live in your zone
              </span>
              <h2 id="home-stores-heading" className="text-xl sm:text-2xl font-extrabold tracking-[-0.03em] text-slate-950 leading-tight">
                Nearby Verified Stores
              </h2>
            </div>
            <button
              type="button"
              onClick={() => go('stores', { storeId: null, store: null })}
              className="text-brand-700 text-xs sm:text-sm font-bold hover:underline cursor-pointer whitespace-nowrap"
            >
              View all →
            </button>
          </div>

          {storesLoading && stores.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-32 bg-slate-200 rounded-2xl animate-pulse" />
              ))}
            </div>
          ) : storesError && stores.length === 0 ? (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs text-red-700">
              <span className="flex items-center gap-2 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" /> {storesError}
              </span>
              <button
                type="button"
                disabled={storesLoading}
                onClick={() => loadStores(true)}
                className="px-3 py-1.5 bg-white border border-red-200 rounded-xl font-bold text-red-800 hover:bg-red-100 transition inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
              >
                <RefreshCw className={`w-3 h-3 ${storesLoading ? 'animate-spin' : ''}`} /> Retry
              </button>
            </div>
          ) : stores.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {stores.slice(0, 6).map((shop) => (
                <StoreCard key={shop.id} shop={shop} onNavigate={go} />
              ))}
            </div>
          ) : null}
        </section>
      )}

      {/* 7. BRANDS (ONLY shown when >= 4 real brands exist) */}
      {!brandsLoading && brands.length >= 4 && (
        <section aria-labelledby="home-brands-heading">
          <div className="flex items-end justify-between mb-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-brand-700">
                Top Makers
              </span>
              <h2 id="home-brands-heading" className="text-xl sm:text-2xl font-extrabold tracking-[-0.03em] text-slate-950 leading-tight">
                Shop by Brand
              </h2>
            </div>
            <button
              type="button"
              onClick={() => go('brands')}
              className="text-brand-700 text-xs sm:text-sm font-bold hover:underline cursor-pointer whitespace-nowrap"
            >
              View all →
            </button>
          </div>
          <div className="flex items-center gap-3.5 sm:gap-4 overflow-x-auto pb-2 hide-scroll">
            {brands.slice(0, 20).map((b, idx) => (
              <BrandHomeChip
                key={b.id || idx}
                brand={b}
                onClick={() => go(`brands/${encodeURIComponent(b.slug || b.name)}`)}
              />
            ))}
          </div>
        </section>
      )}

      {/* 8. COHESIVE EDITORIAL TRUST STRIP (placed ONCE near the bottom) */}
      <section
        aria-label="Why shop with ADAB"
        className="bg-white rounded-3xl border border-slate-200/80 shadow-card grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 overflow-hidden"
      >
        <div className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900">Secure Payments</div>
            <div className="text-xs text-slate-500 mt-0.5">UPI, cards &amp; cash on delivery</div>
          </div>
        </div>

        <div className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-accent-50 text-accent-600 flex items-center justify-center shrink-0">
            <RotateCcw className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900">Easy Returns</div>
            <div className="text-xs text-slate-500 mt-0.5">
              {RETURN_WINDOW_FRESH} fresh · {RETURN_WINDOW_STANDARD} other items
            </div>
          </div>
        </div>

        <div className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900">Reward Points</div>
            <div className="text-xs text-slate-500 mt-0.5">Earn points on every order</div>
          </div>
        </div>
      </section>
    </div>
  );
}

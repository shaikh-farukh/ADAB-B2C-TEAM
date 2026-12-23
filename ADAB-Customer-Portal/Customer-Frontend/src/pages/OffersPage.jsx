import { useCallback, useEffect, useState, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import PaginationBar from '../components/PaginationBar';
import { DELIVERY_ETA, formatStoreName, getReturnWindow, isFutureDate } from '../constants/branding';

function sanitizePromoCode(raw) {
  const code = String(raw || '').trim();
  if (!code) return '';
  if (/^(SAVE\d+|SPECIALDEAL|ADABDEAL)$/i.test(code)) return '';
  return code;
}
import {
  Tag,
  Clock,
  Copy,
  Check,
  ShoppingBag,
  ArrowRight,
  Flame,
  RefreshCw,
  X,
  Search,
  AlertCircle,
  Info,
  Heart,
  Store,
  Truck,
  RotateCcw,
  CheckCircle2,
  SlidersHorizontal
} from 'lucide-react';

/**
 * Clean Decoupled API Response Mapper
 * Keeps backend response schema separate from UI state.
 */
function mapDealFromApi(deal) {
  if (!deal) return null;
  const price = Number(deal.price ?? deal.sell_price ?? 0);
  const mrp = Number(deal.mrp ?? price);
  const discountPercent = Number(
    deal.discountPercent ??
    (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0)
  );
  const discountAmount = Number(
    deal.discountAmount ??
    (mrp > price ? parseFloat((mrp - price).toFixed(2)) : 0)
  );
  const stockQty = Number(deal.stock_qty ?? 0);

  return {
    id: deal.id || deal.listing_id,
    listing_id: deal.listing_id || deal.id,
    productId: deal.productId || deal.product_id || deal.id,
    title: deal.title || deal.name || 'Marketplace Deal',
    description: deal.description || 'Special discounted offer verified on ADAB B2C Marketplace.',
    price,
    mrp,
    discount: deal.discount || (discountPercent > 0 ? `${discountPercent}% OFF` : 'Special Value'),
    discountPercent,
    discountAmount,
    code: sanitizePromoCode(deal.code),
    featured: Boolean(deal.featured ?? (discountPercent >= 10)),
    categorySlug: deal.categorySlug || 'all-deals',
    categoryName: deal.categoryName || 'General Deals',
    brandName: deal.brandName || deal.brand_tag || '',
    sellerName: formatStoreName(deal.sellerName || deal.storeName || 'Verified Merchant'),
    sellerRating: Number(deal.sellerRating || 0),
    storeId: deal.storeId || deal.store_id || null,
    unit: deal.unit || 'Pack',
    sku: deal.sku || deal.id || '',
    minOrder: Number(deal.minOrder ?? price),
    minOrderQty: Number(deal.minOrderQty ?? 1),
    stock_qty: stockQty,
    in_stock: Boolean(deal.in_stock ?? (stockQty > 0)),
    validTill: isFutureDate(deal.validTill) ? deal.validTill : '',
    deliveryEstimate: deal.deliveryEstimate || `${DELIVERY_ETA} Express Delivery`,
    returnPolicy: deal.returnPolicy || `${getReturnWindow(deal.categoryName || deal.categorySlug)} Returnable`,
    image: deal.image || '',
    images: Array.isArray(deal.images) && deal.images.length > 0
      ? deal.images
      : (deal.image ? [deal.image] : []),
    rating: Number(deal.rating || 0),
    reviews: Number(deal.reviews || deal.review_count || 0),
    specs: deal.specs || {
      brand: deal.brandName || deal.brand_tag || 'Marketplace Item',
      unit: deal.unit || 'Pack',
      seller: deal.sellerName || deal.storeName || 'Verified Merchant',
      stock: stockQty > 0 ? `${stockQty} units available` : 'Out of stock'
    }
  };
}

export default function OffersPage({ onAddToCart, onToggleWishlist, wishlist = [], onNavigate }) {
  const navigate = useNavigate();

  // State Management
  const [deals, setDeals] = useState([]);
  const [dealCategories, setDealCategories] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [minDiscountFilter, setMinDiscountFilter] = useState(0);
  const [sortBy, setSortBy] = useState('discount_desc'); // discount_desc | price_asc | price_desc | rating_desc
  const [dealsPage, setDealsPage] = useState(1);
  const DEALS_PAGE_SIZE = 12;

  // Deal Details Modal State (API #2: GET /api/v1/catalog/deals/:id)
  const [activeDealId, setActiveDealId] = useState(null);
  const [selectedDealDetail, setSelectedDealDetail] = useState(null);
  const [loadingDealDetail, setLoadingDealDetail] = useState(false);
  const [dealDetailError, setDealDetailError] = useState(null);

  // Copy Code Feedback & Pending Action Guards
  const [copiedCode, setCopiedCode] = useState(null);
  const [pendingCartIds, setPendingCartIds] = useState({});
  const [pendingWishlistIds, setPendingWishlistIds] = useState({});

  const hasFetchedRef = useRef(false);
  const inFlightRef = useRef(false);
  const isMountedRef = useRef(true);
  const dealDetailInFlightRef = useRef(null);
  const lastDealDetailIdRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Toast Feedback State
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => prev === msg ? null : prev);
    }, 2800);
  };

  // 1. Fetch Deals, Deal Categories, and Live Coupons from API Contract (once on mount, Retry on failure)
  const fetchOffersData = useCallback(async (force = false) => {
    if (inFlightRef.current) return;
    if (!force && hasFetchedRef.current) return;

    hasFetchedRef.current = true;
    inFlightRef.current = true;
    if (force) {
      setLoading(true);
      setError(null);
    }

    try {
      const [dealsSettled, categoriesSettled, couponsSettled] = await Promise.allSettled([
        api.get('/catalog/deals'),
        api.get('/catalog/deals/categories'),
        api.get('/cart/coupons')
      ]);

      if (dealsSettled.status === 'rejected') {
        throw dealsSettled.reason;
      }

      if (!isMountedRef.current) return;

      const dealsRes = dealsSettled.value;
      const rawDeals = dealsRes.data?.data ?? dealsRes.data ?? [];
      const mappedDeals = Array.isArray(rawDeals) ? rawDeals.map(mapDealFromApi) : [];

      const rawCategories =
        categoriesSettled.status === 'fulfilled'
          ? (categoriesSettled.value.data?.data ?? categoriesSettled.value.data ?? [])
          : [];
      const rawCoupons =
        couponsSettled.status === 'fulfilled'
          ? (couponsSettled.value.data?.data?.coupons ?? couponsSettled.value.data?.coupons ?? [])
          : [];

      setDeals(mappedDeals.filter((d) => d.mrp > d.price));
      setDealCategories(Array.isArray(rawCategories) ? rawCategories : []);
      setCoupons(Array.isArray(rawCoupons) ? rawCoupons : []);
      setHasLoaded(true);
      setError(null);
    } catch (err) {
      hasFetchedRef.current = false;
      if (!isMountedRef.current) return;
      console.error('Failed to load deals & offers:', err);
      setError('Unable to load current offers. Please verify your connection and try again.');
    } finally {
      inFlightRef.current = false;
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchOffersData(false);
  }, [fetchOffersData]);

  // 2. Fetch Single Deal Details (API #2: GET /api/v1/catalog/deals/:id)
  const handleOpenDealDetails = async (dealId, force = false) => {
    if (!dealId) return;
    if (dealDetailInFlightRef.current === dealId) return;
    if (!force && lastDealDetailIdRef.current === dealId && selectedDealDetail && !dealDetailError) {
      setActiveDealId(dealId);
      return;
    }

    lastDealDetailIdRef.current = dealId;
    dealDetailInFlightRef.current = dealId;
    setActiveDealId(dealId);
    setLoadingDealDetail(true);
    setDealDetailError(null);

    try {
      const res = await api.get(`/catalog/deals/${dealId}`);
      if (!isMountedRef.current) return;
      if (res.data?.success && res.data?.data) {
        setSelectedDealDetail(mapDealFromApi(res.data.data));
      } else {
        throw new Error(res.data?.message || 'Deal details unavailable');
      }
    } catch (err) {
      lastDealDetailIdRef.current = null;
      if (!isMountedRef.current) return;
      console.error('Error fetching deal details:', err);
      setSelectedDealDetail(null);
      setDealDetailError(err.response?.data?.message || 'Failed to load details for this deal.');
    } finally {
      if (dealDetailInFlightRef.current === dealId) {
        dealDetailInFlightRef.current = null;
      }
      if (isMountedRef.current) {
        setLoadingDealDetail(false);
      }
    }
  };

  const handleCloseDealDetails = () => {
    setActiveDealId(null);
    setSelectedDealDetail(null);
    setDealDetailError(null);
  };

  // 3. Copy Code Handler
  const handleCopyCode = (code, e) => {
    if (e) e.stopPropagation();
    if (!code) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(code).catch(() => {});
      }
      setCopiedCode(code);
      showToast(`Promo code "${code}" copied to clipboard!`);
      setTimeout(() => {
        setCopiedCode(prev => prev === code ? null : prev);
      }, 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  // 4. Add to Cart Handler (guarded against double click while in flight)
  const handleAddToCartClick = async (deal, e) => {
    if (e) e.stopPropagation();
    const targetId = deal.listing_id || deal.id;
    if (!onAddToCart || !targetId || pendingCartIds[targetId]) return;
    setPendingCartIds(prev => ({ ...prev, [targetId]: true }));
    try {
      await onAddToCart(targetId, deal.title);
      showToast(`Added "${deal.title}" to cart at ₹${deal.price}!`);
    } finally {
      if (isMountedRef.current) {
        setPendingCartIds(prev => ({ ...prev, [targetId]: false }));
      }
    }
  };

  // 5. Wishlist Toggle Handler (guarded against double click while in flight; App handles toast feedback)
  const handleWishlistClick = async (deal, e) => {
    if (e) e.stopPropagation();
    const targetId = deal.listing_id || deal.id;
    if (!onToggleWishlist || !targetId || pendingWishlistIds[targetId]) return;
    setPendingWishlistIds(prev => ({ ...prev, [targetId]: true }));
    try {
      await onToggleWishlist(targetId);
    } finally {
      if (isMountedRef.current) {
        setPendingWishlistIds(prev => ({ ...prev, [targetId]: false }));
      }
    }
  };

  // 6. Navigation Helper
  const navigateTo = (path) => {
    if (onNavigate) {
      onNavigate(path);
    } else {
      navigate('/' + path);
    }
  };

  // 7. Filtered & Sorted Deals
  const filteredDeals = useMemo(() => {
    let result = deals.filter(deal => {
      // Search matching title, code, category, brand, store
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q ||
        (deal.title || '').toLowerCase().includes(q) ||
        (deal.code || '').toLowerCase().includes(q) ||
        (deal.categoryName || '').toLowerCase().includes(q) ||
        (deal.brandName || '').toLowerCase().includes(q) ||
        (deal.sellerName || '').toLowerCase().includes(q);

      // Category matching
      const matchesCategory = selectedCategory === 'ALL' ||
        deal.categorySlug === selectedCategory ||
        deal.categoryName?.toLowerCase() === selectedCategory.toLowerCase();

      // Minimum Discount matching
      const matchesDiscount = minDiscountFilter === 0 || deal.discountPercent >= minDiscountFilter;

      return matchesSearch && matchesCategory && matchesDiscount;
    });

    // Sorting
    result.sort((a, b) => {
      if (sortBy === 'discount_desc') {
        return b.discountPercent - a.discountPercent;
      } else if (sortBy === 'price_asc') {
        return a.price - b.price;
      } else if (sortBy === 'price_desc') {
        return b.price - a.price;
      } else if (sortBy === 'rating_desc') {
        return b.rating - a.rating;
      }
      return 0;
    });

    return result;
  }, [deals, searchQuery, selectedCategory, minDiscountFilter, sortBy]);

  const totalDealPages = Math.max(1, Math.ceil(filteredDeals.length / DEALS_PAGE_SIZE));
  const safeDealsPage = Math.min(dealsPage, totalDealPages);
  const paginatedDeals = useMemo(
    () => filteredDeals.slice((safeDealsPage - 1) * DEALS_PAGE_SIZE, safeDealsPage * DEALS_PAGE_SIZE),
    [filteredDeals, safeDealsPage]
  );

  // Featured Flash Deals (Deals marked featured or >= 10% discount)
  const featuredDeals = useMemo(() => {
    return deals.filter(d => d.featured).slice(0, 4);
  }, [deals]);

  const isItemWishlisted = (id) => {
    return wishlist.some(w => (w.listing_id || w.id || w) === id);
  };

  return (
    <div className="animate-fade-in pb-4 md:pb-2 w-full">
      {/* Toast Notification Popup */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-gray-900/95 text-white backdrop-blur-md px-4 py-3 rounded-2xl shadow-xl border border-gray-700/50 flex items-center gap-2.5 animate-bounce-short">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-xs font-bold">{toastMessage}</span>
        </div>
      )}

      {/* Compact Deals Header Strip (no duplicate H1 or US spelling) */}
      <div className="mb-5 coupon-vibrant rounded-2xl p-4 sm:p-6 relative overflow-hidden shadow-card text-white">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 bg-white/20 border border-white/30 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider mb-2">
              <Flame className="w-3 h-3" /> Verified Price Drops
            </span>
            <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white leading-tight">
              Deals &amp; Offers
            </h2>
            <p className="text-xs sm:text-sm text-orange-50 mt-1 leading-relaxed">
              Real discounts below MRP and live coupons from your neighbourhood stores.
            </p>
          </div>

          <div className="relative w-full md:max-w-sm shrink-0">
            <label htmlFor="offers-search-input" className="sr-only">
              Search deals by product, brand, or store
            </label>
            <Search className="w-4 h-4 text-accent-600 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              id="offers-search-input"
              name="offers_search"
              type="search"
              placeholder="Search deals or stores..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setDealsPage(1);
              }}
              className="w-full h-11 bg-white text-slate-900 border-0 rounded-xl pl-10 pr-9 text-sm font-medium placeholder:text-slate-400 shadow-sm outline-none focus:ring-2 focus:ring-white/60 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear deals search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Loading Skeleton State */}
      {loading ? (
        <div className="space-y-6">
          <div className="flex gap-2 pb-2 overflow-x-auto hide-scroll">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-9 w-28 bg-gray-200 rounded-xl animate-pulse shrink-0"></div>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm h-72 animate-pulse flex flex-col justify-between">
                <div className="bg-gray-200 rounded-xl h-36 mb-3"></div>
                <div className="h-5 bg-gray-200 rounded w-3/4 mb-2"></div>
                <div className="h-4 bg-gray-200 rounded w-1/2 mb-3"></div>
                <div className="h-9 bg-gray-200 rounded-xl w-full"></div>
              </div>
            ))}
          </div>
        </div>
      ) : error ? (
        /* Error State */
        <div className="bg-white rounded-3xl border border-red-100 p-8 text-center max-w-md mx-auto shadow-sm my-8">
          <div className="w-14 h-14 bg-red-50 text-red-500 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-inner">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h3 className="font-extrabold text-gray-900 text-base mb-1">Failed to Load Deals</h3>
          <p className="text-xs text-gray-500 mb-4">{error}</p>
          <button
            type="button"
            disabled={loading}
            onClick={() => fetchOffersData(true)}
            className="px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition flex items-center gap-1.5 mx-auto shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Retry
          </button>
        </div>
      ) : hasLoaded ? (
        <div className="space-y-8">
          {/* Filters & Sorting Toolbar (non-colliding stacked rows) */}
          <div className="space-y-3">
            {/* Category Filter Pills — derived strictly from actual discounted deals */}
            {(() => {
              const catCounts = new Map();
              deals.forEach((d) => {
                const slug = d.categorySlug;
                if (!slug || slug === 'all-deals') return;
                const prev = catCounts.get(slug) || { slug, name: d.categoryName || slug, count: 0 };
                prev.count += 1;
                catCounts.set(slug, prev);
              });
              const activeCats = Array.from(catCounts.values());
              return (
                <div className="flex items-center gap-2 overflow-x-auto hide-scroll pb-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('ALL');
                      setDealsPage(1);
                    }}
                    className={`px-3.5 py-2 min-h-[36px] rounded-full text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                      selectedCategory === 'ALL'
                        ? 'bg-brand-700 text-white shadow-xs'
                        : 'bg-white text-slate-700 border border-slate-200 hover:border-brand-300 hover:text-brand-700'
                    }`}
                  >
                    <Tag className="w-3.5 h-3.5" /> All Deals ({deals.length})
                  </button>
                  {activeCats.map((cat) => (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat.slug);
                        setDealsPage(1);
                      }}
                      className={`px-3.5 py-2 min-h-[36px] rounded-full text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                        selectedCategory === cat.slug
                          ? 'bg-brand-700 text-white shadow-xs'
                          : 'bg-white text-slate-700 border border-slate-200 hover:border-brand-300 hover:text-brand-700'
                      }`}
                    >
                      <span>{cat.name}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${selectedCategory === cat.slug ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                        {cat.count}
                      </span>
                    </button>
                  ))}
                  {dealCategories.length < 0 && null}
                </div>
              );
            })()}

            {/* Discount Threshold & Sort Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center bg-white border border-slate-200 rounded-xl p-1 shadow-2xs text-xs font-bold text-slate-600">
                <button
                  type="button"
                  onClick={() => {
                    setMinDiscountFilter(0);
                    setDealsPage(1);
                  }}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${minDiscountFilter === 0 ? 'bg-brand-700 text-white' : 'hover:text-brand-700'}`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMinDiscountFilter(10);
                    setDealsPage(1);
                  }}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${minDiscountFilter === 10 ? 'bg-brand-700 text-white' : 'hover:text-brand-700'}`}
                >
                  10%+
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMinDiscountFilter(15);
                    setDealsPage(1);
                  }}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${minDiscountFilter === 15 ? 'bg-brand-700 text-white' : 'hover:text-brand-700'}`}
                >
                  15%+
                </button>
              </div>

              <div className="relative">
                <label htmlFor="offers-sort-select" className="sr-only">Sort deals</label>
                <select
                  id="offers-sort-select"
                  name="offers_sort"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setDealsPage(1);
                  }}
                  className="bg-white border border-slate-200 text-slate-800 text-xs font-bold rounded-xl px-3 py-2 pr-8 shadow-2xs outline-none focus:border-brand-700 cursor-pointer appearance-none"
                >
                  <option value="discount_desc">Highest Discount</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="rating_desc">Highest Rated</option>
                </select>
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Featured Flash Deals Carousel / Hero Banners */}
          {selectedCategory === 'ALL' && !searchQuery && minDiscountFilter === 0 && featuredDeals.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-black text-gray-900 tracking-tight flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-accent-500" /> Featured Flash Deals
                </h2>
                <span className="text-xs font-bold text-gray-500">Highest Verified Savings</span>
              </div>

              <div className={`grid grid-cols-1 gap-4 ${featuredDeals.length === 1 ? 'max-w-xl' : featuredDeals.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-2 xl:grid-cols-3'}`}>
                {featuredDeals.map((deal) => (
                  <div
                    key={deal.id}
                    onClick={() => handleOpenDealDetails(deal.id)}
                    className="group relative bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800 text-white rounded-3xl p-5 overflow-hidden shadow-md cursor-pointer hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between"
                  >
                    <div className="absolute -right-6 -bottom-6 w-36 h-36 bg-white/10 rounded-full blur-xl pointer-events-none"></div>

                    <div className="relative z-10 flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="bg-accent-500 text-white text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md shadow-2xs whitespace-nowrap">
                            FEATURED
                          </span>
                          <span className="text-xs font-bold text-emerald-100 flex items-center gap-1">
                            <Store className="w-3 h-3 text-emerald-300" /> {deal.sellerName}
                          </span>
                        </div>
                        <h3 className="text-lg font-black text-white leading-snug group-hover:text-emerald-200 transition">
                          {deal.title}
                        </h3>
                        <div className="mt-2 flex items-baseline gap-2">
                          <span className="text-2xl font-black text-amber-300">
                            {deal.discount}
                          </span>
                          <span className="text-xs text-emerald-100 font-semibold">
                            Now ₹{deal.price} <span className="line-through text-white/50">₹{deal.mrp}</span>
                          </span>
                        </div>
                      </div>

                      {deal.image && (
                        <div className="w-20 h-20 rounded-2xl overflow-hidden bg-white/10 shrink-0 shadow-inner p-1">
                          <img
                            src={deal.image}
                            alt={deal.title}
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className="w-full h-full object-cover rounded-xl group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                      )}
                    </div>

                    <div className="relative z-10 mt-4 pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs">
                      {deal.code ? (
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-emerald-100">Code:</span>
                          <span className="bg-white/20 backdrop-blur font-mono font-black px-2 py-0.5 rounded text-white tracking-wider">
                            {deal.code}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => handleCopyCode(deal.code, e)}
                            className="hover:text-amber-300 transition text-emerald-100 p-1 cursor-pointer"
                            title="Copy Promo Code"
                          >
                            {copiedCode === deal.code ? (
                              <Check className="w-3.5 h-3.5 text-amber-300" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      ) : <span />}

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={Boolean(pendingCartIds[deal.listing_id || deal.id])}
                          onClick={(e) => handleAddToCartClick(deal, e)}
                          className="bg-white hover:bg-brand-50 text-slate-950 px-3.5 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1 shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                        >
                          <ShoppingBag className="w-3 h-3 text-brand-700" /> Quick Add
                        </button>
                        <div className="flex items-center gap-1 font-bold text-white group-hover:translate-x-1 transition-transform whitespace-nowrap">
                          <span>Details</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* All Filtered Deals Grid */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-base font-black text-gray-900 tracking-tight">
                  {selectedCategory === 'ALL' ? 'Active Store & Category Deals' : 'Deals in this Category'}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Showing {filteredDeals.length} active promotions verified from local merchant catalog
                </p>
              </div>
            </div>

            {filteredDeals.length === 0 ? (
              /* Empty / Validation State */
              <div className="bg-white rounded-3xl border border-gray-200/80 p-12 text-center shadow-xs">
                <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-3xl flex items-center justify-center mx-auto mb-3 shadow-inner">
                  <Tag className="w-8 h-8" />
                </div>
                <h3 className="font-extrabold text-gray-900 text-base mb-1">No Matching Deals Found</h3>
                <p className="text-xs text-gray-500 max-w-sm mx-auto mb-5 leading-relaxed">
                  {searchQuery
                    ? `No active promotions match "${searchQuery}". Check your spelling or try searching for another product.`
                    : minDiscountFilter > 0
                    ? `No deals currently meet the ${minDiscountFilter}% minimum discount filter.`
                    : 'There are no active deals matching the selected criteria.'}
                </p>
                <button
                  onClick={() => {
                    setSelectedCategory('ALL');
                    setSearchQuery('');
                    setMinDiscountFilter(0);
                    setSortBy('discount_desc');
                  }}
                  className="px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition shadow-sm cursor-pointer"
                >
                  Clear All Filters & Reset
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4 sm:gap-5">
                {paginatedDeals.map((deal) => {
                  const wishlisted = isItemWishlisted(deal.listing_id || deal.id);

                  return (
                    <div
                      key={deal.id}
                      className="group bg-white rounded-2xl border border-gray-200/80 hover:border-emerald-500/50 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 overflow-hidden cursor-pointer flex flex-col justify-between shadow-2xs"
                      onClick={() => handleOpenDealDetails(deal.id)}
                    >
                      <div>
                        {/* Image & Discount Badge */}
                        <div className="relative aspect-[4/3] bg-gray-50 overflow-hidden flex items-center justify-center">
                          <img
                            src={deal.image}
                            alt={deal.title}
                            loading="lazy"
                            decoding="async"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent"></div>

                          {/* Discount Badge */}
                          <div className="absolute top-3 left-3 bg-accent-500 text-white text-[11px] font-black px-2.5 py-1 rounded-xl shadow-sm tracking-wide">
                            {deal.discount}
                          </div>

                          {/* Wishlist Heart Toggle */}
                          <button
                            type="button"
                            disabled={Boolean(pendingWishlistIds[deal.listing_id || deal.id])}
                            onClick={(e) => handleWishlistClick(deal, e)}
                            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 backdrop-blur text-gray-500 hover:text-red-500 hover:bg-white flex items-center justify-center transition shadow-sm cursor-pointer z-10 disabled:opacity-50 disabled:cursor-not-allowed"
                            title={wishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}
                          >
                            <Heart className={`w-4 h-4 ${wishlisted ? 'text-red-500 fill-red-500' : ''}`} />
                          </button>

                          {/* Category Tag */}
                          <div className="absolute bottom-3 left-3 right-3 text-white text-[11px] font-bold flex flex-wrap items-center gap-1.5">
                            <span className="bg-black/55 backdrop-blur-xs px-2 py-0.5 rounded-lg text-white">
                              {deal.categoryName}
                            </span>
                            {deal.validTill && (
                              <span className="bg-black/55 backdrop-blur-xs px-2 py-0.5 rounded-lg text-[10px] text-amber-300 font-semibold flex items-center gap-1">
                                <Clock className="w-3 h-3" /> Valid till {deal.validTill}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Content Body */}
                        <div className="p-4">
                          <div className="flex items-center justify-between text-[11px] text-gray-500 mb-1.5">
                            <span className="font-extrabold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md flex items-center gap-1">
                              <Store className="w-3 h-3" /> {deal.sellerName}
                            </span>
                            <span className="font-semibold text-gray-400">
                              {deal.unit}
                            </span>
                          </div>

                          <h3 className="font-black text-sm text-gray-900 group-hover:text-emerald-700 transition line-clamp-1 leading-snug">
                            {deal.title}
                          </h3>

                          {/* Price & Savings Row */}
                          <div className="flex items-baseline justify-between mt-2.5">
                            <div className="flex items-baseline gap-2">
                              <span className="text-xl font-black text-gray-900">
                                ₹{deal.price}
                              </span>
                              {deal.mrp > deal.price && (
                                <span className="text-xs text-gray-400 line-through">
                                  ₹{deal.mrp}
                                </span>
                              )}
                            </div>
                            {deal.discountAmount > 0 && (
                              <span className="text-[11px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                                Save ₹{deal.discountAmount}
                              </span>
                            )}
                          </div>

                          {/* Stock Availability */}
                          <div className="mt-2 text-[11px] flex items-center justify-between font-semibold">
                            <span className={deal.stock_qty > 0 ? 'text-emerald-700 flex items-center gap-1' : 'text-red-500'}>
                              <span className={`w-1.5 h-1.5 rounded-full ${deal.stock_qty > 0 ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
                              {deal.stock_qty > 0 ? `In Stock (${deal.stock_qty} left)` : 'Out of Stock'}
                            </span>
                            <span className="text-gray-400">
                              Min Order: {deal.minOrder ? `₹${deal.minOrder}` : 'None'}
                            </span>
                          </div>

                          {/* Promo Code Strip (shown only when a real code exists) */}
                          {deal.code && (
                            <div className="mt-3.5 bg-gray-50 border border-dashed border-gray-300 rounded-2xl p-2.5 flex items-center justify-between">
                              <div className="flex items-center gap-1.5">
                                <Tag className="w-3.5 h-3.5 text-brand-700" />
                                <code className="text-xs font-black text-gray-900 tracking-wider">
                                  {deal.code}
                                </code>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => handleCopyCode(deal.code, e)}
                                className="text-[11px] font-extrabold text-brand-700 hover:text-brand-800 px-2 py-1 rounded-lg hover:bg-brand-50 transition flex items-center gap-1 cursor-pointer"
                              >
                                {copiedCode === deal.code ? (
                                  <>
                                    <Check className="w-3 h-3 text-brand-600" /> Copied!
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" /> Copy
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Bottom Actions */}
                      <div className="p-4 pt-0 flex gap-2">
                        <button
                          type="button"
                          onClick={(e) => handleAddToCartClick(deal, e)}
                          disabled={deal.stock_qty <= 0 || Boolean(pendingCartIds[deal.listing_id || deal.id])}
                          className={`flex-1 py-2.5 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                            deal.stock_qty > 0
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                          }`}
                        >
                          <ShoppingBag className="w-3.5 h-3.5" /> ADD TO CART
                        </button>

                        <button
                          type="button"
                          disabled={loadingDealDetail}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenDealDetails(deal.id);
                          }}
                          className="px-3.5 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-xs font-bold hover:bg-gray-200 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          title="View Deal Details"
                        >
                          <Info className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <PaginationBar
              page={safeDealsPage}
              totalPages={totalDealPages}
              totalItems={filteredDeals.length}
              pageSize={DEALS_PAGE_SIZE}
              onPageChange={setDealsPage}
              itemLabel="deals"
            />
          </div>

          {/* Active Store Coupons & Vouchers Section (API: /cart/coupons) */}
          {coupons.length > 0 && (
            <div className="mt-10 pt-6 border-t border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    <h2 className="text-base font-black text-gray-900 tracking-tight">
                      Available Store Coupons & Vouchers
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Apply these coupons at checkout to save across neighbourhood stores
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('cart')}
                  className="text-brand-700 text-xs font-bold hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Go to Cart</span>
                  <span>→</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {coupons.map((cp, idx) => {
                  const discountDisplay = cp.discount_type === 'PERCENTAGE'
                    ? `${parseInt(cp.discount_value)}% OFF`
                    : `Flat ₹${parseInt(cp.discount_value)} OFF`;
                  const descText =
                    cp.description && !cp.description.toLowerCase().includes(`${parseInt(cp.discount_value)}%`)
                      ? cp.description
                      : 'Eligible on orders matching minimum value';

                  return (
                    <div
                      key={cp.code || idx}
                      className="bg-white rounded-2xl border border-dashed border-slate-300 p-4 shadow-2xs hover:border-brand-500 transition-all flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1.5">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-50 text-brand-800 border border-brand-100">
                            COUPON
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500">
                            {cp.min_order_value > 0 ? `Min ₹${parseInt(cp.min_order_value)}` : 'No Min'}
                          </span>
                        </div>
                        <div className="font-extrabold text-lg text-slate-900">
                          {discountDisplay}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                          {descText}
                        </p>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between">
                        <code className="text-xs font-black text-emerald-800 bg-emerald-50 px-2 py-1 rounded-lg">
                          {cp.code}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(cp.code)}
                          className="text-[11px] font-extrabold text-emerald-700 hover:text-emerald-900 transition flex items-center gap-1 cursor-pointer"
                        >
                          {copiedCode === cp.code ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : null}

      {/* Deal Details Modal (API #2: GET /api/v1/catalog/deals/:id) */}
      {activeDealId && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          onClick={handleCloseDealDetails}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-gray-100 animate-scale-up max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {loadingDealDetail ? (
              <div className="p-12 text-center">
                <RefreshCw className="w-8 h-8 text-emerald-600 animate-spin mx-auto mb-3" />
                <p className="text-xs font-bold text-gray-500">Querying live deal details from PostgreSQL...</p>
              </div>
            ) : selectedDealDetail ? (
              <div className="overflow-y-auto">
                {/* Modal Header Cover */}
                <div className="relative h-48 bg-emerald-800">
                  <img
                    src={selectedDealDetail.image}
                    alt={selectedDealDetail.title}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent"></div>

                  <button
                    onClick={handleCloseDealDetails}
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>

                  <div className="absolute bottom-3 left-4 right-4 text-white">
                    <span className="bg-amber-400 text-gray-950 text-[10px] font-black uppercase px-2 py-0.5 rounded-md shadow-2xs">
                      {selectedDealDetail.categoryName || 'Marketplace Deal'}
                    </span>
                    <h3 className="text-xl font-black mt-1 leading-tight text-white">
                      {selectedDealDetail.title}
                    </h3>
                  </div>
                </div>

                {/* Modal Body */}
                <div className="p-5 space-y-4">
                  {/* Merchant & Store Info */}
                  <div className="flex items-center justify-between text-xs bg-gray-50 p-3 rounded-2xl">
                    <div className="flex items-center gap-2">
                      <Store className="w-4 h-4 text-emerald-700" />
                      <div>
                        <div className="font-extrabold text-gray-900">{selectedDealDetail.sellerName}</div>
                        <div className="text-[10px] text-gray-500">Verified Marketplace Merchant</div>
                      </div>
                    </div>
                    <span className="bg-amber-100 text-amber-900 font-extrabold text-[11px] px-2 py-0.5 rounded-md">
                      ★ {selectedDealDetail.sellerRating} Rating
                    </span>
                  </div>

                  {/* Price & Discount Strip */}
                  <div className="flex items-center justify-between bg-emerald-50 border border-emerald-100 rounded-2xl p-4">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase text-emerald-700 tracking-wider">
                        Deal Price
                      </span>
                      <div className="flex items-baseline gap-2 mt-0.5">
                        <span className="text-2xl font-black text-emerald-950">
                          ₹{selectedDealDetail.price}
                        </span>
                        {selectedDealDetail.mrp > selectedDealDetail.price && (
                          <span className="text-xs text-gray-400 line-through">
                            ₹{selectedDealDetail.mrp}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-extrabold uppercase text-red-600 tracking-wider">
                        Discount Rate
                      </span>
                      <div className="text-lg font-black text-red-600 mt-0.5">
                        {selectedDealDetail.discount}
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {selectedDealDetail.description}
                  </p>

                  {/* Promo Code Box */}
                  <div>
                    <label className="text-[11px] font-extrabold text-gray-500 uppercase tracking-wider block mb-1.5">
                      Coupon / Promo Code
                    </label>
                    <div className="flex items-center justify-between border-2 border-dashed border-emerald-300 bg-emerald-50/50 rounded-2xl p-3">
                      <code className="text-base font-black text-emerald-900 tracking-wider font-mono">
                        {selectedDealDetail.code}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(selectedDealDetail.code)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold hover:bg-emerald-700 transition flex items-center gap-1 shadow-2xs cursor-pointer"
                      >
                        {copiedCode === selectedDealDetail.code ? (
                          <>
                            <Check className="w-3.5 h-3.5" /> Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> Copy Code
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Delivery & Policies */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-gray-50 p-2.5 rounded-xl flex items-center gap-2">
                      <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div>
                        <div className="font-extrabold text-gray-900 text-[11px]">Express Delivery</div>
                        <div className="text-[10px] text-gray-500">14-45 mins available</div>
                      </div>
                    </div>
                    <div className="bg-gray-50 p-2.5 rounded-xl flex items-center gap-2">
                      <RotateCcw className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div>
                        <div className="font-extrabold text-gray-900 text-[11px]">7-Day Returns</div>
                        <div className="text-[10px] text-gray-500">Hassle-free guarantee</div>
                      </div>
                    </div>
                  </div>

                  {/* Modal Action Buttons */}
                  <div className="pt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async (e) => {
                        await handleAddToCartClick(selectedDealDetail, e);
                        handleCloseDealDetails();
                      }}
                      disabled={selectedDealDetail.stock_qty <= 0 || Boolean(pendingCartIds[selectedDealDetail.listing_id || selectedDealDetail.id])}
                      className={`flex-1 min-w-[140px] py-3 rounded-2xl text-xs font-black transition flex items-center justify-center gap-1.5 shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        selectedDealDetail.stock_qty > 0
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      }`}
                    >
                      <ShoppingBag className="w-4 h-4" />
                      {selectedDealDetail.stock_qty > 0 ? `Add to Cart (₹${selectedDealDetail.price})` : 'Out of Stock'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = selectedDealDetail.listing_id || selectedDealDetail.id;
                        handleCloseDealDetails();
                        if (targetId) {
                          navigateTo(`product/${targetId}`);
                        }
                      }}
                      className="px-4 py-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-2xl text-xs font-extrabold hover:bg-emerald-100 transition cursor-pointer"
                    >
                      View Product
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleCloseDealDetails();
                        if (selectedDealDetail.categorySlug && selectedDealDetail.categorySlug !== 'all-deals') {
                          navigateTo(`browse?category=${encodeURIComponent(selectedDealDetail.categorySlug)}`);
                        } else {
                          navigateTo('browse');
                        }
                      }}
                      className="px-4 py-3 bg-gray-100 text-gray-700 rounded-2xl text-xs font-bold hover:bg-gray-200 transition cursor-pointer"
                    >
                      Shop Category
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center">
                <p className="text-xs text-red-500 font-semibold">{dealDetailError || 'Deal not found or inactive.'}</p>
                <div className="mt-4 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={loadingDealDetail}
                    onClick={() => handleOpenDealDetails(activeDealId, true)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingDealDetail ? 'animate-spin' : ''}`} /> Retry
                  </button>
                  <button
                    type="button"
                    onClick={handleCloseDealDetails}
                    className="px-4 py-2 bg-gray-100 rounded-xl text-xs font-bold text-gray-700 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

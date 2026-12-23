import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Star,
  ChevronRight,
  ShieldCheck,
  Truck,
  RotateCcw,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Store,
  RefreshCw,
  ThumbsUp,
  Heart,
  Factory,
} from 'lucide-react';
import { api } from '../api/api';
import ProductPlaceholder from '../components/ui/ProductPlaceholder';
import {
  DELIVERY_ETA,
  formatPrice,
  formatStoreName,
  getReturnWindow,
} from '../constants/branding';

function isBoilerplateDescription(text) {
  if (!text || typeof text !== 'string') return true;
  const normalized = text.trim().toLowerCase();
  if (!normalized) return true;
  return (
    normalized.includes('sourced directly from verified merchant listings') ||
    normalized.includes('detailed product description sourced directly')
  );
}

function isPlaceholderSpec(key, value) {
  const k = String(key || '').trim().toLowerCase();
  const v = String(value ?? '').trim().toLowerCase();
  if (!v) return true;
  if (v === 'sku-live' || v === 'n/a' || v === 'na' || v === 'null' || v === 'undefined') {
    return true;
  }
  if (k === 'sku' && (v === 'sku-live' || v === 'live')) return true;
  return false;
}

function formatSpecLabel(key) {
  const k = String(key || '').trim();
  const lower = k.toLowerCase();
  if (lower === 'sku') return 'SKU';
  if (lower === 'originalmanufacturerorseller') return 'Original Seller';
  if (lower === 'sourcelocation') return 'Source Location';
  return k
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ');
}

function formatSpecValue(key, value) {
  const lower = String(key || '').trim().toLowerCase();
  const str = String(value ?? '').trim();
  if (lower === 'originalmanufacturerorseller' || lower === 'sourcelocation') {
    return formatStoreName(str);
  }
  return str;
}

export default function ProductDetailPage({ onAddToCart, onToggleWishlist, wishlist }) {
  const location = useLocation();
  const id = location.pathname.split('/')[2];
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [hasLoaded, setHasLoaded] = useState(false);
  const [errorStatus, setErrorStatus] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState(0);
  const [failedImages, setFailedImages] = useState({});
  const [sellers, setSellers] = useState([]);
  const [related, setRelated] = useState([]);
  const [frequentlyBought, setFrequentlyBought] = useState(null);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [addedBundleSuccess, setAddedBundleSuccess] = useState(false);
  const [addingToCart, setAddingToCart] = useState(false);
  const [togglingWishlist, setTogglingWishlist] = useState(false);
  const [addingBundle, setAddingBundle] = useState(false);

  // Review filters & state (Helpful Reactions)
  const [reviewFilter, setReviewFilter] = useState('ALL'); // 'ALL' | 5 | 4 | 'VERIFIED'
  const [expandedSection, setExpandedSection] = useState({ specs: true, seller: true, returns: true });
  const [helpfulVotes, setHelpfulVotes] = useState({});

  const markImageFailed = useCallback((url) => {
    if (!url) return;
    setFailedImages((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  }, []);

  const handleToggleHelpfulReview = async (reviewId) => {
    const current = helpfulVotes[reviewId] || {
      count: 0,
      userVoted: false,
    };
    const willVote = !current.userVoted;
    setHelpfulVotes((prev) => ({
      ...prev,
      [reviewId]: {
        count: willVote ? current.count + 1 : Math.max(0, current.count - 1),
        userVoted: willVote,
      },
    }));

    try {
      if (willVote) {
        const res = await api.post(`/customers/me/reviews/${reviewId}/helpful`);
        if (res.data?.data) {
          setHelpfulVotes((prev) => ({
            ...prev,
            [reviewId]: {
              count: res.data.data.helpful_count,
              userVoted: true,
            },
          }));
        }
      } else {
        const res = await api.delete(`/customers/me/reviews/${reviewId}/helpful`);
        if (res.data?.data) {
          setHelpfulVotes((prev) => ({
            ...prev,
            [reviewId]: {
              count: res.data.data.helpful_count,
              userVoted: false,
            },
          }));
        }
      }
    } catch {
      // Graceful fallback
    }
  };

  const isMountedRef = useRef(true);
  const lastLoadedIdRef = useRef(null);
  const inFlightIdRef = useRef(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const fetchProductDetails = useCallback(async (productId, force = false) => {
    if (!productId) return;
    if (!force && inFlightIdRef.current === productId) return;
    if (!force && lastLoadedIdRef.current === productId) return;

    lastLoadedIdRef.current = productId;
    inFlightIdRef.current = productId;
    const reqId = ++requestIdRef.current;

    if (force) {
      setLoading(true);
      setErrorStatus(null);
      setErrorMessage(null);
    }

    const isAuthenticated = Boolean(
      typeof localStorage !== 'undefined' &&
        (localStorage.getItem('adab_user') || localStorage.getItem('adab_auth_token'))
    );

    try {
      const fetchPromise = Promise.all([
        api.get(`/catalog/products/${productId}`),
        api.get(`/catalog/products/${productId}/sellers`).catch(() => ({ data: { data: [] } })),
        api.get(`/catalog/products/${productId}/related`).catch(() => ({ data: { data: [] } })),
        api.get(`/catalog/products/${productId}/frequently-bought-together`).catch(() => ({ data: { data: null } })),
        isAuthenticated
          ? api.get('/customers/me/recently-viewed').catch(() => ({ data: { data: [] } }))
          : Promise.resolve({ data: { data: [] } }),
      ]);

      // Record recently viewed product once when authenticated
      if (isAuthenticated) {
        api.post('/customers/me/recently-viewed', { productId }).catch(() => {});
      }

      const [productRes, sellersRes, relatedRes, freqRes, recentRes] = await fetchPromise;
      if (!isMountedRef.current || reqId !== requestIdRef.current) return;

      if (productRes.data?.success && productRes.data?.data) {
        const fetchedProduct = productRes.data.data;
        const normalizedImages = (
          Array.isArray(fetchedProduct.images) && fetchedProduct.images.length > 0
            ? fetchedProduct.images
            : [fetchedProduct.image]
        ).filter(Boolean);

        setSelectedImage(0);
        setSelectedVariant(0);
        setProduct({
          ...fetchedProduct,
          images: normalizedImages,
          deliveryEstimate: fetchedProduct.deliveryEstimate || `${DELIVERY_ETA} Express Delivery`,
          returnPolicy:
            fetchedProduct.returnPolicy ||
            `${getReturnWindow(fetchedProduct.category || fetchedProduct.category_name)} Returnable`,
          variants:
            Array.isArray(fetchedProduct.variants) && fetchedProduct.variants.length > 0
              ? fetchedProduct.variants
              : [{ id: 1, name: 'Standard', price: fetchedProduct.price }],
          reviewsList: Array.isArray(fetchedProduct.reviewsList) ? fetchedProduct.reviewsList : [],
        });
        setSellers(Array.isArray(sellersRes?.data?.data) ? sellersRes.data.data : []);
        setRelated(Array.isArray(relatedRes?.data?.data) ? relatedRes.data.data : []);
        setFrequentlyBought(freqRes?.data?.data || null);
        setRecentlyViewed(
          Array.isArray(recentRes?.data?.data)
            ? recentRes.data.data.filter((p) => p.id !== productId)
            : []
        );
        setErrorStatus(null);
        setErrorMessage(null);
        setHasLoaded(true);
      } else {
        lastLoadedIdRef.current = null;
        setProduct(null);
        setErrorStatus(404);
        setErrorMessage('This seller listing may have been suspended, updated, or is undergoing quality verification.');
      }
    } catch (err) {
      if (lastLoadedIdRef.current === productId) {
        lastLoadedIdRef.current = null;
      }
      if (!isMountedRef.current || reqId !== requestIdRef.current) return;
      console.error('Error fetching product details:', err);
      setProduct(null);
      setErrorStatus(err.response?.status || 500);
      setErrorMessage(err.response?.data?.message || 'Unable to load product details right now. Please try again.');
    } finally {
      if (inFlightIdRef.current === productId) {
        inFlightIdRef.current = null;
      }
      if (isMountedRef.current && reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (id) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      fetchProductDetails(id, false);
    }
  }, [id, fetchProductDetails]);

  const handleAddToCartAction = async (listingId, name, goCheckout = false) => {
    if (!onAddToCart || !listingId || addingToCart) return;
    setAddingToCart(true);
    try {
      await onAddToCart(listingId, name);
      if (goCheckout) {
        navigate('/checkout');
      }
    } finally {
      if (isMountedRef.current) setAddingToCart(false);
    }
  };

  const handleWishlistAction = async (listingId) => {
    if (!onToggleWishlist || !listingId || togglingWishlist) return;
    setTogglingWishlist(true);
    try {
      await onToggleWishlist(listingId);
    } finally {
      if (isMountedRef.current) setTogglingWishlist(false);
    }
  };

  if (loading) {
    return (
      <div className="animate-pulse py-4 md:py-6 w-full space-y-6">
        <div className="h-4 bg-slate-200 rounded w-1/4" />
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8">
          <div className="md:col-span-5 w-full aspect-[4/3] md:aspect-square md:max-h-[420px] bg-slate-200 rounded-3xl" />
          <div className="md:col-span-7 space-y-4">
            <div className="h-6 bg-slate-200 rounded w-1/3" />
            <div className="h-8 bg-slate-200 rounded w-3/4" />
            <div className="h-6 bg-slate-200 rounded w-1/4" />
            <div className="h-14 bg-slate-200 rounded w-full" />
            <div className="h-28 bg-slate-200 rounded-2xl w-full" />
          </div>
        </div>
      </div>
    );
  }

  // Graceful error / unavailable state with Retry button
  if (errorStatus || !hasLoaded || !product) {
    return (
      <div className="py-20 px-4 max-w-xl mx-auto text-center animate-fade-in">
        <div className="w-20 h-20 bg-amber-50 text-amber-600 rounded-3xl flex items-center justify-center mx-auto mb-4 border border-amber-200">
          <Store className="w-10 h-10" />
        </div>
        <h2 className="text-2xl font-black text-slate-900 mb-2">
          {errorStatus === 404 ? 'Product Currently Unavailable' : 'Failed to Load Product'}
        </h2>
        <p className="text-slate-500 text-sm mb-6 leading-relaxed">
          {errorMessage || 'This seller listing may have been suspended, updated, or is undergoing quality verification on the ADAB marketplace.'}
        </p>
        <div className="flex justify-center gap-3 flex-wrap">
          <button
            type="button"
            disabled={loading}
            onClick={() => fetchProductDetails(id, true)}
            className="px-5 py-2.5 bg-brand-700 text-white font-bold text-sm rounded-xl hover:bg-brand-800 transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Retry
          </button>
          <button
            type="button"
            onClick={() => navigate('/browse')}
            className="px-5 py-2.5 bg-slate-100 text-slate-700 font-bold text-sm rounded-xl hover:bg-slate-200 transition cursor-pointer"
          >
            Explore Catalog
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-5 py-2.5 bg-slate-100 text-slate-700 font-bold text-sm rounded-xl hover:bg-slate-200 transition cursor-pointer"
          >
            Return Home
          </button>
        </div>
      </div>
    );
  }

  const isWishlisted = wishlist?.includes(product.id);
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const hasMultipleVariants = variants.length > 1;
  const variant = variants.length > 0 ? variants[selectedVariant] : null;
  const displayPrice =
    variant && typeof variant === 'object' && variant.price !== undefined
      ? variant.price
      : product.price;
  const singlePackLabel =
    !hasMultipleVariants && variant
      ? typeof variant === 'object'
        ? variant.name
        : variant
      : null;
  const showSinglePackPill =
    Boolean(singlePackLabel) &&
    !['standard', 'pack', 'unit', 'pcs', 'piece'].includes(String(singlePackLabel).trim().toLowerCase());

  const sellerDisplayName = formatStoreName(product.sellerName);
  const originalSellerDisplayName = product.originalSellerName
    ? formatStoreName(product.originalSellerName)
    : null;

  const images = Array.isArray(product.images) && product.images.length > 0
    ? product.images
    : product.image
      ? [product.image]
      : [];
  const activeImgSrc = images[selectedImage] || images[0] || '';
  const isMainImgBroken = !activeImgSrc || Boolean(failedImages[activeImgSrc]);

  // Review Rating Stats Calculation (honest — never show fake 5/5 when 0 reviews)
  const totalReviews = product.reviewsList?.length || 0;
  const numericRating = Number(product.rating || 0);
  const hasRatings = totalReviews > 0 && Number.isFinite(numericRating) && numericRating > 0;
  const ratingDistribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  if (product.reviewsList) {
    product.reviewsList.forEach((r) => {
      const score = Math.min(5, Math.max(1, Math.round(r.rating || 5)));
      ratingDistribution[score] = (ratingDistribution[score] || 0) + 1;
    });
  }

  const filteredReviews = (product.reviewsList || []).filter((r) => {
    if (reviewFilter === 'ALL') return true;
    if (reviewFilter === 'VERIFIED') return r.is_verified;
    return Math.round(r.rating) === reviewFilter;
  });

  // Clean description & specs (suppress boilerplate placeholders & SKU-LIVE)
  const showDescription = !isBoilerplateDescription(product.description);
  const specEntries =
    product.specs && typeof product.specs === 'object'
      ? Object.entries(product.specs).filter(([k, v]) => !isPlaceholderSpec(k, v))
      : [];

  const toggleAccordion = (key) => {
    setExpandedSection((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const savingsAmount =
    Number(product.mrp) > Number(displayPrice)
      ? Number(product.mrp) - Number(displayPrice)
      : 0;
  const discountPct =
    savingsAmount > 0 ? Math.round((savingsAmount / Number(product.mrp)) * 100) : 0;

  return (
    <div className="space-y-7 w-full pb-24 min-[900px]:pb-4 animate-fade-in">
      {/* Compact Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center text-xs text-slate-500 gap-x-1.5 gap-y-1">
        <button type="button" onClick={() => navigate('/')} className="hover:text-brand-700 transition-colors cursor-pointer">
          Home
        </button>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <button type="button" onClick={() => navigate('/browse')} className="hover:text-brand-700 transition-colors cursor-pointer">
          Catalog
        </button>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <span className="text-slate-900 font-semibold truncate max-w-[240px]">{product.name}</span>
      </nav>

      {/* Main Grid: Balanced Gallery (5 cols) + Buy Box (7 cols) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left: Compact Studio Image Gallery */}
        <div className="md:col-span-5 md:sticky md:top-[104px] min-[900px]:top-[160px]">
          <div className="bg-white rounded-3xl overflow-hidden aspect-[4/3] max-h-[260px] sm:max-h-[340px] md:aspect-square md:max-h-[420px] relative group border border-slate-200/80 shadow-xs flex items-center justify-center p-5 sm:p-7">
            {isMainImgBroken ? (
              <ProductPlaceholder label={product.name} className="w-full h-full rounded-2xl" />
            ) : (
              <img
                src={activeImgSrc}
                alt={product.name}
                onError={() => markImageFailed(activeImgSrc)}
                className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
              />
            )}

            {discountPct > 0 && (
              <span className="absolute top-3.5 left-3.5 bg-accent-500 text-white text-[11px] font-black px-2.5 py-1 rounded-lg shadow-xs tracking-wide">
                {discountPct}% OFF
              </span>
            )}

            <button
              type="button"
              disabled={togglingWishlist}
              onClick={() => handleWishlistAction(product.id)}
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
              className="absolute top-3.5 right-3.5 w-10 h-10 bg-white/95 backdrop-blur rounded-full flex items-center justify-center shadow-sm border border-slate-200/80 text-slate-600 hover:text-rose-500 hover:scale-105 active:scale-95 transition-all cursor-pointer z-10 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Heart
                className={`w-5 h-5 ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}`}
              />
            </button>

            {images.length > 1 && (
              <div className="absolute bottom-3 left-3 bg-slate-900/70 backdrop-blur text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full md:hidden">
                {selectedImage + 1} / {images.length}
              </div>
            )}
          </div>

          {/* Multiple Image Thumbnails */}
          {images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto mt-3 pb-1 hide-scroll">
              {images.map((img, idx) => {
                const thumbBroken = !img || Boolean(failedImages[img]);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImage(idx)}
                    aria-label={`View image ${idx + 1}`}
                    className={`w-16 h-16 rounded-2xl overflow-hidden border-2 shrink-0 transition-all p-1 bg-white cursor-pointer flex items-center justify-center ${
                      selectedImage === idx
                        ? 'border-brand-700 ring-2 ring-brand-700/15'
                        : 'border-slate-200 hover:border-slate-400 opacity-80 hover:opacity-100'
                    }`}
                  >
                    {thumbBroken ? (
                      <ProductPlaceholder label={product.name} compact className="w-full h-full rounded-xl" />
                    ) : (
                      <img
                        src={img}
                        alt=""
                        onError={() => markImageFailed(img)}
                        className="w-full h-full object-contain"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Product Buy Box */}
        <div className="md:col-span-7 flex flex-col">
          {/* Seller Header & Verified Badge */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <button
              type="button"
              onClick={() =>
                product.store_id &&
                navigate(
                  `/browse?store_id=${encodeURIComponent(product.store_id)}&storeName=${encodeURIComponent(sellerDisplayName)}`
                )
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1 bg-brand-50 text-brand-700 text-xs font-bold rounded-full border border-brand-200/80 ${
                product.store_id ? 'hover:bg-brand-100 cursor-pointer' : 'cursor-default'
              }`}
            >
              <Store className="w-3.5 h-3.5 shrink-0" />
              <span>{sellerDisplayName}</span>
            </button>
            <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-brand-600" />
              Verified local listing
            </span>
          </div>

          {/* Original Seller / Manufacturer Attribution Banner */}
          {originalSellerDisplayName && (
            <div className="mb-3.5 p-3 bg-amber-50/80 border border-amber-200/90 rounded-2xl flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-800 shrink-0 mt-0.5">
                <Factory className="w-4 h-4" />
              </div>
              <div className="text-xs min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-extrabold text-amber-950 tracking-wide text-[11px] uppercase">
                    Original Manufacturer & Source
                  </span>
                  <span className="bg-amber-200/80 text-amber-900 text-[9px] font-black px-1.5 py-0.5 rounded uppercase">
                    Verified Origin
                  </span>
                </div>
                <p className="text-amber-900/90 mt-1 leading-relaxed">
                  Sourced from{' '}
                  <strong
                    onClick={() =>
                      product.originalStoreId &&
                      navigate(
                        `/browse?store_id=${encodeURIComponent(product.originalStoreId)}&storeName=${encodeURIComponent(originalSellerDisplayName)}`
                      )
                    }
                    className={`font-bold underline ${product.originalStoreId ? 'hover:text-amber-700 cursor-pointer' : ''}`}
                  >
                    {originalSellerDisplayName}
                  </strong>
                  {product.originalSellerCity ? ` (${formatStoreName(product.originalSellerCity)})` : ''} · Delivered by{' '}
                  <strong className="font-bold">{sellerDisplayName}</strong>
                </p>
              </div>
            </div>
          )}

          {/* Product Title */}
          <h1 className="text-2xl md:text-3xl font-black text-slate-900 leading-tight mb-2.5 tracking-tight">
            {product.name}
          </h1>

          {/* Honest Rating & Stock Summary Bar */}
          <div className="flex flex-wrap items-center gap-2.5 mb-4">
            {hasRatings ? (
              <>
                <div className="inline-flex items-center gap-1 bg-amber-50 text-amber-900 px-2.5 py-0.5 rounded-lg text-xs font-extrabold border border-amber-200">
                  <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                  <span>{numericRating.toFixed(numericRating % 1 === 0 ? 0 : 1)}</span>
                </div>
                <a
                  href="#reviews-section"
                  className="text-slate-500 hover:text-brand-700 text-xs font-semibold underline transition"
                >
                  {totalReviews} {totalReviews === 1 ? 'review' : 'reviews'}
                </a>
              </>
            ) : (
              <a
                href="#reviews-section"
                className="text-slate-500 hover:text-brand-700 text-xs font-semibold transition"
              >
                No ratings yet
              </a>
            )}

            <span className="w-1 h-1 rounded-full bg-slate-300" aria-hidden="true" />

            {product.stock_qty !== undefined && product.stock_qty <= 0 ? (
              <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                Out of stock
              </span>
            ) : product.stock_qty !== undefined && product.stock_qty <= 10 ? (
              <span className="text-xs font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                Only {product.stock_qty} left
              </span>
            ) : (
              <span className="text-xs font-bold text-brand-700 bg-brand-50 px-2 py-0.5 rounded-md border border-brand-100">
                {product.stock_qty ? `In stock · ${product.stock_qty} available` : 'In stock · Ready to deliver'}
              </span>
            )}

            {showSinglePackPill && (
              <>
                <span className="w-1 h-1 rounded-full bg-slate-300" aria-hidden="true" />
                <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                  Pack: {singlePackLabel}
                </span>
              </>
            )}
          </div>

          {/* Pricing Block */}
          <div className="bg-slate-50/80 border border-slate-200/70 rounded-2xl px-4 py-3.5 mb-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-3xl font-black text-slate-900 tabular-nums">
              {formatPrice(displayPrice)}
            </span>
            {savingsAmount > 0 && (
              <>
                <span className="text-base text-slate-400 line-through font-semibold tabular-nums">
                  {formatPrice(product.mrp)}
                </span>
                <span className="text-xs font-extrabold text-brand-700 bg-brand-50 border border-brand-200/80 px-2 py-0.5 rounded-md">
                  Save {formatPrice(savingsAmount)}
                </span>
              </>
            )}
            <span className="w-full text-[11px] text-slate-500 font-medium">
              Inclusive of all taxes
            </span>
          </div>

          {/* Multi-Variant Selector (shown only when there is a real choice) */}
          {hasMultipleVariants && (
            <div className="mb-5">
              <h3 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-2">
                Select Option / Pack
              </h3>
              <div className="flex flex-wrap gap-2">
                {variants.map((v, i) => {
                  const label = typeof v === 'object' ? v.name : v;
                  const vPrice = typeof v === 'object' && v.price !== undefined ? v.price : null;
                  const isSelected = selectedVariant === i;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setSelectedVariant(i)}
                      className={`px-3.5 py-2 border-2 font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                        isSelected
                          ? 'border-brand-700 text-brand-800 bg-brand-50 shadow-2xs'
                          : 'border-slate-200 text-slate-700 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <span>{label}</span>
                      {vPrice !== null && (
                        <span className="font-semibold text-slate-500 tabular-nums">
                          {formatPrice(vPrice)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Primary Action Buttons */}
          <div className="flex gap-3 mb-5">
            {product.stock_qty !== undefined && product.stock_qty <= 0 ? (
              <button
                type="button"
                disabled
                className="w-full bg-slate-200 text-slate-500 font-extrabold text-sm sm:text-base rounded-2xl py-3.5 cursor-not-allowed text-center"
              >
                Out of Stock
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={addingToCart}
                  onClick={() => handleAddToCartAction(product.id, product.name, false)}
                  className="flex-1 bg-brand-700 hover:bg-brand-800 text-white font-extrabold text-sm sm:text-base rounded-2xl py-3.5 shadow-md shadow-brand-700/15 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5" />
                  {addingToCart ? 'Adding...' : 'Add to Cart'}
                </button>
                <button
                  type="button"
                  disabled={addingToCart}
                  onClick={() => handleAddToCartAction(product.id, product.name, true)}
                  className="flex-1 bg-slate-900 hover:bg-slate-950 text-white font-extrabold text-sm sm:text-base rounded-2xl py-3.5 shadow-md shadow-slate-900/10 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Buy Now
                </button>
              </>
            )}
          </div>

          {/* Delivery & Return Commitments */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 flex items-center gap-3">
              <div className="w-9 h-9 bg-brand-50 rounded-xl flex items-center justify-center text-brand-700 shrink-0 border border-brand-100">
                <Truck className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wide">Delivery Time</p>
                <p className="font-bold text-xs text-slate-900 truncate">{product.deliveryEstimate}</p>
              </div>
            </div>
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 flex items-center gap-3">
              <div className="w-9 h-9 bg-brand-50 rounded-xl flex items-center justify-center text-brand-700 shrink-0 border border-brand-100">
                <RotateCcw className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wide">Return Policy</p>
                <p className="font-bold text-xs text-slate-900 truncate">{product.returnPolicy}</p>
              </div>
            </div>
          </div>

          {/* Description (hidden when backend sends boilerplate copy) */}
          {showDescription && (
            <div className="mb-5">
              <h3 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-1.5">
                About this item
              </h3>
              <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">{product.description}</p>
            </div>
          )}

          {/* Product Specifications (hidden when only placeholder entries like SKU-LIVE exist) */}
          {specEntries.length > 0 && (
            <div className="border border-slate-200/80 rounded-2xl overflow-hidden bg-white">
              <button
                type="button"
                onClick={() => toggleAccordion('specs')}
                className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 text-left font-bold text-xs text-slate-800 cursor-pointer"
              >
                <span>Product Specifications</span>
                {expandedSection.specs ? (
                  <ChevronUp className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                )}
              </button>
              {expandedSection.specs && (
                <div className="px-4 py-2 bg-white divide-y divide-slate-100 text-xs">
                  {specEntries.map(([k, v]) => (
                    <div key={k} className="flex justify-between items-center py-2.5 gap-4">
                      <span className="text-slate-500 capitalize">{formatSpecLabel(k)}</span>
                      <span className="font-bold text-slate-900 text-right">{formatSpecValue(k, v)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Multi-Seller Comparison — only rendered when competing offers exist (sellers.length > 1) */}
      {sellers.length > 1 && (
        <div className="pt-6 border-t border-slate-200/70">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-black text-slate-900">Compare Seller Offers</h2>
              <p className="text-xs text-slate-500">Other verified stores selling this product</p>
            </div>
            <span className="text-xs font-bold bg-brand-50 text-brand-700 px-2.5 py-1 rounded-full border border-brand-200/80">
              {sellers.length} Sellers
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sellers.map((seller) => {
              const sName = formatStoreName(seller.store_name);
              const sRating = Number(seller.rating || 0);
              return (
                <div
                  key={seller.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row justify-between sm:items-center gap-4 shadow-2xs hover:border-brand-600/40 transition"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4
                        onClick={() =>
                          seller.store_id &&
                          navigate(
                            `/browse?store_id=${encodeURIComponent(seller.store_id)}&storeName=${encodeURIComponent(sName)}`
                          )
                        }
                        className={`font-extrabold text-sm text-slate-900 ${
                          seller.store_id ? 'hover:text-brand-700 hover:underline cursor-pointer' : ''
                        }`}
                      >
                        {sName}
                      </h4>
                      {sRating > 0 && (
                        <span className="inline-flex items-center gap-0.5 bg-amber-50 text-amber-800 px-1.5 py-0.5 rounded text-[10px] font-extrabold">
                          <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                          {sRating}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-600 flex flex-wrap items-center gap-1.5">
                      <span className="font-black text-slate-900 text-sm tabular-nums">
                        {formatPrice(seller.price)}
                      </span>
                      {Number(seller.mrp) > Number(seller.price) && (
                        <span className="text-slate-400 line-through text-[11px] tabular-nums">
                          {formatPrice(seller.mrp)}
                        </span>
                      )}
                      <span className="text-slate-300">·</span>
                      <span>{seller.delivery_estimate || DELIVERY_ETA}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-1">
                      <RotateCcw className="w-3 h-3 text-slate-400" />
                      <span>
                        {seller.return_policy ||
                          `${getReturnWindow(product.category || product.category_name)} Returnable`}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={addingToCart}
                    onClick={() => handleAddToCartAction(seller.id, product.name, false)}
                    className="bg-brand-50 text-brand-700 hover:bg-brand-700 hover:text-white border border-brand-200/80 transition-colors px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    Add from Seller
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Frequently Bought Together Bundle */}
      {frequentlyBought && frequentlyBought.bundleItems && frequentlyBought.bundleItems.length > 0 && (
        <div className="pt-6 border-t border-slate-200/70">
          <div className="bg-gradient-to-br from-brand-50/70 via-white to-slate-50 border border-brand-200/80 rounded-3xl p-5 md:p-6 shadow-2xs">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-2.5 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-brand-800 bg-brand-100 px-2 py-0.5 rounded-md">
                    Combo Savings
                  </span>
                  <h3 className="text-lg font-black text-slate-900">Frequently Bought Together</h3>
                </div>
                <p className="text-xs text-slate-500">
                  Combine these essentials for instant combo savings
                </p>

                {/* Bundle Item Previews */}
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {/* Main Product */}
                  <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-2xl p-2 pr-3 shadow-2xs">
                    <div className="w-11 h-11 rounded-xl bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
                      {isMainImgBroken ? (
                        <ProductPlaceholder label={product.name} compact className="w-full h-full" />
                      ) : (
                        <img
                          src={activeImgSrc}
                          alt={product.name}
                          onError={() => markImageFailed(activeImgSrc)}
                          className="w-full h-full object-contain"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-extrabold text-brand-700 uppercase">This Item</div>
                      <div className="text-xs font-bold text-slate-900 truncate max-w-[130px]">{product.name}</div>
                      <div className="text-xs font-black text-slate-900 tabular-nums">{formatPrice(product.price)}</div>
                    </div>
                  </div>

                  {frequentlyBought.bundleItems.map((item) => {
                    const itemBroken = !item.image || Boolean(failedImages[item.image]);
                    return (
                      <React.Fragment key={item.id}>
                        <span className="text-brand-700 font-black text-base" aria-hidden="true">+</span>
                        <div
                          onClick={() => navigate(`/product/${item.id}`)}
                          className="flex items-center gap-2.5 bg-white border border-slate-200 hover:border-brand-600/50 rounded-2xl p-2 pr-3 shadow-2xs cursor-pointer transition"
                        >
                          <div className="w-11 h-11 rounded-xl bg-brand-50/70 border border-brand-100 flex items-center justify-center overflow-hidden shrink-0">
                            {itemBroken ? (
                              <ProductPlaceholder label={item.name} compact className="w-full h-full" />
                            ) : (
                              <img
                                src={item.image}
                                alt={item.name}
                                onError={() => markImageFailed(item.image)}
                                className="w-full h-full object-contain"
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[10px] font-extrabold text-slate-400 uppercase">Add-on</div>
                            <div className="text-xs font-bold text-slate-900 truncate max-w-[130px]">{item.name}</div>
                            <div className="text-xs font-black text-slate-900 tabular-nums">{formatPrice(item.price)}</div>
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>

              {/* Bundle Checkout Box */}
              <div className="bg-white border border-brand-200/80 rounded-2xl p-4 sm:p-5 flex flex-col justify-center gap-3 min-w-[240px] shadow-2xs">
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Bundle Total</div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-slate-900 tabular-nums">
                      {formatPrice(frequentlyBought.comboPrice)}
                    </span>
                    {Number(frequentlyBought.regularTotal) > Number(frequentlyBought.comboPrice) && (
                      <span className="text-xs text-slate-400 line-through tabular-nums">
                        {formatPrice(frequentlyBought.regularTotal)}
                      </span>
                    )}
                  </div>
                  {Number(frequentlyBought.savings) > 0 && (
                    <div className="text-[11px] font-extrabold text-brand-700 mt-0.5 tabular-nums">
                      Save {formatPrice(frequentlyBought.savings)} combo discount
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={addingBundle}
                  onClick={async () => {
                    if (!onAddToCart || !product || addingBundle) return;
                    setAddingBundle(true);
                    try {
                      await onAddToCart(product.id, product.name);
                      if (Array.isArray(frequentlyBought.bundleItems)) {
                        for (const b of frequentlyBought.bundleItems) {
                          await onAddToCart(b.id, b.name);
                        }
                      }
                      if (isMountedRef.current) {
                        setAddedBundleSuccess(true);
                        setTimeout(() => {
                          if (isMountedRef.current) setAddedBundleSuccess(false);
                        }, 3000);
                      }
                    } finally {
                      if (isMountedRef.current) setAddingBundle(false);
                    }
                  }}
                  className={`py-3 px-4 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed ${
                    addedBundleSuccess
                      ? 'bg-brand-600 text-white'
                      : 'bg-brand-700 hover:bg-brand-800 text-white'
                  }`}
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>{addedBundleSuccess ? 'Combo added to Cart' : 'Add Combo to Cart'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Customer Reviews & Ratings (honest — never displays 5/5 when 0 ratings) */}
      <div id="reviews-section" className="pt-6 border-t border-slate-200/70">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-xl font-black text-slate-900">Customer Reviews & Ratings</h2>
            <p className="text-xs text-slate-500">Feedback from verified ADAB orders</p>
          </div>
          {totalReviews > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">Filter:</span>
              {['ALL', 5, 4, 'VERIFIED'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setReviewFilter(f)}
                  className={`text-xs px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                    reviewFilter === f
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f === 'ALL' ? 'All Reviews' : f === 'VERIFIED' ? 'Verified Only' : `${f}★`}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Rating Analytics Summary — shown only when real reviews exist */}
        {hasRatings && (
          <div className="bg-slate-50 rounded-3xl p-5 sm:p-6 border border-slate-200/70 mb-5 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            <div className="text-center md:text-left md:border-r border-slate-200 md:pr-6">
              <div className="text-4xl md:text-5xl font-black text-slate-900 mb-1 tabular-nums">
                {numericRating.toFixed(numericRating % 1 === 0 ? 0 : 1)}
                <span className="text-xl text-slate-400 font-normal"> / 5</span>
              </div>
              <div className="flex justify-center md:justify-start items-center gap-1 mb-2">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className={`w-4 h-4 ${
                      i < Math.round(numericRating)
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-300'
                    }`}
                  />
                ))}
              </div>
              <p className="text-xs text-slate-500 font-medium">
                Based on {totalReviews} {totalReviews === 1 ? 'rating' : 'ratings'}
              </p>
            </div>

            <div className="space-y-2 md:col-span-2">
              {[5, 4, 3, 2, 1].map((stars) => {
                const count = ratingDistribution[stars] || 0;
                const pct = totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0;
                return (
                  <div key={stars} className="flex items-center gap-3 text-xs">
                    <span className="w-8 font-bold text-slate-600">{stars} ★</span>
                    <div className="flex-1 h-2.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-400 rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-10 text-right text-slate-500 font-semibold tabular-nums">{pct}%</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Reviews List or Clean Empty State */}
        {filteredReviews.length > 0 ? (
          <div className="space-y-4">
            {filteredReviews.map((review) => (
              <div key={review.id} className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 font-bold text-xs flex items-center justify-center">
                      {review.user ? review.user.charAt(0).toUpperCase() : 'U'}
                    </div>
                    <div>
                      <span className="font-extrabold text-sm text-slate-900 block leading-tight">
                        {review.user}
                      </span>
                      {review.is_verified && (
                        <span className="text-[10px] text-brand-700 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-brand-600" />
                          Verified Purchase
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-xs text-slate-400">{review.date}</span>
                </div>

                <div className="flex items-center gap-1">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`w-3.5 h-3.5 ${
                        i < review.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-200'
                      }`}
                    />
                  ))}
                  {review.title && (
                    <span className="ml-2 font-bold text-xs text-slate-900">{review.title}</span>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{review.comment}</p>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-slate-500 text-[11px]">
                    <span>Was this review helpful?</span>
                    <button
                      type="button"
                      onClick={() => handleToggleHelpfulReview(review.id)}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                        helpfulVotes[review.id]?.userVoted
                          ? 'bg-brand-50 border-brand-300 text-brand-800'
                          : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                      }`}
                      title="Upvote as helpful"
                    >
                      <ThumbsUp
                        className={`w-3 h-3 ${
                          helpfulVotes[review.id]?.userVoted
                            ? 'text-brand-700 fill-current'
                            : 'text-slate-400'
                        }`}
                      />
                      <span>Helpful</span>
                      {(helpfulVotes[review.id]?.count !== undefined
                        ? helpfulVotes[review.id].count
                        : review.helpful_count || 0) > 0 && (
                        <span className="font-mono text-[11px] font-extrabold bg-white px-1.5 py-0.2 rounded border border-slate-200">
                          {helpfulVotes[review.id]?.count !== undefined
                            ? helpfulVotes[review.id].count
                            : review.helpful_count || 0}
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-10 bg-white rounded-2xl border border-slate-200/80 text-center space-y-2 px-4">
            <div className="w-11 h-11 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-400 border border-slate-100">
              <Award className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-sm text-slate-900">
              {totalReviews === 0 ? 'No reviews yet' : 'No reviews found for this filter'}
            </h4>
            <p className="text-xs text-slate-500">
              {totalReviews === 0
                ? 'Be the first to share your experience after ordering this item.'
                : 'Try selecting "All Reviews" to see all customer feedback.'}
            </p>
          </div>
        )}
      </div>

      {/* Related Products Recommendation */}
      {related.length > 0 && (
        <div className="pt-6 border-t border-slate-200/70">
          <h2 className="text-lg font-black text-slate-900 mb-4">You might also like</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
            {related.slice(0, 5).map((rel) => {
              const relBroken = !rel.image || Boolean(failedImages[rel.image]);
              const relRating = Number(rel.rating || 0);
              return (
                <div
                  key={rel.id}
                  className="group bg-white rounded-2xl border border-slate-200/80 p-3 hover:shadow-md hover:border-brand-600/40 transition-all cursor-pointer flex flex-col justify-between"
                  onClick={() => {
                    navigate(`/product/${rel.id}`);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  <div className="aspect-[4/3] bg-slate-50 rounded-xl mb-2.5 overflow-hidden flex items-center justify-center">
                    {relBroken ? (
                      <ProductPlaceholder label={rel.name} compact className="w-full h-full" />
                    ) : (
                      <img
                        src={rel.image}
                        alt={rel.name}
                        loading="lazy"
                        decoding="async"
                        onError={() => markImageFailed(rel.image)}
                        className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform"
                      />
                    )}
                  </div>
                  <div>
                    <h4 className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-2 mb-1.5">
                      {rel.name}
                    </h4>
                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                      <span className="font-black text-sm text-slate-900 tabular-nums">
                        {formatPrice(rel.price)}
                      </span>
                      {relRating > 0 && Number(rel.review_count || rel.reviews_count || 0) > 0 && (
                        <span className="flex items-center gap-0.5 text-[11px] font-bold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded">
                          <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                          <span>{relRating}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recently Viewed Products */}
      {recentlyViewed.length > 0 && (
        <div className="pt-6 border-t border-slate-200/70">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-black text-slate-900">Recently Viewed</h2>
              <p className="text-xs text-slate-500">Pick up where you left off</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/browse')}
              className="text-xs font-bold text-brand-700 hover:underline cursor-pointer"
            >
              Browse Catalog →
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
            {recentlyViewed.slice(0, 5).map((item) => {
              const rvBroken = !item.image || Boolean(failedImages[item.image]);
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    navigate(`/product/${item.id}`);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="bg-white border border-slate-200/80 rounded-2xl p-3 shadow-2xs hover:shadow-md hover:border-brand-600/40 transition-all cursor-pointer group flex flex-col justify-between"
                >
                  <div className="aspect-[4/3] bg-slate-50 rounded-xl mb-2 flex items-center justify-center p-2 overflow-hidden">
                    {rvBroken ? (
                      <ProductPlaceholder label={item.name} compact className="w-full h-full" />
                    ) : (
                      <img
                        src={item.image}
                        alt={item.name}
                        loading="lazy"
                        decoding="async"
                        onError={() => markImageFailed(item.image)}
                        className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                      />
                    )}
                  </div>
                  <div>
                    <h4 className="font-bold text-xs text-slate-900 truncate mb-1">{item.name}</h4>
                    <div className="font-black text-sm text-slate-900 tabular-nums">
                      {formatPrice(item.price)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Mobile / Tablet (<900px) Sticky Quick-Buy Bar positioned cleanly above .bottom-nav */}
      <div className="fixed bottom-[62px] left-0 right-0 bg-white/95 backdrop-blur border-t border-slate-200 py-2.5 px-4 flex items-center justify-between gap-3 min-[900px]:hidden z-45 shadow-[0_-6px_20px_rgba(0,0,0,0.08)]">
        <div className="min-w-0">
          <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wide">Price</div>
          <div className="text-lg font-black text-slate-900 leading-tight tabular-nums">
            {formatPrice(displayPrice)}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-1 max-w-[230px]">
          {product.stock_qty !== undefined && product.stock_qty <= 0 ? (
            <button
              type="button"
              disabled
              className="w-full bg-slate-200 text-slate-500 font-extrabold text-xs py-3 px-3 rounded-xl cursor-not-allowed text-center"
            >
              Out of Stock
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={addingToCart}
                onClick={() => handleAddToCartAction(product.id, product.name, false)}
                className="flex-1 bg-brand-700 hover:bg-brand-800 text-white font-extrabold text-xs py-3 px-3 rounded-xl flex items-center justify-center gap-1 active:scale-95 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                {addingToCart ? 'Adding...' : 'Add'}
              </button>
              <button
                type="button"
                disabled={addingToCart}
                onClick={() => handleAddToCartAction(product.id, product.name, true)}
                className="flex-1 bg-slate-900 hover:bg-slate-950 text-white font-extrabold text-xs py-3 px-3 rounded-xl flex items-center justify-center active:scale-95 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Buy Now
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useRef, useState, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { catalogAPI } from '../services/api';
import ProductCard from '../components/ProductCard';
import PaginationBar from '../components/PaginationBar';
import {
  PackageSearch,
  CheckCircle2,
  ArrowRight,
  Search,
  Sparkles,
  SlidersHorizontal,
  Tag
} from 'lucide-react';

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
  const idx = Math.abs(hash) % BRAND_PALETTES.length;
  return BRAND_PALETTES[idx];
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

// Brand Avatar with robust logo validation and initial-letter badge fallback
function BrandAvatar({ brand, size = 'md', className = '' }) {
  const [imgFailed, setImgFailed] = useState(!isValidLogoUrl(brand?.logo_url));
  const name = brand?.name || brand?.slug || 'Brand';
  const initial = name.trim().charAt(0).toUpperCase();
  const palette = getBrandPalette(name);

  const sizeClasses = {
    sm: 'w-10 h-10 text-sm',
    md: 'w-14 h-14 sm:w-16 sm:h-16 text-xl sm:text-2xl',
    lg: 'w-20 h-20 sm:w-24 sm:h-24 text-3xl sm:text-4xl'
  }[size] || 'w-14 h-14 text-xl';

  if (!imgFailed && isValidLogoUrl(brand?.logo_url)) {
    return (
      <div className={`relative rounded-2xl overflow-hidden bg-white border border-gray-100 shadow-xs flex items-center justify-center p-2 shrink-0 ${sizeClasses} ${className}`}>
        <img
          src={brand.logo_url}
          alt={name}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl bg-gradient-to-br ${palette} text-white font-black flex items-center justify-center shadow-xs shrink-0 select-none tracking-tight ${sizeClasses} ${className}`}
    >
      {initial}
    </div>
  );
}

export default function BrandPage({ onAddToCart, onToggleWishlist, wishlist = [] }) {
  const location = useLocation();
  const navigate = useNavigate();

  // Parse path: /brands -> directory view; /brands/:slug -> brand products view
  const pathParts = location.pathname.replace(/^\/+/, '').split('/');
  const isSlugView = pathParts.length >= 2 && Boolean(pathParts[1]);
  const rawSlug = isSlugView ? decodeURIComponent(pathParts[1]) : '';

  // Directory View States (/brands)
  const [allBrands, setAllBrands] = useState([]);
  const [brandsLoading, setBrandsLoading] = useState(!isSlugView);
  const [, setBrandsError] = useState(null);
  const [brandSearchQuery, setBrandSearchQuery] = useState('');
  const [brandsPage, setBrandsPage] = useState(1);

  // Brand Products View States (/brands/:slug)
  const [brandProducts, setBrandProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(isSlugView);
  const [, setProductsError] = useState(null);
  const [currentBrandInfo, setCurrentBrandInfo] = useState(null);
  const [productsPage, setProductsPage] = useState(1);

  const isMountedRef = useRef(true);
  const loadedSlugRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // 1. Load All Brands (for directory or for brand metadata lookup)
  const fetchAllBrands = useCallback(async () => {
    try {
      setBrandsLoading(true);
      setBrandsError(null);
      const res = await catalogAPI.getBrands();
      if (!isMountedRef.current) return;
      const list = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      setAllBrands(list);
    } catch (err) {
      if (!isMountedRef.current) return;
      console.error('Error fetching brands list:', err);
      setBrandsError(err.message || 'Unable to load brands directory.');
    } finally {
      if (isMountedRef.current) setBrandsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) fetchAllBrands();
    });
    return () => {
      active = false;
    };
  }, [fetchAllBrands]);

  // 2. Load Products for Brand Slug (/brands/:slug)
  const fetchBrandProducts = useCallback(async (slug) => {
    if (!slug) return;
    loadedSlugRef.current = slug;
    setProductsLoading(true);
    setProductsError(null);
    try {
      const res = await catalogAPI.getBrandProducts(slug);
      if (!isMountedRef.current || loadedSlugRef.current !== slug) return;
      const list = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      setBrandProducts(list);
    } catch (err) {
      if (!isMountedRef.current || loadedSlugRef.current !== slug) return;
      console.error(`Error loading products for brand ${slug}:`, err);
      setProductsError(err.message || 'Unable to load products for this brand.');
    } finally {
      if (isMountedRef.current && loadedSlugRef.current === slug) {
        setProductsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (isSlugView && rawSlug) {
      let active = true;
      Promise.resolve().then(() => {
        if (active) {
          setProductsPage(1);
          fetchBrandProducts(rawSlug);
        }
      });
      return () => {
        active = false;
      };
    }
  }, [isSlugView, rawSlug, fetchBrandProducts]);

  // Derive current brand metadata from loaded brand list or slug
  const derivedBrandInfo = useMemo(() => {
    if (!isSlugView || !rawSlug) return null;
    const match = allBrands.find(
      b => (b.slug && b.slug.toLowerCase() === rawSlug.toLowerCase()) ||
           (b.name && b.name.toLowerCase() === rawSlug.toLowerCase())
    );
    if (match) return match;
    const formattedName = rawSlug
      .split(/[-_ ]+/)
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
    return {
      id: `brand-${rawSlug}`,
      name: formattedName,
      slug: rawSlug,
      logo_url: null
    };
  }, [isSlugView, rawSlug, allBrands]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) setCurrentBrandInfo(derivedBrandInfo);
    });
    return () => {
      active = false;
    };
  }, [derivedBrandInfo]);

  // Filtered brands in directory view
  const filteredBrands = useMemo(() => {
    if (!brandSearchQuery.trim()) return allBrands;
    const q = brandSearchQuery.toLowerCase().trim();
    return allBrands.filter(b =>
      (b.name && b.name.toLowerCase().includes(q)) ||
      (b.slug && b.slug.toLowerCase().includes(q))
    );
  }, [allBrands, brandSearchQuery]);

  const PRODUCTS_PAGE_SIZE = 12;
  const BRANDS_PAGE_SIZE = 24;
  const totalProductPages = Math.max(1, Math.ceil(brandProducts.length / PRODUCTS_PAGE_SIZE));
  const safeProductsPage = Math.min(productsPage, totalProductPages);
  const paginatedBrandProducts = useMemo(
    () => brandProducts.slice((safeProductsPage - 1) * PRODUCTS_PAGE_SIZE, safeProductsPage * PRODUCTS_PAGE_SIZE),
    [brandProducts, safeProductsPage]
  );

  const totalBrandsPages = Math.max(1, Math.ceil(filteredBrands.length / BRANDS_PAGE_SIZE));
  const safeBrandsPage = Math.min(brandsPage, totalBrandsPages);
  const paginatedBrands = useMemo(
    () => filteredBrands.slice((safeBrandsPage - 1) * BRANDS_PAGE_SIZE, safeBrandsPage * BRANDS_PAGE_SIZE),
    [filteredBrands, safeBrandsPage]
  );

  // =========================================================================
  // VIEW 1: BRAND PRODUCTS STORE (/brands/:slug)
  // =========================================================================
  if (isSlugView) {
    const brandDisplayName = currentBrandInfo?.name || rawSlug;

    return (
      <div className="w-full space-y-6 animate-fade-in pb-12">
        {/* Brand Banner Card */}
        <div className="bg-white rounded-3xl border border-gray-200/90 p-5 sm:p-7 shadow-xs relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-50/50 rounded-full blur-3xl -z-10 translate-x-1/3 -translate-y-1/3 pointer-events-none" />

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4 sm:gap-5">
              <BrandAvatar brand={currentBrandInfo} size="lg" />
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Verified Brand Partner
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  {brandDisplayName}
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 mt-1">
                  {productsLoading
                    ? 'Loading authentic catalog products...'
                    : `${brandProducts.length} verified ${brandProducts.length === 1 ? 'item' : 'items'} available from local kiranas`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => navigate(`/browse?brand=${encodeURIComponent(brandDisplayName)}`)}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-brand-green font-bold text-xs border border-emerald-200/60 transition cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Filter in Browse</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/brands')}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs transition cursor-pointer"
              >
                <span>All Brands</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Product Grid or Skeletons or Empty State */}
        {productsLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-2xl border border-gray-100 p-3 flex flex-col justify-between animate-pulse min-h-[260px]"
              >
                <div className="w-full aspect-square bg-gray-100 rounded-xl mb-3" />
                <div className="space-y-2">
                  <div className="h-3.5 bg-gray-100 rounded w-4/5" />
                  <div className="h-3 bg-gray-100 rounded w-2/5" />
                  <div className="h-8 bg-gray-100 rounded-xl mt-3" />
                </div>
              </div>
            ))}
          </div>
        ) : brandProducts.length > 0 ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3 sm:gap-4">
              {paginatedBrandProducts.map(product => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onAddToCart={onAddToCart}
                  onToggleWishlist={onToggleWishlist}
                  wishlist={wishlist}
                />
              ))}
            </div>
            <PaginationBar
              page={safeProductsPage}
              totalPages={totalProductPages}
              totalItems={brandProducts.length}
              pageSize={PRODUCTS_PAGE_SIZE}
              onPageChange={setProductsPage}
              itemLabel="products"
            />
          </>
        ) : (
          /* Empty / Unknown Brand State (Safe fallback per requirements) */
          <div className="bg-white rounded-3xl border border-gray-200/90 p-8 sm:p-12 text-center shadow-xs">
            <div className="w-16 h-16 rounded-full bg-emerald-50 text-brand-green flex items-center justify-center mx-auto mb-4 border border-emerald-100">
              <PackageSearch className="w-8 h-8" />
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-gray-900">
              No products found for &ldquo;{brandDisplayName}&rdquo;
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto mt-2 leading-relaxed">
              There are currently no active listings under this brand name in your selected area. Our partner stores regularly replenish stock.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
              <button
                type="button"
                onClick={() => navigate('/browse')}
                className="px-5 py-2.5 rounded-xl bg-brand-green hover:bg-emerald-700 text-white font-extrabold text-xs shadow-sm transition cursor-pointer"
              >
                Browse All Products
              </button>
              <button
                type="button"
                onClick={() => navigate('/brands')}
                className="px-5 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-xs transition cursor-pointer"
              >
                Explore Other Brands
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: ALL BRANDS DIRECTORY (/brands)
  // =========================================================================
  return (
    <div className="w-full space-y-6 animate-fade-in pb-12">
      {/* Directory Header Banner */}
      <div className="bg-white rounded-3xl border border-gray-200/90 p-5 sm:p-7 shadow-xs relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              Verified Brand Partners
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Explore Popular Brands
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Shop directly by your favourite FMCG, dairy, and grocery brands across local stores
            </p>
          </div>

          {/* Search within Brands */}
          <div className="relative w-full md:w-72">
            <label htmlFor="brand-search-input" className="sr-only">Search brands</label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              id="brand-search-input"
              name="brand_search"
              type="search"
              placeholder="Search brands..."
              value={brandSearchQuery}
              onChange={(e) => {
                setBrandSearchQuery(e.target.value);
                setBrandsPage(1);
              }}
              className="w-full h-10 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:bg-white focus:border-brand-700 focus:outline-none transition"
            />
          </div>
        </div>
      </div>

      {/* Brand Grid or Skeletons */}
      {brandsLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-3.5 sm:gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border border-gray-100 p-4 flex flex-col items-center text-center animate-pulse"
            >
              <div className="w-16 h-16 rounded-full bg-gray-100 mb-3" />
              <div className="h-4 bg-gray-100 rounded w-3/4 mb-2" />
              <div className="h-3 bg-gray-100 rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : filteredBrands.length > 0 ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-3.5 sm:gap-4">
            {paginatedBrands.map(brand => {
              const displayName = brand.name || brand.slug || 'Brand';
              const brandSlug = brand.slug || displayName.toLowerCase();

              return (
                <div
                  key={brand.id || brandSlug}
                  onClick={() => navigate(`/brands/${encodeURIComponent(brandSlug)}`)}
                  className="group bg-white rounded-2xl border border-gray-200/80 hover:border-emerald-500/60 p-4 sm:p-5 flex flex-col items-center text-center shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer relative"
                >
                  <div className="mb-3 group-hover:scale-105 transition-transform duration-300">
                    <BrandAvatar brand={brand} size="md" />
                  </div>
                  <h3 className="text-sm font-black text-gray-900 group-hover:text-brand-green transition truncate w-full">
                    {displayName}
                  </h3>
                  <span className="text-[11px] font-bold text-gray-400 mt-0.5">
                    Verified Brand
                  </span>

                  <div className="mt-4 pt-3 border-t border-gray-100 w-full flex items-center justify-between text-[11px] font-extrabold text-brand-green">
                    <span>View Store</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              );
            })}
          </div>
          <PaginationBar
            page={safeBrandsPage}
            totalPages={totalBrandsPages}
            totalItems={filteredBrands.length}
            pageSize={BRANDS_PAGE_SIZE}
            onPageChange={setBrandsPage}
            itemLabel="brands"
          />
        </>
      ) : (
        /* Empty Search or Empty Brands */
        <div className="bg-white rounded-3xl border border-gray-200/90 p-8 text-center shadow-xs">
          <Tag className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-gray-800">
            {brandSearchQuery ? `No brands matching "${brandSearchQuery}"` : 'No brands currently registered'}
          </h3>
          <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
            Try searching with a different keyword or explore all categories in our browse section.
          </p>
          <button
            type="button"
            onClick={() => {
              if (brandSearchQuery) setBrandSearchQuery('');
              else navigate('/browse');
            }}
            className="mt-4 px-4 py-2 bg-brand-green text-white font-bold text-xs rounded-xl shadow-xs hover:bg-emerald-700 transition cursor-pointer"
          >
            {brandSearchQuery ? 'Clear Search' : 'Browse All Products'}
          </button>
        </div>
      )}
    </div>
  );
}


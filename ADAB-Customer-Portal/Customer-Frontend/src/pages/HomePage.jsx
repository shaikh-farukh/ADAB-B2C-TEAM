import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/api';
import { catalogAPI } from '../services/api';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { getCategoryImage } from '../utils/categoryHelper';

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

  const themes = [
    {
      id: 'vegetables',
      match: ['veg', 'produce', 'sabji', 'fresh', 'farm', 'fruit'],
      gradient: 'from-emerald-50 via-green-50 to-emerald-100/70',
      border: 'border-emerald-200/80 hover:border-emerald-500',
      svg: (
        <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="#18753C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2a9 9 0 0 1 9 9c0 3.6-2.1 6.7-5.2 8.1L12 22l-3.8-2.9C5.1 17.7 3 14.6 3 11a9 9 0 0 1 9-9z"/>
          <path d="M12 2v6" stroke="#10B981"/>
          <path d="M9 5c1 1.5 2 2 3 2s2-.5 3-2" stroke="#10B981"/>
        </svg>
      )
    },
    {
      id: 'dairy',
      match: ['dairy', 'milk', 'egg', 'paneer', 'butter', 'dahi'],
      gradient: 'from-sky-50 via-blue-50 to-indigo-100/70',
      border: 'border-sky-200/80 hover:border-sky-500',
      svg: (
        <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="#0284C7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 2h8v4H8z"/>
          <path d="M6 6h12l1 15a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1L6 6z"/>
          <path d="M9 11a3 3 0 0 0 6 0" stroke="#38BDF8"/>
        </svg>
      )
    },
    {
      id: 'staples',
      match: ['staple', 'atta', 'rice', 'dal', 'grain', 'flour', 'cereal'],
      gradient: 'from-amber-50 via-yellow-50 to-orange-100/70',
      border: 'border-amber-200/80 hover:border-amber-500',
      svg: (
        <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="#D97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 22l10-10 10 10H2z"/>
          <path d="M12 2a5 5 0 0 1 5 5v5H7V7a5 5 0 0 1 5-5z" stroke="#F59E0B"/>
          <path d="M12 7v5" stroke="#F59E0B"/>
        </svg>
      )
    },
    {
      id: 'oils',
      match: ['oil', 'ghee', 'masala', 'spice', 'cooking'],
      gradient: 'from-orange-50 via-amber-50 to-yellow-100/70',
      border: 'border-orange-200/80 hover:border-orange-500',
      svg: (
        <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="#EA580C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7z"/>
          <circle cx="12" cy="9" r="2.5" fill="#FB923C" stroke="none"/>
        </svg>
      )
    },
    {
      id: 'snacks',
      match: ['snack', 'biscuit', 'chips', 'munch', 'namkeen', 'balaji', 'kurkure'],
      gradient: 'from-rose-50 via-pink-50 to-orange-100/70',
      border: 'border-rose-200/80 hover:border-rose-500',
      svg: (
        <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="#E11D48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="3" width="16" height="18" rx="3"/>
          <path d="M8 8h8M8 12h8M8 16h5" stroke="#FB7185"/>
        </svg>
      )
    },
    {
      id: 'bakery',
      match: ['bakery', 'bread', 'cake', 'toast', 'bun', 'cookie'],
      gradient: 'from-amber-50/90 via-stone-50 to-amber-100/70',
      border: 'border-amber-200/80 hover:border-amber-500',
      svg: (
        <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="#B45309" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="12" cy="12" rx="9" ry="6"/>
          <path d="M7 11c1-1 3-1 5 0s4 1 5 0" stroke="#FBBF24"/>
        </svg>
      )
    },
    {
      id: 'beverages',
      match: ['drink', 'beverage', 'juice', 'tea', 'coffee', 'cold', 'soda'],
      gradient: 'from-teal-50 via-cyan-50 to-emerald-100/70',
      border: 'border-teal-200/80 hover:border-teal-500',
      svg: (
        <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="#0D9488" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 8h1a4 4 0 1 1 0 8h-1"/>
          <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/>
          <line x1="6" y1="2" x2="6" y2="4"/>
          <line x1="10" y1="2" x2="10" y2="4"/>
          <line x1="14" y1="2" x2="14" y2="4"/>
        </svg>
      )
    },
    {
      id: 'personal',
      match: ['care', 'clean', 'household', 'soap', 'shampoo', 'hygiene', 'detergent', 'baby', 'meat', 'seafood'],
      gradient: 'from-purple-50 via-indigo-50 to-pink-100/70',
      border: 'border-purple-200/80 hover:border-purple-500',
      svg: (
        <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
        </svg>
      )
    }
  ];

  const catNameLower = (cat.name || '').toLowerCase();
  const theme = themes.find(t => t.match.some(m => catNameLower.includes(m))) || themes[index % themes.length];

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative shrink-0 w-28 sm:w-32 md:w-auto flex flex-col items-center justify-center p-3 sm:p-4 rounded-2xl bg-gradient-to-b ${theme.gradient} border ${theme.border} shadow-2xs hover:shadow-lg hover:-translate-y-1 transition-all duration-200 text-center cursor-pointer overflow-hidden`}
    >
      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/95 shadow-2xs border border-white/60 flex items-center justify-center my-1 group-hover:scale-110 transition-transform duration-300 overflow-hidden">
        {showImage ? (
          <img
            src={catImage}
            alt={cat.name}
            onError={() => setFailedImageUrl(catImage)}
            className="w-full h-full object-cover"
          />
        ) : (
          theme.svg
        )}
      </div>

      <div className="w-full text-center mt-2">
        <div className="font-extrabold text-xs sm:text-[13px] text-gray-900 group-hover:text-[#18753C] line-clamp-2 leading-tight transition-colors">
          {cat.name}
        </div>
      </div>
    </button>
  );
}

/* =========================================================================
   2. HOME PRODUCT CARD (Local MinIO Fallback - Zero Random Stock Photos)
   ========================================================================= */
function HomeProductCard({ product, onAddToCart, onToggleWishlist, wishlist, badge = null, onNavigate }) {
  const [imgFailed, setImgFailed] = useState(!product.image);
  const isOutOfStock = product.stock_qty !== undefined && product.stock_qty <= 0;
  const isLowStock = product.stock_qty !== undefined && product.stock_qty > 0 && product.stock_qty <= 8;
  const discount = product.mrp > product.price
    ? Math.round(((product.mrp - product.price) / product.mrp) * 100)
    : (product.discount || 0);
  const isWishlisted = Boolean(wishlist?.includes(product.id));

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-[0_2px_12px_-4px_rgba(0,0,0,0.06)] hover:shadow-xl hover:border-[#18753C]/35 transition-all duration-200 flex flex-col justify-between overflow-hidden group">
      {/* Product Image Stage */}
      <div
        onClick={() => onNavigate(`product/${product.id}`)}
        className="relative aspect-[4/3] bg-[#F8FAFC] flex items-center justify-center p-2.5 sm:p-3 cursor-pointer overflow-hidden"
      >
        {!imgFailed && product.image ? (
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className={`w-full h-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-300 ${
              isOutOfStock ? 'opacity-40 grayscale' : ''
            }`}
          />
        ) : (
          /* Attractive ADAB Branded Placeholder (Zero random stock photos) */
          <div className="w-full h-full rounded-xl bg-gradient-to-br from-emerald-50/90 via-slate-50 to-green-50/70 border border-emerald-100/60 flex flex-col items-center justify-center p-3 relative group-hover:scale-102 transition-transform">
            <div className="absolute top-1.5 left-2 text-[8px] font-black text-emerald-700/60 uppercase tracking-widest">
              ADAB
            </div>
            <div className="w-11 h-11 rounded-2xl bg-white shadow-2xs border border-emerald-100/80 flex items-center justify-center text-[#18753C] mb-1">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
                <line x1="3" y1="6" x2="21" y2="6"/>
                <path d="M16 10a4 4 0 0 1-8 0"/>
              </svg>
            </div>
            <span className="text-[10px] font-extrabold text-emerald-950 truncate max-w-[100px] text-center">
              {product.name}
            </span>
            <span className="text-[8px] font-bold text-emerald-700 bg-white/90 px-1.5 py-0.5 rounded-full mt-1 border border-emerald-100">
              Kirana Fresh
            </span>
          </div>
        )}

        {/* Badges Overlay */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 z-10 pointer-events-none">
          {discount > 0 && !isOutOfStock && (
            <span className="bg-[#F26E21] text-white text-[10px] font-black px-2 py-0.5 rounded shadow-xs tracking-wide">
              {discount}% OFF
            </span>
          )}
          {badge && !isOutOfStock && (
            <span className="bg-emerald-700 text-white text-[9px] font-black px-1.5 py-0.5 rounded shadow-xs uppercase tracking-wide">
              {badge}
            </span>
          )}
          {isOutOfStock && (
            <span className="bg-gray-900 text-white text-[9px] font-black px-2 py-0.5 rounded shadow-xs tracking-wider">
              OUT OF STOCK
            </span>
          )}
        </div>

        {/* Wishlist Heart Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (onToggleWishlist) onToggleWishlist(product.id);
          }}
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm border border-gray-100 shadow-xs flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-white transition-all cursor-pointer z-10 active:scale-90"
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
        >
          <i className={`text-xs ${isWishlisted ? 'fa-solid fa-heart text-red-500' : 'fa-regular fa-heart'}`}></i>
        </button>
      </div>

      {/* Product Content */}
      <div className="p-2.5 sm:p-3.5 flex flex-col justify-between flex-1">
        <div>
          {/* Seller Attribution */}
          <span
            onClick={(e) => {
              e.stopPropagation();
              if (product.store_id || product.storeId) {
                onNavigate(`stores?store_id=${product.store_id || product.storeId}`);
              }
            }}
            className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#18753C] bg-emerald-50 border border-emerald-100 hover:bg-emerald-100 px-2 py-0.5 rounded-md mb-1.5 transition-colors cursor-pointer max-w-full"
          >
            <i className="fa-solid fa-store text-[9px] text-emerald-600 shrink-0"></i>
            <span className="truncate">{product.sellerName || 'Verified Shop'}</span>
          </span>

          {/* Title */}
          <h4
            onClick={() => onNavigate(`product/${product.id}`)}
            className="font-bold text-xs sm:text-[13px] leading-snug line-clamp-2 min-h-[2.3rem] text-gray-900 hover:text-[#18753C] cursor-pointer transition-colors capitalize"
          >
            {product.name}
          </h4>

          {/* Rating & Stock */}
          <div className="flex items-center justify-between gap-1.5 mt-1.5">
            <div className="flex items-center gap-1 text-[11px] font-bold text-gray-700 bg-amber-50/80 border border-amber-200/60 px-1.5 py-0.5 rounded-md">
              <i className="fa-solid fa-star text-amber-500 text-[9px]"></i>
              <span>{product.rating ? parseFloat(product.rating).toFixed(1) : '4.5'}</span>
              <span className="text-gray-400 font-normal">({product.reviews || 0})</span>
            </div>
            {isLowStock && (
              <span className="text-[9px] font-black text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                Only {product.stock_qty} left
              </span>
            )}
          </div>
        </div>

        {/* Pricing and Action */}
        <div className="mt-2.5 sm:mt-3 pt-2 border-t border-gray-100 flex items-center justify-between gap-1.5 sm:gap-2">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1 sm:gap-1.5">
              <span className="font-black text-sm sm:text-base text-gray-900">₹{product.price}</span>
              {product.mrp > product.price && (
                <span className="text-[10px] sm:text-[11px] text-gray-400 line-through">₹{product.mrp}</span>
              )}
            </div>
            {product.mrp > product.price && (
              <div className="text-[9px] font-black text-[#18753C]">
                Save ₹{product.mrp - product.price}
              </div>
            )}
          </div>

          {/* Add Button */}
          {isOutOfStock ? (
            <button
              type="button"
              disabled
              className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-gray-100 text-gray-400 font-black text-xs cursor-not-allowed shrink-0"
            >
              OUT
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (onAddToCart) onAddToCart(product.id, product.name);
              }}
              className="px-2.5 sm:px-3.5 py-1.5 rounded-xl border-2 border-[#18753C] bg-white text-[#18753C] hover:bg-[#18753C] hover:text-white active:scale-95 font-black text-[11px] sm:text-xs transition-all shadow-2xs flex items-center gap-1 cursor-pointer shrink-0"
            >
              <i className="fa-solid fa-plus text-[9px]"></i>
              <span>ADD</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   3. HOME STORE CARD (Local MinIO Fallback - Zero Random Stock Photos)
   ========================================================================= */
function HomeStoreCard({ shop, onNavigate }) {
  const [imgFailed, setImgFailed] = useState(!shop.image);
  const initials = (shop.name || 'Store')
    .split(' ')
    .map(w => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div
      onClick={() => onNavigate(`browse?storeId=${shop.id}&storeName=${encodeURIComponent(shop.name || '')}`)}
      className="group bg-white rounded-2xl border border-gray-100 shadow-[0_2px_12px_-4px_rgba(0,0,0,0.06)] hover:shadow-xl hover:border-emerald-300 transition-all duration-200 overflow-hidden cursor-pointer flex flex-col sm:flex-row"
    >
      {/* Store Image or Branded Monogram Fallback */}
      <div className="sm:w-40 h-36 sm:h-auto bg-gradient-to-br from-emerald-800 via-[#18753C] to-teal-900 relative shrink-0 overflow-hidden flex items-center justify-center">
        {!imgFailed && shop.image ? (
          <img
            src={shop.image}
            alt={shop.name}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          /* Attractive Branded Storefront Fallback */
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-white relative">
            <div className="absolute inset-0 bg-black/10"></div>
            <div className="relative z-10 w-13 h-13 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center font-black text-lg text-white shadow-md group-hover:scale-110 transition-transform">
              {initials}
            </div>
            <span className="relative z-10 text-[10px] font-extrabold text-emerald-100 uppercase tracking-wider mt-2">
              Verified Kirana
            </span>
          </div>
        )}

        {/* Rating Floating Badge */}
        <div className="absolute top-2.5 left-2.5 bg-white/95 backdrop-blur-sm px-2.5 py-0.5 rounded-full text-[10px] font-black text-gray-900 flex items-center gap-1 shadow-xs z-10">
          <i className="fa-solid fa-star text-amber-400 text-[9px]"></i>
          <span>{shop.rating || '4.8'}</span>
        </div>
      </div>

      {/* Store Info */}
      <div className="p-4 flex flex-col justify-between flex-1">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[9px] font-black tracking-wider uppercase text-emerald-800 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-full inline-flex items-center gap-1 mb-1.5">
                <i className="fa-solid fa-circle-check text-emerald-600"></i> Verified Merchant
              </span>
              <h3 className="font-black text-sm text-gray-900 group-hover:text-[#18753C] transition-colors leading-tight">
                {shop.name}
              </h3>
            </div>
            <span className="text-[10px] font-bold text-gray-600 bg-gray-50 border border-gray-100 px-2 py-0.5 rounded-lg shrink-0">
              {shop.distance || '1.2 km'}
            </span>
          </div>

          <p className="text-[11px] text-gray-500 font-medium mt-1 line-clamp-1">
            {(Array.isArray(shop.tags) && shop.tags.length > 0
              ? shop.tags.join(' • ')
              : 'Fresh Groceries • Kirana Rates • Daily Essentials')} · {shop.area || 'Neighborhood'}
          </p>
        </div>

        <div className="mt-3.5 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-gray-600">
            <i className="fa-solid fa-truck-fast text-emerald-600"></i>
            <span>15–30 min delivery</span>
          </div>
          <span className="text-[11px] font-extrabold text-[#18753C] group-hover:translate-x-1 transition-transform flex items-center gap-1">
            <span>Shop Store</span>
            <i className="fa-solid fa-arrow-right text-[9px]"></i>
          </span>
        </div>
      </div>
    </div>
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

  return (
    <div className="pt-1 sm:pt-2 pb-3 md:pb-2 space-y-5 sm:space-y-7">
      {/* ========================================================
          0. ADMIN MARKETING BANNERS (Cloudinary CDN Powered)
      ======================================================== */}
      {banners && banners.length > 0 && (
        <div
          className="relative rounded-2xl md:rounded-3xl overflow-hidden shadow-xs border border-gray-100 bg-gray-900 group"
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
                deltaX < 0 ? (prev + 1) % banners.length : (prev === 0 ? banners.length - 1 : prev - 1)
              );
            }
          }}
        >
          <div className="relative h-40 sm:h-52 md:h-64 lg:h-72 w-full overflow-hidden">
            {banners.map((banner, idx) => {
              const isActive = idx === activeBannerIdx;
              const hasImage = Boolean(banner.image_url);
              return (
                <div
                  key={banner.id || idx}
                  className={`absolute inset-0 transition-opacity duration-700 ease-in-out cursor-pointer ${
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
                      alt={banner.title || 'Special Promotion'}
                      className="w-full h-full object-cover object-center transform scale-100 group-hover:scale-105 transition-transform duration-700"
                      onError={(e) => {
                        e.target.style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="w-full h-full bg-linear-to-r from-emerald-800 via-teal-800 to-green-900" />
                  )}

                  {/* Gradient Scrim for readable text */}
                  <div className="absolute inset-0 bg-linear-to-t md:bg-linear-to-r from-black/85 via-black/45 to-transparent flex items-center">
                    <div className="p-4 sm:p-6 md:p-10 max-w-xl text-white">
                      <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-[11px] font-bold tracking-wide uppercase bg-emerald-500/90 text-white backdrop-blur-xs mb-2 sm:mb-3 shadow-xs">
                        <i className="fa-solid fa-sparkles text-[10px]" />
                        {banner.badge || 'Admin Spotlight'}
                      </span>
                      <h2 className="text-lg sm:text-2xl md:text-3xl font-extrabold tracking-tight leading-tight line-clamp-2">
                        {banner.title}
                      </h2>
                      {banner.subtitle && (
                        <p className="mt-1 sm:mt-2 text-xs sm:text-sm text-gray-200 font-medium line-clamp-2 max-w-md">
                          {banner.subtitle}
                        </p>
                      )}
                      <div className="mt-3 sm:mt-4 flex items-center gap-3">
                        <span className="inline-flex items-center gap-2 bg-white text-gray-950 font-bold text-xs sm:text-sm px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl shadow-md hover:bg-emerald-50 transition">
                          Shop Now
                          <i className="fa-solid fa-arrow-right text-[11px]" />
                        </span>
                        {banner.target_screen && (
                          <span className="text-[11px] text-gray-300 font-medium hidden sm:inline-block capitalize">
                            Direct to {banner.target_screen}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Carousel Navigation Arrows */}
          {banners.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveBannerIdx((prev) => (prev === 0 ? banners.length - 1 : prev - 1));
                }}
                className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/40 hover:bg-black/70 text-white items-center justify-center backdrop-blur-xs transition shadow-md opacity-0 group-hover:opacity-100"
                aria-label="Previous Banner"
              >
                <i className="fa-solid fa-chevron-left text-xs" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveBannerIdx((prev) => (prev + 1) % banners.length);
                }}
                className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/40 hover:bg-black/70 text-white items-center justify-center backdrop-blur-xs transition shadow-md opacity-0 group-hover:opacity-100"
                aria-label="Next Banner"
              >
                <i className="fa-solid fa-chevron-right text-xs" />
              </button>

              {/* Dots Indicators */}
              <div className="absolute bottom-3 right-5 z-20 flex items-center gap-1.5 bg-black/40 px-2.5 py-1 rounded-full backdrop-blur-xs">
                {banners.map((_, dotIdx) => (
                  <button
                    key={dotIdx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveBannerIdx(dotIdx);
                    }}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      dotIdx === activeBannerIdx ? 'w-5 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/80'
                    }`}
                    aria-label={`Go to slide ${dotIdx + 1}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* ========================================================
          1. 4-PILL E-COMMERCE TRUST & VALUE STRIP (Amazon/Blinkit)
      ======================================================== */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="bg-white rounded-2xl p-2.5 sm:p-3.5 border border-gray-100 shadow-xs flex items-center gap-2 sm:gap-3.5 hover:border-emerald-200 transition">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 text-[#18753C] flex items-center justify-center text-xs sm:text-base shrink-0">
            <i className="fa-solid fa-truck-fast"></i>
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-black text-gray-900 leading-tight truncate">14–45 Min Delivery</div>
            <div className="text-[9.5px] sm:text-[10px] text-gray-500 font-medium truncate">{cityName ? `Express in ${cityName}` : 'Express to your door'}</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-2.5 sm:p-3.5 border border-gray-100 shadow-xs flex items-center gap-2 sm:gap-3.5 hover:border-emerald-200 transition">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-orange-50 text-[#F26E21] flex items-center justify-center text-xs sm:text-base shrink-0">
            <i className="fa-solid fa-tag"></i>
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-black text-gray-900 leading-tight truncate">Kirana Store Rates</div>
            <div className="text-[9.5px] sm:text-[10px] text-gray-500 font-medium truncate">Zero price markups</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-2.5 sm:p-3.5 border border-gray-100 shadow-xs flex items-center gap-2 sm:gap-3.5 hover:border-emerald-200 transition">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-xs sm:text-base shrink-0">
            <i className="fa-solid fa-shield-check"></i>
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-black text-gray-900 leading-tight truncate">Quality Assured</div>
            <div className="text-[9.5px] sm:text-[10px] text-gray-500 font-medium truncate">Fresh daily batches</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-2.5 sm:p-3.5 border border-gray-100 shadow-xs flex items-center gap-2 sm:gap-3.5 hover:border-emerald-200 transition">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center text-xs sm:text-base shrink-0">
            <i className="fa-solid fa-coins"></i>
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-black text-gray-900 leading-tight truncate">Reward Coins</div>
            <div className="text-[9.5px] sm:text-[10px] text-gray-500 font-medium truncate">Save on every order</div>
          </div>
        </div>
      </div>

      {/* ========================================================
          2. LIVE NEIGHBORHOOD STORIES ("Live in your zone")
          Preserved for Store & Filter Parity Tests
      ======================================================== */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-gray-500">Live in your zone</span>
            <span className="text-xs text-gray-400 font-medium hidden sm:inline">· Verified shops ready to dispatch</span>
          </div>
          <span className="tag-live">
            <i className="fa-solid fa-circle mr-1 text-[7px]"></i> OPEN NOW
          </span>
        </div>
        {storesLoading && stores.length === 0 ? (
          <div className="flex gap-3 overflow-x-auto hide-scroll pb-1">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex flex-col items-center gap-1.5 shrink-0">
                <div className="w-14 h-14 rounded-full bg-gray-200 animate-pulse"></div>
                <div className="w-10 h-2.5 bg-gray-200 rounded animate-pulse"></div>
              </div>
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
              className="px-3 py-1.5 bg-white border border-red-200 rounded-xl font-bold text-red-800 hover:bg-red-100 transition inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            >
              <RefreshCw className={`w-3 h-3 ${storesLoading ? 'animate-spin' : ''}`} /> Retry
            </button>
          </div>
        ) : stores.length > 0 ? (
          <div className="flex gap-3 overflow-x-auto hide-scroll pb-1">
            {stores.slice(0, 20).map((shop, i) => {
              const colors = ['bg-emerald-600', 'bg-blue-600', 'bg-orange-500', 'bg-cyan-600', 'bg-purple-600'];
              const initial = (shop.name || 'Store').substring(0, 2).toUpperCase();
              return (
                <button
                  key={shop.id || i}
                  onClick={() => go('stores', { storeId: shop.id, store: shop, storeName: shop.name })}
                  className="flex flex-col items-center gap-1.5 shrink-0 group cursor-pointer"
                >
                  <div className="story-ring">
                    <div className={`w-14 h-14 rounded-full ${colors[i % 5]} text-white font-extrabold flex items-center justify-center text-sm shadow-md group-hover:scale-105 transition-transform`}>
                      {initial}
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-gray-800 truncate max-w-[68px]">
                    {(shop.name || '').split(' ')[0]}
                  </span>
                </button>
              );
            })}
            <button
              onClick={() => go('stores', { storeId: null, store: null })}
              className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer group"
            >
              <div className="w-14 h-14 rounded-full bg-gray-100 border-2 border-dashed border-gray-300 group-hover:border-emerald-500 text-gray-500 group-hover:text-emerald-700 font-bold flex items-center justify-center text-xs transition-colors">
                <i className="fa-solid fa-plus text-base"></i>
              </div>
              <span className="text-[11px] font-bold text-gray-600 group-hover:text-emerald-700 transition-colors">
                {`${stores.length} Shops`}
              </span>
            </button>
          </div>
        ) : (
          <div className="py-3 px-4 text-xs text-gray-400 font-medium bg-gray-50/70 rounded-2xl border border-dashed border-gray-200 text-center">
            No verified shops currently active in this zone.
          </div>
        )}
      </div>

      {/* ========================================================
          3. ACTIVE ORDER BANNER / STORE HIGHLIGHT
      ======================================================== */}
      {ordersLoaded && latestOrder && ['PLACED', 'CONFIRMED', 'ACCEPTED', 'PREPARING', 'PACKED', 'DISPATCHED', 'OUT_FOR_DELIVERY', 'IN_TRANSIT'].includes(latestOrder.order_status?.toUpperCase()) ? (
        <div
          onClick={() => go('track')}
          className="cursor-pointer text-white rounded-2xl p-4 flex items-center gap-3.5 shadow-lg shadow-emerald-700/20 hover:scale-[1.01] transition-all"
          style={{ background: 'linear-gradient(135deg, #064E3B 0%, #047857 50%, #059669 100%)', color: '#ffffff' }}
        >
          <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center text-xl shrink-0">
            <i className="fa-solid fa-motorcycle animate-bounce"></i>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full" style={{ background: '#10B981', color: '#ffffff', border: '1px solid #34D399' }}>
                {latestOrder.order_status === 'PLACED' ? 'ON THE WAY' : latestOrder.order_status}
              </span>
              <span className="text-xs text-emerald-100">
                Order #{latestOrder.order_number || (latestOrder.id && latestOrder.id.slice(0, 8))}
              </span>
            </div>
            <div className="font-extrabold text-sm mt-0.5 truncate text-white">
              Arriving in ~{latestOrder.eta_minutes || 18} min · {latestOrder.seller_orders?.[0]?.store_name || stores[0]?.name || 'Local Store'}
            </div>
          </div>
          <span className="px-3.5 py-1.5 rounded-xl bg-white text-emerald-800 font-extrabold text-xs shrink-0 shadow-sm flex items-center gap-1">
            Track <i className="fa-solid fa-arrow-right text-[10px]"></i>
          </span>
        </div>
      ) : storesLoaded && !storesError && stores.length > 0 ? (
        <div
          onClick={() => go('stores', { storeId: stores[0].id, store: stores[0] })}
          className="cursor-pointer text-white rounded-2xl p-4 flex items-center gap-3.5 shadow-lg shadow-emerald-700/20 hover:scale-[1.01] transition-all"
          style={{ background: 'linear-gradient(135deg, #064E3B 0%, #047857 50%, #059669 100%)', color: '#ffffff' }}
        >
          <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center text-xl shrink-0">
            <i className="fa-solid fa-shop"></i>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="text-[10px] font-extrabold px-2.5 py-1 rounded-full flex items-center gap-1 shadow-sm"
                style={{ background: '#10B981', color: '#ffffff', border: '1px solid #34D399' }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
                OPEN NOW
              </span>
              <span className="text-xs text-emerald-100 font-semibold">{stores[0].area}</span>
            </div>
            <div className="font-extrabold text-sm mt-0.5 truncate text-white">
              Order fresh daily essentials directly from {stores[0].name}
            </div>
          </div>
          <span className="px-3.5 py-1.5 rounded-xl bg-white text-emerald-800 font-extrabold text-xs shrink-0 shadow-sm flex items-center gap-1">
            Shop Now <i className="fa-solid fa-arrow-right text-[10px]"></i>
          </span>
        </div>
      ) : null}

      {/* ========================================================
          4. PROMOTIONAL CAMPAIGNS & LIVE COUPONS (Flipkart / Blinkit)
      ======================================================== */}
      {dealsLoading && coupons.length === 0 && promotions.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-32 bg-gray-200 rounded-2xl animate-pulse"></div>
          ))}
        </div>
      ) : dealsError && coupons.length === 0 && promotions.length === 0 ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs text-red-700">
          <span className="flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" /> {dealsError}
          </span>
          <button
            type="button"
            disabled={dealsLoading}
            onClick={() => loadDeals(true)}
            className="px-3 py-1.5 bg-white border border-red-200 rounded-xl font-bold text-red-800 hover:bg-red-100 transition inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
          >
            <RefreshCw className={`w-3 h-3 ${dealsLoading ? 'animate-spin' : ''}`} /> Retry
          </button>
        </div>
      ) : (coupons.length > 0 || promotions.length > 0) ? (
        <div>
          <div className="flex justify-between items-center mb-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse"></span>
              <h2 className="section-title">Deals & Offers</h2>
              <span className="text-xs text-gray-500 font-medium hidden sm:inline">· Verified instant savings</span>
            </div>
            <button
              type="button"
              onClick={() => go('offers')}
              className="text-brand-green text-xs font-extrabold hover:underline cursor-pointer flex items-center gap-1"
            >
              <span>View all offers</span>
              <span>→</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {coupons.length > 0 ? (
              coupons.slice(0, 3).map((cp, idx) => {
                const bannerGradients = [
                  'from-amber-500 via-orange-500 to-rose-600',
                  'from-indigo-600 via-purple-600 to-pink-600',
                  'from-emerald-700 via-teal-600 to-emerald-800'
                ];
                const grad = bannerGradients[idx % bannerGradients.length];
                const discountText = cp.discount_type === 'PERCENTAGE'
                  ? `${parseInt(cp.discount_value)}% OFF`
                  : `Flat ₹${parseInt(cp.discount_value)} OFF`;

                return (
                  <div
                    key={cp.code || idx}
                    className={`rounded-2xl bg-gradient-to-br ${grad} p-4 sm:p-5 text-white shadow-sm flex flex-col justify-between min-h-[140px] relative overflow-hidden`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black bg-black/25 px-2.5 py-0.5 rounded-full tracking-wider">
                        LIVE COUPON
                      </span>
                      <span className="text-xs font-bold text-amber-100">
                        {cp.min_order_value > 0 ? `Min ₹${parseInt(cp.min_order_value)}` : 'No minimum'}
                      </span>
                    </div>

                    <div className="my-2">
                      <span className="font-black text-2xl leading-tight block tracking-tight">
                        {discountText}
                      </span>
                      <span className="text-xs text-white/90 mt-0.5 block font-medium">
                        Applied instantly on verified kirana basket
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/20">
                      <code className="bg-white/25 px-2 py-0.5 rounded font-black text-xs tracking-wider text-white">
                        {cp.code}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyCouponCode(cp.code)}
                        className="px-3 py-1 rounded-lg bg-white text-gray-900 font-extrabold text-[11px] hover:bg-gray-100 transition shadow-xs cursor-pointer flex items-center gap-1"
                      >
                        <i className={`text-[10px] ${copiedCoupon === cp.code ? 'fa-solid fa-check text-emerald-600' : 'fa-regular fa-copy'}`}></i>
                        <span>{copiedCoupon === cp.code ? 'Copied!' : 'Copy Code'}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            ) : promotions.length > 0 ? (
              promotions.slice(0, 3).map((promo, idx) => (
                <div
                  key={promo.id || idx}
                  onClick={() => go('offers')}
                  className="rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-rose-600 p-4 sm:p-5 text-white shadow-sm flex flex-col justify-between min-h-[140px] cursor-pointer hover:scale-[1.01] transition-transform"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black bg-black/25 px-2.5 py-0.5 rounded-full">
                      {promo.promo_type || 'PROMO'}
                    </span>
                    <span className="text-xs font-bold text-amber-100">
                      {promo.store_name || 'Active Sale'}
                    </span>
                  </div>
                  <div className="my-2">
                    <span className="font-black text-xl leading-tight block">
                      {promo.title}
                    </span>
                    <span className="text-xs text-orange-100 mt-0.5 block">
                      Exclusive store discounts verified on local kirana inventory
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-black text-white hover:underline">
                      Shop Offer →
                    </span>
                  </div>
                </div>
              ))
            ) : null}
          </div>
        </div>
      ) : null}

      {/* ========================================================
          5. SHOP BY CATEGORY (Parent Categories, Max 12)
      ======================================================== */}
      <div>
        <div className="flex justify-between items-end mb-3">
          <div>
            <h2 className="section-title">Shop by Category</h2>
            <p className="text-xs text-gray-500 mt-0.5">Explore fresh staples, dairy, produce & snacks</p>
          </div>
          <button
            onClick={() => go('categories')}
            className="text-brand-green text-xs font-extrabold hover:underline cursor-pointer"
          >
            View All Categories →
          </button>
        </div>

        {categoriesLoading && categories.length === 0 ? (
          <div className="flex overflow-x-auto hide-scroll gap-3 sm:gap-3.5 pb-2 md:grid md:grid-cols-6 md:overflow-visible md:pb-0">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="shrink-0 w-28 sm:w-32 md:w-auto h-28 bg-gray-200 rounded-2xl animate-pulse"></div>
            ))}
          </div>
        ) : categoriesError && categories.length === 0 ? (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs text-red-700">
            <span className="flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" /> {categoriesError}
            </span>
            <button
              type="button"
              disabled={categoriesLoading}
              onClick={() => loadCategories(true)}
              className="px-3 py-1.5 bg-white border border-red-200 rounded-xl font-bold text-red-800 hover:bg-red-100 transition inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            >
              <RefreshCw className={`w-3 h-3 ${categoriesLoading ? 'animate-spin' : ''}`} /> Retry
            </button>
          </div>
        ) : (() => {
          const parentCategories = categories
            .filter(cat => cat && (cat.parent_id === null || cat.parent_id === undefined))
            .slice(0, 12);

          if (parentCategories.length === 0) {
            return (
              <div className="py-6 text-center text-xs text-gray-400 bg-gray-50/50 rounded-2xl border border-dashed border-gray-200">
                No product categories available at this time.
              </div>
            );
          }

          return (
            <div className="flex overflow-x-auto hide-scroll gap-3 sm:gap-3.5 pb-2 md:grid md:grid-cols-6 md:overflow-visible md:pb-0">
              {parentCategories.map((cat, i) => (
                <VisualCategoryCard
                  key={cat.id || i}
                  cat={cat}
                  index={i}
                  onClick={() => go(`browse?category=${encodeURIComponent(cat.slug || cat.name)}`)}
                />
              ))}
            </div>
          );
        })()}
      </div>

      {/* ========================================================
          5.5. SHOP BY BRAND (Proactive Discovery - API-23)
      ======================================================== */}
      {brandsLoading ? (
        <div>
          <div className="flex justify-between items-end mb-3">
            <div>
              <h2 className="section-title">Shop by Brand</h2>
              <p className="text-xs text-gray-500 mt-0.5">Popular & verified FMCG brand partners</p>
            </div>
          </div>
          <div className="flex items-center gap-3.5 sm:gap-4 overflow-x-auto pb-2 hide-scroll">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex flex-col items-center shrink-0 w-20 animate-pulse">
                <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-gray-200/80 mb-2" />
                <div className="w-12 h-3 bg-gray-200/80 rounded" />
              </div>
            ))}
          </div>
        </div>
      ) : brands.length > 0 ? (
        <div>
          <div className="flex justify-between items-end mb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                <h2 className="section-title">Shop by Brand</h2>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">Popular & verified FMCG brand partners</p>
            </div>
            <button
              type="button"
              onClick={() => go('brands')}
              className="text-brand-green text-xs font-extrabold hover:underline cursor-pointer flex items-center gap-1"
            >
              <span>View All Brands</span>
              <span>→</span>
            </button>
          </div>

          <div className="flex items-center gap-3.5 sm:gap-4 overflow-x-auto pb-2 hide-scroll pt-1">
            {brands.slice(0, 20).map((b, idx) => (
              <BrandHomeChip
                key={b.id || idx}
                brand={b}
                onClick={() => go(`brands/${encodeURIComponent(b.slug || b.name)}`)}
              />
            ))}
          </div>
        </div>
      ) : null}

      {/* ========================================================
          6. TOP VERIFIED STORES (Popular Local Kiranas)
      ======================================================== */}
      <div>
        <div className="flex justify-between items-end mb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <h2 className="section-title">Top Verified Stores</h2>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">Direct from trusted neighbourhood kirana merchants</p>
          </div>
          <button
            type="button"
            onClick={() => go('stores', { storeId: null, store: null })}
            className="text-brand-green text-xs font-extrabold hover:underline cursor-pointer flex items-center gap-1"
          >
            <span>All {stores.length} shops</span>
            <span>→</span>
          </button>
        </div>

        {storesLoading && stores.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded-2xl animate-pulse"></div>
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
              className="px-3 py-1.5 bg-white border border-red-200 rounded-xl font-bold text-red-800 hover:bg-red-100 transition inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            >
              <RefreshCw className={`w-3 h-3 ${storesLoading ? 'animate-spin' : ''}`} /> Retry
            </button>
          </div>
        ) : stores.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {stores.slice(0, 3).map((shop) => (
              <HomeStoreCard
                key={shop.id}
                shop={shop}
                onNavigate={go}
              />
            ))}
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-gray-400 bg-gray-50/50 rounded-2xl border border-dashed border-gray-200">
            No verified stores registered yet.
          </div>
        )}
      </div>

      {/* ========================================================
          7. TRENDING PRODUCTS IN YOUR AREA
      ======================================================== */}
      <div>
        <div className="flex justify-between items-center mb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-amber-500 text-sm">🔥</span>
              <h2 className="section-title">Trending in Your Area</h2>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">Top-selling products delivered in minutes</p>
          </div>
          <button
            type="button"
            onClick={() => go('browse')}
            className="text-brand-green text-xs font-extrabold hover:underline cursor-pointer"
          >
            Browse all products →
          </button>
        </div>

        {recommendedLoading && recommended.length === 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="animate-pulse bg-gray-200 rounded-2xl aspect-[3/4]"></div>
            ))}
          </div>
        ) : recommendedError && recommended.length === 0 ? (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs text-red-700">
            <span className="flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" /> {recommendedError}
            </span>
            <button
              type="button"
              disabled={recommendedLoading}
              onClick={() => loadRecommended(true)}
              className="px-3 py-1.5 bg-white border border-red-200 rounded-xl font-bold text-red-800 hover:bg-red-100 transition inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            >
              <RefreshCw className={`w-3 h-3 ${recommendedLoading ? 'animate-spin' : ''}`} /> Retry
            </button>
          </div>
        ) : recommended.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6 gap-3 sm:gap-4">
            {recommended.slice(0, 10).map((product) => (
              <HomeProductCard
                key={product.id}
                product={product}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
                wishlist={wishlist}
                badge="Trending"
                onNavigate={go}
              />
            ))}
          </div>
        ) : (
          <div className="bg-gray-50/60 rounded-2xl border border-dashed border-gray-200 p-8 text-center text-xs text-gray-500">
            <p className="font-bold text-gray-700">No products available yet</p>
            <p className="mt-1 text-gray-400">Products will appear here once neighbourhood stores add them.</p>
          </div>
        )}
      </div>

      {/* ========================================================
          8. BESTSELLERS & DAILY ESSENTIALS (Amazon / Flipkart Pattern)
      ======================================================== */}
      {recommended.length > 10 && (
        <div>
          <div className="flex justify-between items-center mb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-amber-500 text-sm">⭐</span>
                <h2 className="section-title">Bestsellers & Daily Essentials</h2>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">Customer favorites from verified neighbourhood merchants</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6 gap-3 sm:gap-4">
            {recommended.slice(10, 20).map((product) => (
              <HomeProductCard
                key={product.id}
                product={product}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
                wishlist={wishlist}
                badge="Bestseller"
                onNavigate={go}
              />
            ))}
          </div>
        </div>
      )}

      {/* ========================================================
          9. CATALOG DISCOVERY BANNER (Blinkit / Instamart Style)
      ======================================================== */}
      <div
        onClick={() => go('browse')}
        className="cursor-pointer bg-gradient-to-r from-emerald-50 via-teal-50 to-green-50 border border-emerald-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 shadow-xs hover:border-emerald-400 hover:shadow-md transition-all"
      >
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-700 text-white flex items-center justify-center text-xl shadow-xs shrink-0">
            <i className="fa-solid fa-boxes-stacked"></i>
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-gray-900 leading-tight">
              Explore Full Local Product Catalog
            </h3>
            <p className="text-xs text-gray-600 mt-0.5">
              Filter by category, price, discount, or specific neighbourhood store{cityName ? ` in ${cityName}` : ''}
            </p>
          </div>
        </div>
        <span className="px-4 py-2.5 rounded-xl bg-emerald-700 text-white font-extrabold text-xs shrink-0 shadow-xs flex items-center gap-1.5 hover:bg-emerald-800 transition">
          <span>Browse Now</span>
          <i className="fa-solid fa-arrow-right text-[10px]"></i>
        </span>
      </div>

      {/* ========================================================
          10. MORE FROM LOCAL KIRANAS (Personalized Recommendations)
      ======================================================== */}
      {recommended.length > 20 && (
        <div>
          <div className="flex justify-between items-center mb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-emerald-600 text-sm">🌿</span>
                <h2 className="section-title">More From Local Kiranas</h2>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">Authentic regional staples and fresh batches direct from sellers</p>
            </div>
            <button
              type="button"
              onClick={() => go('browse')}
              className="text-brand-green text-xs font-extrabold hover:underline cursor-pointer"
            >
              See all staples →
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6 gap-3 sm:gap-4">
            {recommended.slice(20, 30).map((product) => (
              <HomeProductCard
                key={product.id}
                product={product}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
                wishlist={wishlist}
                badge="Kirana Pick"
                onNavigate={go}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

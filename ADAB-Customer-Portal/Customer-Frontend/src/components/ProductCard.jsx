import { useNavigate } from 'react-router-dom';

export default function ProductCard({ 
  product, 
  onAddToCart, 
  onToggleWishlist, 
  onRemove,
  wishlist, 
  actionButtonText = 'ADD',
  customClassName = ''
}) {
  const navigate = useNavigate();
  const discount = product.mrp > product.price ? Math.round(((product.mrp - product.price) / product.mrp) * 100) : (product.discount || 0);
  const savings = product.mrp > product.price ? Math.round(product.mrp - product.price) : 0;
  const isOutOfStock = product.stock_qty !== undefined && product.stock_qty <= 0;
  const isLowStock = product.stock_qty !== undefined && product.stock_qty > 0 && product.stock_qty <= 10;

  return (
    <div className={`bg-white rounded-2xl border border-gray-200/80 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] overflow-hidden group hover:border-[#18753C]/40 hover:shadow-md transition-all duration-200 flex flex-col justify-between ${customClassName}`}>
      <div 
        onClick={() => navigate(`/product/${product.id}`)}
        className="relative aspect-[4/3] bg-[#F8FAFC] flex items-center justify-center p-2.5 sm:p-3 cursor-pointer overflow-hidden"
      >
        <img 
          src={product.image || 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=500&q=80'} 
          alt={product.name} 
          loading="lazy"
          decoding="async"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=500&q=80';
          }}
          className={`w-full h-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-300 ${isOutOfStock ? 'opacity-40 grayscale' : ''}`}
        />
        {isOutOfStock ? (
          <div className="absolute top-2 left-2 bg-gray-900 text-white text-[9px] sm:text-[10px] font-black px-2 py-0.5 rounded shadow-sm tracking-wide z-10">
            OUT OF STOCK
          </div>
        ) : discount > 0 ? (
          <div className="absolute top-2 left-2 bg-[#F26E21] text-white text-[9px] sm:text-[10px] font-extrabold px-2 py-0.5 rounded shadow-sm tracking-wide z-10">
            {discount}% OFF
          </div>
        ) : null}
        
        {/* Wishlist Heart Icon */}
        <button 
          type="button"
          aria-label={wishlist?.includes(product.id) ? 'Remove from wishlist' : 'Add to wishlist'}
          onClick={(e) => {
            e.stopPropagation();
            if (onToggleWishlist) onToggleWishlist(product.id);
          }}
          className="absolute top-2 right-2 w-7 h-7 sm:w-8 sm:h-8 bg-white/90 backdrop-blur border border-gray-100 rounded-full flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-white shadow-xs z-10 transition-colors cursor-pointer"
        >
          <i className={`fa-regular fa-heart text-xs sm:text-[13px] ${wishlist?.includes(product.id) ? 'fa-solid text-red-500' : ''}`}></i>
        </button>
      </div>
      <div className="p-2.5 sm:p-3.5 flex flex-col justify-between flex-1">
        <div>
          <div className="flex flex-wrap items-center gap-1 mb-1.5">
            <span 
              onClick={(e) => {
                e.stopPropagation();
                if (product.store_id || product.storeId) {
                  navigate(`/stores?store_id=${product.store_id || product.storeId}`);
                }
              }}
              className={`bg-[#E8F5E9] text-[#18753C] text-[9.5px] sm:text-[10px] font-extrabold px-1.5 sm:px-2 py-0.5 rounded inline-flex items-center gap-1 uppercase tracking-wider max-w-full ${(product.store_id || product.storeId) ? 'hover:bg-emerald-200 transition-colors cursor-pointer' : ''}`}
              title={`Sold by ${product.sellerName || 'Verified Shop'}`}
            >
              <i className="fa-solid fa-store text-[9px] text-emerald-600 shrink-0"></i>
              <span className="truncate">{product.sellerName || 'Verified Shop'}</span>
            </span>

            {product.originalSellerName && (
              <span 
                onClick={(e) => {
                  e.stopPropagation();
                  if (product.originalStoreId) {
                    navigate(`/stores?store_id=${product.originalStoreId}`);
                  }
                }}
                className={`bg-amber-50 text-amber-800 border border-amber-200/80 text-[9.5px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded inline-flex items-center gap-1 tracking-tight max-w-full ${product.originalStoreId ? 'hover:bg-amber-100 transition-colors cursor-pointer' : ''}`}
                title={`Original Manufacturer / Sourced from: ${product.originalSellerName}`}
              >
                <i className="fa-solid fa-industry text-[9px] text-amber-600 shrink-0"></i>
                <span className="truncate">Source: {product.originalSellerName}</span>
              </span>
            )}
          </div>
          <div 
            onClick={() => navigate(`/product/${product.id}`)}
            className="font-bold text-xs sm:text-[13.5px] leading-snug line-clamp-2 min-h-[2.2rem] text-[#111827] cursor-pointer hover:text-[#18753C] mb-1.5 capitalize"
          >
            {product.name}
          </div>
          
          {/* Rating & Low Stock Badge */}
          <div className="flex flex-wrap items-center justify-between gap-1">
            <div className="flex items-center gap-1 bg-amber-50/80 border border-amber-200/60 px-1.5 py-0.5 rounded-md text-[11px]">
              <i className="fa-solid fa-star text-[#F26E21] text-[9px]"></i>
              <span className="font-bold text-[#111827]">{product.rating ? parseFloat(product.rating).toFixed(1) : '4.5'}</span>
              <span className="text-gray-400">({product.reviews || 0})</span>
            </div>
            {isLowStock && (
              <span className="text-[9px] sm:text-[10px] font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                Only {product.stock_qty} left
              </span>
            )}
          </div>
        </div>

        {onRemove ? (
          <>
            {/* Price Row */}
            <div className="flex items-baseline justify-between gap-1.5 mt-2.5 pt-2 border-t border-gray-100">
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span className="font-black text-sm sm:text-base text-[#111827]">₹{product.price}</span>
                {product.mrp > product.price && (
                  <span className="text-[11px] text-gray-400 line-through">₹{product.mrp}</span>
                )}
              </div>
              {savings > 0 && (
                <span className="text-[9.5px] font-black text-[#18753C] shrink-0">Save ₹{savings}</span>
              )}
            </div>

            {/* Action Buttons Row */}
            <div className="mt-2 flex items-center gap-1.5">
              <button 
                type="button"
                aria-label={`Remove ${product.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(product.id);
                }}
                className="border border-red-200 text-red-600 bg-red-50/60 hover:bg-red-500 hover:text-white py-1.5 px-2.5 rounded-xl font-bold text-[11px] transition-colors cursor-pointer flex items-center justify-center gap-1 shadow-2xs shrink-0 whitespace-nowrap"
                title="Remove"
              >
                <i className="fa-regular fa-trash-can text-[11px]"></i>
                <span className="hidden min-[440px]:inline">Remove</span>
              </button>
              {isOutOfStock ? (
                <button 
                  type="button"
                  disabled
                  className="flex-1 border border-gray-200 text-gray-400 bg-gray-100 py-1.5 px-2.5 rounded-xl font-extrabold text-[11px] tracking-wide cursor-not-allowed text-center whitespace-nowrap"
                >
                  OUT OF STOCK
                </button>
              ) : (
                <button 
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onAddToCart) onAddToCart(product.id, product.name);
                  }}
                  className="flex-1 border-2 border-[#18753C] text-[#18753C] bg-white hover:bg-[#18753C] hover:text-white py-1.5 px-2.5 rounded-xl font-extrabold text-[11px] tracking-wide transition-colors cursor-pointer text-center shadow-2xs whitespace-nowrap"
                >
                  {actionButtonText}
                </button>
              )}
            </div>
          </>
        ) : (
          /* Live E-Commerce Bottom Row: Price on Left + Compact ADD on Right */
          <div className="mt-2.5 pt-2 border-t border-gray-100 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-baseline gap-1 sm:gap-1.5">
                <span className="font-black text-sm sm:text-base text-[#111827]">₹{product.price}</span>
                {product.mrp > product.price && (
                  <span className="text-[10px] sm:text-[11px] text-gray-400 line-through">₹{product.mrp}</span>
                )}
              </div>
              {savings > 0 && (
                <div className="text-[9px] font-black text-[#18753C]">Save ₹{savings}</div>
              )}
            </div>

            {isOutOfStock ? (
              <button 
                type="button"
                disabled
                className="px-2.5 py-1.5 rounded-xl bg-gray-100 text-gray-400 font-black text-[11px] cursor-not-allowed shrink-0 whitespace-nowrap"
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
                className="px-3 sm:px-3.5 py-1.5 rounded-xl border-2 border-[#18753C] text-[#18753C] bg-white hover:bg-[#18753C] hover:text-white active:scale-95 font-black text-[11px] sm:text-xs transition-all cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center gap-1 shadow-2xs"
              >
                {actionButtonText === 'ADD' && <i className="fa-solid fa-plus text-[9px]"></i>}
                <span>{actionButtonText}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

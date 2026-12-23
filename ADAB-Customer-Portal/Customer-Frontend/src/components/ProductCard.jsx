import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Store, Trash2 } from 'lucide-react';
import { formatStoreName } from '../constants/branding';
import Badge from './ui/Badge';
import PriceTag from './ui/PriceTag';
import ProductPlaceholder from './ui/ProductPlaceholder';
import QuantityStepper from './ui/QuantityStepper';
import RatingStars from './ui/RatingStars';

/**
 * Single shared ProductCard used across Home, Browse, Search, Wishlist, Brand, and Offers.
 * - Neutral branded placeholder on missing/broken image (zero Unsplash fallbacks).
 * - Honest rating display (hidden when review count is 0).
 * - Subtle single-line grey "Source:" attribution when product is resold.
 */
export default function ProductCard({
  product,
  onAddToCart,
  onIncrement,
  onDecrement,
  quantity = 0,
  onToggleWishlist,
  onRemove,
  wishlist,
  badge = null,
  actionButtonText = 'ADD',
  onNavigate,
  customClassName = '',
}) {
  const routerNavigate = useNavigate();
  const [failedImageUrl, setFailedImageUrl] = useState(null);

  const go = (path) => {
    if (onNavigate) {
      onNavigate(path.replace(/^\//, ''));
    } else {
      routerNavigate(path.startsWith('/') ? path : `/${path}`);
    }
  };

  const imageUrl = product?.image || product?.image_url || '';
  const showImage = Boolean(imageUrl) && failedImageUrl !== imageUrl;
  const price = Number(product?.price) || 0;
  const mrp = Number(product?.mrp) || 0;
  const discount =
    mrp > price
      ? Math.round(((mrp - price) / mrp) * 100)
      : Number(product?.discount) > 0 && mrp > price
      ? Number(product.discount)
      : 0;
  const isOutOfStock = product?.stock_qty !== undefined && product.stock_qty <= 0;
  const isLowStock =
    product?.stock_qty !== undefined && product.stock_qty > 0 && product.stock_qty <= 10;
  const isWishlisted = Boolean(wishlist?.includes(product?.id));
  const reviewCount = Number(product?.reviews ?? product?.review_count ?? 0);
  const storeId = product?.store_id || product?.storeId;
  const displaySeller = formatStoreName(product?.sellerName || 'Verified Shop');

  return (
    <article
      className={`bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden group hover:border-brand-300 hover:shadow-card-hover hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between h-full ${customClassName}`}
    >
      {/* Image Stage (fixed 4:3 aspect ratio to prevent layout shift) */}
      <div
        onClick={() => go(`/product/${product.id}`)}
        className="relative aspect-[4/3] bg-linear-to-b from-slate-50 to-white flex items-center justify-center p-3 cursor-pointer overflow-hidden border-b border-slate-100/80"
      >
        {showImage ? (
          <img
            src={imageUrl}
            alt={product.name}
            loading="lazy"
            decoding="async"
            onError={() => setFailedImageUrl(imageUrl)}
            className={`w-full h-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-300 ${
              isOutOfStock ? 'opacity-40 grayscale' : ''
            }`}
          />
        ) : (
          <ProductPlaceholder
            label={product.name}
            compact
            className="rounded-xl"
          />
        )}

        {/* Top-left single clean status/discount badge */}
        {isOutOfStock ? (
          <Badge tone="dark" className="absolute top-2 left-2 z-10 text-[10px]">
            Out of stock
          </Badge>
        ) : discount > 0 ? (
          <Badge tone="accent" className="absolute top-2 left-2 z-10 text-[10px] font-bold">
            {discount}% OFF
          </Badge>
        ) : badge ? (
          <Badge tone="brand" className="absolute top-2 left-2 z-10 text-[10px] font-bold">
            {badge}
          </Badge>
        ) : null}

        {/* Wishlist toggle button */}
        <button
          type="button"
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          onClick={(e) => {
            e.stopPropagation();
            if (onToggleWishlist) onToggleWishlist(product.id);
          }}
          className="absolute top-2 right-2 w-8 h-8 bg-white/95 backdrop-blur-xs border border-slate-200/80 rounded-full flex items-center justify-center text-slate-400 hover:text-danger hover:bg-white shadow-2xs z-10 transition-colors cursor-pointer"
        >
          <Heart
            className={`w-4 h-4 ${isWishlisted ? 'fill-red-500 text-red-500' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Content */}
      <div className="p-2.5 sm:p-3.5 flex flex-col justify-between flex-1">
        <div className="min-w-0">
          {/* Seller row */}
          <div className="mb-1 min-w-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (storeId) go(`/stores?store_id=${storeId}`);
              }}
              title={`Sold by ${displaySeller}`}
              className={`inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 max-w-full min-w-0 ${
                storeId ? 'hover:underline cursor-pointer' : 'cursor-default'
              }`}
            >
              <Store className="w-3 h-3 shrink-0 text-brand-600" aria-hidden="true" />
              <span className="truncate">{displaySeller}</span>
            </button>

            {product?.originalSellerName && (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  if (product.originalStoreId) {
                    go(`/stores?store_id=${product.originalStoreId}`);
                  }
                }}
                title={`Source: ${formatStoreName(product.originalSellerName)}`}
                className={`text-[10px] text-slate-500 truncate capitalize leading-tight mt-0.5 ${
                  product.originalStoreId ? 'hover:text-slate-700 cursor-pointer' : ''
                }`}
              >
                Source: {product.originalSellerName}
              </div>
            )}
          </div>

          {/* Title */}
          <h3
            onClick={() => go(`/product/${product.id}`)}
            className="font-semibold text-xs sm:text-sm leading-snug line-clamp-2 min-h-[2.4rem] text-slate-900 cursor-pointer hover:text-brand-700 transition-colors capitalize"
          >
            {product.name}
          </h3>

          {/* Honest rating & low-stock indicator */}
          {(reviewCount > 0 || isLowStock) && (
            <div className="flex items-center justify-between gap-1.5 mt-1.5 min-h-[20px]">
              <RatingStars rating={product.rating} count={reviewCount} />
              {isLowStock && (
                <span className="text-[10px] font-semibold text-warning whitespace-nowrap">
                  Only {product.stock_qty} left
                </span>
              )}
            </div>
          )}
        </div>

        {onRemove ? (
          <div className="mt-2.5 pt-2.5 border-t border-slate-100 space-y-2">
            <PriceTag price={price} mrp={mrp} showSavings size="sm" />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label={`Remove ${product.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(product.id);
                }}
                className="min-h-[36px] border border-red-200 text-danger bg-red-50/60 hover:bg-danger hover:text-white py-1.5 px-2.5 rounded-xl font-semibold text-xs transition-colors cursor-pointer inline-flex items-center justify-center gap-1 shrink-0 whitespace-nowrap"
                title="Remove"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden min-[440px]:inline">Remove</span>
              </button>
              <QuantityStepper
                quantity={quantity}
                disabled={isOutOfStock}
                addLabel={isOutOfStock ? 'OUT' : actionButtonText}
                itemName={product.name}
                onAdd={() => {
                  if (onAddToCart) onAddToCart(product.id, product.name);
                }}
                onIncrement={() => onIncrement && onIncrement(product.id)}
                onDecrement={() => onDecrement && onDecrement(product.id)}
                className="flex-1"
              />
            </div>
          </div>
        ) : (
          <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
            <PriceTag price={price} mrp={mrp} showSavings size="sm" />
            <QuantityStepper
              quantity={quantity}
              disabled={isOutOfStock}
              addLabel={actionButtonText}
              itemName={product.name}
              onAdd={() => {
                if (onAddToCart) onAddToCart(product.id, product.name);
              }}
              onIncrement={() => onIncrement && onIncrement(product.id)}
              onDecrement={() => onDecrement && onDecrement(product.id)}
            />
          </div>
        )}
      </div>
    </article>
  );
}

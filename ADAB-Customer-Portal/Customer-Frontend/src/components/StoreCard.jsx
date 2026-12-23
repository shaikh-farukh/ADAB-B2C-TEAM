import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Clock, MapPin } from 'lucide-react';
import { DELIVERY_ETA, formatStoreName, getStoreInitials } from '../constants/branding';
import RatingStars from './ui/RatingStars';

/**
 * Single shared StoreCard used across Home and Shops pages.
 * - Clean layout with zero overlapping pills or initials.
 * - Single verified tick beside the store name.
 * - Consistent store initials, proper-cased name, distance, and single ETA source.
 */
export default function StoreCard({
  shop,
  onNavigate,
  variant = 'horizontal',
  className = '',
}) {
  const routerNavigate = useNavigate();
  const [failedImageUrl, setFailedImageUrl] = useState(null);

  const imageUrl = shop?.image || shop?.logo_url || shop?.banner_url || '';
  const showImage = Boolean(imageUrl) && failedImageUrl !== imageUrl;
  const displayName = formatStoreName(shop?.name || 'Verified Shop');
  const initials = getStoreInitials(shop?.name || 'Store');
  const reviewCount = Number(shop?.reviews ?? shop?.review_count ?? shop?.rating_count ?? 0);
  const eta = shop?.eta || shop?.delivery_time || DELIVERY_ETA;
  const distanceLabel =
    shop?.distance ||
    (shop?.service_radius_km ? `Within ${shop.service_radius_km} km` : null);
  const subtitle = Array.isArray(shop?.tags) && shop.tags.length > 0
    ? shop.tags.slice(0, 3).join(' · ')
    : shop?.category || shop?.specialty || 'Groceries & Daily Essentials';
  const area = shop?.area || shop?.city || '';

  const handleOpen = () => {
    const target = `browse?storeId=${shop.id}&storeName=${encodeURIComponent(displayName)}`;
    if (onNavigate) {
      onNavigate(target);
    } else {
      routerNavigate(`/${target}`);
    }
  };

  if (variant === 'vertical') {
    return (
      <article
        onClick={handleOpen}
        className={`group bg-white rounded-2xl border border-slate-200/90 shadow-card hover:border-brand-300 hover:shadow-card-hover transition-all duration-200 overflow-hidden cursor-pointer flex flex-col h-full ${className}`}
      >
        <div className="relative h-32 store-monogram-mesh overflow-hidden flex items-center justify-center shrink-0">
          {showImage ? (
            <img
              src={imageUrl}
              alt={displayName}
              loading="lazy"
              decoding="async"
              onError={() => setFailedImageUrl(imageUrl)}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-1.5">
              <span className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/30 text-white font-extrabold text-xl tracking-tight flex items-center justify-center select-none shadow-sm group-hover:scale-105 transition-transform duration-300">
                {initials}
              </span>
            </div>
          )}
        </div>

        <div className="p-4 flex flex-col justify-between flex-1 gap-3">
          <div className="min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-bold text-sm text-slate-900 group-hover:text-brand-700 transition-colors leading-snug line-clamp-2 flex items-center gap-1">
                <span>{displayName}</span>
                <BadgeCheck className="w-4 h-4 text-brand-600 shrink-0" aria-label="Verified store" />
              </h3>
              <RatingStars rating={shop?.rating} count={reviewCount} />
            </div>
            <p className="text-xs text-slate-500 mt-1 line-clamp-1">{subtitle}</p>
            {area && (
              <p className="text-xs text-slate-500 mt-1 flex items-center gap-1 line-clamp-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                <span className="truncate capitalize">{area}</span>
              </p>
            )}
          </div>

          <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-600 font-medium min-w-0">
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <Clock className="w-3.5 h-3.5 text-brand-600 shrink-0" aria-hidden="true" />
                {eta}
              </span>
              {distanceLabel && (
                <span className="text-slate-400 truncate">· {distanceLabel}</span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 font-semibold text-brand-700 whitespace-nowrap shrink-0">
              Shop
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
            </span>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      onClick={handleOpen}
      className={`group bg-white rounded-2xl border border-slate-200/90 shadow-card hover:border-brand-300 hover:shadow-card-hover hover:-translate-y-0.5 transition-all duration-200 overflow-hidden cursor-pointer flex flex-col sm:flex-row ${className}`}
    >
      <div className="sm:w-32 h-28 sm:h-auto store-monogram-mesh relative shrink-0 overflow-hidden flex items-center justify-center">
        {showImage ? (
          <img
            src={imageUrl}
            alt={displayName}
            loading="lazy"
            decoding="async"
            onError={() => setFailedImageUrl(imageUrl)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center p-3">
            <span className="w-13 h-13 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/30 text-white font-extrabold text-lg tracking-tight flex items-center justify-center select-none shadow-sm group-hover:scale-105 transition-transform duration-300">
              {initials}
            </span>
          </div>
        )}
      </div>

      <div className="p-4 flex flex-col justify-between flex-1 min-w-0 gap-3">
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-bold text-sm text-slate-900 group-hover:text-brand-700 transition-colors leading-snug line-clamp-2 inline-flex items-center gap-1 min-w-0">
              <span className="truncate">{displayName}</span>
              <BadgeCheck className="w-4 h-4 text-brand-600 shrink-0" aria-label="Verified store" />
            </h3>
            <RatingStars rating={shop?.rating} count={reviewCount} />
          </div>
          <p className="text-xs text-slate-500 mt-1 line-clamp-1">{subtitle}</p>
          {area && (
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1 line-clamp-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="truncate capitalize">{area}</span>
            </p>
          )}
        </div>

        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-600 font-medium min-w-0">
            <Clock className="w-3.5 h-3.5 text-brand-600 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">{eta}</span>
            {distanceLabel && (
              <span className="text-slate-400 truncate">· {distanceLabel}</span>
            )}
          </div>
          <span className="inline-flex items-center gap-1 font-semibold text-brand-700 whitespace-nowrap shrink-0">
            Shop
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
          </span>
        </div>
      </div>
    </article>
  );
}


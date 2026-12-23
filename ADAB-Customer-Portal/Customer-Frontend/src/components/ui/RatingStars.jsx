import { Star } from 'lucide-react';

/**
 * Displays honest rating summary.
 * Automatically renders nothing when count === 0 (never shows fake 4.5 / 5.0 ratings).
 */
export default function RatingStars({
  rating,
  count = 0,
  showStars = false,
  compact = true,
  className = '',
}) {
  const reviewCount = Number(count) || 0;
  const numRating = Number(rating);

  if (reviewCount <= 0 || !Number.isFinite(numRating) || numRating <= 0) {
    return null;
  }

  return (
    <div
      className={`inline-flex items-center gap-1 rounded-md text-xs font-semibold text-slate-800 ${
        compact ? 'bg-amber-50 border border-amber-200/80 px-1.5 py-0.5' : ''
      } ${className}`}
      aria-label={`Rated ${numRating.toFixed(1)} out of 5 from ${reviewCount} reviews`}
    >
      {showStars ? (
        <span className="inline-flex items-center gap-0.5" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((star) => (
            <Star
              key={star}
              className={`w-3.5 h-3.5 ${
                star <= Math.round(numRating)
                  ? 'fill-amber-400 text-amber-400'
                  : 'text-slate-300'
              }`}
            />
          ))}
        </span>
      ) : (
        <Star className="w-3 h-3 fill-amber-500 text-amber-500 shrink-0" aria-hidden="true" />
      )}
      <span className="tabular-nums">{numRating.toFixed(1)}</span>
      <span className="text-slate-500 font-normal">({reviewCount})</span>
    </div>
  );
}


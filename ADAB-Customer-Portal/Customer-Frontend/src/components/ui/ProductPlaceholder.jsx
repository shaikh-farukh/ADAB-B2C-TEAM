import { Package } from 'lucide-react';

/**
 * Single neutral branded placeholder for missing or broken product images.
 * Zero Unsplash stock photos, zero loud error icons.
 */
export default function ProductPlaceholder({
  label,
  className = '',
  compact = false,
}) {
  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center bg-brand-50/70 text-brand-700/70 select-none ${
        compact ? 'p-2' : 'p-4'
      } ${className}`}
      role="img"
      aria-label={label ? `${label} image unavailable` : 'Product image unavailable'}
    >
      <div
        className={`rounded-xl bg-white/90 border border-brand-100 flex items-center justify-center shadow-2xs ${
          compact ? 'w-9 h-9' : 'w-12 h-12'
        }`}
      >
        <Package className={compact ? 'w-4 h-4 text-brand-700/70' : 'w-6 h-6 text-brand-700/70'} aria-hidden="true" />
      </div>
      {!compact && (
        <span className="mt-2 text-[11px] font-semibold text-brand-800/70 tracking-wide">
          ADAB
        </span>
      )}
    </div>
  );
}


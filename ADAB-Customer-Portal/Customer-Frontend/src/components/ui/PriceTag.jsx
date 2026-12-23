import { formatPrice } from '../../constants/branding';

export default function PriceTag({
  price,
  mrp,
  showSavings = true,
  size = 'sm',
  className = '',
}) {
  const numPrice = Number(price) || 0;
  const numMrp = Number(mrp) || 0;
  const hasDiscount = numMrp > numPrice;
  const savings = hasDiscount ? numMrp - numPrice : 0;

  const priceClass =
    size === 'lg'
      ? 'text-2xl font-extrabold text-slate-900'
      : size === 'md'
      ? 'text-lg font-extrabold text-slate-900'
      : 'text-sm sm:text-base font-extrabold text-slate-900';

  return (
    <div className={`min-w-0 ${className}`}>
      <div className="flex items-baseline gap-1.5 flex-wrap">
        <span className={`${priceClass} tabular-nums leading-tight`}>
          {formatPrice(numPrice)}
        </span>
        {hasDiscount && (
          <span className="text-[11px] sm:text-xs text-slate-400 line-through tabular-nums leading-tight">
            {formatPrice(numMrp)}
          </span>
        )}
      </div>
      {showSavings && hasDiscount && (
        <div className="text-[11px] font-semibold text-brand-700 leading-tight whitespace-nowrap mt-0.5">
          Save {formatPrice(savings)}
        </div>
      )}
    </div>
  );
}


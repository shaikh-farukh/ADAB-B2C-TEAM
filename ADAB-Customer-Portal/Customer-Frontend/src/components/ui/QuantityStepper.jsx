import { Minus, Plus } from 'lucide-react';

export default function QuantityStepper({
  quantity = 0,
  onAdd,
  onIncrement,
  onDecrement,
  addLabel = 'ADD',
  disabled = false,
  size = 'sm',
  itemName = 'item',
  className = '',
}) {
  if (disabled) {
    return (
      <button
        type="button"
        disabled
        className={`px-3 py-1.5 min-h-[36px] rounded-xl bg-slate-100 text-slate-400 font-bold text-xs cursor-not-allowed shrink-0 whitespace-nowrap ${className}`}
      >
        OUT
      </button>
    );
  }

  if (quantity > 0) {
    const heightClass = size === 'md' ? 'min-h-[40px] h-10' : 'min-h-[36px] h-9';
    return (
      <div
        className={`inline-flex items-center justify-between bg-brand-700 text-white rounded-xl shadow-xs shrink-0 overflow-hidden ${heightClass} ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onDecrement}
          aria-label={`Decrease quantity of ${itemName}`}
          className="w-8 h-full flex items-center justify-center hover:bg-brand-800 active:bg-brand-900 transition-colors cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <span className="px-2 text-xs font-bold tabular-nums min-w-[1.5rem] text-center">
          {quantity}
        </span>
        <button
          type="button"
          onClick={onIncrement}
          aria-label={`Increase quantity of ${itemName}`}
          className="w-8 h-full flex items-center justify-center hover:bg-brand-800 active:bg-brand-900 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (onAdd) onAdd(e);
      }}
      aria-label={`Add ${itemName} to cart`}
      className={`inline-flex items-center justify-center gap-1 min-h-[36px] px-3 rounded-xl border border-brand-700 bg-white text-brand-700 hover:bg-brand-700 hover:text-white active:scale-[0.98] font-bold text-xs transition-all cursor-pointer shrink-0 whitespace-nowrap shadow-2xs ${className}`}
    >
      {addLabel === 'ADD' && <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      <span>{addLabel}</span>
    </button>
  );
}


import { ChevronRight } from 'lucide-react';

export default function Breadcrumb({ items = [], className = '' }) {
  if (!items.length) return null;

  return (
    <nav aria-label="Breadcrumb" className={`flex items-center gap-1.5 text-xs text-slate-500 overflow-x-auto hide-scroll ${className}`}>
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <div key={item.label || idx} className="inline-flex items-center gap-1.5 shrink-0">
            {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />}
            {isLast || !item.onClick ? (
              <span className={isLast ? 'font-semibold text-slate-800 truncate max-w-[200px]' : 'text-slate-500'}>
                {item.label}
              </span>
            ) : (
              <button
                type="button"
                onClick={item.onClick}
                className="text-slate-500 hover:text-brand-700 transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            )}
          </div>
        );
      })}
    </nav>
  );
}


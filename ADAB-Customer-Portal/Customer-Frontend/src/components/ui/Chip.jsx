import { X } from 'lucide-react';

export default function Chip({
  active = false,
  onRemove,
  onClick,
  className = '',
  children,
  ...props
}) {
  const baseClass = `inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-full border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
    active
      ? 'bg-brand-700 text-white border-brand-700'
      : 'bg-white text-slate-700 border-slate-200 hover:border-brand-300 hover:bg-brand-50'
  } ${className}`;

  if (onRemove) {
    return (
      <span className={`${baseClass} cursor-default`} {...props}>
        <span>{children}</span>
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove filter"
          className={`w-4 h-4 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors ${
            active ? 'hover:bg-white/20 text-white' : 'hover:bg-slate-200 text-slate-500'
          }`}
        >
          <X className="w-3 h-3" aria-hidden="true" />
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={baseClass}
      {...props}
    >
      {children}
    </button>
  );
}


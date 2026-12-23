import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary:
    'bg-brand-700 text-white hover:bg-brand-800 active:bg-brand-900 border border-transparent shadow-xs',
  secondary:
    'bg-white text-brand-700 border border-brand-700 hover:bg-brand-50 active:bg-brand-100',
  outline:
    'bg-white text-slate-800 border border-slate-200 hover:border-slate-300 hover:bg-slate-50',
  ghost:
    'bg-transparent text-slate-700 hover:bg-slate-100 border border-transparent',
  danger:
    'bg-white text-danger border border-red-200 hover:bg-danger hover:text-white',
  accent:
    'bg-accent-500 text-white hover:bg-accent-600 border border-transparent shadow-xs',
};

const SIZE_CLASSES = {
  sm: 'min-h-[36px] px-3 py-1.5 text-xs rounded-lg gap-1.5',
  md: 'min-h-[44px] px-4 py-2 text-sm rounded-xl gap-2',
  lg: 'min-h-[48px] px-6 py-2.5 text-base rounded-xl gap-2',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  type = 'button',
  className = '',
  children,
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center font-semibold leading-none whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary} ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}


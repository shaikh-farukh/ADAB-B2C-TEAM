export default function IconButton({
  icon,
  label,
  size = 'md',
  variant = 'ghost',
  className = '',
  type = 'button',
  ...props
}) {
  const sizeClass =
    size === 'sm'
      ? 'w-9 h-9 rounded-lg'
      : size === 'lg'
      ? 'w-12 h-12 rounded-xl'
      : 'w-11 h-11 rounded-xl';

  const variantClass =
    variant === 'surface'
      ? 'bg-white/95 text-slate-700 border border-slate-200 hover:bg-slate-50 shadow-xs'
      : variant === 'brand'
      ? 'bg-brand-50 text-brand-700 hover:bg-brand-100'
      : 'bg-transparent text-slate-700 hover:bg-slate-100';

  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${sizeClass} ${variantClass} ${className}`}
      {...props}
    >
      {icon}
    </button>
  );
}


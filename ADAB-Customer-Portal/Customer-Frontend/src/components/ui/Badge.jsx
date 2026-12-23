const TONE_CLASSES = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  brand: 'bg-brand-50 text-brand-800 border-brand-200',
  accent: 'bg-accent-500 text-white border-transparent',
  accentSoft: 'bg-accent-50 text-accent-700 border-accent-200',
  success: 'bg-success-bg text-success border-brand-200',
  warning: 'bg-warning-bg text-warning border-amber-200',
  danger: 'bg-danger-bg text-danger border-red-200',
  info: 'bg-info-bg text-info border-sky-200',
  dark: 'bg-slate-900 text-white border-transparent',
};

export default function Badge({
  tone = 'neutral',
  className = '',
  children,
  ...props
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold leading-tight whitespace-nowrap ${TONE_CLASSES[tone] || TONE_CLASSES.neutral} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}


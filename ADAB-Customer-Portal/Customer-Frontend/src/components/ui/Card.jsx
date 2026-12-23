export default function Card({
  interactive = false,
  padding = 'md',
  className = '',
  children,
  ...props
}) {
  const padClass =
    padding === 'none'
      ? ''
      : padding === 'sm'
      ? 'p-3'
      : padding === 'lg'
      ? 'p-5 sm:p-6'
      : 'p-4';

  return (
    <div
      className={`bg-white rounded-2xl border border-slate-200/90 shadow-card ${
        interactive ? 'hover:border-brand-300 hover:shadow-card-hover transition-all cursor-pointer' : ''
      } ${padClass} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}


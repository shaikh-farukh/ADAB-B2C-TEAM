import { useId } from 'react';

export default function Input({
  label,
  error,
  helperText,
  id,
  className = '',
  inputClassName = '',
  leftIcon,
  rightSlot,
  ...props
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const descId = error ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined;

  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-slate-800 mb-1.5"
        >
          {label}
        </label>
      )}
      <div
        className={`flex items-center gap-2 min-h-[44px] px-3 rounded-xl bg-white border transition-colors ${
          error
            ? 'border-danger focus-within:ring-2 focus-within:ring-red-100'
            : 'border-slate-200 hover:border-slate-300 focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-100'
        }`}
      >
        {leftIcon && <span className="text-slate-400 shrink-0">{leftIcon}</span>}
        <input
          id={inputId}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={descId}
          className={`w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none ${inputClassName}`}
          {...props}
        />
        {rightSlot && <span className="shrink-0">{rightSlot}</span>}
      </div>
      {error && (
        <p id={`${inputId}-error`} className="mt-1 text-xs font-medium text-danger">
          {error}
        </p>
      )}
      {!error && helperText && (
        <p id={`${inputId}-helper`} className="mt-1 text-xs text-slate-500">
          {helperText}
        </p>
      )}
    </div>
  );
}


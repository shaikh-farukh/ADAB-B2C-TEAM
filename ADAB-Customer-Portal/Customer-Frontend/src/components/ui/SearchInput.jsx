import { Search, X } from 'lucide-react';

export default function SearchInput({
  value = '',
  onChange,
  onClear,
  onSubmit,
  placeholder = 'Search groceries, staples, stores...',
  id = 'adab-search-input',
  name = 'search',
  label = 'Search products and stores',
  className = '',
  inputClassName = '',
  ...props
}) {
  const handleFormSubmit = (e) => {
    if (onSubmit) {
      e.preventDefault();
      onSubmit(value);
    }
  };

  return (
    <form onSubmit={handleFormSubmit} className={`relative w-full ${className}`} role="search">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className="flex items-center gap-2.5 min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-100 transition-colors shadow-2xs">
        <Search className="w-4 h-4 text-brand-700 shrink-0" aria-hidden="true" />
        <input
          id={id}
          name={name}
          type="search"
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className={`w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none ${inputClassName}`}
          {...props}
        />
        {value && onClear && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear search"
            className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </form>
  );
}


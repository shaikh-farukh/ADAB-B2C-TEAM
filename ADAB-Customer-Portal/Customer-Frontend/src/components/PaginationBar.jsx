import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Reusable PaginationBar component for catalog, search, offers, shops, wishlist, brands, and orders.
 * Prevents large DOM mounts and ensures smooth browsing on mobile and desktop.
 */
export default function PaginationBar({
  page = 1,
  totalPages = 1,
  totalItems = null,
  pageSize = 12,
  loading = false,
  onPageChange,
  itemLabel = 'items',
  scrollContainerRef = null
}) {
  const safeTotalPages = Math.max(1, Number(totalPages) || 1);
  const safePage = Math.min(Math.max(1, Number(page) || 1), safeTotalPages);

  if (safeTotalPages <= 1 && (totalItems === null || totalItems <= pageSize)) {
    return null;
  }

  const handleSelectPage = (nextPage) => {
    const clamped = Math.min(Math.max(1, nextPage), safeTotalPages);
    if (clamped === safePage || loading) return;
    if (onPageChange) onPageChange(clamped);
    if (scrollContainerRef?.current && typeof scrollContainerRef.current.scrollTo === 'function') {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Build compact page number sequence with ellipsis for desktop
  const getPageNumbers = () => {
    if (safeTotalPages <= 7) {
      return Array.from({ length: safeTotalPages }, (_, i) => i + 1);
    }
    const pages = [1];
    if (safePage > 3) pages.push('ellipsis-start');
    const start = Math.max(2, safePage - 1);
    const end = Math.min(safeTotalPages - 1, safePage + 1);
    for (let p = start; p <= end; p++) {
      pages.push(p);
    }
    if (safePage < safeTotalPages - 2) pages.push('ellipsis-end');
    pages.push(safeTotalPages);
    return pages;
  };

  const startItem = totalItems ? (safePage - 1) * pageSize + 1 : null;
  const endItem = totalItems ? Math.min(safePage * pageSize, totalItems) : null;

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-5 pb-2 border-t border-gray-100">
      {totalItems !== null && totalItems > 0 ? (
        <div className="text-[11px] sm:text-xs font-semibold text-gray-500">
          Showing <span className="font-extrabold text-gray-800">{startItem}–{endItem}</span> of{' '}
          <span className="font-extrabold text-gray-800">{totalItems}</span> {itemLabel}
        </div>
      ) : (
        <div className="hidden sm:block text-xs font-semibold text-gray-500">
          Page <span className="font-extrabold text-gray-800">{safePage}</span> of{' '}
          <span className="font-extrabold text-gray-800">{safeTotalPages}</span>
        </div>
      )}

      <div className="flex items-center justify-center gap-1.5 sm:gap-2">
        <button
          type="button"
          disabled={loading || safePage <= 1}
          onClick={() => handleSelectPage(safePage - 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 sm:px-3.5 sm:py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-50 hover:border-emerald-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-2xs transition"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Previous</span>
        </button>

        {/* Numbered page pills on tablet/desktop */}
        <div className="hidden sm:flex items-center gap-1">
          {getPageNumbers().map((entry) =>
            typeof entry === 'string' ? (
              <span key={entry} className="px-2 text-xs text-gray-400 font-bold select-none">
                …
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                disabled={loading}
                onClick={() => handleSelectPage(entry)}
                aria-current={entry === safePage ? 'page' : undefined}
                className={`min-w-[32px] h-8 px-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  entry === safePage
                    ? 'bg-[#18753C] text-white shadow-xs'
                    : 'bg-white border border-gray-200 text-gray-700 hover:bg-emerald-50 hover:border-emerald-300'
                }`}
              >
                {entry}
              </button>
            )
          )}
        </div>

        {/* Compact mobile page indicator */}
        <span className="sm:hidden text-xs font-extrabold text-gray-700 bg-white border border-gray-200 px-3 py-1.5 rounded-xl shadow-2xs">
          Page {safePage} of {safeTotalPages}
        </span>

        <button
          type="button"
          disabled={loading || safePage >= safeTotalPages}
          onClick={() => handleSelectPage(safePage + 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 sm:px-3.5 sm:py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-50 hover:border-emerald-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-2xs transition"
        >
          <span>Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}


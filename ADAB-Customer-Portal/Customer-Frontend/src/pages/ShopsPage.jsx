import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/api';
import PaginationBar from '../components/PaginationBar';
import StoreCard from '../components/StoreCard';
import { Store, Search, RefreshCw, AlertCircle, X } from 'lucide-react';
import { StoreCardSkeleton } from '../components/ui/Skeleton';
import { DELIVERY_ETA } from '../constants/branding';

const STORES_PAGE_SIZE = 12;

export default function ShopsPage({ onNavigate, selectedAddress }) {
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);
  const [searchFilter, setSearchFilter] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [page, setPage] = useState(1);

  const hasFetchedRef = useRef(false);
  const inFlightRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const fetchStores = useCallback(async (force = false) => {
    if (inFlightRef.current) return;
    if (!force && hasFetchedRef.current) return;

    hasFetchedRef.current = true;
    inFlightRef.current = true;
    if (force) {
      setLoading(true);
      setError(null);
    }

    try {
      const locationParams = {};
      if (selectedAddress?.latitude) locationParams.latitude = selectedAddress.latitude;
      if (selectedAddress?.longitude) locationParams.longitude = selectedAddress.longitude;
      if (selectedAddress?.pincode) locationParams.pincode = selectedAddress.pincode;
      if (selectedAddress?.city) locationParams.city = selectedAddress.city;

      const res = await api.get('/catalog/sellers', { params: locationParams });
      if (!isMountedRef.current) return;
      const list = res.data?.data ?? res.data;
      setStores(Array.isArray(list) ? list : []);
      setHasLoaded(true);
      setError(null);
    } catch (err) {
      hasFetchedRef.current = false;
      if (!isMountedRef.current) return;
      console.error('Error fetching stores:', err);
      setError(err.response?.data?.message || 'Unable to load local stores. Please try again.');
    } finally {
      inFlightRef.current = false;
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, [selectedAddress]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchStores(false);
  }, [fetchStores]);

  const lastAddressRef = useRef(null);
  useEffect(() => {
    const key = selectedAddress ? `${selectedAddress.id || ''}_${selectedAddress.latitude || ''}_${selectedAddress.longitude || ''}_${selectedAddress.pincode || ''}_${selectedAddress.city || ''}` : 'guest';
    if (lastAddressRef.current !== null && lastAddressRef.current !== key) {
      fetchStores(true);
    }
    lastAddressRef.current = key;
  }, [selectedAddress, fetchStores]);

  const filteredStores = useMemo(
    () =>
      stores.filter(shop => {
        const matchesSearch =
          !searchFilter ||
          (shop.name || '').toLowerCase().includes(searchFilter.toLowerCase()) ||
          (shop.area || '').toLowerCase().includes(searchFilter.toLowerCase());
        const matchesCategory =
          selectedCategory === 'ALL' ||
          (Array.isArray(shop.tags) && shop.tags.some(t => t.toLowerCase().includes(selectedCategory.toLowerCase())));
        return matchesSearch && matchesCategory;
      }),
    [stores, searchFilter, selectedCategory]
  );

  const totalPages = Math.max(1, Math.ceil(filteredStores.length / STORES_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedStores = useMemo(
    () => filteredStores.slice((safePage - 1) * STORES_PAGE_SIZE, safePage * STORES_PAGE_SIZE),
    [filteredStores, safePage]
  );

  return (
    <div className="animate-fade-in pb-4 md:pb-2 space-y-5">
      {/* Compact Header Strip (no duplicate H1 or internal jargon) */}
      <div className="hero-mesh-emerald rounded-2xl p-4 sm:p-6 relative overflow-hidden shadow-card text-white">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="max-w-xl">
            <span className="text-[11px] font-bold uppercase tracking-wider text-brand-300">
              Verified Partners
            </span>
            <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white leading-tight">
              Local Neighbourhood Stores
            </h2>
            <p className="text-xs sm:text-sm text-brand-100 mt-1 leading-relaxed">
              Shop directly from trusted local stores near you ({DELIVERY_ETA}).
            </p>
          </div>

          <div className="relative w-full md:max-w-sm shrink-0">
            <label htmlFor="shops-search-input" className="sr-only">
              Search shops by name or area
            </label>
            <Search className="w-4 h-4 text-brand-700 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              id="shops-search-input"
              name="shops_search"
              type="search"
              placeholder="Search shops or area..."
              value={searchFilter}
              onChange={(e) => {
                setSearchFilter(e.target.value);
                setPage(1);
              }}
              className="w-full h-11 bg-white text-slate-900 border-0 rounded-xl pl-10 pr-9 text-sm font-medium placeholder:text-slate-400 shadow-sm outline-none focus:ring-2 focus:ring-amber-300/70 transition-all"
            />
            {searchFilter && (
              <button
                type="button"
                aria-label="Clear store search"
                onClick={() => setSearchFilter('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Stores Section */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {[...Array(4)].map((_, i) => (
            <StoreCardSkeleton key={i} />
          ))}
        </div>
      ) : error ? (
        <div className="bg-white rounded-3xl border border-red-100 p-8 text-center max-w-md mx-auto shadow-sm my-8">
          <div className="w-12 h-12 bg-red-50 text-red-500 rounded-2xl flex items-center justify-center mx-auto mb-3">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h3 className="font-extrabold text-gray-900 text-base mb-1">Failed to Load Stores</h3>
          <p className="text-xs text-gray-500 mb-4">{error}</p>
          <button
            type="button"
            disabled={loading}
            onClick={() => fetchStores(true)}
            className="px-5 py-2.5 bg-brand-700 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Retry
          </button>
        </div>
      ) : hasLoaded ? (
        <>
          {/* Control Bar: Stores count & Category Pills */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div className="flex items-center gap-2">
              <Store className="w-4 h-4 text-brand-700" />
              <h2 className="font-black text-gray-900 text-base">
                All Stores ({filteredStores.length})
              </h2>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto hide-scroll pb-1 pr-2">
              {['ALL', 'Grocery', 'Supermarket', 'Fresh'].map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setPage(1);
                  }}
                  className={`px-3.5 py-1.5 min-h-[36px] rounded-full text-xs font-semibold transition cursor-pointer shrink-0 whitespace-nowrap ${
                    selectedCategory === cat
                      ? 'bg-brand-700 text-white shadow-xs'
                      : 'bg-white text-slate-700 border border-slate-200 hover:border-brand-300 hover:bg-brand-50'
                  }`}
                >
                  {cat === 'ALL' ? 'All Merchants' : cat}
                </button>
              ))}
            </div>
          </div>

          {filteredStores.length > 0 ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                {paginatedStores.map((shop) => (
                  <StoreCard
                    key={shop.id}
                    shop={shop}
                    variant="vertical"
                    onNavigate={onNavigate}
                  />
                ))}
              </div>
              <PaginationBar
                page={safePage}
                totalPages={totalPages}
                totalItems={filteredStores.length}
                pageSize={STORES_PAGE_SIZE}
                onPageChange={setPage}
                itemLabel="stores"
              />
            </>
          ) : (
            <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center shadow-sm">
              <Store className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <h3 className="font-black text-base text-gray-900">No stores found</h3>
              <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                No merchants match "{searchFilter}". Try clearing your search query to see all local partner shops.
              </p>
              <button
                onClick={() => setSearchFilter('')}
                className="mt-4 px-4 py-2 bg-brand-700 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition"
              >
                Show All Stores
              </button>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}

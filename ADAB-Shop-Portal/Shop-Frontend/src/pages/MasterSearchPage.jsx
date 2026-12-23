import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { sellerApi } from '../api/sellerApi';
import { useTranslation } from '../context/LanguageContext';

const QUICK_TAGS = ['Oil', 'Rice', 'Kurti', 'Dal', 'Masala', 'Milk'];

export default function MasterSearchPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryFromUrl = searchParams.get('q') || '';

  const [searchInput, setSearchInput] = useState(queryFromUrl);
  const [debouncedSearch, setDebouncedSearch] = useState(queryFromUrl);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedDistance, setSelectedDistance] = useState('all');
  const [sortBy, setSortBy] = useState('price');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const toastTimerRef = useRef(null);

  const [cart, setCart] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('adab_buy_cart') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(''), 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const handleCartUpdate = () => {
      try {
        const saved = JSON.parse(localStorage.getItem('adab_buy_cart') || '[]');
        setCart(Array.isArray(saved) ? saved : []);
      } catch {
        setCart([]);
      }
    };
    window.addEventListener('adab-cart-updated', handleCartUpdate);
    return () => window.removeEventListener('adab-cart-updated', handleCartUpdate);
  }, []);

  // Sync URL query param updates (e.g. from header search bar)
  useEffect(() => {
    setSearchInput(queryFromUrl);
    setDebouncedSearch(queryFromUrl);
  }, [queryFromUrl]);

  // Debounce typed search input before querying backend
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchSearchItems = useCallback(async (keyword) => {
    try {
      setLoading(true);
      setError(null);
      const q = (keyword || '').trim() || undefined;
      const res = await sellerApi.getNearbyCatalog(q ? { q } : undefined);
      const raw = res?.data !== undefined ? res.data : res;
      const nearbyList = Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []);

      const normalized = [];
      const seenIds = new Set();

      for (const item of nearbyList) {
        if (item?.id && !seenIds.has(item.id)) {
          seenIds.add(item.id);
          normalized.push({
            id: item.id,
            name: item.name || item.title || 'Product',
            store_id: item.store_id,
            store: item.store_name || 'Verified Supplier Store',
            store_city: item.store_city || '',
            dist: Number(item.distance_km ?? 3),
            price: Number(item.price || item.sell_price || item.mrp || 0),
            mrp: Number(item.mrp || 0),
            unit: item.unit || 'unit',
            stock_qty: Number(item.stock_qty ?? 0),
            rating: item.store_rating ? Number(item.store_rating).toFixed(1) : '4.8',
            minOrder: Number(item.min_order || item.min_order_qty || 1),
            cat: item.category ? String(item.category).trim() : 'General',
            brand_tag: item.brand_tag || '',
            barcode: item.barcode || '',
            image_url: item.image_url || null,
            credit_allowed: Boolean(item.credit_allowed),
            credit_days: item.credit_days || '14',
            delivery_options: Array.isArray(item.delivery_options) ? item.delivery_options : []
          });
        }
      }

      setResults(normalized);
    } catch (err) {
      console.error('Error fetching master search from live catalog:', err);
      setError(err.response?.data?.error || err.message || 'Could not search supplier stores right now.');
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSearchItems(debouncedSearch);
  }, [debouncedSearch, fetchSearchItems]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    setDebouncedSearch(trimmed);
    setSearchParams(trimmed ? { q: trimmed } : {});
  };

  const handleTagClick = (tag) => {
    const next = searchInput.trim().toLowerCase() === tag.toLowerCase() ? '' : tag;
    setSearchInput(next);
    setDebouncedSearch(next);
    setSearchParams(next ? { q: next } : {});
  };

  const handleAddToCart = (item, goToCart = false) => {
    try {
      const existingCart = JSON.parse(localStorage.getItem('adab_buy_cart') || '[]');
      const cartArray = Array.isArray(existingCart) ? existingCart : [];
      const itemMinOrder = Number(item.minOrder || item.min_order || 1);

      const existingIdx = cartArray.findIndex((ci) => ci.id === item.id);
      let updatedCart;
      if (existingIdx >= 0) {
        updatedCart = [...cartArray];
        const currentQty = Number(updatedCart[existingIdx].quantity || itemMinOrder);
        updatedCart[existingIdx] = {
          ...updatedCart[existingIdx],
          quantity: currentQty + itemMinOrder
        };
      } else {
        const newCartItem = {
          id: item.id,
          name: item.name,
          image_url: item.image_url || null,
          store_id: item.store_id,
          store_name: item.store || 'Verified ADAB Merchant',
          distance_km: item.dist ?? 3,
          price: Number(item.price) || 0,
          mrp: Number(item.mrp) || 0,
          quantity: itemMinOrder,
          min_order: itemMinOrder,
          unit: item.unit || 'unit',
          category: item.cat || 'General',
          credit_allowed: item.credit_allowed,
          credit_days: item.credit_days,
          delivery_options: item.delivery_options || []
        };
        updatedCart = [...cartArray, newCartItem];
      }

      localStorage.setItem('adab_buy_cart', JSON.stringify(updatedCart));
      setCart(updatedCart);
      window.dispatchEvent(new Event('adab-cart-updated'));

      if (goToCart) {
        navigate('/buycart');
      } else {
        showToast(`Added "${item.name}" to Purchase Cart!`);
      }
    } catch (err) {
      console.error('Failed to update buy cart:', err);
      showToast(`Could not add "${item.name}" to cart.`);
    }
  };

  // Derive category filter options from live catalog + common categories
  const categoryOptions = useMemo(() => {
    const defaults = ['Grocery', 'Dairy', 'Spices', 'Beverages', 'Snacks', 'Clothing'];
    const dynamic = results.map((r) => r.cat).filter(Boolean);
    const seen = new Set();
    const list = [];
    for (const c of [...dynamic, ...defaults]) {
      const key = c.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(c);
      }
    }
    return list;
  }, [results]);

  const filteredResults = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    return results
      .filter((item) => {
        const matchesCat =
          selectedCategory === 'all' ||
          item.cat.toLowerCase().includes(selectedCategory.toLowerCase());
        const matchesDist =
          selectedDistance === 'all' || item.dist <= Number(selectedDistance);
        const matchesQuery =
          !q ||
          item.name.toLowerCase().includes(q) ||
          item.store.toLowerCase().includes(q) ||
          item.cat.toLowerCase().includes(q) ||
          item.brand_tag.toLowerCase().includes(q) ||
          item.barcode.toLowerCase().includes(q);
        return matchesCat && matchesDist && matchesQuery;
      })
      .sort((a, b) => {
        if (sortBy === 'price') return a.price - b.price;
        if (sortBy === 'near') return a.dist - b.dist;
        if (sortBy === 'rating') return Number(b.rating) - Number(a.rating);
        return 0;
      });
  }, [results, selectedCategory, selectedDistance, searchInput, sortBy]);

  return (
    <section id="sec-mastersearch" className="space-y-4 relative max-w-6xl mx-auto pb-10">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-gray-900 text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-2.5 text-xs font-bold animate-in fade-in slide-in-from-bottom-2 duration-200">
          <i className="fa-solid fa-circle-check text-emerald-400 text-base"></i>
          <span>{toastMessage}</span>
          <Link to="/buycart" className="ml-2 underline text-blue-300 hover:text-blue-200 text-xs">
            View Cart
          </Link>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-gray-900">{t('searchBuyTitle', 'Search & Buy Anything')}</h1>
          <p className="text-sm text-gray-500">{t('searchBuySubtitle', 'Search all registered supplier stores across ADAB — compare prices and restock')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/buy" className="btn-soft !text-xs flex items-center gap-1.5">
            <i className="fa-solid fa-store text-emerald-600"></i>
            <span>Nearby Stores &amp; Map</span>
          </Link>
          <Link to="/catalog" className="btn-soft !text-xs flex items-center gap-1.5">
            <i className="fa-solid fa-boxes-packing text-indigo-600"></i>
            <span>FMCG Cartons</span>
          </Link>
        </div>
      </div>

      <div className="card p-5 border-2 border-blue-200 bg-gradient-to-r from-blue-50 to-white">
        <form onSubmit={handleSearchSubmit} className="relative">
          <i className="fa-solid fa-search absolute left-4 top-1/2 -translate-y-1/2 text-blue-600 text-lg"></i>
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t('searchBuyPlaceholder', 'e.g. sunflower oil, kurti, rice 25kg, garam masala...')}
            className="w-full pl-12 pr-24 py-4 rounded-2xl border-2 border-blue-200 text-base outline-none focus:border-blue-500 bg-white"
          />
          <button type="submit" className="absolute right-3 top-1/2 -translate-y-1/2 btn-primary !text-xs !py-2 !px-4 cursor-pointer">
            {t('search', 'Search')}
          </button>
        </form>

        <div className="flex gap-2 mt-3 flex-wrap text-xs font-bold">
          {QUICK_TAGS.map((tag) => {
            const isActive = searchInput.trim().toLowerCase() === tag.toLowerCase();
            return (
              <button
                key={tag}
                type="button"
                onClick={() => handleTagClick(tag)}
                className={`px-3 py-1.5 rounded-full border transition cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white border-gray-200 hover:border-blue-300 hover:text-blue-700'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <select
          aria-label="Filter by category"
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white"
        >
          <option value="all">All Categories</option>
          {categoryOptions.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
        <select
          aria-label="Filter by distance"
          value={selectedDistance}
          onChange={(e) => setSelectedDistance(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white"
        >
          <option value="all">Any Distance</option>
          <option value="5">Within 5 km</option>
          <option value="15">Within 15 km</option>
          <option value="50">Within 50 km</option>
        </select>
        <select
          aria-label="Sort results"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white"
        >
          <option value="price">Lowest Price</option>
          <option value="near">Nearest Store</option>
          <option value="rating">Best Rated</option>
        </select>
        {cart.length > 0 && (
          <Link
            to="/buycart"
            className="sm:ml-auto px-3 py-2 rounded-xl bg-blue-100 text-blue-800 text-xs font-bold flex items-center gap-1.5 justify-center hover:bg-blue-200 transition"
          >
            <i className="fa-solid fa-cart-shopping"></i> {cart.length} items in Cart
            <i className="fa-solid fa-arrow-right text-[10px] ml-1"></i>
          </Link>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-3">
          <span>
            <i className="fa-solid fa-triangle-exclamation mr-1.5"></i>
            {error}
          </span>
          <button
            type="button"
            onClick={() => fetchSearchItems(debouncedSearch)}
            className="px-3 py-1.5 bg-rose-600 text-white rounded-lg font-bold hover:bg-rose-700 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      <div className="space-y-3">
        {loading ? (
          <div className="card p-8 text-center text-gray-500 text-sm">
            <i className="fa-solid fa-spinner fa-spin mr-2"></i> Searching live stores nationwide...
          </div>
        ) : filteredResults.length === 0 ? (
          <div className="card p-8 text-center text-gray-500">
            <i className="fa-solid fa-search text-3xl text-gray-300 mb-3 block"></i>
            <div className="font-bold text-gray-800">No products found</div>
            <p className="text-sm mt-1 text-gray-400">
              {searchInput ? `No live merchant listings match "${searchInput}". Try another keyword.` : 'No live merchant listings found for the selected filter.'}
            </p>
          </div>
        ) : (
          filteredResults.map((item) => {
            const hasSavings = item.mrp > item.price && item.price > 0;
            return (
              <div key={item.id} className="card p-4 hover:border-blue-300 transition">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex gap-3 items-start sm:items-center">
                    <div className="w-14 h-14 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-700 text-xl font-bold shrink-0 overflow-hidden">
                      {item.image_url ? (
                        <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
                      ) : (
                        <i className="fa-solid fa-box-open"></i>
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-gray-900">{item.name}</span>
                        <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 text-[10px] font-bold">
                          {item.cat}
                        </span>
                        {item.credit_allowed && (
                          <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-bold">
                            {item.credit_days}d Credit
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        {item.store}{item.store_city ? ` (${item.store_city})` : ''} • {item.dist} km • ★ {item.rating} • Min Order: {item.minOrder} {item.unit}
                        {item.stock_qty > 0 && (
                          <span className="ml-2 text-emerald-700 font-semibold">• In stock ({item.stock_qty})</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap justify-end">
                    <div className="text-right mr-1">
                      <div className="text-xl font-extrabold text-green-700">
                        ₹{item.price} <span className="text-xs font-medium text-gray-500">/ {item.unit}</span>
                      </div>
                      {hasSavings ? (
                        <div className="text-[10px] text-gray-400">
                          MRP <span className="line-through">₹{item.mrp}</span> • Direct Merchant Price
                        </div>
                      ) : (
                        <div className="text-[10px] text-gray-400">Direct Merchant Price</div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddToCart(item, false)}
                      className="btn-soft !text-xs whitespace-nowrap cursor-pointer"
                    >
                      <i className="fa-solid fa-cart-plus mr-1"></i> Add to Cart
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddToCart(item, true)}
                      className="btn-primary !text-xs !py-2 !px-3 whitespace-nowrap cursor-pointer"
                    >
                      Buy Now
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

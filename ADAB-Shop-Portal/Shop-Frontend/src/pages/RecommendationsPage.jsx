import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { sellerApi } from '../api/sellerApi';
import listingService from '../services/listingService';
import { useTranslation } from '../context/LanguageContext';

export default function RecommendationsPage() {
  const { t } = useTranslation();
  const [productsToSell, setProductsToSell] = useState([]);
  const [restockAlerts, setRestockAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('sell'); // 'sell' | 'buy'
  const [searchQuery, setSearchQuery] = useState('');
  const [busyIds, setBusyIds] = useState({});
  const [adoptedIds, setAdoptedIds] = useState({});
  const [toastMessage, setToastMessage] = useState('');
  const toastTimerRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(''), 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const loadRecommendations = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await sellerApi.getRecommendations();
      const raw = res?.data !== undefined ? res.data : res;
      const payload = raw?.data !== undefined ? raw.data : raw;

      if (Array.isArray(payload)) {
        // Legacy array format fallback
        setProductsToSell(payload);
        setRestockAlerts([]);
      } else if (payload && typeof payload === 'object') {
        setProductsToSell(Array.isArray(payload.productsToSell) ? payload.productsToSell : []);
        setRestockAlerts(Array.isArray(payload.restockAlerts) ? payload.restockAlerts : []);
      } else {
        setProductsToSell([]);
        setRestockAlerts([]);
      }
    } catch (err) {
      console.error('Failed to load recommendations:', err);
      setError(err.response?.data?.error || err.message || 'Could not load AI restock recommendations.');
      setProductsToSell([]);
      setRestockAlerts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  const handleAdoptProduct = async (item) => {
    if (!item?.id || busyIds[item.id]) return;
    try {
      setBusyIds((prev) => ({ ...prev, [item.id]: true }));
      const sellPrice = Number(item.mrp || item.price || 0);
      const stockQty = Number(item.case_size || 20);
      await sellerApi.adoptMasterCatalogItem({
        masterCatalogId: item.id,
        sellPrice,
        stockQty
      });
      setAdoptedIds((prev) => ({ ...prev, [item.id]: true }));
      showToast(`Added "${item.name}" to your Store POS!`);
    } catch (err) {
      showToast(err.response?.data?.error || err.message || `Could not add "${item.name}" to store.`);
    } finally {
      setBusyIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  const handleQuickRestock = async (item, addQty = 20) => {
    if (!item?.id || busyIds[item.id]) return;
    try {
      setBusyIds((prev) => ({ ...prev, [item.id]: true }));
      const nextQty = Number(item.stock_qty || 0) + addQty;
      await listingService.updateListing(item.id, { stock_qty: nextQty });
      setRestockAlerts((prev) =>
        prev
          .map((r) =>
            r.id === item.id
              ? {
                  ...r,
                  stock_qty: nextQty,
                  urgency: nextQty <= 5 ? 'HIGH' : 'MEDIUM',
                  badge: `Updated · ${nextQty} in stock`
                }
              : r
          )
          .filter((r) => r.stock_qty <= 15)
      );
      showToast(`Updated stock for "${item.name}" to ${nextQty} ${item.unit || 'units'}.`);
    } catch (err) {
      showToast(err.response?.data?.error || err.message || `Failed to update stock for "${item.name}".`);
    } finally {
      setBusyIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  const filteredSellItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return productsToSell;
    return productsToSell.filter(
      (item) =>
        (item.name || '').toLowerCase().includes(q) ||
        (item.brand || '').toLowerCase().includes(q) ||
        (item.category || '').toLowerCase().includes(q)
    );
  }, [productsToSell, searchQuery]);

  const filteredRestockItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return restockAlerts;
    return restockAlerts.filter(
      (item) =>
        (item.name || '').toLowerCase().includes(q) ||
        (item.brand || '').toLowerCase().includes(q) ||
        (item.category || '').toLowerCase().includes(q)
    );
  }, [restockAlerts, searchQuery]);

  const criticalCount = useMemo(
    () => restockAlerts.filter((r) => Number(r.stock_qty || 0) <= 0).length,
    [restockAlerts]
  );

  return (
    <section id="sec-recommendations" className="space-y-4 max-w-6xl mx-auto pb-10 relative">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-gray-900 text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-2.5 text-xs font-bold">
          <i className="fa-solid fa-circle-check text-emerald-400 text-base"></i>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-extrabold text-gray-900">
              {t('navSmartRestock', 'Smart AI Restock')}
            </h1>
            <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-extrabold">
              AI Signals
            </span>
          </div>
          <p className="text-sm text-gray-500">
            {t('recSubtitle', 'AI-driven market demand — what to sell, what to restock, and low-stock alerts')}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={loadRecommendations}
            disabled={loading}
            className="btn-soft !text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <i className={`fa-solid fa-rotate-right ${loading ? 'fa-spin' : ''}`}></i>
            <span>Refresh</span>
          </button>
          <Link to="/mastersearch" className="btn-soft !text-xs flex items-center gap-1.5">
            <i className="fa-solid fa-magnifying-glass text-blue-600"></i>
            <span>Search &amp; Buy</span>
          </Link>
          <Link to="/catalog" className="btn-soft !text-xs flex items-center gap-1.5">
            <i className="fa-solid fa-book-open text-indigo-600"></i>
            <span>FMCG Catalog</span>
          </Link>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('sell')}
          className={`card p-4 text-left transition cursor-pointer border-2 ${
            activeTab === 'sell' ? 'border-purple-400 bg-purple-50/30' : 'border-gray-200 hover:border-gray-300'
          }`}
        >
          <div className="text-xs text-gray-500 font-bold uppercase">New Product Ideas</div>
          <div className="text-2xl font-extrabold text-purple-800 mt-1">{productsToSell.length}</div>
          <div className="text-[11px] text-gray-500 mt-0.5">High-margin items not yet in your store</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('buy')}
          className={`card p-4 text-left transition cursor-pointer border-2 ${
            activeTab === 'buy' ? 'border-amber-400 bg-amber-50/30' : 'border-gray-200 hover:border-gray-300'
          }`}
        >
          <div className="text-xs text-gray-500 font-bold uppercase">Low Stock Alerts</div>
          <div className="text-2xl font-extrabold text-amber-700 mt-1">{restockAlerts.length}</div>
          <div className="text-[11px] text-gray-500 mt-0.5">Active store items at or below 15 units</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('buy')}
          className="card p-4 text-left border-2 border-gray-200 hover:border-rose-300 transition cursor-pointer"
        >
          <div className="text-xs text-gray-500 font-bold uppercase">Out of Stock (Critical)</div>
          <div className="text-2xl font-extrabold text-rose-600 mt-1">{criticalCount}</div>
          <div className="text-[11px] text-rose-600 font-semibold mt-0.5">Immediate restock recommended</div>
        </button>
      </div>

      {/* Tabs & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab('sell')}
            className={`px-4 py-2 rounded-xl text-sm font-bold cursor-pointer transition ${
              activeTab === 'sell' ? 'tab-on' : 'tab-off'
            }`}
          >
            {t('recTabSell', 'Products to Sell')} ({productsToSell.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('buy')}
            className={`px-4 py-2 rounded-xl text-sm font-bold cursor-pointer transition ${
              activeTab === 'buy' ? 'tab-on' : 'tab-off'
            }`}
          >
            {t('recTabBuy', 'Restock Alerts')} ({restockAlerts.length})
          </button>
        </div>

        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filter by product, brand, or category..."
          className="px-3.5 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm outline-none focus:border-purple-500 bg-white min-w-[220px]"
        />
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-3">
          <span>
            <i className="fa-solid fa-triangle-exclamation mr-1.5"></i>
            {error}
          </span>
          <button
            type="button"
            onClick={loadRecommendations}
            className="px-3 py-1.5 bg-rose-600 text-white rounded-lg font-bold hover:bg-rose-700 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {loading && (
        <div className="card p-8 text-center text-gray-500 text-sm">
          <i className="fa-solid fa-spinner fa-spin mr-2 text-purple-600"></i>
          {t('recGenerating', 'Generating recommendation signals...')}
        </div>
      )}

      {/* TAB 1: PRODUCTS TO SELL */}
      {!loading && activeTab === 'sell' && (
        <div id="recPanelSell" className="space-y-4">
          <div className="card p-4 bg-indigo-50 border-indigo-200 text-sm text-indigo-900">
            <i className="fa-solid fa-lightbulb mr-1.5"></i>
            {t('recMarketInsights', 'Market Insights: High-margin products not yet in your store catalog.')}
          </div>

          {filteredSellItems.length === 0 ? (
            <div className="card p-8 text-center text-gray-500 text-sm">
              <i className="fa-solid fa-check-circle text-3xl text-emerald-400 mb-2 block"></i>
              <div className="font-bold text-gray-800">All matching catalog recommendations are already stocked!</div>
              <p className="text-xs text-gray-400 mt-1">
                Browse the full National FMCG Catalog or Search &amp; Buy to discover more wholesale items.
              </p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredSellItems.map((item, idx) => {
                const isAdopted = Boolean(adoptedIds[item.id]);
                const isBusy = Boolean(busyIds[item.id]);
                const mrpVal = Number(item.mrp || (Number(item.price || 0) * 1.25).toFixed(0));
                const buyVal = Number(item.price || 0);
                return (
                  <div key={item.id || idx} className="card p-4 flex flex-col justify-between gap-3 hover:border-purple-300 transition">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                          {item.badge || '+180% searches'}
                        </span>
                        {item.category && (
                          <span className="text-[10px] text-gray-400 font-semibold truncate">{item.category}</span>
                        )}
                      </div>

                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 rounded-xl bg-slate-50 border border-gray-100 flex items-center justify-center shrink-0 overflow-hidden text-indigo-400">
                          {item.image_url ? (
                            <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
                          ) : (
                            <i className="fa-solid fa-box-open text-lg"></i>
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-gray-900 text-sm leading-snug">{item.name}</h3>
                          {item.brand && <div className="text-[11px] text-gray-500 font-medium">{item.brand}</div>}
                        </div>
                      </div>

                      <p className="text-xs text-gray-600 mt-2.5">
                        Buy ₹{buyVal} · MRP ₹{mrpVal} ·{' '}
                        <span className="text-green-700 font-bold">{item.profit_margin || 20}% margin</span>
                      </p>
                    </div>

                    <div className="flex gap-2 pt-2 border-t border-gray-100">
                      {item.source === 'master_catalog' ? (
                        <>
                          <button
                            type="button"
                            disabled={isAdopted || isBusy}
                            onClick={() => handleAdoptProduct(item)}
                            className={`btn-primary flex-1 !text-xs text-center cursor-pointer disabled:opacity-60 ${
                              isAdopted ? '!bg-emerald-600' : ''
                            }`}
                          >
                            {isAdopted ? 'Added to Store ✓' : isBusy ? 'Adding...' : t('recAddToStore', 'Add to My Store')}
                          </button>
                          <Link
                            to={`/catalog/${item.id}`}
                            className="btn-soft !text-xs text-center whitespace-nowrap"
                          >
                            Order Cartons
                          </Link>
                        </>
                      ) : (
                        <Link
                          to={`/mastersearch?q=${encodeURIComponent(item.name || '')}`}
                          className="btn-primary flex-1 !text-xs text-center"
                        >
                          Compare Suppliers
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: RESTOCK ALERTS */}
      {!loading && activeTab === 'buy' && (
        <div id="recPanelBuy" className="space-y-4">
          <div className="card p-4 bg-amber-50 border-amber-200 text-sm text-amber-900">
            <i className="fa-solid fa-triangle-exclamation mr-1.5"></i>
            Restock Alerts: Active items in your store inventory running low (15 units or fewer).
          </div>

          {filteredRestockItems.length === 0 ? (
            <div className="card p-8 text-center text-gray-500 text-sm">
              <i className="fa-solid fa-boxes-stacked text-3xl text-emerald-400 mb-2 block"></i>
              <div className="font-bold text-gray-800">All store inventory levels are healthy!</div>
              <p className="text-xs text-gray-400 mt-1">
                No active listings are currently below 15 units.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredRestockItems.map((item) => {
                const isBusy = Boolean(busyIds[item.id]);
                const urgencyClass =
                  item.urgency === 'CRITICAL'
                    ? 'bg-rose-100 text-rose-800 border-rose-200'
                    : item.urgency === 'HIGH'
                      ? 'bg-amber-100 text-amber-800 border-amber-200'
                      : 'bg-yellow-50 text-yellow-800 border-yellow-200';
                return (
                  <div
                    key={item.id}
                    className="card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:border-amber-300 transition"
                  >
                    <div className="flex items-start sm:items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0 overflow-hidden text-amber-700">
                        {item.image_url ? (
                          <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
                        ) : (
                          <i className="fa-solid fa-boxes-stacked"></i>
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-gray-900 text-sm">{item.name}</h3>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${urgencyClass}`}>
                            {item.badge || `${item.stock_qty} left`}
                          </span>
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          {item.category || 'General'} · Current Stock: <strong>{item.stock_qty} {item.unit}</strong> ·
                          Suggested Order: <strong className="text-purple-700">+{item.recommended_qty || 20} {item.unit}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap justify-end">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleQuickRestock(item, 20)}
                        className="btn-soft !text-xs cursor-pointer whitespace-nowrap disabled:opacity-50"
                      >
                        {isBusy ? 'Updating...' : '+20 Quick Stock'}
                      </button>
                      {item.manufacturer_product_id ? (
                        <Link
                          to={`/catalog/${item.manufacturer_product_id}`}
                          className="btn-primary !text-xs !py-2 !px-3 whitespace-nowrap"
                        >
                          Order Cartons
                        </Link>
                      ) : (
                        <Link
                          to={`/mastersearch?q=${encodeURIComponent(item.name || '')}`}
                          className="btn-primary !text-xs !py-2 !px-3 whitespace-nowrap"
                        >
                          Find Suppliers
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

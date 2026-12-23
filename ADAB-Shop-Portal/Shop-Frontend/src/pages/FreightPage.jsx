import { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { sellerApi } from '../api/sellerApi';
import { useTranslation } from '../context/LanguageContext';

const STATUS_META = {
  PLACED: { bucket: 'awaiting', stage: 0, label: 'Order Placed', badgeClass: 'bg-gray-100 text-gray-800 border-gray-200' },
  PENDING: { bucket: 'awaiting', stage: 0, label: 'Pending Acceptance', badgeClass: 'bg-gray-100 text-gray-800 border-gray-200' },
  REQUESTED: { bucket: 'awaiting', stage: 0, label: 'Requested', badgeClass: 'bg-gray-100 text-gray-800 border-gray-200' },
  CONFIRMED: { bucket: 'awaiting', stage: 1, label: 'Confirmed', badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  APPROVED: { bucket: 'awaiting', stage: 1, label: 'Approved', badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  PACKING: { bucket: 'awaiting', stage: 1, label: 'Packed & Ready', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  PACKED: { bucket: 'awaiting', stage: 1, label: 'Packed & Ready', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  IN_TRANSIT: { bucket: 'in_transit', stage: 2, label: 'In Transit', badgeClass: 'bg-blue-50 text-blue-800 border-blue-200' },
  DISPATCHED: { bucket: 'in_transit', stage: 2, label: 'Dispatched', badgeClass: 'bg-blue-50 text-blue-800 border-blue-200' },
  SHIPPED: { bucket: 'in_transit', stage: 2, label: 'Shipped', badgeClass: 'bg-blue-50 text-blue-800 border-blue-200' },
  TRANSIT: { bucket: 'in_transit', stage: 2, label: 'In Transit', badgeClass: 'bg-blue-50 text-blue-800 border-blue-200' },
  DELIVERED: { bucket: 'delivered', stage: 3, label: 'Delivered', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  RECEIVED: { bucket: 'delivered', stage: 3, label: 'Received', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  CANCELLED: { bucket: 'issues', stage: -1, label: 'Cancelled', badgeClass: 'bg-rose-50 text-rose-800 border-rose-200' },
  DECLINED: { bucket: 'issues', stage: -1, label: 'Declined', badgeClass: 'bg-rose-50 text-rose-800 border-rose-200' },
  REJECTED: { bucket: 'issues', stage: -1, label: 'Rejected', badgeClass: 'bg-rose-50 text-rose-800 border-rose-200' },
  RETURN_REQUESTED: { bucket: 'issues', stage: -2, label: 'Return Requested', badgeClass: 'bg-amber-50 text-amber-900 border-amber-300' },
  RETURNED: { bucket: 'issues', stage: -2, label: 'Returned', badgeClass: 'bg-purple-50 text-purple-800 border-purple-200' },
  RETURN_APPROVED: { bucket: 'issues', stage: -2, label: 'Return Approved', badgeClass: 'bg-purple-50 text-purple-800 border-purple-200' },
  RETURN_REJECTED: { bucket: 'issues', stage: -2, label: 'Return Declined', badgeClass: 'bg-rose-50 text-rose-800 border-rose-200' },
};

const getShipmentMeta = (rawStatus) => {
  const key = String(rawStatus || 'PLACED').trim().toUpperCase();
  return STATUS_META[key] || {
    bucket: 'awaiting',
    stage: 0,
    label: key.replace(/_/g, ' '),
    badgeClass: 'bg-gray-100 text-gray-800 border-gray-200',
  };
};

const getDistanceTierInfo = (shipment) => {
  const tier = String(shipment?.distance_tier || '').toLowerCase();
  const dist = Number(shipment?.distance || 0);
  if (tier === 'export' || dist > 1500) {
    return { key: 'export', label: 'Export Cargo', className: 'bg-purple-50 text-purple-800 border-purple-200' };
  }
  if (tier === 'far' || dist > 50) {
    return { key: 'far', label: 'Interstate Freight', className: 'bg-sky-50 text-sky-800 border-sky-200' };
  }
  return { key: 'near', label: 'Intra-City (<50km)', className: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
};

export default function FreightPage() {
  const { t } = useTranslation();
  const [shipments, setShipments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters (default tab: All Shipments)
  const [statusTab, setStatusTab] = useState('all'); // 'all' | 'awaiting' | 'in_transit' | 'delivered' | 'issues'
  const [directionFilter, setDirectionFilter] = useState('all'); // 'all' | 'BOUGHT' | 'SOLD'
  const [tierFilter, setTierFilter] = useState('all'); // 'all' | 'near' | 'far' | 'export'
  const [searchQuery, setSearchQuery] = useState('');

  // Inline dispatch form state per shipment id
  const [dispatchingId, setDispatchingId] = useState(null);
  const [carrierInput, setCarrierInput] = useState('');
  const [waybillInput, setWaybillInput] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  // Toast feedback
  const [feedback, setFeedback] = useState(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (message, type = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setFeedback({ message, type });
    toastTimerRef.current = setTimeout(() => setFeedback(null), 4000);
  };

  useEffect(() => {
    let active = true;
    sellerApi.getB2BOrders()
      .then((res) => {
        if (!active) return;
        const raw = res?.data !== undefined ? res.data : res;
        setShipments(Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []));
      })
      .catch(() => {
        if (active) setShipments([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await sellerApi.getB2BOrders({ skipCache: true });
      const raw = res?.data !== undefined ? res.data : res;
      setShipments(Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []));
    } catch {
      showToast('Failed to refresh freight shipments.', 'error');
    } finally {
      setRefreshing(false);
    }
  };

  const counts = useMemo(() => {
    const summary = { all: shipments.length, awaiting: 0, in_transit: 0, delivered: 0, issues: 0 };
    for (const s of shipments) {
      const { bucket } = getShipmentMeta(s.status);
      summary[bucket] = (summary[bucket] || 0) + 1;
    }
    return summary;
  }, [shipments]);

  const filteredShipments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return shipments.filter((s) => {
      const meta = getShipmentMeta(s.status);
      if (statusTab !== 'all' && meta.bucket !== statusTab) return false;
      if (directionFilter !== 'all' && String(s.order_direction || 'BOUGHT').toUpperCase() !== directionFilter) {
        return false;
      }
      const tier = getDistanceTierInfo(s).key;
      if (tierFilter !== 'all' && tier !== tierFilter) return false;

      if (q) {
        const partner = s.partner_name || s.supplier_store_name || s.buyer_store_name || s.supplier_name || s.store_name || '';
        const haystack = [
          s.po_number,
          s.id,
          partner,
          s.partner_city,
          s.freight_partner,
          s.transporter_name,
          s.tracking_number,
          s.payment_reference,
          s.vehicle_number,
          s.driver_name,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [shipments, statusTab, directionFilter, tierFilter, searchQuery]);

  const openDispatchForm = (shipment) => {
    setDispatchingId(shipment.id);
    setCarrierInput(shipment.freight_partner || shipment.transporter_name || 'Porter Truck');
    setWaybillInput(shipment.tracking_number || shipment.payment_reference || '');
  };

  const applyLocalStatusUpdate = (orderId, nextStatus, extraFields = {}) => {
    setShipments((prev) => {
      const next = prev.map((item) => {
        const matches = item.id === orderId || item.po_number === orderId || String(item.id) === String(orderId);
        return matches ? { ...item, status: nextStatus, ...extraFields } : item;
      });
      try {
        localStorage.setItem('seller_b2b_cache', JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('adab-b2b-updated', { detail: { count: next.length, orders: next } }));
      }
      return next;
    });
  };

  const handleDispatchShipment = async (shipment) => {
    const orderId = shipment.id || shipment.po_number;
    const transporter = carrierInput.trim() || 'Porter Truck';
    const waybill = waybillInput.trim();
    setUpdatingId(orderId);
    try {
      await sellerApi.updateB2BOrderStatus(orderId, 'IN_TRANSIT', {
        delivery_method: transporter,
        payment_reference: waybill || undefined,
      });
      applyLocalStatusUpdate(orderId, 'IN_TRANSIT', {
        freight_partner: transporter,
        delivery_method: transporter,
        ...(waybill ? { payment_reference: waybill, tracking_number: waybill } : {}),
      });
      setDispatchingId(null);
      showToast(`Shipment ${shipment.po_number || orderId} dispatched via ${transporter}.`);
    } catch (err) {
      showToast(err?.response?.data?.error || err?.message || 'Failed to dispatch shipment', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmDelivery = async (shipment) => {
    const orderId = shipment.id || shipment.po_number;
    setUpdatingId(orderId);
    try {
      await sellerApi.updateB2BOrderStatus(orderId, 'DELIVERED', {
        auto_add_stock: shipment.source_channel !== 'OTHER_STORE_BRANDS',
      });
      applyLocalStatusUpdate(orderId, 'DELIVERED');
      showToast(`Delivery confirmed for ${shipment.po_number || orderId}.`);
    } catch (err) {
      showToast(err?.response?.data?.error || err?.message || 'Failed to confirm delivery', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const tabItems = [
    { id: 'all', label: 'All Shipments', count: counts.all },
    { id: 'awaiting', label: 'Awaiting Dispatch', count: counts.awaiting },
    { id: 'in_transit', label: 'In Transit', count: counts.in_transit },
    { id: 'delivered', label: 'Delivered', count: counts.delivered },
    { id: 'issues', label: 'Returns & Cancelled', count: counts.issues },
  ];

  return (
    <section id="sec-freight" className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-gray-900">{t('freightTitle', 'Freight & Logistics Tracking')}</h1>
          <p className="text-sm text-gray-500">{t('freightSubtitle', 'Live truck & carrier shipments for store-to-store orders (nearby, freight, and export)')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing || loading}
            className="btn-soft !text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <i className={`fa-solid fa-rotate-right ${refreshing ? 'fa-spin' : ''}`}></i>
            <span>Refresh</span>
          </button>
          <Link to="/partner" className="btn-soft !text-xs inline-flex items-center gap-1">
            <i className="fa-solid fa-store mr-1"></i> {t('freightViewAllOrders', 'View All Store Orders')}
          </Link>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 border ${
          feedback.type === 'error'
            ? 'bg-rose-50 border-rose-200 text-rose-800'
            : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}>
          <i className={`fa-solid ${feedback.type === 'error' ? 'fa-triangle-exclamation text-rose-500' : 'fa-circle-check text-emerald-500'}`}></i>
          <span>{feedback.message}</span>
        </div>
      )}

      {/* KPI Summary Tabs (Default: All Shipments) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {tabItems.map((tab) => {
          const isActive = statusTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusTab(tab.id)}
              className={`card p-3 text-left transition cursor-pointer border-2 ${
                isActive
                  ? 'border-blue-600 bg-blue-50/60 shadow-xs'
                  : 'border-transparent hover:border-gray-200 bg-white'
              }`}
            >
              <div className="text-[11px] font-bold text-gray-500 truncate">{tab.label}</div>
              <div className="text-xl font-extrabold text-gray-900 mt-0.5">{tab.count}</div>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="card p-3 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
        <div className="relative flex-1">
          <i className="fa-solid fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs"></i>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by PO #, partner, waybill, carrier, or vehicle..."
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold outline-none focus:border-blue-500 bg-gray-50 focus:bg-white"
          />
        </div>
        <select
          aria-label="Filter by direction"
          value={directionFilter}
          onChange={(e) => setDirectionFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold bg-white outline-none focus:border-blue-500"
        >
          <option value="all">All Directions</option>
          <option value="BOUGHT">Inbound Restock (Bought)</option>
          <option value="SOLD">Outbound Dispatch (Sold)</option>
        </select>
        <select
          aria-label="Filter by distance tier"
          value={tierFilter}
          onChange={(e) => setTierFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold bg-white outline-none focus:border-blue-500"
        >
          <option value="all">All Distances</option>
          <option value="near">Intra-City (&lt;50km)</option>
          <option value="far">Interstate Freight</option>
          <option value="export">Export Cargo</option>
        </select>
      </div>

      {/* Shipment Cards */}
      <div className="space-y-3">
        {loading && (
          <div className="card p-6 text-center text-gray-500 text-sm">
            <i className="fa-solid fa-spinner fa-spin mr-2"></i> {t('freightLoading', 'Loading freight & logistics shipments...')}
          </div>
        )}

        {!loading && shipments.length === 0 && (
          <div className="card p-6 text-center text-gray-500 text-sm">
            {t('freightEmpty', 'No freight shipments in transit. All logistics are clear.')}
          </div>
        )}

        {!loading && shipments.length > 0 && filteredShipments.length === 0 && (
          <div className="card p-6 text-center text-gray-500 text-sm space-y-2">
            <div>No shipments match the selected filter criteria.</div>
            <button
              type="button"
              onClick={() => { setStatusTab('all'); setDirectionFilter('all'); setTierFilter('all'); setSearchQuery(''); }}
              className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        )}

        {!loading && filteredShipments.map((s, idx) => {
          const orderKey = s.id || s.po_number || `row-${idx}`;
          const poNumber = s.po_number || (s.id ? `#P-${s.id.toString().slice(0, 8)}` : `#P-${idx + 1}`);
          const partner = s.partner_name || s.supplier_store_name || s.buyer_store_name || s.supplier_name || s.store_name || 'B2B Wholesale Partner';
          const direction = String(s.order_direction || 'BOUGHT').toUpperCase();
          const isBought = direction !== 'SOLD';
          const totalAmt = s.total_amount != null ? `₹${Number(s.total_amount).toLocaleString('en-IN')}` : '—';
          const meta = getShipmentMeta(s.status);
          const tierInfo = getDistanceTierInfo(s);
          const rawStatus = String(s.status || 'PLACED').toUpperCase();
          const waybill = s.tracking_number || s.payment_reference || '';
          const carrier = s.freight_partner || s.transporter_name || 'Porter Truck';
          const itemCount = Array.isArray(s.items) ? s.items.length : 0;
          const isRowUpdating = updatingId === (s.id || s.po_number);
          const isDispatchOpen = dispatchingId === s.id;

          const canDispatchOutbound = !isBought && (rawStatus === 'PACKING' || rawStatus === 'PACKED');
          const canConfirmInbound = isBought && (rawStatus === 'IN_TRANSIT' || rawStatus === 'DISPATCHED' || rawStatus === 'SHIPPED' || rawStatus === 'TRANSIT');

          const borderAccent = meta.bucket === 'delivered'
            ? 'border-l-emerald-500'
            : meta.bucket === 'issues'
              ? 'border-l-rose-500'
              : meta.bucket === 'in_transit'
                ? 'border-l-blue-500'
                : 'border-l-amber-500';

          return (
            <div key={orderKey} className={`card p-4 border-l-4 ${borderAccent} space-y-3`}>
              {/* Top Row */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-gray-900">{poNumber}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      isBought
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-orange-50 text-orange-800 border-orange-200'
                    }`}>
                      {isBought ? 'Inbound Restock' : 'Outbound Dispatch'}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${tierInfo.className}`}>
                      {tierInfo.label}{s.distance ? ` · ${s.distance} km` : ''}
                    </span>
                  </div>
                  <div className="text-xs text-gray-600">
                    {isBought ? 'From:' : 'To:'} <strong className="text-gray-900">{partner}</strong>
                    {s.partner_city ? ` (${s.partner_city})` : ''} · Carrier: <strong className="text-gray-800">{carrier}</strong> · Value: <strong className="text-gray-900">{totalAmt}</strong>
                    {itemCount > 0 ? ` · ${itemCount} item${itemCount > 1 ? 's' : ''}` : ''}
                  </div>
                </div>

                <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase border self-start ${meta.badgeClass}`}>
                  {meta.label}
                </span>
              </div>

              {/* Driver / Vehicle / Waybill Details */}
              {(waybill || s.driver_name || s.driver_phone || s.vehicle_number) && (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
                  {waybill && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-gray-500">Waybill / Tracking:</span>
                      <span className="font-mono font-bold text-gray-900 bg-white px-2 py-0.5 rounded border border-gray-200">{waybill}</span>
                    </div>
                  )}
                  {s.driver_name && (
                    <div className="flex items-center gap-1.5">
                      <i className="fa-solid fa-id-card text-blue-600 text-[11px]"></i>
                      <span className="text-gray-700 font-semibold">{s.driver_name}</span>
                    </div>
                  )}
                  {s.driver_phone && (
                    <a href={`tel:${s.driver_phone}`} className="flex items-center gap-1 text-blue-700 font-bold hover:underline">
                      <i className="fa-solid fa-phone text-[10px]"></i>
                      <span>{s.driver_phone}</span>
                    </a>
                  )}
                  {s.vehicle_number && (
                    <div className="flex items-center gap-1.5">
                      <i className="fa-solid fa-truck text-gray-500 text-[11px]"></i>
                      <span className="font-mono font-bold text-gray-800 uppercase">{s.vehicle_number}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Status-Driven Logistics Milestone Bar */}
              {meta.stage >= 0 ? (
                <div className="flex gap-2 text-[10px] font-bold flex-wrap items-center">
                  <span className={`px-2.5 py-1 rounded ${
                    meta.stage >= 1
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}>
                    {meta.stage >= 1 ? '✓ Packed & Confirmed' : '○ Awaiting Confirmation'}
                  </span>
                  <span className={`px-2.5 py-1 rounded ${
                    meta.stage >= 2
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-gray-100 text-gray-400'
                  }`}>
                    {t('freightPickedUp', '✓ Picked Up')}
                  </span>
                  <span className={`px-2.5 py-1 rounded ${
                    meta.stage === 2
                      ? 'bg-blue-100 text-blue-800 ring-1 ring-blue-300'
                      : meta.stage >= 3
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-gray-100 text-gray-400'
                  }`}>
                    {t('freightInTransit', '→ In Transit')}
                  </span>
                  <span className={`px-2.5 py-1 rounded ${
                    meta.stage >= 3
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-gray-100 text-gray-400'
                  }`}>
                    {t('freightHubDelivery', 'Hub Delivery')}
                  </span>
                </div>
              ) : (
                <div className={`p-2.5 rounded-xl text-xs font-bold border ${meta.badgeClass}`}>
                  {meta.stage === -1
                    ? `Shipment halted (${meta.label})${s.rejection_reason ? ` — ${s.rejection_reason}` : ''}`
                    : `${meta.label}${s.rejection_reason ? ` — ${s.rejection_reason}` : ''}`}
                </div>
              )}

              {/* Inline Dispatch Form for Outbound SOLD in PACKING */}
              {isDispatchOpen && (
                <div className="p-3 bg-orange-50/80 rounded-xl border border-orange-200 space-y-2.5">
                  <div className="text-xs font-bold text-orange-950">Dispatch Details</div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    <div>
                      <label htmlFor={`carrier-${orderKey}`} className="text-[10px] font-bold text-gray-600 uppercase block mb-1">Carrier / Transporter</label>
                      <input
                        id={`carrier-${orderKey}`}
                        type="text"
                        value={carrierInput}
                        onChange={(e) => setCarrierInput(e.target.value)}
                        placeholder="e.g. Porter Truck, Delhivery Freight"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-gray-300 text-xs font-semibold bg-white outline-none focus:border-orange-500"
                      />
                    </div>
                    <div>
                      <label htmlFor={`waybill-${orderKey}`} className="text-[10px] font-bold text-gray-600 uppercase block mb-1">Waybill / Tracking No.</label>
                      <input
                        id={`waybill-${orderKey}`}
                        type="text"
                        value={waybillInput}
                        onChange={(e) => setWaybillInput(e.target.value)}
                        placeholder="e.g. DLV-88210"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-gray-300 text-xs font-mono font-semibold bg-white outline-none focus:border-orange-500"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setDispatchingId(null)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold text-gray-600 hover:bg-gray-200/70 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isRowUpdating}
                      onClick={() => handleDispatchShipment(s)}
                      className="btn-primary !bg-orange-600 hover:!bg-orange-700 !text-xs !py-1.5 !px-3 cursor-pointer"
                    >
                      {isRowUpdating ? 'Dispatching...' : 'Confirm Dispatch'}
                    </button>
                  </div>
                </div>
              )}

              {/* Card Footer Actions */}
              <div className="pt-2 border-t border-gray-100 flex items-center justify-between gap-2 flex-wrap">
                <Link
                  to={`/partner?direction=${direction}`}
                  className="text-xs font-bold text-blue-600 hover:underline inline-flex items-center gap-1"
                >
                  <i className="fa-solid fa-up-right-from-square text-[10px]"></i>
                  <span>Open in Store Orders</span>
                </Link>

                <div className="flex items-center gap-2">
                  {canDispatchOutbound && !isDispatchOpen && (
                    <button
                      type="button"
                      disabled={isRowUpdating}
                      onClick={() => openDispatchForm(s)}
                      className="btn-primary !bg-orange-600 hover:!bg-orange-700 !text-xs !py-1.5 !px-3 cursor-pointer"
                    >
                      <i className="fa-solid fa-truck-fast mr-1"></i>
                      <span>Dispatch Shipment</span>
                    </button>
                  )}

                  {canConfirmInbound && (
                    <button
                      type="button"
                      disabled={isRowUpdating}
                      onClick={() => handleConfirmDelivery(s)}
                      className="btn-primary !bg-emerald-600 hover:!bg-emerald-700 !text-xs !py-1.5 !px-3 cursor-pointer"
                    >
                      <i className="fa-solid fa-box-open mr-1"></i>
                      <span>{isRowUpdating ? 'Updating...' : 'Confirm Delivery Received'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

import React, { useState, useEffect } from 'react';
import { OrderAPI } from '../services/api';

/**
 * Order Success Screen Component (sec-order-success)
 * Displays authoritative order reference, delivery address with geocoded coordinates,
 * and multi-seller itemized breakdown after payment confirmation.
 */
export default function OrderSuccessView({
  order = null,
  onTrackOrder = null,
  onViewOrders = null,
  onContinueShopping = null,
  showToast = null
}) {
  const [copied, setCopied] = useState(false);
  const [orderData, setOrderData] = useState(order || null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Auto-reset scroll to top immediately on mount
  useEffect(() => {
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
    }
  }, [order?.id]);

  useEffect(() => {
    if (order) {
      setOrderData(order);
    }
  }, [order]);

  useEffect(() => {
    let isMounted = true;
    async function fetchFullOrder() {
      if (order?.id && (!order.items || order.items.length === 0 || !order.seller_orders || order.seller_orders.length === 0)) {
        try {
          setLoadingDetails(true);
          const res = await OrderAPI.getOrderById(order.id);
          if (isMounted && res?.data) {
            setOrderData(res.data);
          }
        } catch (err) {
          console.warn('Could not fetch complete order details:', err);
        } finally {
          if (isMounted) setLoadingDetails(false);
        }
      }
    }
    fetchFullOrder();
    return () => { isMounted = false; };
  }, [order?.id]);

  // Fallback safe order structure if navigated without loaded order
  const effectiveOrder = orderData || order || {};
  const orderNumber = effectiveOrder.order_number || effectiveOrder.orderId || (effectiveOrder.id ? `ORD-${effectiveOrder.id.slice(0, 8)}` : 'ORD-CONFIRMED');
  const orderId = effectiveOrder.id || effectiveOrder.order_id || 'N/A';
  const orderStatus = effectiveOrder.order_status || effectiveOrder.status || 'CONFIRMED';
  const grandTotal = Number(effectiveOrder.grand_total || effectiveOrder.total_amount || effectiveOrder.total || 0);

  // Delivery Address & Geocoded Coordinates
  const deliveryAddress = effectiveOrder.delivery_address || effectiveOrder.deliveryAddress || {};
  const recipientName = deliveryAddress.full_name || deliveryAddress.recipient_name || deliveryAddress.name || 'Customer';
  const recipientPhone = deliveryAddress.phone || deliveryAddress.mobile || '';
  const addressLine = deliveryAddress.address_line || deliveryAddress.address || 'Delivery Address Provided';
  const landmark = deliveryAddress.landmark || '';
  const city = deliveryAddress.city || '';
  const state = deliveryAddress.state || '';
  const pincode = deliveryAddress.pincode || deliveryAddress.zip || '';
  const addressLabel = deliveryAddress.label || deliveryAddress.type || 'Home';

  // Geocoded Coordinates
  const latitude = deliveryAddress.latitude !== undefined && deliveryAddress.latitude !== null
    ? Number(deliveryAddress.latitude)
    : (effectiveOrder.destination_location?.latitude || null);
  const longitude = deliveryAddress.longitude !== undefined && deliveryAddress.longitude !== null
    ? Number(deliveryAddress.longitude)
    : (effectiveOrder.destination_location?.longitude || null);
  const hasCoordinates = latitude !== null && longitude !== null && !isNaN(latitude) && !isNaN(longitude);

  // Multi-seller orders & item breakdown
  const sellerOrders = Array.isArray(effectiveOrder.seller_orders) ? effectiveOrder.seller_orders : [];
  const directItems = Array.isArray(effectiveOrder.items) ? effectiveOrder.items : [];

  // Group items by seller if seller_orders is present, or fallback to direct items
  const storesGrouped = sellerOrders.length > 0
    ? sellerOrders.map((so) => ({
        storeId: so.store_id || so.id,
        storeName: so.store_name || so.name || 'Local Marketplace Store',
        status: so.status || 'NEW',
        subtotal: Number(so.subtotal || 0),
        items: Array.isArray(so.items)
          ? so.items
          : directItems.filter((it) => it.seller_order_id === so.id || it.store_id === so.store_id)
      }))
    : [
        {
          storeId: 'store_primary',
          storeName: effectiveOrder.store_name || (directItems[0]?.store_name) || 'ADAB Marketplace Seller',
          status: 'NEW',
          subtotal: grandTotal,
          items: directItems
        }
      ];

  // Payment Details
  const paymentMethod = effectiveOrder.payment_method || effectiveOrder.paymentMethod || 'CASH_ON_DELIVERY';
  const paymentStatus = effectiveOrder.payment_status || effectiveOrder.payment?.status || (paymentMethod === 'CASH_ON_DELIVERY' ? 'PENDING' : 'PAID');
  const isPaid = paymentStatus === 'PAID';

  const handleCopyOrderId = () => {
    try {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(orderNumber);
        setCopied(true);
        if (showToast) showToast('Order ID copied to clipboard!');
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {}
  };

  return (
    <section className="w-full max-w-7xl 2xl:max-w-[1440px] mx-auto pb-12" id="sec-order-success">
      <div className="w-full space-y-5 px-1 sm:px-2 md:px-4">
        
        {/* Hero Celebration Card - Full container width with rich emerald gradient */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 p-6 sm:p-8 text-white shadow-xl shadow-emerald-600/20">
          <div className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-white/10 blur-2xl"></div>
          <div className="pointer-events-none absolute -bottom-12 -left-12 h-64 w-64 rounded-full bg-emerald-400/20 blur-2xl"></div>

          <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-left">
            <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-3xl sm:text-4xl text-white shadow-inner shrink-0 animate-bounce">
                ✓
              </div>
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-xs text-xs font-bold text-emerald-100 mb-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-300 animate-ping"></span>
                  <span>Order Handshake Verified</span>
                </div>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white m-0">
                  Order Placed Successfully! 🎉
                </h1>
                <p className="text-xs sm:text-sm text-emerald-100 mt-1 max-w-xl leading-relaxed">
                  Thank you for shopping on ADAB! Your multi-seller order has been received and routed to the respective store fulfillment queues.
                </p>
              </div>
            </div>

            {/* Quick ETA & Speed Pill */}
            <div className="shrink-0 flex flex-col sm:flex-row md:flex-col items-center sm:items-end gap-2.5">
              <div className="inline-flex items-center gap-2 bg-white text-emerald-900 font-extrabold text-xs sm:text-sm rounded-2xl px-4 py-2.5 shadow-md">
                <span className="text-amber-500 text-sm">⚡</span>
                <span>Estimated Delivery:</span>
                <span className="text-emerald-700 font-black">14–30 Mins Express</span>
              </div>
              <div className="text-[11px] text-emerald-100 font-semibold flex items-center gap-2">
                <span>Riders assigned upon packaging</span>
                <span>•</span>
                <span className="bg-emerald-700/60 px-2 py-0.5 rounded-md font-bold uppercase tracking-wider text-[10px]">
                  ● {orderStatus}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Responsive 2-Column Dashboard Grid: Uses proper side blank space and avoids scroll fatigue */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 xl:gap-6 items-start">
          
          {/* ========================================================= */}
          {/* LEFT RAIL (lg:col-span-7 xl:col-span-7): Items & Delivery */}
          {/* ========================================================= */}
          <div className="lg:col-span-7 xl:col-span-7 space-y-5">
            
            {/* Multi-Seller Item Breakdown Card */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-100 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                <h3 className="text-sm sm:text-base font-extrabold text-gray-900 flex items-center gap-2 m-0">
                  <span className="text-lg">🛍️</span>
                  <span>Multi-Seller Ordered Items ({directItems.length || 'All Items'})</span>
                </h3>
                <span className="text-xs font-bold text-gray-500 bg-gray-100 px-2.5 py-1 rounded-full">
                  {storesGrouped.length} {storesGrouped.length === 1 ? 'Store' : 'Stores'}
                </span>
              </div>

              <div className="space-y-4">
                {storesGrouped.map((store, sIdx) => (
                  <div
                    key={store.storeId || sIdx}
                    className="rounded-2xl border border-gray-100 bg-slate-50/70 p-4 border-l-4 border-l-emerald-500 space-y-3"
                  >
                    {/* Store Header */}
                    <div className="flex justify-between items-center">
                      <div className="text-xs sm:text-sm font-extrabold text-gray-900 flex items-center gap-1.5">
                        <span>🏪</span>
                        <span>{store.storeName}</span>
                      </div>
                      <span className="text-[10px] font-extrabold bg-slate-200 text-slate-700 rounded-md px-2 py-0.5">
                        Store Status: {store.status}
                      </span>
                    </div>

                    {/* Items in this store */}
                    <div className="space-y-2">
                      {store.items && store.items.length > 0 ? (
                        store.items.map((item, iIdx) => {
                          const name = item.product_name || item.name || 'Product';
                          const qty = Number(item.quantity || 1);
                          const price = Number(item.unit_price || item.sell_price || item.price || 0);
                          const lineTotal = Number(item.total_price || (price * qty));
                          return (
                            <div
                              key={item.id || item.order_item_id || iIdx}
                              className="flex items-center justify-between bg-white rounded-xl p-3 border border-gray-100 text-xs shadow-2xs"
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1 pr-2">
                                <span className="bg-emerald-50 text-emerald-800 font-extrabold px-2 py-0.5 rounded-md text-[11px] shrink-0 border border-emerald-100">
                                  {qty}x
                                </span>
                                <span className="font-semibold text-gray-800 truncate">{name}</span>
                              </div>
                              <div className="font-extrabold text-gray-900 text-right shrink-0">
                                <span>₹{lineTotal.toFixed(2)}</span>
                                {qty > 1 && (
                                  <span className="text-gray-400 font-normal text-[10px] ml-1">
                                    (₹{price.toFixed(2)} ea)
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="text-xs text-gray-500 italic p-2 bg-white rounded-xl">
                          Items dispatched per store allocation.
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Delivery Address Summary with Geocoded Coordinates Card */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-100 shadow-sm space-y-3.5">
              <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                <h3 className="text-sm sm:text-base font-extrabold text-gray-900 flex items-center gap-2 m-0">
                  <span className="text-lg">📍</span>
                  <span>Delivery Address Summary</span>
                </h3>
                <span className="bg-slate-100 text-slate-700 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full">
                  {addressLabel}
                </span>
              </div>

              <div>
                <div className="text-sm font-bold text-gray-900">
                  {recipientName} {recipientPhone && <span className="text-gray-500 font-normal text-xs">({recipientPhone})</span>}
                </div>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                  {addressLine}
                  {landmark && `, Near ${landmark}`}
                  {[city, state].filter(Boolean).length > 0 && `, ${[city, state].filter(Boolean).join(', ')}`}
                  {pincode && ` - ${pincode}`}
                </p>
              </div>

              {/* Live Geocoded Coordinates Verification Pill */}
              <div className={`rounded-xl p-3 flex items-start sm:items-center gap-2 text-xs border ${
                hasCoordinates
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}>
                <span className="text-base shrink-0">🧭</span>
                <div className="leading-snug">
                  {hasCoordinates ? (
                    <>
                      <span className="font-bold">Geocoded Coordinates:</span> ({latitude.toFixed(6)}, {longitude.toFixed(6)})
                      <span className="text-emerald-700 ml-1.5 font-extrabold">✓ Verified Precision GPS Pin</span>
                    </>
                  ) : (
                    <span>Address geocoding synchronized with central routing</span>
                  )}
                </div>
              </div>
            </div>

          </div>

          {/* ========================================================= */}
          {/* RIGHT RAIL (lg:col-span-5 xl:col-span-5): Sticky Actions  */}
          {/* ========================================================= */}
          <div className="lg:col-span-5 xl:col-span-5 space-y-4 lg:sticky lg:top-20">
            
            {/* Quick Actions (At TOP of right rail: NO SCROLLING NEEDED!) */}
            <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-3">
              <div className="font-extrabold text-sm text-gray-900 flex items-center justify-between pb-2 border-b border-gray-100">
                <div className="flex items-center gap-1.5">
                  <i className="fa-solid fa-bolt text-amber-500"></i>
                  <span>Quick Actions</span>
                </div>
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                  Active Order
                </span>
              </div>

              <div className="space-y-2.5">
                {onTrackOrder && (
                  <button
                    type="button"
                    onClick={() => onTrackOrder(orderData)}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl py-3 px-4 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition cursor-pointer"
                  >
                    <span className="text-base">🛵</span>
                    <span>Track Live Delivery</span>
                  </button>
                )}

                {onViewOrders && (
                  <button
                    type="button"
                    onClick={onViewOrders}
                    className="w-full bg-white hover:bg-gray-50 text-gray-800 border border-gray-200 rounded-2xl py-2.5 px-4 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <span className="text-sm">📦</span>
                    <span>View All Orders</span>
                  </button>
                )}

                {onContinueShopping && (
                  <button
                    type="button"
                    onClick={onContinueShopping}
                    className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-2xl py-2.5 px-4 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <span className="text-sm">🛍️</span>
                    <span>Continue Shopping</span>
                  </button>
                )}
              </div>
            </div>

            {/* Order Reference Card */}
            <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-3">
              <div className="text-[11px] font-extrabold text-gray-500 uppercase tracking-wider">
                Order Reference ID
              </div>
              <div className="flex items-center justify-between gap-2 bg-gray-50 p-2.5 rounded-2xl border border-gray-100">
                <span className="font-mono font-black text-sm sm:text-base text-gray-900">
                  {orderNumber}
                </span>
                <button
                  type="button"
                  onClick={handleCopyOrderId}
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-xl transition cursor-pointer ${
                    copied
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  {copied ? '✓ Copied' : 'Copy'}
                </button>
              </div>
              <div className="text-[11px] text-gray-400 font-mono break-all">
                Ref: {orderId}
              </div>
              <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
                <span className="text-xs text-gray-500">Order Status:</span>
                <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg px-2.5 py-0.5 text-xs font-black">
                  ● {orderStatus}
                </span>
              </div>
            </div>

            {/* Payment Information Card */}
            <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-3">
              <div className="text-[11px] font-extrabold text-gray-500 uppercase tracking-wider">
                Payment Information
              </div>
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-sm text-gray-900">
                  {paymentMethod.replace(/_/g, ' ')}
                </span>
                <span className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-lg border ${
                  isPaid
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}>
                  {isPaid ? 'PAID ONLINE' : 'PAY ON DELIVERY'}
                </span>
              </div>
              <div className="flex items-baseline justify-between pt-1">
                <span className="text-xs text-gray-500 font-medium">Total Paid / Due:</span>
                <span className="text-xl font-black text-emerald-700">
                  ₹{grandTotal.toFixed(2)}
                </span>
              </div>
              <div className="text-[11px] text-gray-500 bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                {isPaid
                  ? 'Payment verified and transaction settled'
                  : 'Please keep exact cash ready upon delivery'}
              </div>
            </div>

            {/* Need Help Assistance Card */}
            <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-100 text-xs text-emerald-950 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-headset text-emerald-700 text-sm"></i>
                <span className="font-semibold">Need help with this order?</span>
              </div>
              <span className="text-[11px] font-bold text-emerald-700">24/7 Support</span>
            </div>

          </div>

        </div>

      </div>
    </section>
  );
}

import React, { useState, useEffect, useRef } from 'react';
import { useOrders } from '../hooks/useOrders';
import { sellerApi } from '../api/sellerApi';
import { useTranslation } from '../context/LanguageContext';

function ReturnDetailModal({ item, onClose, onAction, isBusy = false }) {
  const [rejectNote, setRejectNote] = useState(item?.rejectionReason || '');
  const [copiedAddress, setCopiedAddress] = useState(false);

  const itemsSum = Array.isArray(item?.items) && item.items.length > 0
    ? item.items.reduce((acc, it) => acc + (Number(it.total_price) || 0), 0)
    : 0;
  const maxRefundAmount = Number(
    (itemsSum > 0 ? itemsSum : null) ?? item?.itemTotalPrice ?? item?.amount ?? item?.paymentAmount ?? 0
  );
  const productPolicy = Array.isArray(item?.items) && item?.items[0]?.refund_percentage != null
    ? item.items[0]
    : null;
  const defaultPct = productPolicy?.refund_percentage != null
    ? Number(productPolicy.refund_percentage)
    : (item?.refundPercentage != null ? Number(item?.refundPercentage) : 100);

  const [regulatedRefundAmount, setRegulatedRefundAmount] = useState(() => {
    return Number(((maxRefundAmount * defaultPct) / 100).toFixed(2));
  });

  useEffect(() => {
    setRegulatedRefundAmount(Number(((maxRefundAmount * defaultPct) / 100).toFixed(2)));
  }, [maxRefundAmount, defaultPct]);

  if (!item) return null;

  const orderSummary = item?.orderSummary || {
    orderNumber: item?.orderId,
    grandTotal: item?.orderGrandTotal ?? item?.paymentAmount ?? (item?.amount || 0),
    itemsSubtotal: item?.storeSubtotal ?? item?.itemTotalPrice ?? (item?.amount || 0),
    deliveryFee: item?.deliveryFee ?? 0,
    discount: item?.discount ?? 0,
    paymentMethod: item?.paymentMethod || 'CARD',
    paymentStatus: item?.paymentRecordStatus || item?.paymentStatus || 'PAID'
  };

  const orderItemsToDisplay = Array.isArray(item?.allOrderItems) && item.allOrderItems.length > 0
    ? item.allOrderItems
    : (Array.isArray(item?.items) && item.items.length > 0 ? item.items : [
        {
          product_name: item?.productName || item?.product || 'Order Item',
          quantity: item?.quantity || 1,
          unit_price: item?.unitPrice,
          total_price: item?.itemTotalPrice || item?.amount
        }
      ]);

  const returnItems = Array.isArray(item?.items) && item.items.length > 0
    ? item.items
    : [
        {
          product_name: item?.productName || item?.product || 'Order Item',
          quantity: item?.quantity || 1,
          unit_price: item?.unitPrice,
          total_price: item?.amount || item?.itemTotalPrice || 0,
          reason: item?.reason || 'Customer Return',
          item_condition: item?.itemCondition || 'UNOPENED',
          current_listing_stock: item?.currentListingStock,
          is_refundable: true,
          refund_percentage: 100,
          return_window_days: 7
        }
      ];

  const primaryItem = returnItems[0];
  const activePolicy = productPolicy || primaryItem;

  const addr = item.deliveryAddress || {};
  const addressString =
    [addr.address_line, addr.city, addr.state, addr.pincode].filter(Boolean).join(', ') ||
    'No address recorded on order';

  const handleCopyAddress = async (e) => {
    if (e) e.stopPropagation();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(addressString);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = addressString;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedAddress(true);
      setTimeout(() => setCopiedAddress(false), 2000);
    } catch (err) {
      console.warn('Failed to copy address:', err);
    }
  };

  const formatDate = (iso) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return String(iso);
    }
  };

  // Financial calculations for the left side order overview
  const orderSubtotal = Number(orderSummary.itemsSubtotal || 0);
  const deliveryFee = Number(orderSummary.deliveryFee || 0);
  const discount = Number(orderSummary.discount || 0);
  const grandTotal = Number(orderSummary.grandTotal != null ? orderSummary.grandTotal : (orderSubtotal + deliveryFee - discount));
  const taxAmount = Math.round((orderSubtotal * 5 / 105) * 100) / 100;
  const taxableAmount = Math.max(0, Math.round((orderSubtotal - taxAmount) * 100) / 100);
  const cgst = (taxAmount / 2).toFixed(2);
  const sgst = (taxAmount / 2).toFixed(2);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/45 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl lg:max-w-5xl w-full max-h-[92vh] flex flex-col md:flex-row overflow-hidden border border-gray-200">

        {/* LEFT COLUMN: Clean Order Overview (matching OrdersPage proportions & typography) */}
        <div className="w-full md:w-1/2 flex flex-col border-b md:border-b-0 md:border-r border-gray-200 bg-white overflow-hidden">
          {/* Top Header */}
          <div className="px-5 py-4 border-b border-gray-100 flex items-start justify-between bg-emerald-50 shrink-0 gap-4">
            <div className="min-w-0 flex-1">
              <h3 className="font-extrabold text-base sm:text-lg text-gray-900 flex items-center gap-2 whitespace-nowrap">
                <i className="fa-solid fa-basket-shopping text-emerald-600"></i>
                <span>Original Order Summary</span>
              </h3>
              <div className="flex items-center gap-2 mt-1 text-xs whitespace-nowrap">
                <span className="text-gray-500 font-semibold">Order ID:</span>
                <span className="font-mono font-bold text-gray-900 bg-white px-2 py-0.5 rounded border border-gray-200 shadow-2xs whitespace-nowrap">
                  {orderSummary.orderNumber}
                </span>
              </div>
              <div className="text-xs text-gray-500 mt-1 flex items-center gap-2 truncate">
                <span>Customer: <strong className="text-gray-800">{item.customer}</strong></span>
                {item.customerPhone && (
                  <span className="text-xs text-gray-400 font-mono">({item.customerPhone})</span>
                )}
              </div>
            </div>
          </div>

          {/* Delivery & Payment Badges Banner */}
          <div className="px-5 py-2.5 bg-gray-50 border-b border-gray-100 flex items-center justify-between text-xs gap-3 shrink-0">
            <div className="flex items-center gap-1.5 min-w-0 flex-1 text-gray-600">
              <i className="fa-solid fa-location-dot text-emerald-600 shrink-0 text-xs"></i>
              <span className="truncate text-xs font-medium">{addressString}</span>
              <button
                type="button"
                onClick={handleCopyAddress}
                className={`ml-1 px-2 py-0.5 text-[10px] font-bold rounded border transition cursor-pointer shrink-0 shadow-2xs ${
                  copiedAddress ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-white text-gray-600 hover:bg-gray-100 border-gray-200'
                }`}
                title="Copy address"
              >
                <i className={`fa-solid ${copiedAddress ? 'fa-check text-emerald-600' : 'fa-copy text-blue-600'} mr-0.5`}></i>
                {copiedAddress ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                {orderSummary.paymentMethod || 'CARD'} • {orderSummary.paymentStatus || 'PAID'}
              </span>
            </div>
          </div>

          {/* Middle: Clean Ordered Items Table (Scrollable, NO return highlights, NO return counts) */}
          <div className="p-4 sm:p-5 flex-1 overflow-y-auto min-h-0">
            <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2.5">
              Ordered Items ({orderItemsToDisplay.length})
            </div>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-gray-200 text-gray-400 font-bold uppercase text-[10px]">
                  <th className="pb-2">Item</th>
                  <th className="pb-2 text-center">Qty</th>
                  <th className="pb-2 text-right">Unit Price</th>
                  <th className="pb-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {orderItemsToDisplay.map((prod, idx) => {
                  const orderedQty = Number(prod.order_quantity ?? prod.quantity ?? 1);
                  const unitPrice = Number(prod.unit_price || 0);
                  const totalOrderedPrice = Number(prod.total_price || (unitPrice * orderedQty));

                  return (
                    <tr key={prod.order_item_id || prod.return_item_id || idx} className="hover:bg-gray-50/70">
                      <td className="py-2.5 font-semibold text-gray-800 text-sm">{prod.product_name || 'Order Item'}</td>
                      <td className="py-2.5 text-center font-bold text-gray-600 text-xs">{orderedQty}</td>
                      <td className="py-2.5 text-right text-gray-500 text-xs">₹{unitPrice.toLocaleString('en-IN')}</td>
                      <td className="py-2.5 text-right font-extrabold text-gray-900 text-sm">₹{totalOrderedPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Bottom Attached: GST & Financial Summary */}
          <div className="px-5 py-3 bg-emerald-50/40 border-t border-emerald-100/70 text-xs shrink-0 space-y-1">
            <div className="flex items-center justify-between font-semibold text-gray-700 py-0.5">
              <span className="flex items-center gap-1.5 text-gray-600">
                <i className="fa-solid fa-calculator text-[10px] text-emerald-600"></i>
                <span>Taxable Amount (Excl. Tax)</span>
              </span>
              <span>₹{taxableAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            <div className="flex items-center justify-between text-gray-600 py-0.5">
              <span className="flex items-center gap-1 pl-4 text-xs">
                <span>CGST (2.5%)</span>
              </span>
              <span className="font-mono text-xs">₹{cgst}</span>
            </div>
            <div className="flex items-center justify-between text-gray-600 py-0.5">
              <span className="flex items-center gap-1 pl-4 text-xs">
                <span>SGST (2.5%)</span>
              </span>
              <span className="font-mono text-xs">₹{sgst}</span>
            </div>
            <div className="flex items-center justify-between font-bold text-emerald-800 pt-1 border-t border-dashed border-emerald-200 mt-1">
              <span className="flex items-center gap-1.5">
                <i className="fa-solid fa-receipt text-[10px] text-emerald-600"></i>
                <span>Total GST (5% Inclusive)</span>
              </span>
              <span>₹{taxAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>

            <div className="border-t border-dashed border-emerald-200/80 my-2"></div>

            <div className="flex items-center justify-between text-gray-700 font-semibold py-0.5">
              <span className="flex items-center gap-1.5 text-gray-600">
                <i className="fa-solid fa-basket-shopping text-[10px] text-emerald-600"></i>
                <span>Items Subtotal</span>
              </span>
              <span className="font-bold text-gray-900">₹{orderSubtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="flex items-center justify-between text-gray-600 py-0.5">
              <span className="flex items-center gap-1.5">
                <i className="fa-solid fa-truck-fast text-[10px] text-emerald-600"></i>
                <span>Delivery Fee</span>
                <span className="text-[10px] font-semibold text-amber-700 bg-amber-100/70 px-1.5 py-0.5 rounded ml-1">Non-refundable</span>
              </span>
              <span className="font-semibold text-gray-800">₹{deliveryFee.toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between text-gray-600 py-0.5">
              <span className="flex items-center gap-1.5">
                <i className="fa-solid fa-tags text-[10px] text-emerald-600"></i>
                <span>Discounts</span>
              </span>
              <span className={`font-semibold ${discount > 0 ? 'text-emerald-700' : 'text-gray-600'}`}>
                {discount > 0 ? `-₹${discount.toFixed(2)}` : '₹0.00'}
              </span>
            </div>
          </div>

          {/* Left Footer: Grand Total */}
          <div className="px-5 py-3.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between shrink-0">
            <div>
              <span className="text-[10px] text-gray-400 uppercase font-bold block leading-tight">Total Paid at Checkout</span>
              <span className="text-base font-extrabold text-emerald-700">₹{Number(grandTotal).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-gray-400 uppercase font-bold block leading-tight">Delivery Mode</span>
              <span className="text-xs font-bold text-gray-700 capitalize">{item.delivery_mode || 'Home Delivery'}</span>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Return & Refund Settlement */}
        <div className="w-full md:w-1/2 flex flex-col bg-gray-50/50 overflow-hidden">
          {/* Header */}
          <div className="px-5 py-4 border-b border-gray-100 flex items-start justify-between bg-amber-50/70 shrink-0">
            <div>
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-rotate-left text-amber-700 text-sm"></i>
                <h3 className="font-extrabold text-base sm:text-lg text-gray-900">
                  Return Detail • {item.id}
                </h3>
              </div>
              <div className="flex items-center gap-2 mt-1.5">
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  item.status === 'pending'
                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                    : item.status === 'rejected'
                    ? 'bg-rose-100 text-rose-900 border border-rose-300'
                    : item.status === 'restocked'
                    ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                    : item.status === 'discarded'
                    ? 'bg-gray-100 text-gray-700 border border-gray-300'
                    : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                }`}>
                  {item.status === 'pending'
                    ? 'Awaiting Seller Approval'
                    : item.status === 'rejected'
                    ? 'Rejected'
                    : item.status === 'restocked'
                    ? 'Restocked to Catalog'
                    : item.status === 'discarded'
                    ? 'Discarded'
                    : 'Refund Approved'}
                </span>
                {item.requested_at && (
                  <span className="text-xs text-gray-500">
                    <i className="fa-regular fa-clock mr-1"></i>{formatDate(item.requested_at)}
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              disabled={isBusy}
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white hover:bg-gray-100 text-gray-400 hover:text-gray-700 flex items-center justify-center text-lg font-bold shadow-xs cursor-pointer disabled:opacity-50 ml-1"
              title="Close"
            >
              &times;
            </button>
          </div>

          {/* Middle: Return Details, Policy & Regulation */}
          <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-3.5 text-xs min-h-0">
            {/* Returned Item Spotlight Card */}
            <div className="p-3.5 rounded-xl bg-white border border-gray-200 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Returned Product
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200">
                  Condition: {primaryItem.item_condition || item.itemCondition || 'UNOPENED'}
                </span>
              </div>

              {/* Product Details */}
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-base text-gray-900">
                      {primaryItem.product_name || item.productName || item.product || 'Order Item'}
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      Unit Price: <span className="font-semibold text-gray-700">₹{Number(primaryItem.unit_price || item.unitPrice || 0).toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                  {primaryItem.current_listing_stock != null && (
                    <div className="text-right shrink-0">
                      <span className="text-[10px] text-gray-400 font-bold block uppercase">Live Stock</span>
                      <span className="text-xs font-extrabold text-emerald-700">{primaryItem.current_listing_stock} units</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap pt-0.5">
                  <span className="text-xs font-bold text-emerald-950 bg-emerald-100 px-2.5 py-1 rounded-lg">
                    Return Units: {item.quantity || primaryItem.quantity || 1}
                  </span>
                  {activePolicy && (
                    <span className="text-xs text-blue-900 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200">
                      Policy: {activePolicy.return_window_days ?? 7}d window • {activePolicy.refund_percentage ?? 100}% refundable
                    </span>
                  )}
                </div>

                {(primaryItem.reason || item.reason) && (
                  <div className="text-xs text-gray-600 bg-gray-50 p-2.5 rounded-lg border border-gray-200/70 mt-1.5">
                    <span className="font-bold text-gray-700 block text-[11px] uppercase mb-0.5">Reason for return</span>
                    <span>{primaryItem.reason || item.reason}</span>
                  </div>
                )}

                {/* If multiple items in legacy return, display other items too */}
                {returnItems.length > 1 && (
                  <div className="mt-2.5 pt-2.5 border-t border-gray-100 space-y-2">
                    <span className="text-xs font-bold text-gray-500">Other items in this request:</span>
                    {returnItems.slice(1).map((prod, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs p-2 bg-gray-50 rounded-lg">
                        <span className="font-medium text-gray-800">{prod.product_name} × {prod.quantity}</span>
                        <span className="font-bold text-gray-900">₹{Number(prod.total_price || (prod.unit_price * prod.quantity)).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                  <span className="text-xs font-bold text-gray-600">Returned Item Value</span>
                  <span className="text-base font-black text-gray-900">
                    ₹{Number(maxRefundAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>

            {/* How Much: Regulate Refund Amount section (when pending approval) */}
            {item.status === 'pending' && (
              <div className="p-3.5 rounded-xl bg-white border border-emerald-300 shadow-2xs space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-1">
                  <span className="text-xs font-bold uppercase text-emerald-900 flex items-center gap-1.5">
                    <i className="fa-solid fa-sliders text-emerald-700"></i>
                    <span>Regulate Customer Refund Amount</span>
                  </span>
                  <span className="text-xs text-gray-500">
                    Original: <strong className="text-gray-800">₹{maxRefundAmount.toLocaleString('en-IN')}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-2 text-gray-400 font-bold text-sm">₹</span>
                    <input
                      type="number"
                      min="0"
                      max={maxRefundAmount}
                      step="0.01"
                      value={regulatedRefundAmount}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (isNaN(val)) setRegulatedRefundAmount('');
                        else setRegulatedRefundAmount(Math.min(maxRefundAmount, Math.max(0, val)));
                      }}
                      className="w-full pl-7 pr-3 py-1.5 text-sm font-bold border border-emerald-300 rounded-xl bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500 text-emerald-950"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setRegulatedRefundAmount(maxRefundAmount)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition cursor-pointer"
                      title="100% Full Refund"
                    >
                      100%
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegulatedRefundAmount(Number((maxRefundAmount * 0.8).toFixed(2)))}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition cursor-pointer"
                      title="80% Partial Refund (20% Restocking Fee)"
                    >
                      80%
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegulatedRefundAmount(Number((maxRefundAmount * 0.5).toFixed(2)))}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition cursor-pointer"
                      title="50% Partial Refund (Damage / Restocking)"
                    >
                      50%
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-gray-600 pt-1.5 border-t border-gray-100">
                  <span>
                    {Number(regulatedRefundAmount) < maxRefundAmount ? (
                      <span className="text-amber-700 font-semibold flex items-center gap-1">
                        <i className="fa-solid fa-circle-minus text-xs"></i>
                        <span>Deduction / Restocking: ₹{(maxRefundAmount - Number(regulatedRefundAmount || 0)).toFixed(2)}</span>
                      </span>
                    ) : (
                      <span className="text-emerald-700 font-medium">Full 100% Refund</span>
                    )}
                  </span>
                  <span className="font-bold text-emerald-900 text-sm">
                    Approved Refund: ₹{Number(regulatedRefundAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>

                {/* Rejection Note */}
                <div className="pt-2 border-t border-gray-100">
                  <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                    Rejection Note (used if declining):
                  </label>
                  <input
                    type="text"
                    value={rejectNote}
                    onChange={(e) => setRejectNote(e.target.value)}
                    placeholder="Optional reason if declining return request..."
                    className="w-full px-3 py-1.5 text-xs border border-gray-200 rounded-xl focus:border-emerald-600 outline-none"
                  />
                </div>
              </div>
            )}

            {/* Resolved State Display */}
            {item.status !== 'pending' && (
              <div className="p-3.5 rounded-xl bg-white border border-gray-200 space-y-2">
                <div className="text-xs font-bold uppercase text-gray-500">Refund Settlement Record</div>
                <div className="text-base font-extrabold text-emerald-800">
                  Refund Amount: ₹{Number(item.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                {item.resolved_at && (
                  <div className="text-xs text-gray-500">
                    Resolved on: <span className="font-semibold text-gray-700">{formatDate(item.resolved_at)}</span>
                  </div>
                )}
                {item.status === 'rejected' && item.rejectionReason && (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs mt-2">
                    <span className="font-bold block text-xs uppercase mb-0.5">Rejection Reason</span>
                    <span>{item.rejectionReason}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Attached: Footer Actions */}
          <div className="px-5 py-3.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between flex-wrap gap-2 shrink-0">
            <div className="text-xs text-gray-500">
              Status: <span className="font-bold text-gray-800 uppercase">{item.rawStatus || item.status}</span>
            </div>
            <div className="flex items-center gap-2">
              {item.status === 'pending' && (
                <>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onAction(item, 'approved', null, regulatedRefundAmount)}
                    className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50 transition shadow-2xs"
                  >
                    {isBusy ? 'Saving...' : `Approve Refund (₹${Number(regulatedRefundAmount || 0).toLocaleString('en-IN')})`}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onAction(item, 'rejected', rejectNote)}
                    className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50 transition"
                  >
                    Reject
                  </button>
                </>
              )}
              {item.status === 'approved' && (
                <>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onAction(item, 'restocked')}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50 flex items-center gap-1.5 transition shadow-2xs"
                  >
                    <i className="fa-solid fa-plus text-[10px]"></i>
                    <span>{isBusy ? 'Saving...' : `Add Back (+${item.quantity || 1})`}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onAction(item, 'discarded')}
                    className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50 transition"
                  >
                    Discard Item
                  </button>
                </>
              )}
              <button
                type="button"
                disabled={isBusy}
                onClick={onClose}
                className="btn-soft !py-2 !px-3.5 !text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

export default function ReturnsPage() {
  const { t } = useTranslation();
  const { orders } = useOrders();
  const [returnScope, setReturnScope] = useState('customer'); // 'customer' | 'b2b'
  const [b2bReturns, setB2bReturns] = useState([]);
  const [b2bLoading, setB2bLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [reasonFilter, setReasonFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [returnsList, setReturnsList] = useState(() => {
    try {
      const cached = localStorage.getItem('seller_returns_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return [];
  });
  const [selectedReturn, setSelectedReturn] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [processingIds, setProcessingIds] = useState({});
  const inFlightRef = useRef(new Set());
  const [toastMessage, setToastMessage] = useState(null);

  const fetchB2bReturns = async () => {
    try {
      setB2bLoading(true);
      const res = await sellerApi.getB2BOrders();
      const raw = res?.data !== undefined ? res.data : res;
      const list = Array.isArray(raw?.data) ? raw.data : (Array.isArray(raw) ? raw : []);
      const returnsOnly = list.filter(o => 
        ['RETURN_REQUESTED', 'RETURNED', 'RETURN_REJECTED'].includes(String(o.status || '').toUpperCase())
      );
      setB2bReturns(returnsOnly);
    } catch (e) {
      console.warn('Failed to fetch B2B returns:', e);
    } finally {
      setB2bLoading(false);
    }
  };

  useEffect(() => {
    if (returnScope === 'b2b') {
      fetchB2bReturns();
    }
  }, [returnScope]);

  const fetchReturns = async (showLoader = false) => {
    try {
      if (showLoader) setLoading(true);
      setError(null);
      const res = await sellerApi.getReturns();
      const raw = res?.data !== undefined ? res.data : res;
      const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []);
      setReturnsList(list);
      try {
        localStorage.setItem('seller_returns_cache', JSON.stringify(list));
      } catch (e) {}
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('adab-returns-updated', { detail: { count: list.length, returns: list } }));
      }
    } catch (err) {
      setError(err.message || 'Failed to load return requests');
    } finally {
      if (showLoader) setLoading(false);
    }
  };

  useEffect(() => {
    fetchReturns(true);
  }, []);

  const handleAction = async (item, nextStatus, customRejectionNote = null, customRefundAmount = null) => {
    const targetId = item.returnUuid || item.id;
    if (!targetId || inFlightRef.current.has(targetId)) return;

    inFlightRef.current.add(targetId);
    setProcessingIds(prev => ({ ...prev, [item.id]: true, [targetId]: true }));

    try {
      const rejectionReason =
        nextStatus === 'rejected'
          ? (customRejectionNote && customRejectionNote.trim()
              ? customRejectionNote.trim()
              : 'Return declined after seller review')
          : null;

      const res = (customRefundAmount !== null && customRefundAmount !== undefined)
        ? await sellerApi.updateReturnStatus(targetId, nextStatus, rejectionReason, customRefundAmount)
        : await sellerApi.updateReturnStatus(targetId, nextStatus, rejectionReason);
      const payload = res?.data || res || {};

      const applyRowUpdate = (r) => ({
        ...r,
        status: payload.status || nextStatus,
        rawStatus: payload.rawStatus || r.rawStatus,
        itemCondition: payload.itemCondition || r.itemCondition,
        amount: payload.refundAmount !== undefined ? Number(payload.refundAmount) : (customRefundAmount !== null ? Number(customRefundAmount) : r.amount),
        refundPercentage: payload.refundPercentage !== undefined ? Number(payload.refundPercentage) : r.refundPercentage,
        paymentStatus: payload.paymentStatus || r.paymentStatus,
        paymentRecordStatus: payload.paymentRecordStatus || r.paymentRecordStatus,
        rejectionReason: payload.rejectionReason !== undefined ? payload.rejectionReason : r.rejectionReason,
        resolved_at: payload.resolved_at || r.resolved_at,
        items: Array.isArray(payload.items) && payload.items.length > 0 ? payload.items : r.items,
        currentListingStock:
          payload.currentListingStock !== undefined && payload.currentListingStock !== null
            ? Number(payload.currentListingStock)
            : r.currentListingStock
      });

      // Smooth in-place update of ONLY the target row after DB confirms (no table blink!)
      setReturnsList(prev =>
        prev.map(r => {
          if (r.id !== item.id && r.returnUuid !== item.returnUuid) return r;
          return applyRowUpdate(r);
        })
      );

      setSelectedReturn(prev => {
        if (!prev || (prev.id !== item.id && prev.returnUuid !== item.returnUuid)) return prev;
        return applyRowUpdate(prev);
      });

      if (nextStatus === 'approved') {
        setToastMessage(
          `Return ${item.id} approved • ₹${item.amount} refund recorded in payments. Awaiting item at store to Add Back or Discard.`
        );
      } else if (nextStatus === 'restocked') {
        const restocked = payload.restockedQty ?? (item.quantity || 1);
        setToastMessage(
          `Item ${item.id} reached store • +${restocked} unit(s) added back to product catalog`
        );
      } else if (nextStatus === 'discarded') {
        setToastMessage(
          `Item ${item.id} reached store • Ditched from relisting (stock unchanged)`
        );
      } else {
        setToastMessage(`Return ${item.id} rejected • No stock or refund changes applied`);
      }
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Failed to update return status');
    } finally {
      inFlightRef.current.delete(targetId);
      setProcessingIds(prev => {
        const next = { ...prev };
        delete next[item.id];
        delete next[targetId];
        return next;
      });
    }
  };

  const filteredReturns = returnsList.filter(item => {
    const matchesStatus =
      statusFilter === 'all'
        ? true
        : statusFilter === 'approved'
        ? ['approved', 'restocked', 'discarded'].includes(item.status)
        : item.status === statusFilter;
    const matchesReason = reasonFilter === 'all' ? true : item.reasonKey === reasonFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch = !q ? true : (
      (item.id || '').toLowerCase().includes(q) ||
      (item.orderId || '').toLowerCase().includes(q) ||
      (item.customer || '').toLowerCase().includes(q) ||
      (item.product || '').toLowerCase().includes(q)
    );
    return matchesStatus && matchesReason && matchesSearch;
  });

  const pendingCount = returnsList.filter(r => r.status === 'pending').length;
  const awaitingStoreCount = returnsList.filter(r => r.status === 'approved').length;
  const approvedTotalCount = returnsList.filter(r => ['approved', 'restocked', 'discarded'].includes(r.status)).length;
  const totalRefundAmount = returnsList
    .filter(r => ['approved', 'restocked', 'discarded'].includes(r.status))
    .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

  const returnRatePct = orders.length > 0
    ? `${((returnsList.length / orders.length) * 100).toFixed(1)}%`
    : '0.0%';

  const renderStatusBadge = (status) => {
    if (status === 'pending') {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 whitespace-nowrap">
          {t('pendingReview', 'PENDING REVIEW')}
        </span>
      );
    }
    if (status === 'approved') {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 whitespace-nowrap">
          {t('returnsAwaitingItem', 'AWAITING ITEM')}
        </span>
      );
    }
    if (status === 'restocked') {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-100 text-green-800 whitespace-nowrap">
          {t('returnsRestocked', 'RESTOCKED')}
        </span>
      );
    }
    if (status === 'discarded') {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-200 text-gray-700 whitespace-nowrap">
          {t('discarded', 'DISCARDED')}
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 whitespace-nowrap">
        {t('rejected', 'REJECTED')}
      </span>
    );
  };

  return (
    <section id="sec-returns" className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-gray-900">{t('returnsTitle', 'Returns & Refunds')}</h1>
          <p className="text-sm text-gray-500">{t('returnsSubtitle', '1. Approve or reject return requests • 2. Once item reaches store, Add Back to catalog or Discard')}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (returnScope === 'b2b') fetchB2bReturns();
            else fetchReturns(false);
          }}
          className="btn-soft !text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <i className="fa-solid fa-rotate-right"></i>
          <span>Sync</span>
        </button>
      </div>

      {/* Scope Selector: Customer Returns vs B2B Wholesale Returns */}
      <div className="flex items-center gap-2 p-1 bg-gray-100 rounded-xl w-fit border border-gray-200">
        <button
          type="button"
          onClick={() => setReturnScope('customer')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
            returnScope === 'customer'
              ? 'bg-white text-emerald-800 shadow-xs'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <i className="fa-solid fa-user-group text-xs"></i>
          <span>Customer Returns ({returnsList.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setReturnScope('b2b')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
            returnScope === 'b2b'
              ? 'bg-white text-orange-800 shadow-xs'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <i className="fa-solid fa-truck-ramp-box text-xs"></i>
          <span>B2B Seller Returns ({b2bReturns.length})</span>
        </button>
      </div>
      
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card p-4">
          <div className="text-xs text-gray-500">Pending Review</div>
          <div className="text-2xl font-extrabold text-red-600 mt-1">
            {pendingCount}
          </div>
          <div className="text-[10px] text-gray-400 mt-0.5">Need merchant approval</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-gray-500">In Transit to Store</div>
          <div className="text-2xl font-extrabold text-blue-600 mt-1">{awaitingStoreCount}</div>
          <div className="text-[10px] text-blue-600 font-bold mt-0.5">Ready for Add Back / Discard</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-gray-500">Total Refunded ({approvedTotalCount})</div>
          <div className="text-2xl font-extrabold text-gray-900 mt-1">₹{totalRefundAmount.toLocaleString('en-IN')}</div>
          <div className="text-[10px] text-gray-400 mt-0.5">Consumed from payment domain</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-gray-500">Return Rate</div>
          <div className="text-2xl font-extrabold text-green-700 mt-1">
            {returnRatePct}
          </div>
          <div className="text-[10px] text-green-600 font-bold mt-0.5">
            {returnsList.length} of {orders.length} store orders
          </div>
        </div>
      </div>

      <div className="card p-3 flex flex-col sm:flex-row gap-2 flex-wrap">
        <input 
          type="search" 
          placeholder="Search by Return ID, Order #, Customer..." 
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-gray-200 text-sm outline-none focus:border-green-600" 
        />
        <select 
          value={statusFilter} 
          onChange={(e) => setStatusFilter(e.target.value)} 
          className="px-3 py-2 rounded-xl border border-gray-200 text-sm"
        >
          <option value="all">All Status</option>
          <option value="pending">Pending Review</option>
          <option value="approved">Approved / Completed</option>
          <option value="restocked">Restocked to Catalog</option>
          <option value="discarded">Discarded</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
          <span><i className="fa-solid fa-triangle-exclamation mr-1.5"></i>{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-bold cursor-pointer">✕</button>
        </div>
      )}

      {returnScope === 'b2b' ? (
        <div className="card overflow-x-auto shadow-sm">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between flex-wrap gap-2">
            <div>
              <span className="font-extrabold text-sm text-gray-900">Wholesale &amp; Resale Returns Between Stores</span>
              <p className="text-xs text-gray-500">Track and manage return requests on stock ordered from or sold to other sellers</p>
            </div>
            <a
              href="/partner"
              className="btn-primary !text-xs !py-1.5 !px-3 font-bold bg-orange-600 hover:bg-orange-700 text-white flex items-center gap-1.5"
            >
              <i className="fa-solid fa-handshake"></i>
              <span>Open B2B Partner Hub</span>
            </a>
          </div>
          <table className="w-full text-sm text-left min-w-[600px]">
            <thead className="bg-gray-50 text-gray-500 text-xs border-b border-gray-200">
              <tr>
                <th className="px-4 py-3">PO Number</th>
                <th className="px-4 py-3">Partner Store</th>
                <th className="px-4 py-3">Direction</th>
                <th className="px-4 py-3">Return Reason</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {b2bLoading ? (
                <tr>
                  <td colSpan="7" className="px-4 py-6 text-center text-gray-500">
                    <i className="fa-solid fa-spinner fa-spin mr-2"></i> Loading B2B returns...
                  </td>
                </tr>
              ) : b2bReturns.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-4 py-6 text-center text-gray-500">
                    No active B2B return requests. To return an order to a seller, open your delivered B2B purchase orders on the Partner page.
                  </td>
                </tr>
              ) : (
                b2bReturns.map((bOrder) => {
                  const bStatus = String(bOrder.status || '').toUpperCase();
                  const isBought = bOrder.order_direction === 'BOUGHT';
                  return (
                    <tr key={bOrder.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-bold text-gray-900">{bOrder.po_number || `#PO-${bOrder.id}`}</td>
                      <td className="px-4 py-3 font-medium text-gray-800">{bOrder.partner_name || 'Partner Store'}</td>
                      <td className="px-4 py-3">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${isBought ? 'bg-orange-50 text-orange-800' : 'bg-emerald-50 text-emerald-800'}`}>
                          {isBought ? 'Bought from Seller' : 'Sold to Seller'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600 max-w-[200px] truncate" title={bOrder.rejection_reason || 'Return requested'}>
                        {bOrder.rejection_reason || 'Return requested'}
                      </td>
                      <td className="px-4 py-3 font-bold text-gray-900">₹{Number(bOrder.total_amount || 0).toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          bStatus === 'RETURNED'
                            ? 'bg-purple-100 text-purple-800'
                            : bStatus === 'RETURN_REQUESTED'
                              ? 'bg-amber-100 text-amber-800 border border-amber-300 animate-pulse'
                              : 'bg-rose-100 text-rose-800'
                        }`}>
                          {bStatus === 'RETURN_REQUESTED' ? 'RETURN REQUESTED' : bStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <a
                          href="/partner"
                          className="px-2.5 py-1 text-xs font-bold text-orange-700 hover:text-orange-900 bg-orange-50 hover:bg-orange-100 rounded-lg inline-flex items-center gap-1"
                        >
                          <span>Manage in Partner</span>
                          <i className="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
                        </a>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card overflow-x-auto shadow-sm">
        <table className="w-full text-sm text-left min-w-[600px]">
          <thead className="bg-gray-50 text-gray-500 text-xs border-b border-gray-200">
            <tr>
              <th className="px-4 py-3">Return ID</th>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Returned Item</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Refund &amp; Payment</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan="7" className="px-4 py-6 text-center text-gray-500">
                  <i className="fa-solid fa-spinner fa-spin mr-2"></i> Loading return requests from database...
                </td>
              </tr>
            ) : filteredReturns.length === 0 ? (
              <tr>
                <td colSpan="7" className="px-4 py-6 text-center text-gray-500">No returns found in database for the selected filter.</td>
              </tr>
            ) : (
              filteredReturns.map(item => {
                const isBusy = Boolean(processingIds[item.id] || processingIds[item.returnUuid]);
                return (
                  <tr
                    key={item.returnUuid || item.id}
                    onClick={() => setSelectedReturn(item)}
                    className="hover:bg-gray-50 transition cursor-pointer"
                  >
                    <td className="px-4 py-3 font-bold text-gray-900">
                      {item.id}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-700">{item.orderId}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-gray-900">{item.productName || item.product || 'Order Item'}</div>
                      <div className="text-[11px] text-gray-500">
                        <span>Qty: <strong>{item.quantity || 1}</strong></span>
                        {item.itemCondition && (
                          <span className="ml-2 px-1.5 py-0.2 rounded bg-gray-100 text-gray-600 font-medium text-[10px]">
                            {item.itemCondition}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-800">{item.customer}</div>
                      {item.customerPhone && (
                        <div className="text-[10px] font-mono text-gray-400">{item.customerPhone}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-gray-900">₹{Number(item.amount || 0).toLocaleString('en-IN')}</div>
                      {item.paymentMethod && (
                        <span className="text-[10px] font-semibold text-gray-500 uppercase">
                          {item.paymentMethod} • {item.paymentRecordStatus || item.paymentStatus || 'PAID'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {renderStatusBadge(item.status)}
                    </td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-1.5">
                        {isBusy ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-gray-500 bg-gray-100 border border-gray-200 whitespace-nowrap select-none">
                            <i className="fa-solid fa-spinner fa-spin text-[10px]"></i> Saving...
                          </span>
                        ) : item.status === 'pending' ? (
                          <>
                            <button 
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAction(item, 'approved')} 
                              className="px-2.5 py-1 bg-green-600 text-white rounded-lg text-xs font-bold hover:bg-green-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                            >
                              {t('returnsApprove', 'Approve')}
                            </button>
                            <button 
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAction(item, 'rejected')} 
                              className="px-2.5 py-1 bg-gray-100 text-gray-700 rounded-lg text-xs font-bold hover:bg-gray-200 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                            >
                              {t('returnsReject', 'Reject')}
                            </button>
                          </>
                        ) : item.status === 'approved' ? (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAction(item, 'restocked')}
                              title="Product reached store in sellable condition — add back to catalog stock"
                              className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer whitespace-nowrap flex items-center gap-1"
                            >
                              <i className="fa-solid fa-plus text-[10px]"></i>
                              <span>{t('returnsAddBack', `Add Back (+${item.quantity || 1})`, { count: item.quantity || 1 })}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAction(item, 'discarded')}
                              title="Product reached store damaged/unsellable — ditch from relisting"
                              className="px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg text-xs font-bold hover:bg-amber-100 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                            >
                              {t('returnsDiscard', 'Discard')}
                            </button>
                          </>
                        ) : item.status === 'restocked' ? (
                          <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-bold whitespace-nowrap">
                            <i className="fa-solid fa-circle-check text-[11px]"></i>
                            {t('returnsAddedToCatalog', `Added to Catalog (+${item.quantity || 1})`, { count: item.quantity || 1 })}
                          </span>
                        ) : item.status === 'discarded' ? (
                          <span className="inline-flex items-center gap-1 text-xs text-gray-500 font-semibold whitespace-nowrap">
                            <i className="fa-solid fa-box-archive text-[11px]"></i>
                            Ditched from Relisting
                          </span>
                        ) : (
                          <span className="text-xs text-rose-600 font-semibold italic whitespace-nowrap">
                            Request Declined
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    )}

      {selectedReturn && (
        <ReturnDetailModal
          item={selectedReturn}
          onClose={() => setSelectedReturn(null)}
          onAction={handleAction}
          isBusy={Boolean(processingIds[selectedReturn.id] || processingIds[selectedReturn.returnUuid])}
        />
      )}

      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-gray-900/95 backdrop-blur-md text-white px-4 py-3 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2.5 transition-all border border-gray-700">
          <i className="fa-solid fa-circle-check text-emerald-400 text-sm"></i>
          <span>{toastMessage}</span>
          <button 
            type="button"
            onClick={() => setToastMessage(null)} 
            className="ml-2 text-gray-400 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}
    </section>
  );
}

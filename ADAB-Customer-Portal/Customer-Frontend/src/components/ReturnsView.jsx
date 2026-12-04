import { useState, useEffect, useRef } from 'react';
import { ReturnAPI, OrderAPI } from '../services/api';

/**
 * 4-Stage Return Lifecycle Milestones:
 * REQUESTED → APPROVED → PICKUP_SCHEDULED → REFUNDED
 */
// eslint-disable-next-line react-refresh/only-export-components
export const RETURN_MILESTONE_STEPS = [
  { key: 'REQUESTED', label: 'Requested', icon: 'fa-file-lines' },
  { key: 'APPROVED', label: 'Approved', icon: 'fa-check' },
  { key: 'PICKUP_SCHEDULED', label: 'Pickup Scheduled', icon: 'fa-truck-ramp-box' },
  { key: 'REFUNDED', label: 'Refunded', icon: 'fa-money-bill-transfer' }
];

// eslint-disable-next-line react-refresh/only-export-components
export const getReturnStepIndex = (status) => {
  const s = (status || '').toUpperCase();
  if (s === 'REFUNDED' || s === 'COMPLETED') return 3;
  if (s === 'PICKUP_SCHEDULED' || s === 'ITEM_PICKED') return 2;
  if (s === 'APPROVED') return 1;
  if (s === 'REQUESTED') return 0;
  return -1; // REJECTED / CANCELLED
};

/**
 * Returns & Replacements View (sec-returns)
 * 100% Design Parity with unified-customer-portal-demo.html:
 * - New Return Flow: item-level selection from completed/delivered orders
 * - 4-Stage Milestone Stepper: REQUESTED → APPROVED → PICKUP_SCHEDULED → REFUNDED
 * - Linked Refund State & Amount matching backend refunds table
 * - Refund Tracker: live refund status indicator (INITIATED, PROCESSED, FAILED) & refund mode badge
 */
export default function ReturnsView({
  onBack,
  showToast = () => {},
  preselectedOrder = null,
  initialReturnsList = [],
  initialRefundsList = [],
  initialActiveTab = 'returns'
}) {
  const [returnsList, setReturnsList] = useState(initialReturnsList);
  const [refundsList, setRefundsList] = useState(initialRefundsList);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState(initialActiveTab);

  // New Return Modal State
  const [isNewReturnModalOpen, setIsNewReturnModalOpen] = useState(Boolean(preselectedOrder));
  const [deliveredOrders, setDeliveredOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(preselectedOrder);
  const [selectedItems, setSelectedItems] = useState(() => {
    if (preselectedOrder?.items && preselectedOrder.items.length > 0) {
      return { [preselectedOrder.items[0].id]: 1 };
    }
    return {};
  });
  const [returnReason, setReturnReason] = useState('');
  const [itemCondition, setItemCondition] = useState('UNOPENED');
  const [pickupSlot, setPickupSlot] = useState('Tomorrow 9:00 AM – 1:00 PM');
  const [refundMode, setRefundMode] = useState('UPI');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [submittingReturn, setSubmittingReturn] = useState(false);

  // Hidden file input ref for device / camera photo selection
  const fileInputRef = useRef(null);

  // Evidence Preview Modal
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState(null);

  // Status timeline modal
  const [selectedReturnDetail, setSelectedReturnDetail] = useState(null);
  const [, setLoadingDetail] = useState(false);

  // Phase 5 Enterprise States
  const [refundsSummary, setRefundsSummary] = useState(null);
  const [labelModalData, setLabelModalData] = useState(null);
  const [isLoadingLabel, setIsLoadingLabel] = useState(false);

  const [pickupModalReturn, setPickupModalReturn] = useState(null);
  const [pickupDateChoice, setPickupDateChoice] = useState(() => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return d.toISOString().split('T')[0];
  });
  const [pickupSlotChoice, setPickupSlotChoice] = useState('10:00 AM - 01:00 PM');
  const [isSchedulingPickup, setIsSchedulingPickup] = useState(false);

  const [cancelModalReturn, setCancelModalReturn] = useState(null);
  const [cancelReasonInput, setCancelReasonInput] = useState('');
  const [isCancellingReturn, setIsCancellingReturn] = useState(false);

  const [timelineModalData, setTimelineModalData] = useState(null);
  const [isLoadingTimeline, setIsLoadingTimeline] = useState(false);

  const [disputeModalRefund, setDisputeModalRefund] = useState(null);
  const [disputeReasonChoice, setDisputeReasonChoice] = useState('REFUND_DELAYED');
  const [disputeNotes, setDisputeNotes] = useState('');
  const [isSubmittingDispute, setIsSubmittingDispute] = useState(false);

  const [eligibilityData, setEligibilityData] = useState(null);
  const [isLoadingEligibility, setIsLoadingEligibility] = useState(false);

  // Fetch Returns, Refunds, and Financial Summary on mount
  const refreshData = async () => {
    setLoading(true);
    try {
      const [returnsRes, refundsRes, summaryRes] = await Promise.allSettled([
        ReturnAPI.getReturns(),
        ReturnAPI.getRefunds(),
        ReturnAPI.getRefundsSummary()
      ]);

      if (returnsRes.status === 'fulfilled' && returnsRes.value?.data) {
        setReturnsList(returnsRes.value.data);
      }
      if (refundsRes.status === 'fulfilled' && refundsRes.value?.data) {
        setRefundsList(refundsRes.value.data);
      }
      if (summaryRes.status === 'fulfilled' && summaryRes.value?.data) {
        setRefundsSummary(summaryRes.value.data);
      }
    } catch (err) {
      console.warn('Could not fetch returns or refunds:', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refreshData();
  }, []);

  // Pre-selected order from Order Detail view or Order Tracking view
  useEffect(() => {
    if (preselectedOrder) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedOrder(preselectedOrder);
      const initialItems = {};
      if (preselectedOrder.items && preselectedOrder.items.length > 0) {
        initialItems[preselectedOrder.items[0].id] = 1;
      }
      setSelectedItems(initialItems);
      setIsNewReturnModalOpen(true);
    }
  }, [preselectedOrder]);

  // Phase 5 API 36: Evaluate Return Eligibility on Order Selection
  const fetchOrderEligibility = async (orderId) => {
    if (!orderId) {
      setEligibilityData(null);
      return;
    }
    setIsLoadingEligibility(true);
    try {
      const eligRes = await ReturnAPI.checkEligibility(orderId);
      if (eligRes?.data) {
        setEligibilityData(eligRes.data);
      }
    } catch (err) {
      console.debug('Eligibility check notice:', err.message);
      setEligibilityData(null);
    } finally {
      setIsLoadingEligibility(false);
    }
  };

  useEffect(() => {
    if (selectedOrder?.id) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      fetchOrderEligibility(selectedOrder.id);
    } else {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEligibilityData(null);
    }
  }, [selectedOrder?.id]);

  // Load delivered/completed orders when opening modal
  const handleOpenNewReturnModal = async () => {
    setIsNewReturnModalOpen(true);
    if (deliveredOrders.length > 0) return;
    setLoadingOrders(true);
    try {
      const ordersRes = await OrderAPI.getOrders();
      const orders = ordersRes?.data || [];
      const delivered = orders.filter((o) =>
        ['DELIVERED', 'COMPLETED'].includes((o.order_status || '').toUpperCase())
      );
      setDeliveredOrders(delivered);

      if (!selectedOrder && delivered.length > 0) {
        let firstOrder = delivered[0];
        // If items are not populated on order summary, fetch complete order details
        if (!firstOrder.items || firstOrder.items.length === 0) {
          try {
            const detailRes = await OrderAPI.getOrderById(firstOrder.id);
            if (detailRes?.data?.items) {
              firstOrder = { ...firstOrder, items: detailRes.data.items };
            }
          } catch (e) {
            console.warn('Could not fetch items for first delivered order:', e);
          }
        }
        setSelectedOrder(firstOrder);
        const initialItems = {};
        if (firstOrder.items && firstOrder.items.length > 0) {
          initialItems[firstOrder.items[0].id] = 1;
        }
        setSelectedItems(initialItems);
      }
    } catch (err) {
      console.warn('Could not load delivered orders:', err.message);
    } finally {
      setLoadingOrders(false);
    }
  };

  // Change selected delivered order in dropdown
  const handleSelectOrderChange = async (orderId) => {
    let ord = deliveredOrders.find((o) => o.id === orderId);
    if (!ord) return;

    if (!ord.items || ord.items.length === 0) {
      try {
        const detailRes = await OrderAPI.getOrderById(ord.id);
        if (detailRes?.data?.items) {
          ord = { ...ord, items: detailRes.data.items };
        }
      } catch (e) {
        console.warn('Could not fetch order items for order selection:', e);
      }
    }

    setSelectedOrder(ord);
    const initialItems = {};
    if (ord.items && ord.items.length > 0) {
      initialItems[ord.items[0].id] = 1;
    }
    setSelectedItems(initialItems);
  };

  // Toggle item selection in return modal
  const handleToggleItem = (itemId) => {
    setSelectedItems((prev) => {
      const next = { ...prev };
      if (next[itemId]) {
        delete next[itemId];
      } else {
        next[itemId] = 1;
      }
      return next;
    });
  };

  // Change quantity of selected item
  const handleItemQtyChange = (itemId, qty, maxQty) => {
    const val = Math.max(1, Math.min(maxQty, Number(qty) || 1));
    setSelectedItems((prev) => ({
      ...prev,
      [itemId]: val
    }));
  };

  // Handle device / camera file upload for return evidence via Cloudinary
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type || !file.type.startsWith('image/')) {
      showToast('⚠️ Only image files (JPEG, PNG, WebP) are allowed');
      return;
    }
    showToast('Uploading photo to Cloudinary CDN...', 'info');
    try {
      const res = await ReturnAPI.uploadImageToCloudinary(file, targetOrder?.id || 'return');
      const secureUrl = res?.secureUrl || res?.url;
      if (secureUrl) {
        setEvidenceUrl(secureUrl);
        showToast('Evidence photo uploaded to Cloudinary successfully!', 'success');
        e.target.value = '';
        return;
      }
    } catch (uploadErr) {
      console.warn('Cloudinary upload error, using local fallback:', uploadErr.message);
    }

    // Fallback to local FileReader
    const reader = new FileReader();
    reader.onload = (ev) => {
      setEvidenceUrl(ev.target.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Submit return request
  const handleSubmitReturn = async (e) => {
    e.preventDefault();
    if (!selectedOrder) {
      showToast('⚠️ Please select an order to return');
      return;
    }

    const itemEntries = Object.entries(selectedItems);
    if (itemEntries.length === 0) {
      showToast('⚠️ Please select at least one item to return');
      return;
    }

    if (!returnReason || !returnReason.trim()) {
      showToast('⚠️ Please provide a reason for the return');
      return;
    }

    setSubmittingReturn(true);
    try {
      const itemsPayload = itemEntries.map(([order_item_id, quantity]) => ({
        order_item_id,
        quantity,
        condition: itemCondition
      }));

      const fullReason = `${returnReason.trim()} · Condition: ${itemCondition} · Slot: ${pickupSlot}`;

      const res = await ReturnAPI.createReturn(selectedOrder.id, {
        reason: fullReason,
        items: itemsPayload,
        evidence_url: evidenceUrl.trim() || null,
        refund_mode: refundMode
      });

      if (res?.data) {
        showToast('✓ Return request submitted successfully');
        setIsNewReturnModalOpen(false);
        // Reset form
        setSelectedItems({});
        setReturnReason('');
        setEvidenceUrl('');
        setSelectedOrder(null);
        await refreshData();
      }
    } catch (err) {
      console.error('Error submitting return:', err);
      showToast(`❌ ${err.message || 'Failed to submit return request'}`);
    } finally {
      setSubmittingReturn(false);
    }
  };

  // Cancel return request (legacy shortcut)
  const handleCancelReturn = async (returnId) => {
    handleOpenCancelModal({ id: returnId });
  };

  // Phase 5 API 37: Generate and Print Return Shipping Label
  const handleOpenLabelModal = async (returnId) => {
    setIsLoadingLabel(true);
    try {
      const res = await ReturnAPI.generateLabel(returnId);
      if (res?.data) {
        setLabelModalData(res.data);
      } else {
        showToast('⚠️ Could not generate return shipping label');
      }
    } catch (err) {
      console.error('Error generating label:', err);
      showToast(`❌ ${err.message || 'Failed to generate return label'}`);
    } finally {
      setIsLoadingLabel(false);
    }
  };

  // Phase 5 API 38: Schedule Doorstep Courier Pickup
  const handleOpenPickupModal = (ret) => {
    setPickupModalReturn(ret);
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    setPickupDateChoice(d.toISOString().split('T')[0]);
    setPickupSlotChoice(ret.pickup_time_slot || '10:00 AM - 01:00 PM');
  };

  const handleConfirmPickup = async () => {
    if (!pickupModalReturn) return;
    setIsSchedulingPickup(true);
    try {
      const res = await ReturnAPI.schedulePickup(pickupModalReturn.id, {
        pickupDate: pickupDateChoice,
        timeSlot: pickupSlotChoice
      });
      if (res?.data) {
        showToast('✓ Doorstep courier pickup scheduled successfully!');
        setPickupModalReturn(null);
        await refreshData();
      }
    } catch (err) {
      console.error('Error scheduling pickup:', err);
      showToast(`❌ ${err.message || 'Failed to schedule pickup'}`);
    } finally {
      setIsSchedulingPickup(false);
    }
  };

  // Phase 5 API 39: Customer Cancellation Confirmation Modal
  const handleOpenCancelModal = (ret) => {
    setCancelModalReturn(ret);
    setCancelReasonInput('');
  };

  const handleConfirmCancelReturn = async () => {
    if (!cancelModalReturn) return;
    setIsCancellingReturn(true);
    try {
      const res = await ReturnAPI.confirmCancel(cancelModalReturn.id, {
        reason: cancelReasonInput.trim() || 'Customer chose to keep the items'
      });
      if (res?.data) {
        showToast('✓ Return request cancelled. You may keep your items!');
        setCancelModalReturn(null);
        await refreshData();
      }
    } catch (err) {
      console.error('Error cancelling return:', err);
      showToast(`❌ ${err.message || 'Failed to cancel return'}`);
    } finally {
      setIsCancellingReturn(false);
    }
  };

  // Phase 5 API 40: Fetch Chronological Return Status History Timeline
  const handleOpenTimelineModal = async (returnId) => {
    setIsLoadingTimeline(true);
    try {
      const res = await ReturnAPI.getStatusHistory(returnId);
      if (res?.data) {
        setTimelineModalData(res.data);
      }
    } catch (err) {
      console.error('Error fetching timeline:', err);
      showToast(`❌ ${err.message || 'Failed to load return timeline'}`);
    } finally {
      setIsLoadingTimeline(false);
    }
  };

  // Phase 5 API 42: Raise Customer Refund Dispute & Escalation Ticket
  const handleOpenDisputeModal = (ref) => {
    setDisputeModalRefund(ref);
    setDisputeReasonChoice('REFUND_DELAYED');
    setDisputeNotes('');
  };

  const handleConfirmDispute = async () => {
    if (!disputeModalRefund) return;
    setIsSubmittingDispute(true);
    try {
      const res = await ReturnAPI.raiseDispute(disputeModalRefund.id, {
        reason: disputeReasonChoice,
        notes: disputeNotes.trim()
      });
      if (res?.data) {
        showToast(`✓ Dispute ticket #${res.data.ticket_number} created! Senior support will resolve within 24 hours.`);
        setDisputeModalRefund(null);
        await refreshData();
      }
    } catch (err) {
      console.error('Error raising dispute:', err);
      showToast(`❌ ${err.message || 'Failed to raise dispute ticket'}`);
    } finally {
      setIsSubmittingDispute(false);
    }
  };

  // View return details
  const handleViewReturnDetails = async (returnId) => {
    setLoadingDetail(true);
    try {
      const res = await ReturnAPI.getReturnById(returnId);
      if (res?.data) {
        setSelectedReturnDetail(res.data);
      }
    } catch (err) {
      console.warn('Could not fetch return details:', err);
      showToast('⚠️ Could not fetch return details');
    } finally {
      setLoadingDetail(false);
    }
  };

  // Return Status Pill Renderer supporting 4-stage statuses + REJECTED
  const renderStatusPill = (status) => {
    const s = (status || 'REQUESTED').toUpperCase();
    switch (s) {
      case 'REQUESTED':
        return (
          <span className="text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shadow-2xs">
            <i className="fa-solid fa-clock text-[9px]"></i>
            <span>Requested</span>
          </span>
        );
      case 'APPROVED':
        return (
          <span className="text-[10px] font-extrabold bg-blue-100 text-blue-800 border border-blue-300 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shadow-2xs">
            <i className="fa-solid fa-check text-[9px]"></i>
            <span>Approved</span>
          </span>
        );
      case 'PICKUP_SCHEDULED':
        return (
          <span className="text-[10px] font-extrabold bg-purple-100 text-purple-800 border border-purple-300 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shadow-2xs">
            <i className="fa-solid fa-truck-ramp-box text-[9px]"></i>
            <span>Pickup Scheduled</span>
          </span>
        );
      case 'ITEM_PICKED':
        return (
          <span className="text-[10px] font-extrabold bg-purple-100 text-purple-800 border border-purple-300 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shadow-2xs">
            <i className="fa-solid fa-box text-[9px]"></i>
            <span>Item Picked</span>
          </span>
        );
      case 'REFUNDED':
        return (
          <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shadow-2xs">
            <i className="fa-solid fa-circle-check text-[9px]"></i>
            <span>Refunded</span>
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shadow-2xs">
            <i className="fa-solid fa-circle-check text-[9px]"></i>
            <span>Completed</span>
          </span>
        );
      case 'REJECTED':
      default:
        return (
          <span className="text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-300 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shadow-2xs">
            <i className="fa-solid fa-ban text-[9px]"></i>
            <span>{s === 'REJECTED' ? 'Rejected / Cancelled' : s}</span>
          </span>
        );
    }
  };

  // Refund Status Pill Renderer matching backend refunds table
  const renderRefundStatusPill = (status, amount) => {
    const s = (status || 'INITIATED').toUpperCase();
    switch (s) {
      case 'PROCESSED':
        return (
          <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
            <i className="fa-solid fa-check-double text-[9px]"></i>
            <span>Refunded ₹{parseFloat(amount || 0).toFixed(2)}</span>
          </span>
        );
      case 'INITIATED':
        return (
          <span className="text-[10px] font-extrabold bg-blue-100 text-blue-800 border border-blue-300 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
            <i className="fa-solid fa-spinner fa-spin text-[9px]"></i>
            <span>Refund Initiated (₹{parseFloat(amount || 0).toFixed(2)})</span>
          </span>
        );
      case 'FAILED':
      default:
        return (
          <span className="text-[10px] font-extrabold bg-rose-100 text-rose-700 border border-rose-300 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
            <i className="fa-solid fa-triangle-exclamation text-[9px]"></i>
            <span>Refund Failed</span>
          </span>
        );
    }
  };

  // 4-Stage Stepper Component
  const render4StageStepper = (status, isModal = false) => {
    const currentStepIndex = getReturnStepIndex(status);
    if (currentStepIndex < 0) {
      return (
        <div className="mt-2.5 p-2 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
          <i className="fa-solid fa-circle-xmark"></i>
          <span>Return request was rejected or cancelled</span>
        </div>
      );
    }

    const pct = (Math.min(currentStepIndex, 3) / 3) * 100;

    return (
      <div
        className={`mt-3 ${isModal ? 'p-3 bg-gray-50/90' : 'pt-2.5 px-3 pb-3 bg-gray-50/70'} rounded-xl border border-gray-100`}
        data-testid="return-milestone-stepper"
        data-current-step={currentStepIndex}
      >
        <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2 flex items-center justify-between">
          <span>Lifecycle Progress</span>
          <span className="text-emerald-700 font-extrabold">
            Stage {currentStepIndex + 1} of 4: {RETURN_MILESTONE_STEPS[currentStepIndex]?.label}
          </span>
        </div>

        <div className="flex items-center justify-between relative px-2">
          {/* Connector line behind circles */}
          <div className="absolute left-6 right-6 top-3.5 h-0.5 bg-gray-200 -z-0"></div>
          <div
            className="absolute left-6 top-3.5 h-0.5 bg-emerald-500 -z-0 transition-all duration-300"
            style={{ width: `${pct * 0.88}%` }}
          ></div>

          {RETURN_MILESTONE_STEPS.map((step, sIdx) => {
            const isCompleted = currentStepIndex > sIdx;
            const isCurrent = currentStepIndex === sIdx;
            const isActive = isCompleted || isCurrent;

            return (
              <div
                key={step.key}
                className="flex flex-col items-center relative z-10 text-center"
                style={{ minWidth: '60px' }}
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold transition-all shadow-xs ${
                    isCompleted
                      ? 'bg-emerald-600 text-white'
                      : isCurrent
                      ? 'bg-emerald-500 text-white ring-4 ring-emerald-100 animate-pulse'
                      : 'bg-white border-2 border-gray-200 text-gray-400'
                  }`}
                >
                  {isCompleted ? (
                    <i className="fa-solid fa-check text-[10px]"></i>
                  ) : (
                    <i className={`fa-solid ${step.icon} text-[10px]`}></i>
                  )}
                </div>
                <span
                  className={`text-[10px] mt-1 font-bold whitespace-nowrap ${
                    isActive ? 'text-gray-900 font-extrabold' : 'text-gray-400'
                  }`}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <section id="sec-returns" className="pt-2 pb-3 md:pb-2 space-y-4 max-w-3xl mx-auto w-full">
      {/* Top Header with Back Navigation */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="w-8 h-8 rounded-full bg-white border border-gray-200 text-gray-600 hover:text-black flex items-center justify-center cursor-pointer shadow-xs transition"
              title="Back"
            >
              <i className="fa-solid fa-arrow-left text-xs"></i>
            </button>
          )}
          <div>
            <h2 className="text-xl font-extrabold text-[#0F172A]">Returns &amp; Replacements</h2>
            <p className="text-xs text-gray-500">Track return requests, pickup slots, and refund status</p>
          </div>
        </div>

        {/* New Return Request Action matching unified-customer-portal-demo.html */}
        <button
          type="button"
          onClick={handleOpenNewReturnModal}
          className="green-btn !py-2.5 !px-4 !text-xs !w-auto cursor-pointer flex items-center gap-1.5 shrink-0"
        >
          <i className="fa-solid fa-plus text-xs"></i>
          <span>New return request</span>
        </button>
      </div>

      {/* Segmented Control: Returns List vs Refunds Tracker */}
      <div className="flex bg-gray-100 p-1 rounded-xl text-xs font-bold text-gray-600">
        <button
          type="button"
          onClick={() => setActiveTab('returns')}
          className={`flex-1 py-2 text-center rounded-lg transition cursor-pointer ${
            activeTab === 'returns' ? 'bg-white text-gray-900 shadow-xs' : 'hover:text-gray-900'
          }`}
        >
          Returns ({returnsList.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('refunds')}
          className={`flex-1 py-2 text-center rounded-lg transition cursor-pointer ${
            activeTab === 'refunds' ? 'bg-white text-gray-900 shadow-xs' : 'hover:text-gray-900'
          }`}
        >
          Refunds Tracker ({refundsList.length})
        </button>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="space-y-3 animate-pulse pt-2">
          <div className="h-28 bg-gray-100 rounded-2xl"></div>
          <div className="h-28 bg-gray-100 rounded-2xl"></div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 1. RETURNS LIST TAB                                           */}
      {/* ============================================================== */}
      {!loading && activeTab === 'returns' && (
        <div className="space-y-3">
          {returnsList.length === 0 ? (
            <div className="bg-white border border-gray-100 rounded-2xl p-8 text-center space-y-3 shadow-xs">
              <div className="w-14 h-14 bg-gray-50 text-gray-400 rounded-full flex items-center justify-center text-xl mx-auto">
                <i className="fa-solid fa-rotate-left"></i>
              </div>
              <h3 className="font-extrabold text-sm text-gray-800">No Return Requests</h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                Items delivered within the return window can be returned or replaced with free home pickup.
              </p>
              <button
                type="button"
                onClick={handleOpenNewReturnModal}
                className="green-btn !py-2.5 !w-auto !px-5 text-xs font-bold mx-auto cursor-pointer mt-2"
              >
                + Request a Return
              </button>
            </div>
          ) : (
            returnsList.map((ret, idx) => {
              const returnCode = `#R-${ret.id.slice(0, 4).toUpperCase()}`;
              const status = (ret.status || 'REQUESTED').toUpperCase();
              const isRequested = status === 'REQUESTED';
              const itemsList = ret.items || [];
              const firstItemTitle = itemsList[0]?.product_name || 'Product';
              const isAmber = isRequested;

              // Linked refund state and amount matching backend refunds table
              const linkedRefundAmount = ret.refund?.amount || ret.refund_amount || 0;
              const linkedRefundStatus = (
                ret.refund?.refund_status ||
                (['COMPLETED', 'REFUNDED'].includes(status) ? 'PROCESSED' : 'INITIATED')
              ).toUpperCase();
              const linkedRefundMode = (ret.refund?.refund_mode || 'UPI').toUpperCase();

              return (
                <div
                  key={ret.id || idx}
                  className={`rounded-2xl p-4 transition shadow-xs ${
                    isAmber ? 'border border-amber-200 bg-amber-50/50' : 'border border-gray-100 bg-white'
                  }`}
                  data-testid="return-card"
                  data-return-id={ret.id}
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="font-bold text-sm text-gray-900 flex items-center gap-2">
                        <span>{`${returnCode} · ${firstItemTitle}`}</span>
                        {itemsList.length > 1 && (
                          <span className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded font-semibold">
                            +{itemsList.length - 1} more
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5 font-medium flex items-center gap-2 flex-wrap">
                        <span>Order #{ret.order_number || 'N/A'}</span>
                        <span>·</span>
                        <span>
                          Refund Amount:{' '}
                          <strong className="text-gray-900">₹{parseFloat(linkedRefundAmount).toFixed(2)}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      {renderStatusPill(status)}
                    </div>
                  </div>

                  {/* 4-Stage Return Stepper: REQUESTED → APPROVED → PICKUP_SCHEDULED → REFUNDED */}
                  {render4StageStepper(status)}

                  {/* Linked Refund State Box matching backend refunds table */}
                  <div className="mt-3 p-2.5 bg-white/80 rounded-xl border border-gray-100 flex items-center justify-between flex-wrap gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center text-xs">
                        <i className="fa-solid fa-wallet"></i>
                      </div>
                      <div>
                        <div className="font-bold text-gray-900 flex items-center gap-1.5">
                          <span>Linked Refund: ₹{parseFloat(linkedRefundAmount).toFixed(2)}</span>
                          <span
                            className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full ${
                              linkedRefundStatus === 'PROCESSED'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : linkedRefundStatus === 'FAILED'
                                ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                : 'bg-blue-100 text-blue-800 border border-blue-200'
                            }`}
                          >
                            State: {linkedRefundStatus}
                          </span>
                        </div>
                        <div className="text-[10px] text-gray-500">
                          Mode: {linkedRefundMode}
                          {ret.refund?.gateway_refund_id ? ` · Ref: ${ret.refund.gateway_refund_id}` : ''}
                        </div>
                      </div>
                    </div>

                    {ret.refund?.processed_at && (
                      <div className="text-[10px] text-gray-400 font-mono">
                        Processed: {new Date(ret.refund.processed_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </div>
                    )}
                  </div>

                  {/* Doorstep pickup appointment notification banner if scheduled */}
                  {ret.pickup_scheduled_date && status !== 'CANCELLED' && status !== 'REJECTED' && (
                    <div className="mt-2.5 p-2 bg-emerald-50/80 rounded-xl border border-emerald-200/90 text-xs flex items-center justify-between flex-wrap gap-1.5 text-emerald-950">
                      <div className="flex items-center gap-2">
                        <i className="fa-solid fa-truck-ramp-box text-emerald-600"></i>
                        <span>
                          <strong>Pickup Appointment:</strong>{' '}
                          {new Date(ret.pickup_scheduled_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}{' '}
                          ({ret.pickup_time_slot || '10:00 AM - 01:00 PM'})
                        </span>
                      </div>
                      {ret.pickup_agent_name && (
                        <span className="text-[10px] bg-white px-2 py-0.5 rounded-full border border-emerald-200 font-semibold text-emerald-800">
                          Agent: {ret.pickup_agent_name} {ret.pickup_agent_phone ? `(${ret.pickup_agent_phone})` : ''}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Return details & Phase 5 Action Bar */}
                  <div className="text-xs text-gray-600 mt-2.5 flex items-center justify-between border-t border-gray-100/60 pt-2 flex-wrap gap-2">
                    <div className="flex items-center gap-1.5">
                      <i className="fa-solid fa-truck-ramp-box text-gray-400"></i>
                      <span>
                        {status === 'REQUESTED'
                          ? 'Pickup in 48 hrs'
                          : status === 'APPROVED'
                          ? 'Approved · Ready for doorstep collection'
                          : status === 'PICKUP_SCHEDULED'
                          ? 'Courier agent assigned · Doorstep collection active'
                          : status === 'ITEM_PICKED'
                          ? 'Package collected · In-transit to fulfillment center'
                          : status === 'REFUNDED' || status === 'COMPLETED'
                          ? 'Inspection passed · Full refund credited'
                          : status === 'CANCELLED'
                          ? 'Return request cancelled by customer'
                          : 'Return rejected per policy'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {ret.evidence_url && (
                        <button
                          type="button"
                          onClick={() => setPreviewPhotoUrl(ret.evidence_url)}
                          className="px-2 py-1 text-[11px] text-brand-green font-bold bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 flex items-center gap-1 cursor-pointer"
                        >
                          <i className="fa-regular fa-image"></i>
                          <span>Evidence</span>
                        </button>
                      )}

                      {/* Phase 5 API 37: Print Return Shipping Label */}
                      <button
                        type="button"
                        onClick={() => handleOpenLabelModal(ret.id)}
                        className="px-2.5 py-1 text-[11px] text-gray-700 font-bold bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 flex items-center gap-1 cursor-pointer transition shadow-2xs"
                        title="Print Courier Shipping Label with barcode"
                      >
                        <i className="fa-solid fa-barcode text-gray-600"></i>
                        <span>Label</span>
                      </button>

                      {/* Phase 5 API 38: Schedule Doorstep Courier Pickup */}
                      {['REQUESTED', 'APPROVED', 'PICKUP_SCHEDULED'].includes(status) && (
                        <button
                          type="button"
                          onClick={() => handleOpenPickupModal(ret)}
                          className="px-2.5 py-1 text-[11px] text-emerald-800 font-bold bg-emerald-50 border border-emerald-300 rounded-lg hover:bg-emerald-100 flex items-center gap-1 cursor-pointer transition shadow-2xs"
                        >
                          <i className="fa-solid fa-calendar-days text-emerald-700"></i>
                          <span>{ret.pickup_scheduled_date ? 'Reschedule' : 'Pickup'}</span>
                        </button>
                      )}

                      {/* Phase 5 API 40: Chronological Timeline History */}
                      <button
                        type="button"
                        onClick={() => handleOpenTimelineModal(ret.id)}
                        className="px-2.5 py-1 text-[11px] text-gray-800 font-bold bg-gray-100 hover:bg-gray-200 rounded-lg flex items-center gap-1 cursor-pointer transition"
                      >
                        <i className="fa-solid fa-clock-rotate-left text-gray-600"></i>
                        <span>Timeline</span>
                      </button>

                      {/* Phase 5 API 39: Customer Cancel Return Request */}
                      {!['COMPLETED', 'REFUNDED', 'ITEM_PICKED', 'CANCELLED', 'REJECTED'].includes(status) && (
                        <button
                          type="button"
                          onClick={() => handleOpenCancelModal(ret)}
                          className="px-2.5 py-1 text-[11px] text-rose-700 font-bold bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 flex items-center gap-1 cursor-pointer transition"
                        >
                          <i className="fa-solid fa-ban text-rose-600"></i>
                          <span>Cancel</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. REFUNDS TRACKER TAB                                         */}
      {/* ============================================================== */}
      {!loading && activeTab === 'refunds' && (
        <div className="space-y-3">
          {/* Phase 5 API 41: Consolidated Customer Refund Statement Financial Card */}
          {refundsSummary?.financial_summary && (
            <div className="bg-gradient-to-br from-emerald-900 to-teal-950 text-white rounded-3xl p-5 shadow-lg space-y-3 animate-fadeIn">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-emerald-300">
                    <i className="fa-solid fa-file-invoice-dollar text-sm"></i>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-sm text-white">Consolidated Refund Statement</h4>
                    <span className="text-[10px] text-emerald-200">Audit-verified automated payouts & bank transfers</span>
                  </div>
                </div>
                <span className="text-xs font-mono bg-white/10 px-2.5 py-1 rounded-full text-emerald-200 border border-white/10">
                  {refundsSummary.total_refunds_count || refundsList.length} Total Transactions
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 pt-1">
                <div className="bg-white/5 border border-white/10 rounded-2xl p-3">
                  <div className="text-[10px] text-emerald-200 uppercase font-semibold">Total Settled</div>
                  <div className="text-base sm:text-lg font-black text-white mt-0.5">
                    ₹{parseFloat(refundsSummary.financial_summary.total_refunded || 0).toFixed(2)}
                  </div>
                  <div className="text-[9px] text-emerald-300 mt-0.5">✓ Successfully credited</div>
                </div>

                <div className="bg-white/5 border border-white/10 rounded-2xl p-3">
                  <div className="text-[10px] text-amber-200 uppercase font-semibold">Active Pending</div>
                  <div className="text-base sm:text-lg font-black text-amber-300 mt-0.5">
                    ₹{parseFloat(refundsSummary.financial_summary.total_pending || 0).toFixed(2)}
                  </div>
                  <div className="text-[9px] text-amber-200 mt-0.5">⏳ Processing by bank</div>
                </div>

                <div className="bg-white/5 border border-white/10 rounded-2xl p-3">
                  <div className="text-[10px] text-gray-300 uppercase font-semibold">Voided / Cancelled</div>
                  <div className="text-base sm:text-lg font-black text-white mt-0.5">
                    ₹{parseFloat(refundsSummary.financial_summary.total_failed || 0).toFixed(2)}
                  </div>
                  <div className="text-[9px] text-gray-400 mt-0.5">Items retained by shopper</div>
                </div>
              </div>
            </div>
          )}

          {refundsList.length === 0 ? (
            <div className="bg-white border border-gray-100 rounded-2xl p-8 text-center space-y-2 shadow-xs">
              <i className="fa-solid fa-hand-holding-dollar text-3xl text-gray-400"></i>
              <div className="font-bold text-sm text-gray-800">No Refunds on Record</div>
              <p className="text-xs text-gray-500">
                Refunds from returned orders or cancelled items will appear here automatically with instant tracking.
              </p>
            </div>
          ) : (
            refundsList.map((ref, idx) => {
              const status = (ref.refund_status || ref.status || 'INITIATED').toUpperCase();
              const mode = (ref.refund_mode || 'UPI').toUpperCase();
              const linkedReturnCode = ref.return_id ? `#R-${ref.return_id.slice(0, 4).toUpperCase()}` : null;
              const orderNum = ref.order_number || (ref.order_id ? ref.order_id.slice(0, 8) : null);

              return (
                <div
                  key={ref.id || idx}
                  className="border border-gray-100 bg-white rounded-2xl p-4 shadow-xs space-y-2.5 transition hover:border-gray-200"
                  data-testid="refund-card"
                  data-refund-id={ref.id}
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="font-bold text-sm text-gray-900 flex items-center gap-2">
                        <span>Refund #{ref.id.slice(0, 8).toUpperCase()}</span>
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                          {mode}
                        </span>
                        {ref.dispute_status === 'UNDER_REVIEW' && (
                          <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                            UNDER REVIEW
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5 flex items-center gap-2 flex-wrap">
                        <span>
                          Amount: <strong className="text-gray-900">₹{parseFloat(ref.amount || 0).toFixed(2)}</strong>
                        </span>
                        {linkedReturnCode && (
                          <>
                            <span>·</span>
                            <span>Linked Return: <strong>{linkedReturnCode}</strong></span>
                          </>
                        )}
                        {orderNum && (
                          <>
                            <span>·</span>
                            <span>Order #{orderNum}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div>{renderRefundStatusPill(status, ref.amount)}</div>
                  </div>

                  <div className="text-xs text-gray-500 flex justify-between items-center border-t border-gray-50 pt-2 flex-wrap gap-2">
                    <span className="flex items-center gap-1.5">
                      <i className="fa-solid fa-circle-info text-gray-400 text-[10px]"></i>
                      {status === 'PROCESSED'
                        ? 'Credited to your account'
                        : status === 'INITIATED'
                        ? 'Estimated credit within 2–4 hours'
                        : 'Contact support for refund retry'}
                      {ref.gateway_refund_id ? ` (Ref: ${ref.gateway_refund_id})` : ''}
                    </span>

                    <div className="flex items-center gap-2">
                      {/* Phase 5 API 42: Raise Dispute Button */}
                      {ref.dispute_status === 'UNDER_REVIEW' ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1">
                          <i className="fa-solid fa-triangle-exclamation text-amber-600"></i>
                          <span>Dispute Under Review</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenDisputeModal(ref)}
                          className="text-[11px] font-bold text-gray-700 hover:text-amber-800 bg-gray-50 hover:bg-amber-50 border border-gray-200 hover:border-amber-200 px-2 py-1 rounded-lg transition cursor-pointer flex items-center gap-1"
                        >
                          <i className="fa-regular fa-flag text-gray-500"></i>
                          <span>Need Help / Dispute</span>
                        </button>
                      )}

                      <span className="text-[11px] font-mono text-gray-400">
                        {new Date(ref.created_at || 0).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short'
                        })}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. NEW RETURN FLOW MODAL (ITEM SELECTION & REASON & SLOTS)     */}
      {/* ============================================================== */}
      {isNewReturnModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4 animate-scaleIn">
            <div className="flex items-center justify-between border-b pb-3 border-gray-100">
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-rotate-left text-brand-green text-lg"></i>
                <h3 className="font-extrabold text-base text-gray-900">Request Return / Replacement</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsNewReturnModalOpen(false)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:text-gray-800 flex items-center justify-center cursor-pointer"
              >
                <i className="fa-solid fa-xmark text-sm"></i>
              </button>
            </div>

            <form onSubmit={handleSubmitReturn} className="space-y-4">
              {/* Step 1: Select Delivered Order */}
              {deliveredOrders.length > 0 && !preselectedOrder && (
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-gray-700">1. Select Delivered Order</label>
                  <select
                    value={selectedOrder?.id || ''}
                    onChange={(e) => handleSelectOrderChange(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800 font-semibold focus:border-brand-green outline-none"
                  >
                    {deliveredOrders.map((ord) => (
                      <option key={ord.id} value={ord.id}>
                        {`#${ord.order_number || ord.id.slice(0, 8)} · ₹${parseFloat(ord.grand_total || 0).toFixed(2)} (${ord.order_status})`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Phase 5 API 36: Live Return Policy & Window Eligibility Banner */}
              {isLoadingEligibility ? (
                <div className="p-3 bg-gray-50 border border-gray-200 rounded-2xl flex items-center gap-2 text-xs text-gray-500 animate-pulse">
                  <i className="fa-solid fa-spinner fa-spin text-emerald-600"></i>
                  <span>Evaluating 7-day category return policy & hygiene guidelines...</span>
                </div>
              ) : eligibilityData ? (
                <div
                  className={`p-3 rounded-2xl border text-xs space-y-1 ${
                    eligibilityData.is_order_eligible
                      ? 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
                      : 'bg-rose-50/90 border-rose-200 text-rose-950'
                  }`}
                >
                  <div className="flex items-center justify-between font-extrabold">
                    <span className="flex items-center gap-1.5">
                      <i
                        className={`fa-solid ${
                          eligibilityData.is_order_eligible
                            ? 'fa-shield-halved text-emerald-600'
                            : 'fa-triangle-exclamation text-rose-600'
                        }`}
                      ></i>
                      <span>
                        {eligibilityData.is_order_eligible
                          ? `Eligible for Return (${eligibilityData.days_remaining} days remaining)`
                          : 'Order Ineligible for Return'}
                      </span>
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/80 border border-emerald-300">
                      Policy: {eligibilityData.return_window_days}-Day Window
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-600">
                    {eligibilityData.is_order_eligible
                      ? `Return window active until ${new Date(
                          eligibilityData.return_window_expiry
                        ).toLocaleDateString('en-IN')}. Eligible items qualify for free doorstep courier pickup.`
                      : 'This order has either passed the 7-day return period or contains non-returnable hygiene items.'}
                  </p>
                </div>
              ) : null}

              {/* Step 2: Item Selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-gray-700">
                  {`Select Items to Return from Order #${selectedOrder?.order_number || selectedOrder?.id?.slice(0, 8) || ''}`}
                </label>

                {loadingOrders ? (
                  <div className="p-4 text-center text-xs text-gray-500">Loading order items...</div>
                ) : !selectedOrder?.items || selectedOrder.items.length === 0 ? (
                  <div className="p-3 bg-gray-50 rounded-xl text-xs text-gray-500 text-center">
                    No itemized products found for this order.
                  </div>
                ) : (
                  <div className="space-y-2 border border-gray-100 rounded-xl p-3 bg-gray-50/50 max-h-48 overflow-y-auto">
                    {selectedOrder.items.map((item) => {
                      const isChecked = Boolean(selectedItems[item.id]);
                      const maxQty = item.quantity || 1;
                      const selectedQty = selectedItems[item.id] || 1;

                      // Check item eligibility from Phase 5 API 36 evaluation
                      const itemEval = eligibilityData?.items?.find(
                        (e) => e.order_item_id === item.id || e.listing_id === item.listing_id
                      );
                      const isItemDisabled = itemEval && itemEval.is_eligible === false;

                      return (
                        <div
                          key={item.id}
                          className={`flex items-center justify-between p-2 rounded-lg border transition ${
                            isItemDisabled
                              ? 'bg-gray-100 border-gray-200 opacity-60'
                              : isChecked
                              ? 'bg-white border-brand-green/40 shadow-xs'
                              : 'border-gray-200 bg-white'
                          }`}
                        >
                          <label className="flex items-center gap-2.5 cursor-pointer flex-1 mr-2">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              disabled={isItemDisabled}
                              onChange={() => handleToggleItem(item.id)}
                              className="accent-brand-green rounded cursor-pointer"
                            />
                            <div>
                              <div className="text-xs font-bold text-gray-900 leading-tight flex items-center gap-1.5">
                                <span>{item.product_name || 'Item'}</span>
                                {isItemDisabled ? (
                                  <span className="text-[9px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                                    Non-returnable per policy
                                  </span>
                                ) : (
                                  <span className="text-[9px] font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                    7-Day Return
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-gray-500">
                                ₹{parseFloat(item.price_at_order || item.unit_price || 0).toFixed(2)} each (Qty ordered: {maxQty})
                              </div>
                            </div>
                          </label>

                          {isChecked && maxQty > 1 && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[10px] text-gray-500 font-bold">Qty:</span>
                              <input
                                type="number"
                                min="1"
                                max={maxQty}
                                value={selectedQty}
                                onChange={(e) => handleItemQtyChange(item.id, e.target.value, maxQty)}
                                className="w-12 border border-gray-300 rounded p-1 text-center text-xs font-bold"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Step 3: Return Reason */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-gray-700">Reason for Return</label>
                <select
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  required
                  className="w-full border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800 font-semibold focus:border-brand-green outline-none"
                >
                  <option value="">-- Choose reason --</option>
                  <option value="Wrong size or product received">Wrong size or product received</option>
                  <option value="Defective / Broken / Damaged item">Defective / Broken / Damaged item</option>
                  <option value="Quality not as expected">Quality not as expected</option>
                  <option value="Expired or close to expiry date">Expired or close to expiry date</option>
                  <option value="Item not matching pictures or description">Item not matching pictures or description</option>
                  <option value="Other / Changed mind">Other / Changed mind</option>
                </select>
              </div>

              {/* Step 4: Item Condition & Refund Preference */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-gray-700">Item Condition</label>
                  <select
                    value={itemCondition}
                    onChange={(e) => setItemCondition(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl p-2 text-xs text-gray-800 font-semibold focus:border-brand-green outline-none"
                  >
                    <option value="UNOPENED">Unopened (Original Box)</option>
                    <option value="OPENED_UNUSED">Opened (Unused)</option>
                    <option value="DAMAGED">Damaged / Defective</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-gray-700">Refund Preference</label>
                  <select
                    value={refundMode}
                    onChange={(e) => setRefundMode(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl p-2 text-xs text-gray-800 font-semibold focus:border-brand-green outline-none"
                  >
                    <option value="UPI">UPI (Fastest · 2-4 hrs)</option>
                    <option value="WALLET">ADAB Wallet (Instant)</option>
                    <option value="CARD">Original Payment Card</option>
                  </select>
                </div>
              </div>

              {/* Pickup Slot Selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-gray-700">Pickup Time Slot</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    'Tomorrow 9 AM – 1 PM',
                    'Tomorrow 2 PM – 6 PM',
                    'Day After 10 AM – 2 PM'
                  ].map((slot) => (
                    <button
                      type="button"
                      key={slot}
                      onClick={() => setPickupSlot(slot)}
                      className={`p-2 rounded-xl text-[11px] font-bold border transition text-center cursor-pointer ${
                        pickupSlot === slot
                          ? 'border-brand-green bg-green-50 text-brand-green'
                          : 'border-gray-200 text-gray-600 hover:border-gray-300'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 5: Photo Evidence with Live Thumbnail Preview */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-gray-700 flex justify-between items-center">
                  <span>Photo Evidence (Optional)</span>
                  <span className="text-[10px] text-gray-400 font-normal">Helps instant approval</span>
                </label>

                {/* Hidden native file input for return evidence */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                  id="return-photo-file-input"
                />

                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center justify-center gap-2 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-[#18753C] border border-emerald-300 rounded-xl text-xs font-bold transition cursor-pointer shrink-0 shadow-xs"
                    title="Upload photo from device / camera"
                  >
                    <i className="fa-solid fa-camera text-xs"></i>
                    <span>Upload Photo</span>
                  </button>

                  <div className="flex-1 flex gap-2">
                    <input
                      type="url"
                      placeholder="https://example.com/photos/item_damage.jpg"
                      value={evidenceUrl}
                      onChange={(e) => setEvidenceUrl(e.target.value)}
                      className="flex-1 border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800 focus:border-brand-green outline-none"
                    />
                    {evidenceUrl && (
                      <button
                        type="button"
                        onClick={() => setEvidenceUrl('')}
                        className="px-2.5 py-1 text-xs text-gray-400 hover:text-red-500 cursor-pointer"
                        title="Clear photo"
                      >
                        <i className="fa-solid fa-xmark"></i>
                      </button>
                    )}
                  </div>
                </div>

                {/* Evidence Photo Preview */}
                {evidenceUrl && (
                  <div className="flex items-center gap-3 p-2 bg-gray-50 border border-gray-200 rounded-xl mt-1">
                    <img
                      src={evidenceUrl}
                      alt="Evidence preview"
                      className="w-12 h-12 object-cover rounded-lg border border-gray-200 shrink-0"
                      onError={(e) => {
                        e.target.src = 'https://placehold.co/100x100?text=Invalid+Image';
                      }}
                    />
                    <div className="text-xs text-gray-600">
                      <div className="font-bold">Photo preview verified</div>
                      <div className="text-[10px] text-gray-400">Attached to return inspection metadata</div>
                    </div>
                  </div>
                )}
              </div>

              {/* Submit CTA */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submittingReturn}
                  className="green-btn !py-3.5 !text-sm font-extrabold w-full flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {submittingReturn ? (
                    <>
                      <i className="fa-solid fa-spinner fa-spin text-sm"></i>
                      <span>Submitting Return Request...</span>
                    </>
                  ) : (
                    <span>Submit Return Request</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 4. PHOTO PREVIEW MODAL                                         */}
      {/* ============================================================== */}
      {previewPhotoUrl && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl space-y-3 p-4">
            <div className="flex justify-between items-center">
              <span className="font-bold text-xs text-gray-800">Return Photo Evidence</span>
              <button
                type="button"
                onClick={() => setPreviewPhotoUrl(null)}
                className="text-gray-500 hover:text-black cursor-pointer"
              >
                <i className="fa-solid fa-xmark text-sm"></i>
              </button>
            </div>
            <img
              src={previewPhotoUrl}
              alt="Evidence photo"
              className="w-full max-h-80 object-contain rounded-lg border border-gray-200"
            />
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 5. RETURN DETAIL TIMELINE MODAL                                */}
      {/* ============================================================== */}
      {selectedReturnDetail && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex justify-between items-center border-b pb-3 border-gray-100">
              <div>
                <h3 className="font-extrabold text-sm text-gray-900">
                  Return #{selectedReturnDetail.id.slice(0, 8).toUpperCase()}
                </h3>
                <span className="text-[10px] text-gray-500">Cross-Portal Return Audit &amp; Status</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReturnDetail(null)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:text-gray-800 flex items-center justify-center cursor-pointer"
              >
                <i className="fa-solid fa-xmark text-sm"></i>
              </button>
            </div>

            {/* Status Pill & 4-Stage Stepper */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-700">Current Status:</span>
                {renderStatusPill(selectedReturnDetail.status)}
              </div>
              {render4StageStepper(selectedReturnDetail.status, true)}
            </div>

            {/* Linked Refund Box in Detail Modal */}
            {selectedReturnDetail.refund && (
              <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-2xl space-y-1.5">
                <div className="text-xs font-bold text-emerald-900 flex items-center justify-between">
                  <span>Linked Refund Details</span>
                  {renderRefundStatusPill(selectedReturnDetail.refund.refund_status, selectedReturnDetail.refund.amount)}
                </div>
                <div className="text-[11px] text-gray-600 flex justify-between">
                  <span>Refund ID: #{selectedReturnDetail.refund.id.slice(0, 8).toUpperCase()}</span>
                  <span>Amount: ₹{parseFloat(selectedReturnDetail.refund.amount || 0).toFixed(2)}</span>
                </div>
                <div className="text-[11px] text-gray-500 flex justify-between">
                  <span>Mode: {selectedReturnDetail.refund.refund_mode}</span>
                  {selectedReturnDetail.refund.gateway_refund_id && (
                    <span>Gateway Ref: {selectedReturnDetail.refund.gateway_refund_id}</span>
                  )}
                </div>
              </div>
            )}

            {/* Status History Timeline */}
            <div className="space-y-3 border-t border-gray-100 pt-3">
              <div className="text-xs font-bold text-gray-700">Timeline Milestones</div>
              <div className="space-y-2 border-l-2 border-brand-green/30 pl-3 ml-2">
                {selectedReturnDetail.status_history && selectedReturnDetail.status_history.length > 0 ? (
                  selectedReturnDetail.status_history.map((h, i) => (
                    <div key={h.id || i} className="text-xs space-y-0.5 relative">
                      <div className="w-2 h-2 rounded-full bg-brand-green absolute -left-[17px] top-1"></div>
                      <div className="font-bold text-gray-800 uppercase text-[11px]">
                        {h.new_status || h.status}
                      </div>
                      {h.notes && <div className="text-gray-500 text-[10px]">{h.notes}</div>}
                      <div className="text-[10px] text-gray-400">
                        {new Date(h.changed_at || h.created_at).toLocaleString('en-IN')}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-gray-500">Initial request recorded.</div>
                )}
              </div>
            </div>

            {/* Return Items Breakdown */}
            <div className="border-t border-gray-100 pt-3 space-y-1.5">
              <div className="text-xs font-bold text-gray-700">Items in Return</div>
              {selectedReturnDetail.items?.map((it) => (
                <div key={it.id} className="text-xs flex justify-between text-gray-600 bg-gray-50 p-2.5 rounded-xl">
                  <span>{it.product_name} (×{it.quantity})</span>
                  <span className="font-bold text-gray-900">₹{parseFloat(it.refund_amount || 0).toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 6. PHASE 5 API 37: PRINTABLE RETURN SHIPPING LABEL MODAL      */}
      {/* ============================================================== */}
      {labelModalData && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4 animate-scaleIn">
            <div className="flex justify-between items-center border-b pb-3 border-gray-100">
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-barcode text-brand-green text-xl"></i>
                <div>
                  <h3 className="font-extrabold text-sm text-gray-900">Return Shipping Label</h3>
                  <span className="text-[10px] text-gray-400 font-mono">AWB: {labelModalData.tracking_number}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLabelModalData(null)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:text-gray-800 flex items-center justify-center cursor-pointer"
              >
                <i className="fa-solid fa-xmark text-sm"></i>
              </button>
            </div>

            {/* Printable Courier Slip Container */}
            <div className="border-2 border-dashed border-gray-300 rounded-2xl p-4 bg-gray-50/50 space-y-3.5 text-xs text-gray-800">
              <div className="flex justify-between items-center border-b border-gray-200 pb-2">
                <div>
                  <div className="font-black text-sm text-emerald-900">ADAB REVERSE LOGISTICS</div>
                  <div className="text-[10px] text-gray-500">Service: {labelModalData.service_type || 'Doorstep Pickup'}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-xs">{labelModalData.courier_partner}</div>
                  <div className="text-[10px] font-mono text-gray-500">{new Date(labelModalData.generated_at).toLocaleDateString('en-IN')}</div>
                </div>
              </div>

              {/* Barcode Mock Rendering */}
              <div className="bg-white border border-gray-300 rounded-xl p-3 text-center space-y-1 shadow-2xs">
                <div className="font-mono text-2xl tracking-[0.25em] font-black text-gray-900 select-all py-1">
                  ||| | |||| | ||| || ||||
                </div>
                <div className="text-[11px] font-mono font-bold text-gray-700 tracking-wider">
                  {labelModalData.label_barcode}
                </div>
              </div>

              {/* Addresses Grid */}
              <div className="grid grid-cols-2 gap-3 pt-1 text-[11px]">
                <div className="bg-white p-2.5 rounded-xl border border-gray-200 space-y-0.5">
                  <div className="font-bold text-gray-900 uppercase text-[10px]">Pickup From:</div>
                  <div className="font-semibold text-gray-800">
                    {labelModalData.customer_pickup_address?.address_line || 'Customer Residence'}
                  </div>
                  <div className="text-gray-500">
                    {labelModalData.customer_pickup_address?.city || 'Ahmedabad'}, PIN {labelModalData.customer_pickup_address?.pin || labelModalData.customer_pickup_address?.pincode || '380051'}
                  </div>
                </div>

                <div className="bg-white p-2.5 rounded-xl border border-gray-200 space-y-0.5">
                  <div className="font-bold text-gray-900 uppercase text-[10px]">Return Facility:</div>
                  <div className="font-semibold text-emerald-900">
                    {labelModalData.return_warehouse?.hub_name}
                  </div>
                  <div className="text-gray-500">
                    {labelModalData.return_warehouse?.address_line}, {labelModalData.return_warehouse?.city} - {labelModalData.return_warehouse?.pincode}
                  </div>
                </div>
              </div>

              {/* Manifest Items */}
              <div className="space-y-1 pt-1 border-t border-gray-200">
                <div className="font-bold text-[10px] uppercase text-gray-600">Enclosed Manifest:</div>
                {(labelModalData.items_manifest || []).map((it, i) => (
                  <div key={i} className="flex justify-between text-[11px] bg-white p-1.5 rounded-lg border border-gray-100">
                    <span>{it.item_name} (×{it.quantity})</span>
                    <span className="font-bold text-gray-900">₹{it.refund_amount.toFixed(2)}</span>
                  </div>
                ))}
              </div>

              {/* Instructions */}
              <div className="space-y-0.5 text-[10px] text-gray-500 border-t border-gray-200 pt-2">
                <div className="font-bold text-gray-700">Instructions:</div>
                {(labelModalData.instructions || []).map((ins, i) => (
                  <div key={i}>• {ins}</div>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-3 bg-[#18753C] hover:bg-[#156030] text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                <i className="fa-solid fa-print"></i>
                <span>Print Shipping Label</span>
              </button>
              <button
                type="button"
                onClick={() => setLabelModalData(null)}
                className="px-4 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 7. PHASE 5 API 38: SCHEDULE DOORSTEP PICKUP MODAL              */}
      {/* ============================================================== */}
      {pickupModalReturn && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-scaleIn">
            <div className="flex justify-between items-center border-b pb-3 border-gray-100">
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-calendar-check text-brand-green text-lg"></i>
                <div>
                  <h3 className="font-extrabold text-sm text-gray-900">Schedule Doorstep Pickup</h3>
                  <span className="text-[10px] text-gray-500">Free pickup by reverse logistics courier agent</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPickupModalReturn(null)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:text-gray-800 flex items-center justify-center cursor-pointer"
              >
                <i className="fa-solid fa-xmark text-sm"></i>
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              {/* Pickup Date Picker */}
              <div className="space-y-1">
                <label className="font-bold text-gray-700">Select Pickup Date</label>
                <input
                  type="date"
                  value={pickupDateChoice}
                  min={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setPickupDateChoice(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800 font-semibold focus:border-brand-green outline-none"
                />
              </div>

              {/* Time Slot Picker */}
              <div className="space-y-1">
                <label className="font-bold text-gray-700">Choose Convenient Time Slot</label>
                <select
                  value={pickupSlotChoice}
                  onChange={(e) => setPickupSlotChoice(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800 font-semibold focus:border-brand-green outline-none"
                >
                  <option value="09:00 AM - 12:00 PM">Morning (09:00 AM - 12:00 PM)</option>
                  <option value="10:00 AM - 01:00 PM">Mid-day (10:00 AM - 01:00 PM)</option>
                  <option value="02:00 PM - 05:00 PM">Afternoon (02:00 PM - 05:00 PM)</option>
                  <option value="05:00 PM - 08:00 PM">Evening (05:00 PM - 08:00 PM)</option>
                </select>
              </div>

              {/* Assigned Agent Guarantee Notice */}
              <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200/80 space-y-1 text-[11px] text-emerald-950">
                <div className="font-bold flex items-center gap-1.5">
                  <i className="fa-solid fa-circle-check text-emerald-600"></i>
                  <span>Doorstep Inspection & Handover</span>
                </div>
                <p className="text-gray-600">
                  Our verified partner <strong>Shadowfax Logistics</strong> will dispatch a dedicated rider to your doorstep. Keep items packed in original box.
                </p>
              </div>
            </div>

            {/* Confirm CTA */}
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                disabled={isSchedulingPickup}
                onClick={handleConfirmPickup}
                className="flex-1 py-3 bg-[#18753C] hover:bg-[#156030] text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isSchedulingPickup ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin"></i>
                    <span>Booking Courier Agent...</span>
                  </>
                ) : (
                  <span>Confirm Pickup Appointment</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setPickupModalReturn(null)}
                className="px-4 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 8. PHASE 5 API 39: CANCEL RETURN REQUEST MODAL                 */}
      {/* ============================================================== */}
      {cancelModalReturn && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-scaleIn">
            <div className="flex justify-between items-center border-b pb-3 border-gray-100">
              <div className="flex items-center gap-2 text-rose-600">
                <i className="fa-solid fa-triangle-exclamation text-xl"></i>
                <h3 className="font-extrabold text-sm text-gray-900">Cancel Return Request?</h3>
              </div>
              <button
                type="button"
                onClick={() => setCancelModalReturn(null)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:text-gray-800 flex items-center justify-center cursor-pointer"
              >
                <i className="fa-solid fa-xmark text-sm"></i>
              </button>
            </div>

            <div className="space-y-3 text-xs text-gray-600">
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-[11px] text-rose-900 space-y-1">
                <div className="font-bold">Decided to keep your items?</div>
                <p>
                  Cancelling this return will immediately release your courier pickup appointment and void any pending refund requests. You can continue enjoying your purchase!
                </p>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700">Reason for Keeping (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Item fixed / Decided to gift to family"
                  value={cancelReasonInput}
                  onChange={(e) => setCancelReasonInput(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800 focus:border-rose-500 outline-none"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                disabled={isCancellingReturn}
                onClick={handleConfirmCancelReturn}
                className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isCancellingReturn ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin"></i>
                    <span>Cancelling Return...</span>
                  </>
                ) : (
                  <span>Yes, Cancel Return & Keep Items</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setCancelModalReturn(null)}
                className="px-4 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Go Back
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 9. PHASE 5 API 40: RETURN STATUS HISTORY TIMELINE MODAL        */}
      {/* ============================================================== */}
      {timelineModalData && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl max-h-[85vh] overflow-y-auto space-y-4 animate-scaleIn">
            <div className="flex justify-between items-center border-b pb-3 border-gray-100">
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-timeline text-brand-green text-lg"></i>
                <div>
                  <h3 className="font-extrabold text-sm text-gray-900">
                    Return Journey · Order #{timelineModalData.order_number || 'N/A'}
                  </h3>
                  <span className="text-[10px] text-gray-400 font-mono">
                    ID: #{timelineModalData.return_id.slice(0, 8).toUpperCase()}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTimelineModalData(null)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:text-gray-800 flex items-center justify-center cursor-pointer"
              >
                <i className="fa-solid fa-xmark text-sm"></i>
              </button>
            </div>

            {/* Milestone Matrix */}
            <div className="space-y-3 pt-1">
              <div className="text-xs font-extrabold text-gray-700 uppercase tracking-wider">
                Full Reverse Logistics Lifecycle
              </div>
              <div className="relative border-l-2 border-emerald-500/30 pl-5 ml-3 space-y-4">
                {(timelineModalData.milestones || []).map((m) => (
                  <div key={m.key} className="relative text-xs">
                    <div
                      className={`w-3.5 h-3.5 rounded-full absolute -left-[27px] top-0.5 flex items-center justify-center ${
                        m.is_completed
                          ? 'bg-emerald-600 text-white ring-4 ring-emerald-100'
                          : 'bg-gray-200 text-gray-400'
                      }`}
                    >
                      {m.is_completed && <i className="fa-solid fa-check text-[8px]"></i>}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className={`font-bold ${m.is_completed ? 'text-gray-900' : 'text-gray-400'}`}>
                        {m.label}
                      </span>
                      {m.timestamp && (
                        <span className="text-[10px] text-gray-400 font-mono">
                          {new Date(m.timestamp).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-500 mt-0.5">{m.description}</p>
                    {m.notes && (
                      <div className="text-[10px] text-emerald-800 bg-emerald-50/80 p-1.5 rounded-lg border border-emerald-200/60 mt-1">
                        Note: {m.notes}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setTimelineModalData(null)}
              className="w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition cursor-pointer"
            >
              Close Timeline
            </button>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 10. PHASE 5 API 42: RAISE REFUND DISPUTE MODAL                 */}
      {/* ============================================================== */}
      {disputeModalRefund && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-scaleIn">
            <div className="flex justify-between items-center border-b pb-3 border-gray-100">
              <div className="flex items-center gap-2 text-amber-600">
                <i className="fa-solid fa-flag text-lg"></i>
                <div>
                  <h3 className="font-extrabold text-sm text-gray-900">Raise Refund Dispute</h3>
                  <span className="text-[10px] text-gray-500">
                    Escalate to priority marketplace grievance desk
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDisputeModalRefund(null)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:text-gray-800 flex items-center justify-center cursor-pointer"
              >
                <i className="fa-solid fa-xmark text-sm"></i>
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 text-[11px] text-amber-950 space-y-0.5">
                <div className="font-bold">Refund Under Inquiry: ₹{parseFloat(disputeModalRefund.amount || 0).toFixed(2)}</div>
                <p className="text-gray-600">
                  Refund ID: #{disputeModalRefund.id.slice(0, 8).toUpperCase()} · Order #{disputeModalRefund.order_number || 'N/A'}
                </p>
              </div>

              {/* Dispute Reason */}
              <div className="space-y-1">
                <label className="font-bold text-gray-700">Reason for Dispute</label>
                <select
                  value={disputeReasonChoice}
                  onChange={(e) => setDisputeReasonChoice(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800 font-semibold focus:border-brand-green outline-none"
                >
                  <option value="REFUND_DELAYED">Refund delayed past 7 business days</option>
                  <option value="AMOUNT_MISMATCH">Refund amount mismatch or incorrect deductions</option>
                  <option value="RETURN_REJECTED_UNFAIRLY">Return rejected unfairly by warehouse / seller</option>
                  <option value="BANK_NOT_CREDITED">Bank statement confirms credit not received</option>
                  <option value="OTHER_DISPUTE">Other payment or reversal grievance</option>
                </select>
              </div>

              {/* Dispute Notes */}
              <div className="space-y-1">
                <label className="font-bold text-gray-700">Detailed Explanation</label>
                <textarea
                  rows={3}
                  value={disputeNotes}
                  onChange={(e) => setDisputeNotes(e.target.value)}
                  placeholder="Provide any transaction references, bank remarks, or pickup details to expedite resolution..."
                  className="w-full border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800 focus:border-brand-green outline-none resize-none"
                />
              </div>

              {/* Priority SLA badge */}
              <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-200/80 text-[11px] text-emerald-950 flex items-center gap-2">
                <i className="fa-solid fa-shield-check text-emerald-600"></i>
                <span><strong>24-Hour Resolution SLA:</strong> A dedicated senior supervisor will review and respond within 24 hours.</span>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                disabled={isSubmittingDispute}
                onClick={handleConfirmDispute}
                className="flex-1 py-3 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-sm"
              >
                {isSubmittingDispute ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin"></i>
                    <span>Submitting Priority Ticket...</span>
                  </>
                ) : (
                  <span>Submit Dispute Ticket</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setDisputeModalRefund(null)}
                className="px-4 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

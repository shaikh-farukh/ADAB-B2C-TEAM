import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  CreditCard,
  Landmark,
  MapPin,
  ShieldCheck,
  Smartphone,
  Store,
  Truck,
  Wallet,
  Zap,
} from 'lucide-react-native';
import GuestAuthGate from '../components/GuestAuthGate';
import RazorpayCheckoutModal from '../components/RazorpayCheckoutModal';
import { DELIVERY_ETA, formatPrice, formatStoreName } from '../constants/branding';
import { useApp } from '../context/AppContext';
import {
  CheckoutAPI,
  CustomerAPI,
  PaymentAPI,
  RewardAPI,
  generateIdempotencyKey,
} from '../services/api';
import { COLORS, FONTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';
import { openRazorpayWebCheckout } from '../utils/razorpay';
import { toRazorpayMethod } from '../utils/razorpayConfig';

const SPEED_OPTIONS = [
  {
    key: 'EXPRESS_30M',
    title: 'Express Delivery',
    eta: '14–30 mins',
    subtitle: 'Priority dispatch from neighbourhood store',
    Icon: Zap,
  },
  {
    key: 'SAME_DAY',
    title: 'Same Day Slot',
    eta: 'Scheduled',
    subtitle: 'Choose a convenient delivery window today',
    Icon: Clock,
  },
  {
    key: 'STORE_PICKUP',
    title: 'Store Pickup',
    eta: 'Ready in 15m',
    subtitle: 'Collect directly • Zero delivery fee',
    Icon: Store,
  },
];

const DEFAULT_SLOTS = [
  { id: 'slot_today_2_5', label: 'Today, 2:00 PM – 5:00 PM' },
  { id: 'slot_today_5_8', label: 'Today, 5:00 PM – 8:00 PM' },
  { id: 'slot_tomorrow_9_12', label: 'Tomorrow, 9:00 AM – 12:00 PM' },
];

const PAYMENT_OPTIONS = [
  {
    key: 'CASH_ON_DELIVERY',
    title: 'Cash / UPI on Delivery',
    subtitle: 'Pay via cash or scan QR when rider arrives',
    Icon: Truck,
  },
  {
    key: 'UPI',
    title: 'Instant UPI',
    subtitle: 'GPay, PhonePe, Paytm, BHIM',
    Icon: Smartphone,
  },
  {
    key: 'CARD',
    title: 'Credit / Debit Card',
    subtitle: 'Visa, Mastercard, RuPay',
    Icon: CreditCard,
  },
  {
    key: 'WALLET',
    title: 'Digital Wallets',
    subtitle: 'PhonePe, Paytm, Amazon Pay & Wallets',
    Icon: Wallet,
  },
  {
    key: 'NET_BANKING',
    title: 'Net Banking',
    subtitle: 'All major Indian banks',
    Icon: Landmark,
  },
];

function normalizeSpeedKey(raw) {
  if (raw === 'STORE_PICKUP' || raw === 'pickup') return 'STORE_PICKUP';
  if (raw === 'SAME_DAY' || raw === 'STANDARD' || raw === 'same_day') return 'SAME_DAY';
  return 'EXPRESS_30M';
}

/**
 * Step 15: Checkout Screen (Web CheckoutView.jsx + Stitch parity)
 * - Address selection ({ returnTo: 'Checkout' }) + live serviceability check
 * - Delivery speed & slot selector + CheckoutAPI.preview live bill calculation
 * - Reward points toggle (1 pt = ₹1, max 50% of payable)
 * - Payment method selector + idempotent placeOrder + online PaymentAPI confirm/retry modal
 */
export default function CheckoutScreen({ navigation }) {
  const {
    currentUser,
    selectedAddress,
    cartData,
    totalItemCount,
    selectedDeliverySpeed,
    setSelectedDeliverySpeed,
    points,
    setPoints,
    walletBalance,
    handleOrderCompleted,
    showToast,
  } = useApp();

  const [paymentMethod, setPaymentMethod] = useState('CASH_ON_DELIVERY');
  const [selectedSlot, setSelectedSlot] = useState(DEFAULT_SLOTS[0].id);
  const [deliverySlots, setDeliverySlots] = useState(DEFAULT_SLOTS);
  const [usePoints, setUsePoints] = useState(false);

  const [serviceability, setServiceability] = useState({
    checking: false,
    is_serviceable: true,
    message: '',
  });
  const [previewPricing, setPreviewPricing] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [liveWallet, setLiveWallet] = useState(Number(walletBalance || 0));

  const [placingOrder, setPlacingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef(generateIdempotencyKey('ord'));

  const [paymentModal, setPaymentModal] = useState({
    visible: false,
    orderData: null,
    processing: false,
    statusText: '',
    error: '',
  });
  const [rzpWebViewSession, setRzpWebViewSession] = useState(null);

  const activeSpeed = normalizeSpeedKey(selectedDeliverySpeed);
  const items = cartData.items || [];
  const summary = cartData.summary || {};
  const appliedCoupon =
    summary.coupon_code || cartData.cart?.coupon_code || null;

  useEffect(() => {
    idempotencyKeyRef.current = generateIdempotencyKey('ord');
  }, [
    selectedAddress?.id,
    activeSpeed,
    paymentMethod,
    usePoints,
    appliedCoupon,
    items.length,
  ]);

  // Sync rewards & wallet balance on mount
  useEffect(() => {
    if (!currentUser?.id) return;
    let active = true;
    (async () => {
      try {
        const [rewRes, walRes] = await Promise.all([
          RewardAPI.getRewardsSummary().catch(() => null),
          CustomerAPI.getWallet().catch(() => null),
        ]);
        if (!active) return;
        const pts =
          rewRes?.data?.points_balance ??
          rewRes?.data?.points ??
          rewRes?.points;
        if (typeof pts === 'number') setPoints(pts);

        const wBal =
          walRes?.data?.balance ?? walRes?.data?.wallet_balance ?? walletBalance;
        if (wBal !== undefined && wBal !== null) {
          setLiveWallet(Number(wBal) || 0);
        }
      } catch {
        // Ignore silent fetch errors
      }
    })();
    return () => {
      active = false;
    };
  }, [currentUser?.id, setPoints, walletBalance]);

  const addressPincode = selectedAddress?.pincode || selectedAddress?.zip || '';
  const addressStreet =
    selectedAddress?.address_line ||
    selectedAddress?.address ||
    [
      selectedAddress?.house_number,
      selectedAddress?.building_name,
      selectedAddress?.area_name,
    ]
      .filter(Boolean)
      .join(', ');

  useEffect(() => {
    if (!currentUser?.id || !addressPincode) {
      setServiceability({ checking: false, is_serviceable: true, message: '' });
      return;
    }
    let active = true;
    (async () => {
      setServiceability((prev) => ({ ...prev, checking: true }));
      try {
        const [svcRes, slotsRes] = await Promise.all([
          CheckoutAPI.checkServiceability({
            pincode: String(addressPincode),
            address_line: addressStreet || '',
          }).catch(() => null),
          CheckoutAPI.getDeliverySlots({
            pincode: String(addressPincode),
          }).catch(() => null),
        ]);
        if (!active) return;

        if (svcRes?.status === 'success' && svcRes?.data) {
          const isOk =
            svcRes.data.is_serviceable !== undefined
              ? Boolean(svcRes.data.is_serviceable)
              : true;
          setServiceability({
            checking: false,
            is_serviceable: isOk,
            message: svcRes.data.message || '',
          });
        } else {
          setServiceability({ checking: false, is_serviceable: true, message: '' });
        }

        const slotRows = Array.isArray(slotsRes?.data)
          ? slotsRes.data
          : Array.isArray(slotsRes?.data?.slots)
          ? slotsRes.data.slots
          : null;
        if (slotRows && slotRows.length > 0) {
          const normalized = slotRows.map((s, idx) => ({
            id: String(s.id || s.slot_id || `slot_${idx}`),
            label: s.label || s.window || s.time_range || 'Scheduled Slot',
          }));
          setDeliverySlots(normalized);
          setSelectedSlot(normalized[0].id);
        }
      } catch {
        if (active) {
          setServiceability({ checking: false, is_serviceable: true, message: '' });
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [currentUser?.id, selectedAddress?.id, addressPincode, addressStreet]);

  const fetchPreview = useCallback(async () => {
    if (!currentUser?.id || items.length === 0) return;
    setLoadingPreview(true);
    try {
      const res = await CheckoutAPI.preview(activeSpeed, appliedCoupon);
      if (res?.status === 'success' && res?.data?.pricing) {
        setPreviewPricing(res.data.pricing);
      } else if (res?.data && typeof res.data.grand_total === 'number') {
        setPreviewPricing(res.data);
      }
    } catch {
      // Fallback to cart summary
    } finally {
      setLoadingPreview(false);
    }
  }, [currentUser?.id, items.length, activeSpeed, appliedCoupon]);

  useEffect(() => {
    fetchPreview();
  }, [fetchPreview]);

  const subtotal = Number(previewPricing?.subtotal ?? summary.subtotal ?? 0);
  const deliveryFee =
    activeSpeed === 'STORE_PICKUP'
      ? 0
      : Number(previewPricing?.delivery_fee ?? summary.delivery_fee ?? 29);
  const couponDiscount = Number(
    previewPricing?.discount ?? summary.discount ?? 0
  );
  const rawTotal = Math.max(0, subtotal + deliveryFee - couponDiscount);

  const availablePoints = Math.max(0, Math.floor(Number(points || 0)));
  const maxRedeemable = Math.min(availablePoints, Math.floor(rawTotal * 0.5));
  const pointsRedeemed = usePoints ? maxRedeemable : 0;
  const pointsDiscount = pointsRedeemed;
  const finalTotal = Math.max(0, rawTotal - pointsDiscount);
  const totalSavings = couponDiscount + pointsDiscount;

  const walletInsufficient = false;

  const activeSlotLabel = useMemo(() => {
    const found = deliverySlots.find((s) => s.id === selectedSlot);
    return found ? found.label : DEFAULT_SLOTS[0].label;
  }, [deliverySlots, selectedSlot]);

  if (!currentUser?.id) {
    return (
      <GuestAuthGate
        title="Sign in to checkout"
        subtitle="Sign in to choose a delivery address, redeem Reward Points, and place your neighbourhood order."
        features={[
          'Select Home, Work, or neighbourhood addresses',
          'Earn and redeem Reward Points (1 pt = ₹1)',
          'Track live kitchen/kirana dispatch updates',
        ]}
        onLogin={() =>
          navigation.navigate('Login', {
            mode: 'login',
            redirectTo: 'Checkout',
          })
        }
        onSignUp={() =>
          navigation.navigate('Login', {
            mode: 'register',
            redirectTo: 'Checkout',
          })
        }
        onContinueBrowsing={() => navigation.navigate('Home')}
      />
    );
  }

  if (items.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <View style={styles.emptyIcon}>
          <Store size={30} color={COLORS.brand[700]} strokeWidth={1.8} />
        </View>
        <Text style={styles.emptyTitle}>Nothing to check out</Text>
        <Text style={styles.emptySub}>
          Add fresh neighbourhood essentials to your cart first.
        </Text>
        <Pressable
          style={styles.emptyBtn}
          onPress={() => navigation.navigate('Browse')}
        >
          <Text style={styles.emptyBtnText}>Browse Products</Text>
        </Pressable>
      </View>
    );
  }

  const handlePlaceOrder = async () => {
    if (submittingRef.current || placingOrder) return;
    setCheckoutError('');

    if (!selectedAddress) {
      setCheckoutError('Please select or add a delivery address to continue.');
      return;
    }
    if (!serviceability.is_serviceable) {
      setCheckoutError(
        serviceability.message ||
          `Pincode ${addressPincode} is currently outside our delivery zone.`
      );
      return;
    }
    if (walletInsufficient) {
      setCheckoutError(
        `ADAB Wallet balance (${formatPrice(liveWallet)}) is lower than ${formatPrice(finalTotal)}. Choose another payment method.`
      );
      return;
    }

    submittingRef.current = true;
    setPlacingOrder(true);

    try {
      const recipientName =
        selectedAddress.recipient_name ||
        selectedAddress.full_name ||
        currentUser.full_name ||
        currentUser.name ||
        'Customer';

      const orderPayload = {
        cart_id: cartData.cart?.id,
        customer_id: currentUser.id,
        customer_name: currentUser.full_name || currentUser.name || recipientName,
        customer_phone: currentUser.phone || selectedAddress.phone || '',
        customer_email: currentUser.email || '',
        delivery_address: {
          ...selectedAddress,
          address_line: addressStreet,
          pincode: addressPincode,
          ...(activeSpeed === 'SAME_DAY'
            ? { delivery_slot: activeSlotLabel, delivery_slot_id: selectedSlot }
            : {}),
        },
        delivery_speed: activeSpeed,
        payment_method: paymentMethod,
        coupon_code: appliedCoupon || null,
        points_redeemed: pointsRedeemed,
        points_discount: pointsDiscount,
        idempotency_key: idempotencyKeyRef.current,
      };

      const res = await CheckoutAPI.placeOrder(
        orderPayload,
        idempotencyKeyRef.current
      );

      if (res?.status !== 'success' || !res?.data) {
        throw new Error(
          res?.message || res?.error || 'Could not place your order.'
        );
      }

      const placed = res.data;

      if (paymentMethod === 'CASH_ON_DELIVERY') {
        const finalOrder = {
          ...placed,
          id: placed.order_id || placed.id,
          delivery_address:
            placed.delivery_address || orderPayload.delivery_address,
          payment_method: paymentMethod,
          payment_status: 'PENDING',
        };
        await handleOrderCompleted(finalOrder);
        navigation.replace('OrderSuccess', { order: finalOrder });
        return;
      }

      const rzpOrderId = placed.razorpay_order_id;
      const rzpKeyId = placed.razorpay_key_id;
      if (!rzpOrderId || !rzpKeyId) {
        throw new Error(
          placed.payment_intent?.error ||
            'Razorpay payment gateway is not initialized on the backend.'
        );
      }

      const normalizedOrder = {
        ...placed,
        id: placed.order_id || placed.id,
        delivery_address:
          placed.delivery_address || orderPayload.delivery_address,
        payment_method: paymentMethod,
      };

      await launchRazorpayForOrder(normalizedOrder, rzpKeyId, rzpOrderId, paymentMethod);
    } catch (err) {
      setCheckoutError(
        err?.message || 'Unable to place order right now. Please try again.'
      );
    } finally {
      setPlacingOrder(false);
      submittingRef.current = false;
    }
  };

  const verifyRazorpayPayment = async (orderData, rzpResponse) => {
    setRzpWebViewSession(null);
    setPaymentModal({
      visible: true,
      orderData,
      processing: true,
      statusText: 'Verifying payment signature with banking server...',
      error: '',
    });

    try {
      const confRes = await PaymentAPI.confirm(
        orderData.payment_id || orderData.order_id || orderData.id,
        {
          gateway_transaction_id: rzpResponse.razorpay_payment_id,
          gateway_signature: rzpResponse.razorpay_signature,
          intent_id: rzpResponse.razorpay_order_id || orderData.razorpay_order_id,
          payment_gateway: 'razorpay',
          customer_id: orderData.customer_id || currentUser.id,
          save_card: true,
        }
      );

      if (confRes?.status && confRes.status !== 'success') {
        throw new Error(confRes?.message || 'Payment verification failed');
      }

      const completedOrder = {
        ...(confRes?.data?.order || orderData),
        id: orderData.order_id || orderData.id,
        payment_status: 'PAID',
      };
      setPaymentModal({
        visible: false,
        orderData: null,
        processing: false,
        statusText: '',
        error: '',
      });
      await handleOrderCompleted(completedOrder);
      navigation.replace('OrderSuccess', { order: completedOrder });
    } catch (err) {
      setPaymentModal({
        visible: true,
        orderData,
        processing: false,
        statusText: '',
        error:
          err?.message ||
          'Payment signature verification failed. Please retry or check your order.',
      });
    }
  };

  const launchRazorpayForOrder = async (
    orderData,
    rzpKeyId,
    rzpOrderId,
    methodOverride = null
  ) => {
    const channel = toRazorpayMethod(methodOverride || orderData.payment_method);
    const session = {
      key: rzpKeyId,
      amountPaise: Math.round(Number(orderData.grand_total || finalTotal) * 100),
      currency: 'INR',
      orderId: rzpOrderId,
      orderNumber: orderData.order_number,
      customerId: orderData.razorpay_customer_id || null,
      method: channel,
      prefill: {
        name:
          currentUser?.full_name ||
          currentUser?.name ||
          orderData.customer?.name ||
          orderData.customer?.full_name ||
          selectedAddress?.recipient_name ||
          '',
        email: currentUser?.email || orderData.customer?.email || '',
        phone:
          currentUser?.phone ||
          orderData.customer?.phone ||
          selectedAddress?.phone ||
          '',
        customer_id: orderData.razorpay_customer_id || undefined,
        method: channel,
      },
    };

    const handleDismiss = () => {
      setRzpWebViewSession(null);
      setPaymentModal({
        visible: true,
        orderData,
        processing: false,
        statusText: '',
        error:
          'Razorpay checkout was closed before payment completion. Your order is pending payment.',
      });
    };

    const handleError = (err) => {
      setRzpWebViewSession(null);
      setPaymentModal({
        visible: true,
        orderData,
        processing: false,
        statusText: '',
        error:
          err?.description ||
          err?.reason ||
          err?.message ||
          'Payment declined by bank.',
      });
    };

    if (Platform.OS === 'web') {
      await openRazorpayWebCheckout({
        ...session,
        onSuccess: (res) => verifyRazorpayPayment(orderData, res),
        onDismiss: handleDismiss,
        onError: handleError,
      });
    } else {
      setRzpWebViewSession({
        ...session,
        orderData,
        onDismiss: handleDismiss,
        onError: handleError,
      });
    }
  };

  const handleRetryOnlinePayment = async () => {
    const orderData = paymentModal.orderData;
    if (!orderData || paymentModal.processing) return;
    setPaymentModal((prev) => ({
      ...prev,
      processing: true,
      statusText: 'Creating a fresh Razorpay payment session...',
      error: '',
    }));
    try {
      const targetId = orderData.payment_id || orderData.order_id || orderData.id;
      const retryRes = await PaymentAPI.retry(targetId, {
        payment_method: orderData.payment_method || paymentMethod,
        payment_gateway: 'razorpay',
      });
      const retryKey =
        retryRes?.data?.razorpay_key_id || orderData.razorpay_key_id;
      const retryOrder =
        retryRes?.data?.razorpay_order_id ||
        retryRes?.data?.intent?.order_id ||
        orderData.razorpay_order_id;

      if (!retryKey || !retryOrder) {
        throw new Error('Could not initialize Razorpay retry session.');
      }

      const updatedOrder = {
        ...orderData,
        razorpay_key_id: retryKey,
        razorpay_order_id: retryOrder,
      };
      setPaymentModal({
        visible: false,
        orderData: null,
        processing: false,
        statusText: '',
        error: '',
      });
      await launchRazorpayForOrder(updatedOrder, retryKey, retryOrder, paymentMethod);
    } catch (err) {
      setPaymentModal((prev) => ({
        ...prev,
        processing: false,
        statusText: '',
        error: err?.message || 'Retry failed. Please try again.',
      }));
    }
  };

  const handleProceedPaymentPending = async () => {
    const orderData = paymentModal.orderData;
    if (!orderData) return;
    const pendingOrder = { ...orderData, payment_status: 'PENDING' };
    setPaymentModal({
      visible: false,
      orderData: null,
      processing: false,
      statusText: '',
      error: '',
    });
    await handleOrderCompleted(pendingOrder);
    navigation.replace('OrderSuccess', { order: pendingOrder });
  };

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Delivery Address Card */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardTitleRow}>
              <MapPin size={17} color={COLORS.brand[700]} strokeWidth={2.2} />
              <Text style={styles.cardTitle}>Delivery Address</Text>
            </View>
            <Pressable
              onPress={() =>
                navigation.navigate('Addresses', { returnTo: 'Checkout' })
              }
              style={styles.linkPill}
            >
              <Text style={styles.linkPillText}>
                {selectedAddress ? 'Change' : 'Select / Add'}
              </Text>
            </Pressable>
          </View>

          {selectedAddress ? (
            <View style={styles.addressBody}>
              <View style={styles.addressTop}>
                <View style={styles.labelBadge}>
                  <Text style={styles.labelBadgeText}>
                    {selectedAddress.label || selectedAddress.type || 'Home'}
                  </Text>
                </View>
                <Text style={styles.addressName} numberOfLines={1}>
                  {selectedAddress.recipient_name ||
                    selectedAddress.full_name ||
                    currentUser.full_name ||
                    currentUser.name ||
                    'Customer'}
                </Text>
                {selectedAddress.phone ? (
                  <Text style={styles.addressPhone}>{selectedAddress.phone}</Text>
                ) : null}
              </View>
              <Text style={styles.addressLine}>
                {[
                  addressStreet,
                  selectedAddress.landmark,
                  selectedAddress.city,
                  selectedAddress.state,
                  addressPincode,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </Text>

              {serviceability.checking ? (
                <View style={styles.svcCheckingRow}>
                  <ActivityIndicator size="small" color={COLORS.brand[700]} />
                  <Text style={styles.svcCheckingText}>
                    Checking pincode {addressPincode} serviceability...
                  </Text>
                </View>
              ) : serviceability.is_serviceable ? (
                <View style={styles.svcOkBanner}>
                  <CheckCircle2 size={14} color={COLORS.brand[700]} />
                  <Text style={styles.svcOkText}>
                    Serviceable • {DELIVERY_ETA} neighbourhood dispatch
                  </Text>
                </View>
              ) : (
                <View style={styles.svcErrBanner}>
                  <AlertTriangle size={14} color={COLORS.semantic.danger} />
                  <Text style={styles.svcErrText}>
                    {serviceability.message ||
                      `Pincode ${addressPincode} is currently outside our delivery zone.`}
                  </Text>
                </View>
              )}
            </View>
          ) : (
            <Pressable
              onPress={() =>
                navigation.navigate('Addresses', { returnTo: 'Checkout' })
              }
              style={styles.missingAddrBox}
            >
              <AlertTriangle size={18} color={COLORS.semantic.warning} />
              <View style={styles.missingAddrTextWrap}>
                <Text style={styles.missingAddrTitle}>
                  No delivery address selected
                </Text>
                <Text style={styles.missingAddrSub}>
                  Tap here to choose or add a delivery address.
                </Text>
              </View>
            </Pressable>
          )}
        </View>

        {/* 2. Delivery Speed & Slots */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardTitleRow}>
              <Zap size={17} color={COLORS.accent[500]} strokeWidth={2.2} />
              <Text style={styles.cardTitle}>Delivery Option</Text>
            </View>
            {loadingPreview ? (
              <ActivityIndicator size="small" color={COLORS.brand[700]} />
            ) : null}
          </View>

          <View style={styles.optionsList}>
            {SPEED_OPTIONS.map((opt) => {
              const Icon = opt.Icon;
              const selected = activeSpeed === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setSelectedDeliverySpeed(opt.key)}
                  style={[styles.optionCard, selected && styles.optionCardSelected]}
                >
                  <View style={styles.optionLeft}>
                    <View
                      style={[
                        styles.radioOuter,
                        selected && styles.radioOuterSelected,
                      ]}
                    >
                      {selected ? <View style={styles.radioInner} /> : null}
                    </View>
                    <View
                      style={[
                        styles.optIconCircle,
                        selected && styles.optIconCircleSelected,
                      ]}
                    >
                      <Icon
                        size={16}
                        color={selected ? COLORS.brand[700] : COLORS.text.muted}
                      />
                    </View>
                    <View style={styles.optTextWrap}>
                      <Text style={styles.optTitle}>{opt.title}</Text>
                      <Text style={styles.optSub}>{opt.subtitle}</Text>
                    </View>
                  </View>
                  <View
                    style={[
                      styles.etaPill,
                      selected && styles.etaPillSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.etaPillText,
                        selected && styles.etaPillTextSelected,
                      ]}
                    >
                      {opt.eta}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          {activeSpeed === 'SAME_DAY' ? (
            <View style={styles.slotsBox}>
              <Text style={styles.slotsHeading}>Choose Delivery Slot</Text>
              <View style={styles.slotsGrid}>
                {deliverySlots.map((slot) => {
                  const active = selectedSlot === slot.id;
                  return (
                    <Pressable
                      key={slot.id}
                      onPress={() => setSelectedSlot(slot.id)}
                      style={[styles.slotChip, active && styles.slotChipActive]}
                    >
                      <Text
                        style={[
                          styles.slotChipText,
                          active && styles.slotChipTextActive,
                        ]}
                      >
                        {slot.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>

        {/* 3. Reward Points Card */}
        <View style={styles.sectionCard}>
          <View style={styles.rewardsRow}>
            <View style={styles.rewardsLeft}>
              <View style={styles.rewardsIcon}>
                <Award size={18} color={COLORS.semantic.warning} />
              </View>
              <View style={styles.rewardsTextWrap}>
                <Text style={styles.cardTitle}>Redeem Reward Points</Text>
                <Text style={styles.rewardsSub}>
                  {availablePoints > 0
                    ? `Balance: ${availablePoints} pts • Use up to ${maxRedeemable} pts (${formatPrice(maxRedeemable)})`
                    : 'No Reward Points available on this account yet'}
                </Text>
              </View>
            </View>
            <Switch
              value={usePoints}
              onValueChange={(val) => {
                if (maxRedeemable <= 0) {
                  showToast('No redeemable Reward Points available right now.');
                  return;
                }
                setUsePoints(val);
              }}
              disabled={maxRedeemable <= 0}
              trackColor={{ false: COLORS.border.subtle, true: COLORS.brand[500] }}
              thumbColor={COLORS.text.inverse}
            />
          </View>
        </View>

        {/* 4. Payment Method Selector */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardTitleRow}>
              <ShieldCheck size={17} color={COLORS.brand[700]} strokeWidth={2.2} />
              <Text style={styles.cardTitle}>Payment Method</Text>
            </View>
            <Text style={styles.securedText}>100% Secure</Text>
          </View>

          <View style={styles.optionsList}>
            {PAYMENT_OPTIONS.map((pm) => {
              const Icon = pm.Icon;
              const selected = paymentMethod === pm.key;
              const isWallet = pm.key === 'WALLET';
              return (
                <Pressable
                  key={pm.key}
                  onPress={() => setPaymentMethod(pm.key)}
                  style={[styles.optionCard, selected && styles.optionCardSelected]}
                >
                  <View style={styles.optionLeft}>
                    <View
                      style={[
                        styles.radioOuter,
                        selected && styles.radioOuterSelected,
                      ]}
                    >
                      {selected ? <View style={styles.radioInner} /> : null}
                    </View>
                    <View
                      style={[
                        styles.optIconCircle,
                        selected && styles.optIconCircleSelected,
                      ]}
                    >
                      <Icon
                        size={16}
                        color={selected ? COLORS.brand[700] : COLORS.text.muted}
                      />
                    </View>
                    <View style={styles.optTextWrap}>
                      <Text style={styles.optTitle}>{pm.title}</Text>
                      <Text style={styles.optSub}>
                        {isWallet && liveWallet > 0
                          ? `${pm.subtitle} • Wallet: ${formatPrice(liveWallet)}`
                          : pm.subtitle}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 5. Items & Bill Summary */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>
              Order Summary ({totalItemCount}{' '}
              {totalItemCount === 1 ? 'item' : 'items'})
            </Text>
            <Pressable onPress={() => navigation.navigate('Cart')}>
              <Text style={styles.editCartLink}>Edit Cart</Text>
            </Pressable>
          </View>

          <View style={styles.miniItemsList}>
            {items.map((it) => (
              <View key={it.id} style={styles.miniItemRow}>
                <Text style={styles.miniItemName} numberOfLines={1}>
                  {it.quantity} × {it.product_name || it.name || 'Item'}
                </Text>
                <Text style={styles.miniItemMeta} numberOfLines={1}>
                  {formatStoreName(it.store_name || it.store)}
                </Text>
                <Text style={styles.miniItemPrice}>
                  {formatPrice(
                    Number(
                      it.line_total ??
                        Number(it.sell_price || it.unit_price || it.price || 0) *
                          Number(it.quantity || 1)
                    )
                  )}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.divider} />

          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Item Subtotal</Text>
            <Text style={styles.billVal}>{formatPrice(subtotal)}</Text>
          </View>
          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Delivery Fee</Text>
            <Text
              style={[
                styles.billVal,
                deliveryFee === 0 && { color: COLORS.brand[700] },
              ]}
            >
              {deliveryFee === 0 ? 'FREE' : formatPrice(deliveryFee)}
            </Text>
          </View>
          {couponDiscount > 0 ? (
            <View style={styles.billRow}>
              <Text style={[styles.billLabel, { color: COLORS.brand[700] }]}>
                Coupon Discount ({appliedCoupon})
              </Text>
              <Text style={[styles.billVal, { color: COLORS.brand[700] }]}>
                -{formatPrice(couponDiscount)}
              </Text>
            </View>
          ) : null}
          {pointsDiscount > 0 ? (
            <View style={styles.billRow}>
              <Text style={[styles.billLabel, { color: COLORS.brand[700] }]}>
                Reward Points ({pointsRedeemed} pts)
              </Text>
              <Text style={[styles.billVal, { color: COLORS.brand[700] }]}>
                -{formatPrice(pointsDiscount)}
              </Text>
            </View>
          ) : null}

          <View style={[styles.billRow, styles.billTotalRow]}>
            <Text style={styles.billTotalLabel}>To Pay</Text>
            <Text style={styles.billTotalVal}>{formatPrice(finalTotal)}</Text>
          </View>

          {totalSavings > 0 ? (
            <View style={styles.savingsBanner}>
              <Text style={styles.savingsText}>
                You save {formatPrice(totalSavings)} on this order
              </Text>
            </View>
          ) : null}
        </View>

        {checkoutError ? (
          <View style={styles.errorBanner}>
            <AlertTriangle size={16} color={COLORS.semantic.danger} />
            <Text style={styles.errorBannerText}>{checkoutError}</Text>
          </View>
        ) : null}
      </ScrollView>

      {/* Sticky Footer above BottomNav */}
      <View style={styles.stickyFooter}>
        <View style={styles.stickyPriceCol}>
          <Text style={styles.stickyTotal}>{formatPrice(finalTotal)}</Text>
          <Text style={styles.stickySub}>
            {paymentMethod === 'CASH_ON_DELIVERY'
              ? 'Pay on Delivery'
              : `${paymentMethod.replace(/_/g, ' ')} Checkout`}
          </Text>
        </View>

        <Pressable
          onPress={handlePlaceOrder}
          disabled={
            placingOrder ||
            !selectedAddress ||
            !serviceability.is_serviceable ||
            walletInsufficient
          }
          style={({ pressed }) => [
            styles.placeOrderBtn,
            (placingOrder ||
              !selectedAddress ||
              !serviceability.is_serviceable ||
              walletInsufficient) &&
              styles.placeOrderBtnDisabled,
            pressed && { opacity: 0.9 },
          ]}
        >
          {placingOrder ? (
            <ActivityIndicator size="small" color={COLORS.text.inverse} />
          ) : (
            <Text style={styles.placeOrderText}>
              {paymentMethod === 'CASH_ON_DELIVERY'
                ? `Place Order • ${formatPrice(finalTotal)}`
                : `Pay ${formatPrice(finalTotal)}`}
            </Text>
          )}
        </Pressable>
      </View>

      {/* Native Mobile Razorpay WebView Modal */}
      <RazorpayCheckoutModal
        visible={Boolean(rzpWebViewSession)}
        session={rzpWebViewSession}
        onSuccess={(res) => {
          if (rzpWebViewSession?.orderData) {
            verifyRazorpayPayment(rzpWebViewSession.orderData, res);
          }
        }}
        onDismiss={() => rzpWebViewSession?.onDismiss?.()}
        onError={(err) => rzpWebViewSession?.onError?.(err)}
      />

      {/* Razorpay Verification / Retry Status Modal */}
      <Modal
        visible={paymentModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() => {}}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalIconCircle}>
              <ShieldCheck size={28} color={COLORS.brand[700]} />
            </View>
            <Text style={styles.modalTitle}>
              {paymentModal.processing
                ? 'Verifying Razorpay Payment'
                : 'Payment Not Completed'}
            </Text>
            <Text style={styles.modalSub}>
              Order #{paymentModal.orderData?.order_number || paymentModal.orderData?.id}
            </Text>

            <View style={styles.modalAmountBox}>
              <Text style={styles.modalAmountLabel}>Payable Amount</Text>
              <Text style={styles.modalAmountVal}>
                {formatPrice(paymentModal.orderData?.grand_total ?? finalTotal)}
              </Text>
              <Text style={styles.modalMethodTag}>
                Razorpay ·{' '}
                {String(paymentModal.orderData?.payment_method || 'UPI').replace(
                  /_/g,
                  ' '
                )}
              </Text>
            </View>

            {paymentModal.statusText ? (
              <View style={{ alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <ActivityIndicator size="small" color={COLORS.brand[700]} />
                <Text style={styles.modalSub}>{paymentModal.statusText}</Text>
              </View>
            ) : null}

            {paymentModal.error ? (
              <Text style={styles.modalError}>{paymentModal.error}</Text>
            ) : null}

            {!paymentModal.processing ? (
              <>
                <Pressable
                  onPress={handleRetryOnlinePayment}
                  style={styles.modalPrimaryBtn}
                >
                  <Text style={styles.modalPrimaryText}>Retry with Razorpay</Text>
                </Pressable>

                <Pressable
                  onPress={handleProceedPaymentPending}
                  style={styles.modalSecondaryBtn}
                >
                  <Text style={styles.modalSecondaryText}>
                    Pay Later / View Pending Order
                  </Text>
                </Pressable>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.surface.bg },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingTop: 14,
    paddingBottom: 24,
    gap: 12,
  },
  sectionCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    ...SHADOWS.card,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  cardTitle: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.text.main,
  },
  securedText: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.brand[700],
  },
  linkPill: {
    backgroundColor: COLORS.brand[50],
    borderWidth: 1,
    borderColor: COLORS.brand[200],
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  linkPillText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[700],
  },
  addressBody: { gap: 6 },
  addressTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  labelBadge: {
    backgroundColor: COLORS.brand[100],
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  labelBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.brand[800],
  },
  addressName: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text.main,
  },
  addressPhone: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.muted,
    fontVariant: ['tabular-nums'],
  },
  addressLine: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.text.muted,
  },
  svcCheckingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  svcCheckingText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.muted,
  },
  svcOkBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.brand[50],
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 2,
  },
  svcOkText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.brand[800],
  },
  svcErrBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.semantic.dangerBg,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    marginTop: 2,
  },
  svcErrText: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.semantic.danger,
  },
  missingAddrBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.semantic.warningBg,
    borderWidth: 1,
    borderColor: COLORS.semantic.amber300,
    borderRadius: 12,
    padding: 12,
  },
  missingAddrTextWrap: { flex: 1 },
  missingAddrTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.semantic.warning,
  },
  missingAddrSub: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.muted,
    marginTop: 2,
  },
  optionsList: { gap: 8 },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 11,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border.subtle,
    backgroundColor: COLORS.surface.subtle,
  },
  optionCardSelected: {
    borderColor: COLORS.brand[600],
    backgroundColor: COLORS.brand[50],
  },
  optionLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingRight: 8,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: COLORS.border.strong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface.card,
  },
  radioOuterSelected: { borderColor: COLORS.brand[700] },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: COLORS.brand[700],
  },
  optIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.surface.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
  },
  optIconCircleSelected: {
    borderColor: COLORS.brand[200],
    backgroundColor: COLORS.brand[100],
  },
  optTextWrap: { flex: 1 },
  optTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  optSub: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.text.subtle,
    marginTop: 1,
  },
  etaPill: {
    backgroundColor: COLORS.surface.card,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
  },
  etaPillSelected: {
    backgroundColor: COLORS.semantic.etaBg,
    borderColor: COLORS.semantic.amber200,
  },
  etaPillText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.text.muted,
    fontVariant: ['tabular-nums'],
  },
  etaPillTextSelected: {
    color: COLORS.semantic.etaText,
  },
  slotsBox: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border.subtle,
  },
  slotsHeading: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text.main,
    marginBottom: 8,
  },
  slotsGrid: { gap: 7 },
  slotChip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    backgroundColor: COLORS.surface.subtle,
  },
  slotChipActive: {
    borderColor: COLORS.brand[700],
    backgroundColor: COLORS.brand[50],
  },
  slotChipText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.muted,
  },
  slotChipTextActive: {
    color: COLORS.brand[800],
    fontFamily: FONTS.bold,
  },
  rewardsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rewardsLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rewardsIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.semantic.amber50,
    borderWidth: 1,
    borderColor: COLORS.semantic.amber200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rewardsTextWrap: { flex: 1 },
  rewardsSub: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.subtle,
    marginTop: 2,
  },
  lowBalText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.semantic.danger,
  },
  editCartLink: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[700],
  },
  miniItemsList: { gap: 7 },
  miniItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  miniItemName: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  miniItemMeta: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.text.subtle,
    maxWidth: 96,
  },
  miniItemPrice: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
    fontVariant: ['tabular-nums'],
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border.subtle,
    marginVertical: 10,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  billLabel: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.muted,
  },
  billVal: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.text.main,
    fontVariant: ['tabular-nums'],
  },
  billTotalRow: {
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border.subtle,
    marginBottom: 0,
  },
  billTotalLabel: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.text.main,
  },
  billTotalVal: {
    fontFamily: FONTS.extrabold,
    fontSize: 17,
    color: COLORS.brand[700],
    fontVariant: ['tabular-nums'],
  },
  savingsBanner: {
    marginTop: 10,
    backgroundColor: COLORS.brand[50],
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  savingsText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[800],
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.semantic.dangerBg,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
  },
  errorBannerText: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.semantic.danger,
  },
  stickyFooter: {
    backgroundColor: COLORS.glass.subHeaderBg,
    borderTopWidth: 1,
    borderTopColor: COLORS.border.subtle,
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  stickyPriceCol: { flexShrink: 1 },
  stickyTotal: {
    fontFamily: FONTS.extrabold,
    fontSize: 17,
    color: COLORS.text.main,
    fontVariant: ['tabular-nums'],
  },
  stickySub: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.text.subtle,
  },
  placeOrderBtn: {
    flex: 1,
    backgroundColor: COLORS.brand[700],
    borderRadius: RADII.control,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  placeOrderBtnDisabled: {
    backgroundColor: COLORS.border.strong,
  },
  placeOrderText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text.inverse,
    fontVariant: ['tabular-nums'],
  },
  emptyWrap: {
    flex: 1,
    backgroundColor: COLORS.surface.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.brand[50],
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontFamily: FONTS.bold,
    fontSize: 18,
    color: COLORS.text.main,
    marginBottom: 6,
  },
  emptySub: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.muted,
    textAlign: 'center',
    marginBottom: 18,
  },
  emptyBtn: {
    backgroundColor: COLORS.brand[700],
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: RADII.control,
  },
  emptyBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text.inverse,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.glass.backdrop,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
  },
  modalIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.brand[50],
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontFamily: FONTS.bold,
    fontSize: 18,
    color: COLORS.text.main,
  },
  modalSub: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.subtle,
    marginTop: 4,
    marginBottom: 14,
  },
  modalAmountBox: {
    width: '100%',
    backgroundColor: COLORS.surface.subtle,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    marginBottom: 14,
  },
  modalAmountLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.muted,
  },
  modalAmountVal: {
    fontFamily: FONTS.extrabold,
    fontSize: 24,
    color: COLORS.brand[700],
    marginVertical: 4,
    fontVariant: ['tabular-nums'],
  },
  modalMethodTag: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.text.subtle,
  },
  modalError: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.semantic.danger,
    textAlign: 'center',
    marginBottom: 10,
  },
  modalPrimaryBtn: {
    width: '100%',
    minHeight: 46,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[700],
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  modalPrimaryText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text.inverse,
  },
  modalRetryBtn: {
    width: '100%',
    minHeight: 42,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.brand[600],
    backgroundColor: COLORS.brand[50],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 8,
  },
  modalRetryText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.brand[700],
  },
  modalSecondaryBtn: {
    width: '100%',
    minHeight: 40,
    borderRadius: RADII.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSecondaryText: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.text.muted,
  },
});

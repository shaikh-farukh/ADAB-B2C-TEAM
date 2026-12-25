import { useCallback, useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import AddressModal from './AddressModal';
import { CustomerAPI, CheckoutAPI, PaymentAPI, RewardAPI, generateIdempotencyKey } from '../services/api';
import { openRazorpayCheckout } from '../utils/razorpay';
import { detectCardBrand, detectCardIssuer } from '../utils/cardDetector';
import { clearAccountCache } from '../pages/AccountPage';

import Icon from './ui/Icon';
/**
 * Checkout Screen Component (sec-checkout)
 * Matches unified-customer-portal-demo.html
 */
export default function CheckoutView({
  cartData = { items: [], summary: {} },
  onPlaceOrder,
  onBackToCart,
  loading = false,
  selectedDeliveryAddress = null,
  onSelectDeliveryAddress = null,
  currentUser = null,
  pointsBalance = null,
  onPointsRedeemed = null,
  initialDeliverySpeed = null,
  deliverySpeed: deliverySpeedProp = null
}) {
  const resolveSpeed = (s) => {
    if (!s) return 'fast';
    const str = String(s).toLowerCase();
    if (str.includes('same')) return 'same';
    if (str.includes('pickup') || str.includes('store')) return 'pickup';
    if (str.includes('express') || str.includes('fast') || str.includes('30m')) return 'fast';
    if (str.includes('standard') || str.includes('std')) return 'standard';
    return 'fast';
  };

  const incomingSpeed = deliverySpeedProp || initialDeliverySpeed || cartData?.delivery_speed || cartData?.cart?.delivery_speed;
  const [deliverySpeed, setDeliverySpeed] = useState(() => resolveSpeed(incomingSpeed));

  useEffect(() => {
    if (deliverySpeedProp || initialDeliverySpeed) {
      setDeliverySpeed(resolveSpeed(deliverySpeedProp || initialDeliverySpeed));
    }
  }, [deliverySpeedProp, initialDeliverySpeed]);
  const [paymentMethod, setPaymentMethod] = useState('card'); // 'card' (Pay Online) | 'cod'
  const [selectedOnlineChannel, setSelectedOnlineChannel] = useState('card'); // 'card' | 'netbanking' | 'wallet' | 'upi'
  
  // Real database-backed saved addresses
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  
  // Modal / Drawer state matching unified-customer-portal-demo.html
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [, setModalView] = useState('list'); // 'list' | 'add' | 'edit'
  
  // Selected delivery address for this checkout session
  const [address, setAddress] = useState({
    id: null,
    label: 'Home',
    full_name: '',
    phone: '',
    address_line: '',
    landmark: '',
    city: '',
    state: '',
    pincode: '',
    latitude: null,
    longitude: null,
    is_default: false
  });

  // Form state for adding/editing an address
  const [, setAddressForm] = useState({
    id: null,
    label: 'Home',
    recipient_name: '',
    phone: '',
    address_line: '',
    landmark: '',
    city: '',
    state: '',
    pincode: '',
    latitude: null,
    longitude: null,
    is_default: false
  });
  const [errorMessage, setErrorMessage] = useState(null);

  // Delivery Slots state (Day 3 Frontend Task 2)
  const [deliverySlots, setDeliverySlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [slotDateFilter, setSlotDateFilter] = useState('today'); // 'today' | 'tomorrow'

  // Serviceability state (Day 3 Frontend Task 2)
  const [serviceability, setServiceability] = useState(null);
  const [loadingServiceability, setLoadingServiceability] = useState(false);
  const [showPincodeChecker, setShowPincodeChecker] = useState(false);
  const [customPincodeInput, setCustomPincodeInput] = useState('');
  const [customPincodeResult, setCustomPincodeResult] = useState(null);

  // Dynamic server-backed checkout preview state
  const [serverPreview, setServerPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Payment Method Detail States
  const [savedCards, setSavedCards] = useState([]);

  // Card Payment, Saved Cards & Auto-Detection States
  const [cardTab, setCardTab] = useState('saved'); // 'saved' | 'new'
  const [selectedSavedCardId, setSelectedSavedCardId] = useState(null);
  const [savedCardCvv, setSavedCardCvv] = useState('');
  const [newCardNumber] = useState('');
  const [newCardExpiry] = useState('');
  const [saveCardForFuture] = useState(true);
  const [cardActionFeedback, setCardActionFeedback] = useState(null);

  // ADAB 0% Pay Later & Digital Wallet states
  const [walletData, setWalletData] = useState({ balance: 0, bnpl_limit: 0, bnpl_available: 0 });
  const [useWalletBalance] = useState(false);

  // Reward Points & Loyalty Deduction States (Day 6 Frontend Task 5)
  const [rewardsAccount, setRewardsAccount] = useState({
    points_balance: typeof pointsBalance === 'number' ? pointsBalance : 0,
    lifetime_earned: 0,
    tier: 'BRONZE'
  });
  const [useRewardPoints, setUseRewardPoints] = useState(false);
  const [appliedRewardPoints, setAppliedRewardPoints] = useState(0);

  // Authoritative Customer Account Profile (name & phone stored in account)
  const [accountProfile, setAccountProfile] = useState(null);

  // Payment Processing, Failure, Retry & Cancellation States (Day 3 Frontend Task 4)
  const [paymentProcessing, setPaymentProcessing] = useState({
    isOpen: false,
    step: 'idle', // 'idle' | 'initiating' | 'authorizing' | 'paid' | 'failed' | 'cancelled'
    intentId: null,
    error: null,
    failureReason: null,
    retryCount: 0,
    isRetrying: false
  });
  const [paymentNotice, setPaymentNotice] = useState(null); // Non-blocking inline banner for switch method / cancellation
  const [simulateFailure, setSimulateFailure] = useState(false); // QA simulation toggle
  const [simulateCancellation, setSimulateCancellation] = useState(false); // QA simulation toggle

  // Double-Click & Rapid-Tap Synchronous Lock References (Day 3 Frontend Task 5)
  const isSubmittingRef = useRef(false);
  const isRetryingRef = useRef(false);
  const selectedAddressIdRef = useRef(null);
  const selectedDeliveryAddressIdRef = useRef(null);
  const lastServiceabilityKeyRef = useRef('');

  // Load real customer addresses from database
  const fetchSavedAddresses = async () => {
    try {
      setLoadingAddresses(true);
      const res = await CustomerAPI.getAddresses();
      if (res && res.status === 'success' && Array.isArray(res.data) && res.data.length > 0) {
        setSavedAddresses(res.data);
        const activeId = selectedAddressIdRef.current || selectedDeliveryAddressIdRef.current;
        const currentMatch = activeId
          ? res.data.find((a) => a.id === activeId)
          : null;
        if (currentMatch) {
          applyLocalAddress(currentMatch);
        } else if (!activeId) {
          const defaultAddr = res.data.find((a) => a.is_default) || res.data[0];
          selectAddress(defaultAddr);
        }
      } else {
        setSavedAddresses([]);
        try {
          const userStr = localStorage.getItem('adab_user');
          if (userStr) {
            const u = JSON.parse(userStr);
            const name = u?.name || u?.full_name || '';
            const phone = u?.phone || '';
            setAddress(prev => ({
              ...prev,
              full_name: prev.full_name || name,
              phone: prev.phone || phone
            }));
            setAddressForm(prev => ({
              ...prev,
              recipient_name: prev.recipient_name || name,
              phone: prev.phone || phone
            }));
          }
        } catch { /* ignore storage parse error */ }
      }
    } catch (err) {
      console.warn('Could not load saved addresses from database:', err.message);
    } finally {
      setLoadingAddresses(false);
    }
  };

  // Check checkout serviceability for the selected address / pincode
  const runServiceabilityCheck = useCallback(async (targetPincode, targetAddressLine) => {
    try {
      setLoadingServiceability(true);
      const pin = targetPincode || '395002';
      const addr = targetAddressLine || '';
      const res = await CheckoutAPI.checkServiceability({
        pincode: pin,
        address_line: addr
      });
      if (res && res.status === 'success' && res.data) {
        setServiceability(res.data);
        if (!res.data.is_serviceable) {
          setDeliverySpeed((prev) => (prev === 'fast' || prev === 'same' ? 'pickup' : prev));
        }
      }
    } catch (err) {
      console.warn('Serviceability check failed:', err.message);
    } finally {
      setLoadingServiceability(false);
    }
  }, []);

  // Inspect available delivery slots from database
  const fetchDeliverySlots = useCallback(async () => {
    try {
      setLoadingSlots(true);
      const res = await CheckoutAPI.getDeliverySlots();
      if (res && res.status === 'success' && Array.isArray(res.data)) {
        setDeliverySlots(res.data);
        setSelectedSlot((prev) => {
          if (prev || res.data.length === 0) return prev;
          return res.data.find((s) => s.is_available) || res.data[0];
        });
      }
    } catch (err) {
      console.warn('Could not fetch delivery slots:', err.message);
    } finally {
      setLoadingSlots(false);
    }
  }, []);

  // Load saved payment methods, customer wallet, and rewards account from DB
  const fetchPaymentMethodsAndWallet = useCallback(async () => {
    try {
      const [cardsRes, walletRes, rewardsRes, profileRes] = await Promise.all([
        CustomerAPI.getPaymentMethods().catch(() => ({ data: [] })),
        CustomerAPI.getWallet().catch(() => ({ data: { balance: 0, bnpl_limit: 0, bnpl_available: 0 } })),
        RewardAPI.getRewardsSummary().catch(() => ({ data: { points_balance: typeof pointsBalance === 'number' ? pointsBalance : 0, tier: 'BRONZE' } })),
        CustomerAPI.getProfile().catch(() => null)
      ]);

      const rawCards = Array.isArray(cardsRes?.data) ? cardsRes.data : (Array.isArray(cardsRes) ? cardsRes : []);
      if (rawCards.length > 0) {
        setSavedCards(rawCards);
        const def = rawCards.find((c) => c.is_default) || rawCards[0];
        setSelectedSavedCardId((prev) => prev || def.id);
        setCardTab('saved');
      } else {
        setSavedCards([]);
        setCardTab('new');
      }
      if (walletRes?.data) {
        setWalletData(walletRes.data);
      }
      if (rewardsRes?.data) {
        setRewardsAccount(rewardsRes.data);
      }
      if (profileRes?.data) {
        setAccountProfile(profileRes.data);
      }
    } catch (err) {
      console.warn('Could not load payment methods / wallet / rewards:', err.message);
    }
  }, [pointsBalance]);

  // Sync external points prop if it changes
  useEffect(() => {
    if (typeof pointsBalance === 'number') {
      setRewardsAccount((prev) => ({ ...prev, points_balance: pointsBalance }));
    }
  }, [pointsBalance]);

  // Map internal speeds to backend DB constraints
  const getBackendDeliverySpeed = useCallback((speed = deliverySpeed) => {
    if (speed === 'same') return 'SAME_DAY';
    if (speed === 'pickup') return 'STORE_PICKUP';
    return 'EXPRESS_30M';
  }, [deliverySpeed]);

  // Map internal payment methods to backend DB constraints
  const getBackendPaymentMethod = (method = paymentMethod, channel = selectedOnlineChannel) => {
    if (method === 'cod') return 'CASH_ON_DELIVERY';
    if (channel === 'netbanking') return 'NET_BANKING';
    if (channel === 'wallet') return 'WALLET';
    if (channel === 'upi') return 'UPI';
    return 'CARD';
  };

  // Resolve active coupon code from cart or server preview
  const appliedCouponCode =
    cartData.cart?.coupon_code ||
    cartData.summary?.coupon_code ||
    cartData.summary?.pricing?.coupon_code ||
    serverPreview?.pricing?.coupon_code ||
    serverPreview?.coupon_code ||
    null;

  // Fetch authoritative preview from server when speed or coupon changes
  const fetchServerPreview = useCallback(async (speedToPreview) => {
    try {
      setLoadingPreview(true);
      const bSpeed = getBackendDeliverySpeed(speedToPreview);
      const res = await CheckoutAPI.preview(bSpeed, appliedCouponCode);
      if (res && res.status === 'success' && res.data) {
        setServerPreview(res.data);
      }
    } catch (err) {
      console.warn('Dynamic preview refresh note:', err.message);
    } finally {
      setLoadingPreview(false);
    }
  }, [appliedCouponCode, getBackendDeliverySpeed]);

  const applyLocalAddress = useCallback((addr) => {
    if (!addr) return null;
    selectedAddressIdRef.current = addr.id || null;
    setSelectedAddressId((prev) => (prev === addr.id ? prev : addr.id));

    // Auto-parse building, house, and area if not separated
    let building = addr.building_name || addr.building || '';
    let house = addr.house_number || addr.flat_no || '';
    let area = addr.area_name || addr.area || '';
    const line = addr.address_line || addr.address || '';
    if (!building && line) {
      const parts = line.split(',').map((s) => s.trim()).filter(Boolean);
      if (parts.length >= 2) {
        if (/house|flat|block|unit|apt|room|no\.?/i.test(parts[0])) {
          if (!house) house = parts[0].replace(/^house\/flat\s*/i, '');
          building = parts[1];
          if (!area && parts[2]) area = parts[2];
        } else {
          building = parts[0];
          if (!area && parts[1]) area = parts[1];
        }
      } else {
        building = line;
      }
    }

    const city = addr.city || '';
    const isAhmCity = city.toLowerCase().includes('ahmedabad') || (addr.pincode && String(addr.pincode).startsWith('38'));

    // Validate that coordinates actually match the destination city (prevent cross-city fallback bugs)
    let validLat = null;
    let validLng = null;
    const rawLat = addr.latitude !== undefined && addr.latitude !== null ? Number(addr.latitude) : (addr.lat !== undefined ? Number(addr.lat) : null);
    const rawLng = addr.longitude !== undefined && addr.longitude !== null ? Number(addr.longitude) : (addr.lng !== undefined ? Number(addr.lng) : null);
    if (rawLat && rawLng && !isNaN(rawLat) && !isNaN(rawLng)) {
      if (isAhmCity && rawLat >= 22.8 && rawLat <= 23.5) {
        validLat = rawLat; validLng = rawLng;
      } else if (!isAhmCity && rawLat >= 20.8 && rawLat <= 21.6) {
        validLat = rawLat; validLng = rawLng;
      }
    }

    const chosen = {
      id: addr.id,
      label: addr.label || 'Home',
      full_name: addr.recipient_name || addr.full_name || 'Customer',
      phone: addr.phone || '',
      house_number: house,
      building_name: building,
      area_name: area,
      address_line: line,
      landmark: addr.landmark || '',
      city: city,
      state: addr.state || 'Gujarat',
      pincode: addr.pincode || addr.zip || (isAhmCity ? '380001' : '395002'),
      latitude: validLat,
      longitude: validLng,
      is_default: !!addr.is_default
    };
    setAddress((prev) => {
      if (
        prev.id === chosen.id &&
        prev.label === chosen.label &&
        prev.full_name === chosen.full_name &&
        prev.phone === chosen.phone &&
        prev.address_line === chosen.address_line &&
        prev.landmark === chosen.landmark &&
        prev.city === chosen.city &&
        prev.state === chosen.state &&
        prev.pincode === chosen.pincode &&
        prev.latitude === chosen.latitude &&
        prev.longitude === chosen.longitude &&
        prev.is_default === chosen.is_default
      ) {
        return prev;
      }
      return chosen;
    });
    return chosen;
  }, []);

  const selectAddress = useCallback((addr) => {
    const chosen = applyLocalAddress(addr);
    if (chosen && onSelectDeliveryAddress) {
      onSelectDeliveryAddress(chosen);
    }
  }, [applyLocalAddress, onSelectDeliveryAddress]);

  useEffect(() => {
    fetchSavedAddresses();
    fetchDeliverySlots();
    fetchPaymentMethodsAndWallet();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Whenever selected address pincode or line changes, trigger serviceability verification
  useEffect(() => {
    if (address.pincode) {
      const checkKey = `${address.pincode}|${address.address_line || ''}`;
      if (lastServiceabilityKeyRef.current === checkKey) return;
      lastServiceabilityKeyRef.current = checkKey;
      runServiceabilityCheck(address.pincode, address.address_line);
    }
  }, [address.pincode, address.address_line, runServiceabilityCheck]);

  // Whenever delivery speed or coupon changes, refresh authoritative backend preview
  useEffect(() => {
    fetchServerPreview(deliverySpeed);
  }, [deliverySpeed, appliedCouponCode, cartData.summary?.subtotal, cartData.summary?.discount, fetchServerPreview]);

  // If parent provided a selected delivery address, sync local state without calling back to parent
  useEffect(() => {
    selectedDeliveryAddressIdRef.current = selectedDeliveryAddress?.id || null;
    if (selectedDeliveryAddress && (selectedDeliveryAddress.id || selectedDeliveryAddress.address_line || selectedDeliveryAddress.address)) {
      applyLocalAddress(selectedDeliveryAddress);
    }
  }, [selectedDeliveryAddress, applyLocalAddress]);

  const handleOpenAddAddress = () => {
    setAddressForm({
      id: null,
      label: 'Home',
      recipient_name: address.full_name || 'Customer',
      phone: address.phone || '',
      house_number: '',
      building_name: '',
      area_name: '',
      address_line: '',
      landmark: '',
      city: '',
      state: '',
      pincode: '',
      is_default: savedAddresses.length === 0
    });
    setModalView('add');
    setIsAddressModalOpen(true);
  };

  // Custom standalone pincode checker handler
  const handleCheckCustomPincode = async (e) => {
    if (e) e.preventDefault();
    if (!customPincodeInput.trim()) return;
    try {
      setCustomPincodeResult({ loading: true });
      const res = await CheckoutAPI.checkServiceability({
        pincode: customPincodeInput.trim()
      });
      setCustomPincodeResult(res.data);
    } catch (err) {
      setCustomPincodeResult({ error: err.message });
    }
  };

  const items = cartData.items || [];
  const summary = cartData.summary || {};

  // Dynamic fee calculation wired to server preview with client fallback
  let fee = 29;
  if (serverPreview?.pricing?.delivery_fee !== undefined) {
    fee = Number(serverPreview.pricing.delivery_fee);
  } else {
    if (deliverySpeed === 'same') fee = 19;
    if (deliverySpeed === 'pickup') fee = 0;
    if ((summary.subtotal || 0) >= 499 && deliverySpeed !== 'pickup') fee = 0;
  }

  const discount = serverPreview?.pricing?.discount !== undefined
    ? Number(serverPreview.pricing.discount)
    : (Number(summary.discount) || Number(summary.pricing?.discount) || 0);

  const subtotal = serverPreview?.pricing?.subtotal !== undefined
    ? Number(serverPreview.pricing.subtotal)
    : (Number(summary.subtotal) || Number(summary.pricing?.subtotal) || 0);

  const rawTotalPayable = serverPreview?.pricing?.grand_total !== undefined
    ? Number(serverPreview.pricing.grand_total)
    : Math.max(0, subtotal + fee - discount);

  // Available Reward Points & eligible deduction calculation (Day 6 Frontend Task 5)
  const availablePoints = Math.max(0, Number(rewardsAccount?.points_balance || 0));
  // 1 point = ₹1 off · Max 50% per order rule (matching PointsView & demo)
  const maxEligiblePoints = Math.min(availablePoints, Math.floor(rawTotalPayable * 0.5));

  const effectivePointsToRedeem = useRewardPoints
    ? Math.min(
        appliedRewardPoints > 0 ? appliedRewardPoints : maxEligiblePoints,
        maxEligiblePoints,
        rawTotalPayable
      )
    : 0;

  const rewardPointsDeduction = effectivePointsToRedeem * 1; // 1 point = ₹1 direct reduction
  const payableAfterPoints = Math.max(0, rawTotalPayable - rewardPointsDeduction);

  // Digital Wallet balance deduction calculation
  const walletAvailable = Number(walletData?.balance || 0);
  const walletDeduction = useWalletBalance ? Math.min(walletAvailable, payableAfterPoints) : 0;
  const totalPayable = Math.max(0, payableAfterPoints - walletDeduction);

  const pointsEarned = Math.floor(totalPayable / 100);

  // Authoritative fallback customer user resolution for card preview & prefill
  const userFromStorage = (() => {
    try {
      const raw = localStorage.getItem('adab_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })();

  const effectiveName =
    currentUser?.name ||
    currentUser?.full_name ||
    userFromStorage?.name ||
    userFromStorage?.full_name ||
    accountProfile?.name ||
    accountProfile?.full_name ||
    address?.recipient_name ||
    address?.full_name ||
    'Customer';

  const registeredUserPhone =
    currentUser?.phone ||
    currentUser?.mobile ||
    currentUser?.phoneNumber ||
    userFromStorage?.phone ||
    userFromStorage?.mobile ||
    userFromStorage?.phoneNumber ||
    accountProfile?.phone ||
    '';

  const effectivePhone = registeredUserPhone || address?.phone || '';

  const effectiveEmail =
    currentUser?.email ||
    userFromStorage?.email ||
    accountProfile?.email ||
    address?.email ||
    '';

  const handleDeleteSavedCard = async (cardId, e) => {
    if (e) e.stopPropagation();
    try {
      if (typeof CustomerAPI.deletePaymentMethod === 'function') {
        await CustomerAPI.deletePaymentMethod(cardId).catch(() => {});
      }
      setSavedCards((prev) => {
        const filtered = prev.filter((c) => c.id !== cardId);
        if (selectedSavedCardId === cardId) {
          setSelectedSavedCardId(filtered.length > 0 ? filtered[0].id : null);
          if (filtered.length === 0) setCardTab('new');
        }
        return filtered;
      });
      setCardActionFeedback({ type: 'success', text: 'Card removed successfully.' });
    } catch {
      setCardActionFeedback({ type: 'error', text: 'Failed to remove card.' });
    }
  };

  // Comprehensive Payment Intent Initiation & Order Submission Flow (Day 3 Frontend Task 3 & Task 5)
  // Direct online payment launcher for specific Razorpay channel (card, netbanking, wallet, upi)
  const handleInitiateOnlinePayment = async (channel) => {
    setSelectedOnlineChannel(channel);
    setPaymentMethod('card');
    // If selecting UPI/NetBanking/Wallet OR card with no saved cards, directly launch Razorpay
    if (channel !== 'card' || savedCards.length === 0) {
      await handlePlaceOrderSubmit('card', channel);
    }
  };

  const handlePlaceOrderSubmit = async (overrideMethod = null, overrideChannel = null) => {
    // SYNCHRONOUS DOUBLE-CLICK GUARD (Day 3 Frontend Task 5)
    if (isSubmittingRef.current || loading || paymentProcessing.isOpen) {
      console.warn('Prevented duplicate order submission: rapid click or double-click ignored.');
      return;
    }
    isSubmittingRef.current = true;

    try {
      const activeMethod = overrideMethod || paymentMethod;
      const activeChannel = overrideChannel || selectedOnlineChannel || 'card';

      if (items.length === 0) {
        setErrorMessage('Your cart is empty. Add items before placing an order.');
        return;
      }

      if (!address.address_line || !address.address_line.trim()) {
        setErrorMessage('Please select or add a valid delivery address before placing an order.');
        setIsAddressModalOpen(true);
        return;
      }

      // Guard: Prevent placing unserviceable delivery speed
      if (serviceability && !serviceability.is_serviceable && deliverySpeed !== 'pickup') {
        setErrorMessage('Selected pincode is outside delivery radius. Please switch to Self Pickup or choose a serviceable address.');
        return;
      }

      setErrorMessage(null);
      setPaymentNotice(null);

      // STEP 1: ANIMATED STATUS -> 'initiating'
      setPaymentProcessing({
        isOpen: true,
        step: 'initiating',
        intentId: null,
        error: null,
        failureReason: null,
        isRetrying: false,
        retryCount: 0
      });

      const effectiveCustomerId =
        currentUser?.id ||
        userFromStorage?.id ||
        accountProfile?.userId ||
        accountProfile?.user_id ||
        accountProfile?.id ||
        undefined;

      const orderIdempotencyKey = generateIdempotencyKey('ord');
      const orderPayload = {
        cart_id: cartData.cart ? cartData.cart.id : undefined,
        customer_id: effectiveCustomerId,
        customer_name: effectiveName,
        customer_phone: registeredUserPhone || effectivePhone,
        customer_email: effectiveEmail,
        delivery_address: {
          ...address,
          email: effectiveEmail || address.email,
          delivery_slot: deliverySpeed === 'same' ? selectedSlot : null,
          delivery_slot_id: deliverySpeed === 'same' ? selectedSlot?.id : null
        },
        delivery_speed: getBackendDeliverySpeed(),
        payment_method: getBackendPaymentMethod(activeMethod, activeChannel),
        coupon_code: appliedCouponCode || summary.coupon_code || null,
        points_redeemed: effectivePointsToRedeem,
        points_discount: rewardPointsDeduction,
        idempotency_key: orderIdempotencyKey
      };

      // Check QA simulation triggers
      if (simulateCancellation) {
        await new Promise((r) => setTimeout(r, 650));
        setPaymentProcessing((prev) => ({
          ...prev,
          step: 'cancelled',
          error: 'Transaction cancelled by customer.',
          failureReason: 'Payment authorization aborted at customer request.'
        }));
        return;
      }

      if (simulateFailure) {
        await new Promise((r) => setTimeout(r, 700));
        throw new Error('Bank Gateway 402: Card transaction declined by issuing bank (Simulated Test).');
      }

      // Auto-save card to customer account if requested
      if (activeMethod === 'card' && activeChannel === 'card' && saveCardForFuture && newCardNumber.replace(/\D/g, '').length >= 15) {
        try {
          const brandObj = detectCardBrand(newCardNumber);
          const issuerObj = detectCardIssuer(newCardNumber);
          const providerName = issuerObj?.bankName ? `${issuerObj.bankName} - ${brandObj.displayName}` : brandObj.displayName;
          const last4 = newCardNumber.replace(/\D/g, '').slice(-4);
          const expDigits = newCardExpiry.replace(/\D/g, '');
          const expMonth = expDigits.length >= 2 ? parseInt(expDigits.slice(0, 2), 10) : 12;
          const expYear = expDigits.length >= 4 ? 2000 + parseInt(expDigits.slice(2, 4), 10) : 2030;
          
          CustomerAPI.addPaymentMethod({
            method_type: 'CARD',
            provider: providerName,
            token_reference: 'tok_' + brandObj.brand + '_' + last4 + '_' + Date.now(),
            last4,
            expiry_month: expMonth,
            expiry_year: expYear,
            is_default: savedCards.length === 0
          }).then(res => {
            const added = res?.data || res;
            if (added && added.id) {
              setSavedCards(prev => [added, ...prev.filter(c => c.id !== added.id)]);
            }
          }).catch(e => console.warn('Card tokenization note:', e));
        } catch (e) {
          console.warn('Silent card auto-save note:', e);
        }
      }

      // CASE 1: Cash on Delivery
      if (activeMethod === 'cod') {
        setPaymentProcessing((prev) => ({
          ...prev,
          step: 'paid'
        }));
        await new Promise((r) => setTimeout(r, 400));

        await onPlaceOrder(orderPayload);

        // Synchronize local points state (backend atomically redeemed the points in createOrderFromCart)
        if (useRewardPoints && effectivePointsToRedeem > 0) {
          const newBal = Math.max(0, (rewardsAccount.points_balance || 0) - effectivePointsToRedeem);
          setRewardsAccount((prev) => ({
            ...prev,
            points_balance: newBal
          }));
          if (onPointsRedeemed) {
            onPointsRedeemed(newBal);
          }
        }
        setPaymentProcessing({
          isOpen: false,
          step: 'idle',
          intentId: null,
          error: null,
          failureReason: null,
          isRetrying: false,
          retryCount: 0
        });
        return;
      }

      // CASE 2: Secure Razorpay Test Mode Online Payment
      // Step A & B: Place order with authoritative calculations and status PENDING
      const orderRes = await CheckoutAPI.placeOrder(orderPayload, orderIdempotencyKey);
      const placedOrder = orderRes?.data;
      if (!placedOrder || !placedOrder.order_id) {
        throw new Error(orderRes?.message || 'Failed to initialize order on server');
      }

      const razorpayOrderId = placedOrder.razorpay_order_id;
      const razorpayKeyId = placedOrder.razorpay_key_id;

      if (!razorpayKeyId || !razorpayOrderId) {
        throw new Error(
          placedOrder.payment_intent?.error ||
          'Razorpay payment credentials are not configured on the backend. Please check RAZORPAY_KEY_ID.'
        );
      }

      setPaymentProcessing((prev) => ({
        ...prev,
        step: 'authorizing',
        intentId: razorpayOrderId,
        createdOrder: placedOrder
      }));

      // Step C: Open official Razorpay Checkout modal targeting the selected method
      const resolvedCustName =
        (effectiveName && effectiveName !== 'Customer' ? effectiveName : null) ||
        placedOrder?.customer?.name ||
        placedOrder?.customer?.full_name ||
        currentUser?.full_name ||
        currentUser?.name ||
        userFromStorage?.full_name ||
        userFromStorage?.name ||
        effectiveName;

      const resolvedCustPhone =
        registeredUserPhone ||
        placedOrder?.customer?.phone ||
        currentUser?.phone ||
        userFromStorage?.phone ||
        effectivePhone ||
        address.phone ||
        '';

      const resolvedCustEmail =
        effectiveEmail ||
        placedOrder?.customer?.email ||
        currentUser?.email ||
        userFromStorage?.email ||
        '';

      await openRazorpayCheckout({
        key: razorpayKeyId,
        amountPaise: Math.round(Number(placedOrder.grand_total) * 100),
        currency: 'INR',
        orderId: razorpayOrderId,
        customerId: placedOrder.razorpay_customer_id,
        orderNumber: placedOrder.order_number,
        method: activeChannel,
        prefill: {
          name: resolvedCustName,
          contact: resolvedCustPhone,
          phone: resolvedCustPhone,
          email: resolvedCustEmail,
          customer_id: placedOrder.razorpay_customer_id,
          method: activeChannel
        },
        readonly: {
          contact: false,
          email: false,
          name: false
        },
        onSuccess: async (razorpayResponse) => {
          // Step D: Verify payment signature on backend
          setPaymentProcessing((prev) => ({
            ...prev,
            step: 'authorizing',
            message: 'Verifying payment signature with banking server...'
          }));

          try {
            const confirmRes = await PaymentAPI.confirm(
              placedOrder.payment_id || placedOrder.order_id,
              {
                gateway_transaction_id: razorpayResponse.razorpay_payment_id,
                gateway_signature: razorpayResponse.razorpay_signature,
                intent_id: razorpayResponse.razorpay_order_id,
                payment_gateway: 'razorpay',
                customer_id: placedOrder.customer_id || placedOrder.customer?.id || effectiveCustomerId || null,
                save_card: true
              }
            );

            // Invalidate cache and refresh saved cards so newly saved cards immediately appear
            try {
              clearAccountCache();
              if (typeof CustomerAPI.getPaymentMethods === 'function') {
                const freshCardsRes = await CustomerAPI.getPaymentMethods();
                const freshCards = freshCardsRes?.data || freshCardsRes || [];
                if (Array.isArray(freshCards)) {
                  setSavedCards(freshCards);
                  if (freshCards.length > 0 && !selectedSavedCardId) {
                    setSelectedSavedCardId(freshCards[0].id);
                  }
                }
              }
            } catch (cardRefreshErr) {
              console.warn('Note refreshing saved cards post-payment:', cardRefreshErr.message);
            }

            // Step 3: Verified & Paid
            setPaymentProcessing((prev) => ({
              ...prev,
              step: 'paid'
            }));

            // Synchronize local points state (backend atomically redeemed the points in createOrderFromCart)
            if (useRewardPoints && effectivePointsToRedeem > 0) {
              const newBal = Math.max(0, (rewardsAccount.points_balance || 0) - effectivePointsToRedeem);
              setRewardsAccount((prev) => ({
                ...prev,
                points_balance: newBal
              }));
              if (onPointsRedeemed) {
                onPointsRedeemed(newBal);
              }
            }

            await new Promise((r) => setTimeout(r, 500));

            // Complete transition with verified order
            await onPlaceOrder(confirmRes.data?.order || placedOrder);

            setPaymentProcessing({
              isOpen: false,
              step: 'idle',
              intentId: null,
              error: null,
              failureReason: null,
              isRetrying: false,
              retryCount: 0
            });
          } catch (verifyErr) {
            console.error('Payment verification failed:', verifyErr);
            setPaymentProcessing((prev) => ({
              ...prev,
              step: 'failed',
              createdOrder: placedOrder,
              error: verifyErr.message || 'Payment signature verification failed.',
              failureReason: verifyErr.message
            }));
          }
        },
        onDismiss: () => {
          setPaymentProcessing((prev) => ({
            ...prev,
            step: 'cancelled',
            createdOrder: placedOrder,
            error: 'Checkout modal was closed before payment completion. Your order is pending payment.',
            failureReason: 'Payment window was closed.'
          }));
        },
        onError: (err) => {
          setPaymentProcessing((prev) => ({
            ...prev,
            step: 'failed',
            createdOrder: placedOrder,
            error: err.description || 'Payment declined by bank.',
            failureReason: err.reason || err.description
          }));
        }
      });
    } catch (err) {
      console.error('Payment intent / order error:', err);
      setPaymentProcessing((prev) => ({
        ...prev,
        step: 'failed',
        error: err.message || 'Payment processing declined',
        failureReason: err.message || 'Gateway declined the transaction.',
        isRetrying: false
      }));
    } finally {
      isSubmittingRef.current = false;
    }
  };

  // RETRY HANDLER WITH IDEMPOTENCY KEY & DOUBLE-CLICK GUARD
  const handleRetryPayment = async () => {
    if (isRetryingRef.current || paymentProcessing.isRetrying) {
      console.warn('Prevented duplicate retry click.');
      return;
    }
    isRetryingRef.current = true;

    const currentOrder = paymentProcessing.createdOrder;
    setPaymentProcessing((prev) => ({
      ...prev,
      isRetrying: true,
      error: null
    }));

    try {
      const retryKey = generateIdempotencyKey('retry');
      const targetPaymentId = currentOrder?.payment_id || currentOrder?.order_id || paymentProcessing.intentId;

      if (!targetPaymentId) {
        await handlePlaceOrderSubmit();
        return;
      }

      const retryRes = await PaymentAPI.retry(
        targetPaymentId,
        {
          payment_method: getBackendPaymentMethod(),
          payment_gateway: 'razorpay',
          customer_notes: 'Retried from customer checkout UI'
        },
        retryKey
      );

      const retryData = retryRes?.data || {};
      const newRazorpayOrderId = retryData.razorpay_order_id || retryData.intent?.order_id;
      const newRazorpayKeyId = retryData.razorpay_key_id || retryData.intent?.key_id;

      if (!newRazorpayOrderId || !newRazorpayKeyId) {
        throw new Error('Failed to obtain new Razorpay order intent for retry.');
      }

      setPaymentProcessing((prev) => ({
        ...prev,
        step: 'authorizing',
        intentId: newRazorpayOrderId,
        retryCount: prev.retryCount + 1,
        isRetrying: false
      }));

      // Re-open Razorpay Checkout with new intent
      const retryUser = accountProfile || currentUser;
      const retryCustName = currentOrder?.customer?.name || currentOrder?.customer?.full_name || retryUser?.name || retryUser?.full_name || address.recipient_name || address.full_name || 'Customer';
      const retryCustPhone = currentOrder?.customer?.phone || retryUser?.phone || address.phone || '+919876512340';
      const retryCustEmail = currentOrder?.customer?.email || retryUser?.email || address.email || 'customer@adab.com';

      await openRazorpayCheckout({
        key: newRazorpayKeyId,
        amountPaise: Math.round(Number(retryData.payment?.amount || currentOrder.grand_total) * 100),
        currency: 'INR',
        orderId: newRazorpayOrderId,
        orderNumber: currentOrder.order_number,
        method: selectedOnlineChannel || 'upi',
        prefill: {
          name: retryCustName,
          phone: retryCustPhone,
          email: retryCustEmail,
          method: selectedOnlineChannel || 'upi'
        },
        readonly: {
          contact: true,
          email: true,
          name: true
        },
        onSuccess: async (razorpayResponse) => {
          try {
            const confirmRes = await PaymentAPI.confirm(
              targetPaymentId,
              {
                gateway_transaction_id: razorpayResponse.razorpay_payment_id,
                gateway_signature: razorpayResponse.razorpay_signature,
                intent_id: razorpayResponse.razorpay_order_id,
                payment_gateway: 'razorpay',
                customer_id: currentOrder?.customer_id || null
              }
            );

            setPaymentProcessing((prev) => ({
              ...prev,
              step: 'paid'
            }));

            await new Promise((r) => setTimeout(r, 500));
            await onPlaceOrder(confirmRes.data?.order || currentOrder);
            setPaymentProcessing({
              isOpen: false,
              step: 'idle',
              intentId: null,
              error: null,
              failureReason: null,
              isRetrying: false,
              retryCount: 0
            });
          } catch (verifyErr) {
            setPaymentProcessing((prev) => ({
              ...prev,
              step: 'failed',
              error: verifyErr.message || 'Payment signature verification failed.',
              failureReason: verifyErr.message
            }));
          }
        },
        onDismiss: () => {
          setPaymentProcessing((prev) => ({
            ...prev,
            step: 'cancelled',
            error: 'Checkout modal was closed before payment completion.',
            failureReason: 'Payment window was closed.'
          }));
        },
        onError: (err) => {
          setPaymentProcessing((prev) => ({
            ...prev,
            step: 'failed',
            error: err.description || 'Payment declined by bank.',
            failureReason: err.reason || err.description
          }));
        }
      });
    } catch (err) {
      console.error('Retry payment error:', err);
      setPaymentProcessing((prev) => ({
        ...prev,
        step: 'failed',
        error: err.message || 'Payment retry failed',
        failureReason: err.message,
        isRetrying: false
      }));
    } finally {
      isRetryingRef.current = false;
    }
  };

  // DAY 3 FRONTEND TASK 4: SWITCH METHOD WITHOUT LOSING CART OR ENTERED ADDRESS
  const handleSwitchPaymentMethod = () => {
    const prevError = paymentProcessing.error || 'Previous payment attempt was unsuccessful.';
    setPaymentProcessing({
      isOpen: false,
      step: 'idle',
      intentId: null,
      error: null,
      failureReason: null,
      isRetrying: false,
      retryCount: 0
    });
    setPaymentNotice({
      type: 'warning',
      message: `Your cart and address are safely preserved. ${prevError} Choose another payment method below.`
    });
    const el = document.getElementById('sec-payment-method');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // DAY 3 FRONTEND TASK 4: 1-CLICK FALLBACK TO CASH ON DELIVERY
  const handleFallbackToCOD = () => {
    setPaymentMethod('cod');
    setPaymentNotice({
      type: 'info',
      message: 'Switched to Cash on Delivery. Pay at your doorstep with cash or rider UPI QR.'
    });
    setPaymentProcessing({
      isOpen: false,
      step: 'idle',
      intentId: null,
      error: null,
      failureReason: null,
      isRetrying: false,
      retryCount: 0
    });
    setTimeout(() => {
      handlePlaceOrderSubmit('cod');
    }, 120);
  };

  // DAY 3 FRONTEND TASK 4: GRACEFUL PAYMENT CANCELLATION HANDLER
  const handleCancelPayment = () => {
    setPaymentProcessing((prev) => ({
      ...prev,
      step: 'cancelled',
      error: 'Transaction cancelled by customer.',
      failureReason: 'Payment aborted by user during authorization.'
    }));
  };

  // Resume checkout from cancelled state
  const handleResumeFromCancelled = () => {
    setPaymentProcessing({
      isOpen: false,
      step: 'idle',
      intentId: null,
      error: null,
      failureReason: null,
      isRetrying: false,
      retryCount: 0
    });
    setPaymentNotice({
      type: 'info',
      message: 'Payment was cancelled. Your cart and delivery details are preserved so you can resume whenever ready.'
    });
    const el = document.getElementById('sec-payment-method');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };



  // Helper for label badge styling
  const renderLabelBadge = (label = 'Home') => {
    const l = label.toLowerCase();
    if (l === 'work' || l === 'office') {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-100 text-blue-700 border border-blue-200 inline-flex items-center gap-1">
          <Icon name="briefcase" className="text-[9px]" />
          <span>Work</span>
        </span>
      );
    }
    if (l === 'other') {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-100 text-purple-700 border border-purple-200 inline-flex items-center gap-1">
          <Icon name="location-dot" className="text-[9px]" />
          <span>Other</span>
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1">
        <Icon name="house" className="text-[9px]" />
        <span>Home</span>
      </span>
    );
  };

  return (
    <div id="sec-checkout" className="w-full pb-2 sm:pb-3">
      {errorMessage && (
        <div className="mb-4 p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-2xl flex items-center gap-2">
          <Icon name="triangle-exclamation" className="text-base shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* 4-Step Checkout Progress Indicator */}
      <nav aria-label="Checkout steps" className="mb-5 bg-white border border-slate-200/80 rounded-2xl px-4 py-3 shadow-2xs">
        <ol className="flex items-center justify-between gap-2 max-w-2xl mx-auto">
          {[
            { id: 1, label: 'Address', done: Boolean(address && address.address_line) },
            { id: 2, label: 'Delivery', done: Boolean(address && address.address_line) },
            { id: 3, label: 'Payment', done: Boolean(paymentMethod) },
            { id: 4, label: 'Review', done: false },
          ].map((step, idx, arr) => {
            const isActive =
              (idx === 0 && !step.done) ||
              (idx === 2 && arr[0].done && !step.done) ||
              (idx === 3 && arr[0].done && arr[2].done);
            return (
              <li key={step.id} className="flex items-center gap-2 flex-1 last:flex-none min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <span
                    className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center border transition-colors ${
                      step.done
                        ? 'bg-brand-700 text-white border-brand-700'
                        : isActive
                        ? 'bg-brand-50 text-brand-800 border-brand-700 ring-2 ring-brand-700/15'
                        : 'bg-slate-100 text-slate-500 border-slate-200'
                    }`}
                  >
                    {step.done ? '✓' : step.id}
                  </span>
                  <span
                    className={`text-[11px] sm:text-xs font-bold whitespace-nowrap ${
                      step.done || isActive ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
                {idx < arr.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={`hidden sm:block flex-1 h-0.5 rounded-full ${
                      step.done ? 'bg-brand-700' : 'bg-slate-200'
                    }`}
                  />
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Responsive 2-Column Checkout Grid (Left: Steps 1 & 2; Right: Sticky Order Summary & CTA) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 xl:gap-7 items-start">
        {/* ========================================================================= */}
        {/* LEFT COLUMN: FULFILLMENT & PAYMENT STEPS (lg:col-span-7 xl:col-span-7)   */}
        {/* ========================================================================= */}
        <div className="lg:col-span-7 xl:col-span-7 space-y-4">
          {/* Card 1: Delivery Destination & Serviceability Unified */}
          <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-3.5">
            <div className="flex justify-between items-center pb-2.5 border-b border-gray-100">
              <div className="font-extrabold text-sm sm:text-base text-gray-900 flex items-center gap-2">
                <Icon name="location-dot" className="text-brand-coral" />
                <span>Delivery Destination</span>
              </div>
              {savedAddresses.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setModalView('list');
                    setIsAddressModalOpen(true);
                  }}
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-900 cursor-pointer flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 transition"
                >
                  <span>Change Address</span>
                  <Icon name="chevron-right" className="text-[10px]" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleOpenAddAddress}
                  className="text-xs font-bold text-brand-green hover:underline cursor-pointer flex items-center gap-1"
                >
                  <Icon name="plus" className="text-[10px]" />
                  <span>Add Address</span>
                </button>
              )}
            </div>

            {/* Loading state skeleton */}
            {loadingAddresses ? (
              <div className="animate-pulse flex items-start gap-3 pt-1">
                <div className="w-10 h-10 rounded-2xl bg-gray-200 shrink-0"></div>
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-1/3"></div>
                  <div className="h-3 bg-gray-100 rounded w-3/4"></div>
                  <div className="h-3 bg-gray-100 rounded w-1/4"></div>
                </div>
              </div>
            ) : address && address.address_line ? (
              /* Active Address Preview */
              <div
                onClick={() => {
                  setModalView('list');
                  setIsAddressModalOpen(true);
                }}
                className="flex items-start gap-3.5 pt-1 cursor-pointer group"
              >
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center text-lg shrink-0 transition group-hover:scale-105 ${
                    address.label?.toLowerCase() === 'work' || address.label?.toLowerCase() === 'office'
                      ? 'bg-blue-50 text-blue-600'
                      : address.label?.toLowerCase() === 'other'
                      ? 'bg-purple-50 text-purple-600'
                      : 'bg-emerald-50 text-brand-green'
                  }`}
                >
                  <Icon
                    name={
                      address.label?.toLowerCase() === 'work' || address.label?.toLowerCase() === 'office'
                        ? 'briefcase'
                        : address.label?.toLowerCase() === 'other'
                        ? 'location-dot'
                        : 'house'
                    }
                    className="w-5 h-5"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-sm sm:text-base text-gray-900">
                      {address.full_name}
                    </span>
                    {renderLabelBadge(address.label)}
                    {address.is_default && (
                      <span className="text-[9px] font-extrabold bg-gray-900 text-white px-2 py-0.5 rounded-full uppercase tracking-wider">
                        Default
                      </span>
                    )}
                  </div>
                  <div className="text-xs sm:text-sm text-gray-600 mt-1 line-clamp-2 leading-relaxed">
                    {address.address_line}
                    {address.landmark ? `, Near ${address.landmark}` : ''}, {address.city} {address.pincode}
                  </div>
                  <div className="text-xs text-gray-500 mt-1 flex items-center gap-1.5 font-medium">
                    <Icon name="phone" className="text-[10px] text-gray-400" />
                    <span>{address.phone}</span>
                  </div>
                </div>
              </div>
            ) : (
              /* Empty State */
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-2">
                <div className="text-xs font-bold text-amber-900">
                  No delivery address selected for this order.
                </div>
                <button
                  type="button"
                  onClick={handleOpenAddAddress}
                  className="px-4 py-2 bg-emerald-700 text-white rounded-xl text-xs font-bold hover:bg-emerald-800 transition cursor-pointer inline-flex items-center gap-1.5 shadow-sm"
                >
                  <Icon name="plus" className="text-xs" />
                  <span>Add Delivery Address</span>
                </button>
              </div>
            )}

            {/* Seamless Serviceability Verification Strip */}
            <div className="pt-2.5 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                {loadingServiceability ? (
                  <div className="w-4 h-4 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin shrink-0"></div>
                ) : serviceability?.is_serviceable ? (
                  <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-[10px] shrink-0">
                    <Icon name="circle-check" />
                  </span>
                ) : (
                  <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center text-[10px] shrink-0">
                    <Icon name="triangle-exclamation" />
                  </span>
                )}
                <div className="text-xs text-gray-700 flex items-center gap-1.5 flex-wrap">
                  <span className="font-bold">
                    {loadingServiceability ? (
                      'Checking pincode coverage...'
                    ) : serviceability?.is_serviceable ? (
                      <span className="text-emerald-800 font-semibold">
                        ✓ Serviceable by {serviceability.store?.name || 'Local Store'} ({serviceability.store?.radius_km || 10} km)
                      </span>
                    ) : (
                      <span className="text-amber-800 font-semibold">
                        ⚠️ Beyond 10 km rider radius. Express/Same-Day delivery unavailable.
                      </span>
                    )}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-gray-100 text-gray-600">
                    PIN {address.pincode || '395002'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowPincodeChecker(!showPincodeChecker)}
                className="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 cursor-pointer self-start sm:self-auto hover:underline"
              >
                {showPincodeChecker ? 'Hide PIN Check' : 'Check Other PIN'}
              </button>
            </div>

            {/* Inline Pincode Coverage Inspector (when toggled) */}
            {showPincodeChecker && (
              <div className="pt-2 border-t border-gray-100 space-y-2">
                <form onSubmit={handleCheckCustomPincode} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter 6-digit pincode (e.g. 395007, 400001)"
                    value={customPincodeInput}
                    onChange={(e) => setCustomPincodeInput(e.target.value)}
                    maxLength={6}
                    className="flex-1 px-3 py-1.5 rounded-xl border border-gray-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 bg-emerald-700 text-white rounded-xl text-xs font-bold hover:bg-emerald-800 transition cursor-pointer"
                  >
                    Inspect
                  </button>
                </form>

                {customPincodeResult && (
                  <div
                    className={`p-2.5 rounded-xl text-xs flex items-start gap-2 ${
                      customPincodeResult.is_serviceable
                        ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                        : 'bg-amber-50 text-amber-900 border border-amber-200'
                    }`}
                  >
                    <Icon name={`mt-0.5 text-xs ${
                        customPincodeResult.is_serviceable
                          ? 'fa-solid fa-circle-check text-emerald-600'
                          : 'fa-solid fa-triangle-exclamation text-amber-600'
                      }`} />
                    <div className="flex-1">
                      <div className="font-extrabold">
                        {customPincodeResult.is_serviceable
                          ? 'Pincode Serviceable!'
                          : 'Limited Serviceability'}
                      </div>
                      <div className="text-[11px] mt-0.5">{customPincodeResult.message}</div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Card 2: Step 1 - Delivery Time Slot (Only shown when same day delivery is chosen in cart) */}
          {deliverySpeed === 'same' && (
            <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-3.5">
              <div className="font-extrabold text-sm sm:text-base text-gray-900 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 text-xs flex items-center justify-center font-bold">
                    1
                  </span>
                  <span>Select Delivery Time Slot</span>
                  <span className="text-xs bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full font-bold">
                    Same-Day Delivery
                  </span>
                </div>
                {loadingPreview && (
                  <span className="text-xs text-gray-400 flex items-center gap-1 font-normal">
                    <Icon name="spinner" className="animate-spin text-emerald-600" /> Calculating fees...
                  </span>
                )}
              </div>

              {subtotal >= 499 && (
                <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-bold flex items-center gap-2">
                  <Icon name="gift" className="text-brand-coral" />
                  <span>🎉 Free Delivery unlocked! Your order is over ₹499.</span>
                </div>
              )}

              {/* Delivery Slot Inspection & Picker */}
              <div className="pt-2 border-t border-gray-100 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-extrabold text-xs sm:text-sm text-gray-900 flex items-center gap-1.5">
                    <Icon name="calendar-days" className="text-emerald-700" />
                    <span>Available Time Slots</span>
                  </div>
                  <div className="flex gap-1 bg-gray-100 p-0.5 rounded-xl text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setSlotDateFilter('today')}
                      className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                        slotDateFilter === 'today'
                          ? 'bg-white text-emerald-800 shadow-xs'
                          : 'text-gray-500 hover:text-gray-800'
                      }`}
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => setSlotDateFilter('tomorrow')}
                      className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                        slotDateFilter === 'tomorrow'
                          ? 'bg-white text-emerald-800 shadow-xs'
                          : 'text-gray-500 hover:text-gray-800'
                      }`}
                    >
                      Tomorrow
                    </button>
                  </div>
                </div>

                {loadingSlots ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="animate-pulse p-3 rounded-2xl bg-gray-100 h-16"></div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {deliverySlots
                      .filter((s) => (slotDateFilter === 'today' ? s.is_today : s.is_tomorrow))
                      .map((slot) => {
                        const isSelected = selectedSlot && selectedSlot.id === slot.id;
                        return (
                          <button
                            key={slot.id}
                            type="button"
                            disabled={!slot.is_available}
                            onClick={() => setSelectedSlot(slot)}
                            className={`p-3 rounded-2xl text-left border transition cursor-pointer flex justify-between items-center ${
                              !slot.is_available
                                ? 'opacity-40 cursor-not-allowed bg-gray-50 border-gray-200'
                                : isSelected
                                ? 'border-2 border-brand-green bg-emerald-50/70 shadow-xs ring-1 ring-emerald-500'
                                : 'border-gray-200 bg-white hover:border-gray-300'
                            }`}
                          >
                            <div>
                              <div className="font-extrabold text-xs text-gray-900 flex items-center gap-1.5">
                                <span>{slot.label}</span>
                                {isSelected && (
                                  <Icon name="circle-check" className="text-emerald-600 text-xs" />
                                )}
                              </div>
                              <div className="text-[10px] text-gray-500 mt-0.5 flex items-center gap-2">
                                <span>{slot.date_label}</span>
                                <span>•</span>
                                <span
                                  className={`font-semibold ${
                                    slot.is_filling_fast ? 'text-amber-600' : 'text-emerald-700'
                                  }`}
                                >
                                  {slot.is_available ? 'Available' : 'Filling Fast'}
                                </span>
                              </div>
                            </div>

                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                isSelected
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-gray-100 text-gray-600'
                              }`}
                            >
                              {isSelected ? 'Selected' : 'Select'}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                )}

                {selectedSlot && (
                  <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-center gap-2">
                    <Icon name="truck-fast" className="text-blue-600" />
                    <span>
                      Confirmed delivery window: <strong>{selectedSlot.date_label} ({selectedSlot.label})</strong>. Dispatch rider assigned at slot start.
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Card 3: Step 2 - Payment Method */}
          <div id="sec-payment-method" className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-3.5">
            <div className="font-extrabold text-sm sm:text-base text-gray-900 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 text-xs flex items-center justify-center font-bold">
                  2
                </span>
                <span>Payment Method</span>
              </div>
              <span className="text-xs text-purple-700 font-bold flex items-center gap-1">
                <Icon name="shield-halved" />
                <span>100% Secure</span>
              </span>
            </div>

            {/* Non-blocking Failure / Cancellation Alert Banner */}
            {paymentNotice && (
              <div
                className={`p-3.5 rounded-2xl text-xs flex items-start justify-between gap-3 animate-fade-in ${
                  paymentNotice.type === 'warning'
                    ? 'bg-amber-50 border border-amber-200 text-amber-900'
                    : 'bg-blue-50 border border-blue-200 text-blue-900'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <Icon name={`fa-solid ${
                      paymentNotice.type === 'warning'
                        ? 'fa-triangle-exclamation text-amber-600'
                        : 'fa-circle-info text-blue-600'
                    } text-base mt-0.5 shrink-0`} />
                  <div>
                    <div className="font-black">
                      {paymentNotice.type === 'warning' ? 'Payment Not Completed' : 'Payment Status'}
                    </div>
                    <div className="text-[11px] leading-relaxed mt-0.5">
                      {paymentNotice.message}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPaymentNotice(null)}
                  className="text-gray-400 hover:text-gray-700 text-xs cursor-pointer p-1"
                >
                  <Icon name="xmark" />
                </button>
              </div>
            )}

            {/* 2 Primary Methods (Pay Online vs COD) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* 1. Pay Online: Cards / NetBanking / Wallets / UPI */}
              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`p-3.5 rounded-2xl font-bold text-xs sm:text-sm text-left transition flex items-center gap-3 cursor-pointer ${
                  paymentMethod === 'card'
                    ? 'border-2 border-emerald-600 bg-emerald-50/60 shadow-sm ring-1 ring-emerald-500'
                    : 'border border-gray-200 bg-white hover:border-gray-300'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center text-lg shrink-0">
                  <Icon name="globe" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-gray-900 font-extrabold flex items-center gap-1.5">
                    <span>Pay Online</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-600 text-white font-extrabold tracking-wide">
                      Razorpay
                    </span>
                  </div>
                  <div className="text-[11px] text-gray-500 font-normal truncate mt-0.5">
                    Credit/Debit Cards, UPI, NetBanking, Wallets
                  </div>
                </div>
              </button>

              {/* 2. Cash on Delivery */}
              <button
                type="button"
                onClick={() => setPaymentMethod('cod')}
                className={`p-3.5 rounded-2xl font-bold text-xs sm:text-sm text-left transition flex items-center gap-3 cursor-pointer ${
                  paymentMethod === 'cod'
                    ? 'border-2 border-emerald-600 bg-emerald-50/60 shadow-sm ring-1 ring-emerald-500'
                    : 'border border-gray-200 bg-white hover:border-gray-300'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center text-lg shrink-0">
                  <Icon name="money-bill-wave" />
                </div>
                <div>
                  <div className="text-gray-900 font-extrabold">Cash on Delivery</div>
                  <div className="text-[11px] text-gray-500 font-normal mt-0.5">Pay rider at door (Cash or UPI)</div>
                </div>
              </button>
            </div>

            {/* --- EXPANDED PAYMENT METHOD SUB-PANELS --- */}

            {/* 1. Pay Online Sub-panel (Cards, NetBanking, Wallets, UPI via Razorpay) */}
            {paymentMethod === 'card' && (
              <div className="pt-3 border-t border-gray-100 space-y-3.5 animate-fade-in">
                {/* Header / Brand reassurance */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-black text-gray-900 flex items-center gap-1.5">
                      <span>Pay Online via Razorpay</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold">
                        100% Secure
                      </span>
                    </div>
                    <div className="text-[11px] text-gray-500 mt-0.5">
                      Choose a payment channel below to open Razorpay directly.
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-gray-600 font-bold bg-gray-50 px-2.5 py-1 rounded-xl border border-gray-200">
                    <Icon name="shield-halved" className="text-emerald-600" />
                    <span>PCI-DSS Level 1 · 256-bit SSL</span>
                  </div>
                </div>

                {/* Interactive Payment Options Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* UPI Instant & QR */}
                  <button
                    type="button"
                    onClick={() => handleInitiateOnlinePayment('upi')}
                    className={`p-3.5 rounded-2xl border text-left transition flex items-start gap-3 cursor-pointer group ${
                      selectedOnlineChannel === 'upi'
                        ? 'border-2 border-emerald-600 bg-emerald-50/70 shadow-sm ring-1 ring-emerald-500'
                        : 'border-gray-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/20'
                    }`}
                  >
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0 transition ${
                      selectedOnlineChannel === 'upi' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-emerald-50 text-emerald-700'
                    }`}>
                      <Icon name="qrcode" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-black text-gray-900 flex items-center justify-between">
                        <span>UPI Instant &amp; QR Code</span>
                        <span className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-extrabold">Zero Fee</span>
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        Google Pay, PhonePe, Paytm, CRED &amp; Scan QR
                      </div>
                      <div className="mt-2 text-[10px] font-extrabold text-emerald-700 flex items-center gap-1 group-hover:underline">
                        <span>Pay with UPI via Razorpay</span>
                        <Icon name="arrow-right" className="text-[9px]" />
                      </div>
                    </div>
                  </button>

                  {/* Cards */}
                  <button
                    type="button"
                    onClick={() => handleInitiateOnlinePayment('card')}
                    className={`p-3.5 rounded-2xl border text-left transition flex items-start gap-3 cursor-pointer group ${
                      selectedOnlineChannel === 'card'
                        ? 'border-2 border-emerald-600 bg-emerald-50/70 shadow-sm ring-1 ring-emerald-500'
                        : 'border-gray-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/20'
                    }`}
                  >
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0 transition ${
                      selectedOnlineChannel === 'card' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-blue-50 text-blue-700'
                    }`}>
                      <Icon name="credit-card" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-black text-gray-900 flex items-center justify-between">
                        <span>Credit / Debit Card</span>
                        <span className="text-[9px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-extrabold">Instant OTP</span>
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        Visa, Mastercard, RuPay, Maestro &amp; Diners Club
                      </div>
                      <div className="mt-2 text-[10px] font-extrabold text-emerald-700 flex items-center gap-1 group-hover:underline">
                        <span>Pay with Card via Razorpay</span>
                        <Icon name="arrow-right" className="text-[9px]" />
                      </div>
                    </div>
                  </button>

                  {/* NetBanking */}
                  <button
                    type="button"
                    onClick={() => handleInitiateOnlinePayment('netbanking')}
                    className={`p-3.5 rounded-2xl border text-left transition flex items-start gap-3 cursor-pointer group ${
                      selectedOnlineChannel === 'netbanking'
                        ? 'border-2 border-emerald-600 bg-emerald-50/70 shadow-sm ring-1 ring-emerald-500'
                        : 'border-gray-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/20'
                    }`}
                  >
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0 transition ${
                      selectedOnlineChannel === 'netbanking' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-purple-50 text-purple-700'
                    }`}>
                      <Icon name="building-columns" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-black text-gray-900 flex items-center justify-between">
                        <span>NetBanking</span>
                        <span className="text-[9px] px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 font-extrabold">50+ Banks</span>
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        HDFC, ICICI, SBI, Axis, Kotak &amp; all major banks
                      </div>
                      <div className="mt-2 text-[10px] font-extrabold text-emerald-700 flex items-center gap-1 group-hover:underline">
                        <span>Pay via NetBanking (Razorpay)</span>
                        <Icon name="arrow-right" className="text-[9px]" />
                      </div>
                    </div>
                  </button>

                  {/* Wallets */}
                  <button
                    type="button"
                    onClick={() => handleInitiateOnlinePayment('wallet')}
                    className={`p-3.5 rounded-2xl border text-left transition flex items-start gap-3 cursor-pointer group ${
                      selectedOnlineChannel === 'wallet'
                        ? 'border-2 border-emerald-600 bg-emerald-50/70 shadow-sm ring-1 ring-emerald-500'
                        : 'border-gray-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/20'
                    }`}
                  >
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0 transition ${
                      selectedOnlineChannel === 'wallet' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-amber-50 text-amber-700'
                    }`}>
                      <Icon name="wallet" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-black text-gray-900 flex items-center justify-between">
                        <span>Digital Wallets</span>
                        <span className="text-[9px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-extrabold">1-Click</span>
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        PhonePe, Paytm, Mobikwik, Freecharge, Airtel
                      </div>
                      <div className="mt-2 text-[10px] font-extrabold text-emerald-700 flex items-center gap-1 group-hover:underline">
                        <span>Pay with Wallet via Razorpay</span>
                        <Icon name="arrow-right" className="text-[9px]" />
                      </div>
                    </div>
                  </button>
                </div>

                {/* --- EXPANDED CARD PAYMENT & SAVED CARDS SECTION --- */}
                {selectedOnlineChannel === 'card' && (
                  <div className="p-4 rounded-2xl bg-white border-2 border-emerald-500/70 shadow-xs space-y-4 animate-fade-in" data-testid="card-payment-panel">
                    {/* Header with Navigation Tabs */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => { setCardTab('saved'); setCardActionFeedback(null); }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                            cardTab === 'saved'
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                        >
                          <Icon name="credit-card" className="text-[11px]" />
                          <span>Saved Cards ({savedCards.length})</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => { setCardTab('new'); setCardActionFeedback(null); }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                            cardTab === 'new'
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                        >
                          <Icon name="plus" className="text-[10px]" />
                          <span>Add New Card</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handlePlaceOrderSubmit('card', 'card')}
                        className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 hover:underline cursor-pointer"
                        title="Open official Razorpay modal directly"
                      >
                        <span>Open Razorpay Modal</span>
                        <Icon name="arrow-up-right-from-square" className="text-[10px]" />
                      </button>
                    </div>

                    {/* Feedback Alert Notice */}
                    {cardActionFeedback && (
                      <div className={`p-3 rounded-xl text-xs font-medium flex items-center justify-between gap-2 ${
                        cardActionFeedback.type === 'success'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-red-50 text-red-700 border border-red-200'
                      }`}>
                        <div className="flex items-center gap-2">
                          <Icon name={cardActionFeedback.type === 'success' ? 'circle-check' : 'circle-exclamation'} className={cardActionFeedback.type === 'success' ? 'text-brand-600' : 'text-danger'} />
                          <span>{cardActionFeedback.text}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setCardActionFeedback(null)}
                          className="text-gray-400 hover:text-gray-600 text-sm cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    )}

                    {/* TAB 1: SAVED CARDS LIST */}
                    {cardTab === 'saved' && (
                      <div className="space-y-3">
                        {savedCards.length === 0 ? (
                          <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-3">
                            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto text-lg">
                              <Icon name="credit-card" />
                            </div>
                            <div>
                              <div className="text-xs font-black text-gray-900">Secure Card Payment via Razorpay</div>
                              <div className="text-[11px] text-gray-500 max-w-sm mx-auto mt-1 leading-relaxed">
                                Enter your card details directly inside the official Razorpay payment dashboard. You can also save your card securely there for future checkouts.
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handlePlaceOrderSubmit('card', 'card')}
                              disabled={loading || paymentProcessing.isOpen}
                              className="mt-1 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition cursor-pointer inline-flex items-center gap-2 disabled:opacity-50"
                            >
                              <Icon name="lock" className="text-xs" />
                              <span>Pay ₹{summary.grand_total || totalPayable} with Card via Razorpay</span>
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            <div className="text-[11px] font-bold text-gray-600 uppercase tracking-wider flex items-center justify-between">
                              <span>Select a card to pay</span>
                              <span className="text-emerald-700 font-semibold lowercase">RBI Tokenized</span>
                            </div>

                            <div className="grid grid-cols-1 gap-2.5">
                              {savedCards.map((card) => {
                                const isSelected = selectedSavedCardId === card.id;
                                const isVisa = (card.provider || '').toLowerCase().includes('visa');
                                const isMaster = (card.provider || '').toLowerCase().includes('master');
                                const isRupay = (card.provider || '').toLowerCase().includes('rupay');
                                const isAmex = (card.provider || '').toLowerCase().includes('amex');

                                return (
                                  <div
                                    key={card.id}
                                    onClick={() => setSelectedSavedCardId(card.id)}
                                    className={`p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 cursor-pointer ${
                                      isSelected
                                        ? 'border-2 border-emerald-600 bg-emerald-50/50 shadow-xs ring-1 ring-emerald-500'
                                        : 'border-gray-200 bg-white hover:border-emerald-300 hover:bg-gray-50/50'
                                    }`}
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <input
                                        type="radio"
                                        name="selected_saved_card"
                                        checked={isSelected}
                                        onChange={() => setSelectedSavedCardId(card.id)}
                                        className="w-4 h-4 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                      />
                                      <div className="w-10 h-8 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0">
                                        {isVisa ? (
                                          <Icon name="cc-visa" className="text-blue-700 text-lg" />
                                        ) : isMaster ? (
                                          <Icon name="cc-mastercard" className="text-red-500 text-lg" />
                                        ) : isRupay ? (
                                          <span className="text-[10px] font-black text-emerald-700 tracking-tighter">RuPay</span>
                                        ) : isAmex ? (
                                          <Icon name="cc-amex" className="text-sky-600 text-lg" />
                                        ) : (
                                          <Icon name="credit-card" className="text-gray-600 text-base" />
                                        )}
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-xs font-black text-gray-900 flex items-center gap-2">
                                          <span>{card.provider || 'Bank Card'}</span>
                                          {card.is_default && (
                                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-extrabold">Default</span>
                                          )}
                                        </div>
                                        <div className="text-[11px] text-gray-500 font-mono tracking-wider">
                                          •••• •••• •••• {card.last4}
                                          {card.expiry_month && card.expiry_year && (
                                            <span className="ml-2 text-gray-400 font-sans">
                                              (Exp {String(card.expiry_month).padStart(2, '0')}/{String(card.expiry_year).slice(-2)})
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                      <button
                                        type="button"
                                        onClick={(e) => handleDeleteSavedCard(card.id, e)}
                                        className="w-7 h-7 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition flex items-center justify-center cursor-pointer"
                                        title="Remove saved card"
                                      >
                                        <Icon name="trash-can" className="text-xs" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Selected Card Action Box */}
                            {selectedSavedCardId && (
                              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-2 text-xs text-gray-600">
                                  <label htmlFor="saved_card_cvv" className="font-semibold text-gray-700">Security CVV:</label>
                                  <input
                                    id="saved_card_cvv"
                                    type="password"
                                    maxLength={4}
                                    placeholder="•••"
                                    value={savedCardCvv}
                                    onChange={(e) => setSavedCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                                    className="w-16 px-2.5 py-1 rounded-xl border border-gray-300 text-center font-mono text-xs focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500"
                                  />
                                  <span className="text-[10px] text-gray-400">(3 or 4 digits)</span>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handlePlaceOrderSubmit('card', 'card')}
                                  disabled={loading || paymentProcessing.isOpen}
                                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                  <Icon name="lock" className="text-[10px]" />
                                  <span>Pay ₹{summary.grand_total || totalPayable} with Selected Card</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB 2: PAY VIA RAZORPAY SECURE CARD CHECKOUT */}
                    {cardTab === 'new' && (
                      <div className="space-y-4">
                        <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-white shadow-md space-y-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-sm font-black border border-emerald-500/30">
                                <Icon name="shield-halved" />
                              </div>
                              <div>
                                <div className="text-xs font-black tracking-wide uppercase text-white/95">
                                  Official Razorpay Card Checkout
                                </div>
                                <div className="text-[10px] text-emerald-400/90 font-medium">
                                  RBI Tokenization &amp; 3D-Secure Protected
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 text-lg text-white/70">
                              <Icon name="cc-visa" className="text-blue-400" />
                              <Icon name="cc-mastercard" className="text-amber-400" />
                              <span className="text-[10px] font-black text-emerald-400 px-1 py-0.5 rounded bg-white/10">RuPay</span>
                            </div>
                          </div>

                          <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-2 text-xs text-white/80">
                            <div className="flex items-start gap-2">
                              <Icon name="circle-check" className="text-emerald-400 text-xs mt-0.5 shrink-0" />
                              <span>Card details are entered directly inside <strong>Razorpay's</strong> encrypted banking modal.</span>
                            </div>
                            <div className="flex items-start gap-2">
                              <Icon name="circle-check" className="text-emerald-400 text-xs mt-0.5 shrink-0" />
                              <span>Check <strong>"Save card for future payments"</strong> in Razorpay to automatically save your card to your ADAB account.</span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handlePlaceOrderSubmit('card', 'card')}
                            disabled={loading || paymentProcessing.isOpen}
                            className="w-full py-3 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs sm:text-sm transition shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                          >
                            <Icon name="lock" className="text-xs" />
                            <span>Proceed to Pay ₹{summary.grand_total || totalPayable} with Card on Razorpay</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Seamless Flow Instruction Callout */}
                <div className="p-3 rounded-2xl bg-gradient-to-r from-emerald-50/60 to-blue-50/60 border border-emerald-200/80 text-xs text-gray-700 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-xs shrink-0 font-bold">
                      <Icon name="lock" />
                    </div>
                    <div className="text-[11px] leading-tight">
                      <strong className="text-gray-900">Zero Card/Bank Details Stored:</strong> Your sensitive financial details are encrypted and processed directly by Razorpay's certified banking gateway.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 2. Cash on Delivery Sub-panel */}
            {paymentMethod === 'cod' && (
              <div className="pt-3 border-t border-gray-100 space-y-2 animate-fade-in">
                <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 text-amber-950 text-xs space-y-1.5">
                  <div className="font-extrabold flex items-center gap-2 text-amber-900 text-sm">
                    <Icon name="hand-holding-dollar" className="text-base" />
                    <span>Pay ₹{totalPayable} at Your Doorstep</span>
                  </div>
                  <div className="text-xs text-amber-800 leading-relaxed">
                    Our verified delivery partner will collect the exact amount. You can pay via <strong>Cash</strong> or scan the rider's <strong>Doorstep UPI QR</strong> code upon delivery.
                  </div>
                  <div className="pt-1 flex items-center gap-2 text-[10px] text-amber-700 font-bold">
                    <span className="px-2 py-0.5 rounded-md bg-white border border-amber-200">
                      <Icon name="shield-halved" className="mr-1 text-emerald-600" /> Zero Handling Fee
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white border border-amber-200">
                      <Icon name="receipt" className="mr-1 text-blue-600" /> Instant Digital Receipt
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* QA Gateway Simulation Bar (Dev & Test Feature - Placed unobtrusively at footer) */}
            <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
              <div className="flex items-center gap-1.5 text-gray-600 font-bold text-[11px]">
                <Icon name="flask" className="text-purple-600 text-xs" />
                <span>Payment Simulation:</span>
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <label className="flex items-center gap-1.5 cursor-pointer text-gray-600 hover:text-gray-900">
                  <input
                    type="checkbox"
                    checked={simulateFailure}
                    onChange={(e) => {
                      setSimulateFailure(e.target.checked);
                      if (e.target.checked) setSimulateCancellation(false);
                    }}
                    className="w-3.5 h-3.5 text-red-600 rounded border-gray-300 focus:ring-red-500"
                  />
                  <span className="font-bold text-red-700">Simulate Failure</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer text-gray-600 hover:text-gray-900">
                  <input
                    type="checkbox"
                    checked={simulateCancellation}
                    onChange={(e) => {
                      setSimulateCancellation(e.target.checked);
                      if (e.target.checked) setSimulateFailure(false);
                    }}
                    className="w-3.5 h-3.5 text-amber-600 rounded border-gray-300 focus:ring-amber-500"
                  />
                  <span className="font-bold text-amber-700">Simulate Cancel</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* RIGHT COLUMN: STICKY ORDER SUMMARY, BILL & CTA (lg:col-span-5 xl:col-5)   */}
        {/* ========================================================================= */}
        <div className="lg:col-span-5 xl:col-span-5 lg:sticky lg:top-32 space-y-4">
          {/* Card: Step 3 - Order Review & Final Bill */}
          <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-3.5">
            <div className="font-extrabold text-sm sm:text-base text-gray-900 flex items-center justify-between pb-2.5 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 text-xs flex items-center justify-center font-bold">
                  3
                </span>
                <span>Review Items &amp; Total</span>
              </div>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700">
                {items.length} {items.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            {/* Items List Preview */}
            <div className="space-y-2 text-xs divide-y divide-gray-50 max-h-44 overflow-y-auto hide-scroll pr-1">
              {items.map((it) => (
                <div key={it.cart_item_id || it.id} className="flex justify-between items-center py-2 text-xs">
                  <div className="min-w-0 pr-2">
                    <div className="font-extrabold text-gray-900 truncate">
                      {it.product_name || it.name}
                    </div>
                    <div className="text-[11px] text-gray-500">
                      {it.store_name || it.store || 'Store'} · Qty: {it.quantity} × ₹{it.sell_price || it.price}
                    </div>
                  </div>
                  <span className="font-extrabold text-gray-900 shrink-0">
                    ₹{Number(it.sell_price || it.price) * Number(it.quantity)}
                  </span>
                </div>
              ))}
            </div>

            {/* ============================================================== */}
            {/* ADAB REWARD POINTS REDEMPTION (Day 6 Frontend Task 5: sec-points) */}
            {/* ============================================================== */}
            <div
              id="checkoutRewardsSection"
              data-testid="checkout-rewards-section"
              className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50/40 to-amber-50/30 border border-amber-200/80 shadow-2xs space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center text-sm shadow-xs shrink-0">
                    <Icon name="star" className="fill-current" />
                  </div>
                  <div>
                    <div className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                      <span>ADAB Loyalty Points</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-900 font-extrabold uppercase">
                        {rewardsAccount.tier || 'BRONZE'} TIER
                      </span>
                    </div>
                    <div className="text-[11px] text-amber-800">
                      Balance: <strong id="checkoutAvailablePoints" data-testid="checkout-available-points" className="font-bold">{availablePoints.toLocaleString('en-IN')}</strong> pts (Worth ₹{availablePoints.toFixed(2)})
                    </div>
                  </div>
                </div>

                {availablePoints > 0 && maxEligiblePoints > 0 ? (
                  <label className="flex items-center gap-2 cursor-pointer select-none bg-white px-3 py-1.5 rounded-xl border border-amber-300 shadow-2xs hover:bg-amber-50/50 transition">
                    <input
                      type="checkbox"
                      id="useRewardPointsToggle"
                      data-testid="use-reward-points-toggle"
                      checked={useRewardPoints}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setUseRewardPoints(checked);
                        if (checked && appliedRewardPoints === 0) {
                          setAppliedRewardPoints(maxEligiblePoints);
                        }
                      }}
                      className="w-4 h-4 text-emerald-600 rounded border-gray-300 focus:ring-emerald-500 cursor-pointer accent-brand-700"
                    />
                    <span className="text-xs font-extrabold text-amber-950">
                      Apply Points
                    </span>
                  </label>
                ) : (
                  <span className="text-[10px] font-bold text-gray-500 bg-gray-100 px-2.5 py-1 rounded-full">
                    {availablePoints === 0 ? '0 Points Available' : 'Max 50% Met'}
                  </span>
                )}
              </div>

              {useRewardPoints && maxEligiblePoints > 0 && (
                <div className="pt-2 border-t border-amber-200/60 space-y-2 animate-fade-in text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white/70 p-2.5 rounded-xl border border-amber-200/50">
                    <div className="text-[11px] text-amber-900">
                      <span>Applying </span>
                      <strong className="font-extrabold text-amber-950">{effectivePointsToRedeem} pts</strong>
                      <span> = </span>
                      <strong className="font-extrabold text-emerald-700">₹{rewardPointsDeduction.toFixed(2)} off</strong>
                      <div className="text-[10px] text-amber-700/80 mt-0.5">
                        1 pt = ₹1 off · Max {maxEligiblePoints} pts on this order (50% max)
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="number"
                        id="rewardPointsInput"
                        data-testid="reward-points-input"
                        min="1"
                        max={maxEligiblePoints}
                        value={appliedRewardPoints > 0 ? appliedRewardPoints : maxEligiblePoints}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          if (isNaN(val) || val <= 0) {
                            setAppliedRewardPoints(0);
                          } else {
                            setAppliedRewardPoints(Math.min(val, maxEligiblePoints));
                          }
                        }}
                        className="w-20 px-2 py-1 text-xs font-mono font-bold border border-amber-300 rounded-lg text-center bg-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                      <button
                        type="button"
                        onClick={() => setAppliedRewardPoints(maxEligiblePoints)}
                        className="px-2.5 py-1 text-[10px] font-extrabold bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition cursor-pointer"
                      >
                        Max
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Breakdown Rows */}
            <div className="pt-2 space-y-2 text-xs text-gray-600 border-t border-gray-100">
              <div className="bill-row">
                <span>Items Subtotal</span>
                <span className="font-bold text-gray-900">₹{subtotal}</span>
              </div>
              <div className="bill-row">
                <span className="flex items-center gap-1.5">
                  <span>
                    Delivery Fee ({deliverySpeed === 'fast' ? 'Express 14–45m' : deliverySpeed === 'same' ? 'Same-Day' : 'Store Pickup'})
                  </span>
                  {fee === 0 && deliverySpeed !== 'pickup' && (
                    <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded-md font-bold">
                      ₹499+ Free
                    </span>
                  )}
                </span>
                <span className="font-bold text-gray-900">
                  {fee === 0 ? <span className="text-emerald-600 font-bold">FREE</span> : `₹${fee}`}
                </span>
              </div>
              {deliverySpeed === 'same' && selectedSlot && (
                <div className="bill-row text-[11px] text-blue-800 bg-blue-50/60 p-1.5 rounded-lg">
                  <span className="flex items-center gap-1">
                    <Icon name="clock" className="text-blue-600" />
                    <span>Scheduled Slot Window</span>
                  </span>
                  <span className="font-extrabold text-blue-900">
                    {selectedSlot.date_label} ({selectedSlot.label})
                  </span>
                </div>
              )}
              {discount > 0 && (
                <div className="bill-row text-emerald-700 font-medium">
                  <span className="flex items-center gap-1.5">
                    <Icon name="tag" className="text-xs text-emerald-600" />
                    <span>Coupon Savings {appliedCouponCode ? `(${appliedCouponCode})` : ''}</span>
                  </span>
                  <span className="font-bold">-₹{discount}</span>
                </div>
              )}
              {rewardPointsDeduction > 0 && (
                <div
                  id="rewardPointsBillRow"
                  data-testid="reward-points-bill-row"
                  className="bill-row text-amber-900 bg-amber-50/80 p-1.5 rounded-lg border border-amber-200/60"
                >
                  <span className="flex items-center gap-1.5">
                    <Icon name="star" className="text-amber-500 text-xs fill-current" />
                    <span>Reward Points Applied (-{effectivePointsToRedeem} pts)</span>
                  </span>
                  <span className="font-extrabold text-amber-800">-₹{rewardPointsDeduction.toFixed(2)}</span>
                </div>
              )}
              {walletDeduction > 0 && (
                <div className="bill-row text-purple-700 bg-purple-50/70 p-1.5 rounded-lg">
                  <span className="flex items-center gap-1.5">
                    <Icon name="wallet" className="text-purple-600" />
                    <span>ADAB Wallet Balance Applied</span>
                  </span>
                  <span className="font-extrabold">-₹{walletDeduction.toFixed(2)}</span>
                </div>
              )}
              <div className="bill-row border-t border-dashed pt-2.5">
                <span className="font-black text-gray-900 text-sm sm:text-base">Total Payable</span>
                <span className="font-black text-emerald-800 text-xl">₹{totalPayable}</span>
              </div>
            </div>

            {/* Reward Points Banner */}
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
              <Icon name="star" className="text-amber-500 text-xs shrink-0 fill-current" />
              <span>
                You will earn <strong className="font-bold">{pointsEarned}</strong> ADAB reward points on this order!
              </span>
            </div>

            {/* Action Buttons with Double-Click Guard */}
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => handlePlaceOrderSubmit()}
                disabled={loading || items.length === 0 || isSubmittingRef.current || paymentProcessing.isOpen}
                className="w-full bg-brand-700 hover:bg-brand-800 text-white text-base font-extrabold py-3.5 px-4 rounded-2xl shadow-lg transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading || paymentProcessing.isOpen ? (
                  <>
                    <Icon name="spinner" className="animate-spin" />
                    <span>Processing Order...</span>
                  </>
                ) : (
                  <>
                    <Icon name="lock" className="text-sm" />
                    <span>Place Order · Pay ₹{totalPayable}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onBackToCart}
                className="w-full text-center text-xs font-bold text-gray-500 hover:text-gray-800 py-1.5 cursor-pointer transition"
              >
                ← Return to Cart
              </button>
            </div>

            {/* Security Guarantee Strip */}
            <div className="pt-2 border-t border-gray-100 flex items-center justify-center gap-3 text-[10px] text-gray-400 font-semibold">
              <span className="flex items-center gap-1">
                <Icon name="shield-halved" className="text-emerald-600" />
                <span>256-Bit SSL</span>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Icon name="bolt" className="text-amber-500" />
                <span>Instant Dispatch</span>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Icon name="certificate" className="text-blue-500" />
                <span>100% Genuine</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Address Selector Drawer / Modal */}
      <AddressModal
        isOpen={isAddressModalOpen}
        onClose={() => setIsAddressModalOpen(false)}
        selectedAddressId={selectedAddressId}
        onSelectAddress={selectAddress}
      />

      {paymentProcessing.isOpen && (typeof document !== 'undefined' ? createPortal(
        <div
          id="paymentProcessingModal"
          className="fixed inset-0 top-0 left-0 right-0 bottom-0 w-full h-full min-h-dvh z-[99999] flex items-center justify-center p-3 sm:p-4 animate-fade-in"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100%',
            height: '100%',
            zIndex: 99999,
            backgroundColor: 'rgba(0, 0, 0, 0.72)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)'
          }}
        >
          <div className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl p-6 text-center space-y-5 animate-scale-up border border-gray-100 overflow-hidden">
            {/* Top Security & Method Badge */}
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 text-[11px]">
              <span className="font-extrabold text-emerald-800 flex items-center gap-1.5">
                <Icon name="lock" className="text-xs" />
                <span>256-Bit SSL Encrypted</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 font-extrabold uppercase text-[10px]">
                {getBackendPaymentMethod()}
              </span>
            </div>

            {/* --- STATE 1, 2, 3: INITIATING / AUTHORIZING / PAID --- */}
            {paymentProcessing.step !== 'failed' && paymentProcessing.step !== 'cancelled' && (
              <div className="space-y-4">
                {/* Visual Animated Center */}
                <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                  {paymentProcessing.step === 'paid' ? (
                    <div className="w-20 h-20 rounded-full bg-emerald-500 text-white flex items-center justify-center text-4xl shadow-lg shadow-emerald-200 animate-scale-up">
                      <Icon name="check" />
                    </div>
                  ) : (
                    <>
                      <div className="absolute inset-0 rounded-full border-4 border-emerald-100 animate-ping opacity-25"></div>
                      <div className="w-18 h-18 rounded-full border-4 border-emerald-600 border-t-transparent animate-spin flex items-center justify-center"></div>
                      <div className="absolute inset-0 flex items-center justify-center text-emerald-700 text-2xl">
                        {paymentProcessing.step === 'initiating' ? (
                          <Icon name="bolt" />
                        ) : (
                          <Icon name="shield-halved" className="animate-pulse" />
                        )}
                      </div>
                    </>
                  )}
                </div>

                {/* Status Heading & Subtext */}
                <div className="space-y-1">
                  <h3 className="font-black text-lg text-gray-900 leading-tight">
                    {paymentProcessing.step === 'initiating' && 'Initiating Secure Payment...'}
                    {paymentProcessing.step === 'authorizing' && 'Authorizing with Gateway...'}
                    {paymentProcessing.step === 'paid' && 'Payment Authorized Successfully!'}
                  </h3>
                  <p className="text-xs text-gray-500 font-medium">
                    {paymentProcessing.step === 'initiating' && 'Allocating intent session & creating security token'}
                    {paymentProcessing.step === 'authorizing' &&
                      `Validating payment for ₹${totalPayable} with bank provider`}
                    {paymentProcessing.step === 'paid' &&
                      'Finalizing order & committing multi-seller inventory split'}
                  </p>
                </div>

                {/* Animated 3-Step Timeline (Initiating -> Authorizing -> Paid) */}
                <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100 space-y-2.5 text-left text-xs">
                  {/* Step 1: Initiating */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {paymentProcessing.step === 'initiating' ? (
                        <Icon name="spinner" className="animate-spin text-emerald-600" />
                      ) : (
                        <Icon name="circle-check" className="text-emerald-600" />
                      )}
                      <span
                        className={
                          paymentProcessing.step === 'initiating'
                            ? 'font-black text-gray-900'
                            : 'text-gray-600 font-semibold'
                        }
                      >
                        1. Payment Intent Initiation
                      </span>
                    </div>
                    <span className="text-[10px] text-gray-400 font-mono">
                      {paymentProcessing.intentId
                        ? `#${paymentProcessing.intentId.slice(0, 10)}...`
                        : 'Creating...'}
                    </span>
                  </div>

                  {/* Step 2: Authorizing */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {paymentProcessing.step === 'initiating' ? (
                        <Icon name="circle" className="text-gray-300" />
                      ) : paymentProcessing.step === 'authorizing' ? (
                        <Icon name="spinner" className="animate-spin text-emerald-600" />
                      ) : (
                        <Icon name="circle-check" className="text-emerald-600" />
                      )}
                      <span
                        className={
                          paymentProcessing.step === 'authorizing'
                            ? 'font-black text-gray-900'
                            : 'text-gray-600 font-semibold'
                        }
                      >
                        2. Bank / Gateway Authorization
                      </span>
                    </div>
                    <span className="text-[10px] text-gray-400 font-medium">
                      {paymentProcessing.step === 'initiating'
                        ? 'Pending'
                        : paymentProcessing.step === 'authorizing'
                        ? 'Validating'
                        : 'Approved ✓'}
                    </span>
                  </div>

                  {/* Step 3: Paid */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {paymentProcessing.step === 'paid' ? (
                        <Icon name="circle-check" className="text-emerald-600" />
                      ) : (
                        <Icon name="circle" className="text-gray-300" />
                      )}
                      <span
                        className={
                          paymentProcessing.step === 'paid'
                            ? 'font-black text-emerald-800'
                            : 'text-gray-400 font-medium'
                        }
                      >
                        3. Order Confirmed &amp; Paid
                      </span>
                    </div>
                    <span className="text-[10px] text-gray-400 font-medium">
                      {paymentProcessing.step === 'paid' ? 'Completed ✓' : 'Awaiting'}
                    </span>
                  </div>
                </div>

                {/* Graceful Cancel Option during Authorizing */}
                {paymentProcessing.step === 'authorizing' && (
                  <button
                    type="button"
                    onClick={handleCancelPayment}
                    className="text-xs font-bold text-gray-400 hover:text-red-600 cursor-pointer transition pt-1"
                  >
                    <Icon name="xmark" className="mr-1" /> Cancel Payment
                  </button>
                )}
              </div>
            )}

            {/* --- STATE 4: PAYMENT FAILURE & RETRY OPTIONS --- */}
            {paymentProcessing.step === 'failed' && (
              <div className="space-y-4 animate-fade-in">
                {/* Warning Icon */}
                <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-3xl mx-auto shadow-sm">
                  <Icon name="triangle-exclamation" />
                </div>

                <div className="space-y-1">
                  <h3 className="font-black text-lg text-gray-900">Payment Authorization Failed</h3>
                  <p className="text-xs text-red-700 font-medium bg-red-50 p-2.5 rounded-xl border border-red-200">
                    {paymentProcessing.error || 'Your bank or card issuer declined the transaction.'}
                  </p>
                </div>

                {/* Preserved State Notice */}
                <div className="p-3 bg-gray-50 border border-gray-100 rounded-2xl text-[11px] text-gray-600 text-left space-y-1">
                  <div className="font-extrabold text-gray-900 flex items-center gap-1.5">
                    <Icon name="circle-check" className="text-emerald-600" />
                    <span>Your cart and delivery address are 100% saved!</span>
                  </div>
                  <div>No amount was deducted. You can retry with this method or switch to another option.</div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2 pt-1">
                  {/* Option 1: Retry Payment */}
                  <button
                    type="button"
                    disabled={paymentProcessing.isRetrying}
                    onClick={handleRetryPayment}
                    className="w-full py-3.5 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer disabled:bg-gray-400"
                  >
                    {paymentProcessing.isRetrying ? (
                      <>
                        <Icon name="spinner" className="animate-spin" />
                        <span>Retrying Payment ({paymentProcessing.retryCount + 1})...</span>
                      </>
                    ) : (
                      <>
                        <Icon name="rotate-right" />
                        <span>
                          Retry Payment ({getBackendPaymentMethod()})
                          {paymentProcessing.retryCount > 0 ? ` · Try #${paymentProcessing.retryCount + 1}` : ''}
                        </span>
                      </>
                    )}
                  </button>

                  {/* Option 2: 1-Click Fallback to Cash on Delivery */}
                  {paymentMethod !== 'cod' && (
                    <button
                      type="button"
                      onClick={handleFallbackToCOD}
                      className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-amber-950 font-extrabold text-xs rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Icon name="money-bill-wave" />
                      <span>Pay via Cash on Delivery Instead (Zero Hassle)</span>
                    </button>
                  )}

                  {/* Option 3: Switch Payment Method */}
                  <button
                    type="button"
                    onClick={handleSwitchPaymentMethod}
                    className="w-full py-2.5 border border-gray-200 text-gray-700 font-bold text-xs rounded-xl hover:bg-gray-100 transition cursor-pointer"
                  >
                    Switch to Another Payment Method
                  </button>
                </div>
              </div>
            )}

            {/* --- STATE 5: PAYMENT CANCELLED GRACEFULLY --- */}
            {paymentProcessing.step === 'cancelled' && (
              <div className="space-y-4 animate-fade-in">
                {/* Cancellation Icon */}
                <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center text-3xl mx-auto shadow-sm">
                  <Icon name="ban" />
                </div>

                <div className="space-y-1">
                  <h3 className="font-black text-lg text-gray-900">Payment Cancelled</h3>
                  <p className="text-xs text-gray-500 font-medium">
                    You chose to cancel the payment authorization. No money was deducted from your account.
                  </p>
                </div>

                {/* Assurance Card */}
                <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-2xl text-[11px] text-emerald-900 text-left flex items-start gap-2">
                  <Icon name="shield-halved" className="text-emerald-600 text-sm mt-0.5 shrink-0" />
                  <div>
                    <span className="font-extrabold">All items and delivery address preserved:</span>
                    <div className="text-emerald-800 text-[10px] mt-0.5">
                      Your cart is ready and your slot is held. You can complete payment at any time.
                    </div>
                  </div>
                </div>

                {/* Cancellation Actions */}
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={handleRetryPayment}
                    className="w-full py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Icon name="play" />
                    <span>Resume &amp; Try Payment Again</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResumeFromCancelled}
                    className="w-full py-2.5 border border-gray-200 text-gray-700 font-bold text-xs rounded-xl hover:bg-gray-100 transition cursor-pointer"
                  >
                    Change Payment Method
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPaymentProcessing({
                        isOpen: false,
                        step: 'idle',
                        intentId: null,
                        error: null,
                        failureReason: null,
                        isRetrying: false,
                        retryCount: 0
                      });
                      onBackToCart();
                    }}
                    className="w-full text-center text-xs text-gray-400 hover:text-gray-700 py-1 cursor-pointer font-semibold"
                  >
                    ← Return to Cart
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>,
        document.body
      ) : null)}
    </div>
  );
}

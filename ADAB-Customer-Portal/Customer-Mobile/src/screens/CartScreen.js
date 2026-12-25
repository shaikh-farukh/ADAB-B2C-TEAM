import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Home,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  X,
} from 'lucide-react-native';
import ProductPlaceholder from '../components/ui/ProductPlaceholder';
import QuantityStepper from '../components/ui/QuantityStepper';
import { DELIVERY_ETA, formatPrice, formatStoreName } from '../constants/branding';
import { useApp } from '../context/AppContext';
import { CartAPI } from '../services/api';
import { COLORS, FONTS, GRADIENTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';

/**
 * Step 13: Shopping Cart Screen (100% Parity with Stitch CartCheckout & CartView.jsx)
 * - Store-grouped item cards with verified ticks & 14-45 min ETA
 * - Vibrant orange coupon card + coupon code input
 * - Delivery address card + Pre-checkout validation + Sticky Proceed CTA
 */
export default function CartScreen({ navigation }) {
  const {
    currentUser,
    selectedAddress,
    guestLocation,
    cartData,
    loadingCart,
    totalItemCount,
    coupons,
    updateCartItemById,
    clearCart,
    applyCoupon,
    removeCoupon,
    validationIssues,
    setValidationIssues,
    selectedDeliverySpeed,
    setSelectedDeliverySpeed,
    refreshCart,
    showToast,
  } = useApp();

  const [couponInput, setCouponInput] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [couponErr, setCouponErr] = useState('');
  const [validatingCheckout, setValidatingCheckout] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const items = cartData.items || [];
  const summary = cartData.summary || {};
  const appliedCoupon =
    summary.coupon_code || cartData.cart?.coupon_code || null;

  const subtotal = Number(summary.subtotal || 0);
  const deliveryFee = Number(summary.delivery_fee ?? 29);
  const discount = Number(summary.discount || 0);
  const grandTotal = Number(summary.grand_total ?? Math.max(0, subtotal + deliveryFee - discount));

  const activeCoupon = useMemo(
    () =>
      (coupons || []).find((c) => c?.is_active && !c?.is_expired) || null,
    [coupons]
  );

  // Group items by store
  const storesGrouped = useMemo(() => {
    if (Array.isArray(cartData.stores) && cartData.stores.length > 0) {
      return cartData.stores;
    }
    const map = {};
    items.forEach((it) => {
      const sid = it.store_id || it.seller_id || 'store_default';
      if (!map[sid]) {
        map[sid] = {
          store_id: sid,
          store_name: it.store_name || it.store || 'Neighbourhood Store',
          items: [],
        };
      }
      map[sid].items.push(it);
    });
    return Object.values(map);
  }, [cartData.stores, items]);

  useEffect(() => {
    const pin = selectedAddress?.pincode || guestLocation?.pincode;
    if (pin && items.length > 0) {
      CartAPI.estimateDelivery(pin, selectedDeliverySpeed).catch(() => {});
    }
  }, [selectedAddress?.pincode, guestLocation?.pincode, selectedDeliverySpeed, items.length]);

  const handleApplyCoupon = async (codeOverride = null) => {
    const code = String(codeOverride || couponInput || '')
      .trim()
      .toUpperCase();
    if (!code) {
      setCouponErr('Enter a coupon code.');
      return;
    }
    setApplyingCoupon(true);
    setCouponErr('');
    try {
      await applyCoupon(code);
      setCouponInput('');
    } catch (err) {
      setCouponErr(err.message || 'Invalid coupon code.');
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleProceed = async () => {
    if (!currentUser) {
      showToast('Please sign in to proceed to checkout');
      navigation.navigate('Login', { redirectTo: 'Checkout' });
      return;
    }
    if (!selectedAddress) {
      showToast('Select or add a delivery address to proceed');
      navigation.navigate('Addresses', { returnTo: 'Checkout' });
      return;
    }

    setValidatingCheckout(true);
    try {
      const res = await CartAPI.validateCart({
        cart_id: cartData.cart?.id,
        coupon_code: appliedCoupon || undefined,
        client_subtotal: subtotal,
        client_total: grandTotal,
        client_items: items.map((it) => ({
          listing_id: it.listing_id || it.id,
          name: it.product_name || it.name,
          price: Number(it.sell_price || it.price || 0),
          quantity: Number(it.quantity || 1),
        })),
      });
      const data = res?.data || {};
      const isValid = (data.is_valid ?? data.isValid) === true;
      const issues = data.issues || data.stock_issues || [];
      if (!isValid && issues.length > 0) {
        setValidationIssues(issues);
        showToast('Some items need review before checkout');
        await refreshCart();
        return;
      }
      setValidationIssues([]);
      navigation.navigate('Checkout');
    } catch (err) {
      showToast(err.message || 'Unable to validate cart');
    } finally {
      setValidatingCheckout(false);
    }
  };

  if (loadingCart && items.length === 0) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color={COLORS.brand[700]} />
        <Text style={styles.mutedText}>Loading your cart...</Text>
      </View>
    );
  }

  if (items.length === 0) {
    return (
      <View style={styles.centerBox}>
        <View style={styles.emptyIcon}>
          <ShoppingBag size={30} color={COLORS.brand[700]} />
        </View>
        <Text style={styles.emptyTitle}>Your cart is empty</Text>
        <Text style={styles.mutedText}>
          Add fresh vegetables, dairy, and pantry staples from neighbourhood stores.
        </Text>
        <Pressable
          onPress={() => navigation.navigate('Home')}
          style={styles.startBtn}
        >
          <Text style={styles.startBtnText}>Start Shopping</Text>
        </Pressable>
      </View>
    );
  }

  const addressSummary = selectedAddress
    ? [
        selectedAddress.address_line || selectedAddress.address,
        selectedAddress.city,
        selectedAddress.pincode || selectedAddress.zip,
      ]
        .filter(Boolean)
        .join(', ')
    : guestLocation?.city
    ? `${guestLocation.city}${guestLocation.pincode ? ` (${guestLocation.pincode})` : ''}`
    : 'No saved delivery address selected';

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Meta Bar */}
        <View style={styles.metaBar}>
          <View style={styles.itemsPill}>
            <Text style={styles.itemsPillText}>
              {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'}
            </Text>
          </View>
          {!confirmClear ? (
            <Pressable
              onPress={() => setConfirmClear(true)}
              style={styles.clearCartBtn}
            >
              <Trash2 size={13} color={COLORS.semantic.danger} />
              <Text style={styles.clearCartText}>Clear Cart</Text>
            </Pressable>
          ) : (
            <View style={styles.confirmRow}>
              <Pressable
                onPress={async () => {
                  setConfirmClear(false);
                  await clearCart();
                }}
                style={styles.confirmYes}
              >
                <Text style={styles.confirmYesText}>Confirm Clear</Text>
              </Pressable>
              <Pressable onPress={() => setConfirmClear(false)}>
                <Text style={styles.confirmNoText}>Cancel</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Validation Issues Alert */}
        {validationIssues.length > 0 ? (
          <View style={styles.alertCard}>
            <AlertTriangle size={16} color={COLORS.semantic.warning} />
            <Text style={styles.alertText}>
              {validationIssues.map((i) => i.message || i.name).join(' · ')}
            </Text>
          </View>
        ) : null}

        {/* Store-Grouped Item Cards (Stitch CartCheckout parity) */}
        {storesGrouped.map((storeGroup, gIdx) => {
          const groupItems = storeGroup.items || [];
          return (
            <View key={storeGroup.store_id || gIdx} style={styles.card}>
              <View style={styles.storeHeader}>
                <View style={styles.storeTitleRow}>
                  <Store size={15} color={COLORS.brand[700]} />
                  <Text style={styles.storeTitle} numberOfLines={1}>
                    {formatStoreName(storeGroup.store_name)}
                  </Text>
                  <BadgeCheck size={15} color={COLORS.brand[600]} />
                </View>
                <Text style={styles.etaText}>{DELIVERY_ETA}</Text>
              </View>

              {groupItems.map((it) => {
                const unitPrice = Number(it.sell_price ?? it.price ?? 0);
                const unitMrp = Number(it.mrp || 0);
                const qty = Number(it.quantity || 1);
                const lineTotal = unitPrice * qty;
                const lineMrp = unitMrp * qty;
                const img = it.image_url || it.image;

                return (
                  <View key={it.id} style={styles.itemRow}>
                    <View style={styles.thumbBox}>
                      {img ? (
                        <Image
                          source={{ uri: img }}
                          style={styles.thumbImg}
                          resizeMode="contain"
                        />
                      ) : (
                        <ProductPlaceholder label={it.product_name || it.name} />
                      )}
                    </View>

                    <View style={styles.itemInfo}>
                      <Text style={styles.itemName} numberOfLines={2}>
                        {it.product_name || it.name}
                      </Text>
                      {it.unit ? (
                        <Text style={styles.itemUnit}>{it.unit}</Text>
                      ) : null}
                      <View style={styles.itemPriceLine}>
                        <Text style={styles.itemPrice}>
                          {formatPrice(lineTotal)}
                        </Text>
                        {lineMrp > lineTotal ? (
                          <Text style={styles.itemMrp}>
                            {formatPrice(lineMrp)}
                          </Text>
                        ) : null}
                      </View>
                    </View>

                    <QuantityStepper
                      quantity={qty}
                      onIncrement={() => updateCartItemById(it.id, 1)}
                      onDecrement={() => updateCartItemById(it.id, -1)}
                    />
                  </View>
                );
              })}
            </View>
          );
        })}

        {/* Vibrant Orange Coupon Banner (Stitch CartCheckout parity) */}
        {appliedCoupon ? (
          <LinearGradient
            colors={GRADIENTS.coupon}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.couponCard}
          >
            <View style={styles.couponLeft}>
              <View style={styles.couponIconBox}>
                <Tag size={18} color={COLORS.accent[600]} />
              </View>
              <View style={styles.couponCreamBox}>
                <Text style={styles.couponCreamTitle}>
                  {appliedCoupon} Applied!
                </Text>
                <Text style={styles.couponCreamSub}>
                  Saving {formatPrice(discount)} on this order
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => removeCoupon()}
              style={styles.couponActionBtn}
            >
              <X size={14} color={COLORS.accent[600]} />
              <Text style={styles.couponActionText}>Remove</Text>
            </Pressable>
          </LinearGradient>
        ) : activeCoupon ? (
          <LinearGradient
            colors={GRADIENTS.coupon}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.couponCard}
          >
            <View style={styles.couponLeft}>
              <View style={styles.couponIconBox}>
                <Tag size={18} color={COLORS.accent[600]} />
              </View>
              <View style={styles.couponCreamBox}>
                <Text style={styles.couponCreamTitle} numberOfLines={1}>
                  {activeCoupon.description || `Save with ${activeCoupon.code}`}
                </Text>
                <Text style={styles.couponCreamSub} numberOfLines={1}>
                  Code {activeCoupon.code}
                  {activeCoupon.min_order_value > 0
                    ? ` · Min ₹${parseInt(activeCoupon.min_order_value, 10)}`
                    : ''}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => handleApplyCoupon(activeCoupon.code)}
              disabled={applyingCoupon}
              style={styles.couponActionBtn}
            >
              <Text style={styles.couponActionText}>Apply</Text>
            </Pressable>
          </LinearGradient>
        ) : null}

        {/* Manual Coupon Input */}
        {!appliedCoupon ? (
          <View style={styles.card}>
            <View style={styles.couponInputRow}>
              <TextInput
                value={couponInput}
                onChangeText={(t) => {
                  setCouponInput(t);
                  setCouponErr('');
                }}
                autoCapitalize="characters"
                placeholder="Enter promo code (e.g. ADAB100)"
                placeholderTextColor={COLORS.text.placeholder}
                style={styles.couponInput}
              />
              <Pressable
                onPress={() => handleApplyCoupon()}
                disabled={applyingCoupon}
                style={styles.applyCodeBtn}
              >
                {applyingCoupon ? (
                  <ActivityIndicator size="small" color={COLORS.text.inverse} />
                ) : (
                  <Text style={styles.applyCodeText}>Apply</Text>
                )}
              </Pressable>
            </View>
            {couponErr ? <Text style={styles.errText}>{couponErr}</Text> : null}
          </View>
        ) : null}

        {/* Delivery Speed Pills */}
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Delivery Speed</Text>
          <View style={styles.speedRow}>
            {[
              { id: 'EXPRESS_30M', label: 'Express (14–45m)' },
              { id: 'SAME_DAY', label: 'Same Day Slot' },
              { id: 'STORE_PICKUP', label: 'Store Pickup' },
            ].map((sp) => {
              const normalizedSpeed =
                selectedDeliverySpeed === 'STANDARD'
                  ? 'SAME_DAY'
                  : selectedDeliverySpeed;
              const active = normalizedSpeed === sp.id;
              return (
                <Pressable
                  key={sp.id}
                  onPress={() => setSelectedDeliverySpeed(sp.id)}
                  style={[styles.speedChip, active && styles.speedChipActive]}
                >
                  <Text
                    style={[
                      styles.speedChipText,
                      active && styles.speedChipTextActive,
                    ]}
                  >
                    {sp.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Delivery Address Card */}
        <View style={styles.addressCard}>
          <View style={styles.addressIconBox}>
            <Home size={18} color={COLORS.brand[700]} />
          </View>
          <View style={styles.addressInfo}>
            <Text style={styles.addressTitle}>
              {selectedAddress
                ? `Delivering to ${selectedAddress.label || 'Home'}`
                : 'Delivery Address'}
            </Text>
            <Text style={styles.addressLine} numberOfLines={2}>
              {addressSummary}
            </Text>
          </View>
          <Pressable
            onPress={() =>
              currentUser
                ? navigation.navigate('Addresses', { returnTo: 'Cart' })
                : navigation.navigate('Login', { redirectTo: 'Cart' })
            }
          >
            <Text style={styles.changeText}>
              {currentUser ? 'Change' : 'Sign In'}
            </Text>
          </Pressable>
        </View>

        {/* Itemized INR Bill Summary */}
        <View style={styles.card}>
          <Text style={styles.billTitle}>Bill Summary</Text>
          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Item Total</Text>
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
          {discount > 0 ? (
            <View style={styles.billRow}>
              <Text style={[styles.billLabel, { color: COLORS.brand[700] }]}>
                Coupon Savings
              </Text>
              <Text style={[styles.billVal, { color: COLORS.brand[700] }]}>
                -{formatPrice(discount)}
              </Text>
            </View>
          ) : null}
          <View style={styles.billDivider} />
          <View style={styles.billRow}>
            <Text style={styles.billTotalLabel}>To Pay</Text>
            <Text style={styles.billTotalVal}>{formatPrice(grandTotal)}</Text>
          </View>
        </View>
      </ScrollView>

      {/* Sticky Proceed to Checkout CTA above BottomNav */}
      <View style={styles.stickyFooter}>
        <Pressable
          onPress={handleProceed}
          disabled={validatingCheckout}
          style={({ pressed }) => [
            styles.proceedBtn,
            validatingCheckout && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          {validatingCheckout ? (
            <ActivityIndicator size="small" color={COLORS.text.inverse} />
          ) : (
            <>
              <Text style={styles.proceedText}>
                Proceed to Checkout · {formatPrice(grandTotal)}
              </Text>
              <ArrowRight size={16} color={COLORS.text.inverse} strokeWidth={2.4} />
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.surface.bg,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 12,
  },
  centerBox: {
    flex: 1,
    backgroundColor: COLORS.surface.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 10,
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: COLORS.brand[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: COLORS.text.main,
  },
  mutedText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.muted,
    textAlign: 'center',
  },
  startBtn: {
    marginTop: 6,
    minHeight: 44,
    paddingHorizontal: 22,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[700],
    alignItems: 'center',
    justifyContent: 'center',
  },
  startBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text.inverse,
  },
  metaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemsPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.brand[50],
  },
  itemsPillText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[800],
    fontVariant: ['tabular-nums'],
  },
  clearCartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  clearCartText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.semantic.danger,
  },
  confirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  confirmYes: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.semantic.danger,
  },
  confirmYesText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.text.inverse,
  },
  confirmNoText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text.muted,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: RADII.control,
    backgroundColor: COLORS.semantic.warningBg,
    borderWidth: 1,
    borderColor: COLORS.semantic.amber200,
  },
  alertText: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.semantic.warning,
  },
  card: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 14,
    gap: 12,
    ...SHADOWS.card,
  },
  storeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surface.subtle,
  },
  storeTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  storeTitle: {
    flexShrink: 1,
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text.main,
  },
  etaText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.brand[700],
    fontVariant: ['tabular-nums'],
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumbBox: {
    width: 56,
    height: 56,
    borderRadius: RADII.control,
    backgroundColor: COLORS.surface.subtle,
    padding: 4,
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  itemInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  itemName: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  itemUnit: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.text.subtle,
  },
  itemPriceLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  itemPrice: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.text.main,
    fontVariant: ['tabular-nums'],
  },
  itemMrp: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.text.placeholder,
    textDecorationLine: 'line-through',
    fontVariant: ['tabular-nums'],
  },
  couponCard: {
    borderRadius: RADII.card,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  couponLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  couponIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.surface.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  couponCreamBox: {
    flex: 1,
    backgroundColor: COLORS.accent[100],
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  couponCreamTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  couponCreamSub: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.accent[700],
  },
  couponActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.control,
    backgroundColor: COLORS.surface.card,
  },
  couponActionText: {
    fontFamily: FONTS.extrabold,
    fontSize: 12,
    color: COLORS.accent[600],
  },
  couponInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  couponInput: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    paddingHorizontal: 12,
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  applyCodeBtn: {
    minHeight: 42,
    paddingHorizontal: 16,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[700],
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyCodeText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.inverse,
  },
  errText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.semantic.danger,
  },
  sectionLabel: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  speedRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  speedChip: {
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    backgroundColor: COLORS.surface.subtle,
    justifyContent: 'center',
  },
  speedChipActive: {
    backgroundColor: COLORS.brand[700],
    borderColor: COLORS.brand[700],
  },
  speedChipText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.main,
  },
  speedChipTextActive: {
    color: COLORS.text.inverse,
  },
  addressCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...SHADOWS.card,
  },
  addressIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.brand[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  addressInfo: {
    flex: 1,
    minWidth: 0,
  },
  addressTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  addressLine: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.subtle,
  },
  changeText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.brand[700],
  },
  billTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.text.main,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  billDivider: {
    height: 1,
    backgroundColor: COLORS.surface.subtle,
  },
  billTotalLabel: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.text.main,
  },
  billTotalVal: {
    fontFamily: FONTS.extrabold,
    fontSize: 17,
    color: COLORS.text.main,
    fontVariant: ['tabular-nums'],
  },
  stickyFooter: {
    backgroundColor: COLORS.glass.subHeaderBg,
    borderTopWidth: 1,
    borderTopColor: COLORS.border.subtle,
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingVertical: 10,
  },
  proceedBtn: {
    minHeight: 48,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[700],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  proceedText: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.text.inverse,
    fontVariant: ['tabular-nums'],
  },
  disabled: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.9,
  },
});

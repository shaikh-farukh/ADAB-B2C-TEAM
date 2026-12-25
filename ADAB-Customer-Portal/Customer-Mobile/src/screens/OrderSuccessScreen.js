import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  BadgeCheck,
  CheckCircle2,
  Copy,
  CreditCard,
  MapPin,
  Package,
  Store,
  Truck,
  Zap,
} from 'lucide-react-native';
import { formatPrice, formatStoreName } from '../constants/branding';
import { useApp } from '../context/AppContext';
import { OrderAPI } from '../services/api';
import { COLORS, FONTS, GRADIENTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';

/**
 * Step 16: Order Success Screen (Web OrderSuccessView.jsx + Stitch parity)
 * - Celebration emerald header with order_number copy feedback & 14-30 Mins Express ETA
 * - Hydrates live order from PostgreSQL via OrderAPI.getOrderById
 * - Multi-seller breakdown, delivery address + coordinates, and payment badge
 */
export default function OrderSuccessScreen({ navigation, route }) {
  const { lastPlacedOrder, showToast } = useApp();
  const initialOrder = route?.params?.order || lastPlacedOrder || null;

  const [fullOrder, setFullOrder] = useState(initialOrder);
  const [loading, setLoading] = useState(Boolean(initialOrder?.order_id || initialOrder?.id));
  const [copied, setCopied] = useState(false);

  const orderId = initialOrder?.order_id || initialOrder?.id || fullOrder?.id;

  useEffect(() => {
    if (!orderId) {
      setLoading(false);
      return;
    }
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const res = await OrderAPI.getOrderById(orderId);
        if (active && res?.status === 'success' && res?.data) {
          setFullOrder(res.data);
        }
      } catch {
        // Keep initial order payload on transient fetch error
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [orderId]);

  if (!fullOrder) {
    return (
      <View style={styles.emptyWrap}>
        <Package size={44} color={COLORS.brand[700]} />
        <Text style={styles.emptyTitle}>No recent order details</Text>
        <Text style={styles.emptySub}>
          View your placed orders from the Orders tab.
        </Text>
        <Pressable
          style={styles.primaryBtn}
          onPress={() => navigation.navigate('Orders')}
        >
          <Text style={styles.primaryBtnText}>Go to Orders</Text>
        </Pressable>
      </View>
    );
  }

  const orderNumber =
    fullOrder.order_number ||
    initialOrder?.order_number ||
    `ADAB-${String(orderId || '').slice(0, 8).toUpperCase()}`;

  const grandTotal = Number(
    fullOrder.grand_total ?? initialOrder?.grand_total ?? 0
  );
  const paymentMethod =
    fullOrder.payment_method ||
    initialOrder?.payment_method ||
    'CASH_ON_DELIVERY';
  const paymentStatus = String(
    fullOrder.payment_status ||
      initialOrder?.payment_status ||
      (paymentMethod === 'CASH_ON_DELIVERY' ? 'PENDING' : 'PAID')
  ).toUpperCase();

  const rawAddr =
    fullOrder.delivery_address || initialOrder?.delivery_address || {};
  let deliveryAddress = rawAddr;
  if (typeof rawAddr === 'string') {
    try {
      deliveryAddress = JSON.parse(rawAddr);
    } catch {
      deliveryAddress = { address_line: rawAddr };
    }
  }
  const addressLines = [
    deliveryAddress.address_line ||
      deliveryAddress.address ||
      [
        deliveryAddress.house_number,
        deliveryAddress.building_name,
        deliveryAddress.area_name,
      ]
        .filter(Boolean)
        .join(', '),
    deliveryAddress.landmark,
    deliveryAddress.city,
    deliveryAddress.state,
    deliveryAddress.pincode || deliveryAddress.zip,
  ]
    .filter(Boolean)
    .join(', ');

  const sellerOrders = Array.isArray(fullOrder.seller_orders)
    ? fullOrder.seller_orders
    : [];
  const flatItems = Array.isArray(fullOrder.items) ? fullOrder.items : [];

  const handleCopyOrderNumber = () => {
    setCopied(true);
    showToast(`Order #${orderNumber} copied`);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* 1. Celebration Emerald Header Card */}
      <LinearGradient
        colors={GRADIENTS.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroCard}
      >
        <View style={styles.heroBadgeCircle}>
          <CheckCircle2 size={36} color={COLORS.brand[700]} strokeWidth={2.5} />
        </View>
        <Text style={styles.heroTitle}>Order Confirmed!</Text>
        <Text style={styles.heroSub}>
          Thank you for shopping with your local neighbourhood stores.
        </Text>

        <View style={styles.heroPillsRow}>
          <Pressable
            onPress={handleCopyOrderNumber}
            style={styles.orderNumPill}
          >
            <Text style={styles.orderNumText}>#{orderNumber}</Text>
            <Copy size={13} color={COLORS.text.inverse} />
            {copied ? <Text style={styles.copiedTag}>Copied</Text> : null}
          </Pressable>

          <View style={styles.etaHeroPill}>
            <Zap size={13} color={COLORS.semantic.etaText} />
            <Text style={styles.etaHeroText}>14–30 Mins Express</Text>
          </View>
        </View>

        <View style={styles.heroTotalRow}>
          <Text style={styles.heroTotalLabel}>Total Amount</Text>
          <Text style={styles.heroTotalVal}>{formatPrice(grandTotal)}</Text>
        </View>
      </LinearGradient>

      {loading ? (
        <View style={styles.loadingBanner}>
          <ActivityIndicator size="small" color={COLORS.brand[700]} />
          <Text style={styles.loadingBannerText}>
            Syncing live store dispatch details...
          </Text>
        </View>
      ) : null}

      {/* 2. Delivery Address Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <MapPin size={16} color={COLORS.brand[700]} />
          <Text style={styles.cardTitle}>Delivering To</Text>
          {deliveryAddress.label ? (
            <View style={styles.addrLabelPill}>
              <Text style={styles.addrLabelText}>{deliveryAddress.label}</Text>
            </View>
          ) : null}
        </View>

        {deliveryAddress.recipient_name ||
        deliveryAddress.full_name ||
        deliveryAddress.phone ? (
          <Text style={styles.receiverText}>
            {[
              deliveryAddress.recipient_name || deliveryAddress.full_name,
              deliveryAddress.phone,
            ]
              .filter(Boolean)
              .join(' • ')}
          </Text>
        ) : null}

        <Text style={styles.addrText}>
          {addressLines || 'Saved neighbourhood address'}
        </Text>

        {deliveryAddress.latitude && deliveryAddress.longitude ? (
          <Text style={styles.coordsText}>
            Pinned location ({Number(deliveryAddress.latitude).toFixed(4)},{' '}
            {Number(deliveryAddress.longitude).toFixed(4)})
          </Text>
        ) : null}
      </View>

      {/* 3. Multi-Seller Breakdown Card */}
      {(sellerOrders.length > 0 || flatItems.length > 0) ? (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Store size={16} color={COLORS.brand[700]} />
            <Text style={styles.cardTitle}>
              {sellerOrders.length > 1
                ? `${sellerOrders.length} Neighbourhood Stores`
                : 'Order Items'}
            </Text>
          </View>

          {sellerOrders.length > 0 ? (
            <View style={styles.sellerList}>
              {sellerOrders.map((so, idx) => (
                <View key={so.id || idx} style={styles.sellerBox}>
                  <View style={styles.sellerTop}>
                    <View style={styles.sellerNameRow}>
                      <Text style={styles.sellerName}>
                        {formatStoreName(so.store_name || so.seller_name)}
                      </Text>
                      <BadgeCheck size={14} color={COLORS.brand[600]} />
                    </View>
                    <Text style={styles.sellerSubtotal}>
                      {formatPrice(so.subtotal || so.seller_total || 0)}
                    </Text>
                  </View>
                  {(so.items || []).map((it, iIdx) => (
                    <View key={it.id || iIdx} style={styles.itemRow}>
                      <Text style={styles.itemName} numberOfLines={1}>
                        {it.quantity} × {it.product_name || it.name || 'Item'}
                      </Text>
                      <Text style={styles.itemPrice}>
                        {formatPrice(
                          it.line_total ||
                            Number(
                              it.sell_price ?? it.unit_price ?? it.price ?? 0
                            ) * Number(it.quantity || 1)
                        )}
                      </Text>
                    </View>
                  ))}
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.sellerList}>
              {flatItems.map((it, iIdx) => (
                <View key={it.id || iIdx} style={styles.itemRow}>
                  <Text style={styles.itemName} numberOfLines={1}>
                    {it.quantity} × {it.product_name || it.name || 'Item'}
                  </Text>
                  <Text style={styles.itemPrice}>
                    {formatPrice(it.line_total || Number(it.unit_price || 0) * Number(it.quantity || 1))}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      ) : null}

      {/* 4. Payment Details Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <CreditCard size={16} color={COLORS.brand[700]} />
          <Text style={styles.cardTitle}>Payment Summary</Text>
          <View
            style={[
              styles.payStatusBadge,
              paymentStatus === 'PAID'
                ? styles.payStatusPaid
                : styles.payStatusPending,
            ]}
          >
            <Text
              style={[
                styles.payStatusText,
                paymentStatus === 'PAID'
                  ? styles.payStatusPaidText
                  : styles.payStatusPendingText,
              ]}
            >
              {paymentStatus}
            </Text>
          </View>
        </View>

        <View style={styles.payRow}>
          <Text style={styles.payLabel}>Method</Text>
          <Text style={styles.payVal}>{paymentMethod.replace(/_/g, ' ')}</Text>
        </View>
        <View style={styles.payRow}>
          <Text style={styles.payLabel}>Total Amount</Text>
          <Text style={styles.payValBold}>{formatPrice(grandTotal)}</Text>
        </View>
      </View>

      {/* 5. Action Buttons */}
      <View style={styles.actionsWrap}>
        <Pressable
          style={styles.primaryBtn}
          onPress={() => navigation.navigate('Track', { orderId })}
        >
          <Truck size={18} color={COLORS.text.inverse} />
          <Text style={styles.primaryBtnText}>Track Live Order</Text>
        </Pressable>

        <View style={styles.secondaryRow}>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => navigation.navigate('Orders')}
          >
            <Text style={styles.secondaryBtnText}>View All Orders</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => navigation.navigate('Home')}
          >
            <Text style={styles.secondaryBtnText}>Continue Shopping</Text>
          </Pressable>
        </View>
      </View>

      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.surface.bg },
  scrollContent: {
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingTop: 14,
    gap: 12,
  },
  heroCard: {
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    ...SHADOWS.card,
  },
  heroBadgeCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.text.inverse,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heroTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 22,
    color: COLORS.text.inverse,
  },
  heroSub: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: 'rgba(255,255,255,0.88)',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 14,
  },
  heroPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 14,
  },
  orderNumPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.glass.fill,
    borderWidth: 1,
    borderColor: COLORS.glass.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  orderNumText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text.inverse,
    fontVariant: ['tabular-nums'],
  },
  copiedTag: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.brand[200],
  },
  etaHeroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.semantic.etaBg,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  etaHeroText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.semantic.etaText,
  },
  heroTotalRow: {
    width: '100%',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.18)',
    paddingTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroTotalLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: 'rgba(255,255,255,0.85)',
  },
  heroTotalVal: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: COLORS.text.inverse,
    fontVariant: ['tabular-nums'],
  },
  loadingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.brand[50],
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  loadingBannerText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.brand[800],
  },
  card: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    ...SHADOWS.card,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 8,
  },
  cardTitle: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.text.main,
  },
  addrLabelPill: {
    backgroundColor: COLORS.brand[100],
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  addrLabelText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.brand[800],
  },
  receiverText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
    marginBottom: 3,
  },
  addrText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.text.muted,
  },
  coordsText: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.text.subtle,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  sellerList: { gap: 10 },
  sellerBox: {
    backgroundColor: COLORS.surface.subtle,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    gap: 6,
  },
  sellerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  sellerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  sellerName: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  sellerSubtotal: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.brand[700],
    fontVariant: ['tabular-nums'],
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  itemName: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.muted,
  },
  itemPrice: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.text.main,
    fontVariant: ['tabular-nums'],
  },
  payStatusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  payStatusPaid: { backgroundColor: COLORS.brand[100] },
  payStatusPending: { backgroundColor: COLORS.semantic.etaBg },
  payStatusText: { fontFamily: FONTS.bold, fontSize: 11 },
  payStatusPaidText: { color: COLORS.brand[800] },
  payStatusPendingText: { color: COLORS.semantic.etaText },
  payRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  payLabel: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.muted,
  },
  payVal: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  payValBold: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.brand[700],
    fontVariant: ['tabular-nums'],
  },
  actionsWrap: { gap: 10, marginTop: 4 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.brand[700],
    height: 48,
    borderRadius: RADII.control,
    paddingHorizontal: 18,
  },
  primaryBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.text.inverse,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.border.strong,
    backgroundColor: COLORS.surface.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  emptyWrap: {
    flex: 1,
    backgroundColor: COLORS.surface.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 10,
  },
  emptyTitle: {
    fontFamily: FONTS.bold,
    fontSize: 18,
    color: COLORS.text.main,
  },
  emptySub: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.muted,
    textAlign: 'center',
    marginBottom: 8,
  },
});

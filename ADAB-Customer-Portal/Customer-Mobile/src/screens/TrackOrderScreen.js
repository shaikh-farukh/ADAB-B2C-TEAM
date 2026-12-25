import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  BadgeCheck,
  Check,
  Clock,
  Download,
  FileText,
  MapPin,
  Phone,
  Printer,
  RefreshCw,
  RotateCcw,
  Store,
  Truck,
  X,
} from 'lucide-react-native';
import DeliveryRouteMap from '../components/DeliveryRouteMap';
import GuestAuthGate from '../components/GuestAuthGate';
import { DELIVERY_ETA, formatPrice, formatStoreName } from '../constants/branding';
import { useApp } from '../context/AppContext';
import { OrderAPI } from '../services/api';
import { COLORS, FONTS, GRADIENTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';
import { downloadInvoiceDocument, normalizeInvoiceModel } from '../utils/invoice';

const MILESTONES = [
  { key: 'PLACED', label: 'Order Placed & Confirmed' },
  { key: 'PREPARING', label: 'Packing at Store' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { key: 'DELIVERED', label: 'Delivered' },
];

function getMilestoneIndex(status) {
  const s = String(status || '').toUpperCase();
  if (s === 'DELIVERED') return 3;
  if (s === 'OUT_FOR_DELIVERY' || s === 'DISPATCHED' || s === 'SHIPPED') return 2;
  if (s === 'PREPARING' || s === 'PACKED') return 1;
  return 0;
}

/**
 * Step 17: Live Order Tracking & Invoice Screen (Web OrderStatusView.jsx parity)
 */
export default function TrackOrderScreen({ navigation, route }) {
  const { currentUser, activeOrder, refreshCart, totalItemCount, showToast } =
    useApp();

  const initialOrder = route?.params?.order || activeOrder || null;
  const orderId = route?.params?.orderId || initialOrder?.id || initialOrder?.order_id;

  const [order, setOrder] = useState(initialOrder);
  const [tracking, setTracking] = useState(null);
  const [history, setHistory] = useState([]);
  const [etaInfo, setEtaInfo] = useState(null);
  const [loading, setLoading] = useState(Boolean(orderId && !initialOrder));
  const [refreshing, setRefreshing] = useState(false);

  const [invoiceModal, setInvoiceModal] = useState({
    visible: false,
    loading: false,
    data: null,
    notice: '',
  });

  const fetchTelemetry = useCallback(
    async (silent = true) => {
      if (!orderId || !currentUser?.id) return;
      if (!silent) setRefreshing(true);
      try {
        const [ordRes, trkRes, histRes, etaRes] = await Promise.all([
          OrderAPI.getOrderById(orderId).catch(() => null),
          OrderAPI.getTracking(orderId).catch(() => null),
          OrderAPI.getStatusHistory(orderId).catch(() => null),
          OrderAPI.getDeliveryEta(orderId).catch(() => null),
        ]);
        if (ordRes?.status === 'success' && ordRes?.data) {
          setOrder(ordRes.data);
        }
        if (trkRes?.data) setTracking(trkRes.data);
        if (Array.isArray(histRes?.data)) setHistory(histRes.data);
        if (etaRes?.data) setEtaInfo(etaRes.data);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [orderId, currentUser?.id]
  );

  useEffect(() => {
    if (!orderId || !currentUser?.id) return undefined;
    fetchTelemetry(true);
    const status = String(order?.order_status || '').toUpperCase();
    if (status === 'DELIVERED' || status === 'CANCELLED') return undefined;
    const interval = setInterval(() => fetchTelemetry(true), 6000);
    return () => clearInterval(interval);
  }, [orderId, currentUser?.id, order?.order_status, fetchTelemetry]);

  if (!currentUser?.id) {
    return (
      <GuestAuthGate
        title="Sign in to track delivery"
        subtitle="Sign in to follow your rider's live progress and view order invoices."
        onLogin={() =>
          navigation.navigate('Login', { mode: 'login', redirectTo: 'Orders' })
        }
        onSignUp={() =>
          navigation.navigate('Login', { mode: 'register', redirectTo: 'Orders' })
        }
        onContinueBrowsing={() => navigation.navigate('Home')}
      />
    );
  }

  if (loading) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color={COLORS.brand[700]} />
        <Text style={styles.mutedText}>Loading live order telemetry...</Text>
      </View>
    );
  }

  if (!order) {
    return (
      <View style={styles.centerBox}>
        <Truck size={40} color={COLORS.brand[700]} />
        <Text style={styles.emptyTitle}>No order selected</Text>
        <Text style={styles.mutedText}>
          Choose an order from Your Orders to track its live status.
        </Text>
        <Pressable
          onPress={() => navigation.navigate('Orders')}
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>View Orders</Text>
        </Pressable>
      </View>
    );
  }

  const currentStatus = String(
    tracking?.order_status || order.order_status || 'PLACED'
  ).toUpperCase();
  const activeStep = getMilestoneIndex(currentStatus);
  const etaText =
    etaInfo?.eta_display ||
    tracking?.eta_text ||
    (currentStatus === 'DELIVERED' ? 'Delivered' : DELIVERY_ETA);

  const riderName = tracking?.rider?.name || order.rider_name || 'Ramesh Kumar';
  const riderPhone = tracking?.rider?.phone || order.rider_phone || null;

  let addr = order.delivery_address || {};
  if (typeof addr === 'string') {
    try {
      addr = JSON.parse(addr);
    } catch {
      addr = { address_line: addr };
    }
  }
  const addrLine = [
    addr.address_line || addr.address,
    addr.city,
    addr.state,
    addr.pincode || addr.zip,
  ]
    .filter(Boolean)
    .join(', ');

  const sellerOrders = Array.isArray(order.seller_orders) ? order.seller_orders : [];
  const flatItems = Array.isArray(order.items) ? order.items : [];

  const handleOpenInvoice = async () => {
    setInvoiceModal({ visible: true, loading: true, data: null, notice: '' });
    try {
      const [invRes, dlRes] = await Promise.all([
        OrderAPI.getInvoice(order.id).catch(() => null),
        OrderAPI.downloadInvoice(order.id).catch(() => null),
      ]);
      const invoiceData = invRes?.data || invRes || null;
      const downloadData = dlRes?.data || dlRes || null;
      const model = normalizeInvoiceModel({
        invoiceData,
        downloadData,
        order,
        tracking,
      });
      setInvoiceModal({ visible: true, loading: false, data: model, notice: '' });
    } catch (err) {
      setInvoiceModal({ visible: false, loading: false, data: null, notice: '' });
      showToast(err?.message || 'Invoice not available yet');
    }
  };

  const handleInvoiceAction = async (mode) => {
    if (!invoiceModal.data) return;
    try {
      const result = await downloadInvoiceDocument(invoiceModal.data, mode);
      const fallbackMsg =
        mode === 'print'
          ? 'Print / Save PDF dialog opened'
          : `Downloaded ${invoiceModal.data.filename}`;
      const msg = result?.message || fallbackMsg;
      setInvoiceModal((prev) => ({ ...prev, notice: msg }));
      showToast(msg);
    } catch (err) {
      showToast(err?.message || 'Could not export tax invoice PDF');
    }
  };

  const handleReorder = async () => {
    try {
      await OrderAPI.reorder(order.id);
      await refreshCart();
      showToast('Items added to cart');
      navigation.navigate('Cart');
    } catch (err) {
      showToast(err?.message || 'Could not reorder items');
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: totalItemCount > 0 ? 112 : 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Emerald Hero ETA Card */}
        <LinearGradient
          colors={GRADIENTS.header}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroTopRow}>
            <View>
              <Text style={styles.heroOverline}>
                Order #{order.order_number || order.id?.slice(0, 8)}
              </Text>
              <Text style={styles.heroEtaTitle}>{etaText}</Text>
            </View>
            <Pressable
              onPress={() => fetchTelemetry(false)}
              style={styles.heroRefreshBtn}
              accessibilityLabel="Refresh live status"
            >
              {refreshing ? (
                <ActivityIndicator size="small" color={COLORS.text.inverse} />
              ) : (
                <RefreshCw size={16} color={COLORS.text.inverse} />
              )}
            </Pressable>
          </View>
          <Text style={styles.heroStatusSub}>
            {currentStatus === 'DELIVERED'
              ? 'Delivered safely to your doorstep'
              : 'Live telemetry syncing from your neighbourhood store'}
          </Text>
        </LinearGradient>

        {/* 2. Interactive Neighbourhood OpenStreetMap / Leaflet Map */}
        <View style={styles.mapCard}>
          <DeliveryRouteMap
            order={order}
            trackingData={tracking}
            etaText={etaText}
            status={currentStatus}
            height={260}
          />
          <View style={styles.riderBar}>
            <View style={styles.riderInfo}>
              <Text style={styles.riderName}>{riderName}</Text>
              <Text style={styles.riderSub}>ADAB Delivery Partner</Text>
            </View>
            <Pressable
              onPress={() =>
                riderPhone
                  ? Linking.openURL(`tel:${riderPhone}`)
                  : showToast('Rider number appears once dispatched')
              }
              style={styles.callBtn}
            >
              <Phone size={14} color={COLORS.text.inverse} />
              <Text style={styles.callBtnText}>Call</Text>
            </Pressable>
          </View>
        </View>

        {/* 3. Milestone Timeline */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Live Progress</Text>
          <View style={styles.timelineCol}>
            {MILESTONES.map((m, idx) => {
              const reached = idx <= activeStep && currentStatus !== 'CANCELLED';
              const histEntry = history.find(
                (h) => String(h.status || '').toUpperCase() === m.key
              );
              return (
                <View key={m.key} style={styles.timelineRow}>
                  <View
                    style={[
                      styles.timelineDot,
                      reached && styles.timelineDotActive,
                    ]}
                  >
                    {reached ? (
                      <Check size={12} color={COLORS.text.inverse} strokeWidth={2.5} />
                    ) : (
                      <Clock size={11} color={COLORS.text.subtle} />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.timelineLabel,
                        reached && { color: COLORS.text.main },
                      ]}
                    >
                      {m.label}
                    </Text>
                    {histEntry?.created_at ? (
                      <Text style={styles.timelineTime}>
                        {new Date(histEntry.created_at).toLocaleTimeString('en-IN', {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </Text>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* 4. Delivery Address */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <MapPin size={16} color={COLORS.brand[700]} />
            <Text style={styles.cardTitle}>Delivery Address</Text>
          </View>
          <Text style={styles.bodyText}>{addrLine || 'Saved address'}</Text>
        </View>

        {/* 5. Items & Bill */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Store size={16} color={COLORS.brand[700]} />
            <Text style={styles.cardTitle}>Order Summary</Text>
          </View>

          {sellerOrders.length > 0
            ? sellerOrders.map((so, sIdx) => (
                <View key={so.id || sIdx} style={styles.sellerBlock}>
                  <View style={styles.sellerTitleRow}>
                    <Text style={styles.sellerName}>
                      {formatStoreName(so.store_name || so.seller_name)}
                    </Text>
                    <BadgeCheck size={14} color={COLORS.brand[600]} />
                  </View>
                  {(so.items || []).map((it, iIdx) => (
                    <View key={it.id || iIdx} style={styles.itemLine}>
                      <Text style={styles.itemText} numberOfLines={1}>
                        {it.quantity} × {it.product_name || it.name}
                      </Text>
                      <Text style={styles.itemPrice}>
                        {formatPrice(
                          it.line_total ||
                            Number(it.unit_price || it.price || 0) *
                              Number(it.quantity || 1)
                        )}
                      </Text>
                    </View>
                  ))}
                </View>
              ))
            : flatItems.map((it, iIdx) => (
                <View key={it.id || iIdx} style={styles.itemLine}>
                  <Text style={styles.itemText} numberOfLines={1}>
                    {it.quantity} × {it.product_name || it.name}
                  </Text>
                  <Text style={styles.itemPrice}>
                    {formatPrice(
                      it.line_total ||
                        Number(it.unit_price || it.price || 0) *
                          Number(it.quantity || 1)
                    )}
                  </Text>
                </View>
              ))}

          <View style={styles.totalDivider} />
          <View style={styles.itemLine}>
            <Text style={styles.totalLabel}>Total Paid / Payable</Text>
            <Text style={styles.totalVal}>
              {formatPrice(order.grand_total ?? order.total_amount ?? 0)}
            </Text>
          </View>
        </View>

        {/* 6. Invoice & Reorder Actions */}
        <View style={styles.actionsRow}>
          <Pressable onPress={handleOpenInvoice} style={styles.secondaryBtn}>
            <FileText size={15} color={COLORS.brand[700]} />
            <Text style={styles.secondaryBtnText}>Tax Invoice</Text>
          </Pressable>
          <Pressable onPress={handleReorder} style={styles.primaryBtn}>
            <RotateCcw size={15} color={COLORS.text.inverse} />
            <Text style={styles.primaryBtnText}>Reorder</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Tax Invoice Preview & Download Modal */}
      <Modal
        visible={invoiceModal.visible}
        transparent
        animationType="slide"
        onRequestClose={() =>
          setInvoiceModal({ visible: false, loading: false, data: null })
        }
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <LinearGradient
              colors={GRADIENTS.header}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.invoiceBanner}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.invoiceBannerEyebrow}>ADAB B2C MARKETPLACE</Text>
                <Text style={styles.invoiceBannerTitle}>GST Tax Invoice</Text>
              </View>
              <Pressable
                style={styles.invoiceCloseBtn}
                onPress={() =>
                  setInvoiceModal({ visible: false, loading: false, data: null })
                }
                accessibilityRole="button"
                accessibilityLabel="Close Tax Invoice Preview"
              >
                <X size={18} color="#FFFFFF" />
              </Pressable>
            </LinearGradient>

            {invoiceModal.loading || !invoiceModal.data ? (
              <View style={styles.invoiceLoadingBox}>
                <ActivityIndicator size="large" color={COLORS.brand[700]} />
                <Text style={styles.invoiceLoadingText}>
                  Preparing GST Tax Invoice...
                </Text>
              </View>
            ) : (
              <>
                <ScrollView
                  style={styles.invoiceScroll}
                  contentContainerStyle={styles.invoiceScrollContent}
                  showsVerticalScrollIndicator={false}
                >
                  {/* 2x2 Meta Grid */}
                  <View style={styles.invMetaGrid}>
                    <View style={styles.invMetaCell}>
                      <Text style={styles.invMetaLabel}>INVOICE NUMBER</Text>
                      <Text style={styles.invMetaValue} numberOfLines={2}>
                        {invoiceModal.data.invoiceNumber}
                      </Text>
                    </View>
                    <View style={styles.invMetaCell}>
                      <Text style={styles.invMetaLabel}>INVOICE DATE</Text>
                      <Text style={styles.invMetaValue}>
                        {invoiceModal.data.formattedDate}
                      </Text>
                    </View>
                    <View style={styles.invMetaCell}>
                      <Text style={styles.invMetaLabel}>SELLER GSTIN</Text>
                      <Text style={styles.invMetaValue} numberOfLines={1}>
                        {invoiceModal.data.seller.gstin}
                      </Text>
                    </View>
                    <View style={styles.invMetaCell}>
                      <Text style={styles.invMetaLabel}>ORDER REF</Text>
                      <Text style={styles.invMetaValue} numberOfLines={2}>
                        #{invoiceModal.data.orderNumber}
                      </Text>
                    </View>
                  </View>

                  {/* Seller & Buyer Details */}
                  <View style={styles.invPartyCard}>
                    <View style={styles.invPartyBlock}>
                      <Text style={styles.invPartyEyebrow}>SOLD BY</Text>
                      <Text style={styles.invPartyName}>
                        {invoiceModal.data.seller.storeName}
                      </Text>
                      <Text style={styles.invPartyAddr}>
                        {invoiceModal.data.seller.address}
                      </Text>
                    </View>
                    <View style={styles.invPartyDivider} />
                    <View style={styles.invPartyBlock}>
                      <View style={styles.invBillToHeader}>
                        <Text style={styles.invPartyEyebrow}>CUSTOMER BILL-TO</Text>
                        <View style={styles.invPayPill}>
                          <Text style={styles.invPayPillText}>
                            {invoiceModal.data.paymentMethod} ·{' '}
                            {invoiceModal.data.paymentStatus}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.invPartyName}>
                        {invoiceModal.data.buyer.name}
                      </Text>
                      <Text style={styles.invPartyAddr}>
                        {invoiceModal.data.buyer.address}
                      </Text>
                      {!!invoiceModal.data.buyer.phone && (
                        <Text style={styles.invPartyPhone}>
                          Ph: {invoiceModal.data.buyer.phone}
                        </Text>
                      )}
                    </View>
                  </View>

                  {/* Itemized Breakdown Table */}
                  <View style={styles.invTable}>
                    <View style={styles.invTableHead}>
                      <Text style={[styles.invTh, { flex: 2.3 }]}>Item</Text>
                      <Text style={[styles.invTh, { flex: 0.6, textAlign: 'center' }]}>
                        Qty
                      </Text>
                      <Text style={[styles.invTh, { flex: 1, textAlign: 'right' }]}>
                        Rate
                      </Text>
                      <Text style={[styles.invTh, { flex: 1, textAlign: 'right' }]}>
                        Total
                      </Text>
                    </View>
                    {invoiceModal.data.items.length === 0 ? (
                      <View style={styles.invEmptyRow}>
                        <Text style={styles.invEmptyText}>
                          Consolidated order items
                        </Text>
                      </View>
                    ) : (
                      invoiceModal.data.items.map((it, idx) => (
                        <View key={`${it.name}-${idx}`} style={styles.invTableRow}>
                          <View style={{ flex: 2.3, paddingRight: 6 }}>
                            <Text style={styles.invTdName} numberOfLines={2}>
                              {it.name}
                            </Text>
                            <Text style={styles.invTdHsn}>HSN: {it.hsn}</Text>
                          </View>
                          <Text
                            style={[
                              styles.invTdNum,
                              { flex: 0.6, textAlign: 'center' },
                            ]}
                          >
                            {it.quantity}
                          </Text>
                          <Text
                            style={[
                              styles.invTdNum,
                              { flex: 1, textAlign: 'right' },
                            ]}
                          >
                            {formatPrice(it.unitPrice)}
                          </Text>
                          <Text
                            style={[
                              styles.invTdTotal,
                              { flex: 1, textAlign: 'right' },
                            ]}
                          >
                            {formatPrice(it.totalPrice)}
                          </Text>
                        </View>
                      ))
                    )}
                  </View>

                  {/* GST Tax Summary */}
                  <View style={styles.invTaxBox}>
                    <View style={styles.invTaxRow}>
                      <Text style={styles.invTaxLabel}>Taxable Value</Text>
                      <Text style={styles.invTaxVal}>
                        {formatPrice(invoiceModal.data.taxableAmount)}
                      </Text>
                    </View>
                    <View style={styles.invTaxRow}>
                      <Text style={styles.invTaxLabel}>CGST (2.5%)</Text>
                      <Text style={styles.invTaxVal}>
                        {formatPrice(invoiceModal.data.cgstAmount)}
                      </Text>
                    </View>
                    <View style={styles.invTaxRow}>
                      <Text style={styles.invTaxLabel}>SGST (2.5%)</Text>
                      <Text style={styles.invTaxVal}>
                        {formatPrice(invoiceModal.data.sgstAmount)}
                      </Text>
                    </View>
                    <View style={styles.invTaxRow}>
                      <Text style={styles.invTaxLabel}>Total GST (5%)</Text>
                      <Text style={styles.invTaxVal}>
                        {formatPrice(invoiceModal.data.totalTax)}
                      </Text>
                    </View>
                    <View style={styles.invGrandRow}>
                      <Text style={styles.invGrandLabel}>Grand Total</Text>
                      <Text style={styles.invGrandVal}>
                        {formatPrice(invoiceModal.data.grandTotal)}
                      </Text>
                    </View>
                  </View>

                  {/* Amount in Words */}
                  <View style={styles.invWordsBox}>
                    <Text style={styles.invWordsLabel}>AMOUNT IN WORDS</Text>
                    <Text style={styles.invWordsValue}>
                      {invoiceModal.data.amountInWords}
                    </Text>
                  </View>
                </ScrollView>

                {!!invoiceModal.notice && (
                  <View style={styles.invNoticeBanner}>
                    <Check size={14} color={COLORS.brand[800]} />
                    <Text style={styles.invNoticeText} numberOfLines={1}>
                      {invoiceModal.notice}
                    </Text>
                  </View>
                )}

                {/* Modal Action Footer */}
                <View style={styles.invFooterBar}>
                  <Pressable
                    style={styles.invDownloadBtn}
                    onPress={() => handleInvoiceAction('download')}
                    accessibilityRole="button"
                    accessibilityLabel="Download Tax Invoice PDF"
                  >
                    <Download size={16} color="#FFFFFF" />
                    <Text style={styles.invDownloadText}>Download PDF</Text>
                  </Pressable>
                  <Pressable
                    style={styles.invPrintBtn}
                    onPress={() => handleInvoiceAction('print')}
                    accessibilityRole="button"
                    accessibilityLabel="Print or Save Invoice as PDF"
                  >
                    <Printer size={15} color={COLORS.brand[800]} />
                    <Text style={styles.invPrintText}>Print / PDF</Text>
                  </Pressable>
                  <Pressable
                    style={styles.invCloseFootBtn}
                    onPress={() =>
                      setInvoiceModal({ visible: false, loading: false, data: null })
                    }
                    accessibilityRole="button"
                    accessibilityLabel="Close Invoice"
                  >
                    <Text style={styles.invCloseFootText}>Close</Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.surface.bg },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingTop: 12,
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
  heroCard: {
    borderRadius: RADII.card,
    padding: 16,
    gap: 6,
    ...SHADOWS.card,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroOverline: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: 'rgba(255,255,255,0.82)',
    fontVariant: ['tabular-nums'],
  },
  heroEtaTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 22,
    color: COLORS.text.inverse,
    marginTop: 2,
  },
  heroRefreshBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.glass.fill,
    borderWidth: 1,
    borderColor: COLORS.glass.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroStatusSub: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: 'rgba(255,255,255,0.88)',
  },
  mapCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  riderBar: {
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  riderInfo: { flex: 1 },
  riderName: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text.main,
  },
  riderSub: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.text.subtle,
  },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.brand[700],
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
  },
  callBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text.inverse,
  },
  card: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 14,
    gap: 10,
    ...SHADOWS.card,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  cardTitle: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.text.main,
  },
  timelineCol: { gap: 10 },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  timelineDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.surface.subtle,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineDotActive: {
    backgroundColor: COLORS.brand[700],
    borderColor: COLORS.brand[700],
  },
  timelineLabel: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.subtle,
  },
  timelineTime: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.text.subtle,
    fontVariant: ['tabular-nums'],
  },
  bodyText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.muted,
    lineHeight: 19,
  },
  sellerBlock: {
    backgroundColor: COLORS.surface.subtle,
    borderRadius: 10,
    padding: 10,
    gap: 5,
  },
  sellerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 2,
  },
  sellerName: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  itemLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  itemText: {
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
  totalDivider: {
    height: 1,
    backgroundColor: COLORS.border.subtle,
  },
  totalLabel: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text.main,
  },
  totalVal: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.brand[700],
    fontVariant: ['tabular-nums'],
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.brand[200],
    backgroundColor: COLORS.brand[50],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.brand[700],
  },
  primaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[700],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
  },
  primaryBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.inverse,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.glass.backdrop,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  modalCard: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '88%',
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    overflow: 'hidden',
    ...SHADOWS.floatingBar,
  },
  invoiceBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  invoiceBannerEyebrow: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    letterSpacing: 1,
    color: 'rgba(255,255,255,0.82)',
  },
  invoiceBannerTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: '#FFFFFF',
    marginTop: 2,
  },
  invoiceCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  invoiceLoadingBox: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  invoiceLoadingText: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.text.muted,
  },
  invoiceScroll: {
    flexGrow: 0,
  },
  invoiceScrollContent: {
    padding: 14,
    gap: 12,
  },
  invMetaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  invMetaCell: {
    width: '48.5%',
    backgroundColor: COLORS.surface.subtle,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  invMetaLabel: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    letterSpacing: 0.6,
    color: COLORS.text.soft,
  },
  invMetaValue: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.text.main,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  invPartyCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    borderRadius: RADII.md,
    padding: 12,
    gap: 10,
  },
  invPartyBlock: { gap: 2 },
  invPartyEyebrow: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    letterSpacing: 0.7,
    color: COLORS.brand[700],
  },
  invPartyName: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.text.main,
    marginTop: 2,
  },
  invPartyAddr: {
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.text.muted,
    lineHeight: 16,
  },
  invPartyPhone: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.text.main,
    marginTop: 2,
  },
  invPartyDivider: {
    height: 1,
    backgroundColor: COLORS.border.subtle,
  },
  invBillToHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  invPayPill: {
    backgroundColor: COLORS.brand[50],
    borderWidth: 1,
    borderColor: COLORS.brand[200],
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  invPayPillText: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    color: COLORS.brand[800],
  },
  invTable: {
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    borderRadius: RADII.md,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  invTableHead: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.brand[50],
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border.subtle,
  },
  invTh: {
    fontFamily: FONTS.extrabold,
    fontSize: 10.5,
    color: COLORS.brand[900],
    textTransform: 'uppercase',
  },
  invEmptyRow: {
    padding: 12,
    alignItems: 'center',
  },
  invEmptyText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.muted,
  },
  invTableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border.subtle,
  },
  invTdName: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.main,
  },
  invTdHsn: {
    fontFamily: FONTS.medium,
    fontSize: 10,
    color: COLORS.text.soft,
    marginTop: 1,
  },
  invTdNum: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.muted,
    fontVariant: ['tabular-nums'],
  },
  invTdTotal: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text.main,
    fontVariant: ['tabular-nums'],
  },
  invTaxBox: {
    backgroundColor: COLORS.surface.subtle,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    borderRadius: RADII.md,
    padding: 12,
    gap: 6,
  },
  invTaxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  invTaxLabel: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.muted,
  },
  invTaxVal: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.main,
    fontVariant: ['tabular-nums'],
  },
  invGrandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.border.subtle,
    paddingTop: 8,
    marginTop: 2,
  },
  invGrandLabel: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.text.main,
  },
  invGrandVal: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.brand[700],
    fontVariant: ['tabular-nums'],
  },
  invWordsBox: {
    backgroundColor: COLORS.brand[50],
    borderWidth: 1,
    borderColor: COLORS.brand[200],
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  invWordsLabel: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    letterSpacing: 0.6,
    color: COLORS.brand[700],
  },
  invWordsValue: {
    fontFamily: FONTS.semibold,
    fontSize: 11.5,
    color: COLORS.brand[900],
    marginTop: 2,
  },
  invFooterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border.subtle,
    backgroundColor: '#FFFFFF',
  },
  invDownloadBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.brand[700],
    borderRadius: RADII.md,
    paddingVertical: 11,
  },
  invDownloadText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  invPrintBtn: {
    flex: 1.1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.brand[50],
    borderWidth: 1,
    borderColor: COLORS.brand[200],
    borderRadius: RADII.md,
    paddingVertical: 11,
  },
  invPrintText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.brand[800],
  },
  invCloseFootBtn: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surface.subtle,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
  },
  invNoticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.brand[50],
    borderTopWidth: 1,
    borderTopColor: COLORS.brand[200],
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  invNoticeText: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[800],
  },
  invCloseFootText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.muted,
  },
});

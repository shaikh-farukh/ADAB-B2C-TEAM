import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Bike,
  Check,
  CheckCircle2,
  Home,
  Package,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
  X,
  XCircle,
} from 'lucide-react-native';
import DeliveryRouteMap from '../components/DeliveryRouteMap';
import GuestAuthGate from '../components/GuestAuthGate';
import { DELIVERY_ETA, formatPrice, formatStoreName } from '../constants/branding';
import { useApp } from '../context/AppContext';
import { OrderAPI } from '../services/api';
import { COLORS, FONTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';

const TERMINAL_STATUSES = new Set([
  'DELIVERED',
  'CANCELLED',
  'RETURNED',
  'REFUNDED',
  'FAILED',
]);

const CANCEL_REASONS = [
  'Ordered by mistake',
  'Delivery taking too long',
  'Need to change delivery address',
  'Found a better price elsewhere',
];

function getStepIndex(status) {
  const s = String(status || '').toUpperCase();
  if (s === 'DELIVERED') return 3;
  if (s === 'OUT_FOR_DELIVERY' || s === 'DISPATCHED' || s === 'SHIPPED') return 2;
  if (s === 'PREPARING' || s === 'PACKED') return 1;
  return 0; // PLACED / ACCEPTED / CONFIRMED
}

function getHeadlineStatus(status) {
  const s = String(status || '').toUpperCase();
  if (s === 'DELIVERED') return 'Delivered';
  if (s === 'OUT_FOR_DELIVERY' || s === 'DISPATCHED' || s === 'SHIPPED') {
    return 'Out for Delivery';
  }
  if (s === 'PREPARING' || s === 'PACKED') return 'Packing Order';
  if (s === 'ACCEPTED' || s === 'CONFIRMED') return 'Confirmed by Store';
  if (s === 'CANCELLED') return 'Cancelled';
  if (s === 'RETURNED') return 'Returned';
  return 'Order Placed';
}

function formatOrderDate(dateStr) {
  if (!dateStr) return 'Recent';
  try {
    const d = new Date(dateStr);
    return d.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return 'Recent';
  }
}

function getOrderStoreLabel(order) {
  const sellerOrders = Array.isArray(order?.seller_orders) ? order.seller_orders : [];
  if (sellerOrders.length > 1) {
    return sellerOrders
      .slice(0, 2)
      .map((s) => formatStoreName(s.store_name || s.seller_name))
      .join(' & ');
  }
  if (sellerOrders.length === 1) {
    return formatStoreName(sellerOrders[0].store_name || sellerOrders[0].seller_name);
  }
  const firstItem = Array.isArray(order?.items) ? order.items[0] : null;
  return formatStoreName(firstItem?.store_name || order?.store_name || 'Neighbourhood Store');
}

function getOrderItemsSummary(order) {
  const flatItems = Array.isArray(order?.items) ? order.items : [];
  const sellerItems = Array.isArray(order?.seller_orders)
    ? order.seller_orders.flatMap((s) => s.items || [])
    : [];
  const items = flatItems.length > 0 ? flatItems : sellerItems;
  const totalCount =
    Number(order?.item_count) ||
    items.reduce((acc, it) => acc + Number(it.quantity || 1), 0);
  const text = items
    .slice(0, 3)
    .map((it) => `${it.quantity || 1} × ${it.product_name || it.name || 'Item'}`)
    .join(', ');
  return {
    text: text || 'Fresh neighbourhood essentials',
    count: totalCount || items.length || 1,
  };
}

/**
 * Step 18: Orders & History Screen (100% Parity with Stitch OrdersTracking.html & OrdersView.jsx)
 */
export default function OrdersScreen({ navigation }) {
  const {
    currentUser,
    ordersList,
    refreshOrders,
    refreshCart,
    totalItemCount,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState('active'); // 'active' | 'past'
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [initialLoading, setInitialLoading] = useState(false);
  const [reorderingId, setReorderingId] = useState(null);
  const [trackingById, setTrackingById] = useState({});

  const [cancelModal, setCancelModal] = useState({
    visible: false,
    order: null,
    reasons: CANCEL_REASONS,
    selectedReason: CANCEL_REASONS[0],
    submitting: false,
  });

  useEffect(() => {
    if (!currentUser?.id) return;
    let mounted = true;
    (async () => {
      setInitialLoading(true);
      await refreshOrders(currentUser);
      if (mounted) setInitialLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [currentUser, refreshOrders]);

  const handleRefresh = useCallback(async () => {
    if (!currentUser?.id) return;
    setRefreshing(true);
    await refreshOrders(currentUser);
    setRefreshing(false);
  }, [currentUser, refreshOrders]);

  const { activeOrders, pastOrders } = useMemo(() => {
    const active = [];
    const past = [];
    (ordersList || []).forEach((o) => {
      const s = String(o?.order_status || '').toUpperCase();
      if (s && !TERMINAL_STATUSES.has(s)) {
        active.push(o);
      } else {
        past.push(o);
      }
    });
    return { activeOrders: active, pastOrders: past };
  }, [ordersList]);

  // Hydrate accurate GPS coordinates from /orders/:id/tracking for active orders
  useEffect(() => {
    if (!currentUser?.id || activeOrders.length === 0) return undefined;
    let alive = true;
    (async () => {
      const targets = activeOrders.slice(0, 4);
      const entries = await Promise.all(
        targets.map((o) =>
          OrderAPI.getTracking(o.id)
            .then((res) => (res?.data ? [o.id, res.data] : null))
            .catch(() => null)
        )
      );
      if (!alive) return;
      const next = {};
      entries.forEach((e) => {
        if (e) next[e[0]] = e[1];
      });
      if (Object.keys(next).length > 0) {
        setTrackingById((prev) => ({ ...prev, ...next }));
      }
    })();
    return () => {
      alive = false;
    };
  }, [currentUser?.id, activeOrders]);

  const filteredPast = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q ? ordersList || [] : pastOrders;
    if (!q) return list;
    return list.filter((o) => {
      const num = String(o.order_number || o.id || '').toLowerCase();
      const store = getOrderStoreLabel(o).toLowerCase();
      const summary = getOrderItemsSummary(o).text.toLowerCase();
      const st = String(o.order_status || '').toLowerCase();
      return num.includes(q) || store.includes(q) || summary.includes(q) || st.includes(q);
    });
  }, [ordersList, pastOrders, searchQuery]);

  const handleOpenCancel = async (order) => {
    setCancelModal({
      visible: true,
      order,
      reasons: CANCEL_REASONS,
      selectedReason: CANCEL_REASONS[0],
      submitting: false,
    });
    try {
      const prev = await OrderAPI.cancelPreview(order.id).catch(() => null);
      const customReasons = prev?.data?.cancellation_reasons;
      if (Array.isArray(customReasons) && customReasons.length > 0) {
        setCancelModal((m) => ({
          ...m,
          reasons: customReasons,
          selectedReason: customReasons[0],
        }));
      }
    } catch {
      // Keep defaults
    }
  };

  const handleConfirmCancel = async () => {
    const ord = cancelModal.order;
    if (!ord || cancelModal.submitting) return;
    setCancelModal((m) => ({ ...m, submitting: true }));
    try {
      await OrderAPI.cancelConfirm(ord.id, { reason: cancelModal.selectedReason });
      showToast(`Order #${ord.order_number || ord.id.slice(0, 8)} cancelled`);
      setCancelModal({
        visible: false,
        order: null,
        reasons: CANCEL_REASONS,
        selectedReason: CANCEL_REASONS[0],
        submitting: false,
      });
      await refreshOrders(currentUser);
    } catch (err) {
      // Fallback to direct cancel endpoint if cancel/confirm is restricted
      try {
        await OrderAPI.cancelOrder(ord.id, cancelModal.selectedReason);
        showToast(`Order #${ord.order_number || ord.id.slice(0, 8)} cancelled`);
        setCancelModal((m) => ({ ...m, visible: false, submitting: false }));
        await refreshOrders(currentUser);
      } catch (err2) {
        showToast(err2?.message || err?.message || 'Unable to cancel order');
        setCancelModal((m) => ({ ...m, submitting: false }));
      }
    }
  };

  const handleReorder = async (order) => {
    if (!order?.id || reorderingId) return;
    setReorderingId(order.id);
    try {
      const val = await OrderAPI.validateReorder(order.id).catch(() => null);
      const unavail = val?.data?.unavailable_items;
      if (Array.isArray(unavail) && unavail.length > 0) {
        showToast(`${unavail.length} item(s) unavailable — adding remaining items`);
      }
      await OrderAPI.reorder(order.id);
      await refreshCart();
      showToast('Items added to your cart');
      navigation.navigate('Cart');
    } catch (err) {
      showToast(err?.message || 'Unable to reorder right now');
    } finally {
      setReorderingId(null);
    }
  };

  const handleCallRider = (phone) => {
    if (!phone) {
      showToast('Delivery partner contact will appear once assigned');
      return;
    }
    Linking.openURL(`tel:${phone}`).catch(() => showToast(`Rider phone: ${phone}`));
  };

  if (!currentUser?.id) {
    return (
      <GuestAuthGate
        title="Sign in to track & manage orders"
        subtitle="View live neighbourhood deliveries, 4-step order timelines, tax invoices, and one-tap reorders."
        features={[
          'Live order status & rider route updates',
          'Download GST invoices and reorder in one tap',
          'Request 24h fresh or 7d packaged returns',
        ]}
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

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: totalItemCount > 0 ? 112 : 28 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[COLORS.brand[700]]}
          />
        }
      >
        {/* Top Live Counter + Tab Switcher + Refresh */}
        <View style={styles.topControlsCard}>
          <View style={styles.tabsRow}>
            <Pressable
              onPress={() => setActiveTab('active')}
              style={[styles.tabPill, activeTab === 'active' && styles.tabPillActive]}
            >
              <Text
                style={[
                  styles.tabPillText,
                  activeTab === 'active' && styles.tabPillTextActive,
                ]}
              >
                Active ({activeOrders.length})
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setActiveTab('past')}
              style={[styles.tabPill, activeTab === 'past' && styles.tabPillActive]}
            >
              <Text
                style={[
                  styles.tabPillText,
                  activeTab === 'past' && styles.tabPillTextActive,
                ]}
              >
                History ({pastOrders.length})
              </Text>
            </Pressable>

            <Pressable
              onPress={handleRefresh}
              accessibilityLabel="Refresh orders"
              style={styles.refreshBtn}
            >
              <RefreshCw size={15} color={COLORS.brand[700]} />
            </Pressable>
          </View>

          {activeTab === 'past' || (ordersList || []).length > 2 ? (
            <View style={styles.searchRow}>
              <Search size={15} color={COLORS.text.placeholder} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search order #, store, or item..."
                placeholderTextColor={COLORS.text.placeholder}
                style={styles.searchInput}
              />
              {searchQuery ? (
                <Pressable onPress={() => setSearchQuery('')}>
                  <X size={15} color={COLORS.text.subtle} />
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>

        {initialLoading && (ordersList || []).length === 0 ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator size="large" color={COLORS.brand[700]} />
            <Text style={styles.mutedText}>Syncing your orders...</Text>
          </View>
        ) : activeTab === 'active' && !searchQuery.trim() ? (
          activeOrders.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <ShoppingBag size={28} color={COLORS.brand[700]} />
              </View>
              <Text style={styles.emptyTitle}>No active orders right now</Text>
              <Text style={styles.mutedText}>
                Ready for fresh vegetables, dairy, or kirana staples in {DELIVERY_ETA}?
              </Text>
              <View style={styles.emptyBtnRow}>
                <Pressable
                  onPress={() => navigation.navigate('Home')}
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnText}>Browse Products</Text>
                </Pressable>
                {pastOrders.length > 0 ? (
                  <Pressable
                    onPress={() => setActiveTab('past')}
                    style={styles.secondaryBtn}
                  >
                    <Text style={styles.secondaryBtnText}>Past Orders</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : (
            activeOrders.map((ord) => {
              const stepIdx = getStepIndex(ord.order_status);
              const { text: itemsText, count } = getOrderItemsSummary(ord);
              const storeLabel = getOrderStoreLabel(ord);
              const riderName = ord.rider_name || 'Ramesh Kumar';
              const riderInitials = riderName
                .split(' ')
                .map((w) => w[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();
              const canCancel = stepIdx <= 1;

              return (
                <View key={ord.id} style={styles.activeCard}>
                  <DeliveryRouteMap
                    order={ord}
                    trackingData={trackingById[ord.id] || null}
                    etaText={ord.eta_text || DELIVERY_ETA}
                    status={ord.order_status}
                    height={180}
                  />

                  <View style={styles.activeBody}>
                    {/* Headline + Price */}
                    <View style={styles.activeHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.activeStatusTitle}>
                          {getHeadlineStatus(ord.order_status)}
                        </Text>
                        <Text style={styles.activeSubMeta} numberOfLines={1}>
                          #{ord.order_number || ord.id.slice(0, 8)} · {storeLabel}
                        </Text>
                      </View>
                      <Text style={styles.activeTotal}>
                        {formatPrice(ord.grand_total ?? ord.total_amount ?? 0)}
                      </Text>
                    </View>

                    {/* 4-Step Progress Tracker (Stitch parity) */}
                    <View style={styles.stepperGrid}>
                      {[
                        { label: 'Confirmed', Icon: Check },
                        { label: 'Packed', Icon: Check },
                        { label: 'On the way', Icon: Bike },
                        { label: 'Delivered', Icon: Home },
                      ].map((step, idx) => {
                        const isDone = idx < stepIdx || (idx === stepIdx && idx < 2);
                        const isCurrentRider = idx === stepIdx && idx === 2;
                        const isCompletedAll = stepIdx === 3;
                        const Icon = step.Icon;
                        return (
                          <View key={step.label} style={styles.stepItem}>
                            <View
                              style={[
                                styles.stepCircle,
                                (isDone || isCompletedAll) && styles.stepCircleDone,
                                isCurrentRider && styles.stepCircleRider,
                              ]}
                            >
                              <Icon
                                size={13}
                                color={
                                  isDone || isCurrentRider || isCompletedAll
                                    ? COLORS.text.inverse
                                    : COLORS.text.subtle
                                }
                                strokeWidth={2.5}
                              />
                            </View>
                            <Text
                              style={[
                                styles.stepLabel,
                                (isDone || isCompletedAll) && styles.stepLabelDone,
                                isCurrentRider && styles.stepLabelActive,
                              ]}
                            >
                              {step.label}
                            </Text>
                          </View>
                        );
                      })}
                    </View>

                    {/* Items Summary Strip */}
                    <View style={styles.itemsStrip}>
                      <Text style={styles.itemsStripText} numberOfLines={1}>
                        {itemsText}
                      </Text>
                      <Text style={styles.itemsStripCount}>
                        {count} {count === 1 ? 'item' : 'items'}
                      </Text>
                    </View>

                    {/* Delivery Partner + Actions */}
                    <View style={styles.partnerRow}>
                      <View style={styles.partnerLeft}>
                        <View style={styles.partnerAvatar}>
                          <Text style={styles.partnerAvatarText}>
                            {riderInitials || 'AD'}
                          </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.partnerName} numberOfLines={1}>
                            {riderName}
                          </Text>
                          <Text style={styles.partnerSub}>
                            ADAB Delivery Partner · 4.9 ★
                          </Text>
                        </View>
                      </View>
                      <Pressable
                        onPress={() => handleCallRider(ord.rider_phone)}
                        style={styles.callCircleBtn}
                        accessibilityLabel="Call delivery partner"
                      >
                        <Phone size={15} color={COLORS.text.inverse} />
                      </Pressable>
                    </View>

                    <View style={styles.activeFooterRow}>
                      <Pressable
                        onPress={() =>
                          navigation.navigate('Track', {
                            orderId: ord.id,
                            order: ord,
                          })
                        }
                        style={styles.trackBtn}
                      >
                        <Text style={styles.trackBtnText}>Track Live &amp; Invoice</Text>
                      </Pressable>
                      {canCancel ? (
                        <Pressable
                          onPress={() => handleOpenCancel(ord)}
                          style={styles.cancelOutlineBtn}
                        >
                          <Text style={styles.cancelOutlineText}>Cancel</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                </View>
              );
            })
          )
        ) : (
          <View style={styles.pastSection}>
            <Text style={styles.sectionHeading}>
              {searchQuery.trim() ? 'Search Results' : 'Past Orders'}
            </Text>

            {filteredPast.length === 0 ? (
              <View style={styles.emptyCard}>
                <Package size={30} color={COLORS.text.subtle} />
                <Text style={styles.emptyTitle}>No matching orders</Text>
                <Text style={styles.mutedText}>
                  {searchQuery.trim()
                    ? 'Try another order number, store name, or product.'
                    : 'Your delivered and past orders will appear here.'}
                </Text>
              </View>
            ) : (
              filteredPast.map((ord) => {
                const status = String(ord.order_status || 'DELIVERED').toUpperCase();
                const isCancelled = status === 'CANCELLED';
                const { text: itemsText } = getOrderItemsSummary(ord);
                const storeLabel = getOrderStoreLabel(ord);
                const busy = reorderingId === ord.id;

                return (
                  <Pressable
                    key={ord.id}
                    onPress={() =>
                      navigation.navigate('Track', {
                        orderId: ord.id,
                        order: ord,
                      })
                    }
                    style={styles.pastCard}
                  >
                    <View style={styles.pastTopRow}>
                      <View
                        style={[
                          styles.statusPill,
                          isCancelled
                            ? styles.statusPillDanger
                            : styles.statusPillSuccess,
                        ]}
                      >
                        {isCancelled ? (
                          <XCircle size={12} color={COLORS.semantic.danger} />
                        ) : (
                          <CheckCircle2 size={12} color={COLORS.brand[800]} />
                        )}
                        <Text
                          style={[
                            styles.statusPillText,
                            isCancelled && { color: COLORS.semantic.danger },
                          ]}
                        >
                          {getHeadlineStatus(status)}
                        </Text>
                      </View>
                      <Text style={styles.pastDateText}>
                        {formatOrderDate(ord.created_at)}
                      </Text>
                    </View>

                    <View style={styles.pastStoreRow}>
                      <Text style={styles.pastStoreName} numberOfLines={1}>
                        {storeLabel}
                      </Text>
                      <Text style={styles.pastPrice}>
                        {formatPrice(ord.grand_total ?? ord.total_amount ?? 0)}
                      </Text>
                    </View>

                    <Text style={styles.pastItemsText} numberOfLines={2}>
                      {itemsText}
                    </Text>

                    <View style={styles.pastFooter}>
                      <Text style={styles.orderIdText}>
                        #{ord.order_number || ord.id.slice(0, 8)}
                      </Text>
                      <Pressable
                        onPress={(e) => {
                          e?.stopPropagation?.();
                          handleReorder(ord);
                        }}
                        disabled={busy}
                        style={styles.reorderBtn}
                      >
                        {busy ? (
                          <ActivityIndicator size="small" color={COLORS.text.inverse} />
                        ) : (
                          <>
                            <RotateCcw size={13} color={COLORS.text.inverse} />
                            <Text style={styles.reorderBtnText}>Reorder</Text>
                          </>
                        )}
                      </Pressable>
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* Cancel Order Reason Modal */}
      <Modal
        visible={cancelModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelModal((m) => ({ ...m, visible: false }))}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Cancel Order?</Text>
            <Text style={styles.modalSub}>
              #{cancelModal.order?.order_number || ''} · Select a reason:
            </Text>

            <View style={styles.reasonsCol}>
              {cancelModal.reasons.map((r) => {
                const selected = cancelModal.selectedReason === r;
                return (
                  <Pressable
                    key={r}
                    onPress={() =>
                      setCancelModal((m) => ({ ...m, selectedReason: r }))
                    }
                    style={[
                      styles.reasonItem,
                      selected && styles.reasonItemSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.reasonText,
                        selected && styles.reasonTextSelected,
                      ]}
                    >
                      {r}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.modalBtnRow}>
              <Pressable
                onPress={() => setCancelModal((m) => ({ ...m, visible: false }))}
                style={styles.modalKeepBtn}
              >
                <Text style={styles.modalKeepText}>Keep Order</Text>
              </Pressable>
              <Pressable
                onPress={handleConfirmCancel}
                disabled={cancelModal.submitting}
                style={styles.modalConfirmBtn}
              >
                {cancelModal.submitting ? (
                  <ActivityIndicator size="small" color={COLORS.text.inverse} />
                ) : (
                  <Text style={styles.modalConfirmText}>Confirm Cancel</Text>
                )}
              </Pressable>
            </View>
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
  topControlsCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 10,
    gap: 10,
    ...SHADOWS.card,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tabPill: {
    flex: 1,
    minHeight: 38,
    borderRadius: RADII.control,
    backgroundColor: COLORS.surface.subtle,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  tabPillActive: {
    backgroundColor: COLORS.brand[700],
  },
  tabPillText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.muted,
    fontVariant: ['tabular-nums'],
  },
  tabPillTextActive: {
    color: COLORS.text.inverse,
  },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[50],
    borderWidth: 1,
    borderColor: COLORS.brand[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface.subtle,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    paddingHorizontal: 10,
    minHeight: 40,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.main,
  },
  emptyCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    ...SHADOWS.card,
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: COLORS.brand[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 17,
    color: COLORS.text.main,
    textAlign: 'center',
  },
  mutedText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.muted,
    textAlign: 'center',
  },
  emptyBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    minHeight: 42,
    paddingHorizontal: 18,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[700],
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.inverse,
  },
  secondaryBtn: {
    minHeight: 42,
    paddingHorizontal: 16,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.border.strong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  activeCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  activeBody: {
    padding: 14,
    gap: 12,
  },
  activeHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  activeStatusTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 17,
    color: COLORS.text.main,
  },
  activeSubMeta: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.muted,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  activeTotal: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.text.main,
    fontVariant: ['tabular-nums'],
  },
  stepperGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 4,
  },
  stepItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.surface.subtle,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleDone: {
    backgroundColor: COLORS.brand[700],
    borderColor: COLORS.brand[700],
  },
  stepCircleRider: {
    backgroundColor: COLORS.accent[500],
    borderColor: COLORS.accent[500],
  },
  stepLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 10,
    color: COLORS.text.subtle,
    textAlign: 'center',
  },
  stepLabelDone: {
    color: COLORS.brand[700],
    fontFamily: FONTS.bold,
  },
  stepLabelActive: {
    color: COLORS.text.main,
    fontFamily: FONTS.bold,
  },
  itemsStrip: {
    backgroundColor: COLORS.surface.subtle,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemsStripText: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.main,
  },
  itemsStripCount: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.brand[700],
    fontVariant: ['tabular-nums'],
  },
  partnerRow: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border.subtle,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  partnerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  partnerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.brand[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  partnerAvatarText: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.brand[800],
  },
  partnerName: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  partnerSub: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.text.muted,
  },
  callCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.brand[700],
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeFooterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 4,
  },
  trackBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[50],
    borderWidth: 1,
    borderColor: COLORS.brand[200],
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[700],
  },
  cancelOutlineBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: COLORS.semantic.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelOutlineText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.semantic.danger,
  },
  pastSection: { gap: 10 },
  sectionHeading: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.text.main,
  },
  pastCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 14,
    gap: 6,
    ...SHADOWS.card,
  },
  pastTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  statusPillSuccess: { backgroundColor: COLORS.brand[100] },
  statusPillDanger: { backgroundColor: COLORS.semantic.dangerBg },
  statusPillText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.brand[800],
  },
  pastDateText: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.text.subtle,
    fontVariant: ['tabular-nums'],
  },
  pastStoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  pastStoreName: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.text.main,
  },
  pastPrice: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.text.main,
    fontVariant: ['tabular-nums'],
  },
  pastItemsText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.muted,
    lineHeight: 18,
  },
  pastFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    marginTop: 2,
    borderTopWidth: 1,
    borderTopColor: COLORS.border.subtle,
  },
  orderIdText: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.text.subtle,
    fontVariant: ['tabular-nums'],
  },
  reorderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.brand[700],
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADII.control,
  },
  reorderBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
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
    borderRadius: RADII.card,
    padding: 18,
    gap: 10,
  },
  modalTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: COLORS.text.main,
  },
  modalSub: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.muted,
  },
  reasonsCol: { gap: 7, marginVertical: 4 },
  reasonItem: {
    padding: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    backgroundColor: COLORS.surface.subtle,
  },
  reasonItemSelected: {
    borderColor: COLORS.brand[700],
    backgroundColor: COLORS.brand[50],
  },
  reasonText: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  reasonTextSelected: {
    color: COLORS.brand[800],
    fontFamily: FONTS.bold,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  modalKeepBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.border.strong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalKeepText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  modalConfirmBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADII.control,
    backgroundColor: COLORS.semantic.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.inverse,
  },
});

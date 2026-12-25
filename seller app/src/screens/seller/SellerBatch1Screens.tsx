import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../context/AppContext';
import { sellerLiveService } from '../../services/sellerLiveService';
import { extractArray, getApiErrorMessage } from '../../services/api';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../../theme/tokens';
import {
  Badge,
  Card,
  ChipRow,
  EmptyState,
  PrimaryButton,
  ScreenContainer,
  SearchBar,
  formatINR,
} from '../../components/ui';
import { OrderRecord } from '../../types';

// =============================================================================
// 1. BILL COUNTER (POS) — Full parity with Shop-Frontend/src/pages/POSPage.jsx
// =============================================================================
export const QuickPOSFullScreen: React.FC = () => {
  const { user, products, posCart, addToPos, updatePosQty, completePosSale, refreshAllData } = useApp();
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('All');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'card'>('cash');
  const [customerPhone, setCustomerPhone] = useState('');
  const [processing, setProcessing] = useState(false);
  const [receipt, setReceipt] = useState<any>(null);

  const categories = ['All', 'Grocery', 'Dairy', 'Snacks', 'Clothing', 'Staples'];
  const filtered = products.filter((p) => {
    const matchCat = cat === 'All' || p.category.toLowerCase().includes(cat.toLowerCase());
    const matchQ = p.name.toLowerCase().includes(search.toLowerCase()) || p.sku.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchQ;
  });

  const subtotal = posCart.reduce((s, c) => s + c.product.price * c.qty, 0);
  const gst = Math.round(subtotal * 0.05);

  const handleCheckout = async () => {
    if (posCart.length === 0) return;
    setProcessing(true);
    try {
      const itemsCopy = [...posCart];
      const ord = await completePosSale(paymentMethod);
      if (ord) {
        setReceipt({
          receiptId: ord.code,
          date: new Date().toLocaleString('en-IN'),
          storeName: user.businessName || 'My Store',
          customerPhone: customerPhone.trim() || 'Walk-in Customer',
          paymentMethod: paymentMethod.toUpperCase(),
          items: itemsCopy,
          subtotal,
          gst,
          total: subtotal,
        });
        setCustomerPhone('');
        await refreshAllData();
      }
    } finally {
      setProcessing(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <ScreenContainer>
        <View style={styles.between}>
          <View>
            <Text style={styles.h1}>Bill Counter (POS)</Text>
            <Text style={styles.sub}>Tap live store items to bill walk-in customers instantly.</Text>
          </View>
          <PrimaryButton label="Refresh" variant="soft" small icon="refresh-outline" onPress={() => refreshAllData()} />
        </View>
        <View style={{ height: 10 }} />
        <SearchBar value={search} onChangeText={setSearch} placeholder="Filter item name or SKU..." />
        <ChipRow items={categories} active={cat} onSelect={setCat} />

        {filtered.length === 0 ? (
          <EmptyState icon="calculator-outline" title="No products loaded" subtitle="Add products in My Products Catalog to bill items here." />
        ) : (
          <View style={styles.grid}>
            {filtered.map((p) => {
              const inBill = posCart.find((c) => c.product.id === p.id);
              return (
                <Card key={p.id} onPress={() => addToPos(p)} style={styles.gridCard}>
                  <Text style={styles.title} numberOfLines={2}>{p.name}</Text>
                  <Text style={styles.tiny}>Stock: {p.stock} {p.unit}</Text>
                  <Text style={styles.price}>{formatINR(p.price)}</Text>
                  {inBill ? (
                    <View style={styles.stepper}>
                      <TouchableOpacity onPress={() => updatePosQty(p.id, inBill.qty - 1)} style={styles.stepBtn}>
                        <Ionicons name="remove" size={14} color={COLORS.primaryDark} />
                      </TouchableOpacity>
                      <Text style={styles.stepVal}>{inBill.qty}</Text>
                      <TouchableOpacity onPress={() => updatePosQty(p.id, inBill.qty + 1)} style={styles.stepBtn}>
                        <Ionicons name="add" size={14} color={COLORS.primaryDark} />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <Badge label="+ Tap to Add" tone="green" />
                  )}
                </Card>
              );
            })}
          </View>
        )}

        {/* Billing Summary Card */}
        <Card style={{ marginTop: 6 }}>
          <Text style={styles.h2}>Checkout Details</Text>
          <Text style={styles.label}>Customer Phone (Optional)</Text>
          <TextInput
            value={customerPhone}
            onChangeText={setCustomerPhone}
            keyboardType="phone-pad"
            placeholder="+91 98765 43210"
            placeholderTextColor={COLORS.muted}
            style={styles.input}
          />
          <Text style={styles.label}>Payment Method</Text>
          <View style={styles.rowGap}>
            {(['cash', 'upi', 'card'] as const).map((m) => (
              <PrimaryButton
                key={m}
                label={m.toUpperCase()}
                variant={paymentMethod === m ? 'primary' : 'soft'}
                small
                style={{ flex: 1 }}
                onPress={() => setPaymentMethod(m)}
              />
            ))}
          </View>
          <View style={[styles.between, { marginTop: 10 }]}>
            <Text style={styles.sub}>GST (5% incl. estimate)</Text>
            <Text style={styles.sub}>{formatINR(gst)}</Text>
          </View>
          <View style={[styles.between, { marginTop: 6 }]}>
            <Text style={{ fontSize: 16, fontWeight: '900', color: COLORS.heading }}>Bill Total</Text>
            <Text style={{ fontSize: 20, fontWeight: '900', color: COLORS.primaryDark }}>{formatINR(subtotal)}</Text>
          </View>
          <PrimaryButton
            label={processing ? 'Processing...' : `Complete Sale • ${formatINR(subtotal)}`}
            variant="orange"
            icon="checkmark-done-outline"
            disabled={posCart.length === 0 || processing}
            style={{ marginTop: 12 }}
            onPress={handleCheckout}
          />
        </Card>
      </ScreenContainer>

      {/* Receipt Modal */}
      <Modal visible={!!receipt} transparent animationType="slide" onRequestClose={() => setReceipt(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={{ alignItems: 'center', marginBottom: 12 }}>
              <Ionicons name="checkmark-circle" size={44} color={COLORS.brandGreen} />
              <Text style={styles.h1}>Bill Completed!</Text>
              <Text style={styles.sub}>{receipt?.storeName} • {receipt?.receiptId}</Text>
              <Text style={styles.tiny}>{receipt?.date}</Text>
            </View>
            <ScrollView style={{ maxHeight: 220 }}>
              {(receipt?.items || []).map((it: any) => (
                <View key={it.product.id} style={[styles.between, { paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: COLORS.border }]}>
                  <Text style={{ flex: 1, fontSize: 13, color: COLORS.text }}>{it.product.name} × {it.qty}</Text>
                  <Text style={{ fontWeight: '700', color: COLORS.heading }}>{formatINR(it.product.price * it.qty)}</Text>
                </View>
              ))}
            </ScrollView>
            <View style={[styles.between, { marginTop: 12 }]}>
              <Text style={{ fontWeight: '800' }}>Paid via {receipt?.paymentMethod}</Text>
              <Text style={{ fontSize: 18, fontWeight: '900', color: COLORS.primaryDark }}>{formatINR(receipt?.total || 0)}</Text>
            </View>
            <Text style={[styles.tiny, { marginTop: 4 }]}>Customer: {receipt?.customerPhone}</Text>
            <PrimaryButton label="Start New Bill" style={{ marginTop: 14 }} onPress={() => setReceipt(null)} />
          </View>
        </View>
      </Modal>
    </View>
  );
};

// =============================================================================
// 2. APP ORDERS — Full parity with Shop-Frontend/src/pages/OrdersPage.jsx
// =============================================================================
export const SellerOrdersFullScreen: React.FC = () => {
  const { orders, updateOrderStatus, refreshAllData } = useApp();
  const [tab, setTab] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [declineOrder, setDeclineOrder] = useState<OrderRecord | null>(null);
  const [declineReason, setDeclineReason] = useState('');

  const tabs = ['All', 'New', 'Pending', 'Accepted', 'Packing', 'In Transit', 'Delivered', 'Cancelled'];
  const filtered = orders.filter((o) => {
    const matchTab = tab === 'All' || o.status === tab;
    const matchQ =
      o.code.toLowerCase().includes(search.toLowerCase()) ||
      o.partyName.toLowerCase().includes(search.toLowerCase());
    return matchTab && matchQ;
  });

  const confirmDecline = async () => {
    if (!declineOrder) return;
    await updateOrderStatus(declineOrder.id, 'Cancelled');
    setDeclineOrder(null);
    setDeclineReason('');
  };

  return (
    <ScreenContainer>
      <View style={styles.between}>
        <Text style={styles.h1}>Customer App Orders</Text>
        <PrimaryButton label="Refresh" variant="soft" small icon="refresh-outline" onPress={() => refreshAllData()} />
      </View>
      <View style={{ height: 10 }} />
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search Order ID or Customer..." />
      <ChipRow items={tabs} active={tab} onSelect={setTab} />

      {filtered.length === 0 ? (
        <EmptyState icon="receipt-outline" title="No orders found" subtitle="Customer app orders matching this filter will appear here." />
      ) : (
        filtered.map((o) => (
          <Card key={o.id} onPress={() => setSelectedOrder(o)}>
            <View style={styles.between}>
              <Text style={styles.title}>#{o.code}</Text>
              <Badge
                label={o.status}
                tone={o.status === 'Delivered' || o.status === 'Completed' ? 'green' : o.status === 'Cancelled' ? 'red' : 'orange'}
              />
            </View>
            <Text style={styles.sub}>{o.partyName} • {o.itemsCount} items • {o.date}</Text>
            <View style={[styles.between, { marginTop: 8 }]}>
              <Text style={styles.price}>{formatINR(o.total)}</Text>
              <Badge label={o.paymentStatus} tone="gray" />
            </View>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
              {(o.status === 'New' || o.status === 'Pending') ? (
                <>
                  <PrimaryButton label="Accept" small onPress={() => updateOrderStatus(o.id, 'Accepted')} />
                  <PrimaryButton label="Decline" variant="danger" small onPress={() => setDeclineOrder(o)} />
                </>
              ) : null}
              {o.status === 'Accepted' ? (
                <PrimaryButton label="Mark Packed" small onPress={() => updateOrderStatus(o.id, 'Packing')} />
              ) : null}
              {o.status === 'Packing' ? (
                <PrimaryButton label="Dispatch" variant="orange" small onPress={() => updateOrderStatus(o.id, 'In Transit')} />
              ) : null}
              {o.status === 'In Transit' ? (
                <PrimaryButton label="Mark Delivered" small onPress={() => updateOrderStatus(o.id, 'Delivered')} />
              ) : null}
              <PrimaryButton label="Details" variant="outline" small onPress={() => setSelectedOrder(o)} />
            </View>
          </Card>
        ))
      )}

      {/* Order Detail Modal */}
      <Modal visible={!!selectedOrder} transparent animationType="slide" onRequestClose={() => setSelectedOrder(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.between}>
              <Text style={styles.h1}>Order #{selectedOrder?.code}</Text>
              <TouchableOpacity onPress={() => setSelectedOrder(null)}>
                <Ionicons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.sub, { marginTop: 4 }]}>
              Customer: {selectedOrder?.partyName} ({selectedOrder?.partyType})
            </Text>
            <Text style={styles.sub}>Invoice: {selectedOrder?.invoiceNo || selectedOrder?.code}</Text>
            <Text style={styles.sub}>Items Count: {selectedOrder?.itemsCount} • Payment: {selectedOrder?.paymentStatus}</Text>
            {selectedOrder?.driverName ? (
              <Text style={styles.sub}>Driver: {selectedOrder.driverName} {selectedOrder.driverPhone ? `(${selectedOrder.driverPhone})` : ''}</Text>
            ) : null}
            <Text style={[styles.price, { fontSize: 22, marginTop: 10 }]}>
              Total: {formatINR(selectedOrder?.total || 0)}
            </Text>
            <PrimaryButton label="Close" variant="soft" style={{ marginTop: 14 }} onPress={() => setSelectedOrder(null)} />
          </View>
        </View>
      </Modal>

      {/* Decline Reason Modal */}
      <Modal visible={!!declineOrder} transparent animationType="slide" onRequestClose={() => setDeclineOrder(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.h1}>Decline Order #{declineOrder?.code}</Text>
            <Text style={[styles.label, { marginTop: 10 }]}>Reason for declining</Text>
            <TextInput
              value={declineReason}
              onChangeText={setDeclineReason}
              placeholder="e.g., Out of stock / Store closing"
              placeholderTextColor={COLORS.muted}
              multiline
              style={[styles.input, { height: 70 }]}
            />
            <View style={styles.rowGap}>
              <PrimaryButton label="Cancel" variant="soft" style={{ flex: 1 }} onPress={() => setDeclineOrder(null)} />
              <PrimaryButton label="Confirm Decline" variant="danger" style={{ flex: 1 }} onPress={confirmDecline} />
            </View>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
};

// =============================================================================
// 3. BANK PAYOUTS & MONEY — Full 4-Tab Parity with FinancePage.jsx
// =============================================================================
export const FinanceFullScreen: React.FC = () => {
  const [tab, setTab] = useState<'Summary' | 'Settlements' | 'Khata' | 'Razorpay'>('Summary');
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<any>({});
  const [txs, setTxs] = useState<any[]>([]);
  const [settlements, setSettlements] = useState<any[]>([]);
  const [khata, setKhata] = useState<any[]>([]);
  const [rzpTxs, setRzpTxs] = useState<any[]>([]);
  const [selectedSettlement, setSelectedSettlement] = useState<any>(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const loadFinance = useCallback(async () => {
    setLoading(true);
    const [sumR, txR, setR, khR, rzR] = await Promise.allSettled([
      sellerLiveService.getFinanceSummary(),
      sellerLiveService.getFinanceTransactions(),
      sellerLiveService.getFinanceSettlements(),
      sellerLiveService.getKhata(),
      sellerLiveService.getRazorpayTransactions(),
    ]);
    if (sumR.status === 'fulfilled') setSummary(sumR.value.data?.data ?? sumR.value.data ?? {});
    if (txR.status === 'fulfilled') setTxs(extractArray(txR.value.data));
    if (setR.status === 'fulfilled') setSettlements(extractArray(setR.value.data));
    if (khR.status === 'fulfilled') setKhata(extractArray(khR.value.data));
    if (rzR.status === 'fulfilled') setRzpTxs(extractArray(rzR.value.data));
    setLoading(false);
  }, []);

  useEffect(() => {
    loadFinance();
  }, [loadFinance]);

  const handleWithdraw = async () => {
    setWithdrawing(true);
    try {
      await sellerLiveService.withdrawToBank();
      Alert.alert('Withdrawal Initiated', 'Payout withdrawal sent to your linked bank account.');
      loadFinance();
    } catch (err) {
      Alert.alert('Withdrawal Failed', getApiErrorMessage(err));
    } finally {
      setWithdrawing(false);
    }
  };

  const handlePayKhata = async (poId: string) => {
    try {
      await sellerLiveService.payKhataOrder(poId);
      Alert.alert('Khata Paid', `Invoice ${poId} settled successfully.`);
      loadFinance();
    } catch (err) {
      Alert.alert('Payment Failed', getApiErrorMessage(err));
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.between}>
        <Text style={styles.h1}>Bank Payouts & Money</Text>
        <PrimaryButton label="Refresh" variant="soft" small icon="refresh-outline" onPress={loadFinance} />
      </View>

      {/* Summary Hero */}
      <Card style={{ backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark, marginTop: 10 }}>
        <Text style={{ color: COLORS.softGreen, fontSize: 11, fontWeight: '800' }}>AVAILABLE TO WITHDRAW</Text>
        <Text style={{ color: COLORS.white, fontSize: 28, fontWeight: '900', marginTop: 4 }}>
          {formatINR(Number(summary.balance ?? summary.pending_settlement_amount ?? 0))}
        </Text>
        <Text style={{ color: '#DCFCE7', fontSize: 12, marginTop: 4 }}>
          Gross Sales: {formatINR(Number(summary.gross_sales ?? 0))} • Net Earnings: {formatINR(Number(summary.net_earnings ?? 0))}
        </Text>
        <PrimaryButton
          label={withdrawing ? 'Withdrawing...' : 'Withdraw to Bank'}
          variant="orange"
          small
          icon="arrow-up-circle-outline"
          disabled={withdrawing}
          style={{ marginTop: 12, alignSelf: 'flex-start' }}
          onPress={handleWithdraw}
        />
      </Card>

      <View style={styles.rowGap}>
        <Card style={{ flex: 1 }}>
          <Text style={styles.tiny}>Settled</Text>
          <Text style={[styles.price, { color: COLORS.primaryDark }]}>{formatINR(Number(summary.settled_amount ?? 0))}</Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text style={styles.tiny}>Platform Fee</Text>
          <Text style={[styles.price, { color: COLORS.dangerText }]}>{formatINR(Number(summary.total_commission ?? 0))}</Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text style={styles.tiny}>Refunded</Text>
          <Text style={[styles.price, { color: COLORS.orange }]}>{formatINR(Number(summary.total_refunded ?? 0))}</Text>
        </Card>
      </View>

      <ChipRow
        items={['Summary', 'Settlements', 'Khata', 'Razorpay']}
        active={tab}
        onSelect={(t) => setTab(t as any)}
      />

      {loading ? (
        <ActivityIndicator size="large" color={COLORS.primaryDark} style={{ marginVertical: 24 }} />
      ) : tab === 'Summary' ? (
        txs.length === 0 ? (
          <EmptyState icon="wallet-outline" title="No transactions yet" subtitle="Live transactions from /finance/transactions appear here." />
        ) : (
          txs.map((t, i) => (
            <Card key={t.id || i}>
              <View style={styles.between}>
                <Text style={styles.title}>{t.description || t.title || t.type || 'Transaction'}</Text>
                <Text style={styles.price}>{formatINR(Number(t.amount || 0))}</Text>
              </View>
              <Text style={styles.tiny}>{String(t.created_at || '').slice(0, 16).replace('T', ' ')}</Text>
            </Card>
          ))
        )
      ) : tab === 'Settlements' ? (
        settlements.length === 0 ? (
          <EmptyState icon="document-text-outline" title="No settlement batches" subtitle="Completed bank payouts appear here." />
        ) : (
          settlements.map((s, i) => (
            <Card key={s.id || i} onPress={() => setSelectedSettlement(s)}>
              <View style={styles.between}>
                <Text style={styles.title}>{s.settlement_cycle || `Batch #${s.id}`}</Text>
                <Badge label={s.status || 'Settled'} tone="green" />
              </View>
              <Text style={styles.sub}>
                Gross: {formatINR(Number(s.total_sales || 0))} • Fee: -{formatINR(Number(s.total_commission || 0))}
              </Text>
              <Text style={[styles.price, { marginTop: 4 }]}>Net: {formatINR(Number(s.net_payable || 0))}</Text>
            </Card>
          ))
        )
      ) : tab === 'Khata' ? (
        khata.length === 0 ? (
          <EmptyState icon="book-outline" title="No Khata entries" subtitle="B2B credit ledger entries appear here." />
        ) : (
          khata.map((k, i) => (
            <Card key={k.id || i}>
              <View style={styles.between}>
                <Text style={styles.title}>{k.order_number || k.reference_id || `PO #${k.id}`}</Text>
                <Badge label={k.status || 'Due'} tone={String(k.status).toLowerCase() === 'paid' ? 'green' : 'orange'} />
              </View>
              <View style={[styles.between, { marginTop: 8 }]}>
                <Text style={styles.price}>{formatINR(Number(k.amount || k.total_amount || 0))}</Text>
                {String(k.status).toLowerCase() !== 'paid' ? (
                  <PrimaryButton label="Pay Now" variant="orange" small onPress={() => handlePayKhata(String(k.po_id || k.id))} />
                ) : null}
              </View>
            </Card>
          ))
        )
      ) : rzpTxs.length === 0 ? (
        <EmptyState icon="card-outline" title="No Razorpay records" subtitle="Captured & failed online payments appear here." />
      ) : (
        rzpTxs.map((r, i) => (
          <Card key={r.id || i}>
            <View style={styles.between}>
              <Text style={styles.title}>{r.context_type || 'Online Payment'}</Text>
              <Badge label={r.status || 'PENDING'} tone={r.status === 'CAPTURED' ? 'green' : 'orange'} />
            </View>
            <Text style={styles.sub}>{r.razorpay_order_id} • {r.payment_method || '-'}</Text>
            <Text style={styles.price}>{formatINR(Number(r.amount_rupees || 0))}</Text>
          </Card>
        ))
      )}

      {/* Settlement Breakdown Modal */}
      <Modal visible={!!selectedSettlement} transparent animationType="slide" onRequestClose={() => setSelectedSettlement(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.between}>
              <Text style={styles.h1}>{selectedSettlement?.settlement_cycle || 'Settlement Breakdown'}</Text>
              <TouchableOpacity onPress={() => setSelectedSettlement(null)}>
                <Ionicons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.sub, { marginVertical: 8 }]}>
              Gross: {formatINR(Number(selectedSettlement?.total_sales || 0))} • Fee: -{formatINR(Number(selectedSettlement?.total_commission || 0))} • Net: {formatINR(Number(selectedSettlement?.net_payable || 0))}
            </Text>
            <ScrollView style={{ maxHeight: 240 }}>
              {(selectedSettlement?.items || []).map((it: any, idx: number) => (
                <View key={idx} style={[styles.between, { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: COLORS.border }]}>
                  <Text style={{ fontWeight: '700', color: COLORS.text }}>{it.order_number || it.seller_order_id}</Text>
                  <Text style={{ fontWeight: '800', color: COLORS.primaryDark }}>{formatINR(Number(it.amount || 0))}</Text>
                </View>
              ))}
            </ScrollView>
            <PrimaryButton label="Close" variant="soft" style={{ marginTop: 12 }} onPress={() => setSelectedSettlement(null)} />
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  h1: { fontSize: 20, fontWeight: '900', color: COLORS.heading },
  h2: { fontSize: 15, fontWeight: '800', color: COLORS.heading, marginBottom: 8 },
  title: { fontSize: 14, fontWeight: '800', color: COLORS.heading },
  sub: { fontSize: 12, color: COLORS.textTertiary, marginTop: 2 },
  tiny: { fontSize: 11, color: COLORS.muted },
  price: { fontSize: 15, fontWeight: '900', color: COLORS.primaryDark, marginTop: 4 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowGap: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  gridCard: { width: '48.5%', padding: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, backgroundColor: COLORS.surfaceSoft, marginTop: 8, alignSelf: 'flex-start' },
  stepBtn: { paddingHorizontal: 10, paddingVertical: 5 },
  stepVal: { minWidth: 24, textAlign: 'center', fontWeight: '800', color: COLORS.heading },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 6 },
  input: {
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 10,
  },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(17,24,39,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SPACING.xl, maxHeight: '85%', ...SHADOWS.floating },
});

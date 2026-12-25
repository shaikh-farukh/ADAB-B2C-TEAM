import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { sellerLiveService } from '../../services/sellerLiveService';
import { extractArray } from '../../services/api';
import { COLORS } from '../../theme/tokens';
import {
  Badge,
  Card,
  ChipRow,
  EmptyState,
  KpiCard,
  PrimaryButton,
  ScreenContainer,
  formatINR,
} from '../../components/ui';
import { useApp } from '../../context/AppContext';

// =============================================================================
// 1. SALES REPORTS & GSTR — ReportsPage.jsx parity
// =============================================================================
export const ReportsFullScreen: React.FC = () => {
  const { orders, products } = useApp();
  const [tab, setTab] = useState<'Overview' | 'GSTR'>('Overview');
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<any>({});
  const [gstr, setGstr] = useState<any[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    const [aR, gR] = await Promise.allSettled([
      sellerLiveService.getAnalytics(),
      sellerLiveService.getGstrReport(),
    ]);
    if (aR.status === 'fulfilled') setSummary(aR.value.data?.summary ?? aR.value.data?.data ?? aR.value.data ?? {});
    if (gR.status === 'fulfilled') setGstr(extractArray(gR.value.data));
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const totalSales = Number(summary.total_revenue ?? orders.reduce((s, o) => s + o.total, 0));
  const totalOrders = Number(summary.total_orders ?? orders.length);
  const avgOrder = totalOrders > 0 ? totalSales / totalOrders : 0;

  return (
    <ScreenContainer>
      <View style={styles.between}>
        <Text style={styles.h1}>Sales Reports & GSTR</Text>
        <PrimaryButton label="Refresh" variant="soft" small icon="refresh-outline" onPress={load} />
      </View>
      <View style={{ height: 10 }} />
      <ChipRow items={['Overview', 'GSTR']} active={tab} onSelect={(t) => setTab(t as any)} />

      {loading ? (
        <ActivityIndicator color={COLORS.primaryDark} style={{ marginVertical: 24 }} />
      ) : tab === 'Overview' ? (
        <>
          <View style={styles.rowGap}>
            <KpiCard label="Total Revenue" value={formatINR(totalSales)} />
            <KpiCard label="Total Orders" value={String(totalOrders)} accent={COLORS.orange} />
          </View>
          <View style={[styles.rowGap, { marginBottom: 12 }]}>
            <KpiCard label="Avg Order" value={formatINR(avgOrder)} />
            <KpiCard label="Active SKUs" value={String(products.length)} accent={COLORS.b2bDarkGreen} />
          </View>
          <Card>
            <Text style={styles.title}>Inventory Snapshot</Text>
            <Text style={styles.sub}>In Stock: {products.filter((p) => p.stock > 15).length}</Text>
            <Text style={styles.sub}>Low Stock (≤15): {products.filter((p) => p.stock > 0 && p.stock <= 15).length}</Text>
            <Text style={styles.sub}>Out of Stock: {products.filter((p) => p.stock === 0).length}</Text>
          </Card>
        </>
      ) : gstr.length === 0 ? (
        <EmptyState icon="document-text-outline" title="No GSTR records" subtitle="GST-compliant invoice rows from /analytics/gstr appear here." />
      ) : (
        gstr.map((row, idx) => (
          <Card key={row.id || idx}>
            <View style={styles.between}>
              <Text style={styles.title}>{row.invoice_number || row.hsn_code || `Entry #${idx + 1}`}</Text>
              <Badge label={`${row.gst_rate ?? 0}% GST`} tone="green" />
            </View>
            <Text style={styles.sub}>
              Taxable: {formatINR(Number(row.taxable_value ?? row.subtotal ?? 0))} • Tax: {formatINR(Number(row.tax_amount ?? row.gst_amount ?? 0))}
            </Text>
          </Card>
        ))
      )}
    </ScreenContainer>
  );
};

// =============================================================================
// 2. SMART AI RESTOCK RECOMMENDATIONS — RecommendationsPage.jsx parity
// =============================================================================
export const RecommendationsFullScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { products } = useApp();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<any[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await sellerLiveService.getRecommendations();
      setItems(extractArray(res.data));
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const lowStock = products.filter((p) => p.stock <= 15);

  return (
    <ScreenContainer>
      <Card style={{ backgroundColor: COLORS.aiStart, borderColor: COLORS.aiStart }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name="sparkles" size={22} color={COLORS.amberStar} />
          <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: '900' }}>Smart AI Restock</Text>
          <Badge label="LIVE DB" tone="purple" />
        </View>
        <Text style={{ color: '#E0E7FF', fontSize: 12, marginTop: 6 }}>
          Live demand suggestions from /seller/recommendations & low-stock alerts.
        </Text>
      </Card>

      {loading ? (
        <ActivityIndicator color={COLORS.primaryDark} style={{ marginVertical: 20 }} />
      ) : items.length === 0 ? (
        <>
          {lowStock.length === 0 ? (
            <EmptyState icon="checkmark-circle-outline" title="All caught up!" subtitle="No urgent restock recommendations right now." />
          ) : (
            lowStock.map((p) => (
              <Card key={p.id}>
                <View style={styles.between}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{p.name}</Text>
                    <Text style={styles.sub}>Only {p.stock} {p.unit} left • Wholesale {formatINR(p.wholesalePrice)}</Text>
                  </View>
                  <PrimaryButton label="Restock" small onPress={() => navigation.navigate('BuyNearby')} />
                </View>
              </Card>
            ))
          )}
        </>
      ) : (
        items.map((r, i) => (
          <Card key={r.id || i}>
            <Text style={styles.title}>{r.title || r.product_name || r.name}</Text>
            <Text style={styles.sub}>{r.reason || r.description || 'High nearby demand'}</Text>
            <PrimaryButton
              label={r.action_label || 'Restock Now'}
              small
              style={{ marginTop: 10, alignSelf: 'flex-start' }}
              onPress={() => {
                Alert.alert('Suggestion', 'Opening Nearby Kiranas to restock.');
                navigation.navigate('BuyNearby');
              }}
            />
          </Card>
        ))
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  h1: { fontSize: 19, fontWeight: '900', color: COLORS.heading },
  title: { fontSize: 14, fontWeight: '800', color: COLORS.heading },
  sub: { fontSize: 12, color: COLORS.textTertiary, marginTop: 2 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowGap: { flexDirection: 'row', gap: 10, marginBottom: 10 },
});

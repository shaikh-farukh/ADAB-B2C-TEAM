import React, { useState } from 'react';
import {
  Alert,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../context/AppContext';
import { COLORS, RADIUS } from '../../theme/tokens';
import {
  Badge,
  Card,
  ChipRow,
  KpiCard,
  PrimaryButton,
  QuickTile,
  ScreenContainer,
  SectionHeader,
  formatINR,
} from '../../components/ui';

// 13 — Manufacturer Home
export const ManufacturerHomeScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { user, orders, partners } = useApp();
  const distCount = partners.filter((p) => p.type === 'distributor').length;

  const mfgMenu = [
    { label: 'Profile Setup', route: 'MfgProfileSetup', icon: 'business-outline' as const },
    { label: 'Orders List', route: 'MfgOrders', icon: 'receipt-outline' as const },
    { label: 'Dist Requests', route: 'DistRequests', icon: 'person-add-outline' as const },
    { label: 'Distributors', route: 'DistributorsList', icon: 'people-outline' as const },
    { label: 'Aging Report', route: 'AgingReport', icon: 'time-outline' as const },
    { label: 'Ledger', route: 'LedgerStatement', icon: 'book-outline' as const },
    { label: 'Reconciliation', route: 'Reconciliation', icon: 'git-compare-outline' as const },
    { label: 'Settlements', route: 'Settlements', icon: 'cash-outline' as const },
    { label: 'Campaigns', route: 'Campaigns', icon: 'megaphone-outline' as const },
    { label: 'Logistics', route: 'LogisticsProviders', icon: 'cube-outline' as const },
    { label: 'Drivers', route: 'Drivers', icon: 'id-card-outline' as const },
    { label: 'Vehicles', route: 'Vehicles', icon: 'car-outline' as const },
    { label: 'Audit Logs', route: 'AuditLogs', icon: 'list-outline' as const },
  ];

  return (
    <ScreenContainer>
      <Text style={styles.greeting}>Manufacturer Portal</Text>
      <Text style={styles.subGreeting}>{user.businessName} • Factory & Brand Hub</Text>

      <Card style={styles.heroCard}>
        <Text style={styles.heroLabel}>Monthly Factory Dispatch Value</Text>
        <Text style={styles.heroValue}>{formatINR(orders.reduce((s, o) => s + o.total, 0) * 3)}</Text>
        <Text style={styles.heroMeta}>{distCount} distributors • {orders.filter((o) => o.status !== 'Delivered').length} pending dispatch</Text>
      </Card>

      <View style={styles.quickRow}>
        <QuickTile label="Products" icon="pricetags-outline" onPress={() => navigation.navigate('MfgProducts')} />
        <QuickTile label="Orders" icon="receipt-outline" onPress={() => navigation.navigate('MfgOrders')} />
        <QuickTile label="Dispatch" icon="bus-outline" tint={COLORS.softOrange} color={COLORS.b2bOrange} onPress={() => navigation.navigate('MfgDispatch')} />
        <QuickTile label="Payments" icon="wallet-outline" onPress={() => navigation.navigate('Settlements')} />
      </View>

      <SectionHeader title="All Manufacturer Features" />
      <View style={styles.moduleGrid}>
        {mfgMenu.map((m) => (
          <TouchableOpacity key={m.route} onPress={() => navigation.navigate(m.route)} style={styles.moduleItem}>
            <Ionicons name={m.icon} size={20} color={COLORS.primaryDark} />
            <Text style={styles.moduleLabel} numberOfLines={2}>{m.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScreenContainer>
  );
};

// 14 — Manufacturer Products & Inventory
export const MfgProductsScreen: React.FC = () => {
  const { products, toggleProductActive, adjustStock } = useApp();
  return (
    <ScreenContainer>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
        <PrimaryButton label="+ Add SKU" small style={{ flex: 1 }} onPress={() => Alert.alert('Add Product', 'Manufacturer SKU editor ready.')} />
        <PrimaryButton label="Bulk Import CSV" variant="outline" small style={{ flex: 1 }} onPress={() => Alert.alert('Bulk Import', 'CSV import queue ready.')} />
      </View>
      {products.map((p) => (
        <Card key={p.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{p.name}</Text>
              <Text style={styles.sub}>SKU {p.sku} • Ex-Factory {formatINR(p.wholesalePrice)} • Stock {p.stock}</Text>
            </View>
            <Switch value={p.active} onValueChange={() => toggleProductActive(p.id)} trackColor={{ false: COLORS.borderStrong, true: COLORS.b2bGreen }} thumbColor={COLORS.white} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
            <Badge label={p.active ? 'Active' : 'Paused'} tone={p.active ? 'green' : 'gray'} />
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <PrimaryButton label="+25 Stock" variant="soft" small onPress={() => adjustStock(p.id, 25)} />
            </View>
          </View>
        </Card>
      ))}
    </ScreenContainer>
  );
};

// 15 — Manufacturer Dispatch & Logistics
export const MfgDispatchScreen: React.FC = () => {
  const { orders, updateOrderStatus } = useApp();
  const pending = orders.filter((o) => o.status !== 'Delivered' && o.status !== 'Completed');

  return (
    <ScreenContainer>
      {pending.map((o) => (
        <Card key={o.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={styles.title}>#{o.code} • {o.partyName}</Text>
            <Badge label={o.status} tone="orange" />
          </View>
          <Text style={styles.sub}>
            Cartons: {o.cartons || 10} • Vehicle: {o.vehicleNo || 'Assign pending'} • Invoice: {o.invoiceNo}
          </Text>
          <PrimaryButton
            label="Mark Dispatched"
            variant="primary"
            icon="checkmark-done-outline"
            small
            style={{ marginTop: 10 }}
            onPress={() => {
              updateOrderStatus(o.id, 'Dispatched');
              Alert.alert('Dispatched', `Order #${o.code} marked dispatched.`);
            }}
          />
        </Card>
      ))}
    </ScreenContainer>
  );
};

// 48 — Manufacturer Profile Setup
export const MfgProfileSetupScreen: React.FC = () => {
  const { user, updateUser } = useApp();
  const [brand, setBrand] = useState(user.businessName);
  const [fssai, setFssai] = useState('11521034000912');
  return (
    <ScreenContainer>
      <Card>
        <Text style={styles.heading}>Factory & Brand Setup</Text>
        <Text style={styles.label}>Brand / Factory Name</Text>
        <TextInput value={brand} onChangeText={setBrand} style={styles.input} />
        <Text style={styles.label}>FSSAI / License No.</Text>
        <TextInput value={fssai} onChangeText={setFssai} style={styles.input} />
        <PrimaryButton label="Save Factory Profile" onPress={() => { updateUser({ businessName: brand }); Alert.alert('Saved', 'Manufacturer profile updated.'); }} />
      </Card>
    </ScreenContainer>
  );
};

// 50 — Manufacturer Order List
export const MfgOrdersScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { orders, updateOrderStatus } = useApp();
  const [tab, setTab] = useState('All');
  const list = orders.filter((o) => tab === 'All' || o.status === tab);

  return (
    <ScreenContainer>
      <ChipRow items={['All', 'New', 'Processing', 'Dispatched', 'Delivered']} active={tab} onSelect={setTab} />
      {list.map((o) => (
        <Card key={o.id} onPress={() => navigation.navigate('OrderDetail', { order: o })}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={styles.title}>#{o.code}</Text>
            <Badge label={o.status} tone={o.status === 'Delivered' ? 'green' : 'orange'} />
          </View>
          <Text style={styles.sub}>{o.partyName} • {formatINR(o.total)}</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <PrimaryButton label="Approve" small onPress={() => updateOrderStatus(o.id, 'Processing')} />
            <PrimaryButton label="Dispatch" variant="orange" small onPress={() => updateOrderStatus(o.id, 'Dispatched')} />
          </View>
        </Card>
      ))}
    </ScreenContainer>
  );
};

// 51 — Distributor Requests
export const DistRequestsScreen: React.FC = () => {
  const { partners, updatePartnerStatus } = useApp();
  const list = partners.filter((p) => p.type === 'distributor');
  return (
    <ScreenContainer>
      {list.map((d) => (
        <Card key={d.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={styles.title}>{d.name}</Text>
            <Badge label={d.status || 'Pending'} tone={d.status === 'Approved' ? 'green' : d.status === 'Rejected' ? 'red' : 'orange'} />
          </View>
          <Text style={styles.sub}>{d.owner} • {d.region} • {d.category}</Text>
          {d.status === 'Pending' ? (
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <PrimaryButton label="Approve" small onPress={() => updatePartnerStatus(d.id, 'Approved')} />
              <PrimaryButton label="Reject" variant="danger" small onPress={() => updatePartnerStatus(d.id, 'Rejected')} />
            </View>
          ) : null}
        </Card>
      ))}
    </ScreenContainer>
  );
};

// 52 — Distributors List
export const DistributorsListScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { partners } = useApp();
  const list = partners.filter((p) => p.type === 'distributor');
  return (
    <ScreenContainer>
      {list.map((d) => (
        <Card key={d.id}>
          <Text style={styles.title}>{d.name}</Text>
          <Text style={styles.sub}>{d.region} • {d.ordersCount || 0} orders • {d.phone}</Text>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.primaryDark, marginTop: 6 }}>
            Credit Used: {formatINR(d.creditUsed || 0)} / {formatINR(d.creditLimit || 0)}
          </Text>
          <PrimaryButton label="View Ledger" variant="outline" small style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={() => navigation.navigate('LedgerStatement')} />
        </Card>
      ))}
    </ScreenContainer>
  );
};

// 53 — Aging Report
export const AgingReportScreen: React.FC = () => {
  const buckets = [
    { label: '0–30 Days', amount: 185000, tone: 'green' as const },
    { label: '31–60 Days', amount: 64000, tone: 'orange' as const },
    { label: '61–90 Days', amount: 22000, tone: 'orange' as const },
    { label: '90+ Days', amount: 8500, tone: 'red' as const },
  ];
  return (
    <ScreenContainer>
      {buckets.map((b) => (
        <Card key={b.label}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.title}>{b.label}</Text>
            <Badge label={formatINR(b.amount)} tone={b.tone} />
          </View>
        </Card>
      ))}
      <PrimaryButton label="Send Payment Reminders" variant="orange" icon="notifications-outline" onPress={() => Alert.alert('Sent', 'Reminders sent to overdue distributors.')} />
    </ScreenContainer>
  );
};

// 55 — Reconciliation Dashboard
export const ReconciliationScreen: React.FC = () => {
  const [matched, setMatched] = useState(42);
  const [unmatched, setUnmatched] = useState(3);
  return (
    <ScreenContainer>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
        <KpiCard label="Matched" value={String(matched)} />
        <KpiCard label="Unmatched" value={String(unmatched)} accent={COLORS.orange} />
      </View>
      <Card>
        <Text style={styles.title}>UTR-8841209 • ₹42,000</Text>
        <Text style={styles.sub}>Pending invoice match for INV-2026-8398</Text>
        <PrimaryButton
          label="Reconcile Now"
          small
          style={{ marginTop: 10, alignSelf: 'flex-start' }}
          onPress={() => {
            if (unmatched > 0) {
              setMatched(matched + 1);
              setUnmatched(unmatched - 1);
            }
          }}
        />
      </Card>
    </ScreenContainer>
  );
};

// 56 — Settlements
export const SettlementsScreen: React.FC = () => (
  <ScreenContainer>
    <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
      <KpiCard label="Settled (MTD)" value={formatINR(482500)} />
      <KpiCard label="Pending Payout" value={formatINR(94200)} accent={COLORS.orange} />
    </View>
    {[
      { id: 'SET-441', date: '21 Dec 2026', amount: 164200, utr: 'UTR98341205', status: 'Settled' },
      { id: 'SET-438', date: '18 Dec 2026', amount: 218300, utr: 'UTR98311982', status: 'Settled' },
      { id: 'SET-445', date: 'Processing', amount: 94200, utr: 'Pending UTR', status: 'Pending' },
    ].map((s) => (
      <Card key={s.id}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={styles.title}>{s.id} • {formatINR(s.amount)}</Text>
          <Badge label={s.status} tone={s.status === 'Settled' ? 'green' : 'orange'} />
        </View>
        <Text style={styles.sub}>{s.date} • {s.utr}</Text>
      </Card>
    ))}
  </ScreenContainer>
);

// 57 — Campaigns
export const CampaignsScreen: React.FC = () => {
  const { campaigns, toggleCampaign } = useApp();
  return (
    <ScreenContainer>
      <PrimaryButton label="+ New Trade Campaign" variant="orange" icon="add" style={{ marginBottom: 14 }} onPress={() => Alert.alert('Campaign', 'Trade campaign builder ready.')} />
      {campaigns.map((c) => (
        <Card key={c.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{c.title}</Text>
              <Text style={styles.sub}>{c.slab}</Text>
              <Text style={{ fontSize: 11, color: COLORS.primaryDark, fontWeight: '700', marginTop: 4 }}>
                {c.region} • {c.roi}
              </Text>
            </View>
            <Switch value={c.active} onValueChange={() => toggleCampaign(c.id)} trackColor={{ false: COLORS.borderStrong, true: COLORS.b2bGreen }} thumbColor={COLORS.white} />
          </View>
        </Card>
      ))}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  greeting: { fontSize: 20, fontWeight: '900', color: COLORS.heading },
  subGreeting: { fontSize: 12, color: COLORS.textTertiary, marginBottom: 12 },
  heroCard: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  heroLabel: { color: COLORS.softGreen, fontSize: 12, fontWeight: '700' },
  heroValue: { color: COLORS.white, fontSize: 28, fontWeight: '900', marginTop: 4 },
  heroMeta: { color: '#DCFCE7', fontSize: 12, marginTop: 4 },
  quickRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  moduleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  moduleItem: {
    width: '31.5%',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 6,
  },
  moduleLabel: { fontSize: 11, fontWeight: '700', color: COLORS.text, textAlign: 'center' },
  heading: { fontSize: 15, fontWeight: '800', color: COLORS.heading, marginBottom: 8 },
  title: { fontSize: 14, fontWeight: '800', color: COLORS.heading },
  sub: { fontSize: 12, color: COLORS.textTertiary, marginTop: 2 },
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
});

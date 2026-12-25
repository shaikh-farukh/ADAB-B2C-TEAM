import React, { useState } from 'react';
import {
  Alert,
  StyleSheet,
  Switch,
  Text,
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
  ScreenContainer,
  SectionHeader,
  formatINR,
} from '../../components/ui';
import { OrderRecord } from '../../types';

// 16 — Credit, Payments & Invoices
export const CreditPaymentsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { user, transactions, recordPayment } = useApp();
  const usedPct = Math.min(100, Math.round((user.creditUsed / user.creditLimit) * 100));

  return (
    <ScreenContainer>
      <Card style={{ backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark }}>
        <Text style={{ color: COLORS.softGreen, fontSize: 12, fontWeight: '700' }}>CREDIT LIMIT USAGE</Text>
        <Text style={{ color: COLORS.white, fontSize: 26, fontWeight: '900', marginTop: 4 }}>
          {formatINR(user.creditLimit - user.creditUsed)} available
        </Text>
        <Text style={{ color: '#DCFCE7', fontSize: 12, marginTop: 4 }}>
          Used {formatINR(user.creditUsed)} of {formatINR(user.creditLimit)} ({usedPct}%)
        </Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${usedPct}%` }]} />
        </View>
      </Card>

      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
        <PrimaryButton
          label="Pay ₹10,000 Now"
          variant="orange"
          small
          style={{ flex: 1 }}
          onPress={() => {
            recordPayment(10000, 'UPI Credit Repayment');
            Alert.alert('Payment Recorded', '₹10,000 credited to your balance.');
          }}
        />
        <PrimaryButton
          label="Ledger"
          variant="outline"
          small
          style={{ flex: 1 }}
          onPress={() => navigation.navigate('LedgerStatement')}
        />
      </View>

      <SectionHeader title="Recent Transactions" />
      {transactions.map((t) => (
        <Card key={t.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{t.title}</Text>
              <Text style={styles.sub}>{t.ref} • {t.date}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ fontSize: 15, fontWeight: '900', color: t.type === 'credit' ? COLORS.primaryDark : COLORS.heading }}>
                {t.type === 'credit' ? '+' : '-'}{formatINR(t.amount)}
              </Text>
              <Badge label={t.status} tone={t.status === 'Paid' ? 'green' : 'orange'} />
            </View>
          </View>
        </Card>
      ))}
    </ScreenContainer>
  );
};

// 17 — Profile, KYC & Settings
export const ProfileSettingsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { user, role, updateUser, logout } = useApp();
  const links = [
    { label: 'Switch Workspace Role', route: 'RoleSwitcher', icon: 'swap-horizontal-outline' as const },
    { label: 'KYC Onboarding (5 Steps)', route: 'KycOnboarding', icon: 'shield-checkmark-outline' as const },
    { label: 'Application Status Tracker', route: 'RegStatus', icon: 'analytics-outline' as const },
    { label: 'Shops Near Me & Discovery', route: 'Discovery', icon: 'compass-outline' as const },
    { label: 'Logistics Providers', route: 'LogisticsProviders', icon: 'cube-outline' as const },
    { label: 'Drivers & Vehicles Fleet', route: 'Drivers', icon: 'car-outline' as const },
    { label: 'Notifications Center', route: 'Notifications', icon: 'notifications-outline' as const },
    { label: 'Terms & Privacy Policy', route: 'TermsPrivacy', icon: 'document-text-outline' as const },
  ];

  return (
    <ScreenContainer>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={styles.avatar}>
            <Text style={{ color: COLORS.white, fontSize: 22, fontWeight: '900' }}>
              {user.name.charAt(0)}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 17, fontWeight: '900', color: COLORS.heading }}>{user.name}</Text>
            <Text style={styles.sub}>{user.businessName} • {user.phone}</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
              <Badge label={`Role: ${role.toUpperCase()}`} tone="green" />
              <Badge label={user.kycApproved ? 'KYC Verified' : 'KYC Pending'} tone={user.kycApproved ? 'green' : 'orange'} />
            </View>
          </View>
        </View>
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <Text style={styles.title}>Language ({user.language})</Text>
          <PrimaryButton
            label={user.language === 'English' ? 'Switch हिन्दी' : 'Switch English'}
            variant="soft"
            small
            onPress={() => updateUser({ language: user.language === 'English' ? 'हिन्दी' : 'English' })}
          />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={styles.title}>Push Notifications</Text>
          <Switch
            value={user.notificationsEnabled}
            onValueChange={(v) => updateUser({ notificationsEnabled: v })}
            trackColor={{ false: COLORS.borderStrong, true: COLORS.brandGreen }}
            thumbColor={COLORS.white}
          />
        </View>
      </Card>

      <Card style={{ paddingVertical: 6 }}>
        {links.map((l, idx) => (
          <TouchableOpacity
            key={l.route}
            onPress={() => navigation.navigate(l.route)}
            style={[styles.menuRow, idx < links.length - 1 && styles.menuBorder]}
          >
            <Ionicons name={l.icon} size={20} color={COLORS.primaryDark} />
            <Text style={{ flex: 1, fontSize: 14, fontWeight: '700', color: COLORS.text }}>{l.label}</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
          </TouchableOpacity>
        ))}
      </Card>

      <PrimaryButton label="Log Out" variant="danger" icon="log-out-outline" onPress={logout} />
    </ScreenContainer>
  );
};

// 43 / 50 — Order Detail & Timeline
export const OrderDetailScreen: React.FC<{ route: any }> = ({ route }) => {
  const { orders, updateOrderStatus } = useApp();
  const order: OrderRecord = route?.params?.order || orders[0];
  const steps = ['New', 'Accepted', 'Packing', 'In Transit', 'Delivered'];
  const currentIdx = Math.max(0, steps.indexOf(order.status));

  return (
    <ScreenContainer>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 18, fontWeight: '900', color: COLORS.heading }}>#{order.code}</Text>
          <Badge label={order.status} tone={order.status === 'Delivered' ? 'green' : 'orange'} />
        </View>
        <Text style={styles.sub}>{order.partyName} • {order.partyType}</Text>
        <Text style={{ fontSize: 22, fontWeight: '900', color: COLORS.primaryDark, marginTop: 8 }}>
          {formatINR(order.total)}
        </Text>
        <Text style={styles.sub}>Invoice: {order.invoiceNo || order.code} • Payment: {order.paymentStatus}</Text>
      </Card>

      <Card>
        <Text style={styles.heading}>Fulfillment Timeline</Text>
        {steps.map((s, idx) => (
          <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 6 }}>
            <Ionicons
              name={idx <= currentIdx ? 'checkmark-circle' : 'ellipse-outline'}
              size={20}
              color={idx <= currentIdx ? COLORS.primaryDark : COLORS.muted}
            />
            <Text style={{ fontSize: 13, fontWeight: idx <= currentIdx ? '800' : '500', color: idx <= currentIdx ? COLORS.heading : COLORS.textTertiary }}>
              {s}
            </Text>
          </View>
        ))}
      </Card>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <PrimaryButton label="Mark Dispatched" variant="orange" style={{ flex: 1 }} onPress={() => updateOrderStatus(order.id, 'In Transit')} />
        <PrimaryButton label="Mark Delivered" style={{ flex: 1 }} onPress={() => updateOrderStatus(order.id, 'Delivered')} />
      </View>
    </ScreenContainer>
  );
};

// 46 / 54 — Ledger Statement (Shared)
export const LedgerStatementScreen: React.FC = () => {
  const { transactions } = useApp();
  const debit = transactions.filter((t) => t.type === 'debit').reduce((s, t) => s + t.amount, 0);
  const credit = transactions.filter((t) => t.type === 'credit').reduce((s, t) => s + t.amount, 0);
  return (
    <ScreenContainer>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
        <KpiCard label="Total Debit" value={formatINR(debit)} accent={COLORS.orange} />
        <KpiCard label="Total Credit" value={formatINR(credit)} />
      </View>
      {transactions.map((t) => (
        <Card key={t.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={styles.title}>{t.title}</Text>
            <Text style={{ fontWeight: '900', color: t.type === 'credit' ? COLORS.primaryDark : COLORS.heading }}>
              {t.type === 'credit' ? '+' : '-'}{formatINR(t.amount)}
            </Text>
          </View>
          <Text style={styles.sub}>{t.ref} • {t.date}</Text>
        </Card>
      ))}
      <PrimaryButton label="Export Ledger PDF" variant="outline" icon="download-outline" onPress={() => Alert.alert('Export', 'Ledger PDF statement ready.')} />
    </ScreenContainer>
  );
};

// 47 / 61 — Audit Logs (Shared)
export const AuditLogsScreen: React.FC = () => {
  const { auditLogs } = useApp();
  const [cat, setCat] = useState('All');
  const list = auditLogs.filter((a) => cat === 'All' || a.category === cat);
  return (
    <ScreenContainer>
      <ChipRow items={['All', 'Orders', 'Inventory', 'Payments', 'Products']} active={cat} onSelect={setCat} />
      {list.map((a) => (
        <Card key={a.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Badge label={a.category} tone="green" />
            <Text style={{ fontSize: 11, color: COLORS.muted }}>{a.time}</Text>
          </View>
          <Text style={[styles.title, { marginTop: 6 }]}>{a.action}</Text>
          <Text style={styles.sub}>By {a.actor}</Text>
        </Card>
      ))}
    </ScreenContainer>
  );
};

// 58 — Logistics Providers
export const LogisticsProvidersScreen: React.FC = () => {
  const { providers, toggleProvider } = useApp();
  return (
    <ScreenContainer>
      <PrimaryButton label="+ Add 3PL Provider" icon="add" style={{ marginBottom: 12 }} onPress={() => Alert.alert('Logistics', 'Add courier provider modal ready.')} />
      {providers.map((p) => (
        <Card key={p.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{p.name}</Text>
              <Text style={styles.sub}>{p.coverage} • ₹{p.ratePerKg}/kg • ETA {p.etaDays}</Text>
            </View>
            <Switch value={p.active} onValueChange={() => toggleProvider(p.id)} trackColor={{ false: COLORS.borderStrong, true: COLORS.brandGreen }} thumbColor={COLORS.white} />
          </View>
        </Card>
      ))}
    </ScreenContainer>
  );
};

// 59 — Drivers Management
export const DriversScreen: React.FC = () => {
  const { drivers } = useApp();
  return (
    <ScreenContainer>
      <PrimaryButton label="+ Add Driver" icon="person-add-outline" style={{ marginBottom: 12 }} onPress={() => Alert.alert('Drivers', 'Add driver form ready.')} />
      {drivers.map((d) => (
        <Card key={d.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{d.name}</Text>
              <Text style={styles.sub}>DL: {d.licenseNo} • Vehicle: {d.vehicleTag}</Text>
              <Text style={{ fontSize: 12, color: COLORS.primaryDark, fontWeight: '700', marginTop: 4 }}>{d.phone}</Text>
            </View>
            <Badge label={d.status} tone={d.status === 'On Trip' ? 'blue' : d.status === 'Active' ? 'green' : 'gray'} />
          </View>
        </Card>
      ))}
    </ScreenContainer>
  );
};

// 60 — Vehicles Fleet
export const VehiclesScreen: React.FC = () => {
  const { vehicles } = useApp();
  return (
    <ScreenContainer>
      <PrimaryButton label="+ Add Vehicle" icon="car-outline" style={{ marginBottom: 12 }} onPress={() => Alert.alert('Fleet', 'Add vehicle form ready.')} />
      {vehicles.map((v) => (
        <Card key={v.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={styles.title}>{v.regNo} ({v.type})</Text>
            <Badge label={v.status} tone={v.status === 'In Transit' ? 'blue' : 'green'} />
          </View>
          <Text style={styles.sub}>Capacity: {v.capacity} • Route: {v.route}</Text>
        </Card>
      ))}
    </ScreenContainer>
  );
};

// 62 — Notifications Center
export const NotificationsScreen: React.FC = () => {
  const { notifications, markAllNotificationsRead } = useApp();
  return (
    <ScreenContainer>
      <SectionHeader title="Alerts & Updates" actionLabel="Mark all read" onAction={markAllNotificationsRead} />
      {notifications.map((n) => (
        <Card key={n.id} style={!n.read ? { borderColor: COLORS.brandGreen, backgroundColor: '#F0FDF4' } : undefined}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Badge label={n.category} tone={n.category === 'Low Stock' ? 'orange' : 'green'} />
            <Text style={{ fontSize: 11, color: COLORS.muted }}>{n.time}</Text>
          </View>
          <Text style={[styles.title, { marginTop: 6 }]}>{n.title}</Text>
          <Text style={styles.sub}>{n.body}</Text>
        </Card>
      ))}
    </ScreenContainer>
  );
};

// 63 & 64 — Discovery (Shops Near Me, Area, Featured, Product Availability)
export const DiscoveryScreen: React.FC = () => {
  const { partners, products } = useApp();
  const [tab, setTab] = useState('Near Me');
  const stores = partners.filter((p) => p.type === 'store');

  return (
    <ScreenContainer>
      <ChipRow items={['Near Me', 'By Area', 'Featured', 'Availability']} active={tab} onSelect={setTab} />
      {tab === 'Availability'
        ? products.slice(0, 4).map((p) => (
            <Card key={p.id}>
              <Text style={styles.title}>{p.name}</Text>
              <Text style={styles.sub}>Available at 4 nearby stores • Best price {formatINR(p.wholesalePrice)}</Text>
            </Card>
          ))
        : stores.map((s) => (
            <Card key={s.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={styles.title}>{s.name}</Text>
                <Badge label={`${s.distanceKm} km`} tone="green" />
              </View>
              <Text style={styles.sub}>{s.region} • {s.category} • ⭐ {s.rating}</Text>
            </Card>
          ))}
    </ScreenContainer>
  );
};

// 65 — Terms & Privacy Policy
export const TermsPrivacyScreen: React.FC = () => {
  const [tab, setTab] = useState<'Terms' | 'Privacy'>('Terms');
  return (
    <ScreenContainer>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
        <PrimaryButton label="Terms & Conditions" variant={tab === 'Terms' ? 'primary' : 'soft'} small style={{ flex: 1 }} onPress={() => setTab('Terms')} />
        <PrimaryButton label="Privacy Policy" variant={tab === 'Privacy' ? 'primary' : 'soft'} small style={{ flex: 1 }} onPress={() => setTab('Privacy')} />
      </View>
      <Card>
        <Badge label="Updated Dec 2026" tone="green" />
        <Text style={[styles.heading, { marginTop: 10 }]}>
          {tab === 'Terms' ? 'ADAB Unified Terms of Service' : 'ADAB Privacy & Data Policy'}
        </Text>
        <Text style={styles.sub}>
          {tab === 'Terms'
            ? 'By accessing ADAB Seller, Distributor, or Manufacturer workspaces, you agree to maintain accurate KYC records, honor accepted wholesale orders, and settle credit invoices within agreed terms.'
            : 'ADAB encrypts all account, KYC, GST, and payment records in transit and at rest. Your business data is only shared with verified trade partners to fulfill orders.'}
        </Text>
      </Card>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  heading: { fontSize: 15, fontWeight: '800', color: COLORS.heading, marginBottom: 8 },
  title: { fontSize: 14, fontWeight: '800', color: COLORS.heading },
  sub: { fontSize: 12, color: COLORS.textTertiary, marginTop: 2, lineHeight: 18 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: { height: 8, backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 4, marginTop: 12 },
  fill: { height: 8, backgroundColor: COLORS.brandGreen, borderRadius: 4 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  menuBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
});

import React, { useState } from 'react';
import {
  Alert,
  StyleSheet,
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
  SearchBar,
  SectionHeader,
  formatINR,
} from '../../components/ui';
import { PartnerEntity } from '../../types';

// 09 — Distributor Home
export const DistributorHomeScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { user, orders, products } = useApp();
  const lowStock = products.filter((p) => p.stock <= 20).length;
  const distMenu = [
    { label: 'Profile Setup', route: 'DistProfileSetup', icon: 'person-circle-outline' as const },
    { label: 'Manufacturers', route: 'ManufacturersDir', icon: 'business-outline' as const },
    { label: 'Request Status', route: 'DistRequestStatus', icon: 'hourglass-outline' as const },
    { label: 'Shop Orders', route: 'DistShopOrders', icon: 'storefront-outline' as const },
    { label: 'Territory', route: 'DistTerritory', icon: 'map-outline' as const },
    { label: 'Ledger', route: 'LedgerStatement', icon: 'book-outline' as const },
    { label: 'Logistics', route: 'LogisticsProviders', icon: 'cube-outline' as const },
    { label: 'Drivers', route: 'Drivers', icon: 'people-outline' as const },
    { label: 'Vehicles', route: 'Vehicles', icon: 'car-outline' as const },
    { label: 'Audit Logs', route: 'AuditLogs', icon: 'list-outline' as const },
  ];

  return (
    <ScreenContainer>
      <Text style={styles.greeting}>Distributor Hub</Text>
      <Text style={styles.subGreeting}>{user.businessName} • Wholesale Portal</Text>

      <Card style={styles.heroCard}>
        <Text style={styles.heroLabel}>Today's Wholesale Revenue</Text>
        <Text style={styles.heroValue}>{formatINR(orders.reduce((s, o) => s + o.total, 0))}</Text>
        <Text style={styles.heroMeta}>{orders.length} active orders • {lowStock} SKUs need reorder</Text>
      </Card>

      <View style={styles.quickRow}>
        <QuickTile label="Shop Orders" icon="receipt-outline" onPress={() => navigation.navigate('DistOrders')} />
        <QuickTile label="Reorder" icon="repeat-outline" tint={COLORS.softOrange} color={COLORS.b2bOrange} onPress={() => navigation.navigate('DistReorder')} />
        <QuickTile label="Warehouse" icon="layers-outline" onPress={() => navigation.navigate('WarehouseStock')} />
        <QuickTile label="Credit Line" icon="wallet-outline" onPress={() => navigation.navigate('CreditPayments')} />
      </View>

      <SectionHeader title="Smart Reorder Alert" actionLabel="Reorder Now" onAction={() => navigation.navigate('DistReorder')} />
      <Card style={{ backgroundColor: '#F0FDF4', borderColor: COLORS.brandGreen }}>
        <Text style={styles.title}>{lowStock} fast-moving items running low</Text>
        <Text style={styles.sub}>Order in bulk slabs to unlock up to 12% extra distributor margin.</Text>
      </Card>

      <SectionHeader title="All Distributor Features" />
      <View style={styles.moduleGrid}>
        {distMenu.map((m) => (
          <TouchableOpacity key={m.route} onPress={() => navigation.navigate(m.route)} style={styles.moduleItem}>
            <Ionicons name={m.icon} size={20} color={COLORS.b2bDarkGreen} />
            <Text style={styles.moduleLabel} numberOfLines={2}>{m.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScreenContainer>
  );
};

// 10 — Distributor Orders & Live Tracking
export const DistOrdersScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { orders, updateOrderStatus } = useApp();
  const [tab, setTab] = useState('All');
  const tabs = ['All', 'New', 'Packing', 'In Transit', 'Delivered'];
  const list = orders.filter((o) => tab === 'All' || o.status === tab);

  return (
    <ScreenContainer>
      <ChipRow items={tabs} active={tab} onSelect={setTab} />
      {list.map((o) => (
        <Card key={o.id} onPress={() => navigation.navigate('OrderDetail', { order: o })}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.title}>#{o.code} • {o.partyName}</Text>
            <Badge label={o.status} tone={o.status === 'Delivered' ? 'green' : o.status === 'In Transit' ? 'blue' : 'orange'} />
          </View>
          <Text style={styles.sub}>{o.itemsCount} items • {formatINR(o.total)} • {o.date}</Text>
          {o.driverName ? (
            <View style={styles.driverStrip}>
              <Ionicons name="navigate-circle-outline" size={16} color={COLORS.b2bDarkGreen} />
              <Text style={{ fontSize: 12, color: COLORS.b2bDarkGreen, fontWeight: '700', flex: 1 }}>
                {o.driverName} • {o.eta || 'En route'}
              </Text>
              <Ionicons name="call-outline" size={16} color={COLORS.b2bDarkGreen} />
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <PrimaryButton label="Accept" small onPress={() => updateOrderStatus(o.id, 'Packing')} />
            <PrimaryButton label="Dispatch" variant="orange" small onPress={() => updateOrderStatus(o.id, 'In Transit')} />
            <PrimaryButton label="Delivered" variant="soft" small onPress={() => updateOrderStatus(o.id, 'Delivered')} />
          </View>
        </Card>
      ))}
    </ScreenContainer>
  );
};

// 11 — Distributor Smart Reorder & Tier Pricing
export const DistReorderScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { products, addToCart, cart } = useApp();
  const count = cart.reduce((s, c) => s + c.qty, 0);

  return (
    <ScreenContainer>
      <Text style={styles.pageSub}>Bulk order directly from verified manufacturers with slab pricing.</Text>
      {products.map((p) => (
        <Card key={p.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={[styles.title, { flex: 1 }]}>{p.name}</Text>
            <Badge label={`MOQ ${p.moq}`} tone="orange" />
          </View>
          <Text style={styles.sub}>{p.brand} • Current stock: {p.stock}</Text>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
            {(p.tierSlabs || []).map((s) => (
              <View key={s.minQty} style={styles.slabChip}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: COLORS.b2bDarkGreen }}>
                  {s.minQty}+ : {formatINR(s.price)}
                </Text>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <PrimaryButton label="Add MOQ" small style={{ flex: 1 }} onPress={() => addToCart(p, p.moq)} />
            <PrimaryButton label="Request RFQ" variant="outline" small style={{ flex: 1 }} onPress={() => Alert.alert('RFQ Sent', `Quote request sent for ${p.name}.`)} />
          </View>
        </Card>
      ))}
      {count > 0 ? (
        <PrimaryButton label={`Checkout Bulk Cart (${count} items)`} variant="orange" icon="cart-outline" onPress={() => navigation.navigate('CartCheckout')} />
      ) : null}
    </ScreenContainer>
  );
};

// 12 — Warehouse & Stock Management
export const WarehouseStockScreen: React.FC = () => {
  const { products, adjustStock } = useApp();
  const [filter, setFilter] = useState('All');
  const [q, setQ] = useState('');
  const list = products.filter((p) => {
    const matchQ = p.name.toLowerCase().includes(q.toLowerCase());
    if (filter === 'Low') return matchQ && p.stock > 0 && p.stock <= 20;
    if (filter === 'Out') return matchQ && p.stock === 0;
    if (filter === 'In Stock') return matchQ && p.stock > 20;
    return matchQ;
  });

  return (
    <ScreenContainer>
      <SearchBar value={q} onChangeText={setQ} placeholder="Search warehouse SKU..." />
      <ChipRow items={['All', 'In Stock', 'Low', 'Out']} active={filter} onSelect={setFilter} />
      {list.map((p) => (
        <Card key={p.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{p.name}</Text>
              <Text style={styles.sub}>SKU {p.sku} • {p.unit}</Text>
            </View>
            <Badge label={p.stock === 0 ? 'Out' : p.stock <= 20 ? 'Low' : 'Healthy'} tone={p.stock === 0 ? 'red' : p.stock <= 20 ? 'orange' : 'green'} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
            <Text style={{ fontSize: 18, fontWeight: '900', color: COLORS.heading }}>{p.stock} {p.unit}s</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <PrimaryButton label="-10" variant="soft" small onPress={() => adjustStock(p.id, -10)} />
              <PrimaryButton label="+10" small onPress={() => adjustStock(p.id, 10)} />
              <PrimaryButton label="+50" variant="orange" small onPress={() => adjustStock(p.id, 50)} />
            </View>
          </View>
        </Card>
      ))}
    </ScreenContainer>
  );
};

// 38 — Distributor Profile Setup
export const DistProfileSetupScreen: React.FC = () => {
  const { user, updateUser } = useApp();
  const [company, setCompany] = useState(user.businessName);
  const [gst, setGst] = useState('07AABCU9603R1ZM');
  const [region, setRegion] = useState('South Delhi & NCR');

  return (
    <ScreenContainer>
      <Card>
        <Text style={styles.heading}>Distributor Business Profile</Text>
        <Text style={styles.label}>Company Name</Text>
        <TextInput value={company} onChangeText={setCompany} style={styles.input} />
        <Text style={styles.label}>GSTIN</Text>
        <TextInput value={gst} onChangeText={setGst} style={styles.input} />
        <Text style={styles.label}>Operating Territory</Text>
        <TextInput value={region} onChangeText={setRegion} style={styles.input} />
        <PrimaryButton
          label="Save Distributor Profile"
          onPress={() => {
            updateUser({ businessName: company });
            Alert.alert('Saved', 'Distributor profile updated.');
          }}
        />
      </Card>
    </ScreenContainer>
  );
};

// 39 — Manufacturers Directory
export const ManufacturersDirScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { partners, updatePartnerStatus } = useApp();
  const list = partners.filter((p) => p.type === 'manufacturer');
  return (
    <ScreenContainer>
      {list.map((m) => (
        <Card key={m.id} onPress={() => navigation.navigate('ManufacturerDetail', { partner: m })}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={styles.title}>{m.name}</Text>
            <Badge label={m.status || 'Active'} tone={m.status === 'Approved' ? 'green' : 'orange'} />
          </View>
          <Text style={styles.sub}>{m.category} • {m.region} • MOQ {m.moq} • Lead {m.leadTimeDays}d</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <PrimaryButton label="View Catalog" small onPress={() => navigation.navigate('DistReorder')} />
            {m.status !== 'Approved' ? (
              <PrimaryButton label="Request Partner" variant="outline" small onPress={() => updatePartnerStatus(m.id, 'Approved')} />
            ) : null}
          </View>
        </Card>
      ))}
    </ScreenContainer>
  );
};

// 40 — Manufacturer Detail
export const ManufacturerDetailScreen: React.FC<{ route: any; navigation: any }> = ({ route, navigation }) => {
  const { partners } = useApp();
  const m: PartnerEntity = route?.params?.partner || partners[0];
  return (
    <ScreenContainer>
      <Card>
        <Badge label={m.kycVerified ? 'KYC Verified Brand' : 'Pending KYC'} tone="green" />
        <Text style={[styles.heading, { fontSize: 20, marginTop: 8 }]}>{m.name}</Text>
        <Text style={styles.sub}>Owner: {m.owner} • {m.region}</Text>
        <Text style={styles.sub}>MOQ: {m.moq} cases • Lead Time: {m.leadTimeDays} days • ⭐ {m.rating}</Text>
        <PrimaryButton label="Browse Wholesale Products" style={{ marginTop: 14 }} onPress={() => navigation.navigate('DistReorder')} />
      </Card>
    </ScreenContainer>
  );
};

// 41 — Partnership Request Status
export const DistRequestStatusScreen: React.FC = () => {
  const { partners } = useApp();
  const list = partners.filter((p) => p.type === 'manufacturer');
  return (
    <ScreenContainer>
      {list.map((m) => (
        <Card key={m.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={styles.title}>{m.name}</Text>
            <Badge label={m.status || 'Pending'} tone={m.status === 'Approved' ? 'green' : 'orange'} />
          </View>
          <Text style={styles.sub}>{m.region} • {m.category}</Text>
        </Card>
      ))}
    </ScreenContainer>
  );
};

// 44 — Distributor Shop Orders
export const DistShopOrdersScreen: React.FC = () => {
  const { orders, updateOrderStatus } = useApp();
  const shopOrders = orders.filter((o) => o.partyType === 'Seller Shop' || o.partyType === 'Customer');
  return (
    <ScreenContainer>
      {shopOrders.map((o) => (
        <Card key={o.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={styles.title}>#{o.code} • {o.partyName}</Text>
            <Badge label={o.status} tone="orange" />
          </View>
          <Text style={styles.sub}>{o.itemsCount} items • {formatINR(o.total)}</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <PrimaryButton label="Mark Packed" small onPress={() => updateOrderStatus(o.id, 'Packing')} />
            <PrimaryButton label="Assign Driver" variant="orange" small onPress={() => updateOrderStatus(o.id, 'In Transit')} />
          </View>
        </Card>
      ))}
    </ScreenContainer>
  );
};

// 45 — Territory Management
export const DistTerritoryScreen: React.FC = () => {
  const territories = [
    { name: 'South Delhi (110017–110025)', shops: 42, rev: 685000 },
    { name: 'Noida Sectors 15–62', shops: 31, rev: 412000 },
    { name: 'Indirapuram & Vaishali', shops: 24, rev: 298000 },
  ];
  return (
    <ScreenContainer>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
        <KpiCard label="Assigned Areas" value="3" />
        <KpiCard label="Active Shops" value="97" accent={COLORS.orange} />
      </View>
      {territories.map((t) => (
        <Card key={t.name}>
          <Text style={styles.title}>{t.name}</Text>
          <Text style={styles.sub}>{t.shops} retail shops • Monthly rev {formatINR(t.rev)}</Text>
        </Card>
      ))}
      <PrimaryButton label="+ Add Territory Pin-Code" icon="add" onPress={() => Alert.alert('Territory', 'Add pin-code zone modal ready.')} />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  greeting: { fontSize: 20, fontWeight: '900', color: COLORS.heading },
  subGreeting: { fontSize: 12, color: COLORS.textTertiary, marginBottom: 12 },
  heroCard: { backgroundColor: COLORS.b2bDarkGreen, borderColor: COLORS.b2bDarkGreen },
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
  pageSub: { fontSize: 13, color: COLORS.textTertiary, marginBottom: 12 },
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
  driverStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.softGreen,
    padding: 8,
    borderRadius: RADIUS.md,
    marginTop: 8,
  },
  slabChip: {
    backgroundColor: COLORS.softGreen,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
});

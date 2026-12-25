import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../../context/AppContext';
import { sellerLiveService } from '../../services/sellerLiveService';
import { extractArray, getApiErrorMessage } from '../../services/api';
import { COLORS, RADIUS } from '../../theme/tokens';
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
import { mapProduct } from '../../utils/mappers';

// =============================================================================
// 1. BUY NEARBY STORES & CATALOG — BuyNearbyPage.jsx parity
// =============================================================================
export const BuyNearbyFullScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { addToCart, cart } = useApp();
  const [tab, setTab] = useState<'Catalog' | 'Stores'>('Catalog');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [catalog, setCatalog] = useState<any[]>([]);
  const [stores, setStores] = useState<any[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    const [cR, sR] = await Promise.allSettled([
      sellerLiveService.getNearbyCatalog({ q: search }),
      sellerLiveService.getNearbyStores({ q: search }),
    ]);
    if (cR.status === 'fulfilled') setCatalog(extractArray(cR.value.data));
    if (sR.status === 'fulfilled') setStores(extractArray(sR.value.data));
    setLoading(false);
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  const cartCount = cart.reduce((s, c) => s + c.qty, 0);

  return (
    <ScreenContainer>
      <View style={styles.between}>
        <Text style={styles.h1}>Nearby Kiranas</Text>
        <PrimaryButton
          label={`Cart (${cartCount})`}
          variant="orange"
          small
          icon="cart-outline"
          onPress={() => navigation.navigate('BuyCart')}
        />
      </View>
      <View style={{ height: 10 }} />
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search nearby items or stores..." />
      <ChipRow items={['Catalog', 'Stores']} active={tab} onSelect={(t) => setTab(t as any)} />

      {loading ? (
        <ActivityIndicator color={COLORS.primaryDark} style={{ marginVertical: 24 }} />
      ) : tab === 'Catalog' ? (
        catalog.length === 0 ? (
          <EmptyState icon="bag-outline" title="No nearby catalog items" subtitle="Nearby store stock from /nearby-catalog will appear here." />
        ) : (
          catalog.map((raw, i) => {
            const p = mapProduct(raw);
            return (
              <Card key={p.id || i}>
                <View style={styles.between}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{p.name}</Text>
                    <Text style={styles.sub}>{raw.store_name || p.brand} • MOQ {p.moq}</Text>
                    <Text style={styles.price}>{formatINR(p.wholesalePrice)}</Text>
                  </View>
                  <PrimaryButton label="Add" small onPress={() => addToCart(p, p.moq)} />
                </View>
              </Card>
            );
          })
        )
      ) : stores.length === 0 ? (
        <EmptyState icon="storefront-outline" title="No nearby stores" />
      ) : (
        stores.map((s, i) => (
          <Card key={s.id || i}>
            <View style={styles.between}>
              <Text style={styles.title}>{s.store_name || s.name}</Text>
              <Badge label={s.is_open ? 'Open' : 'Closed'} tone={s.is_open ? 'green' : 'gray'} />
            </View>
            <Text style={styles.sub}>{s.city || s.address_line || '-'} • {s.category || 'Grocery'}</Text>
          </Card>
        ))
      )}
    </ScreenContainer>
  );
};

// =============================================================================
// 2. PURCHASE CART — BuyCartPage.jsx parity
// =============================================================================
export const BuyCartFullScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { cart, updateCartQty, placeOrder, clearCart } = useApp();
  const [payment, setPayment] = useState<'UPI' | 'Credit Terms' | 'COD'>('UPI');
  const subtotal = cart.reduce((s, c) => s + c.product.wholesalePrice * c.qty, 0);

  if (cart.length === 0) {
    return (
      <ScreenContainer>
        <EmptyState
          icon="cart-outline"
          title="Purchase Cart is Empty"
          subtitle="Add products from Nearby Kiranas or National FMCG Catalog."
          actionLabel="Browse Nearby"
          onAction={() => navigation.navigate('BuyNearby')}
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={styles.between}>
        <Text style={styles.h1}>Purchase Cart ({cart.length})</Text>
        <PrimaryButton label="Clear" variant="danger" small onPress={clearCart} />
      </View>
      <View style={{ height: 10 }} />
      {cart.map((c) => (
        <Card key={c.product.id}>
          <View style={styles.between}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{c.product.name}</Text>
              <Text style={styles.sub}>{formatINR(c.product.wholesalePrice)} / {c.product.unit}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <PrimaryButton label="-" variant="soft" small onPress={() => updateCartQty(c.product.id, c.qty - 1)} />
              <Text style={{ fontWeight: '800', minWidth: 24, textAlign: 'center' }}>{c.qty}</Text>
              <PrimaryButton label="+" small onPress={() => updateCartQty(c.product.id, c.qty + 1)} />
            </View>
          </View>
        </Card>
      ))}
      <Card>
        <Text style={styles.label}>Payment Mode</Text>
        <ChipRow items={['UPI', 'Credit Terms', 'COD']} active={payment} onSelect={(p) => setPayment(p as any)} />
        <View style={styles.between}>
          <Text style={{ fontSize: 16, fontWeight: '900' }}>Total</Text>
          <Text style={{ fontSize: 20, fontWeight: '900', color: COLORS.primaryDark }}>{formatINR(subtotal)}</Text>
        </View>
        <PrimaryButton
          label={`Place Purchase Order • ${formatINR(subtotal)}`}
          variant="orange"
          style={{ marginTop: 12 }}
          onPress={async () => {
            const ord = await placeOrder(payment);
            if (ord) {
              Alert.alert('PO Placed!', `Purchase order #${ord.code} created.`);
              navigation.navigate('PartnerOrders');
            }
          }}
        />
      </Card>
    </ScreenContainer>
  );
};

// =============================================================================
// 3. B2B STORE ORDERS — PartnerPage.jsx parity
// =============================================================================
export const PartnerOrdersFullScreen: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<any[]>([]);
  const [tab, setTab] = useState('All');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await sellerLiveService.getB2BOrders();
      setOrders(extractArray(res.data));
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (id: string, status: string) => {
    try {
      await sellerLiveService.updateB2BOrderStatus(id, status);
      load();
    } catch (err) {
      Alert.alert('Error', getApiErrorMessage(err));
    }
  };

  const filtered = orders.filter((o) => tab === 'All' || String(o.status).toLowerCase() === tab.toLowerCase());

  return (
    <ScreenContainer>
      <View style={styles.between}>
        <Text style={styles.h1}>B2B Store Orders</Text>
        <PrimaryButton label="Refresh" variant="soft" small icon="refresh-outline" onPress={load} />
      </View>
      <View style={{ height: 10 }} />
      <ChipRow items={['All', 'pending', 'accepted', 'packed', 'dispatched', 'delivered']} active={tab} onSelect={setTab} />
      {loading ? (
        <ActivityIndicator color={COLORS.primaryDark} style={{ marginVertical: 24 }} />
      ) : filtered.length === 0 ? (
        <EmptyState icon="swap-horizontal-outline" title="No B2B orders" subtitle="Store-to-store wholesale orders appear here." />
      ) : (
        filtered.map((o, i) => (
          <Card key={o.id || i}>
            <View style={styles.between}>
              <Text style={styles.title}>#{o.order_number || o.id}</Text>
              <Badge label={String(o.status || 'pending').toUpperCase()} tone="orange" />
            </View>
            <Text style={styles.sub}>{o.buyer_store_name || o.supplier_store_name || 'Partner Store'}</Text>
            <Text style={styles.price}>{formatINR(Number(o.total_amount || 0))}</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
              <PrimaryButton label="Accept" small onPress={() => updateStatus(String(o.id), 'accepted')} />
              <PrimaryButton label="Pack" variant="soft" small onPress={() => updateStatus(String(o.id), 'packed')} />
              <PrimaryButton label="Dispatch" variant="orange" small onPress={() => updateStatus(String(o.id), 'dispatched')} />
            </View>
          </Card>
        ))
      )}
    </ScreenContainer>
  );
};

// =============================================================================
// 4. OTHER STORE BRANDS — PartnerBrandsPage.jsx parity
// =============================================================================
export const PartnerBrandsFullScreen: React.FC = () => {
  const [tab, setTab] = useState<'Brands' | 'Requests'>('Brands');
  const [loading, setLoading] = useState(true);
  const [brands, setBrands] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    const [bR, rR] = await Promise.allSettled([
      sellerLiveService.getOtherStoreBrands(),
      sellerLiveService.getIncomingResaleRequests(),
    ]);
    if (bR.status === 'fulfilled') setBrands(extractArray(bR.value.data));
    if (rR.status === 'fulfilled') setRequests(extractArray(rR.value.data));
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <ScreenContainer>
      <View style={styles.between}>
        <Text style={styles.h1}>Other Store Brands</Text>
        <PrimaryButton label="Refresh" variant="soft" small icon="refresh-outline" onPress={load} />
      </View>
      <View style={{ height: 10 }} />
      <ChipRow items={['Brands', 'Requests']} active={tab} onSelect={(t) => setTab(t as any)} />

      {loading ? (
        <ActivityIndicator color={COLORS.primaryDark} style={{ marginVertical: 24 }} />
      ) : tab === 'Brands' ? (
        brands.length === 0 ? (
          <EmptyState icon="ribbon-outline" title="No partner brands available" subtitle="Brands listed by other stores appear here." />
        ) : (
          brands.map((b, i) => (
            <Card key={b.id || i}>
              <Text style={styles.title}>{b.brand_name || b.title || b.name}</Text>
              <Text style={styles.sub}>{b.store_name || b.category || '-'}</Text>
              <PrimaryButton
                label="Add to My Store"
                small
                style={{ marginTop: 10, alignSelf: 'flex-start' }}
                onPress={async () => {
                  try {
                    await sellerLiveService.addOtherStoreBrandToMyStore({ brandId: b.id, listingId: b.listing_id || b.id });
                    Alert.alert('Added', 'Brand added to your store catalog.');
                    load();
                  } catch (err) {
                    Alert.alert('Error', getApiErrorMessage(err));
                  }
                }}
              />
            </Card>
          ))
        )
      ) : requests.length === 0 ? (
        <EmptyState icon="mail-outline" title="No incoming resale requests" />
      ) : (
        requests.map((r, i) => (
          <Card key={r.id || i}>
            <View style={styles.between}>
              <Text style={styles.title}>{r.buyer_store_name || `Request #${r.id}`}</Text>
              <Badge label={r.status || 'Pending'} tone="orange" />
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <PrimaryButton
                label="Approve"
                small
                onPress={async () => {
                  try {
                    await sellerLiveService.approveResaleRequest(String(r.id));
                    load();
                  } catch (err) {
                    Alert.alert('Error', getApiErrorMessage(err));
                  }
                }}
              />
              <PrimaryButton
                label="Decline"
                variant="danger"
                small
                onPress={async () => {
                  try {
                    await sellerLiveService.declineResaleRequest(String(r.id), 'Declined by seller');
                    load();
                  } catch (err) {
                    Alert.alert('Error', getApiErrorMessage(err));
                  }
                }}
              />
            </View>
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
  price: { fontSize: 15, fontWeight: '900', color: COLORS.primaryDark, marginTop: 4 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 6 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});

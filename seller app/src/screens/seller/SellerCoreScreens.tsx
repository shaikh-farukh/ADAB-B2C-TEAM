import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../context/AppContext';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import {
  Badge,
  Card,
  ChipRow,
  EmptyState,
  PrimaryButton,
  QuickTile,
  ScreenContainer,
  SearchBar,
  SectionHeader,
  formatINR,
} from '../../components/ui';
import { Product } from '../../types';

// 03 — Seller Home (1-for-1 parity with Shop-Frontend HomePage.jsx)
export const SellerHomeScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { user, products, orders, cart, returns, notifications, updateUser } = useApp();
  const [proMode, setProMode] = useState(false);

  const totalRevenue = orders.reduce((s, o) => s + o.total, 0);
  const pendingCount = orders.filter(
    (o) => o.status === 'New' || o.status === 'Pending'
  ).length;
  const unreadMsgs = notifications.filter((n) => !n.read).length;

  const sidebarSections = [
    {
      title: 'Main',
      items: [
        { label: 'Bill Counter (POS)', route: 'QuickPOS', icon: 'calculator-outline' as const, badge: 'Fast' },
        { label: 'Store KYC', route: 'KycOnboarding', icon: 'clipboard-outline' as const, badge: `${Object.values(user.kycSteps).filter(Boolean).length}/5` },
        { label: 'Application Tracker', route: 'RegStatus', icon: 'time-outline' as const },
      ],
    },
    {
      title: 'Sell & Orders',
      items: [
        { label: 'App Orders', route: 'SellerOrders', icon: 'bag-handle-outline' as const, badge: String(orders.length) },
        { label: 'B2B Store Orders', route: 'PartnerOrders', icon: 'storefront-outline' as const },
        { label: 'My Products Catalog', route: 'SellerProducts', icon: 'cube-outline' as const, badge: String(products.length) },
        { label: 'Returns & Refunds', route: 'Returns', icon: 'return-up-back-outline' as const, badge: String(returns.length) },
      ],
    },
    {
      title: 'Buy & Restock',
      items: [
        { label: 'Search & Buy', route: 'MasterSearch', icon: 'search-outline' as const },
        { label: 'Nearby Kiranas', route: 'BuyNearby', icon: 'location-outline' as const },
        { label: 'National FMCG Catalog', route: 'SellerCatalog', icon: 'book-outline' as const },
        { label: 'Other Store Brands', route: 'PartnerBrands', icon: 'ribbon-outline' as const },
        { label: 'Smart AI Restock', route: 'AIRecommendations', icon: 'sparkles-outline' as const, badge: 'AI' },
        { label: 'Purchase Cart', route: 'CartCheckout', icon: 'cart-outline' as const, badge: String(cart.reduce((s, c) => s + c.qty, 0)) },
      ],
    },
    {
      title: 'Finance & Credit',
      items: [
        { label: 'Bank Payouts & Money', route: 'CreditPayments', icon: 'wallet-outline' as const },
        { label: 'Bank Credit Lines', route: 'CreditApply', icon: 'card-outline' as const, badge: '0% Int' },
        { label: 'Store Credit Rules', route: 'CreditTerms', icon: 'handshake-outline' as const },
        { label: 'Reward Points', route: 'Points', icon: 'star-outline' as const },
        { label: 'Coupons & Promos', route: 'Marketing', icon: 'pricetag-outline' as const },
        { label: 'Pricing Schedules', route: 'Pricing', icon: 'cash-outline' as const },
      ],
    },
    {
      title: 'Operations',
      items: [
        { label: 'Delivery Fleet', route: 'DeliveryZones', icon: 'bicycle-outline' as const },
        { label: 'Freight & Logistics', route: 'Freight', icon: 'bus-outline' as const },
        { label: 'Store Messages', route: 'Messages', icon: 'chatbubbles-outline' as const, badge: unreadMsgs > 0 ? String(unreadMsgs) : undefined },
        { label: 'Sales Reports', route: 'Reports', icon: 'bar-chart-outline' as const },
        { label: 'Store Settings', route: 'StoreSettings', icon: 'settings-outline' as const },
      ],
    },
  ];

  return (
    <ScreenContainer>
      {/* Shopkeeper Mode Selector Banner (Easy vs Advanced Pro) */}
      <Card style={styles.modeBanner}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={styles.modeIcon}>
            <Ionicons name="sparkles" size={18} color={COLORS.white} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.heading }}>
                Shopkeeper Mode
              </Text>
              <Badge
                label={proMode ? 'ADVANCED PRO' : 'SIMPLE & EASY'}
                tone={proMode ? 'purple' : 'green'}
              />
            </View>
            <Text style={{ fontSize: 11, color: COLORS.textSecondary, marginTop: 2 }}>
              {proMode
                ? 'Full analytics, margin calculators & enterprise controls.'
                : 'Fast counter billing, quick stock & daily money tracking.'}
            </Text>
          </View>
        </View>
        <View style={styles.modeToggleWrap}>
          <TouchableOpacity
            onPress={() => setProMode(false)}
            style={[styles.modeBtn, !proMode && { backgroundColor: COLORS.primaryDark }]}
          >
            <Text style={[styles.modeBtnText, !proMode && { color: COLORS.white }]}>
              Easy Mode
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setProMode(true)}
            style={[styles.modeBtn, proMode && { backgroundColor: COLORS.aiStart }]}
          >
            <Text style={[styles.modeBtnText, proMode && { color: COLORS.white }]}>
              Advanced (Pro)
            </Text>
          </TouchableOpacity>
        </View>
      </Card>

      {!proMode ? (
        <>
          {/* Easy 4-Card Shopkeeper Hub */}
          <View style={styles.hubGrid}>
            <TouchableOpacity
              onPress={() => navigation.navigate('QuickPOS')}
              style={[styles.hubCard, { backgroundColor: '#4338CA' }]}
            >
              <View style={styles.hubTop}>
                <Ionicons name="calculator" size={22} color={COLORS.white} />
                <View style={styles.hubPill}><Text style={styles.hubPillText}>1-CLICK BILL</Text></View>
              </View>
              <Text style={styles.hubTitle}>Quick Bill Counter</Text>
              <Text style={styles.hubDesc}>Tap items or scan barcode to bill walk-in customers.</Text>
              <Text style={styles.hubCta}>Open POS Counter →</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate('SellerOrders')}
              style={[styles.hubCard, { backgroundColor: COLORS.primaryDark }]}
            >
              <View style={styles.hubTop}>
                <Ionicons name="bag-handle" size={22} color={COLORS.white} />
                <View style={[styles.hubPill, { backgroundColor: pendingCount > 0 ? '#FBBF24' : '#6EE7B7' }]}>
                  <Text style={[styles.hubPillText, { color: '#111827' }]}>
                    {pendingCount > 0 ? `${pendingCount} PENDING` : 'ALL CLEAR'}
                  </Text>
                </View>
              </View>
              <Text style={styles.hubTitle}>Customer Orders</Text>
              <Text style={styles.hubDesc}>Accept & pack nearby app orders.</Text>
              <Text style={styles.hubCta}>View {orders.length} Orders →</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate('SellerProducts')}
              style={[styles.hubCard, { backgroundColor: '#EA580C' }]}
            >
              <View style={styles.hubTop}>
                <Ionicons name="add-circle" size={22} color={COLORS.white} />
                <View style={styles.hubPill}><Text style={styles.hubPillText}>CATALOG</Text></View>
              </View>
              <Text style={styles.hubTitle}>My Products & Stock</Text>
              <Text style={styles.hubDesc}>Edit prices, live stock & add items quickly.</Text>
              <Text style={styles.hubCta}>Manage ({products.length}) →</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate('CreditPayments')}
              style={[styles.hubCard, { backgroundColor: '#6D28D9' }]}
            >
              <View style={styles.hubTop}>
                <Ionicons name="business" size={22} color={COLORS.white} />
                <View style={[styles.hubPill, { backgroundColor: '#34D399' }]}>
                  <Text style={[styles.hubPillText, { color: '#064E3B' }]}>EARNINGS</Text>
                </View>
              </View>
              <Text style={styles.hubTitle}>My Bank Money</Text>
              <Text style={styles.hubDesc}>Direct settlement & Khata payouts.</Text>
              <Text style={styles.hubCta}>Money Summary →</Text>
            </TouchableOpacity>
          </View>

          {/* Smart AI Restock Demand Callout */}
          <Card
            onPress={() => navigation.navigate('AIRecommendations')}
            style={{ backgroundColor: COLORS.aiSoft, borderColor: '#C4B5FD', borderStyle: 'dashed' }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: COLORS.aiStart, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="sparkles" size={20} color={COLORS.amberStar} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.heading }}>
                    Smart AI Restock Demand
                  </Text>
                  <Badge label="AI DRIVEN" tone="purple" />
                </View>
                <Text style={{ fontSize: 11, color: COLORS.textSecondary, marginTop: 2 }}>
                  Discover high-demand items nearby & restock ideas.
                </Text>
              </View>
            </View>
          </Card>

          {/* Lifetime Sales & To Pack & Ship */}
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
            <Card style={{ flex: 1, backgroundColor: '#F0FDF4', borderColor: '#BBF7D0', marginBottom: 0 }}>
              <Text style={{ fontSize: 10, fontWeight: '800', color: COLORS.primaryDark }}>LIFETIME SALES</Text>
              <Text style={{ fontSize: 22, fontWeight: '900', color: COLORS.heading, marginTop: 4 }}>
                {formatINR(totalRevenue)}
              </Text>
            </Card>
            <Card style={{ flex: 1, backgroundColor: '#FFF7ED', borderColor: '#FED7AA', marginBottom: 0 }}>
              <Text style={{ fontSize: 10, fontWeight: '800', color: '#C2410C' }}>TO PACK & SHIP</Text>
              <Text style={{ fontSize: 22, fontWeight: '900', color: COLORS.heading, marginTop: 4 }}>
                {pendingCount} <Text style={{ fontSize: 12, color: COLORS.orange }}>waiting</Text>
              </Text>
            </Card>
          </View>

          {/* 3 Simple Steps Explainer */}
          <Card>
            <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.heading, marginBottom: 8 }}>
              3 Simple Steps
            </Text>
            <View style={{ backgroundColor: '#F0FDF4', borderRadius: 10, padding: 10, marginBottom: 8, borderWidth: 1, borderColor: '#BBF7D0' }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: COLORS.primaryDark }}>App Orders = Nearby Only</Text>
              <Text style={{ fontSize: 11, color: COLORS.textSecondary }}>Fast same-day bike/van delivery inside your radius.</Text>
            </View>
            <View style={{ backgroundColor: '#FFF7ED', borderRadius: 10, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: '#FED7AA' }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#C2410C' }}>Store Orders = Any Distance</Text>
              <Text style={{ fontSize: 11, color: COLORS.textSecondary }}>Other shops can order nationwide via freight & truck.</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[
                { n: '1', t: 'Sell', d: 'Nearby & B2B', bg: '#DCFCE7', c: COLORS.primaryDark },
                { n: '2', t: 'Buy', d: 'Restock anywhere', bg: '#DBEAFE', c: '#1D4ED8' },
                { n: '3', t: 'Get Paid', d: 'Bank & points', bg: '#EEF2FF', c: COLORS.aiStart },
              ].map((st) => (
                <View key={st.n} style={{ flex: 1, backgroundColor: st.bg, borderRadius: 10, padding: 10, alignItems: 'center' }}>
                  <Text style={{ fontSize: 14, fontWeight: '900', color: st.c }}>{st.n}</Text>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: st.c }}>{st.t}</Text>
                  <Text style={{ fontSize: 10, color: COLORS.textSecondary, textAlign: 'center' }}>{st.d}</Text>
                </View>
              ))}
            </View>
          </Card>
        </>
      ) : (
        <>
          {/* Pro Mode Welcome Banner */}
          <Card style={styles.heroCard}>
            <Text style={styles.heroLabel}>Welcome back</Text>
            <Text style={[styles.heroValue, { fontSize: 20 }]}>
              {user.name || 'Seller'} • {user.businessName || 'My Store'}
            </Text>
            <Text style={styles.heroMeta}>
              Sell to customers, restock goods & manage daily payouts.
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <PrimaryButton label="KYC & Verification" variant="soft" small onPress={() => navigation.navigate('KycOnboarding')} />
              <PrimaryButton label="Open Counter" variant="orange" small onPress={() => navigation.navigate('QuickPOS')} />
            </View>
          </Card>

          {/* Pro 4 KPI Grid */}
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
            <Card style={{ flex: 1, borderLeftWidth: 4, borderLeftColor: '#3B82F6', marginBottom: 0 }}>
              <Text style={{ fontSize: 11, color: COLORS.textTertiary }}>Total Orders</Text>
              <Text style={{ fontSize: 22, fontWeight: '900', color: COLORS.heading }}>{orders.length}</Text>
            </Card>
            <Card style={{ flex: 1, borderLeftWidth: 4, borderLeftColor: COLORS.orange, marginBottom: 0 }}>
              <Text style={{ fontSize: 11, color: COLORS.textTertiary }}>Action Required</Text>
              <Text style={{ fontSize: 22, fontWeight: '900', color: COLORS.orange }}>{pendingCount}</Text>
            </Card>
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
            <Card style={{ flex: 1, borderLeftWidth: 4, borderLeftColor: COLORS.brandGreen, marginBottom: 0 }}>
              <Text style={{ fontSize: 11, color: COLORS.textTertiary }}>Total Revenue</Text>
              <Text style={{ fontSize: 20, fontWeight: '900', color: COLORS.primaryDark }}>{formatINR(totalRevenue)}</Text>
            </Card>
            <Card style={{ flex: 1, borderLeftWidth: 4, borderLeftColor: '#7C3AED', marginBottom: 0 }}>
              <Text style={{ fontSize: 11, color: COLORS.textTertiary }}>Active Products</Text>
              <Text style={{ fontSize: 22, fontWeight: '900', color: '#6D28D9' }}>{products.length}</Text>
            </Card>
          </View>

          <PrimaryButton
            label="Open Sales & Revenue Analytics"
            icon="bar-chart-outline"
            variant="outline"
            style={{ marginBottom: 12 }}
            onPress={() => navigation.navigate('Reports')}
          />
        </>
      )}

      {/* Store Online Toggle */}
      <Card style={{ paddingVertical: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View>
            <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.heading }}>
              Store Status: {user.storeOpen ? 'Accepting Orders' : 'Closed'}
            </Text>
            <Text style={{ fontSize: 11, color: COLORS.textTertiary }}>Tap button to toggle online status</Text>
          </View>
          <TouchableOpacity
            onPress={() => updateUser({ storeOpen: !user.storeOpen })}
            style={[
              styles.statusPill,
              { backgroundColor: user.storeOpen ? COLORS.softGreen : COLORS.dangerBg },
            ]}
          >
            <View
              style={[
                styles.statusDot,
                { backgroundColor: user.storeOpen ? COLORS.brandGreen : COLORS.dangerText },
              ]}
            />
            <Text style={{ fontSize: 12, fontWeight: '800', color: user.storeOpen ? COLORS.primaryDark : COLORS.dangerText }}>
              {user.storeOpen ? 'OPEN' : 'CLOSED'}
            </Text>
          </TouchableOpacity>
        </View>
      </Card>

      {/* Complete Web Sidebar Navigation Sections */}
      {sidebarSections.map((sec) => (
        <View key={sec.title} style={{ marginTop: 8 }}>
          <Text style={styles.sectionLabel}>{sec.title.toUpperCase()}</Text>
          <Card style={{ paddingVertical: 4, paddingHorizontal: 12 }}>
            {sec.items.map((item, idx) => (
              <TouchableOpacity
                key={item.route}
                onPress={() => navigation.navigate(item.route)}
                style={[
                  styles.sidebarRow,
                  idx < sec.items.length - 1 && { borderBottomWidth: 1, borderBottomColor: COLORS.border },
                ]}
              >
                <Ionicons name={item.icon === 'handshake-outline' ? 'people-outline' : item.icon} size={18} color={COLORS.primaryDark} />
                <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: COLORS.text }}>
                  {item.label}
                </Text>
                {item.badge ? <Badge label={item.badge} tone="green" /> : null}
                <Ionicons name="chevron-forward" size={16} color={COLORS.muted} />
              </TouchableOpacity>
            ))}
          </Card>
        </View>
      ))}
    </ScreenContainer>
  );
};

// 04 — Seller Catalog / Buy Stock
export const SellerCatalogScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { products, cart, addToCart } = useApp();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const categories = ['All', 'Staples', 'Cooking Oil', 'Beverages', 'Home Care', 'Snacks', 'Personal Care'];

  const filtered = products.filter((p) => {
    const matchCat = category === 'All' || p.category === category;
    const matchQ = p.name.toLowerCase().includes(search.toLowerCase()) || p.brand.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchQ;
  });

  const cartCount = cart.reduce((s, c) => s + c.qty, 0);
  const cartTotal = cart.reduce((s, c) => s + c.product.wholesalePrice * c.qty, 0);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <ScreenContainer>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search products, brands..."
          rightIcon="options-outline"
          onRightIcon={() => navigation.navigate('MasterSearch')}
        />
        <ChipRow items={categories} active={category} onSelect={setCategory} />

        <View style={styles.grid}>
          {filtered.map((p) => (
            <Card
              key={p.id}
              onPress={() => navigation.navigate('ProductDetail', { product: p })}
              style={styles.gridCard}
            >
              <View style={styles.productThumb}>
                <Ionicons name="cube-outline" size={30} color={COLORS.primaryDark} />
                <View style={styles.discBadge}>
                  <Text style={styles.discText}>{p.discountPct}%</Text>
                </View>
              </View>
              <Text style={styles.prodBrand}>{p.brand}</Text>
              <Text style={styles.prodName} numberOfLines={2}>{p.name}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                <Text style={styles.prodPrice}>{formatINR(p.wholesalePrice)}</Text>
                <Text style={styles.prodMrp}>{formatINR(p.mrp)}</Text>
              </View>
              <Text style={styles.prodMoq}>MOQ {p.moq} {p.unit}s</Text>
              <PrimaryButton
                label="Add"
                small
                icon="add"
                style={{ marginTop: 8 }}
                onPress={() => addToCart(p, p.moq)}
              />
            </Card>
          ))}
        </View>
      </ScreenContainer>

      {cartCount > 0 ? (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => navigation.navigate('CartCheckout')}
          style={styles.floatingCart}
        >
          <View>
            <Text style={{ color: COLORS.softGreen, fontSize: 11, fontWeight: '700' }}>
              {cartCount} items in cart
            </Text>
            <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: '900' }}>
              {formatINR(cartTotal)}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={{ color: COLORS.white, fontSize: 14, fontWeight: '800' }}>View Cart</Text>
            <Ionicons name="arrow-forward" size={18} color={COLORS.white} />
          </View>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

// 05 — Product Detail
export const ProductDetailScreen: React.FC<{ route: any; navigation: any }> = ({ route, navigation }) => {
  const { products, addToCart } = useApp();
  const product: Product = route?.params?.product || products[0];
  const [qty, setQty] = useState(product.moq || 1);
  const [useCredit, setUseCredit] = useState(false);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <ScreenContainer>
        <View style={styles.detailHero}>
          <Ionicons name="cube-outline" size={76} color={COLORS.primaryDark} />
          <View style={[styles.discBadge, { top: 14, right: 14 }]}>
            <Text style={styles.discText}>{product.discountPct}% OFF</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Badge label={product.stock > 0 ? `In Stock (${product.stock})` : 'Out of Stock'} tone={product.stock > 0 ? 'green' : 'red'} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Ionicons name="star" size={15} color={COLORS.orange} />
            <Text style={{ fontWeight: '800', color: COLORS.heading }}>{product.rating}</Text>
          </View>
        </View>

        <Text style={styles.detailTitle}>{product.name}</Text>
        <Text style={styles.detailBrand}>{product.brand} • SKU {product.sku}</Text>

        <Card style={{ marginTop: 14 }}>
          <Text style={styles.cardHeading}>Bulk Tier Pricing</Text>
          {(product.tierSlabs || []).map((slab) => (
            <View key={slab.minQty} style={styles.slabRow}>
              <Text style={{ fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' }}>
                {slab.minQty}+ {product.unit}s
              </Text>
              <Text style={{ fontSize: 14, color: COLORS.primaryDark, fontWeight: '800' }}>
                {formatINR(slab.price)} / {product.unit}
              </Text>
            </View>
          ))}
        </Card>

        <Card>
          <Text style={styles.cardHeading}>Quantity (MOQ: {product.moq})</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
            <View style={styles.stepper}>
              <TouchableOpacity onPress={() => setQty(Math.max(product.moq, qty - 1))} style={styles.stepBtn}>
                <Ionicons name="remove" size={18} color={COLORS.primaryDark} />
              </TouchableOpacity>
              <Text style={styles.stepVal}>{qty}</Text>
              <TouchableOpacity onPress={() => setQty(qty + 1)} style={styles.stepBtn}>
                <Ionicons name="add" size={18} color={COLORS.primaryDark} />
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              onPress={() => setUseCredit(!useCredit)}
              style={[styles.creditChip, useCredit && { backgroundColor: COLORS.softGreen, borderColor: COLORS.primaryDark }]}
            >
              <Ionicons name="card-outline" size={14} color={COLORS.primaryDark} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.primaryDark }}>
                Buy on Credit
              </Text>
            </TouchableOpacity>
          </View>
        </Card>

        <Text style={{ fontSize: 13, color: COLORS.textSecondary, lineHeight: 20 }}>
          {product.description}
        </Text>
      </ScreenContainer>

      <View style={styles.stickyFooter}>
        <View>
          <Text style={{ fontSize: 11, color: COLORS.textTertiary }}>Total ({qty} {product.unit}s)</Text>
          <Text style={{ fontSize: 18, fontWeight: '900', color: COLORS.heading }}>
            {formatINR(product.wholesalePrice * qty)}
          </Text>
        </View>
        <PrimaryButton
          label="Add to Cart"
          icon="cart-outline"
          onPress={() => {
            addToCart(product, qty);
            navigation.navigate('CartCheckout');
          }}
        />
      </View>
    </View>
  );
};

// 06 — Cart & Checkout
export const CartCheckoutScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { cart, updateCartQty, placeOrder, user } = useApp();
  const [payment, setPayment] = useState<'UPI' | 'Card' | 'Credit Terms' | 'Points'>('UPI');
  const subtotal = cart.reduce((s, c) => s + c.product.wholesalePrice * c.qty, 0);
  const delivery = subtotal > 2000 || subtotal === 0 ? 0 : 99;
  const total = subtotal + delivery;

  if (cart.length === 0) {
    return (
      <ScreenContainer>
        <EmptyState
          icon="cart-outline"
          title="Your cart is empty"
          subtitle="Add products from the catalog to restock your store."
          actionLabel="Browse Catalog"
          onAction={() => navigation.navigate('SellerCatalog')}
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      {cart.map((item) => (
        <Card key={item.product.id}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.heading }}>{item.product.name}</Text>
              <Text style={{ fontSize: 12, color: COLORS.textTertiary, marginTop: 2 }}>
                {formatINR(item.product.wholesalePrice)} / {item.product.unit}
              </Text>
            </View>
            <View style={styles.stepper}>
              <TouchableOpacity onPress={() => updateCartQty(item.product.id, item.qty - 1)} style={styles.stepBtn}>
                <Ionicons name="remove" size={16} color={COLORS.primaryDark} />
              </TouchableOpacity>
              <Text style={styles.stepVal}>{item.qty}</Text>
              <TouchableOpacity onPress={() => updateCartQty(item.product.id, item.qty + 1)} style={styles.stepBtn}>
                <Ionicons name="add" size={16} color={COLORS.primaryDark} />
              </TouchableOpacity>
            </View>
          </View>
        </Card>
      ))}

      <Card>
        <Text style={styles.cardHeading}>Payment Method</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          {(['UPI', 'Card', 'Credit Terms', 'Points'] as const).map((m) => (
            <TouchableOpacity
              key={m}
              onPress={() => setPayment(m)}
              style={[styles.payChip, payment === m && styles.payChipActive]}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: payment === m ? COLORS.primaryDark : COLORS.textSecondary }}>
                {m}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        {payment === 'Credit Terms' ? (
          <Text style={{ fontSize: 12, color: COLORS.primaryDark, marginTop: 8, fontWeight: '600' }}>
            Available credit: {formatINR(user.creditLimit - user.creditUsed)}
          </Text>
        ) : null}
      </Card>

      <Card>
        <View style={styles.slabRow}>
          <Text style={{ color: COLORS.textSecondary }}>Subtotal</Text>
          <Text style={{ fontWeight: '700' }}>{formatINR(subtotal)}</Text>
        </View>
        <View style={styles.slabRow}>
          <Text style={{ color: COLORS.textSecondary }}>Delivery Fee</Text>
          <Text style={{ fontWeight: '700', color: delivery === 0 ? COLORS.primaryDark : COLORS.text }}>
            {delivery === 0 ? 'FREE' : formatINR(delivery)}
          </Text>
        </View>
        <View style={[styles.slabRow, { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10, marginTop: 6 }]}>
          <Text style={{ fontSize: 16, fontWeight: '900', color: COLORS.heading }}>Total Payable</Text>
          <Text style={{ fontSize: 18, fontWeight: '900', color: COLORS.primaryDark }}>{formatINR(total)}</Text>
        </View>
      </Card>

      <PrimaryButton
        label={`Place Order • ${formatINR(total)}`}
        icon="checkmark-circle-outline"
        onPress={async () => {
          const ord = await placeOrder(payment);
          if (ord) {
            Alert.alert('Order Placed!', `Order #${ord.code} confirmed via ${payment}.`);
            navigation.navigate('SellerOrders');
          }
        }}
      />
    </ScreenContainer>
  );
};

// 07 — Seller Orders & Tracking
export const SellerOrdersScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { orders } = useApp();
  const [tab, setTab] = useState('All');
  const tabs = ['All', 'New', 'Pending', 'Shipped', 'In Transit', 'Delivered'];
  const filtered = orders.filter((o) => tab === 'All' || o.status === tab);

  const toneFor = (s: string) =>
    s === 'Delivered' || s === 'Completed' ? 'green' : s === 'New' || s === 'Pending' ? 'orange' : 'blue';

  return (
    <ScreenContainer>
      <ChipRow items={tabs} active={tab} onSelect={setTab} />
      {filtered.map((o) => (
        <Card key={o.id} onPress={() => navigation.navigate('OrderDetail', { order: o })}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: COLORS.heading }}>#{o.code}</Text>
            <Badge label={o.status} tone={toneFor(o.status) as any} />
          </View>
          <Text style={{ fontSize: 13, color: COLORS.textSecondary, marginTop: 4 }}>
            {o.partyName} • {o.itemsCount} items
          </Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
            <Text style={{ fontSize: 16, fontWeight: '900', color: COLORS.primaryDark }}>{formatINR(o.total)}</Text>
            <Text style={{ fontSize: 12, color: COLORS.textTertiary }}>{o.date}</Text>
          </View>
        </Card>
      ))}
    </ScreenContainer>
  );
};

// 08 — Quick POS
export const QuickPOSScreen: React.FC = () => {
  const { products, posCart, addToPos, updatePosQty, completePosSale } = useApp();
  const [search, setSearch] = useState('');
  const total = posCart.reduce((s, c) => s + c.product.price * c.qty, 0);
  const items = products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <ScreenContainer>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search or scan barcode..."
          rightIcon="barcode-outline"
          onRightIcon={() => Alert.alert('Scanner', 'Barcode scanner ready on device.')}
        />

        <View style={styles.grid}>
          {items.map((p) => {
            const inBill = posCart.find((c) => c.product.id === p.id);
            return (
              <Card key={p.id} onPress={() => addToPos(p)} style={styles.gridCard}>
                <Text style={styles.prodName} numberOfLines={2}>{p.name}</Text>
                <Text style={[styles.prodPrice, { marginTop: 6 }]}>{formatINR(p.price)}</Text>
                {inBill ? (
                  <View style={[styles.stepper, { marginTop: 8, alignSelf: 'flex-start' }]}>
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
      </ScreenContainer>

      <View style={styles.stickyFooter}>
        <View>
          <Text style={{ fontSize: 11, color: COLORS.textTertiary }}>
            Live Bill ({posCart.reduce((s, c) => s + c.qty, 0)} items)
          </Text>
          <Text style={{ fontSize: 20, fontWeight: '900', color: COLORS.heading }}>
            {formatINR(total)}
          </Text>
        </View>
        <PrimaryButton
          label="Complete Sale"
          variant="orange"
          icon="checkmark-done"
          disabled={total === 0}
          onPress={async () => {
            const ord = await completePosSale('Cash/UPI');
            if (ord) {
              Alert.alert('Bill Completed!', `Receipt #${ord.code} for ${formatINR(total)} saved.`);
            }
          }}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  greetingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  modeBanner: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  modeIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: COLORS.primaryDark, alignItems: 'center', justifyContent: 'center' },
  modeToggleWrap: { flexDirection: 'row', backgroundColor: COLORS.surface, borderRadius: 10, padding: 3, marginTop: 10, borderWidth: 1, borderColor: COLORS.border },
  modeBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  modeBtnText: { fontSize: 12, fontWeight: '800', color: COLORS.textSecondary },
  hubGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 12 },
  hubCard: { width: '48.5%', borderRadius: 16, padding: 14, marginBottom: 10 },
  hubTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  hubPill: { backgroundColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 99 },
  hubPillText: { fontSize: 9, fontWeight: '900', color: COLORS.white },
  hubTitle: { fontSize: 15, fontWeight: '900', color: COLORS.white },
  hubDesc: { fontSize: 11, color: 'rgba(255,255,255,0.85)', marginTop: 4, lineHeight: 15 },
  hubCta: { fontSize: 11, fontWeight: '800', color: COLORS.white, marginTop: 10 },
  sectionLabel: { fontSize: 11, fontWeight: '800', color: COLORS.muted, letterSpacing: 0.8, marginBottom: 6, marginLeft: 4 },
  sidebarRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  greeting: { fontSize: 20, fontWeight: '900', color: COLORS.heading },
  subGreeting: { fontSize: 12, color: COLORS.textTertiary, marginTop: 2 },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.pill },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  heroCard: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  heroLabel: { color: COLORS.softGreen, fontSize: 12, fontWeight: '700' },
  heroValue: { color: COLORS.white, fontSize: 28, fontWeight: '900', marginTop: 4 },
  heroMeta: { color: '#DCFCE7', fontSize: 12, marginTop: 4 },
  heroBtn: { width: 42, height: 42, borderRadius: 12, backgroundColor: COLORS.softGreen, alignItems: 'center', justifyContent: 'center' },
  quickRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: SPACING.md },
  alertStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.softOrange,
    padding: 12,
    borderRadius: RADIUS.lg,
    marginBottom: SPACING.sm,
  },
  alertText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#C2410C' },
  hProductCard: { width: 150, padding: 10 },
  productThumb: {
    height: 82,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  discBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: COLORS.orange,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  discText: { fontSize: 10, fontWeight: '800', color: COLORS.white },
  prodBrand: { fontSize: 10, fontWeight: '700', color: COLORS.textTertiary, textTransform: 'uppercase' },
  prodName: { fontSize: 13, fontWeight: '700', color: COLORS.heading, marginTop: 2 },
  prodPrice: { fontSize: 15, fontWeight: '900', color: COLORS.primaryDark },
  prodMrp: { fontSize: 11, color: COLORS.muted, textDecorationLine: 'line-through' },
  prodMoq: { fontSize: 11, color: '#C2410C', fontWeight: '600', marginTop: 2 },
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  gridCard: { width: '48.5%', padding: 12 },
  floatingCart: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.xl,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 6,
  },
  detailHero: {
    height: 190,
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  detailTitle: { fontSize: 20, fontWeight: '900', color: COLORS.heading, marginTop: 10 },
  detailBrand: { fontSize: 13, color: COLORS.textTertiary, marginTop: 2 },
  cardHeading: { fontSize: 14, fontWeight: '800', color: COLORS.heading, marginBottom: 6 },
  slabRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, backgroundColor: COLORS.surfaceSoft },
  stepBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  stepVal: { minWidth: 26, textAlign: 'center', fontWeight: '800', color: COLORS.heading },
  creditChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 8, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  payChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surfaceSoft },
  payChipActive: { borderColor: COLORS.primaryDark, backgroundColor: COLORS.softGreen },
  stickyFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 12,
  },
});

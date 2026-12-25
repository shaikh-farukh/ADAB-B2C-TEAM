import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../context/AppContext';
import { sellerLiveService } from '../../services/sellerLiveService';
import { getApiErrorMessage } from '../../services/api';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../../theme/tokens';
import {
  Badge,
  Card,
  ChipRow,
  EmptyState,
  KpiCard,
  PrimaryButton,
  ScreenContainer,
  SearchBar,
  SectionHeader,
  formatINR,
} from '../../components/ui';
import { Product } from '../../types';

// Reusable modal wrapper
const SheetModal: React.FC<{
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ visible, title, onClose, children }) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <View style={styles.modalBackdrop}>
      <View style={styles.modalSheet}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>{title}</Text>
          <TouchableOpacity onPress={onClose} style={styles.modalClose}>
            <Ionicons name="close" size={20} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </View>
    </View>
  </Modal>
);

// 21 — Seller Products Manager (Full Add / Edit / Delete / Toggle / Stock)
export const SellerProductsScreen: React.FC = () => {
  const { products, toggleProductActive, adjustStock, addProduct, refreshAllData } = useApp();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('Staples');
  const [sku, setSku] = useState('');
  const [mrp, setMrp] = useState('');
  const [price, setPrice] = useState('');
  const [wholesalePrice, setWholesalePrice] = useState('');
  const [stock, setStock] = useState('');
  const [moq, setMoq] = useState('1');
  const [unit, setUnit] = useState('Unit');
  const [description, setDescription] = useState('');

  const openAdd = () => {
    setEditing(null);
    setName('');
    setBrand('');
    setCategory('Staples');
    setSku('');
    setMrp('');
    setPrice('');
    setWholesalePrice('');
    setStock('10');
    setMoq('1');
    setUnit('Unit');
    setDescription('');
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setBrand(p.brand);
    setCategory(p.category);
    setSku(p.sku);
    setMrp(String(p.mrp));
    setPrice(String(p.price));
    setWholesalePrice(String(p.wholesalePrice));
    setStock(String(p.stock));
    setMoq(String(p.moq));
    setUnit(p.unit);
    setDescription(p.description || '');
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim() || !price.trim()) {
      Alert.alert('Required', 'Product name and selling price are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: name.trim(),
        name: name.trim(),
        brand: brand.trim() || 'Store Brand',
        category: category.trim() || 'General',
        sku: sku.trim() || `SKU-${Date.now().toString().slice(-5)}`,
        mrp: Number(mrp) || Number(price),
        selling_price: Number(price),
        wholesale_price: Number(wholesalePrice) || Number(price),
        stock_quantity: Number(stock) || 0,
        moq: Number(moq) || 1,
        unit: unit.trim() || 'Unit',
        description: description.trim(),
      };
      if (editing) {
        await sellerLiveService.updateListing(editing.id, payload);
        await refreshAllData();
      } else {
        await addProduct({
          name: payload.name,
          brand: payload.brand,
          category: payload.category,
          sku: payload.sku,
          mrp: payload.mrp,
          price: payload.selling_price,
          wholesalePrice: payload.wholesale_price,
          stock: payload.stock_quantity,
          moq: payload.moq,
          unit: payload.unit,
          discountPct:
            payload.mrp > 0
              ? Math.max(0, Math.round(((payload.mrp - payload.selling_price) / payload.mrp) * 100))
              : 0,
          description: payload.description,
        });
      }
      setModalOpen(false);
    } catch (err) {
      Alert.alert('Save Failed', getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (p: Product) => {
    Alert.alert('Delete Product', `Remove "${p.name}" from your store?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await sellerLiveService.deleteListing(p.id);
            await refreshAllData();
          } catch (err) {
            Alert.alert('Delete Failed', getApiErrorMessage(err));
          }
        },
      },
    ]);
  };

  const categories = ['All', ...Array.from(new Set(products.map((p) => p.category)))];
  const filtered = products.filter((p) => {
    const matchCat = catFilter === 'All' || p.category === catFilter;
    const matchQ =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchQ;
  });

  return (
    <ScreenContainer>
      <View style={styles.rowGap}>
        <PrimaryButton label="+ Add Product" small style={{ flex: 1 }} onPress={openAdd} />
        <PrimaryButton
          label="Refresh DB"
          variant="outline"
          icon="refresh-outline"
          small
          style={{ flex: 1 }}
          onPress={() => refreshAllData()}
        />
      </View>

      <SearchBar value={search} onChangeText={setSearch} placeholder="Search by name or SKU..." />
      {categories.length > 1 ? (
        <ChipRow items={categories} active={catFilter} onSelect={setCatFilter} />
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          icon="pricetags-outline"
          title="No products found"
          subtitle="Tap '+ Add Product' to create a live store listing in your database."
          actionLabel="+ Add Product"
          onAction={openAdd}
        />
      ) : (
        filtered.map((p) => (
          <Card key={p.id}>
            <View style={styles.between}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={styles.title}>{p.name}</Text>
                <Text style={styles.sub}>
                  {p.brand} • SKU {p.sku} • {p.category}
                </Text>
                <Text style={styles.priceLine}>
                  Sell: {formatINR(p.price)} • MRP: {formatINR(p.mrp)} • Stock: {p.stock} {p.unit}
                </Text>
              </View>
              <Switch
                value={p.active}
                onValueChange={() => toggleProductActive(p.id)}
                trackColor={{ false: COLORS.borderStrong, true: COLORS.brandGreen }}
                thumbColor={COLORS.white}
              />
            </View>
            <View style={[styles.between, { marginTop: 10 }]}>
              <Badge
                label={p.stock === 0 ? 'Out of Stock' : p.stock <= 15 ? 'Low Stock' : 'In Stock'}
                tone={p.stock === 0 ? 'red' : p.stock <= 15 ? 'orange' : 'green'}
              />
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <PrimaryButton label="-5" variant="soft" small onPress={() => adjustStock(p.id, -5)} />
                <PrimaryButton label="+5" small onPress={() => adjustStock(p.id, 5)} />
                <PrimaryButton label="Edit" variant="outline" small onPress={() => openEdit(p)} />
                <PrimaryButton label="Del" variant="danger" small onPress={() => handleDelete(p)} />
              </View>
            </View>
          </Card>
        ))
      )}

      <SheetModal
        visible={modalOpen}
        title={editing ? 'Edit Product' : 'Add New Product'}
        onClose={() => setModalOpen(false)}
      >
        <Text style={styles.label}>Product Name *</Text>
        <TextInput value={name} onChangeText={setName} placeholder="e.g., Aashirvaad Atta 10kg" style={styles.input} placeholderTextColor={COLORS.muted} />
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Brand</Text>
            <TextInput value={brand} onChangeText={setBrand} placeholder="Brand name" style={styles.input} placeholderTextColor={COLORS.muted} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Category</Text>
            <TextInput value={category} onChangeText={setCategory} placeholder="Staples" style={styles.input} placeholderTextColor={COLORS.muted} />
          </View>
        </View>
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>SKU / Barcode</Text>
            <TextInput value={sku} onChangeText={setSku} placeholder="ATT-10" style={styles.input} placeholderTextColor={COLORS.muted} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Unit</Text>
            <TextInput value={unit} onChangeText={setUnit} placeholder="Bag / Pack" style={styles.input} placeholderTextColor={COLORS.muted} />
          </View>
        </View>
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>MRP (₹)</Text>
            <TextInput value={mrp} onChangeText={setMrp} keyboardType="numeric" placeholder="520" style={styles.input} placeholderTextColor={COLORS.muted} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Selling Price (₹) *</Text>
            <TextInput value={price} onChangeText={setPrice} keyboardType="numeric" placeholder="465" style={styles.input} placeholderTextColor={COLORS.muted} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>B2B Price (₹)</Text>
            <TextInput value={wholesalePrice} onChangeText={setWholesalePrice} keyboardType="numeric" placeholder="432" style={styles.input} placeholderTextColor={COLORS.muted} />
          </View>
        </View>
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Stock Qty</Text>
            <TextInput value={stock} onChangeText={setStock} keyboardType="numeric" placeholder="50" style={styles.input} placeholderTextColor={COLORS.muted} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>MOQ</Text>
            <TextInput value={moq} onChangeText={setMoq} keyboardType="numeric" placeholder="1" style={styles.input} placeholderTextColor={COLORS.muted} />
          </View>
        </View>
        <Text style={styles.label}>Description</Text>
        <TextInput value={description} onChangeText={setDescription} placeholder="Product details..." multiline style={[styles.input, { height: 70 }]} placeholderTextColor={COLORS.muted} />
        <PrimaryButton
          label={saving ? 'Saving...' : editing ? 'Update Listing' : 'Create Listing'}
          onPress={handleSave}
          disabled={saving}
        />
      </SheetModal>
    </ScreenContainer>
  );
};

// 22 — Pricing Manager (Exact Price Editor Modal + Quick Adjust)
export const PricingScreen: React.FC = () => {
  const { products, updateProductPrice } = useApp();
  const [editing, setEditing] = useState<Product | null>(null);
  const [sellVal, setSellVal] = useState('');
  const [wsVal, setWsVal] = useState('');

  const openEditor = (p: Product) => {
    setEditing(p);
    setSellVal(String(p.price));
    setWsVal(String(p.wholesalePrice));
  };

  return (
    <ScreenContainer>
      {products.length === 0 ? (
        <EmptyState icon="cash-outline" title="No listings to price" subtitle="Add products first to manage MRP, retail, and B2B prices." />
      ) : (
        products.map((p) => (
          <Card key={p.id}>
            <View style={styles.between}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{p.name}</Text>
                <Text style={styles.sub}>
                  MRP: {formatINR(p.mrp)} • Margin:{' '}
                  {p.price > 0 ? Math.round(((p.price - p.wholesalePrice) / p.price) * 100) : 0}%
                </Text>
              </View>
              <PrimaryButton label="Edit Price" variant="outline" small onPress={() => openEditor(p)} />
            </View>
            <View style={[styles.between, { marginTop: 10 }]}>
              <View>
                <Text style={styles.tiny}>Retail Price</Text>
                <Text style={[styles.bigNum, { color: COLORS.primaryDark }]}>{formatINR(p.price)}</Text>
              </View>
              <View>
                <Text style={styles.tiny}>B2B Wholesale</Text>
                <Text style={[styles.bigNum, { color: COLORS.orange }]}>{formatINR(p.wholesalePrice)}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <PrimaryButton label="-₹5" variant="soft" small onPress={() => updateProductPrice(p.id, Math.max(1, p.price - 5), p.wholesalePrice)} />
                <PrimaryButton label="+₹5" small onPress={() => updateProductPrice(p.id, p.price + 5, p.wholesalePrice)} />
              </View>
            </View>
          </Card>
        ))
      )}

      <SheetModal visible={!!editing} title={`Edit Price — ${editing?.name || ''}`} onClose={() => setEditing(null)}>
        <Text style={styles.label}>Selling / Retail Price (₹)</Text>
        <TextInput value={sellVal} onChangeText={setSellVal} keyboardType="numeric" style={styles.input} />
        <Text style={styles.label}>Wholesale / B2B Price (₹)</Text>
        <TextInput value={wsVal} onChangeText={setWsVal} keyboardType="numeric" style={styles.input} />
        <PrimaryButton
          label="Save Prices to DB"
          onPress={async () => {
            if (!editing) return;
            await updateProductPrice(editing.id, Number(sellVal) || editing.price, Number(wsVal) || editing.wholesalePrice);
            setEditing(null);
          }}
        />
      </SheetModal>
    </ScreenContainer>
  );
};

// 23 — Marketing & Offers (Full Coupon & Promo Creator Modal)
export const MarketingScreen: React.FC = () => {
  const { offers, toggleOffer, refreshAllData } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [discountVal, setDiscountVal] = useState('10');
  const [discountType, setDiscountType] = useState<'percentage' | 'flat'>('percentage');
  const [minOrder, setMinOrder] = useState('500');
  const [validTill, setValidTill] = useState('2027-01-31');

  const handleCreate = async () => {
    if (!code.trim() || !title.trim()) {
      Alert.alert('Required', 'Coupon code and title are required.');
      return;
    }
    try {
      await sellerLiveService.createCoupon({
        code: code.trim().toUpperCase(),
        title: title.trim(),
        discount_type: discountType,
        discount_value: Number(discountVal) || 0,
        min_order_amount: Number(minOrder) || 0,
        expires_at: validTill,
        is_active: true,
      });
      await refreshAllData();
      setModalOpen(false);
      setCode('');
      setTitle('');
    } catch (err) {
      Alert.alert('Create Failed', getApiErrorMessage(err));
    }
  };

  return (
    <ScreenContainer>
      <View style={[styles.rowGap, { marginBottom: 12 }]}>
        <KpiCard label="Active Offers" value={String(offers.filter((o) => o.active).length)} />
        <KpiCard label="Redemptions" value={String(offers.reduce((s, o) => s + o.redemptions, 0))} accent={COLORS.orange} />
      </View>
      <PrimaryButton
        label="+ Create New Coupon / Offer"
        variant="orange"
        icon="add-circle-outline"
        style={{ marginBottom: 12 }}
        onPress={() => setModalOpen(true)}
      />

      {offers.length === 0 ? (
        <EmptyState icon="megaphone-outline" title="No coupons yet" subtitle="Create your first offer to boost repeat orders." />
      ) : (
        offers.map((o) => (
          <Card key={o.id}>
            <View style={styles.between}>
              <View style={{ flex: 1 }}>
                <Badge label={o.code} tone="orange" />
                <Text style={[styles.title, { marginTop: 6 }]}>{o.title}</Text>
                <Text style={styles.sub}>{o.discountText} • Till {o.validTill || 'Ongoing'}</Text>
                <Text style={styles.metaGreen}>{o.redemptions} redemptions</Text>
              </View>
              <Switch value={o.active} onValueChange={() => toggleOffer(o.id)} trackColor={{ false: COLORS.borderStrong, true: COLORS.brandGreen }} thumbColor={COLORS.white} />
            </View>
          </Card>
        ))
      )}

      <SheetModal visible={modalOpen} title="Create Coupon / Offer" onClose={() => setModalOpen(false)}>
        <Text style={styles.label}>Coupon Code *</Text>
        <TextInput value={code} onChangeText={setCode} autoCapitalize="characters" placeholder="e.g., ADAB10" style={styles.input} placeholderTextColor={COLORS.muted} />
        <Text style={styles.label}>Offer Title *</Text>
        <TextInput value={title} onChangeText={setTitle} placeholder="e.g., Winter Store Saver" style={styles.input} placeholderTextColor={COLORS.muted} />
        <View style={styles.rowGap}>
          <PrimaryButton label="% Percent" variant={discountType === 'percentage' ? 'primary' : 'soft'} small style={{ flex: 1 }} onPress={() => setDiscountType('percentage')} />
          <PrimaryButton label="₹ Flat" variant={discountType === 'flat' ? 'primary' : 'soft'} small style={{ flex: 1 }} onPress={() => setDiscountType('flat')} />
        </View>
        <View style={{ height: 10 }} />
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Discount Value</Text>
            <TextInput value={discountVal} onChangeText={setDiscountVal} keyboardType="numeric" style={styles.input} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Min Order (₹)</Text>
            <TextInput value={minOrder} onChangeText={setMinOrder} keyboardType="numeric" style={styles.input} />
          </View>
        </View>
        <Text style={styles.label}>Valid Till (YYYY-MM-DD)</Text>
        <TextInput value={validTill} onChangeText={setValidTill} style={styles.input} />
        <PrimaryButton label="Save Coupon to DB" onPress={handleCreate} />
      </SheetModal>
    </ScreenContainer>
  );
};

// 24 — B2B Partner Orders
export const PartnerOrdersScreen: React.FC = () => {
  const { orders, updateOrderStatus } = useApp();
  const [tab, setTab] = useState('All');
  const tabs = ['All', 'New', 'Accepted', 'Packing', 'Dispatched', 'Delivered'];
  const list = orders.filter((o) => tab === 'All' || o.status === tab);

  return (
    <ScreenContainer>
      <ChipRow items={tabs} active={tab} onSelect={setTab} />
      {list.length === 0 ? (
        <EmptyState icon="receipt-outline" title="No partner orders" subtitle="Orders matching this status will appear here." />
      ) : (
        list.map((o) => (
          <Card key={o.id}>
            <View style={styles.between}>
              <Text style={styles.title}>#{o.code} • {o.partyName}</Text>
              <Badge label={o.status} tone={o.status === 'Delivered' ? 'green' : 'orange'} />
            </View>
            <Text style={styles.sub}>{o.partyType} • {o.itemsCount} items • {formatINR(o.total)}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <PrimaryButton label="Accept" small onPress={() => updateOrderStatus(o.id, 'Accepted')} />
              <PrimaryButton label="Pack" variant="soft" small onPress={() => updateOrderStatus(o.id, 'Packing')} />
              <PrimaryButton label="Dispatch" variant="orange" small onPress={() => updateOrderStatus(o.id, 'Dispatched')} />
            </View>
          </Card>
        ))
      )}
    </ScreenContainer>
  );
};

// 25 — Delivery & Store Settings (Live Backend Save)
export const DeliveryZonesScreen: React.FC = () => {
  const { user, updateUser } = useApp();
  const [radiusKm, setRadiusKm] = useState('5');
  const [fee, setFee] = useState('30');
  const [freeAbove, setFreeAbove] = useState('999');
  const [etaMins, setEtaMins] = useState('45');

  const handleSave = async () => {
    try {
      await sellerLiveService.updateSettings({
        delivery_radius_km: Number(radiusKm) || 5,
        delivery_fee: Number(fee) || 0,
        free_delivery_above: Number(freeAbove) || 0,
        estimated_delivery_mins: Number(etaMins) || 45,
      });
      Alert.alert('Saved', 'Delivery settings updated in database.');
    } catch (err) {
      Alert.alert('Save Failed', getApiErrorMessage(err));
    }
  };

  return (
    <ScreenContainer>
      <Card>
        <View style={styles.between}>
          <View>
            <Text style={styles.title}>Store Open / Accepting Orders</Text>
            <Text style={styles.sub}>Synced live to /seller/store</Text>
          </View>
          <Switch value={user.storeOpen} onValueChange={(v) => updateUser({ storeOpen: v })} trackColor={{ false: COLORS.borderStrong, true: COLORS.brandGreen }} thumbColor={COLORS.white} />
        </View>
      </Card>
      <Card>
        <Text style={styles.heading}>Delivery Rules</Text>
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Radius (km)</Text>
            <TextInput value={radiusKm} onChangeText={setRadiusKm} keyboardType="numeric" style={styles.input} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Delivery Fee (₹)</Text>
            <TextInput value={fee} onChangeText={setFee} keyboardType="numeric" style={styles.input} />
          </View>
        </View>
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Free Above (₹)</Text>
            <TextInput value={freeAbove} onChangeText={setFreeAbove} keyboardType="numeric" style={styles.input} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Avg ETA (mins)</Text>
            <TextInput value={etaMins} onChangeText={setEtaMins} keyboardType="numeric" style={styles.input} />
          </View>
        </View>
        <PrimaryButton label="Save Delivery Settings" onPress={handleSave} />
      </Card>
    </ScreenContainer>
  );
};

// 26 — Credit Apply Form (Exact CreditApplyPage.jsx parity: Bank Partners + Applications + submitCreditApply)
export const CreditApplyScreen: React.FC = () => {
  const [limit, setLimit] = useState('250000');
  const [turnover, setTurnover] = useState('450000');
  const [gstin, setGstin] = useState('');
  const [vintage, setVintage] = useState('2 years');
  const [selectedBank, setSelectedBank] = useState('');
  const [banks, setBanks] = useState<any[]>([]);
  const [apps, setApps] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const loadData = React.useCallback(async () => {
    const [bR, aR] = await Promise.allSettled([
      sellerLiveService.getBankPartners(),
      sellerLiveService.getCreditApplications(),
    ]);
    if (bR.status === 'fulfilled') {
      const list = Array.isArray(bR.value.data?.data) ? bR.value.data.data : Array.isArray(bR.value.data) ? bR.value.data : [];
      setBanks(list);
      if (list.length > 0 && !selectedBank) setSelectedBank(list[0].name || list[0].bank_name || String(list[0].id));
    }
    if (aR.status === 'fulfilled') {
      const list = Array.isArray(aR.value.data?.data) ? aR.value.data.data : Array.isArray(aR.value.data) ? aR.value.data : [];
      setApps(list);
    }
  }, [selectedBank]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await sellerLiveService.submitCreditApply({
        bank_partner: selectedBank || undefined,
        requested_limit: Number(limit) || 0,
        monthly_turnover: Number(turnover) || 0,
        gstin: gstin.trim().toUpperCase(),
        business_vintage: vintage.trim(),
      });
      Alert.alert('Submitted', 'Credit line application submitted to bank partner.');
      loadData();
    } catch (err) {
      Alert.alert('Submission Failed', getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <Card style={{ backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark }}>
        <Text style={{ color: COLORS.softGreen, fontSize: 12, fontWeight: '700' }}>BANK CREDIT LINES</Text>
        <Text style={{ color: COLORS.white, fontSize: 26, fontWeight: '900', marginTop: 4 }}>Up to ₹5,00,000</Text>
        <Text style={{ color: '#DCFCE7', fontSize: 12, marginTop: 4 }}>Apply directly via /finance/credit-apply</Text>
      </Card>
      <Card>
        {banks.length > 0 ? (
          <>
            <Text style={styles.label}>Select Bank Partner</Text>
            <ChipRow
              items={banks.map((b) => b.name || b.bank_name || String(b.id))}
              active={selectedBank}
              onSelect={setSelectedBank}
            />
          </>
        ) : null}
        <Text style={styles.label}>Requested Limit (₹)</Text>
        <TextInput value={limit} onChangeText={setLimit} keyboardType="numeric" style={styles.input} />
        <Text style={styles.label}>Monthly Turnover (₹)</Text>
        <TextInput value={turnover} onChangeText={setTurnover} keyboardType="numeric" style={styles.input} />
        <Text style={styles.label}>GSTIN</Text>
        <TextInput value={gstin} onChangeText={setGstin} autoCapitalize="characters" placeholder="07AABCU9603R1ZM" style={styles.input} placeholderTextColor={COLORS.muted} />
        <Text style={styles.label}>Business Vintage</Text>
        <TextInput value={vintage} onChangeText={setVintage} style={styles.input} />
        <PrimaryButton label={submitting ? 'Submitting...' : 'Submit Credit Application'} icon="shield-checkmark-outline" onPress={handleSubmit} disabled={submitting} />
      </Card>

      {apps.length > 0 ? (
        <>
          <SectionHeader title={`My Applications (${apps.length})`} />
          {apps.map((a, i) => (
            <Card key={a.id || i}>
              <View style={styles.between}>
                <Text style={styles.title}>{a.bank_partner || `Application #${a.id}`}</Text>
                <Badge label={a.status || 'Pending'} tone={String(a.status).toLowerCase() === 'approved' ? 'green' : 'orange'} />
              </View>
              <Text style={styles.sub}>Requested: {formatINR(Number(a.requested_limit || 0))}</Text>
            </Card>
          ))}
        </>
      ) : null}
    </ScreenContainer>
  );
};

// 27 — Store Credit Terms (Live Backend Save)
export const CreditTermsScreen: React.FC = () => {
  const [period, setPeriod] = useState('15');
  const [lateFee, setLateFee] = useState('1.5');
  const [maxBuyerLimit, setMaxBuyerLimit] = useState('50000');

  const handleSave = async () => {
    try {
      await sellerLiveService.updateCreditGiveTerms({
        credit_days: Number(period) || 15,
        late_fee_percent: Number(lateFee) || 0,
        max_buyer_limit: Number(maxBuyerLimit) || 0,
      });
      Alert.alert('Saved', 'Store credit terms saved to database.');
    } catch (err) {
      Alert.alert('Save Failed', getApiErrorMessage(err));
    }
  };

  return (
    <ScreenContainer>
      <Card>
        <Text style={styles.heading}>Default Credit Period (Days)</Text>
        <View style={[styles.rowGap, { marginBottom: 12 }]}>
          {['7', '15', '30'].map((d) => (
            <PrimaryButton key={d} label={`${d} Days`} variant={period === d ? 'primary' : 'soft'} small style={{ flex: 1 }} onPress={() => setPeriod(d)} />
          ))}
        </View>
        <Text style={styles.label}>Late Fee (% per month)</Text>
        <TextInput value={lateFee} onChangeText={setLateFee} keyboardType="numeric" style={styles.input} />
        <Text style={styles.label}>Max Buyer Credit Limit (₹)</Text>
        <TextInput value={maxBuyerLimit} onChangeText={setMaxBuyerLimit} keyboardType="numeric" style={styles.input} />
        <PrimaryButton label="Save Credit Terms" onPress={handleSave} />
      </Card>
    </ScreenContainer>
  );
};

// 28 — Returns & Refunds (With Rejection Reason Modal)
export const ReturnsScreen: React.FC = () => {
  const { returns, updateReturnStatus } = useApp();
  const [tab, setTab] = useState('All');
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const list = returns.filter((r) => tab === 'All' || r.status === tab);

  return (
    <ScreenContainer>
      <ChipRow items={['All', 'Requested', 'Approved', 'Refunded', 'Rejected']} active={tab} onSelect={setTab} />
      {list.length === 0 ? (
        <EmptyState icon="return-up-back-outline" title="No return requests" subtitle="Customer return requests will appear here." />
      ) : (
        list.map((r) => (
          <Card key={r.id}>
            <View style={styles.between}>
              <Text style={styles.title}>{r.productName}</Text>
              <Badge label={r.status} tone={r.status === 'Refunded' ? 'green' : r.status === 'Rejected' ? 'red' : 'orange'} />
            </View>
            <Text style={styles.sub}>#{r.orderCode} • {r.customer} • {r.reason}</Text>
            <View style={[styles.between, { marginTop: 10 }]}>
              <Text style={{ fontWeight: '900', color: COLORS.primaryDark }}>{formatINR(r.amount)}</Text>
              {r.status === 'Requested' ? (
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <PrimaryButton label="Approve" small onPress={() => updateReturnStatus(r.id, 'Approved')} />
                  <PrimaryButton label="Reject" variant="danger" small onPress={() => { setRejectId(r.id); setReason(''); }} />
                </View>
              ) : null}
              {r.status === 'Approved' ? (
                <PrimaryButton label="Process Refund" variant="orange" small onPress={() => updateReturnStatus(r.id, 'Refunded')} />
              ) : null}
            </View>
          </Card>
        ))
      )}
      <SheetModal visible={!!rejectId} title="Reject Return Request" onClose={() => setRejectId(null)}>
        <Text style={styles.label}>Rejection Reason</Text>
        <TextInput value={reason} onChangeText={setReason} placeholder="e.g., Package opened / seal broken" style={[styles.input, { height: 70 }]} multiline placeholderTextColor={COLORS.muted} />
        <PrimaryButton
          label="Confirm Rejection"
          variant="danger"
          onPress={async () => {
            if (!rejectId) return;
            await sellerLiveService.updateReturnStatus(rejectId, 'rejected', reason);
            setRejectId(null);
          }}
        />
      </SheetModal>
    </ScreenContainer>
  );
};

// 29 — Master Global Search
export const MasterSearchScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { products, partners, addToCart } = useApp();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState('Products');

  return (
    <ScreenContainer>
      <SearchBar value={q} onChangeText={setQ} placeholder="Search products, stores, brands..." />
      <ChipRow items={['Products', 'Nearby Stores', 'Partner Brands']} active={tab} onSelect={setTab} />
      {tab === 'Products'
        ? products
            .filter((p) => p.name.toLowerCase().includes(q.toLowerCase()))
            .map((p) => (
              <Card key={p.id} onPress={() => navigation.navigate('ProductDetail', { product: p })}>
                <View style={styles.between}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{p.name}</Text>
                    <Text style={styles.sub}>{p.brand} • {formatINR(p.wholesalePrice)}</Text>
                  </View>
                  <PrimaryButton label="Add" small onPress={() => addToCart(p, p.moq)} />
                </View>
              </Card>
            ))
        : partners
            .filter((p) => (tab === 'Nearby Stores' ? p.type === 'store' : p.type === 'brand'))
            .filter((p) => p.name.toLowerCase().includes(q.toLowerCase()))
            .map((p) => (
              <Card key={p.id}>
                <Text style={styles.title}>{p.name}</Text>
                <Text style={styles.sub}>{p.category} • {p.region}</Text>
              </Card>
            ))}
    </ScreenContainer>
  );
};

// 30 — Buy Nearby Stores
export const BuyNearbyScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { partners } = useApp();
  const stores = partners.filter((p) => p.type === 'store');
  return (
    <ScreenContainer>
      {stores.length === 0 ? (
        <EmptyState icon="navigate-outline" title="No nearby stores loaded" subtitle="Nearby wholesale/retail stores from your backend will appear here." />
      ) : (
        stores.map((s) => (
          <Card key={s.id}>
            <View style={styles.between}>
              <Text style={styles.title}>{s.name}</Text>
              <Badge label={s.open ? 'Open' : 'Closed'} tone={s.open ? 'green' : 'gray'} />
            </View>
            <Text style={styles.sub}>{s.category} • {s.region}</Text>
            <PrimaryButton label="Shop Store" small style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={() => navigation.navigate('SellerCatalog')} />
          </Card>
        ))
      )}
    </ScreenContainer>
  );
};

// 32 — Loyalty Points
export const PointsScreen: React.FC = () => {
  const { user } = useApp();
  return (
    <ScreenContainer>
      <Card style={{ backgroundColor: COLORS.orange, borderColor: COLORS.orange }}>
        <Text style={{ color: '#FFEDD5', fontSize: 12, fontWeight: '700' }}>ADAB REWARDS BALANCE</Text>
        <Text style={{ color: COLORS.white, fontSize: 32, fontWeight: '900', marginTop: 4 }}>
          {user.pointsBalance.toLocaleString('en-IN')} pts
        </Text>
        <Text style={{ color: '#FFEDD5', fontSize: 12, marginTop: 4 }}>
          Live balance synced from /seller/points
        </Text>
      </Card>
      <Card>
        <Text style={styles.heading}>How to Earn Points</Text>
        <Text style={styles.sub}>• Earn points on every verified B2B restock & completed order.</Text>
        <Text style={styles.sub}>• Redemption backend endpoint is not enabled yet in Shop-Backend.</Text>
      </Card>
    </ScreenContainer>
  );
};

// 33 — Freight & Logistics (Exact FreightPage.jsx parity: Live B2B Shipments + Rate Estimator)
export const FreightScreen: React.FC = () => {
  const [pickup, setPickup] = useState('');
  const [drop, setDrop] = useState('');
  const [weight, setWeight] = useState('120');
  const [vehicle, setVehicle] = useState('Tempo');
  const [shipments, setShipments] = useState<any[]>([]);
  const rate = vehicle === 'Mini-Truck' ? 9.5 : vehicle === 'Van' ? 6.5 : 7.2;

  const loadShipments = React.useCallback(async () => {
    try {
      const res = await sellerLiveService.getB2BOrders();
      const list = Array.isArray(res.data?.data) ? res.data.data : Array.isArray(res.data) ? res.data : [];
      setShipments(list);
    } catch {
      setShipments([]);
    }
  }, []);

  React.useEffect(() => {
    loadShipments();
  }, [loadShipments]);

  return (
    <ScreenContainer>
      <SectionHeader title={`Live B2B Shipments (${shipments.length})`} actionLabel="Refresh" onAction={loadShipments} />
      {shipments.length === 0 ? (
        <Card><Text style={styles.sub}>No active B2B shipments found in /b2b-orders.</Text></Card>
      ) : (
        shipments.map((s, i) => (
          <Card key={s.id || i}>
            <View style={styles.between}>
              <Text style={styles.title}>#{s.order_number || s.id}</Text>
              <Badge label={String(s.status || 'pending').toUpperCase()} tone="orange" />
            </View>
            <Text style={styles.sub}>{s.buyer_store_name || s.supplier_store_name || 'Partner'} • {formatINR(Number(s.total_amount || 0))}</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
              <PrimaryButton
                label="Mark Dispatched"
                variant="orange"
                small
                onPress={async () => {
                  try {
                    await sellerLiveService.updateB2BOrderStatus(String(s.id), 'dispatched');
                    loadShipments();
                  } catch (err) {
                    Alert.alert('Error', getApiErrorMessage(err));
                  }
                }}
              />
              <PrimaryButton
                label="Mark Delivered"
                small
                onPress={async () => {
                  try {
                    await sellerLiveService.updateB2BOrderStatus(String(s.id), 'delivered');
                    loadShipments();
                  } catch (err) {
                    Alert.alert('Error', getApiErrorMessage(err));
                  }
                }}
              />
            </View>
          </Card>
        ))
      )}

      <Card>
        <Text style={styles.heading}>Freight Rate Calculator</Text>
        <Text style={styles.label}>Pickup City / Pin Code</Text>
        <TextInput value={pickup} onChangeText={setPickup} placeholder="e.g., Mumbai 400001" style={styles.input} placeholderTextColor={COLORS.muted} />
        <Text style={styles.label}>Drop City / Pin Code</Text>
        <TextInput value={drop} onChangeText={setDrop} placeholder="e.g., Noida 201301" style={styles.input} placeholderTextColor={COLORS.muted} />
        <Text style={styles.label}>Total Weight (kg)</Text>
        <TextInput value={weight} onChangeText={setWeight} keyboardType="numeric" style={styles.input} />
        <View style={[styles.rowGap, { marginBottom: 12 }]}>
          {['Van', 'Tempo', 'Mini-Truck'].map((v) => (
            <PrimaryButton key={v} label={v} variant={vehicle === v ? 'primary' : 'soft'} small style={{ flex: 1 }} onPress={() => setVehicle(v)} />
          ))}
        </View>
        <PrimaryButton
          label={`Estimate: ${formatINR((Number(weight) || 0) * rate)}`}
          icon="bus-outline"
          onPress={() =>
            Alert.alert('Freight Estimate', `${vehicle} • ${weight} kg\nEst. cost: ${formatINR((Number(weight) || 0) * rate)}`)
          }
        />
      </Card>
    </ScreenContainer>
  );
};

// 34 — Messages / Chat Inbox (Live Send)
export const MessagesScreen: React.FC = () => {
  const { threads, sendMessage } = useApp();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const active = threads.find((t) => t.id === activeId);

  if (active) {
    return (
      <ScreenContainer>
        <TouchableOpacity onPress={() => setActiveId(null)} style={{ marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="arrow-back" size={18} color={COLORS.primaryDark} />
          <Text style={{ fontWeight: '800', color: COLORS.primaryDark }}>{active.name}</Text>
        </TouchableOpacity>
        {active.messages.map((m) => (
          <View
            key={m.id}
            style={{
              alignSelf: m.sender === 'me' ? 'flex-end' : 'flex-start',
              backgroundColor: m.sender === 'me' ? COLORS.primaryDark : COLORS.surface,
              borderRadius: 14,
              padding: 12,
              marginBottom: 8,
              maxWidth: '82%',
              borderWidth: m.sender === 'me' ? 0 : 1,
              borderColor: COLORS.border,
            }}
          >
            <Text style={{ color: m.sender === 'me' ? COLORS.white : COLORS.text, fontSize: 13 }}>{m.text}</Text>
            <Text style={{ color: m.sender === 'me' ? COLORS.softGreen : COLORS.muted, fontSize: 10, marginTop: 4 }}>{m.time}</Text>
          </View>
        ))}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <TextInput value={draft} onChangeText={setDraft} placeholder="Type message..." style={[styles.input, { flex: 1, marginBottom: 0 }]} />
          <PrimaryButton
            label="Send"
            small
            onPress={async () => {
              if (!draft.trim()) return;
              await sendMessage(active.id, draft.trim());
              setDraft('');
            }}
          />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      {threads.length === 0 ? (
        <EmptyState icon="chatbubbles-outline" title="No messages yet" subtitle="Conversations with distributors & customers will appear here." />
      ) : (
        threads.map((t) => (
          <Card key={t.id} onPress={() => setActiveId(t.id)}>
            <View style={styles.between}>
              <Text style={styles.title}>{t.name}</Text>
              <Text style={styles.tiny}>{t.time}</Text>
            </View>
            <View style={[styles.between, { marginTop: 4 }]}>
              <Text style={[styles.sub, { flex: 1 }]} numberOfLines={1}>{t.lastMessage}</Text>
              {t.unread > 0 ? <Badge label={String(t.unread)} tone="green" /> : null}
            </View>
          </Card>
        ))
      )}
    </ScreenContainer>
  );
};

// 35 — AI Recommendations & Copilot
export const AIRecommendationsScreen: React.FC = () => {
  const { products, orders } = useApp();
  const [prompt, setPrompt] = useState('');
  const [reply, setReply] = useState<string | null>(null);
  const lowStock = products.filter((p) => p.stock <= 15);

  return (
    <ScreenContainer>
      <Card style={{ backgroundColor: COLORS.aiStart, borderColor: COLORS.aiStart }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name="sparkles" size={22} color={COLORS.amberStar} />
          <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: '900' }}>ADAB AI Copilot</Text>
          <Badge label="LIVE" tone="purple" />
        </View>
        <Text style={{ color: '#E0E7FF', fontSize: 12, marginTop: 6 }}>
          Smart insights from your live {products.length} products and {orders.length} orders.
        </Text>
      </Card>

      {lowStock.length > 0 ? (
        <Card>
          <Text style={styles.title}>Restock Alert ({lowStock.length} items)</Text>
          <Text style={styles.sub}>
            {lowStock.slice(0, 3).map((p) => p.name).join(', ')} need restocking soon.
          </Text>
        </Card>
      ) : null}

      {reply ? (
        <Card style={{ backgroundColor: COLORS.aiSoft, borderColor: COLORS.aiStart }}>
          <Text style={{ fontSize: 13, color: COLORS.text }}>{reply}</Text>
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
        <TextInput value={prompt} onChangeText={setPrompt} placeholder="Ask about stock or sales..." style={[styles.input, { flex: 1, marginBottom: 0 }]} />
        <PrimaryButton
          label="Ask"
          small
          onPress={() => {
            if (!prompt.trim()) return;
            const total = orders.reduce((s, o) => s + o.total, 0);
            setReply(
              `Based on your live DB: ${products.length} active SKUs, ${lowStock.length} low-stock items, and ${formatINR(total)} across ${orders.length} orders.`
            );
            setPrompt('');
          }}
        />
      </View>
    </ScreenContainer>
  );
};

// 36 — Reports & Analytics (Computed from Live DB Orders)
export const ReportsScreen: React.FC = () => {
  const { orders, products } = useApp();
  const totalSales = orders.reduce((s, o) => s + o.total, 0);
  const delivered = orders.filter((o) => o.status === 'Delivered' || o.status === 'Completed').length;
  const avg = orders.length > 0 ? totalSales / orders.length : 0;

  return (
    <ScreenContainer>
      <View style={[styles.rowGap, { marginBottom: 10 }]}>
        <KpiCard label="Total Sales" value={formatINR(totalSales)} />
        <KpiCard label="Total Orders" value={String(orders.length)} accent={COLORS.orange} />
      </View>
      <View style={[styles.rowGap, { marginBottom: 14 }]}>
        <KpiCard label="Avg Order" value={formatINR(avg)} />
        <KpiCard label="Delivered" value={String(delivered)} accent={COLORS.b2bDarkGreen} />
      </View>
      <Card>
        <Text style={styles.heading}>Inventory Health</Text>
        <Text style={styles.sub}>Total SKUs: {products.length}</Text>
        <Text style={styles.sub}>Out of Stock: {products.filter((p) => p.stock === 0).length}</Text>
        <Text style={styles.sub}>Low Stock (≤15): {products.filter((p) => p.stock > 0 && p.stock <= 15).length}</Text>
      </Card>
    </ScreenContainer>
  );
};

// 37 — Partner Brands
export const PartnerBrandsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { partners } = useApp();
  const brands = partners.filter((p) => p.type === 'brand');
  return (
    <ScreenContainer>
      {brands.length === 0 ? (
        <EmptyState icon="ribbon-outline" title="No partner brands loaded" subtitle="Available wholesale brands from your backend will appear here." />
      ) : (
        brands.map((b) => (
          <Card key={b.id}>
            <View style={styles.between}>
              <Text style={styles.title}>{b.name}</Text>
              {b.marginPct ? <Badge label={`${b.marginPct}% Margin`} tone="green" /> : null}
            </View>
            <Text style={styles.sub}>{b.category} • {b.region}</Text>
            <PrimaryButton label="View Catalog" small style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={() => navigation.navigate('SellerCatalog')} />
          </Card>
        ))
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  rowGap: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heading: { fontSize: 15, fontWeight: '800', color: COLORS.heading, marginBottom: 8 },
  title: { fontSize: 14, fontWeight: '800', color: COLORS.heading },
  sub: { fontSize: 12, color: COLORS.textTertiary, marginTop: 2, lineHeight: 18 },
  tiny: { fontSize: 11, color: COLORS.textTertiary },
  bigNum: { fontSize: 16, fontWeight: '900' },
  priceLine: { fontSize: 12, color: COLORS.primaryDark, fontWeight: '700', marginTop: 4 },
  metaGreen: { fontSize: 11, color: COLORS.primaryDark, fontWeight: '700', marginTop: 4 },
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17,24,39,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: SPACING.xl,
    maxHeight: '88%',
    ...SHADOWS.floating,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 18, fontWeight: '900', color: COLORS.heading },
  modalClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

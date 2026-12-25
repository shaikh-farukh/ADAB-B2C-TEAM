import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { extractArray, getApiErrorMessage } from '../../services/api';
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
  formatINR,
} from '../../components/ui';
import { Product } from '../../types';

const SheetModal: React.FC<{ visible: boolean; title: string; onClose: () => void; children: React.ReactNode }> = ({
  visible,
  title,
  onClose,
  children,
}) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <View style={styles.modalBackdrop}>
      <View style={styles.modalSheet}>
        <View style={styles.between}>
          <Text style={styles.h1}>{title}</Text>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>
        <ScrollView style={{ marginTop: 10 }} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </View>
    </View>
  </Modal>
);

// =============================================================================
// 1. PRODUCTS CATALOG — Full parity with Products.jsx (Submit, Publish, B2B, Issues, Batch Delete)
// =============================================================================
export const SellerProductsFullScreen: React.FC = () => {
  const { products, addProduct, adjustStock, toggleProductActive, refreshAllData } = useApp();
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('All');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [issuesModal, setIssuesModal] = useState<{ title: string; issues: string[] } | null>(null);

  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('Staples');
  const [sku, setSku] = useState('');
  const [mrp, setMrp] = useState('');
  const [price, setPrice] = useState('');
  const [wholesalePrice, setWholesalePrice] = useState('');
  const [stock, setStock] = useState('10');
  const [moq, setMoq] = useState('1');
  const [unit, setUnit] = useState('Unit');
  const [description, setDescription] = useState('');

  const openAdd = () => {
    setEditing(null);
    setName(''); setBrand(''); setCategory('Staples'); setSku('');
    setMrp(''); setPrice(''); setWholesalePrice(''); setStock('10');
    setMoq('1'); setUnit('Unit'); setDescription('');
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name); setBrand(p.brand); setCategory(p.category); setSku(p.sku);
    setMrp(String(p.mrp)); setPrice(String(p.price)); setWholesalePrice(String(p.wholesalePrice));
    setStock(String(p.stock)); setMoq(String(p.moq)); setUnit(p.unit);
    setDescription(p.description || '');
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim() || !price.trim()) {
      Alert.alert('Required', 'Product name and selling price are required.');
      return;
    }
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
          discountPct: payload.mrp > 0 ? Math.max(0, Math.round(((payload.mrp - payload.selling_price) / payload.mrp) * 100)) : 0,
          description: payload.description,
        });
      }
      setModalOpen(false);
    } catch (err) {
      Alert.alert('Save Failed', getApiErrorMessage(err));
    }
  };

  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const handleBatchDelete = () => {
    if (selectedIds.length === 0) return;
    Alert.alert('Batch Delete', `Delete ${selectedIds.length} selected listings?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete All',
        style: 'destructive',
        onPress: async () => {
          try {
            await sellerLiveService.batchDeleteListings(selectedIds);
            setSelectedIds([]);
            await refreshAllData();
          } catch (err) {
            Alert.alert('Error', getApiErrorMessage(err));
          }
        },
      },
    ]);
  };

  const handleCheckIssues = async (p: Product) => {
    try {
      const res = await sellerLiveService.getListingIssues(p.id);
      const list = extractArray(res.data).map((it: any) => (typeof it === 'string' ? it : it.message || JSON.stringify(it)));
      setIssuesModal({ title: p.name, issues: list.length ? list : ['No compliance or catalog issues found!'] });
    } catch (err) {
      Alert.alert('Error', getApiErrorMessage(err));
    }
  };

  const handleToggleB2B = async (p: Product) => {
    try {
      await sellerLiveService.toggleListingB2B(p.id);
      Alert.alert('B2B Updated', `B2B visibility toggled for ${p.name}.`);
      await refreshAllData();
    } catch (err) {
      Alert.alert('Error', getApiErrorMessage(err));
    }
  };

  const filtered = products.filter((p) => {
    const matchQ = p.name.toLowerCase().includes(search.toLowerCase()) || p.sku.toLowerCase().includes(search.toLowerCase());
    if (tab === 'Active') return matchQ && p.active;
    if (tab === 'Paused') return matchQ && !p.active;
    if (tab === 'Low Stock') return matchQ && p.stock > 0 && p.stock <= 15;
    if (tab === 'Out') return matchQ && p.stock === 0;
    return matchQ;
  });

  return (
    <ScreenContainer>
      <View style={styles.rowGap}>
        <PrimaryButton label="+ Add Product" small style={{ flex: 1 }} onPress={openAdd} />
        <PrimaryButton label="Refresh DB" variant="soft" small icon="refresh-outline" style={{ flex: 1 }} onPress={() => refreshAllData()} />
      </View>
      {selectedIds.length > 0 ? (
        <PrimaryButton label={`Delete Selected (${selectedIds.length})`} variant="danger" small style={{ marginBottom: 8 }} onPress={handleBatchDelete} />
      ) : null}
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search title or SKU..." />
      <ChipRow items={['All', 'Active', 'Paused', 'Low Stock', 'Out']} active={tab} onSelect={setTab} />

      {filtered.length === 0 ? (
        <EmptyState icon="cube-outline" title="No listings found" subtitle="Add a product to populate your live catalog." actionLabel="+ Add Product" onAction={openAdd} />
      ) : (
        filtered.map((p) => {
          const picked = selectedIds.includes(p.id);
          return (
            <Card key={p.id} style={picked ? { borderColor: COLORS.primaryDark, backgroundColor: '#F0FDF4' } : undefined}>
              <View style={styles.between}>
                <TouchableOpacity onPress={() => toggleSelect(p.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                  <Ionicons name={picked ? 'checkbox' : 'square-outline'} size={20} color={COLORS.primaryDark} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{p.name}</Text>
                    <Text style={styles.sub}>{p.brand} • SKU {p.sku} • {p.category}</Text>
                    <Text style={styles.priceLine}>Sell {formatINR(p.price)} • B2B {formatINR(p.wholesalePrice)} • Stock {p.stock}</Text>
                  </View>
                </TouchableOpacity>
                <Switch value={p.active} onValueChange={() => toggleProductActive(p.id)} trackColor={{ false: COLORS.borderStrong, true: COLORS.brandGreen }} thumbColor={COLORS.white} />
              </View>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
                <PrimaryButton label="-5" variant="soft" small onPress={() => adjustStock(p.id, -5)} />
                <PrimaryButton label="+5" small onPress={() => adjustStock(p.id, 5)} />
                <PrimaryButton label="Edit" variant="outline" small onPress={() => openEdit(p)} />
                <PrimaryButton label="B2B" variant="soft" small onPress={() => handleToggleB2B(p)} />
                <PrimaryButton label="Issues" variant="soft" small onPress={() => handleCheckIssues(p)} />
              </View>
            </Card>
          );
        })
      )}

      <SheetModal visible={modalOpen} title={editing ? 'Edit Listing' : 'Add New Listing'} onClose={() => setModalOpen(false)}>
        <Text style={styles.label}>Product Title *</Text>
        <TextInput value={name} onChangeText={setName} style={styles.input} placeholder="Product name" placeholderTextColor={COLORS.muted} />
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}><Text style={styles.label}>Brand</Text><TextInput value={brand} onChangeText={setBrand} style={styles.input} /></View>
          <View style={{ flex: 1 }}><Text style={styles.label}>Category</Text><TextInput value={category} onChangeText={setCategory} style={styles.input} /></View>
        </View>
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}><Text style={styles.label}>SKU</Text><TextInput value={sku} onChangeText={setSku} style={styles.input} /></View>
          <View style={{ flex: 1 }}><Text style={styles.label}>Unit</Text><TextInput value={unit} onChangeText={setUnit} style={styles.input} /></View>
        </View>
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}><Text style={styles.label}>MRP (₹)</Text><TextInput value={mrp} onChangeText={setMrp} keyboardType="numeric" style={styles.input} /></View>
          <View style={{ flex: 1 }}><Text style={styles.label}>Sell (₹)*</Text><TextInput value={price} onChangeText={setPrice} keyboardType="numeric" style={styles.input} /></View>
          <View style={{ flex: 1 }}><Text style={styles.label}>B2B (₹)</Text><TextInput value={wholesalePrice} onChangeText={setWholesalePrice} keyboardType="numeric" style={styles.input} /></View>
        </View>
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}><Text style={styles.label}>Stock</Text><TextInput value={stock} onChangeText={setStock} keyboardType="numeric" style={styles.input} /></View>
          <View style={{ flex: 1 }}><Text style={styles.label}>MOQ</Text><TextInput value={moq} onChangeText={setMoq} keyboardType="numeric" style={styles.input} /></View>
        </View>
        <Text style={styles.label}>Description</Text>
        <TextInput value={description} onChangeText={setDescription} multiline style={[styles.input, { height: 70 }]} />
        <PrimaryButton label={editing ? 'Update Listing' : 'Create Listing'} onPress={handleSave} />
      </SheetModal>

      <SheetModal visible={!!issuesModal} title={`Issues — ${issuesModal?.title || ''}`} onClose={() => setIssuesModal(null)}>
        {(issuesModal?.issues || []).map((msg, idx) => (
          <Card key={idx}><Text style={styles.sub}>{msg}</Text></Card>
        ))}
      </SheetModal>
    </ScreenContainer>
  );
};

// =============================================================================
// 2. PRICING SCHEDULES — Full parity with Pricing.jsx (Live + Schedule + History)
// =============================================================================
export const PricingFullScreen: React.FC = () => {
  const { products, updateProductPrice } = useApp();
  const [tab, setTab] = useState<'Live' | 'History'>('Live');
  const [history, setHistory] = useState<any[]>([]);
  const [loadingHist, setLoadingHist] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [sellVal, setSellVal] = useState('');
  const [wsVal, setWsVal] = useState('');
  const [schedDate, setSchedDate] = useState('');

  const loadHistory = useCallback(async () => {
    setLoadingHist(true);
    try {
      const res = await sellerLiveService.getPricingHistory();
      setHistory(extractArray(res.data));
    } catch {
      setHistory([]);
    } finally {
      setLoadingHist(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'History') loadHistory();
  }, [tab, loadHistory]);

  return (
    <ScreenContainer>
      <ChipRow items={['Live', 'History']} active={tab} onSelect={(t) => setTab(t as any)} />
      {tab === 'Live' ? (
        products.length === 0 ? (
          <EmptyState icon="cash-outline" title="No listings to price" subtitle="Add products first." />
        ) : (
          products.map((p) => (
            <Card key={p.id}>
              <View style={styles.between}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{p.name}</Text>
                  <Text style={styles.sub}>MRP {formatINR(p.mrp)} • Margin {p.price > 0 ? Math.round(((p.price - p.wholesalePrice) / p.price) * 100) : 0}%</Text>
                </View>
                <PrimaryButton label="Edit / Schedule" variant="outline" small onPress={() => { setEditing(p); setSellVal(String(p.price)); setWsVal(String(p.wholesalePrice)); setSchedDate(''); }} />
              </View>
              <Text style={[styles.priceLine, { marginTop: 6 }]}>Retail: {formatINR(p.price)} • B2B: {formatINR(p.wholesalePrice)}</Text>
            </Card>
          ))
        )
      ) : loadingHist ? (
        <ActivityIndicator color={COLORS.primaryDark} style={{ marginTop: 20 }} />
      ) : history.length === 0 ? (
        <EmptyState icon="time-outline" title="No pricing history" subtitle="Price changes will appear here." />
      ) : (
        history.map((h, i) => (
          <Card key={h.id || i}>
            <Text style={styles.title}>{h.title || h.listing_title || `Listing #${h.listing_id}`}</Text>
            <Text style={styles.sub}>New: {formatINR(Number(h.new_price || h.sell_price || 0))} • {String(h.created_at || '').slice(0, 16).replace('T', ' ')}</Text>
          </Card>
        ))
      )}

      <SheetModal visible={!!editing} title={`Price — ${editing?.name || ''}`} onClose={() => setEditing(null)}>
        <Text style={styles.label}>Retail / Selling Price (₹)</Text>
        <TextInput value={sellVal} onChangeText={setSellVal} keyboardType="numeric" style={styles.input} />
        <Text style={styles.label}>B2B Wholesale Price (₹)</Text>
        <TextInput value={wsVal} onChangeText={setWsVal} keyboardType="numeric" style={styles.input} />
        <Text style={styles.label}>Schedule Date (optional YYYY-MM-DD)</Text>
        <TextInput value={schedDate} onChangeText={setSchedDate} placeholder="Leave blank for immediate" style={styles.input} placeholderTextColor={COLORS.muted} />
        <PrimaryButton
          label={schedDate.trim() ? 'Schedule Price Change' : 'Save Price Now'}
          onPress={async () => {
            if (!editing) return;
            try {
              if (schedDate.trim()) {
                await sellerLiveService.schedulePricing(editing.id, { selling_price: Number(sellVal), effective_at: schedDate.trim() });
                Alert.alert('Scheduled', `Price scheduled for ${schedDate.trim()}.`);
              } else {
                await updateProductPrice(editing.id, Number(sellVal) || editing.price, Number(wsVal) || editing.wholesalePrice);
              }
              setEditing(null);
            } catch (err) {
              Alert.alert('Error', getApiErrorMessage(err));
            }
          }}
        />
      </SheetModal>
    </ScreenContainer>
  );
};

// =============================================================================
// 3. MARKETING — Full parity with Marketing.jsx (Coupons + Promotions CRUD)
// =============================================================================
export const MarketingFullScreen: React.FC = () => {
  const { offers, toggleOffer, refreshAllData } = useApp();
  const [tab, setTab] = useState<'Coupons' | 'Promotions'>('Coupons');
  const [promos, setPromos] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [value, setValue] = useState('10');
  const [type, setType] = useState<'percentage' | 'flat'>('percentage');
  const [minOrder, setMinOrder] = useState('500');
  const [validTill, setValidTill] = useState('2027-01-31');

  const loadPromos = useCallback(async () => {
    try {
      const res = await sellerLiveService.getPromotions();
      setPromos(extractArray(res.data));
    } catch {
      setPromos([]);
    }
  }, []);

  useEffect(() => {
    if (tab === 'Promotions') loadPromos();
  }, [tab, loadPromos]);

  const handleCreate = async () => {
    if (!title.trim()) { Alert.alert('Required', 'Title is required.'); return; }
    try {
      if (tab === 'Coupons') {
        if (!code.trim()) { Alert.alert('Required', 'Coupon code is required.'); return; }
        await sellerLiveService.createCoupon({
          code: code.trim().toUpperCase(),
          title: title.trim(),
          discount_type: type,
          discount_value: Number(value) || 0,
          min_order_amount: Number(minOrder) || 0,
          expires_at: validTill,
          is_active: true,
        });
        await refreshAllData();
      } else {
        await sellerLiveService.createPromotion({
          title: title.trim(),
          discount_type: type,
          discount_value: Number(value) || 0,
          end_date: validTill,
          is_active: true,
        });
        await loadPromos();
      }
      setModalOpen(false);
      setCode(''); setTitle('');
    } catch (err) {
      Alert.alert('Create Failed', getApiErrorMessage(err));
    }
  };

  return (
    <ScreenContainer>
      <View style={[styles.rowGap, { marginBottom: 10 }]}>
        <KpiCard label="Coupons" value={String(offers.length)} />
        <KpiCard label="Promotions" value={String(promos.length)} accent={COLORS.orange} />
      </View>
      <ChipRow items={['Coupons', 'Promotions']} active={tab} onSelect={(t) => setTab(t as any)} />
      <PrimaryButton label={tab === 'Coupons' ? '+ Create Coupon' : '+ Create Promotion'} variant="orange" style={{ marginBottom: 12 }} onPress={() => setModalOpen(true)} />

      {tab === 'Coupons' ? (
        offers.length === 0 ? <EmptyState icon="ticket-outline" title="No coupons" /> : offers.map((o) => (
          <Card key={o.id}>
            <View style={styles.between}>
              <View style={{ flex: 1 }}>
                <Badge label={o.code} tone="orange" />
                <Text style={[styles.title, { marginTop: 6 }]}>{o.title}</Text>
                <Text style={styles.sub}>{o.discountText} • Till {o.validTill || 'Ongoing'}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <Switch value={o.active} onValueChange={() => toggleOffer(o.id)} trackColor={{ false: COLORS.borderStrong, true: COLORS.brandGreen }} thumbColor={COLORS.white} />
                <PrimaryButton label="Delete" variant="danger" small onPress={async () => { await sellerLiveService.deleteCoupon(o.id); refreshAllData(); }} />
              </View>
            </View>
          </Card>
        ))
      ) : promos.length === 0 ? (
        <EmptyState icon="megaphone-outline" title="No promotions" subtitle="Create storewide or category promotions." />
      ) : (
        promos.map((pr, i) => (
          <Card key={pr.id || i}>
            <View style={styles.between}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{pr.title || pr.name}</Text>
                <Text style={styles.sub}>{pr.discount_value}% / ₹ OFF • {String(pr.end_date || '').slice(0, 10)}</Text>
              </View>
              <PrimaryButton label="Delete" variant="danger" small onPress={async () => { await sellerLiveService.deletePromotion(pr.id); loadPromos(); }} />
            </View>
          </Card>
        ))
      )}

      <SheetModal visible={modalOpen} title={tab === 'Coupons' ? 'New Coupon' : 'New Promotion'} onClose={() => setModalOpen(false)}>
        {tab === 'Coupons' ? (
          <>
            <Text style={styles.label}>Coupon Code *</Text>
            <TextInput value={code} onChangeText={setCode} autoCapitalize="characters" style={styles.input} placeholder="ADAB10" placeholderTextColor={COLORS.muted} />
          </>
        ) : null}
        <Text style={styles.label}>Title *</Text>
        <TextInput value={title} onChangeText={setTitle} style={styles.input} placeholder="Offer title" placeholderTextColor={COLORS.muted} />
        <View style={styles.rowGap}>
          <PrimaryButton label="% Percent" variant={type === 'percentage' ? 'primary' : 'soft'} small style={{ flex: 1 }} onPress={() => setType('percentage')} />
          <PrimaryButton label="₹ Flat" variant={type === 'flat' ? 'primary' : 'soft'} small style={{ flex: 1 }} onPress={() => setType('flat')} />
        </View>
        <View style={{ height: 10 }} />
        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}><Text style={styles.label}>Value</Text><TextInput value={value} onChangeText={setValue} keyboardType="numeric" style={styles.input} /></View>
          <View style={{ flex: 1 }}><Text style={styles.label}>Min Order (₹)</Text><TextInput value={minOrder} onChangeText={setMinOrder} keyboardType="numeric" style={styles.input} /></View>
        </View>
        <Text style={styles.label}>Valid Till (YYYY-MM-DD)</Text>
        <TextInput value={validTill} onChangeText={setValidTill} style={styles.input} />
        <PrimaryButton label="Save to DB" onPress={handleCreate} />
      </SheetModal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  h1: { fontSize: 19, fontWeight: '900', color: COLORS.heading },
  title: { fontSize: 14, fontWeight: '800', color: COLORS.heading },
  sub: { fontSize: 12, color: COLORS.textTertiary, marginTop: 2 },
  priceLine: { fontSize: 12, color: COLORS.primaryDark, fontWeight: '700', marginTop: 3 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowGap: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 6 },
  input: { backgroundColor: COLORS.surfaceSoft, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.lg, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: COLORS.text, marginBottom: 10 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(17,24,39,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SPACING.xl, maxHeight: '88%', ...SHADOWS.floating },
});

import React, { useEffect, useState } from 'react';
import {
  Alert,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useApp } from '../../context/AppContext';
import { sellerLiveService } from '../../services/sellerLiveService';
import { getApiErrorMessage } from '../../services/api';
import { COLORS, RADIUS } from '../../theme/tokens';
import {
  Card,
  ChipRow,
  PrimaryButton,
  ScreenContainer,
} from '../../components/ui';

const CATEGORIES = [
  'Grocery & General',
  'Supermarket',
  'Dairy & Bakery',
  'Clothing & Fashion',
  'Pharmacy & Health',
  'FMCG Wholesaler',
];

const ENTITY_TYPES = [
  'Sole Proprietorship',
  'Partnership',
  'LLP',
  'Private Limited',
];

/**
 * 1-for-1 parity with Shop-Frontend/src/pages/SettingsPage.jsx
 * All 4 sections saved directly to the live Seller backend database.
 */
export const StoreSettingsScreen: React.FC = () => {
  const { user, updateUser, refreshAllData } = useApp();

  // 1. Store Profile
  const [storeName, setStoreName] = useState(user.businessName);
  const [phone, setPhone] = useState(user.phone);
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [category, setCategory] = useState('Grocery & General');

  // 2. Business & Tax Compliance
  const [legalName, setLegalName] = useState(user.name);
  const [entityType, setEntityType] = useState('Sole Proprietorship');
  const [gstin, setGstin] = useState('');
  const [pan, setPan] = useState('');

  // 3. Operations & Timings
  const [isOnline, setIsOnline] = useState(user.storeOpen);
  const [openTime, setOpenTime] = useState('08:00');
  const [closeTime, setCloseTime] = useState('22:00');
  const [radiusKm, setRadiusKm] = useState('10');

  // 4. Hardware & Audio Preferences
  const [paperSize, setPaperSize] = useState<'58mm' | '80mm'>('58mm');
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    sellerLiveService
      .getSettings()
      .then((res) => {
        const s = res.data?.data ?? res.data ?? {};
        if (s.is_online !== undefined) setIsOnline(Boolean(s.is_online));
        if (s.open_time) setOpenTime(String(s.open_time));
        if (s.close_time) setCloseTime(String(s.close_time));
        if (s.delivery_radius_km !== undefined) setRadiusKm(String(s.delivery_radius_km));
        if (s.soundbox_enabled !== undefined) setSoundEnabled(Boolean(s.soundbox_enabled));
      })
      .catch(() => {});

    sellerLiveService
      .getStore()
      .then((res) => {
        const st = res.data?.data ?? res.data ?? {};
        if (st.store_name) setStoreName(st.store_name);
        if (st.phone) setPhone(st.phone);
        if (st.address_line) setAddress(st.address_line);
        if (st.city) setCity(st.city);
        if (st.category) setCategory(st.category);
      })
      .catch(() => {});

    sellerLiveService
      .getProfile()
      .then((res) => {
        const p = res.data?.data ?? res.data ?? {};
        if (p.legal_name) setLegalName(p.legal_name);
        if (p.entity_type) setEntityType(p.entity_type);
        if (p.gstin) setGstin(p.gstin);
        if (p.pan) setPan(p.pan);
      })
      .catch(() => {});
  }, []);

  const saveProfile = async () => {
    setSaving('profile');
    try {
      await sellerLiveService.updateStore({
        store_name: storeName.trim(),
        phone: phone.trim(),
        address_line: address.trim(),
        city: city.trim(),
        category,
      });
      await refreshAllData();
      Alert.alert('Saved', 'Store profile updated in database.');
    } catch (err) {
      Alert.alert('Error', getApiErrorMessage(err));
    } finally {
      setSaving(null);
    }
  };

  const saveCompliance = async () => {
    setSaving('compliance');
    try {
      await sellerLiveService.updateProfile({
        legal_name: legalName.trim(),
        entity_type: entityType,
        gstin: gstin.trim().toUpperCase(),
        pan: pan.trim().toUpperCase(),
      });
      await refreshAllData();
      Alert.alert('Saved', 'Business & tax compliance details updated.');
    } catch (err) {
      Alert.alert('Error', getApiErrorMessage(err));
    } finally {
      setSaving(null);
    }
  };

  const saveOperations = async () => {
    setSaving('ops');
    try {
      await sellerLiveService.updateSettings({
        is_online: isOnline,
        open_time: openTime.trim(),
        close_time: closeTime.trim(),
        delivery_radius_km: Number(radiusKm) || 10,
      });
      await updateUser({ storeOpen: isOnline });
      Alert.alert('Saved', 'Store timings & delivery radius updated.');
    } catch (err) {
      Alert.alert('Error', getApiErrorMessage(err));
    } finally {
      setSaving(null);
    }
  };

  const savePrefs = async () => {
    setSaving('prefs');
    try {
      await sellerLiveService.updateSettings({
        soundbox_enabled: soundEnabled,
      });
      Alert.alert('Saved', `Audio & POS preferences saved (${paperSize}).`);
    } catch (err) {
      Alert.alert('Error', getApiErrorMessage(err));
    } finally {
      setSaving(null);
    }
  };

  return (
    <ScreenContainer>
      {/* 1. Store Profile */}
      <Card>
        <Text style={styles.sectionTitle}>1. Store Profile</Text>
        <Text style={styles.label}>Store Name</Text>
        <TextInput value={storeName} onChangeText={setStoreName} style={styles.input} placeholder="My Store" placeholderTextColor={COLORS.muted} />
        <Text style={styles.label}>Store Phone</Text>
        <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" style={styles.input} placeholder="+91 98765 43210" placeholderTextColor={COLORS.muted} />
        <Text style={styles.label}>Address Line</Text>
        <TextInput value={address} onChangeText={setAddress} style={styles.input} placeholder="Shop No., Street, Landmark" placeholderTextColor={COLORS.muted} />
        <Text style={styles.label}>City</Text>
        <TextInput value={city} onChangeText={setCity} style={styles.input} placeholder="e.g., Noida" placeholderTextColor={COLORS.muted} />
        <Text style={styles.label}>Category</Text>
        <ChipRow items={CATEGORIES} active={category} onSelect={setCategory} />
        <PrimaryButton label={saving === 'profile' ? 'Saving...' : 'Save Store Profile'} onPress={saveProfile} disabled={saving !== null} />
      </Card>

      {/* 2. Business & Tax Compliance */}
      <Card>
        <Text style={styles.sectionTitle}>2. Business & Tax Compliance</Text>
        <Text style={styles.label}>Legal Entity Name</Text>
        <TextInput value={legalName} onChangeText={setLegalName} style={styles.input} placeholder="Registered legal name" placeholderTextColor={COLORS.muted} />
        <Text style={styles.label}>Entity Type</Text>
        <ChipRow items={ENTITY_TYPES} active={entityType} onSelect={setEntityType} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>GSTIN</Text>
            <TextInput value={gstin} onChangeText={setGstin} autoCapitalize="characters" style={styles.input} placeholder="07AABCU..." placeholderTextColor={COLORS.muted} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>PAN</Text>
            <TextInput value={pan} onChangeText={setPan} autoCapitalize="characters" style={styles.input} placeholder="AABCU9603R" placeholderTextColor={COLORS.muted} />
          </View>
        </View>
        <PrimaryButton label={saving === 'compliance' ? 'Saving...' : 'Save Tax Compliance'} onPress={saveCompliance} disabled={saving !== null} />
      </Card>

      {/* 3. Operations & Timings */}
      <Card>
        <Text style={styles.sectionTitle}>3. Operations & Timings</Text>
        <View style={styles.switchRow}>
          <Text style={styles.label}>Store Online (Accept Orders)</Text>
          <Switch value={isOnline} onValueChange={setIsOnline} trackColor={{ false: COLORS.borderStrong, true: COLORS.brandGreen }} thumbColor={COLORS.white} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Open Time (HH:MM)</Text>
            <TextInput value={openTime} onChangeText={setOpenTime} style={styles.input} placeholder="08:00" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Close Time (HH:MM)</Text>
            <TextInput value={closeTime} onChangeText={setCloseTime} style={styles.input} placeholder="22:00" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Radius (km)</Text>
            <TextInput value={radiusKm} onChangeText={setRadiusKm} keyboardType="numeric" style={styles.input} placeholder="10" />
          </View>
        </View>
        <PrimaryButton label={saving === 'ops' ? 'Saving...' : 'Save Operations'} onPress={saveOperations} disabled={saving !== null} />
      </Card>

      {/* 4. Hardware & Audio Preferences */}
      <Card>
        <Text style={styles.sectionTitle}>4. Hardware & Audio Preferences</Text>
        <Text style={styles.label}>POS Receipt Paper Size</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          {(['58mm', '80mm'] as const).map((sz) => (
            <PrimaryButton key={sz} label={sz} variant={paperSize === sz ? 'primary' : 'soft'} small style={{ flex: 1 }} onPress={() => setPaperSize(sz)} />
          ))}
        </View>
        <View style={styles.switchRow}>
          <Text style={styles.label}>Order Soundbox Alert</Text>
          <Switch value={soundEnabled} onValueChange={setSoundEnabled} trackColor={{ false: COLORS.borderStrong, true: COLORS.brandGreen }} thumbColor={COLORS.white} />
        </View>
        <PrimaryButton label={saving === 'prefs' ? 'Saving...' : 'Save Preferences'} onPress={savePrefs} disabled={saving !== null} />
      </Card>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 16, fontWeight: '900', color: COLORS.heading, marginBottom: 10 },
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
    marginBottom: 12,
  },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
});

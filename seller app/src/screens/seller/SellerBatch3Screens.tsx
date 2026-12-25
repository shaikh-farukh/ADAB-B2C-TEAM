import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { sellerLiveService } from '../../services/sellerLiveService';
import { getApiErrorMessage } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { COLORS, RADIUS } from '../../theme/tokens';
import {
  Badge,
  Card,
  ChipRow,
  PrimaryButton,
  ScreenContainer,
} from '../../components/ui';

const STEP_META = [
  { num: 1, slug: 'stage-1-store-profile', title: 'Store Profile', icon: 'storefront-outline' as const },
  { num: 2, slug: 'stage-2-business-kyc', title: 'Business & Tax KYC', icon: 'document-text-outline' as const },
  { num: 3, slug: 'stage-3-bank-settlement', title: 'Bank & Payouts', icon: 'business-outline' as const },
  { num: 4, slug: 'stage-4-store-operations', title: 'Operations & Hours', icon: 'time-outline' as const },
  { num: 5, slug: 'stage-5-b2b-credit-terms', title: 'B2B Credit Terms', icon: 'card-outline' as const },
];

// =============================================================================
// 1. STORE KYC ONBOARDING — Full 5-step real forms (OnboardingPage.jsx parity)
// =============================================================================
export const KycOnboardingFullScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { refreshAllData } = useApp();
  const [activeStep, setActiveStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [completed, setCompleted] = useState<Record<number, boolean>>({});

  // Step 1: Store Profile
  const [storeName, setStoreName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState('Grocery & General');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');

  // Step 2: Business KYC
  const [legalName, setLegalName] = useState('');
  const [entityType, setEntityType] = useState('Sole Proprietorship');
  const [gstin, setGstin] = useState('');
  const [pan, setPan] = useState('');
  const [fssai, setFssai] = useState('');

  // Step 3: Bank Settlement
  const [accountName, setAccountName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [bankName, setBankName] = useState('');

  // Step 4: Operations
  const [openTime, setOpenTime] = useState('08:00');
  const [closeTime, setCloseTime] = useState('22:00');
  const [radiusKm, setRadiusKm] = useState('10');
  const [codEnabled, setCodEnabled] = useState(true);
  const [pickupEnabled, setPickupEnabled] = useState(true);

  // Step 5: B2B Credit Terms
  const [offerCredit, setOfferCredit] = useState(false);
  const [creditDays, setCreditDays] = useState('15');
  const [maxBuyerLimit, setMaxBuyerLimit] = useState('25000');

  const loadOnboarding = useCallback(async () => {
    setLoading(true);
    try {
      const res = await sellerLiveService.getOnboarding();
      const data = res.data?.data ?? res.data ?? {};
      const st = data.store ?? {};
      const pr = data.profile ?? {};
      const steps = data.steps ?? data.kycSteps ?? {};

      setCompleted({
        1: Boolean(steps.step1 || st.store_name),
        2: Boolean(steps.step2 || pr.gstin || pr.pan),
        3: Boolean(steps.step3 || data.bank?.account_number),
        4: Boolean(steps.step4 || st.open_time),
        5: Boolean(steps.step5),
      });

      if (st.store_name) setStoreName(st.store_name);
      if (pr.full_name) setOwnerName(pr.full_name);
      if (st.phone || pr.phone) setPhone(st.phone || pr.phone);
      if (st.category) setCategory(st.category);
      if (st.address_line) setAddress(st.address_line);
      if (st.city) setCity(st.city);
      if (st.pincode) setPincode(st.pincode);

      if (pr.legal_name) setLegalName(pr.legal_name);
      if (pr.entity_type) setEntityType(pr.entity_type);
      if (pr.gstin) setGstin(pr.gstin);
      if (pr.pan) setPan(pr.pan);
      if (pr.fssai) setFssai(pr.fssai);

      if (st.open_time) setOpenTime(st.open_time);
      if (st.close_time) setCloseTime(st.close_time);
      if (st.delivery_radius_km !== undefined) setRadiusKm(String(st.delivery_radius_km));
    } catch {
      // Allow manual entry even if draft isn't initialized yet
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOnboarding();
  }, [loadOnboarding]);

  const handleSaveStep = async () => {
    const meta = STEP_META.find((s) => s.num === activeStep)!;
    let payload: any = {};

    if (activeStep === 1) {
      if (!storeName.trim() || !address.trim()) {
        Alert.alert('Required', 'Store name and address are required.');
        return;
      }
      payload = { store_name: storeName.trim(), owner_name: ownerName.trim(), phone: phone.trim(), category, address_line: address.trim(), city: city.trim(), pincode: pincode.trim() };
    } else if (activeStep === 2) {
      if (!pan.trim() && !gstin.trim()) {
        Alert.alert('Required', 'Enter at least PAN or GSTIN.');
        return;
      }
      payload = { legal_name: legalName.trim(), entity_type: entityType, gstin: gstin.trim().toUpperCase(), pan: pan.trim().toUpperCase(), fssai: fssai.trim() };
    } else if (activeStep === 3) {
      if (!accountNumber.trim() || !ifsc.trim()) {
        Alert.alert('Required', 'Account number and IFSC code are required.');
        return;
      }
      payload = { account_holder_name: accountName.trim(), account_number: accountNumber.trim(), ifsc_code: ifsc.trim().toUpperCase(), bank_name: bankName.trim() };
    } else if (activeStep === 4) {
      payload = { open_time: openTime, close_time: closeTime, delivery_radius_km: Number(radiusKm) || 10, cod_enabled: codEnabled, pickup_enabled: pickupEnabled };
    } else {
      payload = { offer_credit: offerCredit, credit_days: Number(creditDays) || 15, max_buyer_limit: Number(maxBuyerLimit) || 0 };
    }

    setSaving(true);
    try {
      await sellerLiveService.saveOnboardingStep(meta.slug, payload);
      setCompleted((prev) => ({ ...prev, [activeStep]: true }));
      if (activeStep < 5) {
        setActiveStep(activeStep + 1);
      } else {
        Alert.alert('All Steps Saved', 'Tap "Submit Application" to send your KYC for review.');
      }
      await refreshAllData();
    } catch (err) {
      Alert.alert('Save Failed', getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitFinal = async () => {
    setSaving(true);
    try {
      await sellerLiveService.submitOnboarding({});
      Alert.alert('Submitted!', 'Your KYC application has been submitted for Admin review.');
      navigation.navigate('RegStatus');
    } catch (err) {
      Alert.alert('Submit Failed', getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const doneCount = Object.values(completed).filter(Boolean).length;

  return (
    <ScreenContainer>
      <Card style={{ backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark }}>
        <Text style={{ color: COLORS.softGreen, fontSize: 11, fontWeight: '800' }}>STORE KYC ONBOARDING</Text>
        <Text style={{ color: COLORS.white, fontSize: 22, fontWeight: '900', marginTop: 4 }}>
          {doneCount}/5 Steps Saved
        </Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${(doneCount / 5) * 100}%` }]} />
        </View>
      </Card>

      {/* Step Selector Pills */}
      <View style={styles.stepRow}>
        {STEP_META.map((s) => {
          const active = activeStep === s.num;
          const isDone = completed[s.num];
          return (
            <TouchableOpacity
              key={s.num}
              onPress={() => setActiveStep(s.num)}
              style={[styles.stepPill, active && styles.stepPillActive, isDone && !active && styles.stepPillDone]}
            >
              <Text style={[styles.stepNum, active && { color: COLORS.white }, isDone && !active && { color: COLORS.primaryDark }]}>
                {isDone ? '✓' : s.num}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <ActivityIndicator color={COLORS.primaryDark} style={{ marginVertical: 24 }} />
      ) : (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Ionicons name={STEP_META[activeStep - 1].icon} size={20} color={COLORS.primaryDark} />
            <Text style={styles.h2}>
              Step {activeStep}: {STEP_META[activeStep - 1].title}
            </Text>
          </View>

          {activeStep === 1 && (
            <>
              <Text style={styles.label}>Store Name *</Text>
              <TextInput value={storeName} onChangeText={setStoreName} style={styles.input} placeholder="Shri Balaji Store" placeholderTextColor={COLORS.muted} />
              <Text style={styles.label}>Owner Full Name</Text>
              <TextInput value={ownerName} onChangeText={setOwnerName} style={styles.input} placeholder="Full name" placeholderTextColor={COLORS.muted} />
              <Text style={styles.label}>Store Phone</Text>
              <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" style={styles.input} placeholder="+91 98765 43210" placeholderTextColor={COLORS.muted} />
              <Text style={styles.label}>Category</Text>
              <ChipRow items={['Grocery & General', 'Supermarket', 'Dairy & Bakery', 'Pharmacy']} active={category} onSelect={setCategory} />
              <Text style={styles.label}>Address Line *</Text>
              <TextInput value={address} onChangeText={setAddress} style={styles.input} placeholder="Shop No., Street" placeholderTextColor={COLORS.muted} />
              <View style={styles.rowGap}>
                <View style={{ flex: 1 }}><Text style={styles.label}>City</Text><TextInput value={city} onChangeText={setCity} style={styles.input} /></View>
                <View style={{ flex: 1 }}><Text style={styles.label}>Pincode</Text><TextInput value={pincode} onChangeText={setPincode} keyboardType="number-pad" style={styles.input} /></View>
              </View>
            </>
          )}

          {activeStep === 2 && (
            <>
              <Text style={styles.label}>Legal Entity Name</Text>
              <TextInput value={legalName} onChangeText={setLegalName} style={styles.input} />
              <Text style={styles.label}>Entity Type</Text>
              <ChipRow items={['Sole Proprietorship', 'Partnership', 'LLP', 'Private Limited']} active={entityType} onSelect={setEntityType} />
              <Text style={styles.label}>GSTIN</Text>
              <TextInput value={gstin} onChangeText={setGstin} autoCapitalize="characters" style={styles.input} placeholder="07AABCU9603R1ZM" placeholderTextColor={COLORS.muted} />
              <Text style={styles.label}>PAN Number *</Text>
              <TextInput value={pan} onChangeText={setPan} autoCapitalize="characters" style={styles.input} placeholder="AABCU9603R" placeholderTextColor={COLORS.muted} />
              <Text style={styles.label}>FSSAI License (optional)</Text>
              <TextInput value={fssai} onChangeText={setFssai} style={styles.input} placeholder="14-digit FSSAI" placeholderTextColor={COLORS.muted} />
            </>
          )}

          {activeStep === 3 && (
            <>
              <Text style={styles.label}>Account Holder Name</Text>
              <TextInput value={accountName} onChangeText={setAccountName} style={styles.input} />
              <Text style={styles.label}>Account Number *</Text>
              <TextInput value={accountNumber} onChangeText={setAccountNumber} keyboardType="number-pad" style={styles.input} />
              <Text style={styles.label}>IFSC Code *</Text>
              <TextInput value={ifsc} onChangeText={setIfsc} autoCapitalize="characters" style={styles.input} placeholder="HDFC0001234" placeholderTextColor={COLORS.muted} />
              <Text style={styles.label}>Bank Name</Text>
              <TextInput value={bankName} onChangeText={setBankName} style={styles.input} placeholder="HDFC / SBI / ICICI" placeholderTextColor={COLORS.muted} />
            </>
          )}

          {activeStep === 4 && (
            <>
              <View style={styles.rowGap}>
                <View style={{ flex: 1 }}><Text style={styles.label}>Open Time</Text><TextInput value={openTime} onChangeText={setOpenTime} style={styles.input} /></View>
                <View style={{ flex: 1 }}><Text style={styles.label}>Close Time</Text><TextInput value={closeTime} onChangeText={setCloseTime} style={styles.input} /></View>
                <View style={{ flex: 1 }}><Text style={styles.label}>Radius (km)</Text><TextInput value={radiusKm} onChangeText={setRadiusKm} keyboardType="numeric" style={styles.input} /></View>
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.label}>Accept Cash on Delivery (COD)</Text>
                <Switch value={codEnabled} onValueChange={setCodEnabled} trackColor={{ false: COLORS.borderStrong, true: COLORS.brandGreen }} thumbColor={COLORS.white} />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.label}>Allow In-Store Pickup</Text>
                <Switch value={pickupEnabled} onValueChange={setPickupEnabled} trackColor={{ false: COLORS.borderStrong, true: COLORS.brandGreen }} thumbColor={COLORS.white} />
              </View>
            </>
          )}

          {activeStep === 5 && (
            <>
              <View style={styles.switchRow}>
                <Text style={styles.label}>Offer Credit to Trusted Buyers</Text>
                <Switch value={offerCredit} onValueChange={setOfferCredit} trackColor={{ false: COLORS.borderStrong, true: COLORS.brandGreen }} thumbColor={COLORS.white} />
              </View>
              <Text style={styles.label}>Default Credit Days</Text>
              <TextInput value={creditDays} onChangeText={setCreditDays} keyboardType="numeric" style={styles.input} />
              <Text style={styles.label}>Max Buyer Credit Limit (₹)</Text>
              <TextInput value={maxBuyerLimit} onChangeText={setMaxBuyerLimit} keyboardType="numeric" style={styles.input} />
            </>
          )}

          <PrimaryButton
            label={saving ? 'Saving...' : activeStep < 5 ? 'Save & Next Step' : 'Save Step 5'}
            onPress={handleSaveStep}
            disabled={saving}
          />
        </Card>
      )}

      <PrimaryButton
        label="Submit KYC Application for Approval"
        variant="orange"
        icon="send-outline"
        style={{ marginBottom: 10 }}
        onPress={handleSubmitFinal}
        disabled={saving}
      />
      <PrimaryButton
        label="View Application Status Tracker"
        variant="outline"
        icon="analytics-outline"
        onPress={() => navigation.navigate('RegStatus')}
      />
    </ScreenContainer>
  );
};

// =============================================================================
// 2. APPLICATION STATUS TRACKER — Live parity with RegStatusPage.jsx
// =============================================================================
export const RegStatusFullScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await sellerLiveService.getOnboarding();
      setData(res.data?.data ?? res.data ?? {});
    } catch {
      setData({});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const status = String(data.kyc_status ?? data.profile?.kyc_status ?? 'PENDING').toUpperCase();
  const isApproved = status === 'APPROVED' || data.is_kyc_approved;
  const isRejected = status === 'REJECTED';

  return (
    <ScreenContainer>
      {loading ? (
        <ActivityIndicator color={COLORS.primaryDark} style={{ marginVertical: 30 }} />
      ) : (
        <>
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.h2}>Application Status</Text>
              <Badge label={status} tone={isApproved ? 'green' : isRejected ? 'red' : 'orange'} />
            </View>
            <Text style={[styles.sub, { marginTop: 6 }]}>
              Store: {data.store?.store_name || '-'}
            </Text>
            {data.rejection_reason ? (
              <View style={styles.rejectBox}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.dangerText }}>
                  Rejection Reason: {data.rejection_reason}
                </Text>
              </View>
            ) : null}
          </Card>

          <Card>
            <Text style={styles.h2}>Checklist Progress</Text>
            {STEP_META.map((s) => {
              const done = Boolean(data.steps?.[`step${s.num}`] || data.kycSteps?.[`step${s.num}`]);
              return (
                <View key={s.num} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
                  <Ionicons name={done ? 'checkmark-circle' : 'time-outline'} size={20} color={done ? COLORS.primaryDark : COLORS.orange} />
                  <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: COLORS.text }}>{s.title}</Text>
                  <Badge label={done ? 'Done' : 'Pending'} tone={done ? 'green' : 'orange'} />
                </View>
              );
            })}
          </Card>

          <View style={styles.rowGap}>
            <PrimaryButton label="Edit KYC" style={{ flex: 1 }} onPress={() => navigation.navigate('KycOnboarding')} />
            <PrimaryButton label="Refresh" variant="outline" style={{ flex: 1 }} onPress={load} />
          </View>
        </>
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  h2: { fontSize: 16, fontWeight: '900', color: COLORS.heading },
  sub: { fontSize: 12, color: COLORS.textTertiary },
  track: { height: 8, backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 4, marginTop: 10 },
  fill: { height: 8, backgroundColor: COLORS.brandGreen, borderRadius: 4 },
  stepRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  stepPill: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  stepPillActive: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  stepPillDone: { backgroundColor: COLORS.softGreen, borderColor: COLORS.primaryDark },
  stepNum: { fontSize: 15, fontWeight: '900', color: COLORS.textSecondary },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 6 },
  input: { backgroundColor: COLORS.surfaceSoft, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.lg, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: COLORS.text, marginBottom: 10 },
  rowGap: { flexDirection: 'row', gap: 8 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  rejectBox: { backgroundColor: COLORS.dangerBg, padding: 10, borderRadius: RADIUS.md, marginTop: 10 },
});

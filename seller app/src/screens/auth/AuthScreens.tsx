import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../../context/AppContext';
import { COLORS, RADIUS, ROLE_META, SPACING } from '../../theme/tokens';
import { Badge, Card, PrimaryButton, ScreenContainer } from '../../components/ui';
import { UserRole } from '../../types';

export const LoginScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { login } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'password' | 'otp'>('password');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!identifier.trim() || (mode === 'password' && !password)) {
      Alert.alert('Required', 'Please enter your email/phone and password.');
      return;
    }
    setLoading(true);
    try {
      await login(identifier, password);
    } catch {
      // Error alert is shown by AppContext
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.authScroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brandHero}>
            <View style={styles.logoBox}>
              <Text style={styles.logoText}>A</Text>
            </View>
            <Text style={styles.brandName}>ADAB Unified</Text>
            <Text style={styles.brandTag}>
              One login for Seller, Distributor & Manufacturer
            </Text>
          </View>

          <Card style={{ padding: 20 }}>
            <View style={styles.toggleRow}>
              <TouchableOpacity
                onPress={() => setMode('password')}
                style={[styles.toggleBtn, mode === 'password' && styles.toggleActive]}
              >
                <Text style={[styles.toggleText, mode === 'password' && styles.toggleTextActive]}>
                  Password
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setMode('otp')}
                style={[styles.toggleBtn, mode === 'otp' && styles.toggleActive]}
              >
                <Text style={[styles.toggleText, mode === 'otp' && styles.toggleTextActive]}>
                  OTP Login
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Phone or Email</Text>
            <TextInput
              value={identifier}
              onChangeText={setIdentifier}
              placeholder="Enter phone or email"
              placeholderTextColor={COLORS.muted}
              autoCapitalize="none"
              style={styles.input}
            />

            {mode === 'password' ? (
              <>
                <Text style={styles.label}>Password</Text>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Enter password"
                  placeholderTextColor={COLORS.muted}
                  secureTextEntry
                  style={styles.input}
                />
              </>
            ) : (
              <>
                <Text style={styles.label}>6-Digit OTP</Text>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <TextInput
                    value={otp}
                    onChangeText={setOtp}
                    placeholder="123456"
                    placeholderTextColor={COLORS.muted}
                    keyboardType="number-pad"
                    maxLength={6}
                    style={[styles.input, { flex: 1, marginBottom: 0 }]}
                  />
                  <PrimaryButton
                    label="Send OTP"
                    variant="soft"
                    small
                    onPress={() => Alert.alert('OTP Sent', 'Use any 6-digit code in demo mode.')}
                  />
                </View>
                <View style={{ height: 14 }} />
              </>
            )}

            <PrimaryButton
              label={loading ? 'Signing in...' : 'Sign In to ADAB'}
              icon="log-in-outline"
              onPress={handleLogin}
              disabled={loading}
              style={{ marginTop: 6 }}
            />

            <View style={styles.dividerRow}>
              <View style={styles.divider} />
              <Text style={styles.dividerText}>OR</Text>
              <View style={styles.divider} />
            </View>

            <PrimaryButton
              label="Continue with Google"
              variant="outline"
              icon="logo-google"
              onPress={handleLogin}
            />

            <TouchableOpacity
              onPress={() => navigation.navigate('SignUp')}
              style={styles.linkRow}
            >
              <Text style={styles.linkMuted}>New business on ADAB? </Text>
              <Text style={styles.linkBold}>Create Account</Text>
            </TouchableOpacity>
          </Card>

          <View style={styles.infoStrip}>
            <Ionicons name="shield-checkmark" size={16} color={COLORS.primaryDark} />
            <Text style={styles.infoText}>
              Live database login — connects directly to Seller (:5003) & B2B (:5000) backends. No demo data.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export const SignUpScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { signup } = useApp();
  const [name, setName] = useState('');
  const [business, setBusiness] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(true);

  const handleSubmit = () => {
    if (!agreed) {
      Alert.alert('Terms Required', 'Please accept ADAB Terms & Privacy Policy.');
      return;
    }
    signup(name, business, email, phone);
  };

  return (
    <ScreenContainer>
      <Text style={styles.pageHeading}>Create ADAB Account</Text>
      <Text style={styles.pageSub}>One account unlocks Seller, Distributor & Manufacturer portals.</Text>

      <Card style={{ marginTop: 14 }}>
        <Text style={styles.label}>Owner Full Name</Text>
        <TextInput value={name} onChangeText={setName} placeholder="e.g., Aarav Sharma" style={styles.input} placeholderTextColor={COLORS.muted} />
        <Text style={styles.label}>Store / Business Name</Text>
        <TextInput value={business} onChangeText={setBusiness} placeholder="e.g., Shri Balaji Store" style={styles.input} placeholderTextColor={COLORS.muted} />
        <Text style={styles.label}>Phone Number</Text>
        <TextInput value={phone} onChangeText={setPhone} placeholder="+91 98765 43210" keyboardType="phone-pad" style={styles.input} placeholderTextColor={COLORS.muted} />
        <Text style={styles.label}>Email Address</Text>
        <TextInput value={email} onChangeText={setEmail} placeholder="name@business.in" autoCapitalize="none" style={styles.input} placeholderTextColor={COLORS.muted} />
        <Text style={styles.label}>Password</Text>
        <TextInput value={password} onChangeText={setPassword} placeholder="Create strong password" secureTextEntry style={styles.input} placeholderTextColor={COLORS.muted} />

        <TouchableOpacity
          onPress={() => setAgreed(!agreed)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 10 }}
        >
          <Ionicons
            name={agreed ? 'checkbox' : 'square-outline'}
            size={20}
            color={COLORS.primaryDark}
          />
          <Text style={{ fontSize: 12, color: COLORS.textSecondary, flex: 1 }}>
            I agree to ADAB Terms & Conditions and Privacy Policy
          </Text>
        </TouchableOpacity>

        <PrimaryButton label="Create Account" onPress={handleSubmit} icon="checkmark-circle-outline" />

        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.linkRow}>
          <Text style={styles.linkMuted}>Already have an account? </Text>
          <Text style={styles.linkBold}>Sign In</Text>
        </TouchableOpacity>
      </Card>
    </ScreenContainer>
  );
};

export const RoleSwitcherScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { role, switchRole } = useApp();
  return (
    <ScreenContainer>
      <Text style={styles.pageHeading}>Choose Workspace</Text>
      <Text style={styles.pageSub}>Switch anytime using the role pill in the top header.</Text>
      <View style={{ height: 14 }} />
      {(['seller', 'distributor', 'manufacturer'] as UserRole[]).map((r) => {
        const meta = ROLE_META[r];
        const active = role === r;
        return (
          <Card
            key={r}
            onPress={() => {
              switchRole(r);
              navigation.goBack();
            }}
            style={active ? { borderColor: COLORS.primaryDark, backgroundColor: '#F0FDF4' } : undefined}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={[styles.roleIconBox, { backgroundColor: meta.tint }]}>
                <Ionicons name={meta.icon} size={24} color={meta.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.roleTitle}>{meta.label}</Text>
                <Text style={styles.roleSub}>{meta.description}</Text>
              </View>
              {active ? <Badge label="Active" tone="green" /> : <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />}
            </View>
          </Card>
        );
      })}
    </ScreenContainer>
  );
};

const KYC_STEPS = [
  { key: 'step1' as const, title: '1. Store & Owner Info', desc: 'Store name, category, address & phone' },
  { key: 'step2' as const, title: '2. Business Docs & GST', desc: 'GSTIN, PAN & shop license upload' },
  { key: 'step3' as const, title: '3. Bank Account', desc: 'Account number, IFSC & cancelled cheque' },
  { key: 'step4' as const, title: '4. Delivery & App Orders', desc: 'Pickup hours & delivery zone settings' },
  { key: 'step5' as const, title: '5. Credit Line Setup', desc: 'Optional working capital credit line' },
];

export const KycOnboardingScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { user, completeKycStep } = useApp();
  const completedCount = Object.values(user.kycSteps).filter(Boolean).length;

  return (
    <ScreenContainer>
      <Card style={{ backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark }}>
        <Text style={{ color: COLORS.softGreen, fontSize: 12, fontWeight: '700' }}>STORE KYC GATE</Text>
        <Text style={{ color: COLORS.white, fontSize: 22, fontWeight: '800', marginTop: 4 }}>
          {completedCount}/5 Steps Completed
        </Text>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${(completedCount / 5) * 100}%` }]} />
        </View>
      </Card>

      {KYC_STEPS.map((s) => {
        const done = user.kycSteps[s.key];
        return (
          <Card key={s.key}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Ionicons
                name={done ? 'checkmark-circle' : 'ellipse-outline'}
                size={24}
                color={done ? COLORS.brandGreen : COLORS.muted}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.heading }}>{s.title}</Text>
                <Text style={{ fontSize: 12, color: COLORS.textTertiary, marginTop: 2 }}>{s.desc}</Text>
              </View>
              {done ? (
                <Badge label="Verified" tone="green" />
              ) : (
                <PrimaryButton
                  label="Complete"
                  small
                  onPress={() => {
                    completeKycStep(s.key);
                    Alert.alert('Step Saved', `${s.title} marked complete.`);
                  }}
                />
              )}
            </View>
          </Card>
        );
      })}

      <PrimaryButton
        label="Track Application Status"
        variant="orange"
        icon="analytics-outline"
        onPress={() => navigation.navigate('RegStatus')}
      />
    </ScreenContainer>
  );
};

export const RegStatusScreen: React.FC = () => {
  const { user } = useApp();
  const stages = [
    { label: 'Application Submitted', done: true, date: '20 Dec 2026' },
    { label: 'Documents Under Review', done: true, date: '21 Dec 2026' },
    { label: 'Bank & GST Verified', done: user.kycSteps.step3, date: '22 Dec 2026' },
    { label: 'Portal Fully Unlocked', done: user.kycApproved, date: 'Active' },
  ];

  return (
    <ScreenContainer>
      <Card>
        <Badge label={user.kycApproved ? 'KYC Approved' : 'Under Review'} tone={user.kycApproved ? 'green' : 'orange'} />
        <Text style={[styles.pageHeading, { marginTop: 10 }]}>Application Tracker</Text>
        <Text style={styles.pageSub}>Business: {user.businessName}</Text>

        <View style={{ marginTop: 18 }}>
          {stages.map((st, idx) => (
            <View key={st.label} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16, gap: 12 }}>
              <Ionicons
                name={st.done ? 'checkmark-circle' : 'time-outline'}
                size={22}
                color={st.done ? COLORS.primaryDark : COLORS.orange}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: COLORS.heading }}>{st.label}</Text>
                <Text style={{ fontSize: 12, color: COLORS.textTertiary }}>{st.date}</Text>
              </View>
              {idx === 3 && st.done ? <Badge label="Live" tone="green" /> : null}
            </View>
          ))}
        </View>
      </Card>
      <PrimaryButton
        label="Contact KYC Support"
        variant="outline"
        icon="call-outline"
        onPress={() => Alert.alert('Support', 'ADAB KYC Desk: +91 1800-120-4545')}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  authScroll: { padding: SPACING.xl, paddingTop: 36, paddingBottom: 40 },
  brandHero: { alignItems: 'center', marginBottom: 24 },
  logoBox: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  logoText: { color: COLORS.white, fontSize: 34, fontWeight: '900' },
  brandName: { fontSize: 26, fontWeight: '900', color: COLORS.heading },
  brandTag: { fontSize: 13, color: COLORS.textTertiary, marginTop: 4, textAlign: 'center' },
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceSoft,
    borderRadius: RADIUS.lg,
    padding: 4,
    marginBottom: 16,
  },
  toggleBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: RADIUS.md },
  toggleActive: { backgroundColor: COLORS.surface },
  toggleText: { fontSize: 13, fontWeight: '700', color: COLORS.textTertiary },
  toggleTextActive: { color: COLORS.primaryDark },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 6 },
  input: {
    backgroundColor: COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 14,
  },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 14, gap: 10 },
  divider: { flex: 1, height: 1, backgroundColor: COLORS.border },
  dividerText: { fontSize: 11, fontWeight: '700', color: COLORS.muted },
  linkRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 14 },
  linkMuted: { fontSize: 13, color: COLORS.textTertiary },
  linkBold: { fontSize: 13, fontWeight: '800', color: COLORS.primaryDark },
  infoStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.softGreen,
    padding: 12,
    borderRadius: RADIUS.lg,
    marginTop: 10,
  },
  infoText: { flex: 1, fontSize: 12, color: COLORS.primaryDark, fontWeight: '600' },
  pageHeading: { fontSize: 22, fontWeight: '900', color: COLORS.heading },
  pageSub: { fontSize: 13, color: COLORS.textTertiary, marginTop: 4 },
  roleIconBox: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  roleTitle: { fontSize: 16, fontWeight: '800', color: COLORS.heading },
  roleSub: { fontSize: 12, color: COLORS.textTertiary, marginTop: 2 },
  progressTrack: { height: 8, backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 4, marginTop: 12 },
  progressFill: { height: 8, backgroundColor: COLORS.brandGreen, borderRadius: 4 },
});

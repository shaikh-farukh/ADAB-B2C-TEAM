import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Lock, Mail } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { AuthAPI } from '../services/api';
import { getOrCreateSessionToken } from '../services/storage';
import { COLORS, FONTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';

/**
 * Live Login Screen wired to POST /api/v1/auth/login (PostgreSQL sessions + cart merge)
 */
export default function LoginShellScreen({ onSuccess, onContinueGuest }) {
  const { loginSuccess, showToast } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const sessionToken = await getOrCreateSessionToken();
      const res = await AuthAPI.login({
        email: cleanEmail,
        password,
        session_token: sessionToken,
      });

      if (res?.success && res?.user) {
        await loginSuccess(res.user, res.token);
        if (onSuccess) onSuccess();
      } else {
        setError(res?.message || 'Unable to sign in.');
      }
    } catch (err) {
      setError(err.message || 'Sign in failed.');
      showToast(err.message || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <View style={styles.card}>
        <Text style={styles.title}>Sign in to ADAB</Text>
        <Text style={styles.subtitle}>
          Sync your neighbourhood cart, active orders, and notifications from PostgreSQL.
        </Text>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Email</Text>
          <View style={styles.inputBox}>
            <Mail size={16} color={COLORS.text.subtle} />
            <TextInput
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="customer@gmail.com"
              placeholderTextColor={COLORS.text.placeholder}
              style={styles.input}
            />
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Password</Text>
          <View style={styles.inputBox}>
            <Lock size={16} color={COLORS.text.subtle} />
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Enter password"
              placeholderTextColor={COLORS.text.placeholder}
              style={styles.input}
              onSubmitEditing={handleLogin}
            />
          </View>
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <Pressable
          onPress={handleLogin}
          disabled={loading}
          style={({ pressed }) => [
            styles.submitBtn,
            loading && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          {loading ? (
            <ActivityIndicator size="small" color={COLORS.text.inverse} />
          ) : (
            <Text style={styles.submitText}>Sign In</Text>
          )}
        </Pressable>

        <Pressable onPress={onContinueGuest} style={styles.guestBtn}>
          <Text style={styles.guestText}>Continue as Guest</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: LAYOUT.pagePaddingX,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 20,
    gap: 12,
    ...SHADOWS.card,
  },
  title: {
    fontFamily: FONTS.extrabold,
    fontSize: 20,
    color: COLORS.text.main,
  },
  subtitle: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.muted,
    lineHeight: 19,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.main,
  },
  inputBox: {
    minHeight: 44,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface.card,
  },
  input: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 14,
    color: COLORS.text.main,
  },
  errorText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.semantic.danger,
  },
  submitBtn: {
    minHeight: 44,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[700],
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  disabled: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.9,
  },
  submitText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text.inverse,
  },
  guestBtn: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.brand[700],
  },
});

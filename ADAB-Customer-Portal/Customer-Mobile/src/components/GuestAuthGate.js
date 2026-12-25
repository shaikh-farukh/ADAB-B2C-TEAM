import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, Lock, ShieldCheck } from 'lucide-react-native';
import { COLORS, FONTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';

/**
 * Reusable GuestAuthGate (100% Web Parity with GuestAuthGate.jsx)
 */
export default function GuestAuthGate({
  title = 'Sign in to continue',
  subtitle = 'Log in or create your ADAB account to access this section.',
  features = [],
  onLogin,
  onSignUp,
  onContinueBrowsing,
}) {
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.card}>
        <View style={styles.iconCircle}>
          <Lock size={24} color={COLORS.brand[700]} />
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>

        {features.length > 0 ? (
          <View style={styles.featuresList}>
            {features.map((f, idx) => (
              <View key={idx} style={styles.featureRow}>
                <CheckCircle2 size={15} color={COLORS.brand[600]} />
                <Text style={styles.featureText}>{f}</Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.featuresList}>
            <View style={styles.featureRow}>
              <ShieldCheck size={15} color={COLORS.brand[600]} />
              <Text style={styles.featureText}>
                Fast, secure sync across mobile &amp; web
              </Text>
            </View>
          </View>
        )}

        <Pressable
          onPress={onLogin}
          style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
        >
          <Text style={styles.primaryBtnText}>Sign In</Text>
        </Pressable>

        {onSignUp ? (
          <Pressable
            onPress={onSignUp}
            style={({ pressed }) => [
              styles.secondaryBtn,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.secondaryBtnText}>Create Account</Text>
          </Pressable>
        ) : null}

        {onContinueBrowsing ? (
          <Pressable onPress={onContinueBrowsing} style={styles.ghostBtn}>
            <Text style={styles.ghostBtnText}>Continue Browsing</Text>
          </Pressable>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: COLORS.surface.bg,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingVertical: 24,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 22,
    alignItems: 'center',
    gap: 10,
    ...SHADOWS.card,
  },
  iconCircle: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: COLORS.brand[50],
    borderWidth: 1,
    borderColor: COLORS.brand[200],
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontFamily: FONTS.extrabold,
    fontSize: 19,
    color: COLORS.text.main,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.muted,
    textAlign: 'center',
    lineHeight: 19,
  },
  featuresList: {
    width: '100%',
    backgroundColor: COLORS.surface.subtle,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 12,
    gap: 8,
    marginVertical: 6,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  featureText: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.main,
  },
  primaryBtn: {
    width: '100%',
    minHeight: 46,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[700],
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text.inverse,
  },
  secondaryBtn: {
    width: '100%',
    minHeight: 44,
    borderRadius: RADII.control,
    borderWidth: 1.5,
    borderColor: COLORS.brand[700],
    backgroundColor: COLORS.surface.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.brand[700],
  },
  ghostBtn: {
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.subtle,
  },
  pressed: {
    opacity: 0.9,
  },
});

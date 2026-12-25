import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Layers } from 'lucide-react-native';
import { COLORS, FONTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';

/**
 * Clean plug-in slot for screens queued in Sprints 1–3,
 * already mounted inside the AppShell (header, BottomNav, FloatingCartBar, Toast).
 */
export default function ShellPlaceholderScreen({
  title,
  subtitle,
  routeParams,
  onBackHome,
}) {
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.iconBox}>
          <Layers size={24} color={COLORS.brand[700]} />
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
        {routeParams?.q ? (
          <View style={styles.queryPill}>
            <Text style={styles.queryText}>Search query: "{routeParams.q}"</Text>
          </View>
        ) : null}
        <Pressable
          onPress={onBackHome}
          style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
        >
          <Text style={styles.btnText}>Back to Home</Text>
        </Pressable>
      </View>
    </View>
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
    padding: 24,
    alignItems: 'center',
    gap: 10,
    ...SHADOWS.card,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.brand[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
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
  queryPill: {
    backgroundColor: COLORS.brand[50],
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  queryText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.brand[800],
  },
  btn: {
    marginTop: 6,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[700],
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text.inverse,
  },
  pressed: {
    opacity: 0.9,
  },
});

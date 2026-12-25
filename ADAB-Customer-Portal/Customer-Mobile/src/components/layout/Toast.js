import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, FONTS, SHADOWS } from '../../theme/tokens';

/**
 * Global Toast Pill (DESIGN.md z-100, surface brand-900 #14532D)
 */
export default function Toast({ message }) {
  const insets = useSafeAreaInsets();

  if (!message) return null;

  return (
    <View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[
        styles.container,
        { bottom: 146 + Math.max(insets.bottom - 6, 0) },
      ]}
    >
      <View style={styles.pill}>
        <Text style={styles.text}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 20,
    right: 20,
    zIndex: 100,
    alignItems: 'center',
  },
  pill: {
    backgroundColor: COLORS.brand[900],
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    maxWidth: 420,
    ...SHADOWS.toast,
  },
  text: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.inverse,
    textAlign: 'center',
  },
});

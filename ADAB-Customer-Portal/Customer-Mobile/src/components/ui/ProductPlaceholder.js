import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Package } from 'lucide-react-native';
import { COLORS, FONTS, RADII } from '../../theme/tokens';

/**
 * Neutral branded fallback when product image is missing or fails to load (zero stock photos).
 */
export default function ProductPlaceholder({ label = '' }) {
  const initial = String(label || 'A').trim().charAt(0).toUpperCase();
  return (
    <View style={styles.box}>
      <Package size={24} color={COLORS.brand[600]} strokeWidth={1.8} />
      {initial ? <Text style={styles.initial}>{initial}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: '100%',
    height: '100%',
    borderRadius: RADII.control,
    backgroundColor: COLORS.surface.subtle,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  initial: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.text.placeholder,
  },
});

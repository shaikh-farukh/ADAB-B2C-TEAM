import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, FONTS, RADII } from '../../theme/tokens';

const TONE_MAP = {
  brand: { bg: COLORS.brand[700], text: COLORS.text.inverse },
  accent: { bg: COLORS.accent[500], text: COLORS.text.inverse },
  dark: { bg: COLORS.text.main, text: COLORS.text.inverse },
  warning: { bg: COLORS.semantic.warningBg, text: COLORS.semantic.warning },
  softBrand: { bg: COLORS.brand[50], text: COLORS.brand[700] },
};

export default function Badge({ tone = 'brand', children, style }) {
  const palette = TONE_MAP[tone] || TONE_MAP.brand;
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }, style]}>
      <Text style={[styles.text, { color: palette.text }]} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADII.badge,
    alignSelf: 'flex-start',
  },
  text: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
});

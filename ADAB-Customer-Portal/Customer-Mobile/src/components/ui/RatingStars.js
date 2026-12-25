import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Star } from 'lucide-react-native';
import { COLORS, FONTS, RADII } from '../../theme/tokens';

/**
 * Honest Rating Pill (DESIGN.md):
 * Completely hidden when reviewCount === 0 (never shows fake 4.5 or 5.0 (0)).
 */
export default function RatingStars({ rating, count = 0, showCount = false }) {
  const reviewCount = Number(count || 0);
  const numericRating = Number(rating || 0);

  if (reviewCount <= 0 || numericRating <= 0) {
    return null;
  }

  return (
    <View style={styles.pill}>
      <Star
        size={11}
        color={COLORS.semantic.amber500}
        fill={COLORS.semantic.amber400}
      />
      <Text style={styles.ratingText}>{numericRating.toFixed(1)}</Text>
      {showCount ? (
        <Text style={styles.countText}>({reviewCount})</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.semantic.amber50,
    borderWidth: 1,
    borderColor: COLORS.semantic.amber200,
    alignSelf: 'flex-start',
  },
  ratingText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.semantic.warning,
    fontVariant: ['tabular-nums'],
  },
  countText: {
    fontFamily: FONTS.medium,
    fontSize: 10,
    color: COLORS.text.subtle,
    fontVariant: ['tabular-nums'],
  },
});

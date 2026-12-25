import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ShoppingCart } from 'lucide-react-native';
import { formatPrice } from '../../constants/branding';
import { COLORS, FONTS, GRADIENTS, LAYOUT, RADII, SHADOWS } from '../../theme/tokens';

/**
 * Floating Cart Icon (Bottom-Right FAB)
 * - Completely hidden when cart is empty (`itemCount <= 0`) or on Cart / Checkout / OrderSuccess / Auth screens.
 * - Shows a compact circular emerald Cart icon with an orange item count badge in the bottom-right corner
 *   above the 4-tab BottomNav as soon as at least 1 item is in the cart.
 */
export default function FloatingCartBar({
  itemCount = 0,
  totalPrice = 0,
  abovePdp = false,
  hidden = false,
  onOpenCart,
}) {
  const insets = useSafeAreaInsets();

  if (hidden || itemCount <= 0) {
    return null;
  }

  const bottomOffset =
    (abovePdp ? LAYOUT.floatingCartAbovePdpBottom : LAYOUT.floatingCartBottom + 6) +
    Math.max(insets.bottom - 6, 0);

  return (
    <Pressable
      onPress={onOpenCart}
      accessibilityRole="button"
      accessibilityLabel={`Open Cart: ${itemCount} items, ${formatPrice(totalPrice)}`}
      style={({ pressed }) => [
        styles.wrapper,
        { bottom: bottomOffset },
        pressed && styles.pressed,
      ]}
    >
      <LinearGradient
        colors={GRADIENTS.floatingCart}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.fabCircle}
      >
        <ShoppingCart size={23} color={COLORS.text.inverse} strokeWidth={2.2} />
      </LinearGradient>

      <View style={styles.countBadge}>
        <Text style={styles.countBadgeText}>
          {itemCount > 99 ? '99+' : itemCount}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    right: 16,
    zIndex: 49,
    borderRadius: RADII.pill,
    ...SHADOWS.floatingBar,
  },
  pressed: {
    opacity: 0.92,
    transform: [{ scale: 0.95 }],
  },
  fabCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.brand[500],
  },
  countBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 5,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.accent[500],
    borderWidth: 2,
    borderColor: COLORS.surface.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.text.inverse,
    fontVariant: ['tabular-nums'],
    lineHeight: 12,
  },
});

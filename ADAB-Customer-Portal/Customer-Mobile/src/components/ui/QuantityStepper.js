import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Minus, Plus } from 'lucide-react-native';
import { COLORS, FONTS, RADII } from '../../theme/tokens';

/**
 * Outlined ADD button that morphs into a solid brand-700 `- qty +` pill (DESIGN.md).
 */
export default function QuantityStepper({
  quantity = 0,
  disabled = false,
  busy = false,
  addLabel = 'ADD',
  onAdd,
  onIncrement,
  onDecrement,
}) {
  if (disabled) {
    return (
      <View style={styles.outBtn}>
        <Text style={styles.outText}>OUT</Text>
      </View>
    );
  }

  if (quantity > 0) {
    return (
      <View style={styles.stepperPill}>
        <Pressable
          onPress={onDecrement}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="Decrease quantity"
          style={({ pressed }) => [
            styles.stepBtn,
            pressed && styles.stepPressed,
          ]}
        >
          <Minus size={13} color={COLORS.text.inverse} strokeWidth={2.6} />
        </Pressable>

        {busy ? (
          <ActivityIndicator
            size="small"
            color={COLORS.text.inverse}
            style={styles.qtySpinner}
          />
        ) : (
          <Text style={styles.qtyText}>{quantity}</Text>
        )}

        <Pressable
          onPress={onIncrement}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="Increase quantity"
          style={({ pressed }) => [
            styles.stepBtn,
            pressed && styles.stepPressed,
          ]}
        >
          <Plus size={13} color={COLORS.text.inverse} strokeWidth={2.6} />
        </Pressable>
      </View>
    );
  }

  return (
    <Pressable
      onPress={onAdd}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel="Add to cart"
      style={({ pressed }) => [styles.addBtn, pressed && styles.addPressed]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={COLORS.brand[700]} />
      ) : (
        <Text style={styles.addText}>{addLabel}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  addBtn: {
    minHeight: 36,
    minWidth: 64,
    paddingHorizontal: 14,
    borderRadius: RADII.control,
    borderWidth: 1.5,
    borderColor: COLORS.brand[700],
    backgroundColor: COLORS.surface.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPressed: {
    backgroundColor: COLORS.brand[50],
  },
  addText: {
    fontFamily: FONTS.extrabold,
    fontSize: 12,
    color: COLORS.brand[700],
    letterSpacing: 0.3,
  },
  stepperPill: {
    minHeight: 36,
    height: 36,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[700],
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  stepBtn: {
    width: 28,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPressed: {
    backgroundColor: COLORS.brand[800],
  },
  qtyText: {
    minWidth: 20,
    textAlign: 'center',
    fontFamily: FONTS.extrabold,
    fontSize: 12,
    color: COLORS.text.inverse,
    fontVariant: ['tabular-nums'],
  },
  qtySpinner: {
    minWidth: 20,
  },
  outBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: RADII.control,
    backgroundColor: COLORS.surface.subtle,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.text.placeholder,
  },
});

import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../theme/tokens';

export const formatINR = (amount: number) =>
  `₹${Math.round(amount).toLocaleString('en-IN')}`;

export const Card: React.FC<{ children: React.ReactNode; style?: ViewStyle; onPress?: () => void }> = ({
  children,
  style,
  onPress,
}) => {
  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={[styles.card, style]}>
        {children}
      </TouchableOpacity>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
};

export const SectionHeader: React.FC<{
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, actionLabel, onAction }) => (
  <View style={styles.sectionHeader}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {actionLabel && onAction ? (
      <TouchableOpacity onPress={onAction}>
        <Text style={styles.sectionAction}>{actionLabel}</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

export const Badge: React.FC<{
  label: string;
  tone?: 'green' | 'orange' | 'red' | 'blue' | 'gray' | 'purple';
}> = ({ label, tone = 'green' }) => {
  const palette = {
    green: { bg: COLORS.softGreen, text: COLORS.primaryDark },
    orange: { bg: COLORS.softOrange, text: '#C2410C' },
    red: { bg: COLORS.dangerBg, text: COLORS.dangerText },
    blue: { bg: COLORS.infoBg, text: COLORS.infoText },
    gray: { bg: COLORS.surfaceSoft, text: COLORS.textSecondary },
    purple: { bg: COLORS.aiSoft, text: COLORS.aiStart },
  }[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.badgeText, { color: palette.text }]}>{label}</Text>
    </View>
  );
};

export const PrimaryButton: React.FC<{
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'orange' | 'soft' | 'danger' | 'outline';
  icon?: keyof typeof Ionicons.glyphMap;
  small?: boolean;
  style?: ViewStyle;
  disabled?: boolean;
}> = ({ label, onPress, variant = 'primary', icon, small, style, disabled }) => {
  const bgMap = {
    primary: COLORS.primaryDark,
    orange: COLORS.orange,
    soft: COLORS.surfaceSoft,
    danger: COLORS.dangerBg,
    outline: COLORS.surface,
  };
  const fgMap = {
    primary: COLORS.white,
    orange: COLORS.white,
    soft: COLORS.text,
    danger: COLORS.dangerText,
    outline: COLORS.primaryDark,
  };
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.btn,
        small && styles.btnSmall,
        { backgroundColor: bgMap[variant] },
        variant === 'outline' && { borderWidth: 1, borderColor: COLORS.primaryDark },
        disabled && { opacity: 0.5 },
        style,
      ]}
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={small ? 14 : 18}
          color={fgMap[variant]}
          style={{ marginRight: 6 }}
        />
      ) : null}
      <Text style={[styles.btnText, small && styles.btnTextSmall, { color: fgMap[variant] }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
};

export const SearchBar: React.FC<{
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  onRightIcon?: () => void;
  rightIcon?: keyof typeof Ionicons.glyphMap;
}> = ({ value, onChangeText, placeholder = 'Search...', onRightIcon, rightIcon }) => (
  <View style={styles.searchWrap}>
    <Ionicons name="search-outline" size={18} color={COLORS.textTertiary} />
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={COLORS.muted}
      style={styles.searchInput}
    />
    {value ? (
      <TouchableOpacity onPress={() => onChangeText('')}>
        <Ionicons name="close-circle" size={18} color={COLORS.muted} />
      </TouchableOpacity>
    ) : rightIcon && onRightIcon ? (
      <TouchableOpacity onPress={onRightIcon}>
        <Ionicons name={rightIcon} size={20} color={COLORS.primaryDark} />
      </TouchableOpacity>
    ) : null}
  </View>
);

export const ChipRow: React.FC<{
  items: string[];
  active: string;
  onSelect: (item: string) => void;
}> = ({ items, active, onSelect }) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    contentContainerStyle={styles.chipRow}
  >
    {items.map((item) => {
      const selected = item === active;
      return (
        <TouchableOpacity
          key={item}
          activeOpacity={0.8}
          onPress={() => onSelect(item)}
          style={[styles.chip, selected && styles.chipActive]}
        >
          <Text style={[styles.chipText, selected && styles.chipTextActive]}>{item}</Text>
        </TouchableOpacity>
      );
    })}
  </ScrollView>
);

export const QuickTile: React.FC<{
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  tint?: string;
  color?: string;
  onPress: () => void;
}> = ({ label, icon, tint = COLORS.softGreen, color = COLORS.primaryDark, onPress }) => (
  <TouchableOpacity activeOpacity={0.82} onPress={onPress} style={styles.quickTile}>
    <View style={[styles.quickIcon, { backgroundColor: tint }]}>
      <Ionicons name={icon} size={22} color={color} />
    </View>
    <Text style={styles.quickLabel} numberOfLines={2}>
      {label}
    </Text>
  </TouchableOpacity>
);

export const KpiCard: React.FC<{
  label: string;
  value: string;
  sub?: string;
  accent?: string;
}> = ({ label, value, sub, accent = COLORS.primaryDark }) => (
  <View style={styles.kpiCard}>
    <Text style={styles.kpiLabel}>{label}</Text>
    <Text style={[styles.kpiValue, { color: accent }]}>{value}</Text>
    {sub ? <Text style={styles.kpiSub}>{sub}</Text> : null}
  </View>
);

export const EmptyState: React.FC<{
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon, title, subtitle, actionLabel, onAction }) => (
  <View style={styles.emptyWrap}>
    <View style={styles.emptyIcon}>
      <Ionicons name={icon} size={30} color={COLORS.primaryDark} />
    </View>
    <Text style={styles.emptyTitle}>{title}</Text>
    {subtitle ? <Text style={styles.emptySub}>{subtitle}</Text> : null}
    {actionLabel && onAction ? (
      <PrimaryButton label={actionLabel} onPress={onAction} small style={{ marginTop: 12 }} />
    ) : null}
  </View>
);

export const ScreenContainer: React.FC<{
  children: React.ReactNode;
  scroll?: boolean;
  padding?: number;
}> = ({ children, scroll = true, padding = SPACING.lg }) => {
  if (!scroll) {
    return <View style={[styles.screen, { padding }]}>{children}</View>;
  }
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ padding, paddingBottom: 100 }}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
};

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.heading,
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: RADIUS.lg,
  },
  btnSmall: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: RADIUS.md,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  btnTextSmall: {
    fontSize: 12,
    fontWeight: '700',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: SPACING.md,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
  },
  chipRow: {
    paddingVertical: 4,
    gap: 8,
    marginBottom: SPACING.md,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.softGreen,
    borderColor: COLORS.primaryDark,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '800',
  },
  quickTile: {
    width: '23%',
    alignItems: 'center',
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  quickIcon: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  quickLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
  },
  kpiCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    ...SHADOWS.card,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textTertiary,
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 4,
  },
  kpiSub: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.brandGreen,
    marginTop: 2,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.heading,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.textTertiary,
    textAlign: 'center',
    marginTop: 4,
  },
});

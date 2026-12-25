import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, LayoutGrid, Store, User } from 'lucide-react-native';
import { COLORS, FONTS, RADII } from '../../theme/tokens';

export const MOBILE_TABS = [
  {
    id: 'Home',
    label: 'Home',
    Icon: Home,
    match: (route) => route === 'Home' || route === 'Login' || route === 'SignUp',
  },
  {
    id: 'Categories',
    label: 'Categories',
    Icon: LayoutGrid,
    match: (route) => route === 'Categories' || route === 'Browse',
  },
  {
    id: 'Shops',
    label: 'Shops',
    Icon: Store,
    match: (route) => route === 'Shops' || route === 'Stores',
  },
  {
    id: 'Account',
    label: 'Account',
    Icon: User,
    match: (route) =>
      route === 'Account' ||
      route === 'Wallet' ||
      route === 'Orders' ||
      route === 'OrderHistory' ||
      route === 'Track',
  },
];

/**
 * 4-Tab Bottom Navigation
 * - Home, Categories, Shops, Account (with unread badge). Orders lives inside Account.
 */
export default function BottomNav({
  activeRoute = 'Home',
  unreadNotifications = 0,
  onNavigateTab,
}) {
  const insets = useSafeAreaInsets();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.container,
        { paddingBottom: Math.max(insets.bottom, 6) },
      ]}
    >
      <View style={styles.grid}>
        {MOBILE_TABS.map(({ id, label, Icon, match }) => {
          const isActive = match(activeRoute);
          return (
            <Pressable
              key={id}
              onPress={() => onNavigateTab(id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={label}
              style={styles.tabBtn}
            >
              <View style={[styles.iconPill, isActive && styles.iconPillActive]}>
                <Icon
                  size={20}
                  color={isActive ? COLORS.brand[700] : COLORS.text.subtle}
                  strokeWidth={isActive ? 2.4 : 2}
                />
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  isActive ? styles.labelActive : styles.labelInactive,
                ]}
              >
                {label}
              </Text>

              {id === 'Account' && unreadNotifications > 0 && (
                <View
                  accessibilityLabel={`${unreadNotifications} unread notifications`}
                  style={styles.notifBadge}
                >
                  <Text style={styles.notifBadgeText}>
                    {unreadNotifications > 99 ? '99+' : unreadNotifications}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 50,
    backgroundColor: COLORS.glass.bottomNavBg,
    borderTopWidth: 1,
    borderTopColor: COLORS.glass.bottomNavBorder,
    paddingTop: 4,
    paddingHorizontal: 4,
  },
  grid: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  tabBtn: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 2,
    position: 'relative',
  },
  iconPill: {
    width: 40,
    height: 24,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: COLORS.brand[50],
  },
  label: {
    fontSize: 10,
    lineHeight: 12,
  },
  labelActive: {
    fontFamily: FONTS.bold,
    color: COLORS.brand[700],
  },
  labelInactive: {
    fontFamily: FONTS.medium,
    color: COLORS.text.subtle,
  },
  notifBadge: {
    position: 'absolute',
    top: 2,
    right: '16%',
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.accent[500],
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    color: COLORS.text.inverse,
    fontVariant: ['tabular-nums'],
  },
});

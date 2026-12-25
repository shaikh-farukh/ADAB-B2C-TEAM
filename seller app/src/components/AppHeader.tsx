import React, { useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useApp } from '../context/AppContext';
import { COLORS, RADIUS, ROLE_META, SHADOWS, SPACING } from '../theme/tokens';
import { UserRole } from '../types';

export const RoleSwitcherModal: React.FC<{
  visible: boolean;
  onClose: () => void;
}> = ({ visible, onClose }) => {
  const { role, switchRole, user } = useApp();

  const handlePick = (r: UserRole) => {
    switchRole(r);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity activeOpacity={1} onPress={onClose} style={styles.backdrop}>
        <TouchableOpacity activeOpacity={1} style={styles.sheet}>
          <View style={styles.handle} />
          <Text style={styles.sheetTitle}>Switch Portal Workspace</Text>
          <Text style={styles.sheetSub}>
            Single login for {user.businessName}. Tap any portal to switch instantly.
          </Text>

          {(['seller', 'distributor', 'manufacturer'] as UserRole[]).map((r) => {
            const meta = ROLE_META[r];
            const active = r === role;
            return (
              <TouchableOpacity
                key={r}
                activeOpacity={0.85}
                onPress={() => handlePick(r)}
                style={[styles.roleCard, active && styles.roleCardActive]}
              >
                <View style={[styles.roleIcon, { backgroundColor: meta.tint }]}>
                  <Ionicons name={meta.icon} size={22} color={meta.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.roleTitle}>{meta.label}</Text>
                  <Text style={styles.roleDesc}>{meta.description}</Text>
                </View>
                {active ? (
                  <Ionicons name="checkmark-circle" size={24} color={COLORS.primaryDark} />
                ) : (
                  <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
                )}
              </TouchableOpacity>
            );
          })}
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};

export const AppHeader: React.FC<{ title?: string }> = ({ title }) => {
  const navigation = useNavigation<any>();
  const { role, user, notifications, isDemoMode } = useApp();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const unread = notifications.filter((n) => !n.read).length;
  const meta = ROLE_META[role];

  return (
    <>
      <View style={styles.header}>
        <View style={styles.left}>
          <View style={styles.brandMark}>
            <Text style={styles.brandLetter}>A</Text>
          </View>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.appTitle}>{title || `ADAB ${meta.short}`}</Text>
              {isDemoMode ? (
                <View style={styles.demoChip}>
                  <Text style={styles.demoText}>DEMO</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.subTitle} numberOfLines={1}>
              {user.businessName}
            </Text>
          </View>
        </View>

        <View style={styles.right}>
          <TouchableOpacity
            onPress={() => setSwitcherOpen(true)}
            style={styles.rolePill}
            activeOpacity={0.85}
          >
            <Ionicons name={meta.icon} size={14} color={COLORS.primaryDark} />
            <Text style={styles.rolePillText}>{meta.short}</Text>
            <Ionicons name="chevron-down" size={13} color={COLORS.primaryDark} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('AIRecommendations')}
            style={styles.aiBtn}
          >
            <Ionicons name="sparkles" size={14} color={COLORS.amberStar} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('Notifications')}
            style={styles.iconBtn}
          >
            <Ionicons name="notifications-outline" size={20} color={COLORS.text} />
            {unread > 0 ? <View style={styles.dot} /> : null}
          </TouchableOpacity>
        </View>
      </View>

      <RoleSwitcherModal visible={switcherOpen} onClose={() => setSwitcherOpen(false)} />
    </>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  left: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLetter: { color: COLORS.white, fontSize: 18, fontWeight: '900' },
  appTitle: { fontSize: 15, fontWeight: '800', color: COLORS.heading },
  subTitle: { fontSize: 11, color: COLORS.textTertiary, maxWidth: 120 },
  demoChip: {
    backgroundColor: COLORS.softOrange,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  demoText: { fontSize: 9, fontWeight: '800', color: '#C2410C' },
  right: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.softGreen,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  rolePillText: { fontSize: 11, fontWeight: '800', color: COLORS.primaryDark },
  aiBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.aiStart,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: 6,
    right: 7,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.orange,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17,24,39,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: SPACING.xl,
    paddingBottom: 34,
    ...SHADOWS.floating,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.borderStrong,
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: COLORS.heading },
  sheetSub: { fontSize: 13, color: COLORS.textTertiary, marginTop: 4, marginBottom: 16 },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
    backgroundColor: COLORS.surface,
  },
  roleCardActive: {
    borderColor: COLORS.primaryDark,
    backgroundColor: '#F0FDF4',
  },
  roleIcon: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleTitle: { fontSize: 15, fontWeight: '800', color: COLORS.heading },
  roleDesc: { fontSize: 12, color: COLORS.textTertiary, marginTop: 2 },
});

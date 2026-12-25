import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  BadgeCheck,
  CheckCircle2,
  Clock,
  Database,
  LogOut,
  MapPin,
  RefreshCw,
  ShoppingBag,
  Star,
  Store,
  User,
  Zap,
} from 'lucide-react-native';
import { DELIVERY_ETA, formatPrice, getStoreInitials } from '../constants/branding';
import { useApp } from '../context/AppContext';
import { COLORS, FONTS, GRADIENTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';

export default function ShellHomeScreen({ navigation }) {
  const {
    backendStatus,
    checkBackendHealth,
    currentUser,
    selectedAddress,
    guestLocation,
    nearbyStores,
    storeCount,
    homeCatalog,
    loadingLocationData,
    totalItemCount,
    grandTotal,
    hasActiveOrder,
    unreadNotifications,
    points,
    refreshCart,
    refreshLocationCatalog,
    showToast,
    logout,
  } = useApp();

  const [refreshing, setRefreshing] = useState(false);

  const activeLoc = selectedAddress || guestLocation;
  const activeLocationLabel = activeLoc?.city
    ? `${activeLoc.city}${activeLoc.pincode || activeLoc.zip ? ` (${activeLoc.pincode || activeLoc.zip})` : ''}`
    : 'All serviceable areas';

  const handleRefreshSync = async () => {
    setRefreshing(true);
    const ok = await checkBackendHealth();
    await Promise.all([refreshCart(), refreshLocationCatalog()]);
    setRefreshing(false);
    showToast(
      ok
        ? 'Synced live with Customer-Backend & PostgreSQL'
        : 'Backend unreachable — check Customer-Backend on port 5002'
    );
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.container,
        { paddingBottom: totalItemCount > 0 ? 110 : 32 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero Banner matching DESIGN.md .hero-mesh-emerald & Stitch Home */}
      <LinearGradient
        colors={GRADIENTS.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroCard}
      >
        <View style={styles.etaPill}>
          <Zap size={12} color={COLORS.semantic.amber300} strokeWidth={2.4} />
          <Text style={styles.etaText}>{DELIVERY_ETA} delivery</Text>
        </View>
        <Text style={styles.heroTitle}>
          Fresh from your neighbourhood kirana
        </Text>
        <Text style={styles.heroSubtitle}>
          Showing live shops and catalog for {activeLocationLabel}.
        </Text>
      </LinearGradient>

      {/* Live Backend & Database Status Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleRow}>
            <View
              style={[
                styles.iconCircle,
                backendStatus.connected ? styles.iconCircleOk : styles.iconCircleWarn,
              ]}
            >
              <Database
                size={18}
                color={
                  backendStatus.connected
                    ? COLORS.brand[700]
                    : COLORS.semantic.warning
                }
              />
            </View>
            <View style={styles.cardTitleText}>
              <Text style={styles.cardTitle}>Live Backend & Database</Text>
              <Text style={styles.cardSubtitle}>
                {backendStatus.checking
                  ? 'Checking Customer-Backend...'
                  : backendStatus.connected
                  ? 'PostgreSQL connected via port 5002'
                  : backendStatus.error || 'Disconnected'}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={handleRefreshSync}
            disabled={refreshing || loadingLocationData}
            accessibilityRole="button"
            accessibilityLabel="Refresh live backend sync"
            style={styles.refreshBtn}
          >
            {refreshing || loadingLocationData ? (
              <ActivityIndicator size="small" color={COLORS.brand[700]} />
            ) : (
              <RefreshCw size={16} color={COLORS.brand[700]} />
            )}
          </Pressable>
        </View>

        <View style={styles.metricsGrid}>
          <View style={styles.metricBox}>
            <Store size={16} color={COLORS.brand[700]} />
            <Text style={styles.metricValue}>
              {storeCount === null ? '—' : storeCount}
            </Text>
            <Text style={styles.metricLabel}>Nearby Shops</Text>
          </View>

          <View style={styles.metricBox}>
            <ShoppingBag size={16} color={COLORS.accent[500]} />
            <Text style={styles.metricValue}>
              {homeCatalog.recommended.length}
            </Text>
            <Text style={styles.metricLabel}>Catalog Items</Text>
          </View>

          <View style={styles.metricBox}>
            <CheckCircle2
              size={16}
              color={
                hasActiveOrder ? COLORS.accent[500] : COLORS.brand[600]
              }
            />
            <Text style={styles.metricValue}>
              {currentUser ? unreadNotifications : totalItemCount}
            </Text>
            <Text style={styles.metricLabel}>
              {currentUser
                ? 'Unread Alerts'
                : `Cart (${formatPrice(grandTotal)})`}
            </Text>
          </View>
        </View>
      </View>

      {/* Live Refreshed Neighbourhood Stores Preview (updates on Pincode/Address change) */}
      <View style={styles.card}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionHeading}>
            Nearby Shops ({storeCount === null ? '0' : storeCount})
          </Text>
          <Pressable onPress={() => navigation.navigate('Shops')}>
            <Text style={styles.seeAllText}>View all</Text>
          </Pressable>
        </View>

        {loadingLocationData ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color={COLORS.brand[700]} />
            <Text style={styles.cardSubtitle}>
              Refreshing shops for {activeLocationLabel}...
            </Text>
          </View>
        ) : nearbyStores.length === 0 ? (
          <View style={styles.emptyStoresBox}>
            <Text style={styles.emptyStoresTitle}>
              No shops deliver to {activeLocationLabel} yet
            </Text>
            <Text style={styles.cardSubtitle}>
              Tap the location pill in the header to try another pincode (e.g. 380007 or 382424).
            </Text>
          </View>
        ) : (
          <View style={styles.storesList}>
            {nearbyStores.slice(0, 3).map((store) => {
              const ratingCount = Number(store.ratingCount || 0);
              return (
                <View key={store.id} style={styles.storeRow}>
                  <View style={styles.monogramBadge}>
                    <Text style={styles.monogramText}>
                      {getStoreInitials(store.name)}
                    </Text>
                  </View>
                  <View style={styles.storeInfo}>
                    <View style={styles.storeNameLine}>
                      <Text style={styles.storeName} numberOfLines={1}>
                        {store.name}
                      </Text>
                      <BadgeCheck size={14} color={COLORS.brand[600]} />
                    </View>
                    <View style={styles.storeMetaLine}>
                      <MapPin size={11} color={COLORS.text.subtle} />
                      <Text style={styles.storeMetaText} numberOfLines={1}>
                        {store.city || store.area} · {store.distance}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.storeRight}>
                    {ratingCount > 0 ? (
                      <View style={styles.ratingPill}>
                        <Star
                          size={10}
                          color={COLORS.semantic.amber500}
                          fill={COLORS.semantic.amber400}
                        />
                        <Text style={styles.ratingText}>
                          {Number(store.rating).toFixed(1)}
                        </Text>
                      </View>
                    ) : null}
                    <View style={styles.etaBadge}>
                      <Clock size={10} color={COLORS.semantic.etaText} />
                      <Text style={styles.etaBadgeText}>{DELIVERY_ETA}</Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* Account / Auth Shell Verification Card */}
      <View style={styles.card}>
        <View style={styles.authRow}>
          <View style={styles.authInfo}>
            <View style={styles.avatarCircle}>
              <User size={18} color={COLORS.brand[700]} />
            </View>
            <View style={styles.cardTitleText}>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {currentUser
                  ? currentUser.name || currentUser.full_name || currentUser.email
                  : 'Browsing as Guest'}
              </Text>
              <Text style={styles.cardSubtitle} numberOfLines={1}>
                {currentUser
                  ? `Points: ${points.toLocaleString('en-IN')} · Active orders synced`
                  : 'Sign in to sync saved addresses, orders & alerts'}
              </Text>
            </View>
          </View>

          {currentUser ? (
            <Pressable
              onPress={logout}
              style={({ pressed }) => [
                styles.outlineBtn,
                pressed && styles.pressed,
              ]}
            >
              <LogOut size={14} color={COLORS.semantic.danger} />
              <Text style={styles.logoutText}>Sign Out</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => navigation.navigate('Login')}
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryBtnText}>Sign In</Text>
            </Pressable>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: COLORS.surface.bg,
  },
  container: {
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingTop: 14,
    gap: 14,
  },
  heroCard: {
    borderRadius: RADII.card,
    padding: 18,
    gap: 8,
  },
  etaPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  etaText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.text.inverse,
    fontVariant: ['tabular-nums'],
  },
  heroTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 22,
    lineHeight: 28,
    color: COLORS.text.inverse,
    letterSpacing: -0.4,
  },
  heroSubtitle: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.brand[100],
  },
  card: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 16,
    gap: 12,
    ...SHADOWS.card,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleOk: {
    backgroundColor: COLORS.brand[50],
  },
  iconCircleWarn: {
    backgroundColor: COLORS.semantic.warningBg,
  },
  cardTitleText: {
    flex: 1,
    minWidth: 0,
  },
  cardTitle: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.text.main,
  },
  cardSubtitle: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.subtle,
    marginTop: 1,
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.brand[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  metricBox: {
    flex: 1,
    backgroundColor: COLORS.surface.subtle,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 4,
  },
  metricValue: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.text.main,
    fontVariant: ['tabular-nums'],
  },
  metricLabel: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.text.muted,
    textAlign: 'center',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionHeading: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.text.main,
  },
  seeAllText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[700],
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  emptyStoresBox: {
    padding: 12,
    borderRadius: RADII.control,
    backgroundColor: COLORS.surface.subtle,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    gap: 3,
  },
  emptyStoresTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  storesList: {
    gap: 10,
  },
  storeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: RADII.control,
    backgroundColor: COLORS.surface.subtle,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
  },
  monogramBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.brand[900],
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogramText: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.text.inverse,
  },
  storeInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  storeNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  storeName: {
    flexShrink: 1,
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  storeMetaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  storeMetaText: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.text.subtle,
  },
  storeRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.semantic.amber50,
    borderWidth: 1,
    borderColor: COLORS.semantic.amber200,
  },
  ratingText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.semantic.warning,
    fontVariant: ['tabular-nums'],
  },
  etaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.semantic.etaBg,
  },
  etaBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.semantic.etaText,
    fontVariant: ['tabular-nums'],
  },
  authRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  authInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.brand[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[700],
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.inverse,
  },
  outlineBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: COLORS.semantic.dangerBg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  logoutText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.semantic.danger,
  },
  pressed: {
    opacity: 0.88,
  },
});

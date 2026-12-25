import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Award,
  ChevronDown,
  Clock,
  Flame,
  MapPin,
  Search,
  User,
  X,
} from 'lucide-react-native';
import { DELIVERY_ETA } from '../../constants/branding';
import { useApp } from '../../context/AppContext';
import { COLORS, FONTS, LAYOUT, RADII } from '../../theme/tokens';

/**
 * Production Mobile Header (Deep Emerald Quick-Commerce Redesign on Home + Sticky Subpage Header)
 * - Home: Deep #15803D emerald top header matching Stitch "Alternate Home — Deep Emerald Header"
 *   (circular Account/Login avatar, Delivery in 14–45 Mins + location dropdown, gold Pass/Rewards pill,
 *   and full-pill Search bar with recent/trending/live suggestions).
 * - Inner screens: Compact sticky frosted subpage header with back button & title.
 */
export default function SiteHeader({
  mode = 'home',
  title = '',
  onBack,
  onOpenLocation,
  onNavigateHome,
  onOpenCart,
  onOpenLogin,
  onOpenAccount,
  onOpenPass,
  onSubmitSearch,
  onSelectSearchTerm,
  rightAccessory = null,
}) {
  const insets = useSafeAreaInsets();
  const {
    currentUser,
    selectedAddress,
    guestLocation,
    points,
    searchQuery,
    setSearchQuery,
    recentSearches,
    removeRecentSearch,
    clearRecentSearches,
    trendingSearches,
    suggestions,
    suggestionsLoading,
    suggestionsError,
    showSuggestions,
    setShowSuggestions,
  } = useApp();

  if (mode === 'none') {
    return null;
  }

  if (mode === 'subpage') {
    return (
      <View
        style={[
          styles.subHeader,
          { paddingTop: Math.max(insets.top, 8) + 6 },
        ]}
      >
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => [
            styles.backBtn,
            pressed && styles.pressedLight,
          ]}
        >
          <ArrowLeft size={18} color={COLORS.text.main} strokeWidth={2.3} />
        </Pressable>

        <View style={{ flex: 1 }} />

        {rightAccessory}
      </View>
    );
  }

  const locationPrimary =
    currentUser && selectedAddress
      ? `${selectedAddress.label || selectedAddress.type || 'Home'} - ${[
          selectedAddress.city || selectedAddress.area_name || 'Saved Address',
          selectedAddress.pincode || selectedAddress.postal_code,
        ]
          .filter(Boolean)
          .join(', ')}`
      : guestLocation?.city
      ? `${guestLocation.city}${guestLocation.pincode ? `, ${guestLocation.pincode}` : ''}`
      : 'Set delivery location';

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const matchingRecent = trimmedQuery
    ? recentSearches.filter((item) => item.toLowerCase().includes(trimmedQuery))
    : recentSearches;

  const hasSuggestionsContent =
    suggestionsLoading || suggestionsError || suggestions.length > 0;
  const hasRecentContent = matchingRecent.length > 0;
  const showTrending = !trimmedQuery && trendingSearches.length > 0;
  const showDropdown =
    showSuggestions &&
    (hasSuggestionsContent || hasRecentContent || showTrending);

  return (
    <View style={styles.headerWrapper}>
      <LinearGradient
        colors={['#166534', '#15803D', '#15803D']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={[
          styles.gradientHeader,
          { paddingTop: Math.max(insets.top, 12) + 4 },
        ]}
      >
        {/* Top Row: Account Circle + Larger Delivery ETA & Address + Gold Rewards Pass Pill */}
        <View style={styles.topRow}>
          <Pressable
            onPress={() => {
              if (onOpenAccount) onOpenAccount();
              else if (onOpenLogin) onOpenLogin();
            }}
            accessibilityRole="button"
            accessibilityLabel={currentUser ? 'My Account' : 'Sign in'}
            style={({ pressed }) => [
              styles.accountCircleBtn,
              pressed && styles.locationPillPressed,
            ]}
          >
            <User size={20} color={COLORS.text.inverse} strokeWidth={2.2} />
          </Pressable>

          <Pressable
            onPress={onOpenLocation}
            accessibilityRole="button"
            accessibilityLabel={`Delivery in ${DELIVERY_ETA}. ${locationPrimary}`}
            style={({ pressed }) => [
              styles.deliveryMetaCol,
              pressed && styles.pressedScale,
            ]}
          >
            <View style={styles.etaTopLine}>
              <Text style={styles.etaPrefix}>Delivery in </Text>
              <Text style={styles.etaTime}>{DELIVERY_ETA}</Text>
            </View>
            <View style={styles.locationLine}>
              <MapPin size={15} color={COLORS.brand[200]} strokeWidth={2.3} />
              <Text style={styles.locationValue} numberOfLines={1}>
                {locationPrimary}
              </Text>
              <ChevronDown
                size={18}
                color={COLORS.brand[100]}
                strokeWidth={2.4}
              />
            </View>
          </Pressable>

          <Pressable
            onPress={() => {
              if (onOpenPass) onOpenPass();
              else if (onOpenAccount) onOpenAccount();
            }}
            accessibilityRole="button"
            accessibilityLabel={points > 0 ? `${points} ADAB Reward Points` : 'ADAB Pass Rewards'}
            style={({ pressed }) => [
              styles.passPill,
              pressed && styles.pressedScale,
            ]}
          >
            <Award size={15} color="#D97706" strokeWidth={2.3} />
            <Text style={styles.passPillText}>
              {currentUser && points > 0 ? `${points} pts` : 'pass'}
            </Text>
          </Pressable>
        </View>

        {/* Larger Pill Search Row (Home) */}
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Search size={20} color={COLORS.brand[700]} strokeWidth={2.3} />
            <TextInput
              value={searchQuery}
              onChangeText={(text) => {
                setSearchQuery(text);
                setShowSuggestions(true);
              }}
              onFocus={() => {
                if (
                  suggestions.length > 0 ||
                  recentSearches.length > 0 ||
                  trendingSearches.length > 0
                ) {
                  setShowSuggestions(true);
                }
              }}
              onSubmitEditing={() => {
                setShowSuggestions(false);
                if (onSubmitSearch) onSubmitSearch(searchQuery);
              }}
              placeholder="Search for atta, milk, vegetables..."
              placeholderTextColor={COLORS.text.placeholder}
              returnKeyType="search"
              autoCorrect={false}
              style={styles.searchInput}
              accessibilityLabel="Search groceries and local stores"
            />
            {searchQuery.length > 0 && (
              <Pressable
                onPress={() => {
                  setSearchQuery('');
                  setShowSuggestions(false);
                }}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                style={styles.clearBtn}
              >
                <X size={15} color={COLORS.text.placeholder} strokeWidth={2.4} />
              </Pressable>
            )}
          </View>
        </View>
      </LinearGradient>

      {/* Autocomplete, Recent & Trending Search Dropdown */}
      {showDropdown && (
        <View style={styles.dropdownCard}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={styles.dropdownScroll}
          >
            {hasRecentContent && (
              <View style={styles.dropdownSection}>
                <View style={styles.dropdownSectionHeader}>
                  <Text style={styles.dropdownSectionTitle}>RECENT SEARCHES</Text>
                  <Pressable onPress={clearRecentSearches}>
                    <Text style={styles.clearAllText}>Clear all</Text>
                  </Pressable>
                </View>
                {matchingRecent.map((term) => (
                  <View key={`recent-${term}`} style={styles.recentRow}>
                    <Pressable
                      onPress={() => {
                        setShowSuggestions(false);
                        if (onSelectSearchTerm) onSelectSearchTerm(term);
                      }}
                      style={styles.recentTermBtn}
                    >
                      <Clock size={14} color={COLORS.text.placeholder} />
                      <Text style={styles.suggestionText} numberOfLines={1}>
                        {term}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => removeRecentSearch(term)}
                      style={styles.removeRecentBtn}
                      accessibilityLabel={`Remove ${term}`}
                    >
                      <X size={14} color={COLORS.text.placeholder} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}

            {showTrending && (
              <View style={styles.dropdownSection}>
                <View style={styles.trendingHeader}>
                  <Flame size={14} color={COLORS.accent[500]} />
                  <Text style={styles.trendingTitle}>TRENDING SEARCHES</Text>
                </View>
                <View style={styles.trendingWrap}>
                  {trendingSearches.map((term) => (
                    <Pressable
                      key={`trending-${term}`}
                      onPress={() => {
                        setShowSuggestions(false);
                        if (onSelectSearchTerm) onSelectSearchTerm(term);
                      }}
                      style={styles.trendingChip}
                    >
                      <Text style={styles.trendingChipText}>{term}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            {suggestionsLoading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={COLORS.brand[700]} />
                <Text style={styles.loadingText}>Searching suggestions...</Text>
              </View>
            ) : suggestionsError ? (
              <Text style={styles.errorText}>{suggestionsError}</Text>
            ) : (
              suggestions.map((item, idx) => (
                <Pressable
                  key={`sug-${item}-${idx}`}
                  onPress={() => {
                    setShowSuggestions(false);
                    if (onSelectSearchTerm) onSelectSearchTerm(item);
                  }}
                  style={styles.suggestionRow}
                >
                  <Search size={14} color={COLORS.text.placeholder} />
                  <Text style={styles.suggestionText} numberOfLines={1}>
                    {item}
                  </Text>
                </Pressable>
              ))
            )}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  headerWrapper: {
    zIndex: 60,
  },
  gradientHeader: {
    width: '100%',
  },
  topRow: {
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  accountCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.brand[900],
    borderWidth: 1,
    borderColor: COLORS.brand[600],
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  deliveryMetaCol: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 4,
    gap: 3,
  },
  etaTopLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  etaPrefix: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.brand[100],
  },
  etaTime: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.text.inverse,
    fontVariant: ['tabular-nums'],
  },
  locationLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  locationValue: {
    flexShrink: 1,
    fontFamily: FONTS.bold,
    fontSize: 15,
    lineHeight: 20,
    color: COLORS.text.inverse,
  },
  passPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.semantic.amber50,
    borderWidth: 1,
    borderColor: COLORS.semantic.amber400,
    flexShrink: 0,
  },
  passPillText: {
    fontFamily: FONTS.extrabold,
    fontSize: 12.5,
    color: COLORS.semantic.etaText,
  },
  locationPillPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  pressedScale: {
    opacity: 0.9,
    transform: [{ scale: 0.97 }],
  },
  searchRow: {
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingBottom: 16,
  },
  searchBox: {
    height: 50,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface.card,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 16,
    color: COLORS.text.main,
    paddingVertical: 0,
  },
  clearBtn: {
    padding: 4,
  },
  dropdownCard: {
    position: 'absolute',
    top: '100%',
    left: 12,
    right: 12,
    marginTop: 4,
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    maxHeight: 280,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 10,
    zIndex: 60,
    overflow: 'hidden',
  },
  dropdownScroll: {
    maxHeight: 280,
  },
  dropdownSection: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surface.subtle,
  },
  dropdownSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  dropdownSectionTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.text.placeholder,
    letterSpacing: 0.6,
  },
  clearAllText: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.text.placeholder,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 8,
  },
  recentTermBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  removeRecentBtn: {
    padding: 6,
  },
  trendingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingBottom: 8,
  },
  trendingTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.accent[600],
    letterSpacing: 0.6,
  },
  trendingWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 4,
  },
  trendingChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface.subtle,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
  },
  trendingChipText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.main,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 14,
  },
  loadingText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.subtle,
  },
  errorText: {
    padding: 14,
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.semantic.danger,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surface.subtle,
  },
  suggestionText: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 14,
    color: COLORS.text.main,
  },
  subHeader: {
    backgroundColor: 'transparent',
    paddingHorizontal: 14,
    paddingBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    zIndex: 35,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surface.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  pressedLight: {
    backgroundColor: COLORS.surface.subtle,
  },
  subHeaderTitle: {
    flex: 1,
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.text.main,
    letterSpacing: -0.2,
  },
});

import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Search, Store, X } from 'lucide-react-native';
import StoreCard from '../components/StoreCard';
import { DELIVERY_ETA, formatStoreName } from '../constants/branding';
import { useApp } from '../context/AppContext';
import { COLORS, FONTS, GRADIENTS, LAYOUT, RADII } from '../theme/tokens';

export default function ShopsScreen({ navigation }) {
  const {
    nearbyStores,
    loadingLocationData,
    refreshLocationCatalog,
    totalItemCount,
  } = useApp();

  const [searchFilter, setSearchFilter] = useState('');
  const [selectedTag, setSelectedTag] = useState('ALL');
  const [refreshing, setRefreshing] = useState(false);

  const categoryTags = useMemo(() => {
    const set = new Set(['ALL']);
    (nearbyStores || []).forEach((s) => {
      if (Array.isArray(s.tags)) {
        s.tags.forEach((t) => {
          if (t) set.add(String(t));
        });
      } else if (s.category) {
        set.add(String(s.category));
      }
    });
    return Array.from(set);
  }, [nearbyStores]);

  const filteredStores = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    return (nearbyStores || []).filter((shop) => {
      const matchesSearch =
        !q ||
        String(shop.name || '').toLowerCase().includes(q) ||
        String(shop.area || '').toLowerCase().includes(q) ||
        String(shop.city || '').toLowerCase().includes(q);
      const matchesTag =
        selectedTag === 'ALL' ||
        (Array.isArray(shop.tags) &&
          shop.tags.some((t) => String(t).toLowerCase() === selectedTag.toLowerCase())) ||
        String(shop.category || '').toLowerCase() === selectedTag.toLowerCase();
      return matchesSearch && matchesTag;
    });
  }, [nearbyStores, searchFilter, selectedTag]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshLocationCatalog();
    setRefreshing(false);
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.container,
        { paddingBottom: totalItemCount > 0 ? 112 : 28 },
      ]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={[COLORS.brand[700]]}
        />
      }
    >
      {/* Emerald Hero Strip with Search Input */}
      <LinearGradient
        colors={GRADIENTS.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroCard}
      >
        <Text style={styles.heroEyebrow}>VERIFIED PARTNERS</Text>
        <Text style={styles.heroTitle}>Local Neighbourhood Stores</Text>
        <Text style={styles.heroSub}>
          Shop directly from trusted local stores near you ({DELIVERY_ETA}).
        </Text>

        <View style={styles.searchBox}>
          <Search size={16} color={COLORS.brand[700]} />
          <TextInput
            value={searchFilter}
            onChangeText={setSearchFilter}
            placeholder="Search shops or area..."
            placeholderTextColor={COLORS.text.placeholder}
            style={styles.searchInput}
          />
          {searchFilter ? (
            <Pressable onPress={() => setSearchFilter('')}>
              <X size={15} color={COLORS.text.placeholder} />
            </Pressable>
          ) : null}
        </View>
      </LinearGradient>

      {/* Category Filter Chips */}
      {categoryTags.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRail}
        >
          {categoryTags.map((tag) => {
            const active = selectedTag === tag;
            return (
              <Pressable
                key={tag}
                onPress={() => setSelectedTag(tag)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {tag === 'ALL' ? 'All Shops' : tag}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {/* Count Row */}
      <View style={styles.countRow}>
        <Store size={15} color={COLORS.brand[700]} />
        <Text style={styles.countText}>
          {filteredStores.length}{' '}
          {filteredStores.length === 1 ? 'store' : 'stores'} available
        </Text>
      </View>

      {/* Store List */}
      {loadingLocationData && nearbyStores.length === 0 ? (
        <View style={styles.centerCard}>
          <ActivityIndicator size="large" color={COLORS.brand[700]} />
          <Text style={styles.mutedText}>Loading neighbourhood shops...</Text>
        </View>
      ) : filteredStores.length === 0 ? (
        <View style={styles.centerCard}>
          <Text style={styles.emptyTitle}>No neighbourhood stores found</Text>
          <Text style={styles.mutedText}>
            Try clearing your search or tapping the header location pill to switch pincodes.
          </Text>
        </View>
      ) : (
        <View style={styles.listCol}>
          {filteredStores.map((shop) => (
            <StoreCard
              key={shop.id}
              shop={shop}
              onPress={() =>
                navigation.navigate('Browse', {
                  storeId: shop.id,
                  storeName: formatStoreName(shop.name),
                })
              }
            />
          ))}
        </View>
      )}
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
    paddingTop: 12,
    gap: 14,
  },
  heroCard: {
    borderRadius: RADII.card,
    padding: 16,
    gap: 6,
  },
  heroEyebrow: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.brand[300],
    letterSpacing: 0.7,
  },
  heroTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 20,
    color: COLORS.text.inverse,
  },
  heroSub: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.brand[100],
    marginBottom: 6,
  },
  searchBox: {
    height: 42,
    borderRadius: RADII.control,
    backgroundColor: COLORS.surface.card,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 14,
    color: COLORS.text.main,
  },
  chipRail: {
    gap: 8,
    paddingRight: 4,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    backgroundColor: COLORS.surface.card,
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: COLORS.brand[700],
    borderColor: COLORS.brand[700],
  },
  chipText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.main,
  },
  chipTextActive: {
    color: COLORS.text.inverse,
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  listCol: {
    gap: 12,
  },
  centerCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 26,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.text.main,
  },
  mutedText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.subtle,
    textAlign: 'center',
  },
});

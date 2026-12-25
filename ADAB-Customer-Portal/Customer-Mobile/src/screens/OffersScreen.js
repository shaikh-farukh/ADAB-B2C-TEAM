import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { Search, Tag, X } from 'lucide-react-native';
import ProductCard from '../components/ProductCard';
import { formatStoreName } from '../constants/branding';
import { useApp } from '../context/AppContext';
import { CartAPI, CatalogAPI } from '../services/api';
import { COLORS, FONTS, GRADIENTS, LAYOUT, RADII } from '../theme/tokens';

function chunkPairs(items = []) {
  const rows = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2));
  }
  return rows;
}

function normalizeDeal(deal) {
  const price = Number(deal.price ?? deal.sell_price ?? 0);
  const mrp = Number(deal.mrp ?? price);
  const discountPercent = Number(
    deal.discountPercent ??
      (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0)
  );
  return {
    ...deal,
    id: deal.listing_id || deal.id || deal.productId,
    name: deal.title || deal.name || 'Marketplace Deal',
    price,
    mrp,
    discount: discountPercent,
    sellerName: formatStoreName(
      deal.sellerName || deal.storeName || 'Verified Shop'
    ),
    reviews: Number(deal.reviews ?? deal.review_count ?? 0),
  };
}

export default function OffersScreen({ navigation }) {
  const {
    totalItemCount,
    busyCartIds,
    getCartItemForListing,
    addToCart,
    incrementCartItem,
    decrementCartItem,
    wishlist,
    toggleWishlist,
    showToast,
  } = useApp();

  const [deals, setDeals] = useState([]);
  const [dealCategories, setDealCategories] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [minDiscount, setMinDiscount] = useState(0);

  const fetchOffers = useCallback(async () => {
    try {
      const [dealsRes, catsRes, couponsRes] = await Promise.allSettled([
        CatalogAPI.getDeals(),
        CatalogAPI.getDealCategories(),
        CartAPI.getCoupons(),
      ]);

      if (dealsRes.status === 'fulfilled') {
        const raw = dealsRes.value?.data ?? dealsRes.value ?? [];
        setDeals(Array.isArray(raw) ? raw.map(normalizeDeal) : []);
      }
      if (catsRes.status === 'fulfilled') {
        const rawCats = catsRes.value?.data ?? catsRes.value ?? [];
        setDealCategories(Array.isArray(rawCats) ? rawCats : []);
      }
      if (couponsRes.status === 'fulfilled') {
        const rawCoupons =
          couponsRes.value?.data?.coupons ?? couponsRes.value?.coupons ?? [];
        setCoupons(
          Array.isArray(rawCoupons)
            ? rawCoupons.filter((c) => c?.is_active && !c?.is_expired)
            : []
        );
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchOffers();
  }, [fetchOffers]);

  const filteredDeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deals.filter((d) => {
      const matchesQ =
        !q ||
        String(d.name || '').toLowerCase().includes(q) ||
        String(d.sellerName || '').toLowerCase().includes(q);
      const matchesCat =
        selectedCategory === 'ALL' ||
        d.categorySlug === selectedCategory ||
        d.categoryName === selectedCategory;
      const matchesDisc = Number(d.discount || 0) >= minDiscount;
      return matchesQ && matchesCat && matchesDisc;
    });
  }, [deals, searchQuery, selectedCategory, minDiscount]);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.container,
        { paddingBottom: totalItemCount > 0 ? 112 : 28 },
      ]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            fetchOffers();
          }}
          colors={[COLORS.brand[700]]}
        />
      }
    >
      {/* Warm Deals Hero Strip */}
      <View style={styles.heroCard}>
        <View style={styles.heroBadge}>
          <Tag size={11} color={COLORS.text.inverse} />
          <Text style={styles.heroBadgeText}>VERIFIED SAVINGS</Text>
        </View>
        <Text style={styles.heroTitle}>Deals &amp; Neighbourhood Offers</Text>
        <Text style={styles.heroSub}>
          Real price drops below MRP from local kirana stores.
        </Text>

        <View style={styles.searchBox}>
          <Search size={16} color={COLORS.accent[600]} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search discounted items..."
            placeholderTextColor={COLORS.text.placeholder}
            style={styles.searchInput}
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery('')}>
              <X size={15} color={COLORS.text.placeholder} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Active Coupons */}
      {coupons.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.couponRail}
        >
          {coupons.map((cp, idx) => (
            <Pressable
              key={cp.code || idx}
              onPress={() =>
                showToast(`Use coupon ${cp.code} at Cart checkout!`)
              }
            >
              <LinearGradient
                colors={GRADIENTS.coupon}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.couponCard}
              >
                <Text style={styles.couponLabel}>COUPON</Text>
                <Text style={styles.couponTitle}>
                  {cp.discount_type === 'PERCENTAGE'
                    ? `${parseInt(cp.discount_value, 10)}% OFF`
                    : `Flat ₹${parseInt(cp.discount_value, 10)} OFF`}
                </Text>
                <View style={styles.codePill}>
                  <Text style={styles.codeText}>{cp.code}</Text>
                </View>
              </LinearGradient>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {/* Discount & Category Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRail}
      >
        {[
          { label: 'All Deals', val: 0 },
          { label: '10%+ OFF', val: 10 },
          { label: '20%+ OFF', val: 20 },
        ].map((d) => {
          const active = minDiscount === d.val;
          return (
            <Pressable
              key={d.label}
              onPress={() => setMinDiscount(d.val)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text
                style={[styles.chipText, active && styles.chipTextActive]}
              >
                {d.label}
              </Text>
            </Pressable>
          );
        })}
        {dealCategories.map((dc, idx) => {
          const slug = dc.slug || dc.categorySlug || dc.name;
          const label = dc.name || dc.categoryName || slug;
          const active = selectedCategory === slug;
          return (
            <Pressable
              key={slug || idx}
              onPress={() =>
                setSelectedCategory(active ? 'ALL' : slug)
              }
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text
                style={[styles.chipText, active && styles.chipTextActive]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Deals Grid */}
      {loading ? (
        <View style={styles.centerCard}>
          <ActivityIndicator size="large" color={COLORS.accent[500]} />
          <Text style={styles.mutedText}>Loading live store deals...</Text>
        </View>
      ) : filteredDeals.length === 0 ? (
        <View style={styles.centerCard}>
          <Text style={styles.emptyTitle}>No matching deals right now</Text>
          <Text style={styles.mutedText}>
            Try lowering the discount filter or clearing your search.
          </Text>
        </View>
      ) : (
        <View style={styles.gridWrap}>
          {chunkPairs(filteredDeals).map((pair, idx) => (
            <View key={`row-${idx}`} style={styles.gridRow}>
              {pair.map((deal) => {
                const listingId = deal.listing_id || deal.id;
                const cartItem = getCartItemForListing(listingId);
                return (
                  <ProductCard
                    key={listingId}
                    product={deal}
                    quantity={Number(cartItem?.quantity || 0)}
                    busy={Boolean(busyCartIds[listingId])}
                    isWishlisted={wishlist.includes(listingId)}
                    onPress={() =>
                      navigation.navigate('ProductDetail', {
                        productId: listingId,
                        product: deal,
                      })
                    }
                    onPressStore={() => {
                      if (deal.storeId) {
                        navigation.navigate('Browse', {
                          storeId: deal.storeId,
                          storeName: deal.sellerName,
                        });
                      }
                    }}
                    onAddToCart={addToCart}
                    onIncrement={incrementCartItem}
                    onDecrement={decrementCartItem}
                    onToggleWishlist={(p) =>
                      toggleWishlist(p, () => navigation.navigate('Login'))
                    }
                  />
                );
              })}
              {pair.length === 1 ? <View style={styles.spacer} /> : null}
            </View>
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
    backgroundColor: '#FFF4E5',
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.accent[200],
    padding: 16,
    gap: 6,
  },
  heroBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.accent[500],
  },
  heroBadgeText: {
    fontFamily: FONTS.extrabold,
    fontSize: 9,
    color: COLORS.text.inverse,
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 20,
    color: COLORS.text.main,
  },
  heroSub: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.muted,
    marginBottom: 4,
  },
  searchBox: {
    height: 42,
    borderRadius: RADII.control,
    backgroundColor: COLORS.surface.card,
    borderWidth: 1,
    borderColor: COLORS.accent[200],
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
  couponRail: {
    gap: 10,
  },
  couponCard: {
    borderRadius: RADII.card,
    padding: 14,
    minWidth: 190,
    gap: 4,
  },
  couponLabel: {
    fontFamily: FONTS.extrabold,
    fontSize: 9,
    color: '#FFEDD5',
    letterSpacing: 0.6,
  },
  couponTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: COLORS.text.inverse,
  },
  codePill: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  codeText: {
    fontFamily: FONTS.extrabold,
    fontSize: 12,
    color: COLORS.text.inverse,
    letterSpacing: 0.8,
  },
  chipRail: {
    gap: 8,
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
  gridWrap: {
    gap: 10,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  spacer: {
    flex: 1,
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

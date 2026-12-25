import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SlidersHorizontal, X } from 'lucide-react-native';
import ProductCard from '../components/ProductCard';
import { formatStoreName } from '../constants/branding';
import { useApp } from '../context/AppContext';
import { CatalogAPI } from '../services/api';
import { COLORS, FONTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';

const SORT_OPTIONS = [
  { id: 'relevance', label: 'Relevance' },
  { id: 'price_asc', label: 'Price: Low to High' },
  { id: 'price_desc', label: 'Price: High to Low' },
  { id: 'rating_desc', label: 'Top Rated' },
];

function chunkPairs(items = []) {
  const rows = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2));
  }
  return rows;
}

export default function BrowseScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const {
    nearbyStores,
    totalItemCount,
    busyCartIds,
    getCartItemForListing,
    addToCart,
    incrementCartItem,
    decrementCartItem,
    wishlist,
    toggleWishlist,
  } = useApp();

  const initialCategory = route?.params?.category || '';
  const initialCategoryName = route?.params?.categoryName || '';
  const initialStoreId = route?.params?.storeId || '';
  const initialStoreName = route?.params?.storeName || '';
  const initialBrand = route?.params?.brand || '';

  const [category, setCategory] = useState(initialCategory);
  const [categoryName, setCategoryName] = useState(initialCategoryName);
  const [storeId, setStoreId] = useState(initialStoreId);
  const [storeName, setStoreName] = useState(initialStoreName);
  const [brand, setBrand] = useState(initialBrand);
  const [sortBy, setSortBy] = useState('relevance');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState('');

  const [products, setProducts] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [facets, setFacets] = useState({ categories: [], brands: [] });
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  // Sync incoming route params when navigated from Categories / Home / Shops
  useEffect(() => {
    setCategory(route?.params?.category || '');
    setCategoryName(route?.params?.categoryName || '');
    setStoreId(route?.params?.storeId || '');
    setStoreName(route?.params?.storeName || '');
    setBrand(route?.params?.brand || '');
    setPage(1);
  }, [
    route?.params?.category,
    route?.params?.categoryName,
    route?.params?.storeId,
    route?.params?.storeName,
    route?.params?.brand,
  ]);

  useEffect(() => {
    CatalogAPI.getFilters()
      .then((res) => {
        const data = res?.data ?? res;
        if (data) {
          setFacets({
            categories: Array.isArray(data.categories) ? data.categories : [],
            brands: Array.isArray(data.brands) ? data.brands : [],
          });
        }
      })
      .catch(() => {});
  }, []);

  const fetchProducts = useCallback(
    async (targetPage = 1, append = false) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError('');

      try {
        const params = { page: targetPage, limit: 12 };
        if (category) params.category = category;
        if (storeId) {
          params.storeId = storeId;
          params.store_id = storeId;
        }
        if (brand) params.brand = brand;
        if (maxPrice) params.maxPrice = maxPrice;
        if (minRating) params.minRating = minRating;
        if (inStockOnly) params.inStockOnly = 'true';
        if (sortBy) {
          params.sortBy = sortBy;
          params.sortOrder = sortBy;
        }

        const res = await CatalogAPI.searchProducts(params);
        const list = Array.isArray(res?.data) ? res.data : [];
        const total = res?.pagination?.total ?? list.length;
        const pages = res?.pagination?.totalPages ?? Math.max(1, Math.ceil(total / 12));

        setProducts((prev) => (append ? [...prev, ...list] : list));
        setTotalItems(total);
        setTotalPages(pages);
        setPage(targetPage);
      } catch (err) {
        setError(err.message || 'Unable to load products.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    },
    [category, storeId, brand, maxPrice, minRating, inStockOnly, sortBy]
  );

  useEffect(() => {
    fetchProducts(1, false);
  }, [fetchProducts]);

  const activeFilterCount = useMemo(
    () =>
      [
        category,
        storeId,
        brand,
        maxPrice,
        minRating,
        inStockOnly ? '1' : '',
        sortBy !== 'relevance' ? sortBy : '',
      ].filter(Boolean).length,
    [category, storeId, brand, maxPrice, minRating, inStockOnly, sortBy]
  );

  const resetAllFilters = () => {
    setCategory('');
    setCategoryName('');
    setStoreId('');
    setStoreName('');
    setBrand('');
    setMaxPrice('');
    setMinRating('');
    setInStockOnly(false);
    setSortBy('relevance');
  };

  return (
    <View style={styles.root}>
      {/* Horizontal Quick Filter Bar (DESIGN.md & Stitch BrowseEssentials) */}
      <View style={styles.filterBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRail}
        >
          <Pressable
            onPress={() => setFilterSheetOpen(true)}
            style={[
              styles.chip,
              activeFilterCount > 0 && styles.chipActive,
            ]}
          >
            <SlidersHorizontal
              size={14}
              color={
                activeFilterCount > 0 ? COLORS.text.inverse : COLORS.text.main
              }
            />
            <Text
              style={[
                styles.chipText,
                activeFilterCount > 0 && styles.chipTextActive,
              ]}
            >
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </Text>
          </Pressable>

          <Pressable
            onPress={resetAllFilters}
            style={[
              styles.chip,
              activeFilterCount === 0 && styles.chipActive,
            ]}
          >
            <Text
              style={[
                styles.chipText,
                activeFilterCount === 0 && styles.chipTextActive,
              ]}
            >
              All
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setInStockOnly((v) => !v)}
            style={[styles.chip, inStockOnly && styles.chipActive]}
          >
            <Text
              style={[styles.chipText, inStockOnly && styles.chipTextActive]}
            >
              In Stock
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              setMaxPrice((v) => (v === '100' ? '' : '100'))
            }
            style={[styles.chip, maxPrice === '100' && styles.chipActive]}
          >
            <Text
              style={[
                styles.chipText,
                maxPrice === '100' && styles.chipTextActive,
              ]}
            >
              Under ₹100
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              setSortBy((v) => (v === 'price_asc' ? 'relevance' : 'price_asc'))
            }
            style={[
              styles.chip,
              sortBy === 'price_asc' && styles.chipActive,
            ]}
          >
            <Text
              style={[
                styles.chipText,
                sortBy === 'price_asc' && styles.chipTextActive,
              ]}
            >
              Price: Low–High
            </Text>
          </Pressable>
        </ScrollView>

        {/* Active removable context chips */}
        {(category || storeId || brand) ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.activeTagRail}
          >
            {storeId ? (
              <Pressable
                onPress={() => {
                  setStoreId('');
                  setStoreName('');
                }}
                style={styles.removableTag}
              >
                <Text style={styles.removableTagText}>
                  Shop: {storeName || 'Selected'}
                </Text>
                <X size={12} color={COLORS.brand[800]} />
              </Pressable>
            ) : null}
            {category ? (
              <Pressable
                onPress={() => {
                  setCategory('');
                  setCategoryName('');
                }}
                style={styles.removableTag}
              >
                <Text style={styles.removableTagText}>
                  {categoryName || category}
                </Text>
                <X size={12} color={COLORS.brand[800]} />
              </Pressable>
            ) : null}
            {brand ? (
              <Pressable
                onPress={() => setBrand('')}
                style={styles.removableTag}
              >
                <Text style={styles.removableTagText}>Brand: {brand}</Text>
                <X size={12} color={COLORS.brand[800]} />
              </Pressable>
            ) : null}
          </ScrollView>
        ) : null}
      </View>

      {/* Product Grid */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: totalItemCount > 0 ? 112 : 28 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchProducts(1, false);
            }}
            colors={[COLORS.brand[700]]}
          />
        }
      >
        <View style={styles.summaryRow}>
          <Text style={styles.summaryTitle} numberOfLines={1}>
            {storeName || categoryName || brand || 'All Essentials'}
          </Text>
          <Text style={styles.summaryCount}>
            {totalItems} {totalItems === 1 ? 'item' : 'items'}
          </Text>
        </View>

        {loading && products.length === 0 ? (
          <View style={styles.centerCard}>
            <ActivityIndicator size="large" color={COLORS.brand[700]} />
            <Text style={styles.mutedText}>Loading products...</Text>
          </View>
        ) : error ? (
          <View style={styles.centerCard}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable
              onPress={() => fetchProducts(1, false)}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>Retry</Text>
            </Pressable>
          </View>
        ) : products.length === 0 ? (
          <View style={styles.centerCard}>
            <Text style={styles.emptyTitle}>No products match these filters</Text>
            <Text style={styles.mutedText}>
              Try resetting your filters or choosing another category.
            </Text>
            <Pressable onPress={resetAllFilters} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>Reset All Filters</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.gridWrap}>
            {chunkPairs(products).map((pair, idx) => (
              <View key={`row-${idx}`} style={styles.gridRow}>
                {pair.map((product) => {
                  const listingId = product?.listing_id || product?.id;
                  const cartItem = getCartItemForListing(listingId);
                  return (
                    <ProductCard
                      key={listingId}
                      product={product}
                      quantity={Number(cartItem?.quantity || 0)}
                      busy={Boolean(busyCartIds[listingId])}
                      isWishlisted={wishlist.includes(listingId)}
                      onPress={() =>
                        navigation.navigate('ProductDetail', {
                          productId: listingId,
                          product,
                        })
                      }
                      onPressStore={() => {
                        const sid = product?.storeId || product?.store_id;
                        if (sid) {
                          setStoreId(sid);
                          setStoreName(
                            formatStoreName(
                              product?.sellerName || product?.storeName || 'Shop'
                            )
                          );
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

            {page < totalPages ? (
              <Pressable
                onPress={() => fetchProducts(page + 1, true)}
                disabled={loadingMore}
                style={styles.loadMoreBtn}
              >
                {loadingMore ? (
                  <ActivityIndicator size="small" color={COLORS.brand[700]} />
                ) : (
                  <Text style={styles.loadMoreText}>Load More Products</Text>
                )}
              </Pressable>
            ) : null}
          </View>
        )}
      </ScrollView>

      {/* Mobile Bottom-Sheet Filter Drawer (DESIGN.md rounded-t-3xl, z-80) */}
      <Modal
        visible={filterSheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterSheetOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.backdrop}
            onPress={() => setFilterSheetOpen(false)}
          />
          <View
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, 20) },
            ]}
          >
            <View style={styles.dragHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Filters &amp; Sort</Text>
              <Pressable onPress={resetAllFilters}>
                <Text style={styles.resetText}>Reset All</Text>
              </Pressable>
            </View>

            <ScrollView style={styles.sheetScroll} showsVerticalScrollIndicator={false}>
              {/* Sort By */}
              <Text style={styles.sheetSectionLabel}>SORT BY</Text>
              <View style={styles.sheetChips}>
                {SORT_OPTIONS.map((opt) => {
                  const active = sortBy === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => setSortBy(opt.id)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Shop Filter */}
              {nearbyStores.length > 0 ? (
                <>
                  <Text style={styles.sheetSectionLabel}>SHOPS</Text>
                  <View style={styles.sheetChips}>
                    <Pressable
                      onPress={() => {
                        setStoreId('');
                        setStoreName('');
                      }}
                      style={[styles.chip, !storeId && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          !storeId && styles.chipTextActive,
                        ]}
                      >
                        All Shops
                      </Text>
                    </Pressable>
                    {nearbyStores.map((s) => {
                      const active = String(storeId) === String(s.id);
                      return (
                        <Pressable
                          key={s.id}
                          onPress={() => {
                            setStoreId(s.id);
                            setStoreName(formatStoreName(s.name));
                          }}
                          style={[styles.chip, active && styles.chipActive]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              active && styles.chipTextActive,
                            ]}
                          >
                            {formatStoreName(s.name)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : null}

              {/* Categories */}
              {facets.categories.length > 0 ? (
                <>
                  <Text style={styles.sheetSectionLabel}>CATEGORIES</Text>
                  <View style={styles.sheetChips}>
                    {facets.categories.slice(0, 12).map((c) => {
                      const slug = c.slug || c.name;
                      const active =
                        category === slug || category === c.name;
                      return (
                        <Pressable
                          key={c.id || slug}
                          onPress={() => {
                            if (active) {
                              setCategory('');
                              setCategoryName('');
                            } else {
                              setCategory(slug);
                              setCategoryName(c.name);
                            }
                          }}
                          style={[styles.chip, active && styles.chipActive]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              active && styles.chipTextActive,
                            ]}
                          >
                            {c.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : null}

              {/* Brands */}
              {facets.brands.length > 0 ? (
                <>
                  <Text style={styles.sheetSectionLabel}>BRANDS</Text>
                  <View style={styles.sheetChips}>
                    {facets.brands.slice(0, 10).map((b, idx) => {
                      const bName = typeof b === 'string' ? b : b.name;
                      const active = brand === bName;
                      return (
                        <Pressable
                          key={bName || idx}
                          onPress={() => setBrand(active ? '' : bName)}
                          style={[styles.chip, active && styles.chipActive]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              active && styles.chipTextActive,
                            ]}
                          >
                            {bName}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : null}
            </ScrollView>

            <Pressable
              onPress={() => setFilterSheetOpen(false)}
              style={styles.applySheetBtn}
            >
              <Text style={styles.applySheetText}>
                Show Results ({totalItems})
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.surface.bg,
  },
  filterBar: {
    backgroundColor: COLORS.surface.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border.subtle,
    paddingVertical: 10,
    gap: 8,
  },
  chipRail: {
    paddingHorizontal: LAYOUT.pagePaddingX,
    gap: 8,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    backgroundColor: COLORS.surface.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
  activeTagRail: {
    paddingHorizontal: LAYOUT.pagePaddingX,
    gap: 8,
  },
  removableTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.brand[50],
    borderWidth: 1,
    borderColor: COLORS.brand[200],
  },
  removableTagText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.brand[800],
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingTop: 12,
    gap: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  summaryTitle: {
    flex: 1,
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: COLORS.text.main,
  },
  summaryCount: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.subtle,
    fontVariant: ['tabular-nums'],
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
    padding: 28,
    alignItems: 'center',
    gap: 10,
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
  errorText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.semantic.danger,
    textAlign: 'center',
  },
  primaryBtn: {
    minHeight: 40,
    paddingHorizontal: 18,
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
  loadMoreBtn: {
    marginTop: 6,
    minHeight: 44,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.brand[700],
    backgroundColor: COLORS.surface.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadMoreText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.brand[700],
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.glass.backdrop,
  },
  sheet: {
    backgroundColor: COLORS.surface.card,
    borderTopLeftRadius: RADII.sheetTop,
    borderTopRightRadius: RADII.sheetTop,
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: '82%',
    ...SHADOWS.sheet,
  },
  dragHandle: {
    width: 40,
    height: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.border.strong,
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sheetTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: COLORS.text.main,
  },
  resetText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.brand[700],
  },
  sheetScroll: {
    maxHeight: 380,
  },
  sheetSectionLabel: {
    fontFamily: FONTS.extrabold,
    fontSize: 11,
    color: COLORS.text.subtle,
    letterSpacing: 0.6,
    marginTop: 12,
    marginBottom: 8,
  },
  sheetChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  applySheetBtn: {
    marginTop: 16,
    minHeight: 46,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[700],
    alignItems: 'center',
    justifyContent: 'center',
  },
  applySheetText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text.inverse,
  },
});

import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Clock,
  Flame,
  Search,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react-native';
import ProductCard from '../components/ProductCard';
import { formatStoreName } from '../constants/branding';
import { useApp } from '../context/AppContext';
import { CatalogAPI } from '../services/api';
import { COLORS, FONTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';

function chunkPairs(items = []) {
  const rows = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2));
  }
  return rows;
}

export default function SearchScreen({ navigation, route }) {
  const {
    homeCatalog,
    recentSearches,
    addRecentSearch,
    clearRecentSearches,
    trendingSearches,
    setSearchQuery: syncHeaderSearch,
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

  const initialQ = route?.params?.q || '';
  const [query, setQuery] = useState(initialQ);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);

  const runSearch = useCallback(
    async (term, stockFilter = inStockOnly) => {
      const clean = String(term || '').trim();
      setQuery(clean);
      syncHeaderSearch(clean);
      setFeedbackSent(false);

      if (!clean) {
        setResults([]);
        setSearched(false);
        setLoading(false);
        return;
      }

      addRecentSearch(clean);
      setLoading(true);
      setError('');
      try {
        const params = { q: clean, page: 1, limit: 24 };
        if (stockFilter) params.inStockOnly = 'true';
        const res = await CatalogAPI.searchProducts(params);
        setResults(Array.isArray(res?.data) ? res.data : []);
        setSearched(true);
      } catch (err) {
        setError(err.message || 'Search failed.');
      } finally {
        setLoading(false);
      }
    },
    [addRecentSearch, inStockOnly, syncHeaderSearch]
  );

  useEffect(() => {
    const incoming = route?.params?.q || '';
    if (incoming) {
      runSearch(incoming);
    }
  }, [route?.params?.q, runSearch]);

  const sendFeedback = async (isHelpful) => {
    if (feedbackSent) return;
    setFeedbackSent(true);
    try {
      await CatalogAPI.recordSearchFeedback({
        query,
        isHelpful,
        resultsCount: results.length,
      });
      showToast('Thanks for your search feedback!');
    } catch {
      // Ignore silent feedback failure
    }
  };

  const renderGrid = (items) =>
    chunkPairs(items).map((pair, idx) => (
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
                  navigation.navigate('Browse', {
                    storeId: sid,
                    storeName: formatStoreName(
                      product?.sellerName || product?.storeName || 'Shop'
                    ),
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
    ));

  return (
    <View style={styles.root}>
      {/* Top Search Input Row */}
      <View style={styles.searchBarWrap}>
        <View style={styles.searchBox}>
          <Search size={16} color={COLORS.brand[700]} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => runSearch(query)}
            placeholder="Search vegetables, milk, atta..."
            placeholderTextColor={COLORS.text.placeholder}
            returnKeyType="search"
            autoCorrect={false}
            style={styles.input}
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => {
                setQuery('');
                syncHeaderSearch('');
                setResults([]);
                setSearched(false);
              }}
            >
              <X size={16} color={COLORS.text.placeholder} />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          onPress={() => {
            const next = !inStockOnly;
            setInStockOnly(next);
            if (query.trim()) runSearch(query, next);
          }}
          style={[styles.stockChip, inStockOnly && styles.stockChipActive]}
        >
          <Text
            style={[
              styles.stockChipText,
              inStockOnly && styles.stockChipTextActive,
            ]}
          >
            In Stock
          </Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: totalItemCount > 0 ? 112 : 28 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {loading ? (
          <View style={styles.centerCard}>
            <ActivityIndicator size="large" color={COLORS.brand[700]} />
            <Text style={styles.mutedText}>Searching neighbourhood stores...</Text>
          </View>
        ) : error ? (
          <View style={styles.centerCard}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable
              onPress={() => runSearch(query)}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>Retry</Text>
            </Pressable>
          </View>
        ) : searched ? (
          <>
            <View style={styles.resultsHeader}>
              <Text style={styles.resultsTitle}>
                Results for &quot;{query}&quot;
              </Text>
              <Text style={styles.resultsCount}>{results.length} found</Text>
            </View>

            {results.length === 0 ? (
              <View style={styles.centerCard}>
                <Text style={styles.emptyTitle}>No matching items found</Text>
                <Text style={styles.mutedText}>
                  Try searching for another product, brand, or category.
                </Text>
              </View>
            ) : (
              <View style={styles.gridWrap}>{renderGrid(results)}</View>
            )}

            <View style={styles.feedbackCard}>
              <Text style={styles.feedbackText}>
                {feedbackSent
                  ? 'Thank you! Your feedback improves ADAB search.'
                  : 'Did you find what you were looking for?'}
              </Text>
              {!feedbackSent ? (
                <View style={styles.feedbackBtns}>
                  <Pressable
                    onPress={() => sendFeedback(true)}
                    style={styles.fbBtn}
                  >
                    <ThumbsUp size={14} color={COLORS.brand[700]} />
                    <Text style={styles.fbBtnText}>Yes</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => sendFeedback(false)}
                    style={styles.fbBtn}
                  >
                    <ThumbsDown size={14} color={COLORS.text.muted} />
                    <Text style={styles.fbBtnText}>No</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          </>
        ) : (
          <>
            {/* Recent Searches */}
            {recentSearches.length > 0 ? (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.labelRow}>
                    <Clock size={14} color={COLORS.text.subtle} />
                    <Text style={styles.sectionLabel}>RECENT SEARCHES</Text>
                  </View>
                  <Pressable onPress={clearRecentSearches}>
                    <Text style={styles.clearAll}>Clear</Text>
                  </Pressable>
                </View>
                <View style={styles.chipsWrap}>
                  {recentSearches.map((term) => (
                    <Pressable
                      key={term}
                      onPress={() => runSearch(term)}
                      style={styles.termChip}
                    >
                      <Text style={styles.termChipText}>{term}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            {/* Trending Searches */}
            {trendingSearches.length > 0 ? (
              <View style={styles.card}>
                <View style={styles.labelRow}>
                  <Flame size={14} color={COLORS.accent[500]} />
                  <Text style={styles.sectionLabel}>POPULAR RIGHT NOW</Text>
                </View>
                <View style={styles.chipsWrap}>
                  {trendingSearches.map((term) => (
                    <Pressable
                      key={term}
                      onPress={() => runSearch(term)}
                      style={styles.trendingChip}
                    >
                      <Text style={styles.trendingChipText}>{term}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            {/* Recommended Fallback */}
            {homeCatalog.recommended.length > 0 ? (
              <View style={styles.recSection}>
                <Text style={styles.resultsTitle}>Recommended For You</Text>
                <View style={styles.gridWrap}>
                  {renderGrid(homeCatalog.recommended.slice(0, 6))}
                </View>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.surface.bg,
  },
  searchBarWrap: {
    backgroundColor: COLORS.surface.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border.subtle,
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBox: {
    flex: 1,
    height: 42,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    backgroundColor: COLORS.surface.subtle,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 14,
    color: COLORS.text.main,
  },
  stockChip: {
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    backgroundColor: COLORS.surface.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stockChipActive: {
    backgroundColor: COLORS.brand[700],
    borderColor: COLORS.brand[700],
  },
  stockChipText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text.main,
  },
  stockChipTextActive: {
    color: COLORS.text.inverse,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingTop: 14,
    gap: 14,
  },
  resultsHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  resultsTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 17,
    color: COLORS.text.main,
  },
  resultsCount: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.subtle,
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
  card: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 14,
    gap: 10,
    ...SHADOWS.card,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionLabel: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.text.subtle,
    letterSpacing: 0.6,
  },
  clearAll: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text.subtle,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  termChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface.subtle,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
  },
  termChipText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.main,
  },
  trendingChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.accent[50],
    borderWidth: 1,
    borderColor: COLORS.accent[200],
  },
  trendingChipText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.accent[700],
  },
  recSection: {
    gap: 10,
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
  errorText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.semantic.danger,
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
  feedbackCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  feedbackText: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.muted,
  },
  feedbackBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  fbBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    backgroundColor: COLORS.surface.subtle,
  },
  fbBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text.main,
  },
});

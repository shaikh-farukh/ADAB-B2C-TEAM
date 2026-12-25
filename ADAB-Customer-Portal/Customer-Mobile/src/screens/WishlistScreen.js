import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Heart, ShoppingBag, Trash2 } from 'lucide-react-native';
import GuestAuthGate from '../components/GuestAuthGate';
import ProductCard from '../components/ProductCard';
import ProductPlaceholder from '../components/ui/ProductPlaceholder';
import { formatPrice, formatStoreName } from '../constants/branding';
import { useApp } from '../context/AppContext';
import { CatalogAPI } from '../services/api';
import { COLORS, FONTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';

/**
 * Step 12: Wishlist Screen (auth-gated, Move to Cart, Remove, Recommended fallback)
 */
export default function WishlistScreen({ navigation }) {
  const {
    currentUser,
    wishlist,
    refreshWishlist,
    toggleWishlist,
    moveToCartFromWishlist,
    homeCatalog,
    totalItemCount,
    busyCartIds,
    getCartItemForListing,
    addToCart,
    incrementCartItem,
    decrementCartItem,
  } = useApp();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadWishlistProducts = useCallback(async () => {
    if (!currentUser?.id) {
      setProducts([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (!wishlist || wishlist.length === 0) {
      setProducts([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const results = await Promise.all(
        wishlist.map((id) =>
          CatalogAPI.getProductById(id)
            .then((res) => res?.data || null)
            .catch(() => null)
        )
      );
      setProducts(results.filter(Boolean));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currentUser?.id, wishlist]);

  useEffect(() => {
    loadWishlistProducts();
  }, [loadWishlistProducts]);

  if (!currentUser) {
    return (
      <GuestAuthGate
        title="Sign in to view your wishlist"
        subtitle="Save your favourite groceries, dairy, and local essentials to access across mobile and web."
        features={[
          'Save items from your favourite neighbourhood stores',
          'Sync your saved items across mobile and desktop',
          'Move wishlisted items to your active cart in one tap',
        ]}
        onLogin={() => navigation.navigate('Login', { mode: 'login' })}
        onSignUp={() => navigation.navigate('Login', { mode: 'register' })}
        onContinueBrowsing={() => navigation.navigate('Home')}
      />
    );
  }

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
          onRefresh={async () => {
            setRefreshing(true);
            await refreshWishlist();
            await loadWishlistProducts();
          }}
          colors={[COLORS.brand[700]]}
        />
      }
    >
      <View style={styles.headerRow}>
        <Text style={styles.heading}>Saved Items</Text>
        <View style={styles.countPill}>
          <Text style={styles.countPillText}>{products.length} saved</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.centerCard}>
          <ActivityIndicator size="large" color={COLORS.brand[700]} />
          <Text style={styles.mutedText}>Loading your wishlist...</Text>
        </View>
      ) : products.length === 0 ? (
        <View style={styles.centerCard}>
          <View style={styles.emptyIcon}>
            <Heart size={26} color={COLORS.accent[500]} />
          </View>
          <Text style={styles.emptyTitle}>Your wishlist is empty</Text>
          <Text style={styles.mutedText}>
            Tap the heart icon on any product to save it here for quick restocking.
          </Text>
          <Pressable
            onPress={() => navigation.navigate('Browse')}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>Explore Products</Text>
          </Pressable>

          {homeCatalog.recommended.length > 0 ? (
            <View style={styles.recWrap}>
              <Text style={styles.recTitle}>Popular Picks</Text>
              <View style={styles.recRow}>
                {homeCatalog.recommended.slice(0, 2).map((p) => {
                  const lid = p.listing_id || p.id;
                  const cItem = getCartItemForListing(lid);
                  return (
                    <ProductCard
                      key={lid}
                      product={p}
                      quantity={Number(cItem?.quantity || 0)}
                      busy={Boolean(busyCartIds[lid])}
                      isWishlisted={wishlist.includes(lid)}
                      onPress={() =>
                        navigation.navigate('ProductDetail', {
                          productId: lid,
                          product: p,
                        })
                      }
                      onAddToCart={addToCart}
                      onIncrement={incrementCartItem}
                      onDecrement={decrementCartItem}
                      onToggleWishlist={(item) =>
                        toggleWishlist(item, () => navigation.navigate('Login'))
                      }
                    />
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.listCol}>
          {products.map((item) => {
            const lid = item.listing_id || item.id;
            const img = item.image || item.image_url;
            return (
              <Pressable
                key={lid}
                onPress={() =>
                  navigation.navigate('ProductDetail', {
                    productId: lid,
                    product: item,
                  })
                }
                style={styles.itemCard}
              >
                <View style={styles.thumbBox}>
                  {img ? (
                    <Image
                      source={{ uri: img }}
                      style={styles.thumbImg}
                      resizeMode="contain"
                    />
                  ) : (
                    <ProductPlaceholder label={item.name} />
                  )}
                </View>

                <View style={styles.itemInfo}>
                  <Text style={styles.storeText} numberOfLines={1}>
                    {formatStoreName(item.sellerName || item.storeName)}
                  </Text>
                  <Text style={styles.itemTitle} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <View style={styles.priceRow}>
                    <Text style={styles.priceText}>
                      {formatPrice(item.price)}
                    </Text>
                    {Number(item.mrp) > Number(item.price) ? (
                      <Text style={styles.mrpText}>
                        {formatPrice(item.mrp)}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.actionRow}>
                    <Pressable
                      onPress={() => moveToCartFromWishlist(lid, item.name)}
                      style={styles.moveBtn}
                    >
                      <ShoppingBag size={13} color={COLORS.text.inverse} />
                      <Text style={styles.moveBtnText}>Move to Cart</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => toggleWishlist(item)}
                      style={styles.removeBtn}
                      accessibilityLabel={`Remove ${item.name} from wishlist`}
                    >
                      <Trash2 size={14} color={COLORS.semantic.danger} />
                    </Pressable>
                  </View>
                </View>
              </Pressable>
            );
          })}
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
    paddingTop: 14,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heading: {
    fontFamily: FONTS.extrabold,
    fontSize: 19,
    color: COLORS.text.main,
  },
  countPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.brand[50],
  },
  countPillText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.brand[700],
  },
  listCol: {
    gap: 12,
  },
  itemCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 12,
    flexDirection: 'row',
    gap: 12,
    ...SHADOWS.card,
  },
  thumbBox: {
    width: 84,
    height: 84,
    borderRadius: RADII.control,
    backgroundColor: COLORS.surface.subtle,
    padding: 6,
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  itemInfo: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  storeText: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.brand[700],
  },
  itemTitle: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text.main,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  priceText: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.text.main,
    fontVariant: ['tabular-nums'],
  },
  mrpText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.placeholder,
    textDecorationLine: 'line-through',
    fontVariant: ['tabular-nums'],
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  moveBtn: {
    flex: 1,
    minHeight: 36,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[700],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  moveBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text.inverse,
  },
  removeBtn: {
    width: 36,
    height: 36,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: COLORS.semantic.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: COLORS.accent[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.text.main,
  },
  mutedText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.muted,
    textAlign: 'center',
  },
  primaryBtn: {
    minHeight: 42,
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
  recWrap: {
    width: '100%',
    marginTop: 14,
    gap: 10,
  },
  recTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.text.main,
  },
  recRow: {
    flexDirection: 'row',
    gap: 10,
  },
});

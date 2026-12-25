import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ArrowRight, Search, X } from 'lucide-react-native';
import ProductCard from '../components/ProductCard';
import { formatStoreName } from '../constants/branding';
import { useApp } from '../context/AppContext';
import { CatalogAPI } from '../services/api';
import { COLORS, FONTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';

const BRAND_PALETTE = [
  '#15803D',
  '#0369A1',
  '#B45309',
  '#6D28D9',
  '#BE123C',
  '#0F766E',
];

function isValidLogo(url) {
  if (!url || typeof url !== 'string') return false;
  const lower = url.toLowerCase().trim();
  return (
    lower !== '' &&
    !lower.includes('placeholder') &&
    lower !== 'null' &&
    lower !== 'undefined'
  );
}

function chunkPairs(items = []) {
  const rows = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2));
  }
  return rows;
}

function BrandAvatar({ brand, index = 0, size = 56 }) {
  const [failed, setFailed] = useState(false);
  const name = brand?.name || brand?.slug || 'Brand';
  const url = brand?.logo_url || '';
  const showImg = isValidLogo(url) && !failed;
  const bg = BRAND_PALETTE[index % BRAND_PALETTE.length];

  return (
    <View
      style={[
        styles.avatarBox,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.28),
          backgroundColor: showImg ? COLORS.surface.card : bg,
        },
      ]}
    >
      {showImg ? (
        <Image
          source={{ uri: url }}
          style={styles.avatarImg}
          resizeMode="contain"
          onError={() => setFailed(true)}
        />
      ) : (
        <Text style={[styles.avatarInitial, { fontSize: Math.round(size * 0.4) }]}>
          {name.trim().charAt(0).toUpperCase()}
        </Text>
      )}
    </View>
  );
}

export default function BrandsScreen({ navigation, route }) {
  const {
    brands: contextBrands,
    totalItemCount,
    busyCartIds,
    getCartItemForListing,
    addToCart,
    incrementCartItem,
    decrementCartItem,
    wishlist,
    toggleWishlist,
  } = useApp();

  const [allBrands, setAllBrands] = useState(contextBrands || []);
  const [selectedSlug, setSelectedSlug] = useState(route?.params?.slug || '');
  const [brandProducts, setBrandProducts] = useState([]);
  const [loadingBrands, setLoadingBrands] = useState(contextBrands.length === 0);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [brandSearch, setBrandSearch] = useState('');

  useEffect(() => {
    setSelectedSlug(route?.params?.slug || '');
  }, [route?.params?.slug]);

  const loadBrands = useCallback(async () => {
    try {
      const res = await CatalogAPI.getBrands();
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setAllBrands(list);
    } catch {
      // Keep cached brands
    } finally {
      setLoadingBrands(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadBrands();
  }, [loadBrands]);

  const loadBrandProducts = useCallback(async (slug) => {
    if (!slug) {
      setBrandProducts([]);
      return;
    }
    setLoadingProducts(true);
    try {
      const res = await CatalogAPI.getBrandProducts(slug);
      setBrandProducts(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setBrandProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    if (selectedSlug) {
      loadBrandProducts(selectedSlug);
    }
  }, [selectedSlug, loadBrandProducts]);

  const filteredBrands = useMemo(() => {
    const q = brandSearch.trim().toLowerCase();
    return allBrands.filter(
      (b) => !q || String(b.name || '').toLowerCase().includes(q)
    );
  }, [allBrands, brandSearch]);

  const activeBrand = useMemo(
    () =>
      allBrands.find(
        (b) =>
          String(b.slug || '').toLowerCase() === selectedSlug.toLowerCase() ||
          String(b.name || '').toLowerCase() === selectedSlug.toLowerCase()
      ) || null,
    [allBrands, selectedSlug]
  );

  if (selectedSlug) {
    return (
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.container,
          { paddingBottom: totalItemCount > 0 ? 112 : 28 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={loadingProducts}
            onRefresh={() => loadBrandProducts(selectedSlug)}
            colors={[COLORS.brand[700]]}
          />
        }
      >
        {/* Brand Store Header Card */}
        <View style={styles.brandBannerCard}>
          <BrandAvatar
            brand={activeBrand || { name: selectedSlug }}
            size={60}
          />
          <View style={styles.brandBannerInfo}>
            <Text style={styles.brandBannerTitle}>
              {activeBrand?.name || route?.params?.brandName || selectedSlug}
            </Text>
            <Text style={styles.brandBannerSub}>
              {brandProducts.length}{' '}
              {brandProducts.length === 1 ? 'product' : 'products'} available
            </Text>
          </View>
          <Pressable
            onPress={() => setSelectedSlug('')}
            style={styles.allBrandsPill}
          >
            <Text style={styles.allBrandsPillText}>All Brands</Text>
          </Pressable>
        </View>

        {loadingProducts ? (
          <View style={styles.centerCard}>
            <ActivityIndicator size="large" color={COLORS.brand[700]} />
            <Text style={styles.mutedText}>Loading brand catalog...</Text>
          </View>
        ) : brandProducts.length === 0 ? (
          <View style={styles.centerCard}>
            <Text style={styles.emptyTitle}>
              No products listed for this brand yet
            </Text>
            <Pressable
              onPress={() => setSelectedSlug('')}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>Explore All Brands</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.gridWrap}>
            {chunkPairs(brandProducts).map((pair, idx) => (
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
            ))}
          </View>
        )}
      </ScrollView>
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
          onRefresh={() => {
            setRefreshing(true);
            loadBrands();
          }}
          colors={[COLORS.brand[700]]}
        />
      }
    >
      <View style={styles.searchBox}>
        <Search size={16} color={COLORS.brand[700]} />
        <TextInput
          value={brandSearch}
          onChangeText={setBrandSearch}
          placeholder="Search brands..."
          placeholderTextColor={COLORS.text.placeholder}
          style={styles.searchInput}
        />
        {brandSearch ? (
          <Pressable onPress={() => setBrandSearch('')}>
            <X size={15} color={COLORS.text.placeholder} />
          </Pressable>
        ) : null}
      </View>

      {loadingBrands ? (
        <View style={styles.centerCard}>
          <ActivityIndicator size="large" color={COLORS.brand[700]} />
          <Text style={styles.mutedText}>Loading brands directory...</Text>
        </View>
      ) : filteredBrands.length === 0 ? (
        <View style={styles.centerCard}>
          <Text style={styles.emptyTitle}>No brands found</Text>
        </View>
      ) : (
        <View style={styles.brandList}>
          {filteredBrands.map((brand, idx) => (
            <Pressable
              key={brand.id || idx}
              onPress={() => setSelectedSlug(brand.slug || brand.name)}
              style={({ pressed }) => [
                styles.brandRowCard,
                pressed && styles.pressed,
              ]}
            >
              <BrandAvatar brand={brand} index={idx} size={52} />
              <View style={styles.brandRowInfo}>
                <Text style={styles.brandRowName}>{brand.name}</Text>
                <Text style={styles.brandRowSub}>
                  Tap to view products by {brand.name}
                </Text>
              </View>
              <ArrowRight size={16} color={COLORS.brand[700]} />
            </Pressable>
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
  searchBox: {
    height: 44,
    borderRadius: RADII.control,
    backgroundColor: COLORS.surface.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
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
  brandList: {
    gap: 10,
  },
  brandRowCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...SHADOWS.card,
  },
  brandRowInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  brandRowName: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.text.main,
  },
  brandRowSub: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.subtle,
  },
  avatarBox: {
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    padding: 6,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarInitial: {
    fontFamily: FONTS.extrabold,
    color: COLORS.text.inverse,
  },
  brandBannerCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...SHADOWS.card,
  },
  brandBannerInfo: {
    flex: 1,
    minWidth: 0,
  },
  brandBannerTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 17,
    color: COLORS.text.main,
  },
  brandBannerSub: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.subtle,
  },
  allBrandsPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.brand[50],
    borderWidth: 1,
    borderColor: COLORS.brand[200],
  },
  allBrandsPillText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.brand[700],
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
  pressed: {
    opacity: 0.9,
  },
});

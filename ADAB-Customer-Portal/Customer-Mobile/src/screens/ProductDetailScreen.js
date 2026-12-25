import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  BadgeCheck,
  Heart,
  Package,
  RotateCcw,
  Star,
  Store,
  ThumbsUp,
  Truck,
} from 'lucide-react-native';
import ProductCard from '../components/ProductCard';
import Badge from '../components/ui/Badge';
import ProductPlaceholder from '../components/ui/ProductPlaceholder';
import QuantityStepper from '../components/ui/QuantityStepper';
import RatingStars from '../components/ui/RatingStars';
import {
  DELIVERY_ETA,
  formatPrice,
  formatStoreName,
  getReturnWindow,
} from '../constants/branding';
import { useApp } from '../context/AppContext';
import { CatalogAPI, CustomerAPI } from '../services/api';
import { COLORS, FONTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';

function isBoilerplateDescription(text) {
  if (!text || typeof text !== 'string') return true;
  const lower = text.trim().toLowerCase();
  return (
    !lower ||
    lower.includes('sourced directly from verified merchant listings') ||
    lower.includes('detailed product description sourced directly')
  );
}

function isPlaceholderSpec(key, value) {
  const k = String(key || '').trim().toLowerCase();
  const v = String(value ?? '').trim().toLowerCase();
  if (!v) return true;
  if (['sku-live', 'n/a', 'na', 'null', 'undefined'].includes(v)) return true;
  if (k === 'sku' && (v === 'sku-live' || v === 'live')) return true;
  return false;
}

function formatSpecLabel(key) {
  const k = String(key || '').trim();
  const lower = k.toLowerCase();
  if (lower === 'sku') return 'SKU';
  if (lower === 'originalmanufacturerorseller') return 'Original Seller';
  if (lower === 'sourcelocation') return 'Source Location';
  return k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ');
}

function chunkPairs(items = []) {
  const rows = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2));
  }
  return rows;
}

export default function ProductDetailScreen({ navigation, route }) {
  const {
    currentUser,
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

  const productId = route?.params?.productId || route?.params?.product?.id;
  const initialProduct = route?.params?.product || null;

  const [product, setProduct] = useState(initialProduct);
  const [sellers, setSellers] = useState([]);
  const [related, setRelated] = useState([]);
  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(!initialProduct);
  const [error, setError] = useState('');
  const [activeSlide, setActiveSlide] = useState(0);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [addingBundle, setAddingBundle] = useState(false);

  const stageWidth = Math.max(
    300,
    Dimensions.get('window').width - LAYOUT.pagePaddingX * 2
  );

  const loadProduct = useCallback(async () => {
    if (!productId) return;
    setError('');
    try {
      const [pdpRes, sellersRes, relatedRes, bundleRes] = await Promise.all([
        CatalogAPI.getProductById(productId),
        CatalogAPI.getProductSellers(productId).catch(() => null),
        CatalogAPI.getRelatedProducts(productId).catch(() => null),
        CatalogAPI.getFrequentlyBoughtTogether(productId).catch(() => null),
      ]);

      if (pdpRes?.success && pdpRes?.data) {
        setProduct(pdpRes.data);
      }
      if (sellersRes?.success && Array.isArray(sellersRes?.data)) {
        setSellers(sellersRes.data);
      }
      if (relatedRes?.success && Array.isArray(relatedRes?.data)) {
        setRelated(relatedRes.data);
      }
      if (bundleRes?.success && bundleRes?.data) {
        setBundle(bundleRes.data);
      }

      if (currentUser?.id) {
        CustomerAPI.recordRecentlyViewed(productId).catch(() => {});
      }
    } catch (err) {
      if (!initialProduct) {
        setError(err.message || 'Could not load product details.');
      }
    } finally {
      setLoading(false);
    }
  }, [productId, currentUser?.id, initialProduct]);

  useEffect(() => {
    setProduct(initialProduct);
    setSelectedVariantIdx(0);
    setActiveSlide(0);
    loadProduct();
  }, [productId, initialProduct, loadProduct]);

  const images = useMemo(() => {
    const raw =
      Array.isArray(product?.images) && product.images.length > 0
        ? product.images
        : product?.image || product?.image_url
        ? [product.image || product.image_url]
        : [];
    return raw.filter(Boolean);
  }, [product]);

  const variants = useMemo(
    () => (Array.isArray(product?.variants) ? product.variants : []),
    [product]
  );

  const activeVariant = variants[selectedVariantIdx] || null;
  const price = Number(
    activeVariant?.price ?? product?.price ?? product?.sell_price ?? 0
  );
  const mrp = Number(activeVariant?.mrp ?? product?.mrp ?? 0);
  const discount =
    mrp > price
      ? Math.round(((mrp - price) / mrp) * 100)
      : Number(product?.discount || 0);
  const savings = mrp > price ? mrp - price : 0;
  const stockQty = product?.stock_qty;
  const isOutOfStock = stockQty !== undefined && Number(stockQty) <= 0;
  const reviewCount = Number(product?.reviews ?? product?.review_count ?? 0);
  const sellerName = formatStoreName(
    product?.sellerName || product?.storeName || 'Verified Shop'
  );
  const returnWindow = getReturnWindow(
    product?.category_name || product?.category_slug || product?.name
  );

  const specRows = useMemo(() => {
    if (!product?.specs || typeof product.specs !== 'object') return [];
    return Object.entries(product.specs).filter(
      ([k, v]) => !isPlaceholderSpec(k, v)
    );
  }, [product]);

  const listingId = product?.listing_id || product?.id || productId;
  const cartItem = getCartItemForListing(listingId);
  const cartQty = Number(cartItem?.quantity || 0);
  const isWishlisted = wishlist.includes(listingId);

  const handleBuyNow = async () => {
    if (isOutOfStock) return;
    if (cartQty === 0 && product) {
      await addToCart(product);
    }
    navigation.navigate('Cart');
  };

  const handleAddBundle = async () => {
    if (!bundle?.items || bundle.items.length === 0) return;
    setAddingBundle(true);
    try {
      for (const item of bundle.items) {
        await addToCart(item);
      }
      showToast('Added bundle items to cart!');
    } finally {
      setAddingBundle(false);
    }
  };

  if (loading && !product) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color={COLORS.brand[700]} />
        <Text style={styles.mutedText}>Loading product details...</Text>
      </View>
    );
  }

  if (error && !product) {
    return (
      <View style={styles.centerBox}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable onPress={loadProduct} style={styles.retryBtn}>
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: totalItemCount > 0 ? 154 : 92 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Product Image Stage */}
        <View style={[styles.stageCard, { width: stageWidth }]}>
          {images.length > 0 ? (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => {
                setActiveSlide(
                  Math.round(e.nativeEvent.contentOffset.x / stageWidth)
                );
              }}
            >
              {images.map((uri, idx) => (
                <View
                  key={`${uri}-${idx}`}
                  style={[styles.slideItem, { width: stageWidth }]}
                >
                  <Image
                    source={{ uri }}
                    style={styles.stageImg}
                    resizeMode="contain"
                  />
                </View>
              ))}
            </ScrollView>
          ) : (
            <View style={styles.placeholderStage}>
              <ProductPlaceholder label={product?.name} />
            </View>
          )}

          {isOutOfStock ? (
            <Badge tone="dark" style={styles.badgePos}>
              Out of stock
            </Badge>
          ) : discount > 0 ? (
            <Badge tone="accent" style={styles.badgePos}>
              {discount}% OFF
            </Badge>
          ) : null}

          <Pressable
            onPress={() =>
              product &&
              toggleWishlist(product, () => navigation.navigate('Login'))
            }
            accessibilityRole="button"
            accessibilityLabel={
              isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'
            }
            style={styles.wishBtn}
          >
            <Heart
              size={18}
              color={
                isWishlisted
                  ? COLORS.semantic.heartActive
                  : COLORS.text.placeholder
              }
              fill={isWishlisted ? COLORS.semantic.heartActive : 'transparent'}
            />
          </Pressable>

          {images.length > 1 ? (
            <View style={styles.dotsRow}>
              {images.map((_, idx) => (
                <View
                  key={idx}
                  style={[styles.dot, idx === activeSlide && styles.dotActive]}
                />
              ))}
            </View>
          ) : null}
        </View>

        {/* 2. Core Product Info Card */}
        <View style={styles.card}>
          <View style={styles.storeRatingRow}>
            <Pressable
              onPress={() => {
                const sid = product?.storeId || product?.store_id;
                if (sid) {
                  navigation.navigate('Browse', {
                    storeId: sid,
                    storeName: sellerName,
                  });
                }
              }}
              style={styles.storeChip}
            >
              <Store size={12} color={COLORS.brand[700]} />
              <Text style={styles.storeChipText}>{sellerName}</Text>
              <BadgeCheck size={13} color={COLORS.brand[600]} />
            </Pressable>

            {reviewCount > 0 ? (
              <RatingStars
                rating={product?.rating}
                count={reviewCount}
                showCount
              />
            ) : (
              <Text style={styles.noReviewsText}>No reviews yet</Text>
            )}
          </View>

          <Text style={styles.productTitle}>{product?.name}</Text>

          <View style={styles.priceRow}>
            <Text style={styles.priceMain}>{formatPrice(price)}</Text>
            {mrp > price ? (
              <Text style={styles.mrpMain}>{formatPrice(mrp)}</Text>
            ) : null}
            {savings > 0 ? (
              <View style={styles.savePill}>
                <Text style={styles.savePillText}>
                  Save {formatPrice(savings)}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Pack / Variant Pills */}
          {variants.length > 0 ? (
            <View style={styles.variantsWrap}>
              <Text style={styles.variantsLabel}>Select Pack / Variant</Text>
              <View style={styles.variantPills}>
                {variants.map((v, idx) => {
                  const active = idx === selectedVariantIdx;
                  return (
                    <Pressable
                      key={v.id || idx}
                      onPress={() => setSelectedVariantIdx(idx)}
                      style={[
                        styles.variantPill,
                        active && styles.variantPillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.variantPillText,
                          active && styles.variantPillTextActive,
                        ]}
                      >
                        {v.label || v.unit || v.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : product?.unit ? (
            <View style={styles.unitRow}>
              <Package size={13} color={COLORS.text.subtle} />
              <Text style={styles.unitLabel}>Pack size: {product.unit}</Text>
            </View>
          ) : null}

          {!isBoilerplateDescription(product?.description) ? (
            <Text style={styles.description}>{product.description}</Text>
          ) : null}
        </View>

        {/* 3. Delivery & Return Policy Card */}
        <View style={styles.card}>
          <View style={styles.policyRow}>
            <View style={[styles.policyIcon, { backgroundColor: COLORS.brand[50] }]}>
              <Truck size={18} color={COLORS.brand[700]} />
            </View>
            <View style={styles.policyTextCol}>
              <Text style={styles.policyTitle}>Delivery in {DELIVERY_ETA}</Text>
              <Text style={styles.policySub}>
                Dispatched fresh from {sellerName}
                {product?.sellerArea ? `, ${product.sellerArea}` : ''}
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.policyRow}>
            <View style={[styles.policyIcon, { backgroundColor: COLORS.accent[50] }]}>
              <RotateCcw size={18} color={COLORS.accent[600]} />
            </View>
            <View style={styles.policyTextCol}>
              <Text style={styles.policyTitle}>
                {returnWindow} Return Window
              </Text>
              <Text style={styles.policySub}>
                Easy replacement or wallet refund on eligible items.
              </Text>
            </View>
          </View>
        </View>

        {/* 4. Specifications (filtered of boilerplate placeholders) */}
        {specRows.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Specifications</Text>
            {specRows.map(([k, v]) => (
              <View key={k} style={styles.specRow}>
                <Text style={styles.specKey}>{formatSpecLabel(k)}</Text>
                <Text style={styles.specVal}>{String(v)}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* 5. Other Sellers Offering This Item */}
        {sellers.length > 1 ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              Available from {sellers.length} Local Shops
            </Text>
            {sellers.slice(0, 4).map((s, idx) => (
              <Pressable
                key={s.listing_id || s.store_id || idx}
                onPress={() =>
                  navigation.navigate('ProductDetail', {
                    productId: s.listing_id || s.id,
                  })
                }
                style={styles.otherSellerRow}
              >
                <Text style={styles.otherSellerName}>
                  {formatStoreName(s.store_name || s.sellerName)}
                </Text>
                <Text style={styles.otherSellerPrice}>
                  {formatPrice(s.price ?? s.sell_price)}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {/* 6. Frequently Bought Together */}
        {bundle?.items?.length > 1 ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Frequently Bought Together</Text>
            {bundle.items.map((item, idx) => (
              <Text key={item.id || idx} style={styles.bundleItemText}>
                • {item.name} ({formatPrice(item.price)})
              </Text>
            ))}
            <Pressable
              onPress={handleAddBundle}
              disabled={addingBundle}
              style={styles.bundleBtn}
            >
              {addingBundle ? (
                <ActivityIndicator size="small" color={COLORS.text.inverse} />
              ) : (
                <Text style={styles.bundleBtnText}>
                  Add Bundle to Cart ({formatPrice(bundle.totalPrice || price)})
                </Text>
              )}
            </Pressable>
          </View>
        ) : null}

        {/* 7. Customer Reviews */}
        {Array.isArray(product?.reviewsList) && product.reviewsList.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Customer Reviews</Text>
            {product.reviewsList.slice(0, 5).map((rev, idx) => (
              <View key={rev.id || idx} style={styles.reviewRow}>
                <View style={styles.reviewHeader}>
                  <View style={styles.reviewStars}>
                    <Star
                      size={12}
                      color={COLORS.semantic.amber500}
                      fill={COLORS.semantic.amber400}
                    />
                    <Text style={styles.reviewRating}>{rev.rating}</Text>
                  </View>
                  <Text style={styles.reviewerName}>
                    {rev.customer_name || 'Verified Buyer'}
                  </Text>
                </View>
                {rev.comment ? (
                  <Text style={styles.reviewComment}>{rev.comment}</Text>
                ) : null}
                {rev.id ? (
                  <Pressable
                    onPress={() =>
                      CustomerAPI.markReviewHelpful(rev.id)
                        .then(() => showToast('Marked review helpful'))
                        .catch(() => {})
                    }
                    style={styles.helpfulBtn}
                  >
                    <ThumbsUp size={12} color={COLORS.text.subtle} />
                    <Text style={styles.helpfulText}>Helpful</Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        {/* 8. Related Products */}
        {related.length > 0 ? (
          <View style={styles.relatedSection}>
            <Text style={styles.sectionTitle}>Similar Essentials</Text>
            {chunkPairs(related.slice(0, 4)).map((pair, idx) => (
              <View key={`rel-${idx}`} style={styles.gridRow}>
                {pair.map((rel) => {
                  const rid = rel.listing_id || rel.id;
                  const rCart = getCartItemForListing(rid);
                  return (
                    <ProductCard
                      key={rid}
                      product={rel}
                      quantity={Number(rCart?.quantity || 0)}
                      busy={Boolean(busyCartIds[rid])}
                      isWishlisted={wishlist.includes(rid)}
                      onPress={() =>
                        navigation.navigate('ProductDetail', {
                          productId: rid,
                          product: rel,
                        })
                      }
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
        ) : null}
      </ScrollView>

      {/* Sticky White PDP Quick-Buy Bar (Sits directly above BottomNav; FloatingCartBar shifts to bottom: 132px) */}
      <View style={styles.quickBuyBar}>
        <View style={styles.quickBuyPriceCol}>
          <Text style={styles.quickBuyLabel}>Price</Text>
          <Text style={styles.quickBuyPrice}>{formatPrice(price)}</Text>
        </View>

        <View style={styles.quickBuyActions}>
          <QuantityStepper
            quantity={cartQty}
            disabled={isOutOfStock}
            busy={Boolean(busyCartIds[listingId])}
            addLabel="Add"
            onAdd={() => product && addToCart(product)}
            onIncrement={() => product && incrementCartItem(product)}
            onDecrement={() => product && decrementCartItem(product)}
          />

          <Pressable
            onPress={handleBuyNow}
            disabled={isOutOfStock}
            style={({ pressed }) => [
              styles.buyNowBtn,
              isOutOfStock && styles.buyNowDisabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.buyNowText}>Buy Now</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.surface.bg,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingTop: 12,
    gap: 14,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
  },
  mutedText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.subtle,
  },
  errorText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.semantic.danger,
  },
  retryBtn: {
    backgroundColor: COLORS.brand[700],
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADII.control,
  },
  retryText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.inverse,
  },
  stageCard: {
    height: 250,
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    overflow: 'hidden',
    position: 'relative',
    ...SHADOWS.card,
  },
  slideItem: {
    height: 250,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageImg: {
    width: '100%',
    height: '100%',
  },
  placeholderStage: {
    flex: 1,
    padding: 24,
  },
  badgePos: {
    position: 'absolute',
    top: 12,
    left: 12,
  },
  wishBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsRow: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.border.strong,
  },
  dotActive: {
    width: 16,
    backgroundColor: COLORS.brand[700],
  },
  card: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 16,
    gap: 10,
    ...SHADOWS.card,
  },
  storeRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  storeChip: {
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
  storeChipText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[800],
  },
  noReviewsText: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.text.placeholder,
  },
  productTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 19,
    lineHeight: 25,
    color: COLORS.text.main,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    flexWrap: 'wrap',
  },
  priceMain: {
    fontFamily: FONTS.extrabold,
    fontSize: 22,
    color: COLORS.text.main,
    fontVariant: ['tabular-nums'],
  },
  mrpMain: {
    fontFamily: FONTS.medium,
    fontSize: 14,
    color: COLORS.text.placeholder,
    textDecorationLine: 'line-through',
    fontVariant: ['tabular-nums'],
  },
  savePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.badge,
    backgroundColor: COLORS.brand[50],
  },
  savePillText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.brand[700],
    fontVariant: ['tabular-nums'],
  },
  variantsWrap: {
    gap: 6,
    marginTop: 4,
  },
  variantsLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.muted,
  },
  variantPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  variantPill: {
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    backgroundColor: COLORS.surface.card,
  },
  variantPillActive: {
    backgroundColor: COLORS.brand[700],
    borderColor: COLORS.brand[700],
  },
  variantPillText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text.main,
  },
  variantPillTextActive: {
    color: COLORS.text.inverse,
  },
  unitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  unitLabel: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.muted,
  },
  description: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.text.muted,
    marginTop: 2,
  },
  policyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  policyIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  policyTextCol: {
    flex: 1,
  },
  policyTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  policySub: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.subtle,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.surface.subtle,
  },
  sectionTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.text.main,
  },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surface.subtle,
  },
  specKey: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.subtle,
    textTransform: 'capitalize',
  },
  specVal: {
    flex: 1,
    textAlign: 'right',
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.main,
  },
  otherSellerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surface.subtle,
  },
  otherSellerName: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.brand[700],
  },
  otherSellerPrice: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.text.main,
    fontVariant: ['tabular-nums'],
  },
  bundleItemText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.muted,
  },
  bundleBtn: {
    minHeight: 42,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[700],
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  bundleBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.inverse,
  },
  reviewRow: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surface.subtle,
    gap: 4,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reviewStars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.semantic.amber50,
  },
  reviewRating: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.semantic.warning,
  },
  reviewerName: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text.main,
  },
  reviewComment: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.text.muted,
  },
  helpfulBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  helpfulText: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.text.subtle,
  },
  relatedSection: {
    gap: 10,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  spacer: {
    flex: 1,
  },
  quickBuyBar: {
    backgroundColor: COLORS.glass.subHeaderBg,
    borderTopWidth: 1,
    borderTopColor: COLORS.border.subtle,
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  quickBuyPriceCol: {
    justifyContent: 'center',
  },
  quickBuyLabel: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.text.subtle,
  },
  quickBuyPrice: {
    fontFamily: FONTS.extrabold,
    fontSize: 19,
    color: COLORS.text.main,
    fontVariant: ['tabular-nums'],
  },
  quickBuyActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buyNowBtn: {
    minHeight: 38,
    paddingHorizontal: 18,
    borderRadius: RADII.control,
    backgroundColor: COLORS.text.main,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buyNowDisabled: {
    opacity: 0.4,
  },
  buyNowText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.inverse,
  },
  pressed: {
    opacity: 0.9,
  },
});

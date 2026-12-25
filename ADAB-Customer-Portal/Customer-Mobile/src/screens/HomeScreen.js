import React, { useMemo, useState } from 'react';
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
import { LinearGradient } from 'expo-linear-gradient';
import {
  Apple,
  ArrowRight,
  Award,
  Bike,
  ChevronRight,
  Coffee,
  Cookie,
  Heart,
  Milk,
  Package,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Tag,
  Wheat,
} from 'lucide-react-native';
import ProductCard from '../components/ProductCard';
import StoreCard from '../components/StoreCard';
import ProductPlaceholder from '../components/ui/ProductPlaceholder';
import QuantityStepper from '../components/ui/QuantityStepper';
import {
  RETURN_WINDOW_FRESH,
  RETURN_WINDOW_STANDARD,
  formatPrice,
  formatStoreName,
} from '../constants/branding';
import { useApp } from '../context/AppContext';
import { COLORS, FONTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';

const BRAND_PALETTE = [
  '#15803D',
  '#0369A1',
  '#B45309',
  '#6D28D9',
  '#BE123C',
  '#0F766E',
];

const CATEGORY_TINTS = ['#ECFDF5', '#EFF6FF', '#FFFBEB', '#FFF7ED', '#F0FDF4', '#F8FAFC'];

function getCategoryIcon(name = '') {
  const lower = String(name).toLowerCase();
  if (lower.includes('fruit') || lower.includes('veg') || lower.includes('fresh')) return Apple;
  if (lower.includes('dairy') || lower.includes('milk') || lower.includes('egg') || lower.includes('bread')) return Milk;
  if (lower.includes('atta') || lower.includes('rice') || lower.includes('dal') || lower.includes('staple') || lower.includes('ghee') || lower.includes('masala')) return Wheat;
  if (lower.includes('snack') || lower.includes('biscuit') || lower.includes('namkeen') || lower.includes('pasta')) return Cookie;
  if (lower.includes('tea') || lower.includes('coffee') || lower.includes('bev') || lower.includes('drink')) return Coffee;
  if (lower.includes('care') || lower.includes('clean') || lower.includes('home')) return Sparkles;
  return Package;
}

function chunkPairs(items = []) {
  const pairs = [];
  for (let i = 0; i < items.length; i += 2) {
    pairs.push(items.slice(i, i + 2));
  }
  return pairs;
}

function normalizeDealProduct(deal) {
  return {
    ...deal,
    id: deal.listing_id || deal.id || deal.productId,
    name: deal.name || deal.title,
    price: deal.price,
    mrp: deal.mrp,
    image: deal.image || deal.image_url,
    sellerName: deal.sellerName || deal.store_name,
    storeId: deal.storeId || deal.store_id,
    category_slug: deal.category_slug || deal.categorySlug,
    category_name: deal.category_name || deal.categoryName,
    reviews: deal.reviews ?? deal.review_count ?? 0,
  };
}

function DealCategoryCard({ card, onPress }) {
  const [imgFailed, setImgFailed] = useState(false);
  const Icon = getCategoryIcon(card.name);
  const hasImg =
    Boolean(card.imageUrl) &&
    !String(card.imageUrl).includes('placeholder') &&
    !imgFailed;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${card.name} ${card.eyebrow} ${card.headline}`}
      style={({ pressed }) => [styles.dealGridCard, pressed && styles.pressed]}
    >
      <View style={styles.dealCardTop}>
        <Text style={styles.dealCardTitle} numberOfLines={2}>
          {card.name}
        </Text>
        <Text
          style={[
            styles.dealEyebrowText,
            !card.hasDiscount && styles.dealEyebrowValue,
          ]}
        >
          {card.eyebrow}
        </Text>
        <Text
          style={[
            styles.dealHeadlineText,
            !card.hasDiscount && styles.dealHeadlineValue,
          ]}
          numberOfLines={1}
        >
          {card.headline}
        </Text>
      </View>

      <View style={styles.dealImgStage}>
        {hasImg ? (
          <Image
            source={{ uri: card.imageUrl }}
            style={styles.dealCardImg}
            resizeMode="contain"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <View
            style={[
              styles.dealIconBadge,
              { backgroundColor: card.tint || '#ECFDF5' },
            ]}
          >
            <Icon size={22} color={COLORS.brand[700]} strokeWidth={2} />
          </View>
        )}
      </View>
    </Pressable>
  );
}

/**
 * Redesigned Horizontal Quick-Reorder Card for "Buy Again"
 */
function BuyAgainQuickCard({
  product,
  quantity = 0,
  busy = false,
  isWishlisted = false,
  onPress,
  onPressStore,
  onAddToCart,
  onIncrement,
  onDecrement,
  onToggleWishlist,
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const imageUrl = product?.image || product?.image_url || '';
  const showImage =
    Boolean(imageUrl) &&
    !String(imageUrl).toLowerCase().includes('placeholder') &&
    !imgFailed;
  const price = Number(product?.price ?? product?.sell_price ?? 0);
  const mrp = Number(product?.mrp || 0);
  const discount =
    mrp > price
      ? Math.round(((mrp - price) / mrp) * 100)
      : Number(product?.discountPercent ?? product?.discount ?? 0);
  const savings = mrp > price ? mrp - price : 0;
  const stockQty = product?.stock_qty;
  const isOutOfStock = stockQty !== undefined && Number(stockQty) <= 0;
  const title = product?.name || product?.title || 'Grocery Essential';
  const unit = product?.unit || product?.weight || '';
  const storeName = formatStoreName(
    product?.sellerName || product?.storeName || product?.store_name || 'Verified Shop'
  );

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.quickReorderCard, pressed && styles.pressed]}
    >
      {/* Left Thumbnail Stage */}
      <View style={styles.qrThumbBox}>
        {showImage ? (
          <Image
            source={{ uri: imageUrl }}
            style={styles.qrThumbImg}
            resizeMode="contain"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <ProductPlaceholder label={title} />
        )}

        {discount > 0 ? (
          <View style={styles.qrOfferBadge}>
            <Text style={styles.qrOfferText}>{discount}% OFF</Text>
          </View>
        ) : null}
      </View>

      {/* Right Content Column */}
      <View style={styles.qrContentCol}>
        <View style={styles.qrTopMeta}>
          <Pressable
            onPress={(e) => {
              e?.stopPropagation?.();
              if (onPressStore) onPressStore();
            }}
            style={styles.qrStorePill}
          >
            <Store size={10} color={COLORS.brand[700]} strokeWidth={2.3} />
            <Text style={styles.qrStoreText} numberOfLines={1}>
              {storeName}
            </Text>
          </Pressable>

          <Pressable
            onPress={(e) => {
              e?.stopPropagation?.();
              if (onToggleWishlist) onToggleWishlist(product);
            }}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            style={styles.qrHeartBtn}
          >
            <Heart
              size={14}
              color={isWishlisted ? COLORS.semantic.heartActive : COLORS.text.placeholder}
              fill={isWishlisted ? COLORS.semantic.heartActive : 'transparent'}
            />
          </Pressable>
        </View>

        <View style={styles.qrTitleWrap}>
          <Text style={styles.qrTitle} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.qrSubMeta} numberOfLines={1}>
            {unit ? `${unit} · ` : ''}
            {savings > 0 ? `Save ${formatPrice(savings)}` : 'In stock locally'}
          </Text>
        </View>

        <View style={styles.qrFooter}>
          <View style={styles.qrPriceRow}>
            <Text style={styles.qrPrice}>{formatPrice(price)}</Text>
            {mrp > price ? (
              <Text style={styles.qrMrp}>{formatPrice(mrp)}</Text>
            ) : null}
          </View>

          <QuantityStepper
            compact
            quantity={quantity}
            disabled={isOutOfStock}
            busy={busy}
            onAdd={() => onAddToCart(product)}
            onIncrement={() => onIncrement(product)}
            onDecrement={() => onDecrement(product)}
          />
        </View>
      </View>
    </Pressable>
  );
}

function BrandChip({ brand, index, onPress }) {
  const [imgFailed, setImgFailed] = useState(false);
  const name = brand?.name || brand?.slug || 'Brand';
  const url = brand?.logo_url || '';
  const validUrl =
    Boolean(url) &&
    !String(url).toLowerCase().includes('placeholder') &&
    !imgFailed;
  const bg = BRAND_PALETTE[index % BRAND_PALETTE.length];

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.brandChip, pressed && styles.pressed]}
    >
      <View style={styles.brandBox}>
        {validUrl ? (
          <Image
            source={{ uri: url }}
            style={styles.brandImg}
            resizeMode="contain"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <View style={[styles.brandFallback, { backgroundColor: bg }]}>
            <Text style={styles.brandInitial}>
              {name.trim().charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
      </View>
      <Text style={styles.brandLabel} numberOfLines={1}>
        {name}
      </Text>
    </Pressable>
  );
}

export default function HomeScreen({ navigation, headerElement = null }) {
  const {
    currentUser,
    homeCatalog,
    nearbyStores,
    brands,
    coupons,
    promotions,
    ordersList,
    points,
    activeOrder,
    loadingLocationData,
    refreshLocationCatalog,
    refreshCart,
    cartData,
    totalItemCount,
    busyCartIds,
    getCartItemForListing,
    addToCart,
    incrementCartItem,
    decrementCartItem,
    applyCoupon,
    wishlist,
    toggleWishlist,
    showToast,
  } = useApp();

  const [refreshing, setRefreshing] = useState(false);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const categories = homeCatalog.categories || [];
  const recommended = homeCatalog.recommended || [];
  const rawDeals = useMemo(
    () => (homeCatalog.deals || []).map(normalizeDealProduct),
    [homeCatalog.deals]
  );

  // Combine recommended + live deals into unique product catalog
  const allProducts = useMemo(() => {
    const map = new Map();
    [...rawDeals, ...recommended].forEach((p) => {
      const id = p?.listing_id || p?.id;
      if (id && !map.has(id)) map.set(id, p);
    });
    return Array.from(map.values());
  }, [rawDeals, recommended]);

  // Strictly Real-Time Offers Grid (Zero static fake percentages!)
  // Groups live DB deals & dealCategories first; falls back to live categories showing real min price when no % discount exists.
  const realOfferCards = useMemo(() => {
    const dealCatList = Array.isArray(homeCatalog.dealCategories)
      ? homeCatalog.dealCategories
      : [];
    const catBySlug = new Map();
    categories.forEach((c) => {
      if (c?.slug) catBySlug.set(String(c.slug).toLowerCase(), c);
    });

    const groupStats = new Map();
    allProducts.forEach((p) => {
      const slug = String(p?.category_slug || '').toLowerCase();
      const name = p?.category_name || catBySlug.get(slug)?.name || 'Essentials';
      if (!slug && !name) return;
      const key = slug || name.toLowerCase();
      const price = Number(p?.price ?? p?.sell_price ?? 0);
      const mrp = Number(p?.mrp || 0);
      const pct =
        mrp > price
          ? Math.round(((mrp - price) / mrp) * 100)
          : Number(p?.discountPercent ?? 0);
      const prev = groupStats.get(key) || {
        key,
        slug: p?.category_slug || key,
        name,
        maxPct: 0,
        minPrice: Infinity,
        imageUrl: catBySlug.get(slug)?.image_url || '',
        count: 0,
      };
      prev.count += 1;
      if (pct > prev.maxPct) prev.maxPct = pct;
      if (price > 0 && price < prev.minPrice) prev.minPrice = price;
      if (!prev.imageUrl && p?.image && !String(p.image).includes('placeholder')) {
        prev.imageUrl = p.image;
      }
      groupStats.set(key, prev);
    });

    // Ensure deal categories returned from /catalog/deals/categories are represented
    dealCatList.forEach((dc) => {
      const slug = String(dc?.slug || '').toLowerCase();
      if (slug && !groupStats.has(slug)) {
        groupStats.set(slug, {
          key: slug,
          slug: dc.slug,
          name: dc.name,
          maxPct: 0,
          minPrice: Infinity,
          imageUrl: catBySlug.get(slug)?.image_url || '',
          count: Number(dc.count || 0),
        });
      }
    });

    // Sort: highest real discount % first, then lowest real price
    const sorted = Array.from(groupStats.values()).sort((a, b) => {
      if (b.maxPct !== a.maxPct) return b.maxPct - a.maxPct;
      return a.minPrice - b.minPrice;
    });

    return sorted.slice(0, 6).map((g, idx) => {
      const hasDiscount = g.maxPct > 0;
      return {
        key: g.key,
        name: g.name,
        slug: g.slug,
        hasDiscount,
        eyebrow: hasDiscount ? 'UP TO' : 'LIVE PRICE',
        headline: hasDiscount
          ? `${g.maxPct}% OFF`
          : Number.isFinite(g.minPrice)
          ? `From ${formatPrice(g.minPrice)}`
          : 'Shop Live',
        imageUrl: g.imageUrl,
        tint: CATEGORY_TINTS[idx % CATEGORY_TINTS.length],
      };
    });
  }, [allProducts, categories, homeCatalog.dealCategories]);

  // Real active discounted product count (from DB)
  const liveDiscountedDeals = useMemo(
    () =>
      allProducts.filter(
        (p) =>
          Number(p?.mrp) > Number(p?.price ?? p?.sell_price ?? 0) ||
          Number(p?.discountPercent || 0) > 0
      ),
    [allProducts]
  );

  // Active non-expired coupon from PostgreSQL (never expired!)
  const activeCoupon = useMemo(
    () =>
      (coupons || []).find((c) => c?.is_active && !c?.is_expired) || null,
    [coupons]
  );

  const activePromo = useMemo(
    () => (Array.isArray(promotions) && promotions.length > 0 ? promotions[0] : null),
    [promotions]
  );

  // Buy Again Rail: prioritizes real items from customer's past orders; falls back cleanly to recommended
  const { buyAgainItems, hasPastOrderMatches } = useMemo(() => {
    const productById = new Map();
    const productByName = new Map();
    allProducts.forEach((p) => {
      const id = String(p?.listing_id || p?.id || '');
      if (id) productById.set(id, p);
      const nm = String(p?.name || p?.title || '').toLowerCase();
      if (nm) productByName.set(nm, p);
    });

    const picked = [];
    const seen = new Set();

    if (currentUser?.id && Array.isArray(ordersList)) {
      ordersList.forEach((ord) => {
        const ordItems = [
          ...(Array.isArray(ord?.items) ? ord.items : []),
          ...(Array.isArray(ord?.seller_orders)
            ? ord.seller_orders.flatMap((s) => s.items || [])
            : []),
        ];
        ordItems.forEach((it) => {
          const lid = String(it?.listing_id || it?.product_id || it?.id || '');
          const nameKey = String(it?.product_name || it?.name || it?.title || '').toLowerCase();
          const liveMatch = productById.get(lid) || productByName.get(nameKey);
          if (liveMatch) {
            const matchId = String(liveMatch.listing_id || liveMatch.id);
            if (!seen.has(matchId)) {
              seen.add(matchId);
              picked.push(liveMatch);
            }
          }
        });
      });
    }

    const merged = [...picked];
    recommended.forEach((p) => {
      const id = String(p?.listing_id || p?.id || '');
      if (id && !seen.has(id)) {
        seen.add(id);
        merged.push(p);
      }
    });

    return {
      buyAgainItems: merged.slice(0, 10),
      hasPastOrderMatches: picked.length > 0,
    };
  }, [currentUser, ordersList, allProducts, recommended]);

  const filteredRecommended = useMemo(
    () => recommended.slice(0, 10),
    [recommended]
  );

  const cartDiscount = Number(cartData?.summary?.discount || 0);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshLocationCatalog(), refreshCart()]);
    setRefreshing(false);
  };

  const handleApplyLiveCoupon = async () => {
    if (!activeCoupon) {
      navigation.navigate('Offers');
      return;
    }
    if (totalItemCount <= 0) {
      showToast(`Add items to Cart and use ${activeCoupon.code}`);
      navigation.navigate('Offers');
      return;
    }
    try {
      setApplyingCoupon(true);
      await applyCoupon(activeCoupon.code);
    } catch (err) {
      showToast(err?.message || `Open Offers to apply ${activeCoupon.code}`);
      navigation.navigate('Offers');
    } finally {
      setApplyingCoupon(false);
    }
  };

  const renderProductGrid = (items) =>
    chunkPairs(items).map((pair, rowIdx) => (
      <View key={`row-${rowIdx}`} style={styles.gridRow}>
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
                const storeId = product?.storeId || product?.store_id;
                if (storeId) {
                  navigation.navigate('Browse', {
                    storeId,
                    storeName: formatStoreName(
                      product?.sellerName || product?.storeName || 'Shop'
                    ),
                  });
                } else {
                  navigation.navigate('Shops');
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
        {pair.length === 1 ? <View style={styles.gridSpacer} /> : null}
      </View>
    ));

  const showRewardsOrCouponCard =
    (currentUser && points > 0) || cartDiscount > 0 || Boolean(activeCoupon);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.container,
        { paddingBottom: totalItemCount > 0 ? 104 : 28 },
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={[COLORS.brand[700]]}
          tintColor={COLORS.brand[700]}
        />
      }
    >
      {/* 1. Scrollable Deep Emerald Header + Real-Time Live Offers Showcase */}
      <View style={styles.topEmeraldBlock}>
        {headerElement}
        <LinearGradient
          colors={['#15803D', '#166534', '#14532D']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.emeraldShowcase}
        >
          {/* Live Offers Header */}
          <View style={styles.saleCrestWrap}>
            <View style={styles.adabStarPill}>
              <Star size={11} color="#FBBF24" fill="#FBBF24" />
              <Text style={styles.adabStarText}>LIVE OFFERS</Text>
              <Star size={11} color="#FBBF24" fill="#FBBF24" />
            </View>
            <Text style={styles.saleMainTitle}>NEIGHBOURHOOD STORE DEALS</Text>
            <View style={styles.saleSubRow}>
              <View style={styles.goldLine} />
              <Text style={styles.saleSubText}>REAL-TIME CATALOG PRICING</Text>
              <View style={styles.goldLine} />
            </View>
          </View>

          {/* Real-Time Category Deals Grid (Zero hardcoded fake discounts) */}
          {realOfferCards.length > 0 ? (
            <View style={styles.dealGrid}>
              {realOfferCards.map((card) => (
                <DealCategoryCard
                  key={card.key}
                  card={card}
                  onPress={() =>
                    navigation.navigate('Browse', {
                      category: card.slug,
                      categoryName: card.name,
                    })
                  }
                />
              ))}
            </View>
          ) : null}

          {/* Real-Time Offer / Active Coupon Bar */}
          <Pressable
            onPress={() => navigation.navigate('Offers')}
            style={({ pressed }) => [styles.upiOfferPill, pressed && styles.pressed]}
          >
            <View style={styles.upiLeft}>
              <View style={styles.upiBadge}>
                <Text style={styles.upiBadgeText}>
                  {activeCoupon
                    ? activeCoupon.code
                    : activePromo
                    ? activePromo.badge || 'LIVE PROMO'
                    : 'LIVE DEALS'}
                </Text>
              </View>
              <Text style={styles.upiOfferText} numberOfLines={1}>
                {activeCoupon
                  ? activeCoupon.discount_type === 'PERCENTAGE'
                    ? `${parseInt(activeCoupon.discount_value, 10)}% off${
                        activeCoupon.min_order_value > 0
                          ? ` above ${formatPrice(activeCoupon.min_order_value)}`
                          : ''
                      }`
                    : `Flat ${formatPrice(activeCoupon.discount_value)} off`
                  : activePromo
                  ? activePromo.title
                  : liveDiscountedDeals.length > 0
                  ? `${liveDiscountedDeals.length} active price drops across ${nearbyStores.length} local shops`
                  : `${allProducts.length} live essentials from ${nearbyStores.length} local shops`}
              </Text>
            </View>
            <ChevronRight size={16} color={COLORS.brand[200]} strokeWidth={2.4} />
          </Pressable>
        </LinearGradient>
      </View>

      {/* Main Content Container */}
      <View style={styles.mainBody}>
        {/* 2. Redesigned "Buy Again" Quick-Reorder Section */}
        <View style={styles.buyAgainSection}>
          <View style={styles.buyAgainTopBar}>
            <View style={styles.buyAgainTitleCol}>
              <View style={styles.buyAgainTitleRow}>
                <Text style={styles.buyAgainTitle}>
                  {hasPastOrderMatches ? 'Buy Again' : 'Quick Reorder'}
                </Text>
                {hasPastOrderMatches ? (
                  <View style={styles.reorderBadge}>
                    <RotateCcw size={10} color={COLORS.brand[700]} strokeWidth={2.4} />
                    <Text style={styles.reorderBadgeText}>1-Tap</Text>
                  </View>
                ) : null}
              </View>
            </View>

            <Pressable
              onPress={() =>
                navigation.navigate(hasPastOrderMatches ? 'Orders' : 'Browse')
              }
              style={styles.buyAgainLinkBtn}
            >
              <Text style={styles.buyAgainLinkText}>
                {hasPastOrderMatches ? 'Past orders →' : 'See all →'}
              </Text>
            </Pressable>
          </View>

          {loadingLocationData && buyAgainItems.length === 0 ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color={COLORS.brand[700]} />
              <Text style={styles.loadingText}>Loading essentials...</Text>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.qrRailContainer}
            >
              {buyAgainItems.map((product) => {
                const listingId = product?.listing_id || product?.id;
                const cartItem = getCartItemForListing(listingId);
                return (
                  <BuyAgainQuickCard
                    key={`qr-${listingId}`}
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
                      const storeId = product?.storeId || product?.store_id;
                      if (storeId) {
                        navigation.navigate('Browse', {
                          storeId,
                          storeName: formatStoreName(
                            product?.sellerName || product?.storeName || 'Shop'
                          ),
                        });
                      } else {
                        navigation.navigate('Shops');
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
            </ScrollView>
          )}
        </View>

        {/* 3. Real-Time Rewards Points & Active Coupon Card (Only renders when real data exists) */}
        {showRewardsOrCouponCard ? (
          <View style={styles.savingsDockCard}>
            {(currentUser && points > 0) || cartDiscount > 0 ? (
              <Pressable
                onPress={() => navigation.navigate('Account')}
                style={styles.passSavingsRow}
              >
                <Award size={15} color="#D97706" strokeWidth={2.3} />
                <Text style={styles.passSavingsText} numberOfLines={1}>
                  {cartDiscount > 0
                    ? `You're saving ${formatPrice(cartDiscount)} on this cart`
                    : `${points} ADAB Reward Points available`}
                </Text>
              </Pressable>
            ) : null}

            {activeCoupon ? (
              <View style={styles.couponUnlockRow}>
                <View style={styles.couponUnlockLeft}>
                  <Tag size={15} color={COLORS.brand[800]} strokeWidth={2.2} />
                  <Text style={styles.couponUnlockText} numberOfLines={1}>
                    {activeCoupon.code} · {activeCoupon.description || 'Live coupon available'}
                  </Text>
                </View>
                <Pressable
                  onPress={handleApplyLiveCoupon}
                  disabled={applyingCoupon}
                  style={styles.applyCtaBtn}
                >
                  <Text style={styles.applyCtaText}>
                    {applyingCoupon ? 'APPLYING...' : 'APPLY'}
                  </Text>
                  <ChevronRight size={14} color={COLORS.brand[700]} strokeWidth={2.5} />
                </Pressable>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* 4. Active Order Tracking Banner */}
        {activeOrder ? (
          <Pressable
            onPress={() => navigation.navigate('Track', { order: activeOrder })}
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <LinearGradient
              colors={['#0D4424', '#15803D']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.activeOrderCard}
            >
              <View style={styles.activeOrderIcon}>
                <Bike size={20} color={COLORS.text.inverse} />
              </View>
              <View style={styles.activeOrderInfo}>
                <Text style={styles.activeOrderStatus}>
                  {activeOrder.order_status || 'IN PROGRESS'} · Order #
                  {activeOrder.order_number || String(activeOrder.id || '').slice(0, 8)}
                </Text>
                <Text style={styles.activeOrderStore} numberOfLines={1}>
                  {formatStoreName(
                    activeOrder.seller_orders?.[0]?.store_name || 'Neighbourhood Store'
                  )}
                </Text>
              </View>
              <View style={styles.trackPill}>
                <Text style={styles.trackPillText}>Track</Text>
                <ArrowRight size={12} color={COLORS.brand[800]} />
              </View>
            </LinearGradient>
          </Pressable>
        ) : null}

        {/* 5. Today's Real-Time Price Drops (Strictly live discounted items) */}
        {liveDiscountedDeals.length > 0 ? (
          <View style={styles.warmSpotlight}>
            <View style={styles.sectionHeader}>
              <View style={styles.spotlightTitleCol}>
                <View style={styles.savingsPill}>
                  <Tag size={11} color={COLORS.text.inverse} />
                  <Text style={styles.savingsPillText}>VERIFIED PRICE DROPS</Text>
                </View>
                <Text style={styles.sectionTitle}>Live Store Discounts</Text>
              </View>
              <Pressable
                onPress={() => navigation.navigate('Offers')}
                style={styles.allDealsBtn}
              >
                <Text style={styles.allDealsText}>All deals</Text>
              </Pressable>
            </View>

            <View style={styles.gridWrap}>
              {renderProductGrid(liveDiscountedDeals.slice(0, 4))}
            </View>
          </View>
        ) : null}

        {/* 6. Trending Near You */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionEyebrow}>CUSTOMER PICKS</Text>
              <Text style={styles.sectionTitle}>Trending Near You</Text>
            </View>
            <Pressable onPress={() => navigation.navigate('Browse')}>
              <Text style={styles.sectionLink}>Browse all →</Text>
            </Pressable>
          </View>

          {loadingLocationData && filteredRecommended.length === 0 ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color={COLORS.brand[700]} />
              <Text style={styles.loadingText}>Loading essentials...</Text>
            </View>
          ) : filteredRecommended.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No trending products found right now. Pull down to refresh.
              </Text>
            </View>
          ) : (
            <View style={styles.gridWrap}>
              {renderProductGrid(filteredRecommended)}
            </View>
          )}
        </View>

        {/* 7. Nearby Verified Stores */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionEyebrow}>LIVE IN YOUR ZONE</Text>
              <Text style={styles.sectionTitle}>Nearby Verified Stores</Text>
            </View>
            <Pressable onPress={() => navigation.navigate('Shops')}>
              <Text style={styles.sectionLink}>View all →</Text>
            </Pressable>
          </View>

          {nearbyStores.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No stores within delivery range for the selected pincode. Tap the header location pill to check another area.
              </Text>
            </View>
          ) : (
            <View style={styles.storesCol}>
              {nearbyStores.slice(0, 4).map((shop) => (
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
        </View>

        {/* 8. Shop by Brand (only shown when >= 4 real brands exist) */}
        {brands.length >= 4 ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionEyebrow}>TOP MAKERS</Text>
                <Text style={styles.sectionTitle}>Shop by Brand</Text>
              </View>
              <Pressable onPress={() => navigation.navigate('Brands')}>
                <Text style={styles.sectionLink}>View all →</Text>
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.brandRail}
            >
              {brands.slice(0, 12).map((b, idx) => (
                <BrandChip
                  key={b.id || idx}
                  brand={b}
                  index={idx}
                  onPress={() =>
                    navigation.navigate('Brands', {
                      slug: b.slug || b.name,
                      brandName: b.name,
                    })
                  }
                />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* 9. Trust Strip */}
        <View style={styles.trustCard}>
          <View style={styles.trustRow}>
            <View style={[styles.trustIcon, { backgroundColor: COLORS.brand[50] }]}>
              <ShieldCheck size={18} color={COLORS.brand[700]} />
            </View>
            <View style={styles.trustTextCol}>
              <Text style={styles.trustTitle}>Secure Payments</Text>
              <Text style={styles.trustSub}>UPI, cards &amp; cash on delivery</Text>
            </View>
          </View>

          <View style={styles.trustDivider} />

          <View style={styles.trustRow}>
            <View style={[styles.trustIcon, { backgroundColor: COLORS.accent[50] }]}>
              <RotateCcw size={18} color={COLORS.accent[600]} />
            </View>
            <View style={styles.trustTextCol}>
              <Text style={styles.trustTitle}>Easy Returns</Text>
              <Text style={styles.trustSub}>
                {RETURN_WINDOW_FRESH} fresh · {RETURN_WINDOW_STANDARD} other items
              </Text>
            </View>
          </View>

          <View style={styles.trustDivider} />

          <View style={styles.trustRow}>
            <View style={[styles.trustIcon, { backgroundColor: COLORS.brand[50] }]}>
              <Award size={18} color={COLORS.brand[700]} />
            </View>
            <View style={styles.trustTextCol}>
              <Text style={styles.trustTitle}>Reward Points</Text>
              <Text style={styles.trustSub}>Earn points on every order</Text>
            </View>
          </View>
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
    gap: 18,
  },
  topEmeraldBlock: {
    zIndex: 40,
  },
  emeraldShowcase: {
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingTop: 4,
    paddingBottom: 16,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    gap: 14,
  },
  saleCrestWrap: {
    alignItems: 'center',
    gap: 4,
    paddingTop: 2,
  },
  adabStarPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: '#0D3F22',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.55)',
  },
  adabStarText: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    letterSpacing: 1.4,
    color: COLORS.semantic.amber400,
  },
  saleMainTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    letterSpacing: -0.3,
    color: COLORS.text.inverse,
    textAlign: 'center',
  },
  saleSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  goldLine: {
    width: 28,
    height: 1,
    backgroundColor: 'rgba(251, 191, 36, 0.6)',
  },
  saleSubText: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    letterSpacing: 1,
    color: COLORS.brand[100],
  },
  dealGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 9,
  },
  dealGridCard: {
    width: '31.5%',
    minHeight: 122,
    backgroundColor: COLORS.surface.card,
    borderRadius: 14,
    padding: 9,
    justifyContent: 'space-between',
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  dealCardTop: {
    gap: 1,
  },
  dealCardTitle: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    lineHeight: 14,
    color: COLORS.text.main,
  },
  dealEyebrowText: {
    fontFamily: FONTS.extrabold,
    fontSize: 8.5,
    color: COLORS.accent[600],
    marginTop: 3,
  },
  dealEyebrowValue: {
    color: COLORS.brand[700],
  },
  dealHeadlineText: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    lineHeight: 16,
    color: COLORS.accent[600],
    fontVariant: ['tabular-nums'],
  },
  dealHeadlineValue: {
    color: COLORS.brand[800],
    fontSize: 12,
  },
  dealImgStage: {
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  dealCardImg: {
    width: 54,
    height: 54,
    borderRadius: 8,
  },
  dealIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upiOfferPill: {
    backgroundColor: '#0D3F22',
    borderWidth: 1,
    borderColor: COLORS.brand[600],
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  upiLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  upiBadge: {
    backgroundColor: COLORS.semantic.amber50,
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    flexShrink: 0,
  },
  upiBadgeText: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.semantic.etaText,
  },
  upiOfferText: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 11.5,
    color: COLORS.text.inverse,
    fontVariant: ['tabular-nums'],
  },
  mainBody: {
    paddingHorizontal: LAYOUT.pagePaddingX,
    gap: 18,
  },
  buyAgainSection: {
    gap: 12,
  },
  buyAgainTopBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  buyAgainTitleCol: {
    gap: 3,
  },
  buyAgainTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buyAgainTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 20,
    color: COLORS.text.main,
    letterSpacing: -0.3,
  },
  reorderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.brand[50],
    borderWidth: 1,
    borderColor: COLORS.brand[200],
  },
  reorderBadgeText: {
    fontFamily: FONTS.extrabold,
    fontSize: 9.5,
    color: COLORS.brand[700],
  },
  buyAgainLinkBtn: {
    paddingTop: 4,
  },
  buyAgainLinkText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[700],
  },
  qrRailContainer: {
    gap: 10,
    paddingRight: 4,
  },
  quickReorderCard: {
    width: 268,
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
    ...SHADOWS.card,
  },
  qrThumbBox: {
    width: 82,
    height: 82,
    borderRadius: 12,
    backgroundColor: COLORS.surface.subtle,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    position: 'relative',
    flexShrink: 0,
  },
  qrThumbImg: {
    width: '100%',
    height: '100%',
  },
  qrOfferBadge: {
    position: 'absolute',
    top: 4,
    left: 4,
    backgroundColor: COLORS.accent[500],
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  qrOfferText: {
    fontFamily: FONTS.extrabold,
    fontSize: 8.5,
    color: COLORS.text.inverse,
    fontVariant: ['tabular-nums'],
  },
  qrContentCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'space-between',
    gap: 4,
  },
  qrTopMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  qrStorePill: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.brand[50],
  },
  qrStoreText: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    color: COLORS.brand[700],
    flexShrink: 1,
  },
  qrHeartBtn: {
    padding: 2,
  },
  qrTitleWrap: {
    gap: 1,
  },
  qrTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  qrSubMeta: {
    fontFamily: FONTS.medium,
    fontSize: 10.5,
    color: COLORS.brand[700],
  },
  qrFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 2,
  },
  qrPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    flexShrink: 1,
  },
  qrPrice: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.text.main,
    fontVariant: ['tabular-nums'],
  },
  qrMrp: {
    fontFamily: FONTS.medium,
    fontSize: 10.5,
    color: COLORS.text.placeholder,
    textDecorationLine: 'line-through',
    fontVariant: ['tabular-nums'],
  },
  savingsDockCard: {
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  passSavingsRow: {
    backgroundColor: COLORS.semantic.amber50,
    paddingHorizontal: 14,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  passSavingsText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.semantic.etaText,
    fontVariant: ['tabular-nums'],
  },
  couponUnlockRow: {
    backgroundColor: COLORS.brand[100],
    borderTopWidth: 1,
    borderTopColor: COLORS.brand[200],
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  couponUnlockLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  couponUnlockText: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[900],
  },
  applyCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface.card,
    borderWidth: 1,
    borderColor: COLORS.brand[200],
  },
  applyCtaText: {
    fontFamily: FONTS.extrabold,
    fontSize: 11,
    color: COLORS.brand[700],
  },
  activeOrderCard: {
    borderRadius: RADII.card,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...SHADOWS.card,
  },
  activeOrderIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeOrderInfo: {
    flex: 1,
    minWidth: 0,
  },
  activeOrderStatus: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.brand[100],
  },
  activeOrderStore: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.text.inverse,
  },
  trackPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface.card,
  },
  trackPillText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[800],
  },
  section: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionEyebrow: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.brand[700],
    letterSpacing: 0.7,
  },
  sectionTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 19,
    color: COLORS.text.main,
    letterSpacing: -0.3,
  },
  sectionLink: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[700],
  },
  warmSpotlight: {
    backgroundColor: '#FFF4E5',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.accent[200],
    padding: 14,
    gap: 12,
  },
  spotlightTitleCol: {
    gap: 4,
  },
  savingsPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.accent[500],
  },
  savingsPillText: {
    fontFamily: FONTS.extrabold,
    fontSize: 9,
    color: COLORS.text.inverse,
    letterSpacing: 0.5,
  },
  allDealsBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.text.main,
  },
  allDealsText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.text.inverse,
  },
  gridWrap: {
    gap: 10,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  gridSpacer: {
    flex: 1,
  },
  storesCol: {
    gap: 12,
  },
  brandRail: {
    gap: 12,
    paddingRight: 4,
  },
  brandChip: {
    width: 78,
    alignItems: 'center',
    gap: 6,
  },
  brandBox: {
    width: 66,
    height: 66,
    borderRadius: RADII.card,
    backgroundColor: COLORS.surface.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.card,
  },
  brandImg: {
    width: '100%',
    height: '100%',
  },
  brandFallback: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandInitial: {
    fontFamily: FONTS.extrabold,
    fontSize: 20,
    color: COLORS.text.inverse,
  },
  brandLabel: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.text.main,
    textAlign: 'center',
  },
  loadingCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
  },
  loadingText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.subtle,
  },
  emptyCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
  },
  emptyText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.muted,
    lineHeight: 19,
  },
  trustCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  trustIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trustTextCol: {
    flex: 1,
  },
  trustTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  trustSub: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.subtle,
  },
  trustDivider: {
    height: 1,
    backgroundColor: COLORS.surface.subtle,
  },
  pressed: {
    opacity: 0.9,
  },
});

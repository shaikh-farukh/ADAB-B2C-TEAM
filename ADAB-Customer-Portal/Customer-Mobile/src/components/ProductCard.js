import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Heart, Store } from 'lucide-react-native';
import { formatPrice, formatStoreName } from '../constants/branding';
import { COLORS, FONTS, RADII, SHADOWS } from '../theme/tokens';
import Badge from './ui/Badge';
import ProductPlaceholder from './ui/ProductPlaceholder';
import QuantityStepper from './ui/QuantityStepper';
import RatingStars from './ui/RatingStars';

/**
 * Shared Mobile ProductCard (100% Parity with DESIGN.md & Stitch Home)
 */
export default function ProductCard({
  product,
  quantity = 0,
  busy = false,
  isWishlisted = false,
  badge = null,
  onPress,
  onPressStore,
  onAddToCart,
  onIncrement,
  onDecrement,
  onToggleWishlist,
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const imageUrl = product?.image || product?.image_url || '';
  const showImage = Boolean(imageUrl) && !imgFailed;
  const price = Number(product?.price ?? product?.sell_price ?? 0);
  const mrp = Number(product?.mrp || 0);
  const discount =
    mrp > price
      ? Math.round(((mrp - price) / mrp) * 100)
      : Number(product?.discount || product?.discountPercent || 0);
  const savings = mrp > price ? mrp - price : 0;
  const stockQty = product?.stock_qty;
  const isOutOfStock = stockQty !== undefined && Number(stockQty) <= 0;
  const isLowStock =
    stockQty !== undefined && Number(stockQty) > 0 && Number(stockQty) <= 10;
  const reviewCount = Number(product?.reviews ?? product?.review_count ?? 0);
  const sellerName = formatStoreName(
    product?.sellerName || product?.storeName || product?.store_name || 'Verified Shop'
  );
  const title = product?.name || product?.title || 'Grocery Essential';
  const unit = product?.unit || product?.weight || '';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      {/* Top Content */}
      <View style={styles.topSection}>
        {/* Image Stage (4:3 aspect ratio) */}
        <View style={styles.imageStage}>
          {showImage ? (
            <Image
              source={{ uri: imageUrl }}
              style={[styles.image, isOutOfStock && styles.imageOos]}
              resizeMode="contain"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <ProductPlaceholder label={title} />
          )}

          {/* Top-left single badge */}
          {isOutOfStock ? (
            <Badge tone="dark" style={styles.topLeftBadge}>
              Out of stock
            </Badge>
          ) : discount > 0 ? (
            <Badge tone="accent" style={styles.topLeftBadge}>
              {discount}% OFF
            </Badge>
          ) : badge ? (
            <Badge tone="brand" style={styles.topLeftBadge}>
              {badge}
            </Badge>
          ) : null}

          {/* Top-right 32x32 circular wishlist heart */}
          <Pressable
            onPress={(e) => {
              e?.stopPropagation?.();
              if (onToggleWishlist) onToggleWishlist(product);
            }}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            style={styles.heartBtn}
          >
            <Heart
              size={15}
              color={isWishlisted ? COLORS.semantic.heartActive : COLORS.text.placeholder}
              fill={isWishlisted ? COLORS.semantic.heartActive : 'transparent'}
            />
          </Pressable>
        </View>

        {/* Store row */}
        <Pressable
          onPress={(e) => {
            e?.stopPropagation?.();
            if (onPressStore) onPressStore(product);
          }}
          style={styles.sellerRow}
        >
          <Store size={11} color={COLORS.brand[600]} />
          <Text style={styles.sellerText} numberOfLines={1}>
            {sellerName}
          </Text>
        </Pressable>

        {product?.originalSellerName ? (
          <Text style={styles.sourceText} numberOfLines={1}>
            Source: {product.originalSellerName}
          </Text>
        ) : null}

        {/* 2-line title */}
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>

        {unit ? (
          <Text style={styles.unitText} numberOfLines={1}>
            {unit}
          </Text>
        ) : null}

        {/* Honest rating & low-stock row */}
        {reviewCount > 0 || isLowStock ? (
          <View style={styles.metaRow}>
            <RatingStars rating={product?.rating} count={reviewCount} />
            {isLowStock ? (
              <Text style={styles.lowStockText} numberOfLines={1}>
                Only {stockQty} left
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>

      {/* Footer: Price & Quantity Stepper */}
      <View style={styles.footer}>
        <View style={styles.priceCol}>
          <View style={styles.priceLine}>
            <Text style={styles.priceText}>{formatPrice(price)}</Text>
            {mrp > price ? (
              <Text style={styles.mrpText}>{formatPrice(mrp)}</Text>
            ) : null}
          </View>
          {savings > 0 ? (
            <Text style={styles.saveText}>Save {formatPrice(savings)}</Text>
          ) : null}
        </View>

        <QuantityStepper
          quantity={quantity}
          disabled={isOutOfStock}
          busy={busy}
          onAdd={() => onAddToCart && onAddToCart(product)}
          onIncrement={() => onIncrement && onIncrement(product)}
          onDecrement={() => onDecrement && onDecrement(product)}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 10,
    justifyContent: 'space-between',
    ...SHADOWS.card,
  },
  cardPressed: {
    borderColor: COLORS.brand[300],
  },
  topSection: {
    gap: 4,
  },
  imageStage: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: RADII.control,
    backgroundColor: COLORS.surface.subtle,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    marginBottom: 4,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imageOos: {
    opacity: 0.4,
  },
  topLeftBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
  },
  heartBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 30,
    height: 30,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sellerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sellerText: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.brand[700],
  },
  sourceText: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: COLORS.text.subtle,
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    lineHeight: 18,
    minHeight: 36,
    color: COLORS.text.main,
  },
  unitText: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.text.subtle,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    marginTop: 2,
  },
  lowStockText: {
    fontFamily: FONTS.semibold,
    fontSize: 10,
    color: COLORS.semantic.warning,
  },
  footer: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.surface.subtle,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
  },
  priceCol: {
    flex: 1,
    minWidth: 0,
  },
  priceLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 4,
  },
  priceText: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.text.main,
    fontVariant: ['tabular-nums'],
  },
  mrpText: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.text.placeholder,
    textDecorationLine: 'line-through',
    fontVariant: ['tabular-nums'],
  },
  saveText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.brand[700],
    fontVariant: ['tabular-nums'],
  },
});

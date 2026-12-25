import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight, BadgeCheck, Clock, MapPin } from 'lucide-react-native';
import {
  DELIVERY_ETA,
  formatStoreName,
  getStoreInitials,
} from '../constants/branding';
import { COLORS, FONTS, RADII, SHADOWS } from '../theme/tokens';
import RatingStars from './ui/RatingStars';

/**
 * Shared Mobile StoreCard (100% Parity with DESIGN.md & Stitch Neighbourhood Shops)
 */
export default function StoreCard({ shop, onPress, style }) {
  const [imgFailed, setImgFailed] = useState(false);

  const imageUrl = shop?.image || shop?.logo_url || shop?.banner_url || '';
  const showImage = Boolean(imageUrl) && !imgFailed;
  const displayName = formatStoreName(shop?.name || 'Verified Shop');
  const initials = getStoreInitials(shop?.name || 'Store');
  const reviewCount = Number(
    shop?.reviews ?? shop?.review_count ?? shop?.ratingCount ?? 0
  );
  const eta = shop?.eta || shop?.delivery_time || DELIVERY_ETA;
  const distanceLabel =
    shop?.distance ||
    (shop?.delivery_radius_km ? `${shop.delivery_radius_km} km zone` : null);
  const subtitle =
    Array.isArray(shop?.tags) && shop.tags.length > 0
      ? shop.tags.slice(0, 3).join(' · ')
      : shop?.category || 'Groceries & Daily Essentials';
  const area = shop?.area || shop?.city || '';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed, style]}
    >
      {/* Top Banner (.store-monogram-mesh) with zero overlapping badges */}
      <View style={styles.banner}>
        {showImage ? (
          <Image
            source={{ uri: imageUrl }}
            style={styles.bannerImg}
            resizeMode="cover"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <LinearGradient
            colors={['#0D3F22', '#14532D', '#166534']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.monogramMesh}
          >
            <View style={styles.monogramBox}>
              <Text style={styles.monogramText}>{initials}</Text>
            </View>
          </LinearGradient>
        )}
      </View>

      {/* Body */}
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <View style={styles.nameWrap}>
            <Text style={styles.name} numberOfLines={1}>
              {displayName}
            </Text>
            <BadgeCheck size={16} color={COLORS.brand[600]} />
          </View>
          <RatingStars rating={shop?.rating} count={reviewCount} />
        </View>

        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Text>

        {area ? (
          <View style={styles.areaRow}>
            <MapPin size={12} color={COLORS.text.placeholder} />
            <Text style={styles.areaText} numberOfLines={1}>
              {area}
            </Text>
          </View>
        ) : null}

        <View style={styles.footer}>
          <View style={styles.metaRow}>
            <Clock size={13} color={COLORS.brand[600]} />
            <Text style={styles.etaText}>{eta}</Text>
            {distanceLabel ? (
              <Text style={styles.distanceText} numberOfLines={1}>
                · {distanceLabel}
              </Text>
            ) : null}
          </View>
          <View style={styles.shopCta}>
            <Text style={styles.shopCtaText}>Shop</Text>
            <ArrowRight size={13} color={COLORS.brand[700]} strokeWidth={2.4} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  pressed: {
    borderColor: COLORS.brand[300],
  },
  banner: {
    height: 110,
    width: '100%',
  },
  bannerImg: {
    width: '100%',
    height: '100%',
  },
  monogramMesh: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogramBox: {
    width: 54,
    height: 54,
    borderRadius: RADII.card,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogramText: {
    fontFamily: FONTS.extrabold,
    fontSize: 20,
    color: COLORS.text.inverse,
    letterSpacing: -0.4,
  },
  body: {
    padding: 14,
    gap: 6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  nameWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  name: {
    flexShrink: 1,
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.text.main,
  },
  subtitle: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.subtle,
  },
  areaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  areaText: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.subtle,
  },
  footer: {
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.surface.subtle,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  etaText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.muted,
    fontVariant: ['tabular-nums'],
  },
  distanceText: {
    flexShrink: 1,
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.placeholder,
  },
  shopCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  shopCtaText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[700],
  },
});

import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONTS } from '../theme/tokens';

const LOGO_ASSET = require('../../assets/adab-logo.png');

export default function BrandLogo({ variant = 'onDark' }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <View
        style={[
          styles.fallbackWrap,
          variant === 'onDark' && styles.plate,
        ]}
      >
        <View style={styles.fallbackBadge}>
          <Text style={styles.fallbackLetter}>A</Text>
        </View>
        <Text style={styles.fallbackWordmark}>ADAB</Text>
      </View>
    );
  }

  return (
    <View style={variant === 'onDark' ? styles.plate : styles.plainWrap}>
      <Image
        source={LOGO_ASSET}
        style={styles.logoImg}
        resizeMode="contain"
        onError={() => setImgFailed(true)}
        accessibilityLabel="ADAB — Apki Dukan Apna Bazzar"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  plate: {
    backgroundColor: COLORS.surface.card,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plainWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImg: {
    width: 68,
    height: 22,
  },
  fallbackWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fallbackBadge: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: COLORS.brand[700],
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackLetter: {
    color: COLORS.text.inverse,
    fontFamily: FONTS.extrabold,
    fontSize: 12,
  },
  fallbackWordmark: {
    color: COLORS.brand[900],
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    letterSpacing: -0.3,
  },
});

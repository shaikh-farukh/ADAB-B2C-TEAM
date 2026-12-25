import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Zap } from 'lucide-react-native';
import { DELIVERY_ETA } from '../constants/branding';
import { COLORS, FONTS, RADII, SHADOWS } from '../theme/tokens';
import {
  buildLeafletMapHtml,
  resolveTrackingMapData,
} from '../utils/trackingMap';

/**
 * Interactive Android/iOS OpenStreetMap + Leaflet Tracking Map (via WebView)
 */
export default function DeliveryRouteMap({
  order = null,
  trackingData = null,
  etaText = DELIVERY_ETA,
  status = 'OUT_FOR_DELIVERY',
  height = 220,
}) {
  const mapData = useMemo(
    () => resolveTrackingMapData({ order, trackingData, etaText, status }),
    [order, trackingData, etaText, status]
  );

  const html = useMemo(() => buildLeafletMapHtml(mapData), [mapData]);

  return (
    <View style={[styles.wrap, { height }]}>
      <WebView
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        nestedScrollEnabled
        scrollEnabled
        source={{ html, baseUrl: 'https://tile.openstreetmap.org' }}
        style={styles.webview}
      />

      <View style={styles.etaPill} pointerEvents="none">
        <Zap size={12} color={COLORS.semantic.etaText} fill={COLORS.semantic.etaText} />
        <Text style={styles.etaText}>
          {mapData.status === 'DELIVERED' ? 'Delivered' : mapData.etaText}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    backgroundColor: '#EAF2EA',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border.subtle,
    overflow: 'hidden',
    position: 'relative',
  },
  webview: {
    flex: 1,
    backgroundColor: '#EAF2EA',
  },
  etaPill: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.semantic.etaBg,
    borderWidth: 1,
    borderColor: COLORS.semantic.amber200,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    ...SHADOWS.card,
  },
  etaText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.semantic.etaText,
    fontVariant: ['tabular-nums'],
  },
});

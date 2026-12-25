import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Zap } from 'lucide-react-native';
import { DELIVERY_ETA } from '../constants/branding';
import { COLORS, FONTS, RADII, SHADOWS } from '../theme/tokens';
import { resolveTrackingMapData } from '../utils/trackingMap';

let leafletPromise = null;

function ensureLeafletLoaded() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('DOM unavailable'));
  }
  if (window.L) {
    return Promise.resolve(window.L);
  }
  if (leafletPromise) return leafletPromise;

  leafletPromise = new Promise((resolve, reject) => {
    if (!document.querySelector('link[href*="leaflet.css"]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    const existing = document.querySelector('script[src*="leaflet.js"]');
    if (existing) {
      if (window.L) return resolve(window.L);
      existing.addEventListener('load', () => resolve(window.L));
      existing.addEventListener('error', reject);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.onload = () => {
      if (window.L) resolve(window.L);
      else reject(new Error('Leaflet failed to initialize'));
    };
    script.onerror = () => reject(new Error('Failed to load Leaflet script'));
    document.body.appendChild(script);
  });

  return leafletPromise;
}

function escapeText(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Interactive Web OpenStreetMap + Leaflet Map for live order tracking
 * (Exact parity with Customer-Frontend OrderStatusView.jsx #trackMap)
 */
export default function DeliveryRouteMap({
  order = null,
  trackingData = null,
  etaText = DELIVERY_ETA,
  status = 'OUT_FOR_DELIVERY',
  height = 220,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef({ store: null, rider: null, dest: null, line: null });
  const [mapError, setMapError] = useState(false);

  const mapData = useMemo(
    () => resolveTrackingMapData({ order, trackingData, etaText, status }),
    [order, trackingData, etaText, status]
  );

  useEffect(() => {
    let active = true;

    ensureLeafletLoaded()
      .then((L) => {
        if (!active || !containerRef.current || !L) return;

        const {
          storeLat,
          storeLng,
          destLat,
          destLng,
          riderLat,
          riderLng,
          storeName,
          riderName,
          destLabel,
          fullAddr,
        } = mapData;

        const storeIcon = L.divIcon({
          className: 'adab-map-pin',
          html: `<div style="display:inline-flex;width:max-content;transform:translate(-50%,-50%);background:#15803D;color:#fff;padding:4px 9px;border-radius:12px;font:700 11px/1.2 sans-serif;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);white-space:nowrap;">${escapeText(storeName)}</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const riderIcon = L.divIcon({
          className: 'adab-map-pin',
          html: `<div style="display:inline-flex;width:max-content;transform:translate(-50%,-50%);background:#EA580C;color:#fff;padding:4px 9px;border-radius:12px;font:700 11px/1.2 sans-serif;border:2px solid #fff;box-shadow:0 2px 6px rgba(234,88,12,0.45);white-space:nowrap;">${escapeText(riderName)}</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const destIcon = L.divIcon({
          className: 'adab-map-pin',
          html: `<div style="display:inline-flex;width:max-content;transform:translate(-50%,-50%);background:#0F172A;color:#fff;padding:4px 9px;border-radius:12px;font:700 11px/1.2 sans-serif;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.4);white-space:nowrap;">${escapeText(destLabel)}</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const fitOpts = {
          paddingTopLeft: [76, 48],
          paddingBottomRight: [76, 36],
          maxZoom: 14,
        };

        if (mapRef.current && markersRef.current.rider) {
          markersRef.current.store?.setLatLng([storeLat, storeLng]).setIcon(storeIcon);
          markersRef.current.rider?.setLatLng([riderLat, riderLng]).setIcon(riderIcon);
          markersRef.current.dest?.setLatLng([destLat, destLng]).setIcon(destIcon);
          markersRef.current.line?.setLatLngs([
            [storeLat, storeLng],
            [riderLat, riderLng],
            [destLat, destLng],
          ]);
          const b = L.latLngBounds([
            [storeLat, storeLng],
            [riderLat, riderLng],
            [destLat, destLng],
          ]);
          mapRef.current.fitBounds(b, fitOpts);
          return;
        }

        const el = containerRef.current;
        if (el._leaflet_id) el._leaflet_id = null;

        const map = L.map(el, {
          zoomControl: true,
          attributionControl: false,
          scrollWheelZoom: false,
        });
        mapRef.current = map;

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 18,
        }).addTo(map);

        markersRef.current.store = L.marker([storeLat, storeLng], {
          icon: storeIcon,
          zIndexOffset: 200,
        })
          .addTo(map)
          .bindPopup(`<b>${escapeText(storeName)}</b><br/>Shop Location`);

        markersRef.current.rider = L.marker([riderLat, riderLng], {
          icon: riderIcon,
          zIndexOffset: 100,
        })
          .addTo(map)
          .bindPopup(
            `<b>${escapeText(riderName)}</b><br/>${
              mapData.status === 'DELIVERED' ? 'Delivered' : 'En Route'
            }`
          );

        markersRef.current.dest = L.marker([destLat, destLng], {
          icon: destIcon,
          zIndexOffset: 300,
        })
          .addTo(map)
          .bindPopup(`<b>${escapeText(destLabel)}</b><br/>${escapeText(fullAddr)}`);

        markersRef.current.line = L.polyline(
          [
            [storeLat, storeLng],
            [riderLat, riderLng],
            [destLat, destLng],
          ],
          { color: '#15803D', weight: 4, opacity: 0.88, dashArray: '6, 8' }
        ).addTo(map);

        const bounds = L.latLngBounds([
          [storeLat, storeLng],
          [riderLat, riderLng],
          [destLat, destLng],
        ]);
        map.fitBounds(bounds, fitOpts);
        setTimeout(() => {
          if (active && mapRef.current) {
            mapRef.current.invalidateSize();
            mapRef.current.fitBounds(bounds, fitOpts);
          }
        }, 250);
      })
      .catch(() => {
        if (active) setMapError(true);
      });

    return () => {
      active = false;
    };
  }, [mapData]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        try {
          mapRef.current.remove();
        } catch {
          // ignore cleanup
        }
        mapRef.current = null;
      }
    };
  }, []);

  return (
    <View style={[styles.wrap, { height }]}>
      <div
        ref={containerRef}
        style={{ width: '100%', height: '100%', backgroundColor: '#EAF2EA' }}
      />

      {mapError ? (
        <View style={styles.fallbackNote}>
          <Text style={styles.fallbackText}>
            {mapData.storeName} → {mapData.destLabel}
          </Text>
        </View>
      ) : null}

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
  fallbackNote: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  fallbackText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.brand[800],
  },
  etaPill: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 500,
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

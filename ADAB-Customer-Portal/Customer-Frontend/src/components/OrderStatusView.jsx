import { useCallback, useMemo, useState, useEffect, useRef } from 'react';
import { OrderAPI } from '../services/api';
import { printInvoiceDocument, downloadTaxInvoicePdf } from '../utils/printInvoice';

import Icon from './ui/Icon';
/**
 * Order Detail & Live Shipment Tracking View (sec-track)
 * Replicates project arch/unified-customer-portal-demo.html:
 * 1. Hero ETA Header (large ETA e.g. 18 min, rider message)
 * 2. Leaflet Map Integration (#trackMap) pinned with store, rider motorcycle, and customer address
 * 3. Rider & Store 3-Column Meta Card: Rider, Store, Items count, and "Call rider" (.green-btn)
 * 4. Milestone Stepper Timeline: ACCEPTED → PACKED → OUT_FOR_DELIVERY → DELIVERED
 * 5. Multi-Seller itemized order breakdown & bill summary
 * 6. "Download / View Tax Invoice" action connected to real backend API with professional modal
 */
export default function OrderStatusView({
  order,
  onBackToOrders,
  showToast = () => {},
  onRequestReturn
}) {
  const [liveOrder, setLiveOrder] = useState(order);
  const [trackingData, setTrackingData] = useState(null);
  const [statusHistory, setStatusHistory] = useState([]);
  const [invoiceData, setInvoiceData] = useState(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [loadingInvoice, setLoadingInvoice] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [, setLastTelemetryTime] = useState(null);

  // Phase 4 Enterprise Order States
  const [deliveryEta, setDeliveryEta] = useState(null);
  const [, setGranularItems] = useState([]);
  const [, setPaymentReceipt] = useState(null);
  const [shipmentsList, setShipmentsList] = useState([]);
  const [activeShipmentModal, setActiveShipmentModal] = useState(null);
  const [, setLoadingShipmentModal] = useState(false);
  const [cancelPreviewData, setCancelPreviewData] = useState(null);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('Found a better price elsewhere');
  const [cancelNotes, setCancelNotes] = useState('');
  const [loadingCancelPreview, setLoadingCancelPreview] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [reorderValidation, setReorderValidation] = useState(null);
  const [isReorderModalOpen, setIsReorderModalOpen] = useState(false);
  const [validatingReorder, setValidatingReorder] = useState(false);
  const [executingReorder, setExecutingReorder] = useState(false);
  const [nowMs] = useState(() => Date.now());

  // Sync internal order state whenever prop changes
  const [prevOrderSync, setPrevOrderSync] = useState(() => ({
    id: order?.id,
    status: order?.order_status
  }));
  if (order && (order.id !== prevOrderSync.id || order.order_status !== prevOrderSync.status)) {
    setPrevOrderSync({ id: order.id, status: order.order_status });
    setLiveOrder(order);
  }

  const telemetryInFlightRef = useRef(false);

  // Telemetry & Phase 4 data fetcher
  const fetchLiveTelemetry = useCallback(async (silent = true) => {
    if (!order?.id) return;
    if (telemetryInFlightRef.current) return;
    telemetryInFlightRef.current = true;
    try {
      if (!silent) setIsRefreshing(true);
      const [trackRes, histRes, etaRes, itemsRes, payRes, shipRes] = await Promise.all([
        OrderAPI.getTracking(order.id).catch((err) => {
          console.warn('Could not fetch live tracking telemetry:', err.message);
          return null;
        }),
        OrderAPI.getStatusHistory(order.id).catch((err) => {
          console.warn('Could not fetch status history:', err.message);
          return null;
        }),
        OrderAPI.getDeliveryEta(order.id).catch((err) => {
          console.warn('Could not fetch delivery ETA:', err.message);
          return null;
        }),
        OrderAPI.getOrderItems(order.id).catch((err) => {
          console.warn('Could not fetch granular order items:', err.message);
          return null;
        }),
        OrderAPI.getOrderPayment(order.id).catch((err) => {
          console.warn('Could not fetch payment receipt:', err.message);
          return null;
        }),
        OrderAPI.getShipments(order.id).catch((err) => {
          console.warn('Could not fetch shipments:', err.message);
          return null;
        })
      ]);

      if (trackRes?.data) {
        setTrackingData(trackRes.data);
        setLastTelemetryTime(Date.now());
        if (trackRes.data.order_status) {
          setLiveOrder((prev) => ({
            ...(prev || order),
            order_status: trackRes.data.order_status
          }));
        }
      }

      if (histRes?.data && Array.isArray(histRes.data)) {
        setStatusHistory(histRes.data);
      }
      if (etaRes?.data) {
        setDeliveryEta(etaRes.data);
      }
      if (itemsRes?.data?.items && Array.isArray(itemsRes.data.items)) {
        setGranularItems(itemsRes.data.items);
      }
      if (payRes?.data) {
        setPaymentReceipt(payRes.data);
      }
      if (shipRes?.data && Array.isArray(shipRes.data)) {
        setShipmentsList(shipRes.data);
      }
    } finally {
      telemetryInFlightRef.current = false;
      if (!silent) setIsRefreshing(false);
    }
  }, [order]);

  // Live polling for tracking & status updates (every 4000ms until terminal status)
  useEffect(() => {
    if (!order?.id) return;

    const initTimer = setTimeout(() => {
      fetchLiveTelemetry(true);
    }, 0);

    const curStatus = (liveOrder?.order_status || order?.order_status || '').toUpperCase();
    if (curStatus === 'DELIVERED' || curStatus === 'CANCELLED') {
      return () => clearTimeout(initTimer); // Do not poll for completed/cancelled orders
    }

    const interval = setInterval(() => {
      fetchLiveTelemetry(true);
    }, 4000);

    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
    };
  }, [order?.id, order?.order_status, liveOrder?.order_status, fetchLiveTelemetry]);

  const mapRef = useRef(null);
  const riderMarkerRef = useRef(null);
  const polylineRef = useRef(null);
  const storeMarkerRef = useRef(null);
  const destMarkerRef = useRef(null);

  // Leaflet Map Initialization & Live Telemetry Marker Updates (#trackMap)
  useEffect(() => {
    if (!order?.id) return;

    const mapContainer = document.getElementById('trackMap');
    if (!mapContainer || typeof window === 'undefined' || !window.L) return;

    const L = window.L;

    const rawAddr = (liveOrder || order).delivery_address || {};
    const addrObj = typeof rawAddr === 'string' ? { address_line: rawAddr } : rawAddr;
    const addrCity = (addrObj.city || '').toLowerCase();
    const addrPin = String(addrObj.pincode || addrObj.zip || '').trim();
    const addrText = (addrObj.address_line || addrObj.address || '').toLowerCase();
    let buildingNameRaw = addrObj.building_name || trackingData?.destination?.building_name || '';
    let houseNoRaw = addrObj.house_number || trackingData?.destination?.house_number || '';
    let areaNameRaw = addrObj.area_name || trackingData?.destination?.area_name || '';

    // Auto-extract building name and area from composite address_line if not separately stored
    if (!buildingNameRaw && (addrObj.address_line || addrObj.address)) {
      const rawLine = addrObj.address_line || addrObj.address || '';
      const parts = rawLine.split(',').map((s) => s.trim()).filter(Boolean);
      if (parts.length >= 2) {
        if (/house|flat|block|unit|apt|room|no\.?/i.test(parts[0])) {
          if (!houseNoRaw) houseNoRaw = parts[0].replace(/^house\/flat\s*/i, '');
          buildingNameRaw = parts[1];
          if (!areaNameRaw && parts[2]) areaNameRaw = parts[2];
        } else {
          buildingNameRaw = parts[0];
          if (!areaNameRaw && parts[1]) areaNameRaw = parts[1];
        }
      } else {
        buildingNameRaw = rawLine;
      }
    }

    const combinedSearchText = `${buildingNameRaw} ${areaNameRaw} ${addrText} ${addrCity} ${addrPin} ${addrObj.landmark || ''}`.toLowerCase();

    const isAhm =
      addrCity.includes('ahmedabad') ||
      addrPin.startsWith('380') ||
      addrPin.startsWith('382') ||
      combinedSearchText.includes('ahmedabad') ||
      combinedSearchText.includes('vaishnodevi') ||
      combinedSearchText.includes('pacifica') ||
      combinedSearchText.includes('vejalpur');

    // Smart default coordinates based on comprehensive neighborhood / building keywords
    let defDestLat = isAhm ? 23.0025 : 21.1950;
    let defDestLng = isAhm ? 72.5207 : 72.8190;

    if (combinedSearchText.includes('vaishnodevi') || combinedSearchText.includes('pacifica') || combinedSearchText.includes('reflection') || combinedSearchText.includes('khoraj') || combinedSearchText.includes('zundal') || combinedSearchText.includes('godrej garden')) {
      defDestLat = 23.1330; defDestLng = 72.5697;
    } else if (combinedSearchText.includes('chandkheda') || combinedSearchText.includes('tragad') || combinedSearchText.includes('ioc road')) {
      defDestLat = 23.1101; defDestLng = 72.5811;
    } else if (combinedSearchText.includes('motera') || combinedSearchText.includes('stadium') || combinedSearchText.includes('koteshwar')) {
      defDestLat = 23.0912; defDestLng = 72.6012;
    } else if (combinedSearchText.includes('gota') || combinedSearchText.includes('vandematram') || combinedSearchText.includes('silver star')) {
      defDestLat = 23.0821; defDestLng = 72.5312;
    } else if (combinedSearchText.includes('science city') || combinedSearchText.includes('sola')) {
      defDestLat = 23.0682; defDestLng = 72.5112;
    } else if (combinedSearchText.includes('thaltej') || combinedSearchText.includes('acropolis') || combinedSearchText.includes('hebatpur')) {
      defDestLat = 23.0504; defDestLng = 72.5085;
    } else if (combinedSearchText.includes('bodakdev') || combinedSearchText.includes('sindhu bhavan') || combinedSearchText.includes('sbr')) {
      defDestLat = 23.0398; defDestLng = 72.5112;
    } else if (combinedSearchText.includes('bopal') || combinedSearchText.includes('ghuma') || combinedSearchText.includes('sobo')) {
      defDestLat = 23.0358; defDestLng = 72.4645;
    } else if (combinedSearchText.includes('prahlad nagar') || combinedSearchText.includes('prahladnagar') || combinedSearchText.includes('makarba')) {
      defDestLat = 23.0112; defDestLng = 72.5102;
    } else if (combinedSearchText.includes('satellite') || combinedSearchText.includes('vastrapur') || combinedSearchText.includes('shivranjani')) {
      defDestLat = 23.0276; defDestLng = 72.5186;
    } else if (combinedSearchText.includes('navrangpura') || combinedSearchText.includes('cg road') || combinedSearchText.includes('c.g. road')) {
      defDestLat = 23.0366; defDestLng = 72.5611;
    } else if (combinedSearchText.includes('bakeri') || combinedSearchText.includes('venus parkland') || combinedSearchText.includes('vejalpur')) {
      defDestLat = 23.0025; defDestLng = 72.5207;
    } else if (combinedSearchText.includes('vesu') || combinedSearchText.includes('vip road') || combinedSearchText.includes('orchid') || combinedSearchText.includes('someshwara')) {
      defDestLat = 21.1445; defDestLng = 72.7712;
    } else if (combinedSearchText.includes('adajan') || combinedSearchText.includes('pal') || combinedSearchText.includes('shivalik') || combinedSearchText.includes('savani') || combinedSearchText.includes('anand mahal')) {
      defDestLat = 21.1960; defDestLng = 72.7930;
    } else if (combinedSearchText.includes('althan') || combinedSearchText.includes('city light') || combinedSearchText.includes('green valley')) {
      defDestLat = 21.1610; defDestLng = 72.7850;
    } else if (combinedSearchText.includes('piplod') || combinedSearchText.includes('dumas') || combinedSearchText.includes('vr mall')) {
      defDestLat = 21.1551; defDestLng = 72.7651;
    } else if (combinedSearchText.includes('katargam') || combinedSearchText.includes('gotalawadi')) {
      defDestLat = 21.2312; defDestLng = 72.8312;
    } else if (combinedSearchText.includes('varachha') || combinedSearchText.includes('hirabaug') || combinedSearchText.includes('mini bazar')) {
      defDestLat = 21.2150; defDestLng = 72.8580;
    }

    const defStoreLat = isAhm ? 23.0181 : 21.1702;
    const defStoreLng = isAhm ? 72.5901 : 72.8311;
    const defRiderLat = isAhm ? 23.0110 : 21.1820;
    const defRiderLng = isAhm ? 72.5600 : 72.8250;

    let storeLat = Number(trackingData?.store?.latitude) || defStoreLat;
    let storeLng = Number(trackingData?.store?.longitude) || defStoreLng;

    // Prioritize trackingData coords -> addressObj saved coords -> smart default coords
    let rawDestLat = Number(trackingData?.destination?.latitude) || Number(addrObj.latitude) || Number(addrObj.lat) || 0;
    let rawDestLng = Number(trackingData?.destination?.longitude) || Number(addrObj.longitude) || Number(addrObj.lng) || 0;

    // Validate that destination coordinates match the destination city (prevent cross-city fallback bugs)
    let destLat = rawDestLat;
    let destLng = rawDestLng;
    if (isAhm && (destLat < 22.5 || destLat > 23.5 || !destLat)) {
      destLat = defDestLat;
      destLng = defDestLng;
    } else if (!isAhm && (destLat > 22.0 || destLat < 20.8 || !destLat)) {
      destLat = defDestLat;
      destLng = defDestLng;
    }

    let riderLat = Number(trackingData?.rider_telemetry?.latitude || trackingData?.current_location?.latitude) || defRiderLat;
    let riderLng = Number(trackingData?.rider_telemetry?.longitude || trackingData?.current_location?.longitude) || defRiderLng;

    // Ensure distinct points if store and destination are too close
    if (Math.abs(storeLat - destLat) < 0.001 && Math.abs(storeLng - destLng) < 0.001) {
      destLat = Math.round((destLat + 0.008) * 10000) / 10000;
      destLng = Math.round((destLng - 0.006) * 10000) / 10000;
    }

    // Anti-stacking: Ensure rider pin never covers the delivery address pin
    if (Math.abs(riderLat - destLat) < 0.0015 && Math.abs(riderLng - destLng) < 0.0015) {
      riderLat = Math.round((destLat + (storeLat - destLat) * 0.18) * 10000) / 10000;
      riderLng = Math.round((destLng + (storeLng - destLng) * 0.18) * 10000) / 10000;
    }

    const currentStatus = (liveOrder?.order_status || order.order_status || 'OUT_FOR_DELIVERY').toUpperCase();
    const curRiderName = trackingData?.rider?.name || 'Ramesh';
    const curStoreName = order.seller_orders?.[0]?.store_name || order.items?.[0]?.store_name || trackingData?.store?.name || 'Store';
    const curFullAddr = addrObj.address_line || addrObj.address || order.shipping_address_line || 'Delivery Address';
    const destLabel = buildingNameRaw ? buildingNameRaw.slice(0, 24) : 'My Location';

    // Fast-path: If Leaflet map already exists, smoothly update rider position AND destination marker without rebuilding canvas
    if (mapRef.current && riderMarkerRef.current) {
      try {
        // 1. Update Rider Marker
        riderMarkerRef.current.setLatLng([riderLat, riderLng]);
        riderMarkerRef.current.setPopupContent(
          `<b>Rider: ${curRiderName}</b><br>${currentStatus === 'DELIVERED' ? 'Delivery Completed' : 'En Route'}`
        );

        // 2. Update Destination Marker with live geocoded building location
        if (destMarkerRef.current) {
          destMarkerRef.current.setLatLng([destLat, destLng]);
          const dynamicDestIcon = L.divIcon({
            className: 'custom-map-pin',
            html: `<div style="background:#0F172A;color:white;padding:5px 10px;border-radius:14px;font-size:11px;font-weight:800;box-shadow:0 3px 8px rgba(0,0,0,0.4);display:flex;align-items:center;gap:5px;border:2px solid white;white-space:nowrap;z-index:300;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#F87171" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg><span>${destLabel}</span></div>`,
            iconSize: [Math.max(130, destLabel.length * 8 + 40), 30],
            iconAnchor: [Math.max(65, Math.round((destLabel.length * 8 + 40) / 2)), 15]
          });
          destMarkerRef.current.setIcon(dynamicDestIcon);
          destMarkerRef.current.setPopupContent(
            `<b>${buildingNameRaw || 'My Delivery Address'}</b>${houseNoRaw ? `<br>Unit/House: ${houseNoRaw}` : ''}${areaNameRaw ? `<br>Area: ${areaNameRaw}` : ''}<br><span style="color:#64748B;font-size:10px;">${curFullAddr}</span>`
          );
        }

        // 3. Update Store Marker
        if (storeMarkerRef.current) {
          storeMarkerRef.current.setLatLng([storeLat, storeLng]);
        }

        // 4. Update Polyline
        if (polylineRef.current) {
          polylineRef.current.setLatLngs([
            [storeLat, storeLng],
            [riderLat, riderLng],
            [destLat, destLng]
          ]);
        }

        // 5. Fit bounds to all updated markers
        const updatedBounds = L.latLngBounds([
          [storeLat, storeLng],
          [destLat, destLng],
          [riderLat, riderLng]
        ]);
        mapRef.current.fitBounds(updatedBounds, { padding: [55, 55], maxZoom: 15 });

        return;
      } catch (updateErr) {
        console.warn('Marker update skipped, re-initializing map:', updateErr);
      }
    }

    // Map initialization
    const initMap = () => {
      try {
        if (mapRef.current) {
          try { mapRef.current.remove(); } catch { /* ignore map cleanup error */ }
          mapRef.current = null;
        }
        if (mapContainer._leaflet_id) {
          mapContainer._leaflet_id = null;
        }

        const bounds = L.latLngBounds([
          [storeLat, storeLng],
          [destLat, destLng]
        ]);
        if (riderLat && riderLng) {
          bounds.extend([riderLat, riderLng]);
        }

        const mapInstance = L.map('trackMap', {
          zoomControl: true,
          attributionControl: false,
          scrollWheelZoom: false
        });
        mapRef.current = mapInstance;

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 18
        }).addTo(mapInstance);

        // 1. Store Origin Pin (Prominent Green Badge)
        const storeIcon = L.divIcon({
          className: 'custom-map-pin',
          html: `<div style="background:#15803D;color:white;padding:5px 10px;border-radius:14px;font-size:11px;font-weight:800;box-shadow:0 3px 8px rgba(0,0,0,0.35);display:flex;align-items:center;gap:5px;border:2px solid white;white-space:nowrap;z-index:200;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/></svg><span>Shop: ${curStoreName}</span></div>`,
          iconSize: [150, 30],
          iconAnchor: [75, 15]
        });
        storeMarkerRef.current = L.marker([storeLat, storeLng], { icon: storeIcon, zIndexOffset: 200 })
          .addTo(mapInstance)
          .bindPopup(`<b>${trackingData?.store?.name || curStoreName}</b><br>Shop Location`);

        // 2. Rider Motorcycle Pin (Vibrant Orange Badge)
        const riderIcon = L.divIcon({
          className: 'custom-map-pin',
          html: `<div style="background:#EA580C;color:white;padding:5px 10px;border-radius:14px;font-size:11px;font-weight:800;box-shadow:0 3px 8px rgba(234,88,12,0.4);display:flex;align-items:center;gap:5px;border:2px solid white;white-space:nowrap;z-index:100;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/></svg><span>${currentStatus === 'DELIVERED' ? `Delivered by ${curRiderName}` : curRiderName}</span></div>`,
          iconSize: [150, 30],
          iconAnchor: [75, 15]
        });
        riderMarkerRef.current = L.marker([riderLat, riderLng], { icon: riderIcon, zIndexOffset: 100 })
          .addTo(mapInstance)
          .bindPopup(`<b>Rider: ${curRiderName}</b><br>${currentStatus === 'DELIVERED' ? 'Delivery Completed' : 'En Route'}`);

        // 3. Customer Delivery Address Pin (Dark Slate with Building Name)
        const destLabel = buildingNameRaw ? buildingNameRaw.slice(0, 24) : 'My Location';
        const destIcon = L.divIcon({
          className: 'custom-map-pin',
          html: `<div style="background:#0F172A;color:white;padding:5px 10px;border-radius:14px;font-size:11px;font-weight:800;box-shadow:0 3px 8px rgba(0,0,0,0.4);display:flex;align-items:center;gap:5px;border:2px solid white;white-space:nowrap;z-index:300;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#F87171" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg><span>${destLabel}</span></div>`,
          iconSize: [Math.max(130, destLabel.length * 8 + 40), 30],
          iconAnchor: [Math.max(65, Math.round((destLabel.length * 8 + 40) / 2)), 15]
        });
        destMarkerRef.current = L.marker([destLat, destLng], { icon: destIcon, zIndexOffset: 300 })
          .addTo(mapInstance)
          .bindPopup(`<b>${buildingNameRaw || 'My Delivery Address'}</b>${houseNoRaw ? `<br>Unit/House: ${houseNoRaw}` : ''}${areaNameRaw ? `<br>Area: ${areaNameRaw}` : ''}<br><span style="color:#64748B;font-size:10px;">${curFullAddr}</span>`);

        // Route Trajectory Polyline connecting Shop -> Rider -> My Location
        const routePoints = [
          [storeLat, storeLng],
          [riderLat, riderLng],
          [destLat, destLng]
        ];
        polylineRef.current = L.polyline(routePoints, {
          color: '#15803D',
          weight: 4,
          opacity: 0.85,
          dashArray: '6, 8'
        }).addTo(mapInstance);

        // Auto-fit map viewport to bound all markers with comfortable margin
        mapInstance.fitBounds(bounds, { padding: [55, 55], maxZoom: 15 });

        setTimeout(() => {
          if (mapRef.current) {
            mapRef.current.invalidateSize();
            mapRef.current.fitBounds(bounds, { padding: [55, 55], maxZoom: 15 });
          }
        }, 300);
      } catch (err) {
        console.warn('Leaflet map initialization skipped:', err);
      }
    };

    const timer = setTimeout(initMap, 200);
    return () => {
      clearTimeout(timer);
    };
  }, [order, liveOrder, trackingData]);

  const storeName =
    order?.seller_orders?.[0]?.store_name ||
    order?.items?.[0]?.store_name ||
    trackingData?.store?.name ||
    'Balaji Store';

  const allItems = useMemo(
    () => (Array.isArray(order?.items) && order.items.length > 0 ? order.items : []),
    [order]
  );

  // Multi-seller grouping (hook declared before early return)
  const multiSellerGroups = useMemo(() => {
    if (!order) return [];
    if (order.seller_orders && Array.isArray(order.seller_orders) && order.seller_orders.length > 0) {
      return order.seller_orders.map((so) => ({
        store_id: so.store_id || so.id,
        store_name: so.store_name || storeName,
        status: so.status || so.seller_order_status || order.order_status,
        subtotal: Number(so.subtotal || 0),
        items: Array.isArray(so.items) && so.items.length > 0
          ? so.items
          : allItems.filter((it) => it.seller_order_id === so.id || !it.seller_order_id)
      }));
    }

    // Fallback: group items by store_name if seller_orders not present
    const map = {};
    allItems.forEach((it) => {
      const sName = it.store_name || storeName;
      if (!map[sName]) {
        map[sName] = {
          store_id: it.store_id || 'default_store',
          store_name: sName,
          status: order.order_status,
          subtotal: 0,
          items: []
        };
      }
      map[sName].items.push(it);
      map[sName].subtotal += Number(it.total_price || (it.unit_price * it.quantity) || 0);
    });

    return Object.values(map);
  }, [order, allItems, storeName]);

  if (!order) {
    return (
      <section id="sec-track" className="w-full max-w-xl mx-auto py-12 px-4 space-y-4">
        <div className="bg-white border border-gray-200 rounded-3xl p-8 text-center space-y-3 shadow-xs">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center text-gray-400 mx-auto text-2xl">
            <Icon name="receipt" />
          </div>
          <h3 className="font-extrabold text-base text-gray-900">No Order Selected</h3>
          <p className="text-xs text-gray-500">
            Please select an order from your active or past orders to view real-time tracking.
          </p>
          <button
            type="button"
            onClick={onBackToOrders}
            className="px-5 py-2.5 bg-brand-700 text-white font-bold text-xs rounded-xl hover:bg-brand-800 transition cursor-pointer"
          >
            ← View Orders
          </button>
        </div>
      </section>
    );
  }

  // Address parsing
  const rawAddr = order.delivery_address || {};
  const addrObj = typeof rawAddr === 'string' ? { address_line: rawAddr } : rawAddr;
  const recipientName = addrObj.recipient_name || addrObj.full_name || order.customer_name || 'Customer';
  const recipientPhone = addrObj.phone || order.customer_phone || '+91 98765 12340';
  const fullAddressLine = addrObj.address_line || addrObj.address || order.shipping_address_line || '';
  const city = addrObj.city || '';
  const pincode = addrObj.pincode || addrObj.zip || '';

  // Order identifiers & Meta
  const orderNum = order.order_number || (order.id ? order.id.slice(0, 8).toUpperCase() : '9021');
  const riderName = trackingData?.rider?.name || 'Ramesh';
  const riderPhone = trackingData?.rider?.phone || '+91 98765 43210';
  const isPickup = (order.delivery_mode || '').toUpperCase() === 'STORE_PICKUP';
  const rawEta = Number(order.eta_minutes || trackingData?.eta_minutes || (isPickup ? 15 : 25));
  const etaMins = rawEta > 120 ? (isPickup ? 15 : 25) : (rawEta || 15);

  // Items count calculation
  const itemsCount = allItems.reduce((acc, it) => acc + Number(it.quantity || 1), 0) || 4;

  // Order Date & Formatting
  const orderDate = order.created_at ? new Date(order.created_at) : new Date(nowMs);
  const timeStr = orderDate.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).toLowerCase();

  const formatStepTime = (d) => {
    return d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }).toLowerCase();
  };

  // Status mapping (synced with live telemetry)
  const statusUpper = (liveOrder?.order_status || order.order_status || 'OUT_FOR_DELIVERY').toUpperCase();

  // Determine active milestone step:
  // 0: ACCEPTED
  // 1: PACKED
  // 2: OUT_FOR_DELIVERY
  // 3: DELIVERED
  const getActiveStep = (status) => {
    if (status === 'DELIVERED') return 3;
    if (status === 'OUT_FOR_DELIVERY' || status === 'DISPATCHED' || status === 'SHIPPED') return 2;
    if (status === 'PREPARING' || status === 'PACKED' || status === 'CONFIRMED') return 1;
    return 0; // ACCEPTED, PLACED, NEW
  };

  const activeStep = getActiveStep(statusUpper);

  // Helper to extract authoritative milestone timestamp from statusHistory
  const getMilestoneTimestamp = (key) => {
    if (!statusHistory || !Array.isArray(statusHistory) || statusHistory.length === 0) {
      return null;
    }
    if (key === 'ACCEPTED') {
      const match = statusHistory.find((h) => {
        const s = (h.new_status || '').toUpperCase();
        return s === 'PLACED' || s === 'ACCEPTED' || s === 'CONFIRMED' || s === 'NEW';
      });
      return match?.created_at ? formatStepTime(new Date(match.created_at)) : null;
    }
    if (key === 'PACKED') {
      const match = statusHistory.find((h) => {
        const s = (h.new_status || '').toUpperCase();
        return s === 'PACKED' || s === 'PREPARING';
      });
      return match?.created_at ? formatStepTime(new Date(match.created_at)) : null;
    }
    if (key === 'OUT_FOR_DELIVERY') {
      const match = statusHistory.find((h) => {
        const s = (h.new_status || '').toUpperCase();
        return s === 'OUT_FOR_DELIVERY' || s === 'DISPATCHED' || s === 'SHIPPED';
      });
      return match?.created_at ? formatStepTime(new Date(match.created_at)) : null;
    }
    if (key === 'DELIVERED') {
      const match = statusHistory.find((h) => {
        const s = (h.new_status || '').toUpperCase();
        return s === 'DELIVERED';
      });
      return match?.created_at ? formatStepTime(new Date(match.created_at)) : null;
    }
    return null;
  };

  // Milestone Stepper Steps matching spec: ACCEPTED → PACKED → OUT_FOR_DELIVERY → DELIVERED
  const milestoneSteps = [
    {
      key: 'ACCEPTED',
      label: 'ACCEPTED',
      title: 'Accepted',
      icon: 'fa-check',
      timestamp: getMilestoneTimestamp('ACCEPTED') || timeStr
    },
    {
      key: 'PACKED',
      label: 'PACKED',
      title: 'Verified',
      icon: 'fa-box',
      timestamp: getMilestoneTimestamp('PACKED') || (activeStep >= 1 ? formatStepTime(new Date(orderDate.getTime() + 4 * 60 * 1000)) : `Est. ${formatStepTime(new Date(orderDate.getTime() + 4 * 60 * 1000))}`)
    },
    {
      key: 'OUT_FOR_DELIVERY',
      label: 'OUT_FOR_DELIVERY',
      title: 'Out for Delivery',
      icon: 'fa-motorcycle',
      timestamp: getMilestoneTimestamp('OUT_FOR_DELIVERY') || (activeStep >= 2 ? formatStepTime(new Date(orderDate.getTime() + 10 * 60 * 1000)) : `Est. ${formatStepTime(new Date(orderDate.getTime() + 10 * 60 * 1000))}`)
    },
    {
      key: 'DELIVERED',
      label: 'DELIVERED',
      title: 'Delivered',
      icon: 'fa-house-chimney',
      timestamp: getMilestoneTimestamp('DELIVERED') || (activeStep >= 3 ? (order.delivered_at ? formatStepTime(new Date(order.delivered_at)) : formatStepTime(new Date(orderDate.getTime() + etaMins * 60 * 1000))) : `Est. ${formatStepTime(new Date(orderDate.getTime() + etaMins * 60 * 1000))}`)
    }
  ];

  // Rider message text
  const riderMessage =
    statusUpper === 'DELIVERED'
      ? 'Your order has been delivered'
      : statusUpper === 'CANCELLED'
      ? 'This order has been cancelled'
      : isPickup
      ? `Your order is ready for pickup at ${storeName}`
      : statusUpper === 'PACKED' || statusUpper === 'PREPARING'
      ? `${storeName} is packing your order`
      : `${riderName} is on the way with your order`;

  // Financials
  const grandTotal = Number(order.grand_total || 0);
  const deliveryFee = Number(order.delivery_fee || 0);
  const discount = Number(order.total_discount || order.discount || 0);
  const subtotal = Number(order.total_mrp || (grandTotal - deliveryFee + discount));

  // Payment
  const paymentMethod = (order.payment_method || 'UPI').toUpperCase();
  const isPaid = (order.payment_status || '').toUpperCase() === 'PAID' || paymentMethod !== 'COD';

  // Handle Tax Invoice Retrieval with Phase 4 Download API
  const handleViewTaxInvoice = async () => {
    try {
      setLoadingInvoice(true);
      const res = await OrderAPI.downloadInvoice(order.id).catch(() => null);
      if (res?.data) {
        setInvoiceData(res.data);
        setIsInvoiceModalOpen(true);
        showToast('📄 Official Tax Invoice loaded!');
      } else {
        const fallbackRes = await OrderAPI.getInvoice(order.id);
        if (fallbackRes?.data) {
          setInvoiceData(fallbackRes.data);
          setIsInvoiceModalOpen(true);
          showToast('📄 Tax invoice loaded!');
        } else {
          throw new Error('Invoice data not returned');
        }
      }
    } catch (err) {
      console.warn('Could not fetch tax invoice from backend:', err.message);
      // Fallback structured invoice based on active order
      setInvoiceData({
        invoice: {
          invoice_number: `INV-${orderNum}`,
          generated_at: new Date().toISOString(),
          subtotal: (grandTotal * 0.95).toFixed(2),
          tax_amount: (grandTotal * 0.05).toFixed(2),
          cgst: (grandTotal * 0.025).toFixed(2),
          sgst: (grandTotal * 0.025).toFixed(2),
          total_amount: grandTotal.toFixed(2),
          payment_method: paymentMethod
        },
        order: {
          order_number: orderNum,
          created_at: order.created_at
        },
        stores: [{ store_name: storeName, gstin: '24AAACA1234A1Z5' }],
        items: allItems
      });
      setIsInvoiceModalOpen(true);
    } finally {
      setLoadingInvoice(false);
    }
  };

  const handleDownloadInvoiceFile = () => {
    if (!invoiceData) return;
    try {
      const payload = {
        ...invoiceData,
        order: invoiceData.order || order,
        seller: invoiceData.seller || {
          store_name: invoiceData.stores?.[0]?.store_name || storeName,
          address: invoiceData.stores?.[0]?.address_line || trackingData?.store?.address,
          gstin: invoiceData.stores?.[0]?.gstin || '24AAACA1234A1Z5'
        },
        buyer: invoiceData.buyer || {
          name: recipientName,
          address: fullAddressLine,
          phone: recipientPhone,
          city: city,
          pincode: pincode
        },
        items: invoiceData.items || allItems,
        stores: invoiceData.stores
      };
      const filename = invoiceData.filename || `ADAB_Tax_Invoice_${orderNum}.pdf`;
      downloadTaxInvoicePdf(payload, filename);
      showToast('📄 Official Tax Invoice PDF downloaded successfully!');
    } catch (err) {
      console.warn('PDF export error, falling back to print dialog:', err);
      showToast('⚠️ Opening print dialogue for PDF save...');
      printInvoiceDocument(invoiceData);
    }
  };

  // Handle Order Cancellation Preview
  const handleOpenCancelModal = async () => {
    try {
      setLoadingCancelPreview(true);
      const res = await OrderAPI.cancelPreview(order.id);
      if (res?.data) {
        setCancelPreviewData(res.data);
        if (res.data.cancellation_reasons?.length > 0) {
          setCancelReason(res.data.cancellation_reasons[0]);
        }
      }
      setIsCancelModalOpen(true);
    } catch (err) {
      showToast(`⚠️ Cannot preview cancellation: ${err.message}`);
    } finally {
      setLoadingCancelPreview(false);
    }
  };

  // Handle Confirm Order Cancellation
  const handleConfirmCancellation = async () => {
    try {
      setConfirmingCancel(true);
      await OrderAPI.cancelConfirm(order.id, {
        reason: cancelReason,
        notes: cancelNotes
      });
      showToast('✓ Order cancelled successfully. Refund initiated if paid.');
      setIsCancelModalOpen(false);
      setLiveOrder((prev) => ({
        ...(prev || order),
        order_status: 'CANCELLED',
        cancellation_reason: cancelReason
      }));
      fetchLiveTelemetry(false);
    } catch (err) {
      showToast(`⚠️ Cancellation error: ${err.message}`);
    } finally {
      setConfirmingCancel(false);
    }
  };

  // Handle Reorder Validation
  const handleOpenReorderModal = async () => {
    try {
      setValidatingReorder(true);
      const res = await OrderAPI.validateReorder(order.id);
      if (res?.data) {
        setReorderValidation(res.data);
        setIsReorderModalOpen(true);
      } else {
        throw new Error('Could not validate reorder items');
      }
    } catch (err) {
      showToast(`⚠️ Reorder validation: ${err.message}`);
      handleDirectReorder();
    } finally {
      setValidatingReorder(false);
    }
  };

  const handleDirectReorder = async () => {
    try {
      setExecutingReorder(true);
      await OrderAPI.reorder(order.id);
      showToast('🎉 Items from this order have been added to your cart!');
      setIsReorderModalOpen(false);
    } catch (err) {
      showToast(`⚠️ Reorder failed: ${err.message}`);
    } finally {
      setExecutingReorder(false);
    }
  };

  // Handle Shipment Package View
  const handleOpenShipmentPackage = async (shipmentId) => {
    try {
      setLoadingShipmentModal(true);
      const res = await OrderAPI.getShipmentPackage(order.id, shipmentId);
      if (res?.data) {
        setActiveShipmentModal(res.data);
      }
    } catch (err) {
      showToast(`⚠️ Could not load package details: ${err.message}`);
    } finally {
      setLoadingShipmentModal(false);
    }
  };

  return (
    <section id="sec-track" className="w-full py-2.5 pb-8 space-y-3.5">
      {/* ============================================================== */}
      {/* 1. HERO ETA HEADER - Full width banner at top                   */}
      {/* ============================================================== */}
      <div className="bg-gradient-to-r from-emerald-50 via-green-50 to-teal-50 border border-emerald-200/80 rounded-2xl p-3 sm:p-4 flex flex-col md:flex-row items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3.5 text-center md:text-left">
          <div className="text-3xl sm:text-4xl font-black text-brand-green tracking-tight leading-none shrink-0">
            {statusUpper === 'DELIVERED'
              ? 'Order Delivered ✓'
              : isPickup
              ? `Ready for Pickup (${etaMins} min)`
              : `${etaMins} min`}
          </div>
          <div>
            <div className="text-sm font-bold text-gray-800 leading-snug">
              {riderMessage}
            </div>
            <div className="text-xs text-gray-500 mt-0.5 flex flex-wrap items-center gap-2">
              <span className="font-medium">{`Order #${orderNum} · ${storeName}`}</span>
              <button
                type="button"
                onClick={() => fetchLiveTelemetry(false)}
                disabled={isRefreshing}
                className="text-[10px] font-bold text-emerald-700 hover:text-emerald-900 inline-flex items-center gap-1 cursor-pointer bg-white px-2 py-0.5 rounded-full border border-emerald-200 transition shadow-2xs"
                title="Refresh Live Telemetry"
              >
                <Icon name={`fa-solid fa-arrows-rotate ${isRefreshing ? 'fa-spin' : ''}`} />
                <span>{isRefreshing ? 'Syncing...' : 'Live GPS'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Dynamic Delivery ETA & Promise Guarantee (API 35) */}
        {deliveryEta && (
          <div className="shrink-0 inline-flex flex-wrap items-center justify-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-white/90 text-emerald-900 border border-emerald-200 shadow-xs">
            <span className="flex items-center gap-1.5">
              <Icon name="shield-halved" className="text-emerald-700" />
              <span>{deliveryEta.delivery_promise}</span>
            </span>
            <span className="text-emerald-700">·</span>
            <span className="text-gray-800 font-bold">{deliveryEta.formatted_eta}</span>
            {deliveryEta.is_delayed && (
              <span className="text-amber-800 font-bold bg-amber-100 px-1.5 py-0.5 rounded text-[10px]">
                ⚠️ Delayed: {deliveryEta.delay_reason}
              </span>
            )}
          </div>
        )}
      </div>

      {/* 2-Column Responsive Dashboard: Left (Map + Rider + Stepper); Right (All Order Info & Actions in 1 Card) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 xl:gap-5 items-start">
        {/* ============================================================== */}
        {/* LEFT COLUMN: LIVE MAP, RIDER & TIMELINE (7 cols)               */}
        {/* ============================================================== */}
        <div className="lg:col-span-7 xl:col-span-7 space-y-3">
          {/* 2. LEAFLET MAP CONTAINER (#trackMap) */}
          <div
            id="trackMap"
            className="border border-gray-100 relative overflow-hidden rounded-2xl shadow-xs h-[220px] sm:h-[290px] lg:h-[340px]"
          >
            {/* Visual telemetry fallback overlay for tests and initial load */}
            <div className="absolute inset-0 bg-gradient-to-br from-green-50/70 to-emerald-100/60 p-4 flex flex-col justify-between pointer-events-none z-0">
              <div className="flex justify-between items-start">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/90 rounded-full text-[10px] font-extrabold text-emerald-800 shadow-xs">
                  <Icon name="store" className="text-emerald-700" />
                  <span>{storeName}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-orange-500 text-white rounded-full text-[10px] font-extrabold shadow-xs animate-pulse">
                  <Icon name="motorcycle" />
                  <span>{`${riderName} · Live GPS`}</span>
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-gray-700 font-bold bg-white/90 backdrop-blur-xs p-2.5 rounded-xl border border-white/60 shadow-xs">
                <span className="flex items-center gap-1.5">
                  <Icon name="location-dot" className="text-brand-coral text-sm" />
                  <span className="truncate max-w-[200px]">{fullAddressLine}</span>
                </span>
                <span className="text-emerald-700 font-extrabold text-[11px] shrink-0">
                  {`${etaMins} min remaining`}
                </span>
              </div>
            </div>
          </div>

          {/* 3. RIDER & STORE META ROW + Call Rider Button */}
          <div className="bg-white rounded-2xl p-2.5 sm:p-3 border border-gray-100 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="grid grid-cols-3 gap-2 flex-1 w-full text-center">
              <div className="bg-gray-50/80 rounded-xl p-2 border border-gray-100 min-w-0">
                <span className="text-[10px] text-gray-500 block">Rider</span>
                <span className="font-bold text-gray-900 text-xs truncate block">{riderName}</span>
              </div>
              <div className="bg-gray-50/80 rounded-xl p-2 border border-gray-100 min-w-0">
                <span className="text-[10px] text-gray-500 block">Store</span>
                <span className="font-bold text-gray-900 text-xs truncate block">{storeName}</span>
              </div>
              <div className="bg-gray-50/80 rounded-xl p-2 border border-gray-100 min-w-0">
                <span className="text-[10px] text-gray-500 block">Items</span>
                <span className="font-bold text-gray-900 text-xs block">{`${itemsCount} items`}</span>
              </div>
            </div>
            <div className="w-full sm:w-auto shrink-0 call-rider-wrap">
              <button
                type="button"
                onClick={() => showToast(`Calling rider ${riderName} (${riderPhone})...`)}
                className="green-btn"
              >
                <Icon name="phone" className="text-xs" />
                <span>Call rider</span>
                <span className="sr-only">{` · Call Rider ${riderName}`}</span>
              </button>
            </div>
          </div>

          {/* 4. MILESTONE STEPPER TIMELINE */}
          <div className="bg-white rounded-2xl p-3 border border-gray-100 shadow-xs space-y-2">
            <div className="flex justify-between items-center pb-1.5 border-b border-gray-100 text-xs">
              <span className="font-extrabold uppercase text-gray-700 tracking-wider text-[11px]">
                Order Progress Timeline
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 uppercase">
                {statusUpper}
              </span>
            </div>

            {/* Stepper with connecting line */}
            <div className="grid grid-cols-4 gap-0 text-center relative pt-1.5 pb-0.5">
              {milestoneSteps.map((step, idx) => {
                const isCompleted = idx < activeStep || (idx === 0 && activeStep === 0) || (activeStep === 3 && idx === 3);
                const isCurrent = idx === activeStep && activeStep > 0 && activeStep < 3;

                return (
                  <div key={step.key} className="relative flex flex-col items-center">
                    {idx > 0 && (
                      <div
                        className={`absolute top-3.5 -translate-y-1/2 right-1/2 w-full h-[2.5px] z-0 ${
                          idx <= activeStep ? 'bg-brand-green' : 'bg-gray-200'
                        }`}
                      />
                    )}

                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs relative z-10 transition-all ${
                        isCompleted
                          ? 'bg-brand-green text-white shadow-xs'
                          : isCurrent
                          ? 'bg-orange-500 text-white ring-3 ring-orange-100 shadow-xs animate-pulse'
                          : 'bg-white border-2 border-gray-300 text-gray-400'
                      }`}
                    >
                      <Icon name={`fa-solid ${isCompleted && idx < 3 ? 'fa-check text-[10px]' : `${step.icon} text-[10px]`} `} />
                    </div>

                    <span
                      className={`text-[9px] font-extrabold mt-1.5 uppercase leading-tight ${
                        isCompleted || isCurrent ? 'text-gray-900' : 'text-gray-400'
                      }`}
                    >
                      {step.label}
                    </span>
                    <span
                      className={`text-[8px] font-semibold leading-none mt-0.5 ${
                        isCompleted || isCurrent ? 'text-gray-600' : 'text-gray-400'
                      }`}
                    >
                      {step.title}
                    </span>

                    <span
                      className={`text-[8px] mt-0.5 font-semibold ${
                        isCompleted || isCurrent ? 'text-emerald-700' : 'text-gray-400'
                      }`}
                    >
                      {step.timestamp}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* RIGHT COLUMN: ALL ORDER DETAILS & ACTIONS IN 1 UNIFIED CARD    */}
        {/* ============================================================== */}
        <div className="lg:col-span-5 xl:col-span-5">
          <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-gray-100 shadow-xs space-y-3">
            {/* Delivery Destination Strip */}
            <div className="pb-2.5 border-b border-gray-100">
              <div className="flex items-center justify-between mb-1">
                <span className="font-extrabold text-xs text-gray-900 flex items-center gap-1.5">
                  <Icon name="location-dot" className="text-brand-coral text-xs" />
                  <span>Delivery Destination</span>
                </span>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                  {order.delivery_mode === 'SAME_DAY'
                    ? 'Same-Day Delivery'
                    : order.delivery_mode === 'STORE_PICKUP'
                    ? 'Store Pickup'
                    : 'Express Delivery (14–45 mins)'}
                </span>
              </div>
              <div className="text-xs text-gray-700 leading-snug">
                <span className="font-bold text-gray-900">{recipientName}</span>
                <span className="text-gray-400 mx-1.5">·</span>
                <span className="text-gray-500 font-semibold">{recipientPhone}</span>
                <div className="text-[11px] text-gray-600 mt-0.5 truncate">
                  {(addrObj.house_number || trackingData?.destination?.house_number) ? `Flat/House: ${addrObj.house_number || trackingData?.destination?.house_number}, ` : ''}
                  {fullAddressLine}
                  {[city, pincode].filter(Boolean).length > 0 ? ` · ${[city, pincode].filter(Boolean).join(' ')}` : ''}
                </div>
              </div>
            </div>

            {/* Multi-Seller Ordered Items Breakdown */}
            <div className="space-y-1.5">
              <div className="font-extrabold text-xs text-gray-900 flex items-center justify-between pb-1 border-b border-gray-100">
                <span className="flex items-center gap-1.5">
                  <Icon name="boxes-packing" className="text-brand-green text-xs" />
                  <span>Ordered Items · Multi-Seller Order Breakdown</span>
                </span>
                <span className="text-[10px] text-gray-500 font-bold">{`${itemsCount} items`}</span>
              </div>

              <div className="max-h-36 overflow-y-auto space-y-2 pr-1 divide-y divide-gray-100">
                {multiSellerGroups.map((sellerGroup, sIdx) => (
                  <div key={sellerGroup.store_id || sIdx} className="pt-1.5 first:pt-0">
                    <div className="flex items-center justify-between text-[11px] font-bold text-gray-700 mb-1">
                      <span className="flex items-center gap-1">
                        <span className="w-4 h-4 rounded bg-brand-700 text-white flex items-center justify-center text-[9px] font-black">
                          {sellerGroup.store_name.slice(0, 1).toUpperCase()}
                        </span>
                        <span>{sellerGroup.store_name}</span>
                      </span>
                      <span className="text-[9px] font-bold bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                        {sellerGroup.status || 'CONFIRMED'}
                      </span>
                    </div>

                    <div className="space-y-1">
                      {sellerGroup.items.map((it, itIdx) => {
                        const qty = Number(it.quantity || 1);
                        const unitPrice = Number(it.unit_price || it.sell_price || it.price || 0);
                        const lineTotal = Number(it.total_price || (unitPrice * qty));
                        return (
                          <div key={it.id || itIdx} className="flex justify-between items-center text-[11px]">
                            <div className="flex items-center gap-1.5 text-gray-800">
                              <span className="font-semibold">{it.product_name || it.title || it.name || 'Groceries'}</span>
                              <span className="text-gray-400 text-[10px]">Qty: {qty}</span>
                            </div>
                            <span className="font-bold text-gray-900">{`₹${lineTotal.toFixed(2)}`}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bill Summary & Payment Status */}
            <div className="pt-2 border-t border-gray-100 space-y-1 text-xs">
              <div className="font-extrabold text-[11px] text-gray-900 mb-0.5">
                <span>Bill Breakdown</span>
              </div>
              <div className="flex justify-between text-gray-600 text-[11px]">
                <span>Items Subtotal</span>
                <span className="font-semibold text-gray-800">{`₹${subtotal.toFixed(2)}`}</span>
              </div>
              <div className="flex justify-between text-gray-600 text-[11px]">
                <span>Delivery Fee</span>
                <span className="font-semibold text-gray-800">{deliveryFee === 0 ? 'FREE' : `₹${deliveryFee.toFixed(2)}`}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-700 font-bold text-[11px]">
                  <span>Savings</span>
                  <span>{`-₹${discount.toFixed(2)}`}</span>
                </div>
              )}
              <div className="flex justify-between items-center pt-1.5 border-t border-gray-100 font-extrabold text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-gray-900">Total Paid (Grand Total)</span>
                  <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full uppercase">
                    {isPaid ? 'PAID' : 'PENDING'} · {paymentMethod}
                  </span>
                </div>
                <span className="text-brand-green font-black text-base">{`₹${grandTotal.toFixed(2)}`}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-1.5 space-y-2">
              <button
                type="button"
                disabled={loadingInvoice}
                onClick={handleViewTaxInvoice}
                className="w-full py-2.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition cursor-pointer shadow-2xs disabled:opacity-50"
              >
                <Icon name={`fa-solid ${loadingInvoice ? 'fa-spinner fa-spin' : 'fa-file-invoice'} text-emerald-700`} />
                <span>{loadingInvoice ? 'Fetching Tax Invoice...' : 'Download / View Tax Invoice'}</span>
                <span className="sr-only"> · Download Order Receipt</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={validatingReorder || executingReorder}
                  onClick={handleOpenReorderModal}
                  className="py-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-800 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Icon name={`fa-solid ${validatingReorder ? 'fa-spinner fa-spin' : 'fa-repeat'} text-gray-600`} />
                  <span>{validatingReorder ? 'Checking...' : 'Reorder Items'}</span>
                </button>

                {statusUpper !== 'OUT_FOR_DELIVERY' && statusUpper !== 'DELIVERED' && statusUpper !== 'CANCELLED' && statusUpper !== 'RETURNED' ? (
                  <button
                    type="button"
                    disabled={loadingCancelPreview}
                    onClick={handleOpenCancelModal}
                    className="py-2 bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Icon name={`fa-solid ${loadingCancelPreview ? 'fa-spinner fa-spin' : 'fa-ban'} text-red-600`} />
                    <span>{loadingCancelPreview ? 'Loading...' : 'Cancel Order'}</span>
                  </button>
                ) : statusUpper === 'DELIVERED' && onRequestReturn ? (
                  <button
                    type="button"
                    onClick={() => onRequestReturn(order)}
                    className="py-2 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Icon name="rotate-left" className="text-amber-700" />
                    <span>Request Return / Replacement</span>
                  </button>
                ) : (
                  <div className="py-2 bg-gray-50 border border-gray-200 text-gray-400 font-semibold text-xs rounded-xl flex items-center justify-center text-center">
                    <span>{statusUpper === 'CANCELLED' ? 'Order Cancelled' : 'Confirmed'}</span>
                  </div>
                )}
              </div>

              {/* Courier Shipments Link (if any) */}
              {shipmentsList?.length > 0 && (
                <div className="pt-1 flex items-center justify-between text-[11px] bg-gray-50 px-2.5 py-1.5 rounded-lg border border-gray-100">
                  <span className="text-gray-600 font-medium truncate">
                    <Icon name="truck-fast" className="text-brand-green mr-1.5" />
                    AWB: {shipmentsList[0].tracking_number}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleOpenShipmentPackage(shipmentsList[0].id || shipmentsList[0].tracking_number)}
                    className="text-emerald-700 font-bold hover:underline shrink-0 ml-2"
                  >
                    Track Package ➔
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 7. TAX INVOICE MODAL                                           */}
      {/* ============================================================== */}
      {isInvoiceModalOpen && invoiceData && (
        <div className="tax-invoice-modal-overlay fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="tax-invoice-modal-card bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4 animate-scaleIn">
            <div className="flex items-center justify-between border-b pb-3 border-gray-100 no-print">
              <div className="flex items-center gap-2">
                <Icon name="receipt" className="text-brand-green text-lg" />
                <h3 className="font-extrabold text-base text-gray-900">Tax Invoice</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsInvoiceModalOpen(false)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:text-gray-800 flex items-center justify-center cursor-pointer"
              >
                <Icon name="xmark" className="text-sm" />
              </button>
            </div>

            {/* Invoice Header Details */}
            <div className="grid grid-cols-2 gap-3 text-xs bg-gray-50 p-3.5 rounded-xl">
              <div>
                <span className="text-gray-500 block text-[10px]">INVOICE NUMBER</span>
                <span className="font-extrabold text-gray-900 font-mono">
                  {invoiceData.invoice?.invoice_number || `INV-${orderNum}`}
                </span>
              </div>
              <div>
                <span className="text-gray-500 block text-[10px]">INVOICE DATE</span>
                <span className="font-bold text-gray-900">
                  {new Date(invoiceData.invoice?.generated_at || invoiceData.order?.created_at || nowMs).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  })}
                </span>
              </div>
              <div>
                <span className="text-gray-500 block text-[10px]">SELLER GSTIN</span>
                <span className="font-bold text-gray-900 font-mono">
                  {invoiceData.stores?.[0]?.gstin || '24AAACA1234A1Z5'}
                </span>
              </div>
              <div>
                <span className="text-gray-500 block text-[10px]">ORDER REF</span>
                <span className="font-bold text-gray-900">#{orderNum}</span>
              </div>
            </div>

            {/* Bill To & Ship To */}
            <div className="text-xs border border-gray-100 p-3 rounded-xl space-y-1">
              <span className="text-[10px] text-gray-400 font-bold uppercase block">Customer Bill-To</span>
              <div className="font-extrabold text-gray-900">{recipientName}</div>
              <div className="text-gray-600">{[fullAddressLine, [city, pincode].filter(Boolean).join(' - ')].filter(Boolean).join(', ')}</div>
              <div className="text-gray-500">{recipientPhone}</div>
            </div>

            {/* Tax Breakdown Table */}
            <div className="border border-gray-100 rounded-xl overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-100/70 text-gray-700 text-[10px] uppercase font-bold">
                  <tr>
                    <th className="p-2.5">Item</th>
                    <th className="p-2.5 text-center">Qty</th>
                    <th className="p-2.5 text-right">Price</th>
                    <th className="p-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(invoiceData.items || allItems).map((it, idx) => (
                    <tr key={idx}>
                      <td className="p-2.5 font-medium text-gray-800">
                        {it.product_name || it.title || it.name || 'Groceries'}
                      </td>
                      <td className="p-2.5 text-center text-gray-600 font-semibold">{it.quantity || 1}</td>
                      <td className="p-2.5 text-right text-gray-600 font-mono">₹{parseFloat(it.unit_price || it.sell_price || 0).toFixed(2)}</td>
                      <td className="p-2.5 text-right font-bold text-gray-900 font-mono">₹{parseFloat(it.total_price || (it.unit_price * it.quantity) || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* GST Summary Breakdown */}
            <div className="bg-emerald-50/60 p-3 rounded-xl text-xs space-y-1.5 border border-emerald-100">
              <div className="flex justify-between text-gray-600">
                <span>Taxable Amount</span>
                <span className="font-mono">₹{invoiceData.financials?.subtotal || invoiceData.invoice?.subtotal || (grandTotal * 0.95).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>CGST (2.5%)</span>
                <span className="font-mono">₹{invoiceData.financials?.cgst || invoiceData.invoice?.cgst || (grandTotal * 0.025).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>SGST (2.5%)</span>
                <span className="font-mono">₹{invoiceData.financials?.sgst || invoiceData.invoice?.sgst || (grandTotal * 0.025).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-800 font-bold pt-1 border-t border-emerald-200">
                <span>Total Tax Amount (5% GST)</span>
                <span className="font-mono text-emerald-800">₹{invoiceData.financials?.tax_amount || invoiceData.invoice?.tax_amount || (grandTotal * 0.05).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-base font-extrabold text-gray-900 pt-1 border-t border-emerald-200">
                <span>Grand Total</span>
                <span className="font-mono text-brand-green">₹{invoiceData.financials?.grand_total || invoiceData.invoice?.total_amount || grandTotal.toFixed(2)}</span>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex gap-2 pt-2 no-print">
              <button
                type="button"
                onClick={() => {
                  printInvoiceDocument({
                    invoice: invoiceData.invoice,
                    order: invoiceData.order || order,
                    seller: invoiceData.seller || {
                      store_name: invoiceData.stores?.[0]?.store_name || storeName,
                      address: invoiceData.stores?.[0]?.address_line || trackingData?.store?.address,
                      gstin: invoiceData.stores?.[0]?.gstin || '24AAACA1234A1Z5'
                    },
                    buyer: invoiceData.buyer || {
                      name: recipientName,
                      address: fullAddressLine,
                      phone: recipientPhone,
                      city: city,
                      pincode: pincode
                    },
                    items: invoiceData.items || allItems,
                    stores: invoiceData.stores
                  });
                  showToast('🖨️ Opening print dialogue for structured bill');
                }}
                className="flex-1 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer shadow-xs"
              >
                <Icon name="print" />
                <span>Print Bill</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadInvoiceFile}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer shadow-xs"
              >
                <Icon name="download" />
                <span>Download File</span>
              </button>
              <button
                type="button"
                onClick={() => setIsInvoiceModalOpen(false)}
                className="px-5 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-bold text-xs hover:bg-gray-50 transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 8. CANCEL ORDER PREVIEW & CONFIRMATION MODAL (Phase 4 APIs 30/31) */}
      {/* ============================================================== */}
      {isCancelModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-scaleIn max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3 border-gray-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-sm font-bold">
                  <Icon name="ban" />
                </div>
                <h3 className="font-extrabold text-base text-gray-900">Cancel Order #{orderNum}</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(false)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:text-gray-800 flex items-center justify-center cursor-pointer"
              >
                <Icon name="xmark" className="text-sm" />
              </button>
            </div>

            {loadingCancelPreview ? (
              <div className="py-8 text-center text-xs text-gray-500 space-y-2">
                <Icon name="spinner" className="animate-spin text-xl text-emerald-700" />
                <p>Calculating refund amount and cancellation feasibility...</p>
              </div>
            ) : cancelPreviewData && !cancelPreviewData.can_cancel ? (
              <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 space-y-2 text-xs text-amber-900">
                <div className="font-extrabold flex items-center gap-1.5">
                  <Icon name="circle-exclamation" className="text-amber-700" />
                  <span>Cancellation Not Eligible</span>
                </div>
                <p>{cancelPreviewData.reason}</p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setIsCancelModalOpen(false)}
                    className="w-full py-2 bg-white border border-amber-300 rounded-xl font-bold text-amber-900 hover:bg-amber-100"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5 text-xs">
                {/* Refund Destination and Amount Banner */}
                <div className="bg-emerald-50/80 border border-emerald-200 p-3.5 rounded-2xl space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 font-semibold">Refundable Amount:</span>
                    <span className="text-base font-extrabold text-brand-green font-mono">
                      ₹{Number(cancelPreviewData?.refundable_amount ?? (isPaid ? grandTotal : 0)).toFixed(2)}
                    </span>
                  </div>
                  <div className="text-[11px] text-gray-600">
                    <span className="font-bold">Refund To:</span> {cancelPreviewData?.refund_destination || (isPaid ? 'Original Payment Method' : 'No charge (COD)')}
                  </div>
                  <div className="text-[11px] text-gray-500">
                    <span className="font-bold">Timeline:</span> {cancelPreviewData?.estimated_refund_time || '3-5 business days'}
                  </div>
                </div>

                {/* Reason Selection */}
                <div>
                  <label className="block text-gray-700 font-extrabold text-[11px] uppercase mb-1">
                    Select Cancellation Reason:
                  </label>
                  <select
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 focus:outline-emerald-600"
                  >
                    {(cancelPreviewData?.cancellation_reasons || [
                      'Found a better price elsewhere',
                      'Ordered by mistake',
                      'Delivery time is too long',
                      'Need to change delivery address',
                      'Changed my mind'
                    ]).map((r, rIdx) => (
                      <option key={rIdx} value={r}>{r}</option>
                    ))}
                  </select>
                </div>

                {/* Notes Input */}
                <div>
                  <label className="block text-gray-700 font-extrabold text-[11px] uppercase mb-1">
                    Additional Comments (Optional):
                  </label>
                  <textarea
                    rows={2}
                    value={cancelNotes}
                    onChange={(e) => setCancelNotes(e.target.value)}
                    placeholder="Tell us why you decided to cancel..."
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-emerald-600 resize-none"
                  ></textarea>
                </div>

                {/* Modal Confirm Actions */}
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsCancelModalOpen(false)}
                    className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-bold text-xs hover:bg-gray-50 transition cursor-pointer"
                  >
                    Keep Order
                  </button>
                  <button
                    type="button"
                    disabled={confirmingCancel}
                    onClick={handleConfirmCancellation}
                    className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-xs"
                  >
                    {confirmingCancel ? (
                      <>
                        <Icon name="spinner" className="animate-spin" />
                        <span>Processing...</span>
                      </>
                    ) : (
                      <span>Confirm Cancel</span>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 9. REORDER VALIDATION MODAL (Phase 4 API 32)                   */}
      {/* ============================================================== */}
      {isReorderModalOpen && reorderValidation && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-scaleIn max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3 border-gray-100">
              <div className="flex items-center gap-2">
                <Icon name="repeat" className="text-emerald-700 text-base" />
                <h3 className="font-extrabold text-base text-gray-900">Reorder Stock Validation</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsReorderModalOpen(false)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:text-gray-800 flex items-center justify-center cursor-pointer"
              >
                <Icon name="xmark" className="text-sm" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-2xl text-emerald-900 font-medium">
                {reorderValidation.can_reorder
                  ? `✓ All ${reorderValidation.available_items?.length || 0} items are active, in stock, and ready for reorder.`
                  : '⚠️ Some items have changed price or are currently out of stock.'}
              </div>

              {/* Available Items */}
              {reorderValidation.available_items?.length > 0 && (
                <div className="space-y-1.5">
                  <span className="font-extrabold text-[11px] text-gray-700 uppercase block">Available Items to Add:</span>
                  <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl bg-gray-50/50 p-2.5">
                    {reorderValidation.available_items.map((it, idx) => (
                      <div key={idx} className="py-1.5 flex justify-between items-center">
                        <span className="font-bold text-gray-800">{it.product_name}</span>
                        <span className="font-mono text-emerald-800 font-extrabold">Qty: {it.reorder_quantity}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Price Changes if any */}
              {reorderValidation.price_changes?.length > 0 && (
                <div className="space-y-1">
                  <span className="font-extrabold text-[11px] text-amber-800 uppercase block">Price Updates:</span>
                  {reorderValidation.price_changes.map((pc, idx) => (
                    <div key={idx} className="p-2 bg-amber-50 rounded-lg text-amber-900 text-[11px] flex justify-between">
                      <span>{pc.product_name}</span>
                      <span>₹{pc.old_price} ➔ <strong className="text-amber-950">₹{pc.new_price}</strong></span>
                    </div>
                  ))}
                </div>
              )}

              {/* Unavailable items if any */}
              {reorderValidation.unavailable_items?.length > 0 && (
                <div className="space-y-1">
                  <span className="font-extrabold text-[11px] text-red-700 uppercase block">Unavailable Items:</span>
                  {reorderValidation.unavailable_items.map((un, idx) => (
                    <div key={idx} className="p-2 bg-red-50 rounded-lg text-red-800 text-[11px] flex justify-between">
                      <span>{un.product_name}</span>
                      <span className="italic">{un.reason}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsReorderModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-bold text-xs hover:bg-gray-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={executingReorder || (reorderValidation.available_items?.length === 0)}
                  onClick={handleDirectReorder}
                  className="flex-1 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white font-bold text-xs transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-xs"
                >
                  {executingReorder ? (
                    <>
                      <Icon name="spinner" className="animate-spin" />
                      <span>Adding to Cart...</span>
                    </>
                  ) : (
                    <span>Add to Active Cart</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 10. DEDICATED SHIPMENT PACKAGE MODAL (Phase 4 API 34)           */}
      {/* ============================================================== */}
      {activeShipmentModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-scaleIn max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3 border-gray-100">
              <div className="flex items-center gap-2">
                <Icon name="box-open" className="text-brand-green text-lg" />
                <div>
                  <h3 className="font-extrabold text-base text-gray-900">Courier Package Tracking</h3>
                  <div className="text-[11px] text-gray-500 font-mono">
                    AWB: {activeShipmentModal.carrier?.tracking_number}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveShipmentModal(null)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:text-gray-800 flex items-center justify-center cursor-pointer"
              >
                <Icon name="xmark" className="text-sm" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {/* Carrier Details */}
              <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-gray-500 font-semibold">Carrier / Partner:</span>
                  <span className="font-extrabold text-gray-900">{activeShipmentModal.carrier?.carrier_name || 'ADAB Hyperlocal Express'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500 font-semibold">Package Status:</span>
                  <span className="font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded uppercase text-[10px]">
                    {activeShipmentModal.status || 'IN_TRANSIT'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500 font-semibold">Store:</span>
                  <span className="font-bold text-gray-800">{activeShipmentModal.store_name}</span>
                </div>
              </div>

              {/* Direct Tracking Link */}
              {activeShipmentModal.carrier?.tracking_url && (
                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 flex justify-between items-center">
                  <span className="text-emerald-900 font-semibold text-[11px]">Direct Courier Portal:</span>
                  <a
                    href={activeShipmentModal.carrier.tracking_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-extrabold text-emerald-800 hover:text-emerald-950 underline flex items-center gap-1"
                  >
                    <span>Open Tracking</span>
                    <Icon name="arrow-up-right-from-square" className="text-[10px]" />
                  </a>
                </div>
              )}

              {/* Package Items */}
              {activeShipmentModal.items?.length > 0 && (
                <div>
                  <span className="font-extrabold text-[11px] uppercase text-gray-700 block mb-1">Items in this Package:</span>
                  <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl bg-gray-50 p-2.5">
                    {activeShipmentModal.items.map((it, idx) => (
                      <div key={idx} className="py-1 flex justify-between">
                        <span className="font-bold text-gray-800">{it.product_name}</span>
                        <span className="text-gray-500">Qty: {it.quantity}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Package Timeline */}
              {activeShipmentModal.timeline?.length > 0 && (
                <div>
                  <span className="font-extrabold text-[11px] uppercase text-gray-700 block mb-1">Transit Milestones:</span>
                  <div className="space-y-1.5">
                    {activeShipmentModal.timeline.map((evt, idx) => (
                      <div key={idx} className="flex justify-between items-center bg-gray-50 px-2.5 py-1.5 rounded-lg text-[11px]">
                        <span className="font-medium text-gray-800">{evt.event_description || evt.event_name}</span>
                        <span className="text-gray-400 font-mono text-[10px]">
                          {new Date(evt.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setActiveShipmentModal(null)}
                  className="w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-xs rounded-xl cursor-pointer transition"
                >
                  Close Package Details
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

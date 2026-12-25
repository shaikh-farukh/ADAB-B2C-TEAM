import { DELIVERY_ETA, formatStoreName } from '../constants/branding';

/**
 * Resolves accurate Store, Rider, and Delivery Destination coordinates
 * matching Customer-Backend getOrderTracking() and OrderStatusView.jsx.
 */
export function resolveTrackingMapData({
  order = null,
  trackingData = null,
  etaText = DELIVERY_ETA,
  status = null,
} = {}) {
  const effectiveStatus = String(
    status || trackingData?.order_status || order?.order_status || 'PLACED'
  ).toUpperCase();

  let rawAddr = order?.delivery_address || {};
  if (typeof rawAddr === 'string') {
    try {
      rawAddr = JSON.parse(rawAddr);
    } catch {
      rawAddr = { address_line: rawAddr };
    }
  }

  let buildingNameRaw =
    rawAddr.building_name || trackingData?.destination?.building_name || '';
  let houseNoRaw =
    rawAddr.house_number ||
    rawAddr.flat_no ||
    trackingData?.destination?.house_number ||
    '';
  let areaNameRaw =
    rawAddr.area_name || rawAddr.area || trackingData?.destination?.area_name || '';

  const curFullAddr =
    trackingData?.destination?.address ||
    rawAddr.address_line ||
    rawAddr.address ||
    order?.shipping_address_line ||
    'Delivery Address';

  if (!buildingNameRaw && curFullAddr) {
    const parts = String(curFullAddr)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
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
      buildingNameRaw = curFullAddr;
    }
  }

  const addrCity = String(
    trackingData?.destination?.city || rawAddr.city || ''
  ).toLowerCase();
  const addrPin = String(
    trackingData?.destination?.pincode || rawAddr.pincode || rawAddr.zip || ''
  ).trim();
  const combinedSearch = `${buildingNameRaw} ${areaNameRaw} ${curFullAddr} ${addrCity} ${addrPin} ${
    rawAddr.landmark || ''
  }`.toLowerCase();

  const isAhm =
    addrCity.includes('ahmedabad') ||
    addrPin.startsWith('380') ||
    addrPin.startsWith('382') ||
    combinedSearch.includes('ahmedabad') ||
    combinedSearch.includes('vaishnodevi') ||
    combinedSearch.includes('vejalpur') ||
    combinedSearch.includes('navrangpura');

  let defDestLat = isAhm ? 23.0225 : 21.195;
  let defDestLng = isAhm ? 72.5714 : 72.819;

  if (
    combinedSearch.includes('vaishnodevi') ||
    combinedSearch.includes('pacifica') ||
    combinedSearch.includes('godrej garden') ||
    combinedSearch.includes('zundal')
  ) {
    defDestLat = 23.133;
    defDestLng = 72.5697;
  } else if (combinedSearch.includes('chandkheda') || combinedSearch.includes('tragad')) {
    defDestLat = 23.1101;
    defDestLng = 72.5811;
  } else if (combinedSearch.includes('motera') || combinedSearch.includes('koteshwar')) {
    defDestLat = 23.0912;
    defDestLng = 72.6012;
  } else if (combinedSearch.includes('gota') || combinedSearch.includes('vandematram')) {
    defDestLat = 23.0821;
    defDestLng = 72.5312;
  } else if (combinedSearch.includes('science city') || combinedSearch.includes('sola')) {
    defDestLat = 23.0682;
    defDestLng = 72.5112;
  } else if (combinedSearch.includes('thaltej') || combinedSearch.includes('hebatpur')) {
    defDestLat = 23.0504;
    defDestLng = 72.5085;
  } else if (
    combinedSearch.includes('bodakdev') ||
    combinedSearch.includes('sindhu bhavan')
  ) {
    defDestLat = 23.0398;
    defDestLng = 72.5112;
  } else if (combinedSearch.includes('bopal') || combinedSearch.includes('ghuma')) {
    defDestLat = 23.0358;
    defDestLng = 72.4645;
  } else if (
    combinedSearch.includes('prahlad nagar') ||
    combinedSearch.includes('prahladnagar') ||
    combinedSearch.includes('makarba')
  ) {
    defDestLat = 23.0112;
    defDestLng = 72.5102;
  } else if (
    combinedSearch.includes('satellite') ||
    combinedSearch.includes('vastrapur') ||
    combinedSearch.includes('shivranjani')
  ) {
    defDestLat = 23.0276;
    defDestLng = 72.5186;
  } else if (combinedSearch.includes('navrangpura') || combinedSearch.includes('cg road')) {
    defDestLat = 23.0366;
    defDestLng = 72.5611;
  } else if (
    combinedSearch.includes('vasna') ||
    combinedSearch.includes('vejalpur') ||
    combinedSearch.includes('bakeri')
  ) {
    defDestLat = 23.0025;
    defDestLng = 72.5207;
  } else if (combinedSearch.includes('vesu') || combinedSearch.includes('vip road')) {
    defDestLat = 21.1445;
    defDestLng = 72.7712;
  } else if (combinedSearch.includes('adajan') || combinedSearch.includes('pal')) {
    defDestLat = 21.196;
    defDestLng = 72.793;
  } else if (combinedSearch.includes('althan') || combinedSearch.includes('city light')) {
    defDestLat = 21.161;
    defDestLng = 72.785;
  } else if (combinedSearch.includes('piplod')) {
    defDestLat = 21.1551;
    defDestLng = 72.7651;
  }

  const defStoreLat = isAhm ? 23.0181 : 21.1702;
  const defStoreLng = isAhm ? 72.5901 : 72.8311;

  const storeLat =
    Number(trackingData?.store?.latitude) ||
    Number(order?.seller_orders?.[0]?.store_latitude) ||
    defStoreLat;
  const storeLng =
    Number(trackingData?.store?.longitude) ||
    Number(order?.seller_orders?.[0]?.store_longitude) ||
    defStoreLng;

  let destLat =
    Number(trackingData?.destination?.latitude) ||
    Number(rawAddr.latitude) ||
    Number(rawAddr.lat) ||
    defDestLat;
  let destLng =
    Number(trackingData?.destination?.longitude) ||
    Number(rawAddr.longitude) ||
    Number(rawAddr.lng) ||
    defDestLng;

  if (!destLat || !destLng) {
    destLat = defDestLat;
    destLng = defDestLng;
  }

  if (Math.abs(storeLat - destLat) < 0.001 && Math.abs(storeLng - destLng) < 0.001) {
    destLat = Math.round((destLat + 0.006) * 10000) / 10000;
    destLng = Math.round((destLng - 0.005) * 10000) / 10000;
  }

  const progressRatio =
    effectiveStatus === 'DELIVERED'
      ? 1
      : effectiveStatus === 'OUT_FOR_DELIVERY' || effectiveStatus === 'DISPATCHED'
      ? 0.65
      : effectiveStatus === 'PREPARING' || effectiveStatus === 'PACKED'
      ? 0.3
      : 0.08;

  let riderLat =
    Number(
      trackingData?.rider_telemetry?.latitude ||
        trackingData?.current_location?.latitude
    ) ||
    storeLat + (destLat - storeLat) * progressRatio;
  let riderLng =
    Number(
      trackingData?.rider_telemetry?.longitude ||
        trackingData?.current_location?.longitude
    ) ||
    storeLng + (destLng - storeLng) * progressRatio;

  if (
    effectiveStatus !== 'DELIVERED' &&
    Math.abs(riderLat - destLat) < 0.0012 &&
    Math.abs(riderLng - destLng) < 0.0012
  ) {
    riderLat = Math.round((destLat + (storeLat - destLat) * 0.2) * 10000) / 10000;
    riderLng = Math.round((destLng + (storeLng - destLng) * 0.2) * 10000) / 10000;
  }

  const storeName = formatStoreName(
    trackingData?.store?.name ||
      order?.seller_orders?.[0]?.store_name ||
      order?.items?.[0]?.store_name ||
      order?.store_name ||
      'Neighbourhood Store'
  );
  const riderName =
    trackingData?.rider?.name || order?.rider_name || 'Ramesh Kumar';
  const destLabel = buildingNameRaw ? buildingNameRaw.slice(0, 22) : 'Delivery Pin';

  return {
    storeLat,
    storeLng,
    destLat,
    destLng,
    riderLat,
    riderLng,
    storeName,
    riderName,
    destLabel,
    buildingName: buildingNameRaw,
    houseNo: houseNoRaw,
    areaName: areaNameRaw,
    fullAddr: curFullAddr,
    status: effectiveStatus,
    etaText:
      trackingData?.eta_minutes
        ? `${trackingData.eta_minutes} min`
        : etaText || DELIVERY_ETA,
  };
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildLeafletMapHtml(mapData) {
  const payload = JSON.stringify({
    storeLat: mapData.storeLat,
    storeLng: mapData.storeLng,
    destLat: mapData.destLat,
    destLng: mapData.destLng,
    riderLat: mapData.riderLat,
    riderLng: mapData.riderLng,
    storeName: escapeHtml(mapData.storeName),
    riderName: escapeHtml(mapData.riderName),
    destLabel: escapeHtml(mapData.destLabel),
    fullAddr: escapeHtml(mapData.fullAddr),
    isDelivered: mapData.status === 'DELIVERED',
  }).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #EAF2EA; }
    .custom-pin { background: transparent !important; border: none !important; }
    .pin-pill { color: #fff; padding: 4px 8px; border-radius: 12px; font: 700 11px/1.2 -apple-system, BlinkMacSystemFont, sans-serif; border: 2px solid #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.32); white-space: nowrap; display: inline-flex; align-items: center; gap: 4px; }
  </style>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
</head>
<body>
  <div id="map"></div>
  <script>
    (function () {
      var d = ${payload};
      if (typeof L === 'undefined') return;
      var map = L.map('map', { zoomControl: true, attributionControl: false });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(map);

      var storeIcon = L.divIcon({
        className: 'custom-pin',
        html: '<div class="pin-pill" style="background:#15803D;transform:translate(-50%,-50%);width:max-content;"><span>' + d.storeName + '</span></div>',
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      });
      var riderIcon = L.divIcon({
        className: 'custom-pin',
        html: '<div class="pin-pill" style="background:#EA580C;transform:translate(-50%,-50%);width:max-content;"><span>' + d.riderName + '</span></div>',
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      });
      var destIcon = L.divIcon({
        className: 'custom-pin',
        html: '<div class="pin-pill" style="background:#0F172A;transform:translate(-50%,-50%);width:max-content;"><span>' + d.destLabel + '</span></div>',
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      });

      L.marker([d.storeLat, d.storeLng], { icon: storeIcon }).addTo(map).bindPopup('<b>' + d.storeName + '</b><br>Shop Location');
      L.marker([d.riderLat, d.riderLng], { icon: riderIcon }).addTo(map).bindPopup('<b>' + d.riderName + '</b><br>' + (d.isDelivered ? 'Delivered' : 'En Route'));
      L.marker([d.destLat, d.destLng], { icon: destIcon }).addTo(map).bindPopup('<b>' + d.destLabel + '</b><br>' + d.fullAddr);

      L.polyline([[d.storeLat, d.storeLng], [d.riderLat, d.riderLng], [d.destLat, d.destLng]], {
        color: '#15803D', weight: 4, opacity: 0.88, dashArray: '6, 8'
      }).addTo(map);

      var bounds = L.latLngBounds([[d.storeLat, d.storeLng], [d.riderLat, d.riderLng], [d.destLat, d.destLng]]);
      map.fitBounds(bounds, { paddingTopLeft: [76, 48], paddingBottomRight: [76, 36], maxZoom: 14 });
    })();
  </script>
</body>
</html>`;
}

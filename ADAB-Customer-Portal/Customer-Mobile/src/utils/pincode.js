/**
 * Indian Pincode Auto-detection Utility (Web Parity)
 * Instant offline prefix map + live Indian Postal PIN Code API lookup.
 */

const PINCODE_CACHE = new Map();

const OFFLINE_PREFIX_MAP = {
  '380': { city: 'Ahmedabad', state: 'Gujarat' },
  '382': { city: 'Gandhinagar', state: 'Gujarat' },
  '395': { city: 'Surat', state: 'Gujarat' },
  '394': { city: 'Surat', state: 'Gujarat' },
  '390': { city: 'Vadodara', state: 'Gujarat' },
  '391': { city: 'Vadodara', state: 'Gujarat' },
  '360': { city: 'Rajkot', state: 'Gujarat' },
  '361': { city: 'Jamnagar', state: 'Gujarat' },
  '364': { city: 'Bhavnagar', state: 'Gujarat' },
  '388': { city: 'Anand', state: 'Gujarat' },
  '387': { city: 'Kheda', state: 'Gujarat' },
  '384': { city: 'Mehsana', state: 'Gujarat' },
  '400': { city: 'Mumbai', state: 'Maharashtra' },
  '411': { city: 'Pune', state: 'Maharashtra' },
  '110': { city: 'Delhi', state: 'Delhi' },
  '560': { city: 'Bengaluru', state: 'Karnataka' },
  '500': { city: 'Hyderabad', state: 'Telangana' },
  '600': { city: 'Chennai', state: 'Tamil Nadu' },
  '700': { city: 'Kolkata', state: 'West Bengal' },
  '302': { city: 'Jaipur', state: 'Rajasthan' },
  '226': { city: 'Lucknow', state: 'Uttar Pradesh' },
  '452': { city: 'Indore', state: 'Madhya Pradesh' },
  '462': { city: 'Bhopal', state: 'Madhya Pradesh' },
  '682': { city: 'Kochi', state: 'Kerala' },
  '751': { city: 'Bhubaneswar', state: 'Odisha' },
  '781': { city: 'Guwahati', state: 'Assam' },
  '160': { city: 'Chandigarh', state: 'Chandigarh' },
};

export function getOfflinePincodeHint(pincode) {
  const clean = String(pincode || '').replace(/\D/g, '').slice(0, 6);
  if (clean.length < 3) return null;
  return OFFLINE_PREFIX_MAP[clean.slice(0, 3)] || null;
}

export async function lookupPincode(pincode) {
  const clean = String(pincode || '').replace(/\D/g, '').slice(0, 6);
  if (clean.length !== 6) return null;

  if (PINCODE_CACHE.has(clean)) {
    return PINCODE_CACHE.get(clean);
  }

  const offlineCandidate = getOfflinePincodeHint(clean);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    const res = await fetch(`https://api.postalpincode.in/pincode/${clean}`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data[0]?.Status === 'Success' && data[0]?.PostOffice?.length > 0) {
        const po = data[0].PostOffice[0];
        const result = {
          city: String(po.District || po.Block || po.Circle || offlineCandidate?.city || '').trim(),
          state: String(po.State || offlineCandidate?.state || '').trim(),
          source: 'api',
        };
        if (result.city) {
          PINCODE_CACHE.set(clean, result);
          return result;
        }
      }
    }
  } catch {
    // Fall back to offline prefix lookup when network/API is unavailable
  }

  if (offlineCandidate) {
    const fallback = { ...offlineCandidate, source: 'offline' };
    PINCODE_CACHE.set(clean, fallback);
    return fallback;
  }

  return null;
}

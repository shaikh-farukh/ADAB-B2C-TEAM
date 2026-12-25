import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform } from 'react-native';
import {
  STORAGE_KEYS,
  getJsonStorage,
  getOrCreateSessionToken,
  isValidUuid,
} from '../services/storage';

/**
 * Resolves Customer-Backend URL across Web, iOS Simulator, Android Emulator,
 * and physical Expo Go devices without requiring manual edits in dev.
 */
export function resolveApiBaseUrl() {
  const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (envUrl && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
  }

  // Extract Metro bundler host IP when running on a physical phone via Expo Go
  const scriptUrl = NativeModules?.SourceCode?.scriptURL;
  if (typeof scriptUrl === 'string' && scriptUrl.includes('://')) {
    const match = scriptUrl.match(/^https?:\/\/([^:/]+)/i);
    const host = match?.[1];
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:5002/api/v1`;
    }
  }

  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:5002/api/v1';
  }

  return 'http://localhost:5002/api/v1';
}

export function resolveBackendOrigin() {
  return resolveApiBaseUrl().replace(/\/api\/v1\/?$/, '');
}

export const api = axios.create({
  baseURL: resolveApiBaseUrl(),
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(async (config) => {
  const [token, user, directUserId, sessionToken, selectedAddress, guestLocation] =
    await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKEN),
      getJsonStorage(STORAGE_KEYS.USER),
      AsyncStorage.getItem(STORAGE_KEYS.USER_ID),
      getOrCreateSessionToken(),
      getJsonStorage(STORAGE_KEYS.SELECTED_ADDRESS),
      getJsonStorage(STORAGE_KEYS.GUEST_LOCATION),
    ]);

  let userId = directUserId || user?.id || user?.userId || user?._id || null;
  if (userId && !isValidUuid(String(userId))) {
    userId = null;
  }

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (userId) {
    config.headers['x-user-id'] = String(userId);
    config.headers['x-customer-id'] = String(userId);
  }
  if (sessionToken) {
    config.headers['x-session-token'] = sessionToken;
  }

  const activeLoc = selectedAddress || guestLocation;
  if (activeLoc) {
    if (activeLoc.latitude) {
      config.headers['x-customer-latitude'] = String(activeLoc.latitude);
    }
    if (activeLoc.longitude) {
      config.headers['x-customer-longitude'] = String(activeLoc.longitude);
    }
    const pin = activeLoc.pincode || activeLoc.postal_code || activeLoc.zip;
    if (pin) {
      config.headers['x-customer-pincode'] = String(pin);
    }
    if (activeLoc.city) {
      config.headers['x-customer-city'] = String(activeLoc.city);
    }
  }

  return config;
});

export async function apiRequest(endpoint, options = {}) {
  try {
    const response = await api.request({
      url: endpoint,
      method: options.method || 'GET',
      headers: options.headers || {},
      data: options.body,
      params: options.params,
    });
    return response.data;
  } catch (error) {
    const err = new Error(
      error.response?.data?.message || error.message || 'API request failed'
    );
    err.status = error.response?.status;
    err.code = error.response?.data?.code;
    err.details = error.response?.data?.data;
    throw err;
  }
}

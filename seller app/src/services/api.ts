import axios, { AxiosError } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const TOKEN_KEY = '@adab_auth_token_v1';
export const TOKEN_SOURCE_KEY = '@adab_auth_source_v1';

const normalizeOrigin = (raw: string) =>
  raw
    .trim()
    .replace(/\/+$/, '')
    .replace(/(\/api\/v1\/seller|\/api\/v1|\/api)$/i, '')
    .replace(/\/+$/, '');

const SELLER_ORIGIN = normalizeOrigin(
  process.env.EXPO_PUBLIC_SELLER_API_URL || 'http://localhost:5003'
);

const B2B_ORIGIN = normalizeOrigin(
  process.env.EXPO_PUBLIC_B2B_API_URL || 'http://localhost:5000'
);

export const SELLER_ROOT_URL = `${SELLER_ORIGIN}/api/v1`;
export const SELLER_API_URL = `${SELLER_ORIGIN}/api/v1/seller`;
export const B2B_API_URL = `${B2B_ORIGIN}/api`;

export const sellerRootApi = axios.create({
  baseURL: SELLER_ROOT_URL,
  timeout: 12000,
  headers: { 'Content-Type': 'application/json' },
});

export const sellerApi = axios.create({
  baseURL: SELLER_API_URL,
  timeout: 12000,
  headers: { 'Content-Type': 'application/json' },
});

export const b2bApi = axios.create({
  baseURL: B2B_API_URL,
  timeout: 12000,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

export type AuthSource = 'seller' | 'b2b';

export function setAuthTokens(token: string | null) {
  if (token) {
    const header = `Bearer ${token}`;
    sellerApi.defaults.headers.common.Authorization = header;
    sellerRootApi.defaults.headers.common.Authorization = header;
    b2bApi.defaults.headers.common.Authorization = header;
  } else {
    delete sellerApi.defaults.headers.common.Authorization;
    delete sellerRootApi.defaults.headers.common.Authorization;
    delete b2bApi.defaults.headers.common.Authorization;
  }
}

export async function saveAuthSession(token: string, source: AuthSource) {
  setAuthTokens(token);
  await AsyncStorage.multiSet([
    [TOKEN_KEY, token],
    [TOKEN_SOURCE_KEY, source],
  ]);
}

export async function loadAuthSession(): Promise<{ token: string | null; source: AuthSource | null }> {
  const [[, token], [, source]] = await AsyncStorage.multiGet([TOKEN_KEY, TOKEN_SOURCE_KEY]);
  if (token) {
    setAuthTokens(token);
  }
  return {
    token: token || null,
    source: source === 'seller' || source === 'b2b' ? source : null,
  };
}

export async function clearAuthSession() {
  setAuthTokens(null);
  await AsyncStorage.multiRemove([TOKEN_KEY, TOKEN_SOURCE_KEY]);
}

export function getApiErrorMessage(err: unknown, fallback = 'Request failed. Please check that the backend is running.'): string {
  const axiosErr = err as AxiosError<any>;
  const data = axiosErr?.response?.data;
  if (typeof data?.message === 'string' && data.message.trim()) return data.message;
  if (typeof data?.error === 'string' && data.error.trim()) return data.error;
  if (axiosErr?.message) {
    if (axiosErr.message.includes('Network Error')) {
      return `Cannot reach server (${axiosErr.config?.baseURL || 'backend'}). Make sure both backends are running and CORS allows this origin.`;
    }
    return axiosErr.message;
  }
  return fallback;
}

/**
 * Unwraps common Express response envelopes:
 * { data: [...] }, { data: { items: [...] } }, { items: [...] }, or raw [...]
 */
export function extractArray<T = any>(payload: any): T[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.items)) return payload.data.items;
  if (Array.isArray(payload?.data?.orders)) return payload.data.orders;
  if (Array.isArray(payload?.data?.products)) return payload.data.products;
  if (Array.isArray(payload?.data?.listings)) return payload.data.listings;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.orders)) return payload.orders;
  if (Array.isArray(payload?.products)) return payload.products;
  if (Array.isArray(payload?.listings)) return payload.listings;
  if (Array.isArray(payload?.results)) return payload.results;
  return [];
}

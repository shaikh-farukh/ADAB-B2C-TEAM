import AsyncStorage from '@react-native-async-storage/async-storage';

export const STORAGE_KEYS = {
  SESSION_TOKEN: 'adab_session_token',
  AUTH_TOKEN: 'adab_auth_token',
  USER: 'adab_user',
  USER_ID: 'adab_user_id',
  SELECTED_ADDRESS: 'adab_selected_address',
  GUEST_LOCATION: 'adab_guest_location',
  RECENT_SEARCHES: 'adab_recent_searches',
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

export function createSessionToken() {
  return `session_${Math.random().toString(36).substring(2, 15)}${Date.now().toString(36)}`;
}

export async function getOrCreateSessionToken() {
  try {
    const existing = await AsyncStorage.getItem(STORAGE_KEYS.SESSION_TOKEN);
    if (existing) return existing;
    const fresh = createSessionToken();
    await AsyncStorage.setItem(STORAGE_KEYS.SESSION_TOKEN, fresh);
    return fresh;
  } catch {
    return createSessionToken();
  }
}

export async function resetSessionToken() {
  const fresh = createSessionToken();
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.SESSION_TOKEN, fresh);
  } catch {
    // Ignore storage failures
  }
  return fresh;
}

export async function getJsonStorage(key) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function setJsonStorage(key, value) {
  try {
    if (value === null || value === undefined) {
      await AsyncStorage.removeItem(key);
    } else {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Ignore storage failures
  }
}

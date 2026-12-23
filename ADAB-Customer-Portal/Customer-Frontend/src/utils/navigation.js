/**
 * Navigation fallback helpers — single source of truth for back-button resolution.
 *
 * When a user arrives from inside the app (browser history idx > 0), App.jsx uses
 * `navigate(-1)` so the on-screen back button matches the hardware/browser back button.
 * When there is no prior in-app history (e.g. refresh or direct deep link),
 * `resolveFallbackBackTarget` chooses the safest logical parent screen.
 */

const ACCOUNT_PARENT_TABS = new Set([
  'orders',
  'orderhistory',
  'wishlist',
  'notifications',
  'returns',
  'reviews',
  'help',
  'messages',
  'support',
  'points',
  'rewards',
  'offers',
  'addresses',
  'profile',
  'payments',
  'wallet',
]);

const ACCOUNT_DEFAULT_TABS = new Set([
  'notifications',
  'returns',
  'reviews',
  'points',
  'rewards',
]);

/**
 * Resolves the fallback route (without leading slash) when browser history has no prior entry.
 * @param {string} activeTab
 * @param {boolean} isFromAccount
 * @returns {string}
 */
export function resolveFallbackBackTarget(activeTab = 'home', isFromAccount = false) {
  const clean = String(activeTab || 'home').replace(/^\/+/, '');

  if (clean === 'track' || clean === 'orderhistory') return 'orders';
  if (clean === 'checkout') return 'cart';
  if (clean.startsWith('brands/')) return 'brands';

  if (isFromAccount && ACCOUNT_PARENT_TABS.has(clean)) {
    return 'account';
  }

  if (ACCOUNT_DEFAULT_TABS.has(clean)) {
    return 'account';
  }

  return 'home';
}

/**
 * Returns true if the current React Router history entry has an in-app previous entry.
 * Works safely in SSR/jsdom where `window.history.state` may be null.
 */
export function hasInAppHistory() {
  if (typeof window === 'undefined') return false;
  const idx = window.history?.state?.idx;
  return typeof idx === 'number' && idx > 0;
}


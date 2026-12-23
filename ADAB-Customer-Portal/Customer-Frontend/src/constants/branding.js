/**
 * ADAB Brand & Policy Constants — Single Source of Truth
 *
 * Update delivery ETA, return windows, and currency/text formatting here
 * rather than hard-coding copy inside individual components.
 */

/** Standard hyperlocal delivery estimate shown consistently across the app. */
export const DELIVERY_ETA = '14–45 min';

/**
 * Return policy windows (single source of truth).
 * Confirm/adjust these values to match final business policy:
 * - Standard / non-perishable goods: 7 days
 * - Fresh / perishable items (produce, dairy, bakery, meat, frozen): 24 hours
 */
export const RETURN_WINDOW_STANDARD = '7 days';
export const RETURN_WINDOW_FRESH = '24 hours';

const FRESH_CATEGORY_KEYWORDS = [
  'fresh',
  'veg',
  'vegetable',
  'fruit',
  'dairy',
  'milk',
  'egg',
  'paneer',
  'curd',
  'dahi',
  'butter',
  'bakery',
  'bread',
  'cake',
  'meat',
  'fish',
  'seafood',
  'chicken',
  'frozen',
  'perishable',
  'produce',
  'sabji',
];

/**
 * Returns true when a category name/slug likely represents perishable goods.
 * @param {string} [category]
 * @returns {boolean}
 */
export function isFreshCategory(category = '') {
  const value = String(category || '').toLowerCase();
  if (!value) return false;
  return FRESH_CATEGORY_KEYWORDS.some((kw) => value.includes(kw));
}

/**
 * Returns the standardized return window string for a given product category.
 * @param {string} [category]
 * @returns {string}
 */
export function getReturnWindow(category = '') {
  return isFreshCategory(category) ? RETURN_WINDOW_FRESH : RETURN_WINDOW_STANDARD;
}

/**
 * Formats a currency number cleanly in INR without awkward trailing decimals
 * (e.g. 674.5 -> "₹674.50", 610 -> "₹610").
 * @param {number|string} value
 * @returns {string}
 */
export function formatPrice(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '₹0';
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  })}`;
}

/**
 * Normalizes raw store/entity names to clean Title Case for visual display.
 * Preserves short uppercase acronyms (e.g. "LTD", "LLP", "APMC", "SG").
 * @param {string} name
 * @returns {string}
 */
export function formatStoreName(name = '') {
  const trimmed = String(name || '').trim();
  if (!trimmed) return 'Verified Shop';
  return trimmed
    .split(/\s+/)
    .map((word) => {
      if (word.length <= 3 && word === word.toUpperCase() && /^[A-Z]+$/.test(word)) {
        return word;
      }
      if (/^[A-Z]{2,}&[A-Z]{1,3}$/i.test(word)) {
        return word.toUpperCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

/**
 * Produces consistent 2-letter initials from a store name (e.g. "Gujarat Mega" -> "GM").
 * Single source of truth so Home, Stores, and Live Zone match.
 * @param {string} name
 * @returns {string}
 */
export function getStoreInitials(name = '') {
  const clean = String(name || 'Store')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase() || 'ST';
}

/**
 * Returns true if a promotional expiry date string is strictly in the future.
 * @param {string|number|Date|null|undefined} dateValue
 * @returns {boolean}
 */
export function isFutureDate(dateValue) {
  if (!dateValue) return false;
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() > Date.now();
}


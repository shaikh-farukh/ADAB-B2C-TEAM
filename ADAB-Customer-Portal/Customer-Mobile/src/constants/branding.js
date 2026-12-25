/**
 * ADAB Brand & Policy Constants — Single Source of Truth (Web Parity)
 */

export const DELIVERY_ETA = '14–45 min';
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

export function isFreshCategory(category = '') {
  const value = String(category || '').toLowerCase();
  if (!value) return false;
  return FRESH_CATEGORY_KEYWORDS.some((kw) => value.includes(kw));
}

export function getReturnWindow(category = '') {
  return isFreshCategory(category) ? RETURN_WINDOW_FRESH : RETURN_WINDOW_STANDARD;
}

export function formatPrice(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '₹0';
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  })}`;
}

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

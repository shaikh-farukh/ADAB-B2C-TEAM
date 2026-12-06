/**
 * Returns the category image URL if available, preferring `image_url` from the
 * backend and falling back to `image`, or `null` when missing/blank.
 */
export function getCategoryImage(cat) {
  const raw = cat?.image_url || cat?.image || null;
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return null;
  return trimmed;
}

export const CATEGORY_STYLES = {
  'fruits-vegetables': { icon: '🥦', gradient: 'from-emerald-600 to-green-700' },
  'fresh-produce': { icon: '🥦', gradient: 'from-emerald-600 to-green-700' },
  'dairy-eggs': { icon: '🥛', gradient: 'from-blue-600 to-sky-700' },
  'pantry-staples': { icon: '🌾', gradient: 'from-amber-600 to-yellow-700' },
  'snacks-packaged-foods': { icon: '🍿', gradient: 'from-orange-500 to-amber-600' },
  'snacks-packaged-food': { icon: '🍿', gradient: 'from-orange-500 to-amber-600' },
  'beverages': { icon: '🧃', gradient: 'from-cyan-600 to-blue-700' },
  'beverages-drinks': { icon: '🧃', gradient: 'from-cyan-600 to-blue-700' },
  'personal-care': { icon: '🧴', gradient: 'from-rose-500 to-pink-600' },
  'household-cleaning': { icon: '🧹', gradient: 'from-teal-600 to-emerald-700' },
  'baby-care': { icon: '🍼', gradient: 'from-pink-500 to-rose-600' },
  'meat-seafood': { icon: '🐟', gradient: 'from-red-600 to-rose-700' },
  'spices-edible-oils': { icon: '🌶️', gradient: 'from-red-600 to-orange-700' },
  'spices-oils': { icon: '🌶️', gradient: 'from-red-600 to-orange-700' },
  'fashion-apparel': { icon: '👕', gradient: 'from-purple-600 to-indigo-700' },
  'bakery-confectionery': { icon: '🍞', gradient: 'from-amber-700 to-orange-800' }
};

const KEYWORD_EMOJIS = [
  { match: ['fruit', 'apple', 'banana', 'citrus'], icon: '🍎' },
  { match: ['veg', 'leafy', 'gourd', 'potato', 'onion', 'tomato'], icon: '🥬' },
  { match: ['milk', 'curd', 'dahi', 'paneer', 'tofu'], icon: '🥛' },
  { match: ['butter', 'cheese', 'ghee'], icon: '🧈' },
  { match: ['egg'], icon: '🥚' },
  { match: ['atta', 'flour', 'sooji', 'maida', 'besan', 'rice', 'poha'], icon: '🌾' },
  { match: ['dal', 'pulse', 'rajma', 'chhole'], icon: '🫘' },
  { match: ['sugar', 'jaggery', 'salt'], icon: '🧂' },
  { match: ['biscuit', 'bread', 'bakery', 'rusk', 'khari'], icon: '🍪' },
  { match: ['chip', 'namkeen', 'bhujia', 'makhana', 'snack'], icon: '🍿' },
  { match: ['noodle', 'pasta', 'maggi', 'soup'], icon: '🍜' },
  { match: ['tea', 'coffee'], icon: '☕' },
  { match: ['juice', 'drink', 'soda', 'cola'], icon: '🥤' },
  { match: ['soap', 'bath', 'shampoo', 'hair'], icon: '🧴' },
  { match: ['tooth', 'oral'], icon: '🪥' },
  { match: ['wash', 'detergent', 'laundry', 'dish', 'floor', 'clean'], icon: '🧽' },
  { match: ['diaper', 'wipe', 'baby', 'infant'], icon: '🍼' },
  { match: ['chicken', 'mutton', 'meat', 'poultry'], icon: '🍗' },
  { match: ['fish', 'prawn', 'seafood'], icon: '🐟' },
  { match: ['oil'], icon: '🫗' },
  { match: ['spice', 'masala', 'haldi', 'mirch'], icon: '🌶️' }
];

export function getCategoryStyle(cat) {
  if (!cat) return { icon: '🏷️', gradient: 'from-emerald-700 to-teal-800' };
  if (cat.slug && CATEGORY_STYLES[cat.slug]) {
    return CATEGORY_STYLES[cat.slug];
  }
  const text = `${cat.name || ''} ${cat.slug || ''}`.toLowerCase();
  const kw = KEYWORD_EMOJIS.find(entry => entry.match.some(m => text.includes(m)));
  return {
    icon: kw ? kw.icon : '🏷️',
    gradient: 'from-emerald-700 to-teal-800'
  };
}


/**
 * ADAB Unified Design System Tokens
 * Exact colors & spacing matching ADAB-Shop-Portal & adab_b2b_standalone web apps
 * and the approved Stitch DESIGN.md.
 */
export const COLORS = {
  // Primary Greens
  primaryDark: '#15803D',     // Shop-Frontend brand.dark
  primaryHover: '#166534',    // Shop-Frontend hover
  b2bDarkGreen: '#2E7D32',    // B2B adab.darkGreen
  brandGreen: '#22C55E',      // Shop-Frontend brand.green
  b2bGreen: '#6BCF2D',        // B2B adab.green
  softGreen: '#DCFCE7',       // Active pills, nav highlights, success chips

  // Oranges
  orange: '#F97316',          // Shop-Frontend brand.orange
  b2bOrange: '#F7931E',       // B2B adab.orange
  softOrange: '#FFEDD5',      // Promo / MOQ / pending chip bg

  // Neutrals
  bg: '#F9FAFB',              // App background
  surface: '#FFFFFF',         // Card surface
  surfaceSoft: '#F3F4F6',     // Soft button / input bg
  border: '#E5E7EB',          // Card border
  borderStrong: '#D1D5DB',    // Input border
  heading: '#111827',
  text: '#1F2937',
  textSecondary: '#4B5563',
  textTertiary: '#6B7280',
  muted: '#9CA3AF',

  // Status
  dangerBg: '#FEE2E2',
  dangerText: '#B91C1C',
  warningBg: '#FEF3C7',
  warningText: '#B45309',
  infoBg: '#DBEAFE',
  infoText: '#1D4ED8',

  // AI Copilot Accent (matches web header button)
  aiStart: '#4F46E5',
  aiEnd: '#9333EA',
  aiSoft: '#EEF2FF',
  amberStar: '#FCD34D',

  white: '#FFFFFF',
  black: '#000000',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const RADIUS = {
  sm: 8,
  md: 10,
  lg: 12,
  xl: 16,
  pill: 999,
} as const;

export const SHADOWS = {
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  floating: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 6,
  },
} as const;

export const ROLE_META = {
  seller: {
    label: 'Seller Shop',
    short: 'Seller',
    color: COLORS.primaryDark,
    tint: COLORS.softGreen,
    accent: COLORS.brandGreen,
    icon: 'storefront-outline' as const,
    description: 'B2C shop, POS billing, nearby buy & restock',
  },
  distributor: {
    label: 'Distributor',
    short: 'Distributor',
    color: COLORS.b2bDarkGreen,
    tint: COLORS.softGreen,
    accent: COLORS.b2bGreen,
    icon: 'cube-outline' as const,
    description: 'Bulk orders, warehouse stock & retailer supply',
  },
  manufacturer: {
    label: 'Manufacturer',
    short: 'Manufacturer',
    color: COLORS.primaryDark,
    tint: COLORS.softOrange,
    accent: COLORS.b2bOrange,
    icon: 'business-outline' as const,
    description: 'Products, factory dispatch, distributors & payouts',
  },
} as const;

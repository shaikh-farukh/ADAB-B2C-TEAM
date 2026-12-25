/**
 * ADAB Mobile Design System Tokens (100% Parity with DESIGN.md & Stitch)
 */

export const COLORS = {
  brand: {
    50: '#F0FDF4',
    100: '#DCFCE7',
    200: '#BBF7D0',
    300: '#86EFAC',
    400: '#4ADE80',
    500: '#22C55E',
    600: '#16A34A',
    700: '#15803D',
    800: '#166534',
    900: '#14532D',
  },
  accent: {
    50: '#FFF7ED',
    100: '#FFEDD5',
    200: '#FED7AA',
    500: '#EA580C',
    600: '#C2410C',
    700: '#9A3412',
    cream: '#FFFBEB',
  },
  semantic: {
    success: '#15803D',
    successBg: '#F0FDF4',
    warning: '#B45309',
    warningBg: '#FFFBEB',
    amber50: '#FFFBEB',
    amber200: '#FDE68A',
    amber300: '#FCD34D',
    amber400: '#FBBF24',
    amber500: '#F59E0B',
    etaBg: '#FEF3C7',
    etaText: '#92400E',
    danger: '#DC2626',
    dangerBg: '#FEF2F2',
    heartActive: '#EF4444',
    info: '#0369A1',
    infoBg: '#F0F9FF',
  },
  surface: {
    bg: '#F6F9F6',
    card: '#FFFFFF',
    subtle: '#F8FAFC',
  },
  text: {
    main: '#0F172A',
    muted: '#475569',
    subtle: '#64748B',
    placeholder: '#94A3B8',
    inverse: '#FFFFFF',
  },
  border: {
    subtle: '#E2E8F0',
    strong: '#CBD5E1',
  },
  glass: {
    fill: 'rgba(255, 255, 255, 0.12)',
    pillFill: 'rgba(13, 63, 34, 0.65)',
    border: 'rgba(255, 255, 255, 0.22)',
    bottomNavBg: 'rgba(255, 255, 255, 0.96)',
    bottomNavBorder: 'rgba(226, 232, 240, 0.9)',
    subHeaderBg: 'rgba(255, 255, 255, 0.96)',
    backdrop: 'rgba(2, 6, 23, 0.5)',
  },
};

export const GRADIENTS = {
  header: ['#0D3F22', '#15803D', '#166534'],
  floatingCart: ['#14532D', '#15803D'],
  coupon: ['#C2410C', '#EA580C', '#F97316'],
  pointsHero: ['#F59E0B', '#D97706', '#EA580C'],
};

export const FONTS = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
};

export const TYPE_SCALE = {
  display: 28,
  heading: 20,
  title: 16,
  body: 14,
  caption: 12,
  micro: 11,
  navLabel: 10,
};

export const RADII = {
  card: 16,
  control: 12,
  sheetTop: 24,
  floatingCart: 20,
  pill: 9999,
  badge: 6,
};

export const SHADOWS = {
  card: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  floatingBar: {
    shadowColor: '#15803D',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.32,
    shadowRadius: 16,
    elevation: 8,
  },
  sheet: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 14,
  },
  toast: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 12,
  },
};

export const LAYOUT = {
  pagePaddingX: 14,
  headerPaddingX: 12,
  bottomNavHeight: 62,
  floatingCartBottom: 68,
  floatingCartAbovePdpBottom: 132,
  minTouchTarget: 44,
};

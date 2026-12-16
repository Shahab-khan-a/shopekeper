import { Colors } from '@/constants/theme';
import type { Product, ProductCategory } from '@/types';

/**
 * New Bill v24 local palette (mockup: shopkeeper-html/newbill-colour-tiles.html).
 * Light values are copied 1:1 from the mockup CSS. Dark values are sensible
 * warm-dark equivalents mapped locally — theme.ts tokens are NOT touched.
 */
export interface NbPalette {
  dark: boolean;
  bg: string;
  title: string;
  back: string;
  chipBorder: string;
  chipBg: string;
  chipText: string;
  chipActiveBg: string;
  chipActiveText: string;
  customerSetBg: string;
  customerSetBorder: string;
  customerSetText: string;
  clear: string;
  searchBg: string;
  searchBgFocus: string;
  searchIcon: string;
  searchText: string;
  searchPlaceholder: string;
  toggleBg: string;
  toggleText: string;
  toggleActiveBg: string;
  toggleActiveText: string;
  tileGradient: [string, string];
  tileBorder: string;
  tileSelectedGradient: [string, string];
  tileName: string;
  pricePillBg: string;
  pricePillBorder: string;
  pricePillText: string;
  priceUnitText: string;
  customBg: string;
  customBorder: string;
  customName: string;
  customSub: string;
  emptyText: string;
  sheetBg: string;
  sheetTitle: string;
  sheetSub: string;
  sheetLabel: string;
  fieldBg: string;
  fieldBorder: string;
  fieldText: string;
  presetBg: string;
  presetBorder: string;
  presetText: string;
  snackbarBg: string;
  snackbarBorder: string;
  coachBg: string;
  coachText: string;
  coachBorder: string;
  rowBorder: string;
  rowSub: string;
}

export const NB_LIGHT: NbPalette = {
  dark: false,
  bg: Colors.light.background,
  title: '#0F172A',
  back: '#0F172A',
  chipBorder: '#CBD5E1',
  chipBg: '#FFFFFF',
  chipText: '#475569',
  chipActiveBg: '#0F172A',
  chipActiveText: '#FFFFFF',
  customerSetBg: '#FEF3C7',
  customerSetBorder: '#D97706',
  customerSetText: '#92400E',
  clear: '#DC2626',
  searchBg: '#E9EDF3',
  searchBgFocus: '#EAF6F0',
  searchIcon: '#94A3B8',
  searchText: '#0F172A',
  searchPlaceholder: '#94A3B8',
  toggleBg: '#E6EAF0',
  toggleText: '#334155',
  toggleActiveBg: '#0F172A',
  toggleActiveText: '#FFFFFF',
  tileGradient: ['#FFFFFF', '#F8FAFC'],
  tileBorder: '#E2E8F0',
  tileSelectedGradient: ['#ECFDF5', '#F3FBF6'],
  tileName: '#1E293B',
  pricePillBg: '#EEF0F3',
  pricePillBorder: '#D9DEE6',
  pricePillText: '#0F172A',
  priceUnitText: '#334155',
  customBg: '#FFFFFF',
  customBorder: '#94A3B8',
  customName: '#0F172A',
  customSub: '#334155',
  emptyText: '#94A3B8',
  sheetBg: '#FFFFFF',
  sheetTitle: '#0F172A',
  sheetSub: '#64748B',
  sheetLabel: '#475569',
  fieldBg: '#F8FAFC',
  fieldBorder: '#CBD5E1',
  fieldText: '#0F172A',
  presetBg: '#F8FAFC',
  presetBorder: '#CBD5E1',
  presetText: '#1E293B',
  snackbarBg: '#0F172A',
  snackbarBorder: 'transparent',
  coachBg: '#FFFBEB',
  coachText: '#92400E',
  coachBorder: '#F59E0B',
  rowBorder: '#F1F5F9',
  rowSub: '#64748B',
};

export const NB_DARK: NbPalette = {
  dark: true,
  bg: Colors.dark.background,
  title: '#F8FAFC',
  back: '#F8FAFC',
  chipBorder: Colors.dark.border,
  chipBg: Colors.dark.card,
  chipText: '#CBD5E1',
  chipActiveBg: '#F8FAFC',
  chipActiveText: '#0F172A',
  customerSetBg: '#3A2E10',
  customerSetBorder: '#D97706',
  customerSetText: '#FCD34D',
  clear: '#F87171',
  searchBg: Colors.dark.surfaceSubtle,
  searchBgFocus: '#123128',
  searchIcon: '#94A3B8',
  searchText: '#F8FAFC',
  searchPlaceholder: '#94A3B8',
  toggleBg: Colors.dark.surfaceSubtle,
  toggleText: '#CBD5E1',
  toggleActiveBg: '#F8FAFC',
  toggleActiveText: '#0F172A',
  tileGradient: [Colors.dark.surfaceSubtle, Colors.dark.card],
  tileBorder: Colors.dark.border,
  tileSelectedGradient: ['#0B2E22', '#0E241C'],
  tileName: '#F1F5F9',
  pricePillBg: '#1E293B',
  pricePillBorder: Colors.dark.border,
  pricePillText: '#F8FAFC',
  priceUnitText: '#CBD5E1',
  customBg: Colors.dark.card,
  customBorder: '#64748B',
  customName: '#F8FAFC',
  customSub: '#CBD5E1',
  emptyText: '#94A3B8',
  sheetBg: Colors.dark.card,
  sheetTitle: '#F8FAFC',
  sheetSub: '#94A3B8',
  sheetLabel: '#CBD5E1',
  fieldBg: Colors.dark.surfaceSubtle,
  fieldBorder: Colors.dark.border,
  fieldText: '#F8FAFC',
  presetBg: Colors.dark.surfaceSubtle,
  presetBorder: Colors.dark.border,
  presetText: '#F1F5F9',
  snackbarBg: '#0F172A',
  snackbarBorder: 'rgba(255,255,255,0.18)',
  coachBg: '#3A2E10',
  coachText: '#FDE68A',
  coachBorder: '#F59E0B',
  rowBorder: 'rgba(255,255,255,0.08)',
  rowSub: '#94A3B8',
};

export const nbPalette = (dark: boolean): NbPalette => (dark ? NB_DARK : NB_LIGHT);

/** Fixed v24 accents (same in both modes, straight from the mockup). */
export const NB = {
  emerald: '#059669',
  emeraldDark: '#047857',
  emeraldDeep: '#065F46',
  stepperGradient: ['rgba(5,150,105,0.94)', 'rgba(4,120,87,0.94)'] as [string, string],
  pillGradient: ['#1E293B', '#0F172A'] as [string, string],
  chargeDisabledBg: '#E2E8F0',
  chargeDisabledText: '#475569',
  kgChipBg: 'rgba(15,23,42,0.72)',
  removeBg: '#FEE2E2',
  removeText: '#B91C1C',
  paper: '#FFFDF6',
  paperBorder: '#D6CDB4',
  paperRule: '#B8AE93',
  paperRowDivider: '#E3DCC6',
  paperInk: '#111827',
  paperBody: '#374151',
  paperMuted: '#6B7280',
  paperEmpty: '#9A8F6E',
};

/**
 * Initial-letter avatar tints per category. Grocery / Beverages (mock
 * "Drinks") / Personal Care (mock "Household") are the mockup's exact
 * values; the other six categories get muted tints in the same family.
 */
const TINTS_LIGHT: Record<string, { bg: string; fg: string }> = {
  Kiryana: { bg: '#F0E0C8', fg: '#8A6D1F' },
  Grocery: { bg: '#F3E2B8', fg: '#8A5A00' },
  Beverages: { bg: '#CFE6F5', fg: '#0369A1' },
  Dairy: { bg: '#D9EDE3', fg: '#0F766E' },
  Snacks: { bg: '#F8DCC8', fg: '#9A4A12' },
  Spices: { bg: '#F5D5CB', fg: '#9C3B21' },
  'Personal Care': { bg: '#DDD3F2', fg: '#6D28D9' },
  Bakery: { bg: '#F3E3D3', fg: '#8A5A2B' },
  Others: { bg: '#E2E8F0', fg: '#475569' },
  All: { bg: '#F1EDE3', fg: '#475569' },
};

const TINTS_DARK: Record<string, { bg: string; fg: string }> = {
  Kiryana: { bg: '#453A1C', fg: '#EAD9A8' },
  Grocery: { bg: '#4A3A14', fg: '#F3D38A' },
  Beverages: { bg: '#17384D', fg: '#9CD3F2' },
  Dairy: { bg: '#14382F', fg: '#8FD8C4' },
  Snacks: { bg: '#472A16', fg: '#F5C39A' },
  Spices: { bg: '#47231A', fg: '#F2B39E' },
  'Personal Care': { bg: '#322550', fg: '#C9B8F5' },
  Bakery: { bg: '#43301C', fg: '#EBC9A3' },
  Others: { bg: '#2B3442', fg: '#CBD5E1' },
  All: { bg: '#33302A', fg: '#CBD5E1' },
};

export const categoryTint = (
  category: ProductCategory,
  dark: boolean
): { bg: string; fg: string } =>
  (dark ? TINTS_DARK : TINTS_LIGHT)[category] ?? (dark ? TINTS_DARK : TINTS_LIGHT).Others;

/**
 * Real photo URI or undefined. Demo/seed products carry asset IDs in
 * image/imageUri ('prod_olpers_milk'), which are NOT URIs — feeding them
 * to <Image> renders a blank zone over the letter avatar. Only values
 * that look like loadable URIs count as photos; anything else falls
 * back to the initial-letter avatar.
 */
export const realImageUri = (
  p: Pick<Product, 'image' | 'imageUri'>
): string | undefined => {
  for (const v of [p.image, p.imageUri]) {
    if (!v) continue;
    const s = v.trim();
    if (/^(https?|file|content|data|blob):/i.test(s)) return s;
    if (s.includes('/') && /\.(jpe?g|png|webp|gif|bmp|avif)(\?.*)?$/i.test(s)) return s;
  }
  return undefined;
};

/** Loose = sold by weight. Only unit 'kg' is loose; 'gram' is packed, step 1. */
export const isLoose = (p: Pick<Product, 'unit'>): boolean => p.unit === 'kg';

/** Tap step: loose +500g, packed +1. */
export const stepOf = (p: Pick<Product, 'unit'>): number => (isLoose(p) ? 0.5 : 1);

/** Mockup fmtQty: ×n packed; 500g / 1.5kg loose. */
export const formatQty = (p: Pick<Product, 'unit'>, q: number): string => {
  if (!isLoose(p)) {
    const n = Math.round(q * 100) / 100;
    return '×' + n;
  }
  if (q < 1) return Math.round(q * 1000) + 'g';
  return Math.round(q * 100) / 100 + 'kg';
};

const UNIT_SHORT: Record<string, { en: string; ur: string }> = {
  piece: { en: 'pc', ur: 'عدد' },
  kg: { en: 'kg', ur: 'کلو' },
  packet: { en: 'pkt', ur: 'پیکٹ' },
  litre: { en: 'L', ur: 'لیٹر' },
  dozen: { en: 'dz', ur: 'درجن' },
  gram: { en: 'g', ur: 'گرام' },
  box: { en: 'box', ur: 'ڈبہ' },
};

export const unitShort = (unit: string, language: string): string => {
  const u = UNIT_SHORT[unit];
  if (!u) return unit;
  return language === 'ur' ? u.ur : u.en;
};

/** Display money: nearest rupee, grouped. Display only — never feeds maths. */
export const fmtMoney = (currencySymbol: string, n: number): string =>
  `${currencySymbol} ${Math.round(n).toLocaleString('en-PK')}`;

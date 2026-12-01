export const themeNames = ['green', 'purple', 'blue', 'pink'] as const;
export type ThemeName = typeof themeNames[number];

const common = {
  surface: '#FFFFFF',
  text: '#0F172A',
  textMuted: '#64748B',
  border: '#E2E8F0',
  income: '#047857',
  expense: '#DC2626',
  warning: '#D97706',
  white: '#FFFFFF',
  incomeSoft: '#E5F4EB',
  expenseSoft: '#FDECEC',
} as const;

export const palettes = {
  green: { ...common, forest: '#064E3B', forestDark: '#043A2D', forestSoft: '#D1FAE5', background: '#F8F7FC', tabMuted: '#87938A', cardBorder: '#E2E7E1', decorative: '#047857', cardGradientStart: '#08704F', cardGradientEnd: '#043A2D', cardGradientReachedStart: '#064331', cardGradientReachedEnd: '#032A21', onAccentMuted: '#A7F3D0', onAccentSubtle: '#D1FAE5', progressFill: '#6EE7B7' },
  purple: { ...common, forest: '#6D28D9', forestDark: '#4C1D95', forestSoft: '#EDE9FE', background: '#FAF8FF', tabMuted: '#8B829C', cardBorder: '#E7E0F0', decorative: '#7C3AED', cardGradientStart: '#7C3AED', cardGradientEnd: '#4C1D95', cardGradientReachedStart: '#5B21B6', cardGradientReachedEnd: '#3B0764', onAccentMuted: '#E9D5FF', onAccentSubtle: '#EDE9FE', progressFill: '#C4B5FD' },
  blue: { ...common, forest: '#1D4ED8', forestDark: '#1E3A8A', forestSoft: '#DBEAFE', background: '#F7FAFF', tabMuted: '#7C8DA5', cardBorder: '#DEE7F3', decorative: '#2563EB', cardGradientStart: '#2563EB', cardGradientEnd: '#1E3A8A', cardGradientReachedStart: '#1E40AF', cardGradientReachedEnd: '#172554', onAccentMuted: '#BFDBFE', onAccentSubtle: '#DBEAFE', progressFill: '#93C5FD' },
  pink: { ...common, forest: '#BE185D', forestDark: '#831843', forestSoft: '#FCE7F3', background: '#FFF8FB', tabMuted: '#9A7D8B', cardBorder: '#F0DFE7', decorative: '#DB2777', cardGradientStart: '#BE185D', cardGradientEnd: '#831843', cardGradientReachedStart: '#9D174D', cardGradientReachedEnd: '#500724', onAccentMuted: '#FBCFE8', onAccentSubtle: '#FCE7F3', progressFill: '#F9A8D4' },
} as const;

export type ThemeColors = { readonly [Key in keyof typeof palettes.green]: string };

export const categoryChartColors: Record<ThemeName, readonly string[]> = {
  green: ['#25865A', '#7E9F8C', '#D5A45B', '#8293B8', '#B7A5C9', '#D65B5B', '#5D8D9A', '#9B7A63'],
  purple: ['#7C3AED', '#A78BFA', '#D5A45B', '#8293B8', '#BE86C8', '#D65B5B', '#5D8D9A', '#9B7A63'],
  blue: ['#2563EB', '#60A5FA', '#D5A45B', '#8293B8', '#B7A5C9', '#D65B5B', '#5D8D9A', '#9B7A63'],
  pink: ['#DB2777', '#F472B6', '#D5A45B', '#8293B8', '#B7A5C9', '#D65B5B', '#5D8D9A', '#9B7A63'],
};

export function isThemeName(value: string | null): value is ThemeName {
  return themeNames.some((name) => name === value);
}

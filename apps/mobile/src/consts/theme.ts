// Placeholder tokens until platform-ui exists. Both pairs pass 4.5:1 contrast for text.
export const colors = {
  light: { background: '#FFFFFF', text: '#1A1A1A', secondaryText: '#4D4D4D', accent: '#1F5FAD' },
  dark: { background: '#121212', text: '#F2F2F2', secondaryText: '#BDBDBD', accent: '#8AB4F8' },
} as const

export type ColorScheme = keyof typeof colors

export const typography = {
  screenTitle: 30,
  sectionTitle: 21,
  // Design README: body text 17-18 pt.
  body: 17,
  tabLabel: 14,
} as const

// 200% system text size (design README, section 5).
export const maxFontSizeMultiplier = 2

// Design README: every tap target is at least 48 pt.
export const minTapTarget = 48

export const spacing = {
  screenPadding: 16,
  item: 8,
  section: 24,
} as const

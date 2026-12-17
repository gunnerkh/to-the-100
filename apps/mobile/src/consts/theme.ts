// Placeholder tokens until platform-ui exists. Text pairs pass 4.5:1 contrast; borders pass 3:1.
// No red anywhere: errors and states are shown with words and an icon (design README 1 and 5).
export const colors = {
  light: {
    background: '#FFFFFF',
    text: '#1A1A1A',
    secondaryText: '#4D4D4D',
    accent: '#1F5FAD',
    onAccent: '#FFFFFF',
    border: '#767676',
    selectedBackground: '#E3ECF8',
    surface: '#F4F4F4',
    // Score ring track: 3:1 against the accent fill (build spec 3.1).
    ringTrack: '#C9D6E8',
    // Level pills (build spec 6): Getting started neutral, Good blue, Great green, always with the word.
    levelNeutral: '#EDEDED',
    levelGood: '#E3ECF8',
    levelGreat: '#E2F1E5',
  },
  dark: {
    background: '#121212',
    text: '#F2F2F2',
    secondaryText: '#BDBDBD',
    accent: '#8AB4F8',
    onAccent: '#121212',
    border: '#8C8C8C',
    selectedBackground: '#23324A',
    surface: '#1E1E1E',
    ringTrack: '#2E3A4D',
    levelNeutral: '#2A2A2A',
    levelGood: '#23324A',
    levelGreat: '#1F3A27',
  },
} as const

export type ColorScheme = keyof typeof colors

export const typography = {
  screenTitle: 30,
  sectionTitle: 21,
  // Design README: body text 17-18 pt, secondary text at least 15 pt.
  body: 17,
  secondary: 15,
  scoreNumber: 44,
  tabLabel: 14,
} as const

// 200% system text size (design README, section 5).
export const maxFontSizeMultiplier = 2

// Bottom tab labels grow only up to 1.2x (about 17 pt); design README, section 5 exception (RF-109).
export const tabLabelMaxFontSizeMultiplier = 1.2

// Design README: every tap target is at least 48 pt; the primary button is 52 pt tall.
export const minTapTarget = 48

export const primaryButtonHeight = 52

export const radius = {
  button: 12,
  card: 14,
} as const

export const spacing = {
  screenPadding: 16,
  item: 8,
  // Design README: 8 pt between tap targets; cards use 16 pt padding.
  card: 16,
  section: 24,
} as const

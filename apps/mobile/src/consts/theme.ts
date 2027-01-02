// Morning Garden (docs/design/looks-2026-12-25/tokens.md). theme.test.ts calculates the contrast: text at least 4.5:1,
// control edges and the score arc at least 3:1. No red anywhere: errors and states are shown with words and an icon
// (design README 1 and 5).
export const colors = {
  light: {
    background: '#FFF8EC',
    // Cards, the tab bar and what can be tapped on the page (answers, outlined buttons, fields).
    card: '#FFFFFF',
    // Lines between rows and above a footer. Never the only edge of a control.
    divider: '#F0E4CF',
    text: '#3B2A1A',
    secondaryText: '#6B5744',
    accent: '#A84E0C',
    onAccent: '#FFFFFF',
    // Controls only: a card has no edge.
    border: '#8C7355',
    selectedBackground: '#FFF1D9',
    // Messages, the stepper's value, busy buttons.
    surface: '#F6ECDA',
    sun: '#F2B544',
    onSun: '#3B2A1A',
    // Also the filled part of progress bars, on `ringTrack`.
    scoreArc: '#BD5D14',
    ringTrack: '#EAD9B8',
    // Level pills (build spec 6), always with the word.
    levelNeutral: '#F1E9DC',
    levelGood: '#FBE6C0',
    levelGreat: '#DDE9CC',
    // Behind the icon beside an area's name, the same for every area. Decoration, never a level.
    areaCircle: '#DCEBF7',
    // The quit plan's day card, and the heart's circle in the health agreement.
    highlight: '#FFE6B3',
  },
  dark: {
    background: '#241A12',
    card: '#3B2D21',
    divider: '#59442F',
    text: '#FBEFDD',
    secondaryText: '#D3BFA6',
    accent: '#F0A04B',
    onAccent: '#241A12',
    border: '#A88A5E',
    selectedBackground: '#573F26',
    surface: '#4A3828',
    sun: '#F2B544',
    onSun: '#241A12',
    scoreArc: '#F0A04B',
    ringTrack: '#59442F',
    levelNeutral: '#4A3B2D',
    levelGood: '#59431F',
    levelGreat: '#35472B',
    areaCircle: '#2E3A5A',
    highlight: '#59431F',
  },
} as const

export type ColorScheme = keyof typeof colors

// The page behind a sheet or dialog, in light and dark.
export const backdropColor = 'rgba(0, 0, 0, 0.4)'

export const typography = {
  screenTitle: 29,
  sectionTitle: 21,
  // Design README: body text 17-18 pt, secondary text at least 15 pt.
  body: 17,
  secondary: 15,
  tabLabel: 14,
} as const

export const lineHeights = {
  screenTitle: 36,
  sectionTitle: 27,
  body: 23,
  secondary: 20,
} as const

// 200% system text size (design README, section 5).
export const maxFontSizeMultiplier = 2

// The titles "Health numbers" and "Bring in your steps and sleep" in Azerbaijani: at 200% their long word is wider than a
// small phone (Halimat, 27 Dec 2026).
export const longTitleMaxFontSizeMultiplier = 1.5

// Titles in a dialog: the longest Azerbaijani word then fits on a 360-wide phone (RF-171, Halimat, 23 Dec 2026).
export const dialogTitleMaxFontSizeMultiplier = 1.6

// The strip under a dialog that scrolls, and its arrow.
export const dialogMoreStrip = { height: 32, arrow: 24 } as const

// Bottom tab labels grow only up to 1.2x (about 17 pt); design README, section 5 exception (RF-109).
export const tabLabelMaxFontSizeMultiplier = 1.2

// Design README: every tap target is at least 48 pt; primary and secondary buttons are 56 pt tall.
export const minTapTarget = 48

export const primaryButtonHeight = 56

export const radius = {
  button: 28,
  card: 28,
  // Single-choice answers, fields and other controls that aren't buttons.
  answer: 26,
  // The five faces, and small pictures.
  face: 20,
} as const

export const spacing = {
  screenPadding: 16,
  item: 8,
  // Design README: 8 pt between tap targets; cards use 16 pt padding.
  card: 16,
  cardGap: 12,
  section: 24,
} as const

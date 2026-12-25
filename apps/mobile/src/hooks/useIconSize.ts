import { useWindowDimensions } from 'react-native'

export const maxIconScale = 1.5

// A small icon beside text grows with it, up to 1.5 times its drawn size, so it does not look tiny beside 200% text
// (looks-2026-12-25, notes.md 22).
export const useIconSize = (drawnSize: number): number => Math.round(drawnSize * Math.min(useWindowDimensions().fontScale, maxIconScale))

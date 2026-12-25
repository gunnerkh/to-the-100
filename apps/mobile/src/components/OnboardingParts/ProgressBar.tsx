import { StyleSheet, View, type ViewProps } from 'react-native'
import { useThemeColors } from '../../hooks'

export type ProgressBarProps = Omit<ViewProps, 'style' | 'children'> & {
  // 0 to 1.
  share: number
}

// Every progress bar in the app: 8 high, the filled part with a round end (looks-2026-12-25, notes.md 10 and 17). What a
// screen reader says about it, or that it skips it, comes with the other props.
export const ProgressBar = ({ share, ...viewProps }: ProgressBarProps) => {
  const themeColors = useThemeColors()
  const percent = Math.round(Math.min(1, Math.max(0, share)) * 100)
  return (
    <View {...viewProps} style={[styles.track, { backgroundColor: themeColors.ringTrack }]}>
      <View style={[styles.fill, { backgroundColor: themeColors.scoreArc, width: `${percent}%` }]} />
    </View>
  )
}

const barHeight = 8

const styles = StyleSheet.create({
  track: {
    height: barHeight,
    borderRadius: barHeight / 2,
    overflow: 'hidden',
  },
  fill: {
    height: barHeight,
    borderRadius: barHeight / 2,
  },
})

import type { ComponentRef, ReactNode, Ref } from 'react'
import { ScrollView, StyleSheet, View, type Text } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { longTitleMaxFontSizeMultiplier, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import { keepChooseDataWhole } from '../../japaneseBreaks'
import { AppText } from '../OnboardingParts'
import { TopBar } from '../TopBar'

export type ConnectedPageProps = {
  title: string
  titleRef?: Ref<ComponentRef<typeof Text>>
  onBack: () => void
  testIDs: { screen: string; back: string; title: string }
  children: ReactNode
}

// Connected data and its help page: Back, the title, and everything scrolls.
export const ConnectedPage = ({ title, titleRef, onBack, testIDs, children }: ConnectedPageProps) => {
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID={testIDs.screen} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}>
        <View style={styles.heading}>
          <TopBar onBack={onBack} testID={testIDs.back}>
            <AppText ref={titleRef} variant="title" maxScale={longTitleMaxFontSizeMultiplier} accessibilityLabel={title} testID={testIDs.title}>
              {keepChooseDataWhole(title)}
            </AppText>
          </TopBar>
        </View>
        {children}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.item,
    gap: spacing.cardGap,
  },
  // 16 between the title and what follows.
  heading: {
    marginBottom: spacing.card - spacing.cardGap,
  },
})

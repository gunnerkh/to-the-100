import { useCallback, useEffect, useRef, type ComponentRef } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, useWindowDimensions, View, type Text } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { focusOn } from '../../accessibilityFocus'
import { deletingLineDelayMs, radius, spacing } from '../../consts'
import { useDelayedFlag, useLeaveInFront, useOnboarding, usePastWeek, useThemeColors } from '../../hooks'
import { homeLayoutFor } from '../../homeState'
import { localeFor } from '../../locale'
import { weekDatesLabel } from '../../pastWeeks'
import { ExtraBadges } from '../ExtraBadges'
import { AppText, LoadingLine, StatusMessage, TextLink } from '../OnboardingParts'
import { TopBar } from '../TopBar'
import { WeekAnswers } from './WeekAnswers'
import { WeekAreas } from './WeekAreas'
import { WeekFocusCard } from './WeekFocusCard'
import { WeekScoreCard } from './WeekScoreCard'

export type PastWeekScreenProps = {
  // The review day of the week.
  day: string
  onBack: () => void
}

// An opened past week (docs/design/home-and-pillars.md, Progress tab): read only, without a comparison with another week.
export const PastWeekScreen = ({ day, onBack }: PastWeekScreenProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const layout = homeLayoutFor(useWindowDimensions().fontScale)
  const { services } = useOnboarding()
  const { state, retry } = usePastWeek(day)
  const isSlow = useDelayedFlag(state.status === 'loading', deletingLineDelayMs)
  const locale = localeFor(i18n.language, services.region)
  const title = useRef<ComponentRef<typeof Text> | null>(null)
  const isReady = state.status === 'ready'
  const isGone = state.status === 'gone'

  // Screen-reader focus starts on the title.
  useEffect(() => {
    if (!isReady) return undefined
    const frame = focusOn(title)
    return () => cancelAnimationFrame(frame)
  }, [isReady])

  // `onBack` is a new function on every render of the route.
  const latestOnBack = useRef(onBack)
  latestOnBack.current = onBack
  const { leave } = useLeaveInFront()
  const close = useCallback(() => leave(() => latestOnBack.current()), [leave])
  // Not while a check-in from a reminder is on top: "Back" would close that one.
  useEffect(() => {
    if (isGone) close()
  }, [isGone, close])

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="progress.week" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}>
        <TopBar onBack={close} testID="progress.week.back">
          {state.status === 'ready' ? (
            <AppText variant="title" ref={title} accessibilityLabel={weekDatesLabel(state.week, locale, 'long')} testID="progress.week.title">
              {weekDatesLabel(state.week, locale)}
            </AppText>
          ) : null}
        </TopBar>
        {state.status === 'loading' && isSlow ? <LoadingLine testID="progress.week.loading" /> : null}
        {state.status === 'error' ? (
          <View style={[styles.card, { backgroundColor: themeColors.card }]}>
            <StatusMessage text={t('progress.past.loadError')} testID="progress.week.error" />
            <TextLink isFlush label={t('common.tryAgain')} onPress={retry} testID="progress.week.tryAgain" />
          </View>
        ) : null}
        {state.status === 'ready' ? (
          <>
            <WeekScoreCard week={state.week} layout={layout} locale={locale} />
            {state.focus && state.week.pillar ? <WeekFocusCard pillar={state.week.pillar} focus={state.focus} /> : null}
            <WeekAreas week={state.week} />
            <WeekAnswers answers={state.answers} />
            <ExtraBadges badges={state.extras} title={t('settings.extras.title')} testID="progress.week.extras" />
          </>
        ) : null}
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
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
})

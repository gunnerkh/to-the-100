import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { ConnectStepReturn } from '../../connectStepReturn'
import { addDays } from '../../checkInAnswers'
import { spacing } from '../../consts'
import { useCheckIn, useHomeView, useOnboarding, useOptionalQuitPlan, useOptionalWeeklyReview, useReviewDays, useScoreLoadError, useThemeColors } from '../../hooks'
import { extraBadgesFor } from '../../extraBadges'
import { ExtraBadges } from '../ExtraBadges'
import { AreasSection } from './AreasSection'
import { AreasToAddCard } from './AreasToAddCard'
import { FocusCard } from './FocusCard'
import { HealthAnswersDifferDialog } from './HealthAnswersDifferDialog'
import { HomeHeader } from './HomeHeader'
import { localeFor } from '../../locale'
import { nextReviewWeekday } from '../../reviewDays'
import { formatHomeDate } from './homeFormat'
import { LogNotSavedMessage } from './LogNotSavedMessage'
import { ReviewCard } from './ReviewCard'
import { ScoreCard } from './ScoreCard'
import { Toast } from './Toast'
import { TodayCard } from './TodayCard'
import type { OpenHomeLink } from './types'

// Toasts on Home: changed answers and a saved Snap or say log.
const toastTextKey = { changesSaved: 'common.changesSaved', snapSaved: 'snap.saved' } as const
// The Extras card counts today and the 6 days before (decision 108).
const extrasDays = 7

const toastTestId = {
  changesSaved: 'home.toast.changesSaved',
  snapSaved: 'home.toast.snapSaved',
  weekSaved: 'home.toast.weekSaved',
} as const

export type HomeScreenProps = {
  onOpen: OpenHomeLink
  // Home comes back into view after the Connect step: focus goes to its link, else the Steps row.
  connectStepReturn?: ConnectStepReturn
}

// Home with a score (docs/design/home-and-pillars.md build spec; score display rules H1-H17).
// Default order: header, score card, review card, Today, focus, Your areas, Areas to add, Extras. At 150% text and up the review
// card moves after Today and the Today buttons move under its title (H14); nothing is removed.
export const HomeScreen = ({ onOpen, connectStepReturn }: HomeScreenProps) => {
  const { t, i18n } = useTranslation()
  const insets = useSafeAreaInsets()
  const themeColors = useThemeColors()
  const { services } = useOnboarding()
  const { history: reviewDays } = useReviewDays()
  const { answersFor, checkInDay, toast, toastPlace, dismissToast, logNotSaved, dismissLogNotSaved } = useCheckIn()
  const contentRef = useRef<ViewInstance | null>(null)
  const [messageHeight, setMessageHeight] = useState(0)
  const messageOnHome = logNotSaved?.place === 'home' ? logNotSaved : null
  const home = useHomeView()
  const quitPlan = useOptionalQuitPlan()
  // Areas to add saves into both. Null only in tests that leave their providers out.
  const canAddAreas = useOptionalWeeklyReview() !== null && quitPlan !== null
  // The Smoke-free pill follows an active quit plan (quit-plan 4, build note 5a), for smokers and vapers.
  const quitPhase = quitPlan?.phase ?? null
  const loadError = useScoreLoadError()
  const isLarge = home.layout === 'large'
  const locale = localeFor(i18n.language, services.region)

  const extras = extraBadgesFor(Array.from({ length: extrasDays }, (_, daysAgo) => answersFor(addDays(checkInDay, -daysAgo))))

  const review = home.showReviewCard ? <ReviewCard onOpen={onOpen} isStarted={home.reviewStarted} /> : null

  return (
    // The top inset is outside the scroll view: the status-bar strip stays solid and clear (design README 2, MF-22).
    <View ref={contentRef} collapsable={false} style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="tabs.home" contentContainerStyle={styles.content}>
        <HomeHeader
          greeting={home.greeting}
          date={home.showDate ? formatHomeDate(home.now, i18n.language, services.region) : null}
          showOffline={home.showOffline}
        />
        <ScoreCard
          card={home.scoreCard}
          layout={home.layout}
          failed={loadError !== null}
          // The Today card retries the check-in.
          onRetry={loadError?.source === 'checkIn' ? undefined : loadError?.retry}
          onOpen={onOpen}
        />
        {isLarge ? null : review}
        <TodayCard layout={home.layout} sleep={home.sleep} steps={home.steps} isHealthDataMissing={home.isHealthDataMissing} locale={locale} onOpen={onOpen} connectStepReturn={connectStepReturn} isErrorSilent={loadError !== null} />
        {isLarge ? review : null}
        {home.showFocusCard ? <FocusCard focus={home.focus} onOpen={onOpen} /> : null}
        {home.showAreas && home.result ? <AreasSection result={home.result} quitPhase={quitPhase} onOpen={onOpen} /> : null}
        {home.showAreas && canAddAreas ? <AreasToAddCard layout={home.layout} onOpen={onOpen} /> : null}
        {/* The last card. Hidden with the areas. */}
        {home.showAreas && home.result ? <ExtraBadges badges={extras} title={t('home.extras.title')} testID="home.extras" /> : null}
      </ScrollView>
      {/* Under the list, not over it: it stays until "Close". */}
      {messageOnHome ? (
        <LogNotSavedMessage
          notice={messageOnHome.notice}
          refusedAs={messageOnHome.refusedAs}
          onClose={dismissLogNotSaved}
          onHeight={setMessageHeight}
          testID="home.logNotSaved"
          closeTestID="home.logNotSaved.close"
        />
      ) : null}
      {/* A toast for the check-in sheet is drawn there, on top (CheckInSheet), not here under it. */}
      {toast && toastPlace === 'home' ? (
        <Toast
          // "Week saved. See you next Sunday." names the day of the next review (weekly review section 8).
          text={toast === 'weekSaved' ? t(`weeklyReview.focus.savedToast.${nextReviewWeekday(reviewDays, addDays(checkInDay, 1))}`) : t(toastTextKey[toast])}
          onHide={dismissToast}
          bottom={messageOnHome ? messageHeight + spacing.section : undefined}
          testID={toastTestId[toast]}
        />
      ) : null}
      <HealthAnswersDifferDialog returnFocusRef={contentRef} />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.screenPadding,
    paddingBottom: spacing.section * 2,
    gap: spacing.cardGap,
  },
})

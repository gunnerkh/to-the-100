import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useCheckIn, useFocusOffer, useLeaveInFront, useOnboarding, useQuitPlan, useThemeColors, useWeeklyReview } from '../../hooks'
import { canCalculateScore } from '../../onboardingFlow'
import { OnboardingStorageErrorView } from '../OnboardingProvider'
import { AlcoholEntry, type AlcoholEntryPlace } from './AlcoholEntry'
import { ClosePeopleEntry, GroupsEntry, PurposeEntry } from './AnswerEntries'
import { MeasureEntry } from './MeasureEntry'
import { StrengthEntry } from './StrengthEntry'
import { TobaccoEntry } from './TobaccoEntry'
import type { EntryProps, EntryQuestion } from './types'

export type AddEntryScreenProps = {
  question: EntryQuestion
  // To where the person came from (home-and-pillars, A5).
  onClose: () => void
  // The health agreement is off: these questions aren't asked.
  onHome: () => void
  // Where the alcohol question was opened.
  place?: AlcoholEntryPlace
}

// One missing answer: the question of setup or of the weekly review on its own page, saved in the same place
// (home-and-pillars, A4).
export const AddEntryScreen = (props: AddEntryScreenProps) => {
  const { status, healthConsent } = useOnboarding()
  const { status: weeklyStatus } = useWeeklyReview()
  const { status: quitPlanStatus } = useQuitPlan()
  const { status: checkInStatus } = useCheckIn()
  const { isLoadingAlcoholLogs } = useFocusOffer()
  if (status === 'error') return <OnboardingStorageErrorView />
  // The stored answers decide what the screen starts with. Without the agreement they are never read.
  const isReading =
    weeklyStatus === 'loading' ||
    (props.question === 'tobacco' && quitPlanStatus === 'loading') ||
    // The safety note is there from the start or not at all.
    (props.question === 'alcohol' && (checkInStatus === 'loading' || isLoadingAlcoholLogs))
  if (status === 'loading' || (canCalculateScore(healthConsent) && isReading)) return <Loading />
  return <LoadedEntry {...props} />
}

const Loading = () => {
  const themeColors = useThemeColors()
  return (
    <View testID="area.add.loading" style={[styles.loading, { backgroundColor: themeColors.background }]}>
      <ActivityIndicator color={themeColors.accent} />
    </View>
  )
}

const LoadedEntry = ({ question, onClose, onHome, place }: AddEntryScreenProps) => {
  const hasConsent = canCalculateScore(useOnboarding().healthConsent)
  const { leave } = useLeaveInFront()
  const close = useCallback(() => leave(onClose), [leave, onClose])

  useEffect(() => {
    if (hasConsent) return undefined
    // A frame later: an open window closes first, and is not removed together with the screen (AppModal).
    const frame = requestAnimationFrame(() => leave(onHome))
    return () => cancelAnimationFrame(frame)
  }, [hasConsent, leave, onHome])

  const entryProps = { onSaved: close, onBack: close }
  switch (question) {
    case 'height':
    case 'waist':
      return <MeasureEntry kind={question} isShown={hasConsent} {...entryProps} />
    case 'weight':
      return <WeightEntry isShown={hasConsent} {...entryProps} />
    case 'strength':
      return hasConsent ? <StrengthEntry {...entryProps} /> : null
    case 'closePeople':
      return hasConsent ? <ClosePeopleEntry {...entryProps} /> : null
    case 'groups':
      return hasConsent ? <GroupsEntry {...entryProps} /> : null
    case 'purpose':
      return hasConsent ? <PurposeEntry {...entryProps} /> : null
    case 'alcohol':
      return hasConsent ? <AlcoholEntry place={place} {...entryProps} /> : null
    case 'tobacco':
      return hasConsent ? <TobaccoEntry {...entryProps} /> : null
  }
}

// The weight says nothing about Body without the height, so a missing height comes first. Each is saved by itself.
const WeightEntry = ({ isShown, onSaved, onBack }: EntryProps & { isShown: boolean }) => {
  const { heightCm } = useOnboarding().answers.profile
  const [asksHeight] = useState(heightCm === null)
  const [kind, setKind] = useState<'height' | 'weight'>(asksHeight ? 'height' : 'weight')
  const toHeight = useCallback(() => setKind('height'), [])
  const toWeight = useCallback(() => setKind('weight'), [])
  return (
    <MeasureEntry
      key={kind}
      kind={kind}
      isShown={isShown}
      onSaved={kind === 'height' ? toWeight : onSaved}
      onBack={asksHeight && kind === 'weight' ? toHeight : onBack}
    />
  )
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
})

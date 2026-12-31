import type { HealthSaveRefusal } from '@tothe100/platform-storage'
import { useCallback, useEffect, useState } from 'react'
import { useCheckIn, useFocusOffer, useLeaveInFront, useOnboarding, useQuitPlan, useWeeklyReview } from '../../hooks'
import type { DrinkingQuestion } from '../../onboardingAnswers'
import { notSavedToast } from '../../notSavedToast'
import { canCalculateScore } from '../../onboardingFlow'
import { OnboardingStorageErrorView } from '../OnboardingProvider'
import { AlcoholEntry, type AlcoholEntryPlace } from './AlcoholEntry'
import { ClosePeopleEntry, GroupsEntry, PurposeEntry } from './AnswerEntries'
import { EntryLoading } from './EntryLoading'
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
  // One of the three questions under "Yes".
  onOpenAlcoholQuestion: (question: DrinkingQuestion) => void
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
  if (status === 'loading' || (canCalculateScore(healthConsent) && isReading)) return <EntryLoading />
  return <LoadedEntry {...props} />
}

const LoadedEntry = ({ question, onClose, onHome, place, onOpenAlcoholQuestion }: AddEntryScreenProps) => {
  const hasConsent = canCalculateScore(useOnboarding().healthConsent)
  const { leave, openOnTop, isInFront } = useLeaveInFront()
  const close = useCallback(() => leave(onClose), [leave, onClose])

  useEffect(() => {
    if (hasConsent) return undefined
    // A frame later: an open window closes first, and is not removed together with the screen (AppModal).
    const frame = requestAnimationFrame(() => leave(onHome))
    return () => cancelAnimationFrame(frame)
  }, [hasConsent, leave, onHome])

  const closeAsRefused = (refusedAs: HealthSaveRefusal) => {
    // Not inside `leave`: the page may have closed by itself already.
    notSavedToast.show(refusedAs)
    leave(onHome)
  }

  // A second quick tap opens nothing: the question would be there twice.
  const openAlcoholQuestion = (opened: DrinkingQuestion): boolean => {
    if (!isInFront()) return false
    openOnTop(() => onOpenAlcoholQuestion(opened))
    return true
  }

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
      return hasConsent ? <AlcoholEntry place={place} onOpenQuestion={openAlcoholQuestion} {...entryProps} /> : null
    case 'tobacco':
      return hasConsent ? <TobaccoEntry onRefused={closeAsRefused} {...entryProps} /> : null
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

import type { HealthSaveRefusal } from '@tothe100/platform-storage'
import { useCallback, useEffect } from 'react'
import { useLeaveInFront, useOnboarding } from '../../hooks'
import { canCalculateScore } from '../../onboardingFlow'
import { notSavedToast } from '../../notSavedToast'
import type { ProfilePage, SaveProfile } from '../../profileFields'
import { ProfileChoiceEntry } from './ProfileChoiceEntry'
import { ProfileGate } from './ProfileGate'
import { ProfileNumberEntry } from './ProfileNumberEntry'
import { ProfileTobaccoEntry } from './ProfileTobaccoEntry'

export type ProfileEntryScreenProps = {
  field: ProfilePage
  // The profile's own fields; the tobacco answer has its own save.
  save: SaveProfile
  onOpenQuitPlan: () => void
  onClose: () => void
}

// One row of Profile on its own page.
export const ProfileEntryScreen = (props: ProfileEntryScreenProps) => (
  <ProfileGate hasTobacco={props.field === 'tobacco'}>
    <LoadedEntry {...props} />
  </ProfileGate>
)

// The wheelchair and tobacco questions close when the health agreement is off (profile 2).
const LoadedEntry = ({ field, save, onOpenQuitPlan, onClose }: ProfileEntryScreenProps) => {
  const isAsked = (field !== 'wheelchair' && field !== 'tobacco') || canCalculateScore(useOnboarding().healthConsent)
  const { leave, openOnTop } = useLeaveInFront()
  const close = useCallback(() => leave(onClose), [leave, onClose])
  useEffect(() => {
    if (!isAsked) close()
  }, [close, isAsked])
  const closeAsRefused = (refusedAs: HealthSaveRefusal) => {
    // Not inside `leave`: the page may have closed by itself already, when the agreement went off.
    notSavedToast.show(refusedAs)
    close()
  }
  if (!isAsked) return null
  if (field === 'tobacco') return <ProfileTobaccoEntry onSaved={close} onRefused={closeAsRefused} onBack={close} onOpenPlan={() => openOnTop(onOpenQuitPlan)} />
  const props = { save, onSaved: close, onBack: close }
  return field === 'birthYear' || field === 'height' ? <ProfileNumberEntry field={field} {...props} /> : <ProfileChoiceEntry field={field} {...props} />
}

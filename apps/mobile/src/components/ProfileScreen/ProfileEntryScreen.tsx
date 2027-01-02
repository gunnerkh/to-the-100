import { useCallback, useEffect } from 'react'
import { useLeaveInFront, useLeaveRefused, useOnboarding } from '../../hooks'
import { canCalculateScore } from '../../onboardingFlow'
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
  const { healthConsent } = useOnboarding()
  const isAsked = (field !== 'wheelchair' && field !== 'tobacco') || canCalculateScore(healthConsent)
  const { leave: leaveInFront, openOnTop } = useLeaveInFront()
  const { leave, leaveRefused } = useLeaveRefused(leaveInFront)
  const close = useCallback(() => leave(onClose), [leave, onClose])
  useEffect(() => {
    if (!isAsked) close()
  }, [close, isAsked])
  if (!isAsked) return null
  if (field === 'tobacco') return <ProfileTobaccoEntry onSaved={close} onRefused={(refusedAs) => leaveRefused(refusedAs, onClose)} onBack={close} onOpenPlan={() => openOnTop(onOpenQuitPlan)} />
  const props = { save, onSaved: close, onBack: close }
  return field === 'birthYear' || field === 'height' ? <ProfileNumberEntry field={field} {...props} /> : <ProfileChoiceEntry field={field} onRefused={(refusedAs) => leaveRefused(refusedAs, onClose)} {...props} />
}

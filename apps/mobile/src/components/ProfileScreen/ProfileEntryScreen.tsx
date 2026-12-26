import { useCallback, useEffect } from 'react'
import { useLeaveInFront, useOnboarding } from '../../hooks'
import { canCalculateScore } from '../../onboardingFlow'
import type { ProfileField, SaveProfile } from '../../profileFields'
import { ProfileChoiceEntry } from './ProfileChoiceEntry'
import { ProfileGate } from './ProfileGate'
import { ProfileNumberEntry } from './ProfileNumberEntry'

export type ProfileEntryScreenProps = {
  field: ProfileField
  save: SaveProfile
  onClose: () => void
}

// One row of Profile on its own page.
export const ProfileEntryScreen = (props: ProfileEntryScreenProps) => (
  <ProfileGate>
    <LoadedEntry {...props} />
  </ProfileGate>
)

// The wheelchair question closes when the health agreement is off (profile 2).
const LoadedEntry = ({ field, save, onClose }: ProfileEntryScreenProps) => {
  const isAsked = field !== 'wheelchair' || canCalculateScore(useOnboarding().healthConsent)
  const { leave } = useLeaveInFront()
  const close = useCallback(() => leave(onClose), [leave, onClose])
  useEffect(() => {
    if (!isAsked) close()
  }, [close, isAsked])
  if (!isAsked) return null
  const props = { save, onSaved: close, onBack: close }
  return field === 'birthYear' || field === 'height' ? <ProfileNumberEntry field={field} {...props} /> : <ProfileChoiceEntry field={field} {...props} />
}

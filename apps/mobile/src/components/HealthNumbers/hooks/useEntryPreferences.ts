import { defaultHealthNumberSettings } from '@tothe100/platform-storage'
import { useEffect, useState } from 'react'
import type { HealthNumberEntryPreferences, HealthNumberEntryServices } from '../types'

const defaultPreferences: HealthNumberEntryPreferences = { settings: defaultHealthNumberSettings, lastTypes: {} }

/** The remembered units and test types. Null while they are read. */
export const useEntryPreferences = (services: HealthNumberEntryServices, hasConsent: boolean): HealthNumberEntryPreferences | null => {
  const [preferences, setPreferences] = useState<HealthNumberEntryPreferences | null>(null)

  useEffect(() => {
    let isActive = true
    // A failed read is not a reason to stop someone typing a reading: the market defaults are used instead.
    services.loadPreferences().then(
      (loaded) => isActive && setPreferences(loaded),
      () => isActive && setPreferences(defaultPreferences),
    )
    return () => {
      isActive = false
    }
  }, [services])

  // What the person measured before is health information too.
  if (!hasConsent && preferences !== null && preferences !== defaultPreferences) setPreferences(defaultPreferences)
  return preferences
}

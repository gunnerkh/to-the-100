import { useCallback, useEffect, useRef, useState } from 'react'
import type { AiConsentGate, HealthText } from '../aiConsent'

// The health-data text a consent screen shows, null until it is read. `reload` after an answer that was not stored: the
// country or the required version may have changed while the screen was open.
export const useHealthText = (gate: AiConsentGate): { text: HealthText | null; reload: () => void } => {
  const [text, setText] = useState<HealthText | null>(null)
  const isMounted = useRef(true)

  const reload = useCallback(() => {
    void gate.healthText().then((read) => {
      if (isMounted.current) setText(read)
    })
  }, [gate])

  useEffect(() => {
    isMounted.current = true
    reload()
    return () => {
      isMounted.current = false
    }
  }, [reload])

  return { text, reload }
}

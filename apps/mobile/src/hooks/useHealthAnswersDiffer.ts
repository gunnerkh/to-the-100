import { NavigationContext } from 'expo-router/react-navigation'
import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { logStorageFailure } from '../storageFailureLog'
import { useOptionalAppLock } from './useAppLock'
import { useOnboarding } from './useOnboarding'

/** Whether this screen is in front now. Without navigation (component tests) always true. */
const useIsInFront = (): boolean => {
  const navigation = useContext(NavigationContext)
  const [isInFront, setIsInFront] = useState(() => navigation?.isFocused() ?? true)
  useEffect(() => {
    if (!navigation) return undefined
    setIsInFront(navigation.isFocused())
    const stopFocus = navigation.addListener('focus', () => setIsInFront(true))
    const stopBlur = navigation.addListener('blur', () => setIsInFront(false))
    return () => {
      stopFocus()
      stopBlur()
    }
  }, [navigation])
  return isInFront
}

/**
 * The dialog on Home about two different answers on health information (RF-226, architecture 5.3.13, section 7): at once
 * while Home is in front, else the next time it is, once. Read again just before it shows and after each change, so it is
 * gone after a newer answer. "OK" and Back store no consent decision.
 */
export const useHealthAnswersDiffer = (): { isShown: boolean; close: () => void } => {
  const { services, status, completed, needsAppUpdate } = useOnboarding()
  const answersDiffer = services.healthAnswersDiffer
  const lock = useOptionalAppLock()?.snapshot
  const isInFront = useIsInFront()
  // Me then says "Update the app", so the way back on in the text isn't there.
  const canShow = isInFront && status === 'ready' && completed && !needsAppUpdate
  // The lock covers a dialog that is open, so it only keeps a new one waiting. The open one still goes away after a newer
  // answer, or it would show for a moment after unlocking.
  const isLockInFront = lock !== undefined && (lock.setting === 'loading' || lock.isLocked || lock.isCovered || lock.showsTurnedOffNotice)
  const canOpen = canShow && !isLockInFront
  const [ids, setIds] = useState<readonly string[]>([])
  const isListening = canOpen || (canShow && ids.length > 0)
  // Also when saving that failed: it is not said twice while the app runs.
  const closed = useRef(new Set<string>())

  useEffect(() => {
    if (!canShow) setIds([])
  }, [canShow])

  useEffect(() => {
    if (!isListening || !answersDiffer) return undefined
    let isActive = true
    let latestRead = 0
    const read = () => {
      const thisRead = (latestRead += 1)
      answersDiffer.read().then(
        (found) => {
          if (!isActive || thisRead !== latestRead) return
          const unseen = found.filter((id) => !closed.current.has(id))
          setIds((shown) => (canOpen ? unseen : unseen.filter((id) => shown.includes(id))))
        },
        (error: unknown) => {
          // Home has gone or is covered, as during a wipe: that the database is closed is expected then.
          if (isActive) logStorageFailure('healthAnswersDiffer', error)
        },
      )
    }
    read()
    const unsubscribe = answersDiffer.onChange(read)
    return () => {
      isActive = false
      unsubscribe()
    }
  }, [isListening, canOpen, answersDiffer])

  const close = useCallback(() => {
    ids.forEach((id) => closed.current.add(id))
    setIds([])
    answersDiffer?.markSeen(ids).catch((error: unknown) => logStorageFailure('healthAnswersDiffer', error))
  }, [ids, answersDiffer])

  return { isShown: canShow && ids.length > 0, close }
}

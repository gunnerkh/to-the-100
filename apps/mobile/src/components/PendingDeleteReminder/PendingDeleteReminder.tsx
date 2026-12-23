import type { AccountDeletionStartCheck } from '@tothe100/platform-sync'
import { usePathname } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { AppState, Keyboard } from 'react-native'
import { canOpenPendingReminder } from '../../deletionReceipts'
import { useOptionalAppLock } from '../../hooks'
import type { PendingDeleteReminder as ReminderState } from '../../pendingDeleteReminder'

export type PendingDeleteReminderProps = {
  reminder: ReminderState
  /** False while the account gate isn't open (RF-126): the reminder waits. */
  isAccountOpen: boolean
  /** Not shown yet this check-in day (any showing of the unknown state counts, DR-F6). */
  isDue: () => Promise<boolean>
  /** The foreground check (`AppSync.checkPendingAccountDeletion`). */
  checkOnForeground: () => Promise<AccountDeletionStartCheck>
  /** The account is gone and the phone was wiped: notice, reset, Welcome. */
  onDeletedElsewhere: () => void
  /** Opens "Delete my account" at the unknown state, marked as opened by the reminder. */
  onOpen: () => void
  now?: () => number
}

/**
 * The still-pending delete reminder and the foreground check (architecture 5.4.2 section 6; other-screens 3). Renders
 * nothing. A `stillPending` from the start or foreground check opens "Delete my account" at unknown, at most once per
 * check-in day, in the app only: after app lock is unlocked, never over a check-in, sheet, Need help, onboarding or
 * typing (only on a tab's first screen). The foreground check runs at most once in 10 minutes, never on the delete
 * screen (it owns the flow) and skipped offline (in AppSync).
 */
export const PendingDeleteReminder = ({ reminder, isAccountOpen, isDue, checkOnForeground, onDeletedElsewhere, onOpen, now = Date.now }: PendingDeleteReminderProps) => {
  const pathname = usePathname()
  const appLock = useOptionalAppLock()
  // Until app lock knows its setting, it counts as locked: the reminder never opens before an unlock.
  const isLocked = appLock ? appLock.snapshot.isLocked || appLock.snapshot.setting === 'loading' : false
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false)
  const [isWaiting, setIsWaiting] = useState(false)
  const pathnameRef = useRef(pathname)
  pathnameRef.current = pathname

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setIsKeyboardVisible(true))
    const hidden = Keyboard.addListener('keyboardDidHide', () => setIsKeyboardVisible(false))
    return () => {
      shown.remove()
      hidden.remove()
    }
  }, [])

  useEffect(() => {
    let isActive = true
    const takeResult = () => {
      if (!reminder.takeStillPending()) return
      isDue().then(
        (due) => {
          if (isActive && due) setIsWaiting(true)
        },
        () => undefined,
      )
    }
    takeResult()
    const unsubscribe = reminder.subscribe(takeResult)
    return () => {
      isActive = false
      unsubscribe()
    }
  }, [reminder, isDue])

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !reminder.shouldCheckOnForeground(now(), pathnameRef.current)) return
      checkOnForeground().then(
        (result) => {
          if (result === 'deleted') onDeletedElsewhere()
          if (result === 'stillPending') reminder.markStillPending()
        },
        () => undefined,
      )
    })
    return () => subscription.remove()
  }, [reminder, checkOnForeground, onDeletedElsewhere, now])

  useEffect(() => {
    if (!isWaiting || !isAccountOpen || !canOpenPendingReminder({ pathname, isLocked, isKeyboardVisible })) return
    setIsWaiting(false)
    onOpen()
  }, [isWaiting, isAccountOpen, pathname, isLocked, isKeyboardVisible, onOpen])

  return null
}

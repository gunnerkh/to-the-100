import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import type { ReminderPermission, ReminderPermissionAccess } from '../notificationServices'

/**
 * Whether the phone lets reminders show: null until it was asked. Asked again when the app comes back to the front (the
 * person may come from the phone's settings) and when `reloadKey` changes.
 */
export const useReminderPermission = (access: ReminderPermissionAccess, reloadKey = 0) => {
  const [permission, setPermission] = useState<ReminderPermission | null>(null)
  // Only the newest answer counts.
  const lastAsked = useRef(0)

  const refresh = useCallback(async (): Promise<ReminderPermission> => {
    lastAsked.current += 1
    const asked = lastAsked.current
    const answer = await access.read()
    if (asked === lastAsked.current) setPermission(answer)
    return answer
  }, [access])

  useEffect(() => {
    void refresh()
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh()
    })
    return () => {
      lastAsked.current += 1
      subscription.remove()
    }
  }, [refresh, reloadKey])

  const request = useCallback(async () => {
    await access.request()
    return refresh()
  }, [access, refresh])

  return { permission, request }
}

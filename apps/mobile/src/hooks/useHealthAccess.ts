import type { HealthAdapter, HealthPermissionStatus } from '@tothe100/platform-health'
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { AppState } from 'react-native'
import { connectionAfterRequest, healthLinkFor, isSomethingAllowed, type HealthLink } from '../healthAccess'
import type { HealthConnection } from '../onboardingAnswers'
import type { OnboardingStore } from '../onboardingStore'

// `error`: the phone's prompt or the save failed; nothing is stored. `ignored`: health information was turned off or
// the data was deleted, before the tap or while the phone was asking. `deniedAgain`: refused, and the saved answer was
// already a refusal, so Android may no longer show its prompt.
export type HealthConnectAnswer = HealthConnection | 'deniedAgain' | 'error' | 'ignored'

type Asked = { epoch: number; eraseCount: number | undefined }

// The agreement screen waits for the phone's status before it goes on, but not for longer than this.
const linkCheckTimeoutMs = 1000

type PhoneAnswer = { connection: HealthConnection; status: HealthPermissionStatus }

type PhoneRequest = { answer: Promise<PhoneAnswer>; resolve: (answer: PhoneAnswer) => void; reject: (error: unknown) => void; waiting: number }

type HealthAccessOptions = {
  adapter: HealthAdapter
  // The health-data consent counts, and the saved answers are loaded.
  isOn: boolean
  saved: HealthConnection | null
  storeRef: MutableRefObject<OnboardingStore | null>
  localWrites: MutableRefObject<Promise<void>>
  // The health erase count the answers on screen were read with.
  eraseCount: MutableRefObject<number | undefined>
  save: (connection: HealthConnection) => void
}

const askPhone = async (adapter: HealthAdapter): Promise<PhoneAnswer> => {
  const status = await adapter.getPermissionStatus()
  const isAnswered = status.state === 'notInstalled' || status.state === 'unsupported' || isSomethingAllowed(adapter.platform, status) || !status.canRequest
  const result = isAnswered ? status : await adapter.requestPermissions()
  return { connection: connectionAfterRequest(adapter.platform, result), status: result }
}

const newRequest = (): PhoneRequest => {
  let resolve: PhoneRequest['resolve'] = () => undefined
  let reject: PhoneRequest['reject'] = () => undefined
  const answer = new Promise<PhoneAnswer>((onAnswer, onError) => {
    resolve = onAnswer
    reject = onError
  })
  return { answer, resolve, reject, waiting: 0 }
}

/**
 * The connection to Apple Health or Health Connect, for the whole app (RF-155). It lives here and not on a screen, so an
 * answer that comes after the screen closed is still saved. Reads the phone's status, never with a prompt, at start and
 * each time the app comes to the front.
 */
export const useHealthAccess = ({ adapter, isOn, saved, storeRef, localWrites, eraseCount, save }: HealthAccessOptions) => {
  // `undefined`: not read yet. `null`: could not be read.
  const [status, setStatus] = useState<HealthPermissionStatus | null | undefined>(undefined)
  // Goes up when the allowed types changed, so Health is read again.
  const [accessVersion, setAccessVersion] = useState(0)
  // Goes up each time the phone's status was checked, in the same render as `accessVersion` (RF-190).
  const [checkCount, setCheckCount] = useState(0)
  const knownTypes = useRef<string | null>(null)
  const savedRef = useRef(saved)
  savedRef.current = saved
  // Goes up when health information goes off or the data is deleted: an answer to an earlier question is then ignored.
  const epoch = useRef(0)
  const statusRead = useRef(0)
  const request = useRef<PhoneRequest | null>(null)

  const dropPendingAnswers = useCallback(() => {
    epoch.current += 1
  }, [])

  const showStatus = useCallback((next: HealthPermissionStatus) => {
    const types = [...next.grantedDataTypes].sort().join()
    if (knownTypes.current !== null && knownTypes.current !== types) setAccessVersion((version) => version + 1)
    knownTypes.current = types
    setStatus(next)
    setCheckCount((count) => count + 1)
  }, [])

  // Checked in the database, not only in memory: a "no" or a deletion may not have reached this screen yet. The database
  // is behind the account gate, so nothing is saved over another account's data.
  const isStillOn = useCallback(
    async (asked: Asked): Promise<boolean> => {
      const store = storeRef.current
      if (!store) return false
      await localWrites.current.catch(() => undefined)
      const stored = await store.load()
      return epoch.current === asked.epoch && stored.healthConsent === 'granted' && stored.healthEraseCount === asked.eraseCount
    },
    [localWrites, storeRef],
  )

  const saveIfStillOn = useCallback(
    async ({ connection, status: next }: PhoneAnswer, asked: Asked): Promise<boolean> => {
      if (!(await isStillOn(asked))) return false
      // Together, so Health is read once.
      save(connection)
      showStatus(next)
      return true
    },
    [isStillOn, save, showStatus],
  )

  const checkStatus = useCallback(async () => {
    const read = (statusRead.current += 1)
    const asked = { epoch: epoch.current, eraseCount: eraseCount.current }
    try {
      const next = await adapter.getPermissionStatus()
      if (read !== statusRead.current) return
      // Allowed in Health Connect after a refusal. Never from "Not now" or a new phone, where no answer is saved.
      const isAllowedSince = adapter.platform === 'android' && savedRef.current === 'denied' && isSomethingAllowed('android', next)
      if (isAllowedSince && (await saveIfStillOn({ connection: 'connected', status: next }, asked))) return
      if (read === statusRead.current) showStatus(next)
    } catch {
      if (read !== statusRead.current) return
      // Health could not be read either, so the next status that can be read reads it again.
      knownTypes.current = 'unread'
      setStatus(null)
      setCheckCount((count) => count + 1)
    }
  }, [adapter, eraseCount, saveIfStillOn, showStatus])

  useEffect(() => {
    if (!isOn) return undefined
    void checkStatus()
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState === 'active') void checkStatus()
    })
    return () => {
      subscription.remove()
      statusRead.current += 1
      knownTypes.current = null
      setStatus(undefined)
    }
  }, [checkStatus, isOn])

  // Each tap asks the phone, and the first answer counts for every tap still waiting: a prompt may never answer. An error
  // counts only when nothing else is still being asked.
  const askOnce = useCallback((): Promise<PhoneAnswer> => {
    const current = (request.current ??= newRequest())
    current.waiting += 1
    const close = () => {
      if (request.current === current) request.current = null
    }
    askPhone(adapter).then(
      (answer) => {
        close()
        current.resolve(answer)
      },
      (error: unknown) => {
        current.waiting -= 1
        if (current.waiting > 0) return
        close()
        current.reject(error)
      },
    )
    return current.answer
  }, [adapter])

  const connectHealth = useCallback(async (): Promise<HealthConnectAnswer> => {
    const asked = { epoch: epoch.current, eraseCount: eraseCount.current }
    const wasDenied = adapter.platform === 'android' && savedRef.current === 'denied'
    try {
      // Turned off on another phone or on another screen while this one was open: the phone is not asked.
      if (!(await isStillOn(asked))) return 'ignored'
      const answer = await askOnce()
      // A status read that started before this answer is older than it.
      statusRead.current += 1
      if (!(await saveIfStillOn(answer, asked))) return 'ignored'
      return wasDenied && answer.connection === 'denied' ? 'deniedAgain' : answer.connection
    } catch {
      // Not logged: the error can carry health details. Nothing is stored, so the earlier answer stays (Hirao, 23 Dec).
      return 'error'
    }
  }, [adapter, askOnce, eraseCount, isStillOn, saveIfStillOn])

  // Straight after a "yes", before `healthLink` has caught up. A status that fails or takes too long: the saved answer.
  const checkHealthLink = useCallback(async (): Promise<HealthLink> => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), linkCheckTimeoutMs)
    })
    const next = await Promise.race([adapter.getPermissionStatus().catch(() => null), timeout])
    clearTimeout(timer)
    return healthLinkFor(adapter.platform, savedRef.current, next)
  }, [adapter])

  const healthLink = useMemo<HealthLink | null>(
    () => (isOn && status !== undefined ? healthLinkFor(adapter.platform, saved, status) : null),
    [adapter, isOn, saved, status],
  )

  return { healthLink, healthStatus: status, healthAccessVersion: accessVersion, healthCheckCount: checkCount, checkHealthStatus: checkStatus, connectHealth, checkHealthLink, dropPendingAnswers }
}

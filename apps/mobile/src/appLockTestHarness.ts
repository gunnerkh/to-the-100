import type { AppLockServices, AuthOutcome, ClockReading, LockAppState } from './appLock'
import { appLockSettingKey } from './sync'

/**
 * Fake app lock services for tests: secure storage in a Map, a clock the test moves, app state changes the test sends,
 * and a prompt that answers from a queue (`success` when the queue is empty).
 */
export type FakeAppLock = {
  services: AppLockServices
  secure: Map<string, string>
  outcomes: AuthOutcome[]
  prompts: string[]
  setHasScreenLock: (value: boolean) => void
  /** Moves both clocks on, or only the wall clock (a clock the person moved). */
  advance: (ms: number, options?: { wallOnly?: boolean }) => void
  sendAppState: (state: LockAppState) => void
  protection: boolean[]
}

export const createFakeAppLock = ({ isOn = false, hasScreenLock = true }: { isOn?: boolean; hasScreenLock?: boolean } = {}): FakeAppLock => {
  const secure = new Map<string, string>(isOn ? [[appLockSettingKey, 'on']] : [])
  const outcomes: AuthOutcome[] = []
  const prompts: string[] = []
  const protection: boolean[] = []
  const listeners = new Set<(state: LockAppState) => void>()
  const clock: ClockReading = { wallMs: 1_000_000, monotonicMs: 5_000 }
  let screenLock = hasScreenLock

  const services: AppLockServices = {
    store: {
      getItem: async (key) => secure.get(key) ?? null,
      setItem: async (key, value) => {
        secure.set(key, value)
      },
      removeItem: async (key) => {
        secure.delete(key)
      },
    },
    deviceAuth: {
      hasScreenLock: async () => screenLock,
      authenticate: async (reason) => {
        prompts.push(reason)
        if (!screenLock) return 'noScreenLock'
        return outcomes.shift() ?? 'success'
      },
    },
    readClock: () => ({ ...clock }),
    subscribeAppState: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    setSystemProtection: async (value) => {
      protection.push(value)
    },
  }

  return {
    services,
    secure,
    outcomes,
    prompts,
    protection,
    setHasScreenLock: (value) => {
      screenLock = value
    },
    advance: (ms, { wallOnly = false } = {}) => {
      clock.wallMs += ms
      if (!wallOnly) clock.monotonicMs += ms
    },
    sendAppState: (state) => {
      for (const listener of listeners) listener(state)
    },
  }
}

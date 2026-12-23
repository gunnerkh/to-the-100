import type { WipeMode } from './sync'

export type WipeSnapshot = {
  /** Which wipe failed. It stays until the app has reset, also while "Try again" runs. */
  failedMode: WipeMode | null
  isRetrying: boolean
  /** The phone is empty and no screen of the wipe is left to start the app again: the root layout does it. */
  needsRestart: boolean
}

export type WipeState = {
  start: (mode: WipeMode) => void
  fail: () => void
  finish: () => void
  /**
   * The person waits for this wipe, so it is finished only once the meal photos are gone too (RF-158). Returns the answer
   * about the photos.
   */
  waitForPhotos: () => (areGone: boolean) => void
  /** Whether "Try again" must also try the meal photos. After a silent wipe, Welcome reports one that stays. */
  includesPhotos: () => boolean
  /** The delete screen shows its own "done" page and starts the app again from there. Returns the release. */
  claimRestart: () => () => void
  /** From the first step of a wipe until the app has reset: nothing reads Health or plans reminders. */
  isActive: () => boolean
  /** The wipe that runs, failed or finished. */
  mode: () => WipeMode | null
  reset: () => void
  snapshot: () => WipeSnapshot
  onChange: (listener: () => void) => () => void
}

const idle: WipeSnapshot = { failedMode: null, isRetrying: false, needsRestart: false }

/** What the root layout shows and does about a wipe (RF-145). The rules of the wipe itself are in `appSync.ts`. */
export const createWipeState = (): WipeState => {
  let phase: 'idle' | 'running' | 'failed' | 'finished' = 'idle'
  let mode: WipeMode | null = null
  let hasFailed = false
  let includesPhotos = false
  let isWaitingForPhotos = false
  let current = idle
  const claims = new Set<symbol>()
  const listeners = new Set<() => void>()

  const update = () => {
    const next: WipeSnapshot = {
      failedMode: hasFailed ? mode : null,
      isRetrying: hasFailed && phase !== 'failed',
      needsRestart: phase === 'finished' && (hasFailed || claims.size === 0),
    }
    if (next.failedMode === current.failedMode && next.isRetrying === current.isRetrying && next.needsRestart === current.needsRestart) return
    current = next
    listeners.forEach((listener) => listener())
  }

  const fail = () => {
    if (phase === 'idle') return
    phase = 'failed'
    hasFailed = true
    isWaitingForPhotos = false
    update()
  }
  const finish = () => {
    if (phase === 'idle' || isWaitingForPhotos) return
    phase = 'finished'
    update()
  }

  return {
    start: (started) => {
      mode = started
      phase = 'running'
      update()
    },
    fail,
    finish,
    waitForPhotos: () => {
      includesPhotos = true
      isWaitingForPhotos = true
      return (areGone) => {
        isWaitingForPhotos = false
        if (areGone) finish()
        else fail()
      }
    },
    includesPhotos: () => includesPhotos,
    claimRestart: () => {
      const id = Symbol('restart')
      claims.add(id)
      update()
      return () => {
        claims.delete(id)
        update()
      }
    },
    isActive: () => phase !== 'idle',
    mode: () => mode,
    reset: () => {
      phase = 'idle'
      mode = null
      hasFailed = false
      includesPhotos = false
      isWaitingForPhotos = false
      update()
    },
    snapshot: () => current,
    onChange: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export const appWipeState = createWipeState()

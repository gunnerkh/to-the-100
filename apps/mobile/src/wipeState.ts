import { isStartFault, type StartFault } from './failedStart'
import type { WipeMode } from './sync'

/**
 * `unknown`: at the start the phone can't tell whether a wipe is unfinished, so the screen never says what was deleted.
 * `StartFault`: no wipe is unfinished, but the database doesn't open (RF-191, MOB-006).
 */
export type FailedWipe = WipeMode | 'unknown' | StartFault

export type WipeSnapshot = {
  /** Which wipe failed. It stays until the app has reset, also while "Try again" runs. */
  failedMode: FailedWipe | null
  isRetrying: boolean
  /**
   * A health erase may still have to be sent from this phone, or that can't be told, so the failed screen doesn't say that
   * deleting the app also removes the information (RF-183). The first answer stays until the app has reset.
   */
  mayEraseWait: boolean
  /** The phone is empty and no screen of the wipe is left to start the app again: the root layout does it. */
  needsRestart: boolean
}

export type WipeState = {
  start: (mode: WipeMode) => void
  fail: () => void
  /** Before `fail`, so the text never changes under the reader. Without an answer it can't be told. */
  checkedErase: (mayWait: boolean) => void
  /** The app start could not finish an earlier wipe, so the database never opened. "Try again" is the start again. */
  failAtStart: (mode: FailedWipe, mayEraseWait: boolean) => void
  isFromStart: () => boolean
  /** "Try again" runs. */
  retry: () => void
  finish: () => void
  /**
   * The person waits for this wipe, so it is finished only once the export file (RF-183) and the meal photos (RF-158) are
   * gone too. Returns the answer about them.
   */
  waitForFiles: () => (areGone: boolean) => void
  /** Whether "Try again" must also try those files. After a silent wipe, Welcome reports one that stays. */
  includesFiles: () => boolean
  /** The delete screen shows its own "done" page and starts the app again from there. Returns the release. */
  claimRestart: () => () => void
  /** From the first step of a wipe until the app has reset: nothing reads Health or plans reminders. */
  isActive: () => boolean
  /** The wipe that runs, failed or finished. */
  mode: () => FailedWipe | null
  reset: () => void
  snapshot: () => WipeSnapshot
  onChange: (listener: () => void) => () => void
}

const idle: WipeSnapshot = { failedMode: null, isRetrying: false, mayEraseWait: false, needsRestart: false }

/** What the root layout shows and does about a wipe (RF-145). The rules of the wipe itself are in `appSync.ts`. */
export const createWipeState = (): WipeState => {
  let phase: 'idle' | 'running' | 'failed' | 'finished' = 'idle'
  let mode: FailedWipe | null = null
  let hasFailed = false
  let isFromStart = false
  let includesFiles = false
  let isWaitingForFiles = false
  let mayEraseWait: boolean | null = null
  let current = idle
  const claims = new Set<symbol>()
  const listeners = new Set<() => void>()

  const update = () => {
    const next: WipeSnapshot = {
      failedMode: hasFailed ? mode : null,
      isRetrying: hasFailed && phase !== 'failed',
      mayEraseWait: hasFailed && mayEraseWait !== false,
      needsRestart: phase === 'finished' && (hasFailed || claims.size === 0),
    }
    // `mayEraseWait` changes only together with `failedMode`.
    if (next.failedMode === current.failedMode && next.isRetrying === current.isRetrying && next.needsRestart === current.needsRestart) return
    current = next
    listeners.forEach((listener) => listener())
  }

  const checkedErase = (mayWait: boolean) => {
    if (!hasFailed) mayEraseWait = mayWait
  }
  const fail = () => {
    if (phase === 'idle') return
    phase = 'failed'
    hasFailed = true
    isWaitingForFiles = false
    update()
  }
  const finish = () => {
    if (phase === 'idle' || isWaitingForFiles) return
    phase = 'finished'
    update()
  }

  return {
    start: (started) => {
      mode = started
      isFromStart = false
      phase = 'running'
      update()
    },
    checkedErase,
    fail,
    failAtStart: (failed, mayWait) => {
      if (phase !== 'idle' && !isFromStart) return
      // A start fault never outlives a start that couldn't tell: two of their screens offer a deletion.
      if (mode === null || isStartFault(mode) || failed !== 'unknown') mode = failed
      isFromStart = true
      checkedErase(mayWait)
      phase = 'failed'
      hasFailed = true
      update()
    },
    isFromStart: () => isFromStart,
    retry: () => {
      if (phase !== 'failed') return
      phase = 'running'
      update()
    },
    finish,
    waitForFiles: () => {
      includesFiles = true
      isWaitingForFiles = true
      return (areGone) => {
        isWaitingForFiles = false
        if (areGone) finish()
        else fail()
      }
    },
    includesFiles: () => includesFiles,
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
      isFromStart = false
      includesFiles = false
      isWaitingForFiles = false
      mayEraseWait = null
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

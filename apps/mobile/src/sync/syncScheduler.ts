import { backoffDelay, isRetryableSyncError, type SyncRunResult } from '@tothe100/platform-sync'

// `checkInSaved` and `recordSaved` (a meal log, a weekly answer) are debounced the same way. `settleHeld` (RF-111): a pass
// skipped settling an onboarding copy because its pull held young rows back; one more pass after the settle window.
export type SyncTrigger = 'appStart' | 'foreground' | 'checkInSaved' | 'recordSaved' | 'signedIn' | 'settleHeld'

type TimerHandle = ReturnType<typeof setTimeout>

export type SyncTimers = {
  setTimeout: (callback: () => void, milliseconds: number) => TimerHandle
  clearTimeout: (handle: TimerHandle) => void
}

export type SyncSchedulerOptions = {
  /** One sync pass (platform-sync `SyncClient.sync`). */
  run: () => Promise<SyncRunResult>
  /** Signed in and health-data consent granted. Checked before every pass; false means "do nothing". */
  canSync: () => Promise<boolean>
  onResult?: (result: SyncRunResult) => Promise<void> | void
  /** Wait after a check-in save, so a run of taps becomes one pass. */
  saveDebounceMs?: number
  /** Retry after a failed pass: exponential from this delay, capped, with jitter. */
  retryBaseDelayMs?: number
  retryMaxDelayMs?: number
  /**
   * Wait before the pass asked for by `settleHeld`: the server's 10 s settle window plus a margin, so the rows that pull
   * held back are returned (RF-111).
   */
  settleHeldDelayMs?: number
  timers?: SyncTimers
  /** Clock for the time a waiting pass is due (tests use fake timers). */
  now?: () => number
  random?: () => number
}

export type SyncScheduler = {
  /** Never blocks and never throws: the pass runs in the background. */
  request: (trigger: SyncTrigger) => void
  stop: () => void
  /** No new pass starts until `resume`; one already running goes on (`settled` waits for it). RF-126. */
  pause: () => void
  /** Ends a pause, if there is one, and asks for one pass: the last may have been refused or cut off (RF-126). */
  resume: () => void
  isPaused: () => boolean
  /** Resolves when no pass is running. */
  settled: () => Promise<void>
}

const defaultTimers: SyncTimers = {
  setTimeout: (callback, milliseconds) => setTimeout(callback, milliseconds),
  clearTimeout: (handle) => clearTimeout(handle),
}

const failedError = (result: SyncRunResult): unknown => (result.status === 'failed' ? result.error : undefined)

/**
 * When sync runs (architecture 5.3): on app start and foreground, a moment after a check-in save, and
 * after sign-in. One pass at a time; a request during a pass runs one more pass after it. A failed pass
 * is retried with back-off (30 s doubling up to 15 min) unless the error cannot be helped by waiting
 * (signed out); the next trigger also tries again. The UI never waits for any of this.
 */
export const createSyncScheduler = ({
  run,
  canSync,
  onResult,
  saveDebounceMs = 2000,
  retryBaseDelayMs = 30_000,
  retryMaxDelayMs = 15 * 60_000,
  settleHeldDelayMs = 12_000,
  timers = defaultTimers,
  random = Math.random,
  now = () => Date.now(),
}: SyncSchedulerOptions): SyncScheduler => {
  let stopped = false
  let paused = false
  let running: Promise<void> | null = null
  let again = false
  let failures = 0
  let pending: TimerHandle | null = null
  let pendingDue = 0

  const clearPending = () => {
    if (pending !== null) timers.clearTimeout(pending)
    pending = null
  }

  const schedule = (milliseconds: number) => {
    clearPending()
    pendingDue = now() + milliseconds
    pending = timers.setTimeout(() => {
      pending = null
      start()
    }, milliseconds)
  }

  // A pass at the latest in `milliseconds`: a waiting pass that comes sooner is kept (it asks again if still needed).
  const scheduleBy = (milliseconds: number) => {
    if (pending !== null && pendingDue <= now() + milliseconds) return
    schedule(milliseconds)
  }

  // A pass already due sooner is kept (RF-111 follow-up, #404 review): a failed pass whose settle asked for `settleHeld`
  // must not push that 12 s pass out to the backoff. If the kept pass fails too, the next retry backs off further.
  const scheduleRetry = () => {
    failures += 1
    scheduleBy(backoffDelay(failures - 1, { baseDelayMs: retryBaseDelayMs, maxDelayMs: retryMaxDelayMs, random }))
  }

  const pass = async () => {
    try {
      if (!(await canSync())) return
      const result = await run()
      await onResult?.(result)
      if (result.status === 'complete') {
        failures = 0
      } else if (isRetryableSyncError(failedError(result))) {
        scheduleRetry()
      }
    } catch {
      // A bug or a storage error. Errors are not logged: they can carry stored values.
      scheduleRetry()
    }
  }

  const start = () => {
    if (stopped) return
    // `resume` starts one pass for all that was asked meanwhile.
    if (paused) return
    if (running) {
      again = true
      return
    }
    running = pass().finally(() => {
      running = null
      if (again) {
        again = false
        start()
      }
    })
  }

  return {
    request: (trigger) => {
      if (stopped) return
      if (trigger === 'checkInSaved' || trigger === 'recordSaved') schedule(saveDebounceMs)
      else if (trigger === 'settleHeld') scheduleBy(settleHeldDelayMs)
      else {
        clearPending()
        start()
      }
    },
    stop: () => {
      stopped = true
      clearPending()
    },
    pause: () => {
      paused = true
    },
    resume: () => {
      paused = false
      clearPending()
      start()
    },
    isPaused: () => paused,
    settled: async () => {
      while (running) await running
    },
  }
}

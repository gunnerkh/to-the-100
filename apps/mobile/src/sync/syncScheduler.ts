import { backoffDelay, isRetryableSyncError, type SyncRunResult } from '@tothe100/platform-sync'

// `checkInSaved` and `recordSaved` (a meal log, a weekly answer) are debounced the same way. `settleHeld` (RF-111): a pass
// skipped settling an onboarding copy because its pull held young rows back; one more pass after the settle window.
// `online` (MOB-008): the connection is back. `background`: the app left the screen while something waits to be sent.
export type SyncTrigger = 'appStart' | 'foreground' | 'checkInSaved' | 'recordSaved' | 'signedIn' | 'settleHeld' | 'online' | 'background'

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
  /** Wait after the connection returns, so one that comes and goes becomes one pass (MOB-008). */
  onlineDelayMs?: number
  /** At least this long between two passes asked for by `online`. */
  onlineGapMs?: number
  timers?: SyncTimers
  /** Clock for the time a waiting pass is due. Only runs forward: the phone's own clock can be changed. */
  now?: () => number
  random?: () => number
}

export type SyncScheduler = {
  /** Never blocks and never throws: the pass runs in the background. */
  request: (trigger: SyncTrigger) => void
  /** Final: no new pass starts, and one already running sends nothing more (`isStopped`, RF-270). `settled` waits for it. */
  stop: () => void
  isStopped: () => boolean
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
 * When sync runs (architecture 5.3): on app start and foreground, a moment after a check-in save, after
 * sign-in, a moment after the connection returns, and on the way to the background if something waits.
 * One pass at a time; a request during a pass runs one more pass after it, but `online` only if that pass
 * failed, and `background` only if a save came during it. A failed pass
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
  onlineDelayMs = 2000,
  onlineGapMs = 30_000,
  timers = defaultTimers,
  random = Math.random,
  now = () => performance.now(),
}: SyncSchedulerOptions): SyncScheduler => {
  let stopped = false
  let paused = false
  let running: Promise<void> | null = null
  let again = false
  let failures = 0
  let pending: TimerHandle | null = null
  let pendingDue = 0
  let onlineDuringPass = false
  let nextOnlineAt = 0

  const clearPending = () => {
    if (pending !== null) timers.clearTimeout(pending)
    pending = null
  }

  const schedule = (milliseconds: number, isOnline = false) => {
    clearPending()
    pendingDue = now() + milliseconds
    pending = timers.setTimeout(() => {
      pending = null
      // From the real start: a timer can run late, and one that is cleared starts nothing.
      if (isOnline && !paused) nextOnlineAt = now() + onlineGapMs
      start()
    }, milliseconds)
  }

  // A pass at the latest in `milliseconds`: a waiting pass that comes sooner is kept (it asks again if still needed).
  const scheduleBy = (milliseconds: number) => {
    if (pending !== null && pendingDue <= now() + milliseconds) return
    schedule(milliseconds)
  }

  const scheduleOnline = () => {
    const wait = Math.max(onlineDelayMs, nextOnlineAt - now())
    if (pending !== null && pendingDue <= now() + wait) return
    schedule(wait, true)
  }

  // The failures so far were the missing connection's: the next one starts at the shortest back-off again.
  const requestOnline = () => {
    failures = 0
    if (running) onlineDuringPass = true
    else scheduleOnline()
  }

  // A pass already due sooner is kept (RF-111 follow-up, #404 review): a failed pass whose settle asked for `settleHeld`
  // must not push that 12 s pass out to the backoff. If the kept pass fails too, the next retry backs off further.
  const scheduleRetry = () => {
    if (stopped) return
    failures += 1
    scheduleBy(backoffDelay(failures - 1, { baseDelayMs: retryBaseDelayMs, maxDelayMs: retryMaxDelayMs, random }))
    // This pass may have failed only because it began without a connection.
    if (onlineDuringPass) scheduleOnline()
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
    onlineDuringPass = false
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
      else if (trigger === 'online') requestOnline()
      // A running pass already has what waits, unless a save came during it.
      else if (trigger === 'background' && running && pending === null) return
      else {
        clearPending()
        start()
      }
    },
    stop: () => {
      stopped = true
      clearPending()
    },
    isStopped: () => stopped,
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

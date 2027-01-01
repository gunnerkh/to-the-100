/**
 * @jest-environment node
 */
import { SyncTransportError, type SyncRunResult } from '@tothe100/platform-sync'
import { createSyncScheduler, type SyncSchedulerOptions } from './syncScheduler'

const summary = { pushed: 0, written: 0, rejected: [], parked: [], rekeyed: [], dropped: [], reconciled: [], discarded: [], heldBack: [], skipped: {} }
const complete: SyncRunResult = { ...summary, status: 'complete' }
const failed = (error: unknown): SyncRunResult => ({ ...summary, status: 'failed', phase: 'push', table: 'checkins', error })

const flush = async () => {
  for (let index = 0; index < 10; index += 1) await Promise.resolve()
}

const setUp = (overrides: Partial<SyncSchedulerOptions> = {}) => {
  const run = overrides.run ?? jest.fn(async () => complete)
  const scheduler = createSyncScheduler({ canSync: async () => true, random: () => 1, ...overrides, run })
  return { run, scheduler }
}

beforeEach(() => {
  jest.useFakeTimers()
})

afterEach(() => {
  jest.useRealTimers()
})

describe('createSyncScheduler', () => {
  it('runs at once on app start and foreground', async () => {
    const { run, scheduler } = setUp()
    scheduler.request('appStart')
    await scheduler.settled()
    scheduler.request('foreground')
    await scheduler.settled()
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('waits a moment after check-in saves and runs once for a burst of taps', async () => {
    const { run, scheduler } = setUp({ saveDebounceMs: 2000 })
    scheduler.request('checkInSaved')
    jest.advanceTimersByTime(1500)
    scheduler.request('checkInSaved')
    jest.advanceTimersByTime(1500)
    expect(run).not.toHaveBeenCalled()
    jest.advanceTimersByTime(600)
    await scheduler.settled()
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('settleHeld (RF-111): one pass after the settle window plus a margin', async () => {
    const { run, scheduler } = setUp()
    scheduler.request('settleHeld')
    jest.advanceTimersByTime(11_900)
    expect(run).not.toHaveBeenCalled()
    jest.advanceTimersByTime(200)
    await scheduler.settled()
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('settleHeld keeps a pass that is due sooner, and brings a later one forward', async () => {
    const run = jest.fn<Promise<SyncRunResult>, []>().mockResolvedValue(complete)
    const { scheduler } = setUp({ run, saveDebounceMs: 2000, retryBaseDelayMs: 60_000, retryMaxDelayMs: 60_000 })
    scheduler.request('recordSaved')
    scheduler.request('settleHeld')
    jest.advanceTimersByTime(2100)
    await scheduler.settled()
    expect(run).toHaveBeenCalledTimes(1)
    expect(jest.getTimerCount()).toBe(0)

    // A failed pass waits a minute; settleHeld does not wait that long.
    run.mockResolvedValueOnce(failed(new Error('offline')))
    scheduler.request('foreground')
    await scheduler.settled()
    scheduler.request('settleHeld')
    jest.advanceTimersByTime(12_100)
    await scheduler.settled()
    expect(run).toHaveBeenCalledTimes(3)
  })

  describe('a failure retry keeps a pass that is due sooner (RF-111 follow-up, #404 review)', () => {
    // The real case: `settleOnboardingCopies` asks for `settleHeld`, then the pass fails or throws in the same pass.
    const failingPassThatAsksForSettleHeld = (outcome: 'failed' | 'thrown') => {
      const holder: { scheduler?: ReturnType<typeof createSyncScheduler> } = {}
      const run = jest.fn<Promise<SyncRunResult>, []>().mockImplementationOnce(async () => {
        holder.scheduler?.request('settleHeld')
        if (outcome === 'thrown') throw new Error('settle')
        return failed(new Error('offline'))
      })
      run.mockResolvedValue(complete)
      holder.scheduler = setUp({ run, retryBaseDelayMs: 30_000, retryMaxDelayMs: 15 * 60_000 }).scheduler
      return { run, scheduler: holder.scheduler }
    }

    it.each(['failed', 'thrown'] as const)('settleHeld pending at 12 s, then a retry (%s pass): the pass still runs at 12 s', async (outcome) => {
      const { run, scheduler } = failingPassThatAsksForSettleHeld(outcome)
      scheduler.request('appStart')
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(1)
      expect(jest.getTimerCount()).toBe(1)
      jest.advanceTimersByTime(11_900)
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(1)
      jest.advanceTimersByTime(200)
      await flush()
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(2)
    })

    it('nothing runs twice: no pass at the backoff after the kept 12 s pass', async () => {
      const { run, scheduler } = failingPassThatAsksForSettleHeld('failed')
      scheduler.request('appStart')
      await scheduler.settled()
      jest.advanceTimersByTime(12_100)
      await flush()
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(2)
      expect(jest.getTimerCount()).toBe(0)
      jest.advanceTimersByTime(15 * 60_000)
      await flush()
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(2)
    })

    it('the kept 12 s pass fails too: one retry, at the next backoff step (60 s)', async () => {
      const run = jest.fn<Promise<SyncRunResult>, []>().mockResolvedValue(failed(new Error('offline')))
      const holder: { scheduler?: ReturnType<typeof createSyncScheduler> } = {}
      run.mockImplementationOnce(async () => {
        holder.scheduler?.request('settleHeld')
        return failed(new Error('offline'))
      })
      const { scheduler } = setUp({ run, retryBaseDelayMs: 30_000, retryMaxDelayMs: 15 * 60_000 })
      holder.scheduler = scheduler
      scheduler.request('appStart')
      await scheduler.settled()
      jest.advanceTimersByTime(12_100)
      await flush()
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(2)
      expect(jest.getTimerCount()).toBe(1)
      jest.advanceTimersByTime(59_900)
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(2)
      jest.advanceTimersByTime(100)
      await flush()
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(3)
    })

    it('a retry with nothing sooner pending still waits the backoff', async () => {
      const run = jest.fn<Promise<SyncRunResult>, []>().mockResolvedValueOnce(failed(new Error('offline'))).mockResolvedValue(complete)
      const { scheduler } = setUp({ run, retryBaseDelayMs: 30_000, retryMaxDelayMs: 15 * 60_000 })
      scheduler.request('appStart')
      await scheduler.settled()
      expect(jest.getTimerCount()).toBe(1)
      jest.advanceTimersByTime(29_999)
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(1)
      jest.advanceTimersByTime(1)
      await flush()
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(2)
      expect(jest.getTimerCount()).toBe(0)
    })

    it('a pending pass due later than the backoff is brought forward to it, and runs once', async () => {
      const holder: { scheduler?: ReturnType<typeof createSyncScheduler> } = {}
      const run = jest.fn<Promise<SyncRunResult>, []>().mockImplementationOnce(async () => {
        holder.scheduler?.request('settleHeld')
        return failed(new Error('offline'))
      })
      run.mockResolvedValue(complete)
      const { scheduler } = setUp({ run, settleHeldDelayMs: 90_000, retryBaseDelayMs: 30_000, retryMaxDelayMs: 15 * 60_000 })
      holder.scheduler = scheduler
      scheduler.request('appStart')
      await scheduler.settled()
      expect(jest.getTimerCount()).toBe(1)
      jest.advanceTimersByTime(30_000)
      await flush()
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(2)
      jest.advanceTimersByTime(90_000)
      await flush()
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(2)
    })
  })

  it('does nothing without sign-in or health-data consent', async () => {
    const { run, scheduler } = setUp({ canSync: jest.fn(async () => false) })
    scheduler.request('appStart')
    await scheduler.settled()
    expect(run).not.toHaveBeenCalled()
    expect(jest.getTimerCount()).toBe(0)
  })

  it('runs one more pass when asked during a pass', async () => {
    let finish: (() => void) | undefined
    const run = jest
      .fn<Promise<SyncRunResult>, []>()
      .mockImplementationOnce(() => new Promise((resolve) => (finish = () => resolve(complete))))
      .mockResolvedValue(complete)
    const { scheduler } = setUp({ run })
    scheduler.request('appStart')
    await flush()
    scheduler.request('foreground')
    scheduler.request('foreground')
    finish?.()
    await flush()
    await scheduler.settled()
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('retries a failed pass with growing back-off', async () => {
    const run = jest
      .fn<Promise<SyncRunResult>, []>()
      .mockResolvedValueOnce(failed(new Error('offline')))
      .mockResolvedValueOnce(failed(new Error('offline')))
      .mockResolvedValue(complete)
    const { scheduler } = setUp({ run, retryBaseDelayMs: 1000, retryMaxDelayMs: 60_000 })

    scheduler.request('appStart')
    await scheduler.settled()
    expect(run).toHaveBeenCalledTimes(1)
    jest.advanceTimersByTime(999)
    await scheduler.settled()
    expect(run).toHaveBeenCalledTimes(1)
    jest.advanceTimersByTime(1)
    await flush()
    await scheduler.settled()
    expect(run).toHaveBeenCalledTimes(2)
    jest.advanceTimersByTime(1999)
    await scheduler.settled()
    expect(run).toHaveBeenCalledTimes(2)
    jest.advanceTimersByTime(1)
    await flush()
    await scheduler.settled()
    expect(run).toHaveBeenCalledTimes(3)
    expect(jest.getTimerCount()).toBe(0)
  })

  it('does not retry an error that waiting cannot fix (signed out)', async () => {
    const run = jest.fn(async () => failed(new SyncTransportError('auth', '42501')))
    const { scheduler } = setUp({ run })
    scheduler.request('appStart')
    await scheduler.settled()
    expect(jest.getTimerCount()).toBe(0)
  })

  it('retries after a thrown error and never throws to the caller', async () => {
    const run = jest.fn<Promise<SyncRunResult>, []>().mockRejectedValueOnce(new Error('storage')).mockResolvedValue(complete)
    const { scheduler } = setUp({ run, retryBaseDelayMs: 10 })
    expect(() => scheduler.request('appStart')).not.toThrow()
    await scheduler.settled()
    jest.advanceTimersByTime(10)
    await flush()
    await scheduler.settled()
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('stops scheduling after stop', async () => {
    const { run, scheduler } = setUp()
    scheduler.request('checkInSaved')
    scheduler.stop()
    jest.advanceTimersByTime(10_000)
    scheduler.request('appStart')
    await scheduler.settled()
    expect(run).not.toHaveBeenCalled()
  })

  it('a pass that fails after stop sets no retry (RF-270)', async () => {
    let fail: () => void = () => undefined
    const run = jest.fn(() => new Promise<SyncRunResult>((_resolve, reject) => (fail = () => reject(new Error('offline')))))
    const { scheduler } = setUp({ run })
    scheduler.request('appStart')
    await flush()
    expect(scheduler.isStopped()).toBe(false)
    scheduler.stop()
    expect(scheduler.isStopped()).toBe(true)
    fail()
    await scheduler.settled()
    expect(jest.getTimerCount()).toBe(0)
  })

  it('paused: nothing starts, and one pass runs after resume for all that was asked (RF-126)', async () => {
    const { run, scheduler } = setUp()
    scheduler.pause()
    expect(scheduler.isPaused()).toBe(true)
    scheduler.request('signedIn')
    scheduler.request('checkInSaved')
    jest.advanceTimersByTime(10_000)
    await flush()
    expect(run).not.toHaveBeenCalled()
    scheduler.resume()
    await scheduler.settled()
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('resume asks for one pass even when nothing was asked: the last may have been refused', async () => {
    const { run, scheduler } = setUp()
    scheduler.resume()
    await scheduler.settled()
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('a pass still running at resume may have been cut off: one more follows it (RF-126)', async () => {
    let finish: (result: SyncRunResult) => void = () => undefined
    const run = jest.fn<Promise<SyncRunResult>, []>().mockReturnValueOnce(new Promise((resolve) => (finish = resolve))).mockResolvedValue(complete)
    const { scheduler } = setUp({ run })
    scheduler.request('appStart')
    await flush()
    scheduler.pause()
    scheduler.resume()
    finish(complete)
    await scheduler.settled()
    expect(run).toHaveBeenCalledTimes(2)
  })

  describe('the connection is back (MOB-008)', () => {
    const advance = async (milliseconds: number) => {
      jest.advanceTimersByTime(milliseconds)
      await flush()
    }

    it('one pass after a moment, however often the connection comes and goes in it', async () => {
      const { run, scheduler } = setUp()
      scheduler.request('online')
      await advance(1000)
      scheduler.request('online')
      await advance(900)
      expect(run).not.toHaveBeenCalled()
      await advance(200)
      expect(run).toHaveBeenCalledTimes(1)
      expect(jest.getTimerCount()).toBe(0)
    })

    it('flickering for a minute: at most one pass in 30 s', async () => {
      const { run, scheduler } = setUp()
      for (let second = 0; second < 60; second += 3) {
        scheduler.request('online')
        await advance(3000)
      }
      expect(run).toHaveBeenCalledTimes(2)
    })

    it('brings a retry that waits forward, and keeps a pass that is due sooner', async () => {
      const run = jest.fn<Promise<SyncRunResult>, []>().mockResolvedValueOnce(failed(new Error('offline'))).mockResolvedValue(complete)
      const { scheduler } = setUp({ run, retryBaseDelayMs: 15 * 60_000 })
      scheduler.request('foreground')
      await flush()
      scheduler.request('online')
      await advance(2000)
      expect(run).toHaveBeenCalledTimes(2)
      expect(jest.getTimerCount()).toBe(0)

      await advance(60_000)
      scheduler.request('checkInSaved')
      await advance(1500)
      scheduler.request('online')
      await advance(500)
      expect(run).toHaveBeenCalledTimes(3)
      await advance(60_000)
      expect(run).toHaveBeenCalledTimes(3)
    })

    it.each([
      ['succeeds: nothing follows it', complete, 1],
      ['fails: one more after a moment, not at the back-off', failed(new Error('offline')), 2],
    ])('joins a running pass. It %s', async (_name, result, passes) => {
      let finish: (result: SyncRunResult) => void = () => undefined
      const run = jest.fn<Promise<SyncRunResult>, []>().mockReturnValueOnce(new Promise((resolve) => (finish = resolve))).mockResolvedValue(complete)
      const { scheduler } = setUp({ run })
      scheduler.request('foreground')
      await flush()
      scheduler.request('online')
      await advance(5000)
      expect(run).toHaveBeenCalledTimes(1)
      finish(result)
      await flush()
      await advance(2000)
      expect(run).toHaveBeenCalledTimes(passes)
      await advance(60_000)
      expect(run).toHaveBeenCalledTimes(passes)
    })

    it('starts the back-off again: the next failure waits the shortest time, not up to 15 minutes', async () => {
      const run = jest.fn(async () => failed(new Error('offline')))
      const { scheduler } = setUp({ run })
      for (let index = 0; index < 6; index += 1) {
        scheduler.request('foreground')
        await flush()
      }
      scheduler.request('online')
      await advance(2000)
      expect(run).toHaveBeenCalledTimes(7)
      await advance(29_900)
      expect(run).toHaveBeenCalledTimes(7)
      await advance(200)
      expect(run).toHaveBeenCalledTimes(8)
    })

    it('keeps the gap from the real start of a pass that began late', async () => {
      let late = 0
      const { run, scheduler } = setUp({ now: () => Date.now() + late })
      scheduler.request('online')
      late = 8000
      jest.advanceTimersByTime(2000)
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(1)
      jest.advanceTimersByTime(1000)
      scheduler.request('online')
      jest.advanceTimersByTime(28_900)
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(1)
      jest.advanceTimersByTime(200)
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(2)
    })

    it('holds no gap for a waiting pass that another one replaced', async () => {
      const run = jest.fn<Promise<SyncRunResult>, []>(async () => complete).mockResolvedValueOnce(failed(new SyncTransportError('server', '503')))
      const { scheduler } = setUp({ run })
      scheduler.request('online')
      jest.advanceTimersByTime(1000)
      scheduler.request('foreground')
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(1)
      jest.advanceTimersByTime(2000)
      scheduler.request('online')
      jest.advanceTimersByTime(2100)
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(2)
    })

    it.each([['ahead', 3_600_000], ['back', -3_600_000]])('a phone clock set %s changes neither the wait nor the gap', async (_, change) => {
      const { run, scheduler } = setUp()
      scheduler.request('online')
      await advance(2000)
      expect(run).toHaveBeenCalledTimes(1)
      jest.setSystemTime(Date.now() + change)
      scheduler.request('online')
      await advance(29_900)
      expect(run).toHaveBeenCalledTimes(1)
      await advance(200)
      expect(run).toHaveBeenCalledTimes(2)
    })

    it('brings a long retry forward also when the phone clock was set ahead', async () => {
      const run = jest.fn<Promise<SyncRunResult>, []>(async () => failed(new SyncTransportError('server', '503')))
      const { scheduler } = setUp({ run, retryBaseDelayMs: 15 * 60_000 })
      scheduler.request('appStart')
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(1)
      jest.setSystemTime(Date.now() + 3_600_000)
      scheduler.request('online')
      await advance(2100)
      expect(run).toHaveBeenCalledTimes(2)
    })

    it('does nothing without an account, while paused, or after stop (sign-out)', async () => {
      const signedOut = setUp({ canSync: async () => false })
      signedOut.scheduler.request('online')
      await advance(60_000)
      expect(signedOut.run).not.toHaveBeenCalled()
      expect(jest.getTimerCount()).toBe(0)

      const paused = setUp()
      paused.scheduler.pause()
      paused.scheduler.request('online')
      await advance(60_000)
      expect(paused.run).not.toHaveBeenCalled()

      const stopped = setUp()
      stopped.scheduler.request('online')
      stopped.scheduler.stop()
      stopped.scheduler.request('online')
      await advance(60_000)
      expect(stopped.run).not.toHaveBeenCalled()
    })
  })

  describe('to the background with something waiting (MOB-008)', () => {
    it('starts at once, in place of the pass that waits for more taps', async () => {
      const { run, scheduler } = setUp()
      scheduler.request('checkInSaved')
      scheduler.request('background')
      await flush()
      expect(run).toHaveBeenCalledTimes(1)
      expect(jest.getTimerCount()).toBe(0)
    })

    it.each([
      ['joins a running pass that already has it', false, 1],
      ['one more after a running pass when a save came during it', true, 2],
    ])('%s', async (_name, savesDuringPass, passes) => {
      let finish: (result: SyncRunResult) => void = () => undefined
      const run = jest.fn<Promise<SyncRunResult>, []>().mockReturnValueOnce(new Promise((resolve) => (finish = resolve))).mockResolvedValue(complete)
      const { scheduler } = setUp({ run })
      scheduler.request('foreground')
      await flush()
      if (savesDuringPass) scheduler.request('checkInSaved')
      scheduler.request('background')
      finish(complete)
      await flush()
      await scheduler.settled()
      expect(run).toHaveBeenCalledTimes(passes)
    })
  })
})

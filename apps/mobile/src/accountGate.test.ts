import type { DailySteps, HealthAdapter, LocalDayRange } from '@tothe100/platform-health'
import type { SqlDatabase } from '@tothe100/platform-storage'
import { AccountGateClosedError, createAccountGate, gateDatabase, gateHealthAdapter, type AccountGateDependencies, type SignInOutcome } from './accountGate'
import { openTestDatabase } from './sync/testDatabase'
import type { AccountAnswer } from './sync'

// The account gate alone (RF-126, architecture 5.3.3). accountGateServices.test.ts runs it with the real services.

const open: AccountAnswer = { state: 'open', isSignedIn: true }
const otherAccount: AccountAnswer = { state: 'otherAccount', isSignedIn: true }

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void; reject: (error: Error) => void }

const defer = <T>(): Deferred<T> => {
  let resolve: (value: T) => void = () => undefined
  let reject: (error: Error) => void = () => undefined
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

const setUp = (first: () => Promise<AccountAnswer> = async () => open, overrides: Partial<AccountGateDependencies> = {}) => {
  const log: string[] = []
  const sync = {
    accountBinding: jest.fn(async () => {
      log.push('binding')
      return 'bound' as const
    }),
    accountState: jest.fn<Promise<AccountAnswer>, [(string | null)?]>(first),
    pause: jest.fn(async () => void log.push('pause')),
    resume: jest.fn(() => void log.push('resume')),
  }
  const door = { close: jest.fn(), open: jest.fn() }
  const readUserAtStart = jest.fn<Promise<string | null>, []>(async () => 'user-a')
  const readStoredUser = jest.fn<Promise<string | null>, []>(async () => 'user-a')
  const openSync = jest.fn(async () => sync)
  const gate = createAccountGate({ hasBackend: true, readUserAtStart, readStoredUser, openSync, door, ...overrides })
  const isDoorClosed = () =>
    (door.close.mock.invocationCallOrder.at(-1) ?? 0) > (door.open.mock.invocationCallOrder.at(-1) ?? 0)
  return { gate, sync, door, log, readUserAtStart, readStoredUser, openSync, isDoorClosed }
}

const never = () => new Promise<never>(() => undefined)
const signedIn = async (): Promise<SignInOutcome> => 'signedIn'

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

const flush = async () => {
  for (let turn = 0; turn < 5; turn += 1) await jest.advanceTimersByTimeAsync(0)
}

describe('the first answer', () => {
  it('a build without a backend is open at once and reads nothing', () => {
    const { gate, openSync } = setUp(undefined, { hasBackend: false })
    expect(gate.state()).toBe('open')
    void gate.refresh()
    expect(openSync).not.toHaveBeenCalled()
  })

  it('work waits for it, then runs in order', async () => {
    const answer = defer<AccountAnswer>()
    const { gate } = setUp(() => answer.promise)
    const done: number[] = []
    void gate.run(async () => done.push(1))
    void gate.run(async () => done.push(2))
    void gate.refresh()
    await flush()
    expect(gate.state()).toBe('checking')
    expect(done).toEqual([])
    answer.resolve(open)
    await flush()
    expect(done).toEqual([1, 2])
  })

  it('another account: waiting and later work is refused, and the door is closed', async () => {
    const { gate, isDoorClosed } = setUp(async () => otherAccount)
    const work = jest.fn(async () => undefined)
    const waiting = expect(gate.run(work)).rejects.toBeInstanceOf(AccountGateClosedError)
    await gate.refresh()
    await waiting
    await expect(gate.run(work)).rejects.toBeInstanceOf(AccountGateClosedError)
    expect(work).not.toHaveBeenCalled()
    expect(isDoorClosed()).toBe(true)
  })

  it('reads the stored user before anything is opened, and hands it on until a read succeeds', async () => {
    const { gate, sync, readUserAtStart, openSync } = setUp()
    sync.accountState.mockRejectedValueOnce(new Error('database'))
    await gate.refresh()
    expect(readUserAtStart.mock.invocationCallOrder[0]).toBeLessThan(openSync.mock.invocationCallOrder[0] ?? 0)
    await gate.retry()
    await gate.refresh()
    expect(sync.accountState.mock.calls).toEqual([['user-a'], ['user-a'], [undefined]])
  })

  it('a stored user that cannot be read is unreadable, never signed out', async () => {
    const { gate, readUserAtStart, openSync } = setUp()
    readUserAtStart.mockRejectedValueOnce(new Error('keychain'))
    await gate.refresh()
    expect(gate.state()).toBe('unreadable')
    expect(openSync).not.toHaveBeenCalled()
    await gate.retry()
    expect(gate.state()).toBe('open')
  })

  it('no answer in 10 s is unreadable; an answer after 11 s opens the app without a tap', async () => {
    const answer = defer<AccountAnswer>()
    const { gate } = setUp(() => answer.promise)
    void gate.refresh()
    const work = jest.fn(async () => undefined)
    void gate.run(work)
    await jest.advanceTimersByTimeAsync(9_999)
    expect(gate.state()).toBe('checking')
    await jest.advanceTimersByTimeAsync(1_001)
    expect(gate.state()).toBe('unreadable')
    answer.resolve(open)
    await flush()
    expect(gate.state()).toBe('open')
    expect(work).toHaveBeenCalledTimes(1)
  })

  it('unreadable at start: the door is closed until an answer is read (test 4d)', async () => {
    const answer = defer<AccountAnswer>()
    const { gate, isDoorClosed } = setUp(() => answer.promise)
    void gate.refresh()
    await jest.advanceTimersByTimeAsync(10_000)
    expect(gate.state()).toBe('unreadable')
    expect(isDoorClosed()).toBe(true)
    answer.resolve(open)
    await flush()
    expect(isDoorClosed()).toBe(false)
  })

  it('Try again waits for an open that is still running, and its 10 s start over', async () => {
    const opening = defer<void>()
    const { gate, sync } = setUp()
    // As the app's: one open for everybody who asks.
    const opened = opening.promise.then(() => sync)
    const openSync = () => opened
    const slow = createAccountGate({ hasBackend: true, readUserAtStart: async () => null, readStoredUser: async () => null, openSync, door: { close: () => undefined, open: () => undefined } })
    void slow.refresh()
    await jest.advanceTimersByTimeAsync(10_000)
    expect(slow.state()).toBe('unreadable')
    void slow.retry()
    expect(slow.state()).toBe('checking')
    await jest.advanceTimersByTimeAsync(9_999)
    expect(slow.state()).toBe('checking')
    await jest.advanceTimersByTimeAsync(1)
    expect(slow.state()).toBe('unreadable')
    opening.resolve()
    await flush()
    expect(slow.state()).toBe('open')
    expect(gate.state()).toBe('checking')
  })

  it('whenOpen rejects when the read fails, and asks again the next time', async () => {
    const { gate, sync } = setUp()
    sync.accountState.mockRejectedValueOnce(new Error('database'))
    await expect(gate.whenOpen()).rejects.toThrow('database')
    await expect(gate.whenOpen()).resolves.toBeUndefined()
  })
})

describe('reading again', () => {
  const opened = async () => {
    const setup = setUp()
    await setup.gate.refresh()
    return setup
  }

  it('a normal return to the front keeps the answer during the read and after a failed or slow one', async () => {
    const { gate, sync } = await opened()
    sync.accountState.mockRejectedValueOnce(new Error('database'))
    const reading = gate.refresh()
    expect(gate.state()).toBe('open')
    await reading
    expect(gate.state()).toBe('open')
    sync.accountState.mockReturnValueOnce(never())
    void gate.refresh()
    await jest.advanceTimersByTimeAsync(10_001)
    expect(gate.state()).toBe('open')
  })

  it.each([['auth reports another user', 'user-b'], ['sync reports a mismatch', undefined]])('%s: work waits during the read', async (_name, userId) => {
    const { gate, sync, isDoorClosed } = await opened()
    const answer = defer<AccountAnswer>()
    sync.accountState.mockReturnValueOnce(answer.promise)
    void gate.recheck(userId)
    expect(gate.state()).toBe('rechecking')
    expect(isDoorClosed()).toBe(true)
    const work = jest.fn(async () => undefined)
    void gate.run(work)
    await flush()
    expect(sync.accountState).toHaveBeenLastCalledWith(userId)
    expect(work).not.toHaveBeenCalled()
    expect(sync.resume).not.toHaveBeenCalled()
    answer.resolve(open)
    await flush()
    expect(work).toHaveBeenCalledTimes(1)
    expect(isDoorClosed()).toBe(false)
    expect(sync.resume).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['auth reports another user, the read fails', 'user-b', () => Promise.reject(new Error('database'))],
    ['auth reports another user, the read never answers', 'user-b', never],
    ['sync reports a mismatch, the read fails', undefined, () => Promise.reject(new Error('database'))],
    ['sync reports a mismatch, the read never answers', undefined, never],
  ])('%s: unreadable, and a return to the front does not bring the old answer back', async (_name, userId, read) => {
    const { gate, sync, isDoorClosed } = await opened()
    sync.accountState.mockImplementation(read)
    const work = jest.fn(async () => undefined)
    void gate.recheck(userId)
    await jest.advanceTimersByTimeAsync(10_000)
    expect(gate.state()).toBe('unreadable')
    void gate.run(work)
    void gate.refresh()
    await jest.advanceTimersByTimeAsync(10_000)
    expect(gate.state()).toBe('unreadable')
    expect(work).not.toHaveBeenCalled()
    expect(isDoorClosed()).toBe(true)
  })

  it('another user reported: work already running is cut off', async () => {
    const { gate } = await opened()
    let signal: AbortSignal | undefined
    void gate.run((cutOff) => {
      signal = cutOff
      return never()
    })
    void gate.recheck('user-b')
    expect(signal?.aborted).toBe(true)
  })

  it('a normal read that finds another account cuts off running work too', async () => {
    const { gate, sync } = await opened()
    let signal: AbortSignal | undefined
    void gate.run((cutOff) => {
      signal = cutOff
      return never()
    })
    await gate.refresh()
    expect(signal?.aborted).toBe(false)
    sync.accountState.mockResolvedValue(otherAccount)
    await gate.refresh()
    expect(gate.state()).toBe('otherAccount')
    expect(signal?.aborted).toBe(true)
  })

  it('the reported user is kept until a read with it succeeds', async () => {
    const { gate, sync } = await opened()
    sync.accountState.mockRejectedValueOnce(new Error('database'))
    await gate.recheck('user-b')
    await gate.refresh()
    expect(sync.accountState.mock.calls.slice(1)).toEqual([['user-b'], ['user-b']])
  })

  it('a second read starts only after the first: it may be about to write the mark', async () => {
    const { gate, sync } = await opened()
    const first = defer<AccountAnswer>()
    sync.accountState.mockReturnValueOnce(first.promise)
    void gate.recheck('user-b')
    await flush()
    void gate.refresh()
    await flush()
    expect(sync.accountState).toHaveBeenCalledTimes(2)
    first.resolve(otherAccount)
    await flush()
    expect(sync.accountState).toHaveBeenCalledTimes(3)
  })
})

describe('switchAccount', () => {
  const opened = async () => {
    const setup = setUp()
    await setup.gate.refresh()
    return setup
  }

  it('waits for running work and sync, then signs in, then binds before it reads', async () => {
    const { gate, log, sync } = await opened()
    const save = defer<void>()
    void gate.run(async () => {
      await save.promise
      log.push('saved')
    })
    sync.accountState.mockImplementation(async () => {
      log.push('state')
      return open
    })
    const switching = gate.switchAccount(async () => {
      log.push('signIn')
      return 'signedIn'
    })
    await jest.advanceTimersByTimeAsync(4_000)
    expect(log).toEqual(['pause'])
    save.resolve()
    expect(await switching).toBe('signedIn')
    await flush()
    expect(log).toEqual(['pause', 'saved', 'signIn', 'binding', 'state', 'resume'])
  })

  it('after 5 s it goes on: what still runs is cut off and the door is closed before auth is called', async () => {
    const { gate, isDoorClosed } = await opened()
    let signal: AbortSignal | undefined
    void gate.run((cutOff) => {
      signal = cutOff
      return never()
    })
    const signIn = jest.fn(async (): Promise<SignInOutcome> => {
      expect(isDoorClosed()).toBe(true)
      expect(signal?.aborted).toBe(true)
      return 'signedIn'
    })
    const switching = gate.switchAccount(signIn)
    await jest.advanceTimersByTimeAsync(4_999)
    expect(signIn).not.toHaveBeenCalled()
    await jest.advanceTimersByTimeAsync(1)
    expect(await switching).toBe('signedIn')
    expect(isDoorClosed()).toBe(false)
  })

  it('a sync that cannot be opened or paused does not hold the sign-in longer than 5 s', async () => {
    const { gate, sync } = await opened()
    sync.pause.mockReturnValueOnce(never())
    const switching = gate.switchAccount(signedIn)
    await jest.advanceTimersByTimeAsync(5_000)
    expect(await switching).toBe('signedIn')
    await flush()
    expect(sync.resume).toHaveBeenCalledTimes(1)
  })

  it('another account: waiting work is refused and the door stays closed', async () => {
    const { gate, sync, isDoorClosed } = await opened()
    sync.accountState.mockResolvedValue(otherAccount)
    const work = jest.fn(async () => undefined)
    const switching = gate.switchAccount(signedIn)
    const waiting = expect(gate.run(work)).rejects.toBeInstanceOf(AccountGateClosedError)
    expect(await switching).toBe('otherAccount')
    await waiting
    expect(work).not.toHaveBeenCalled()
    expect(isDoorClosed()).toBe(true)
  })

  it.each(['cancelled', 'invalidCode', 'failed', 'unavailable'] as const)('%s: back to the state before, waiting work runs, sync goes on', async (outcome) => {
    const { gate, sync, isDoorClosed } = await opened()
    const switching = gate.switchAccount(async () => outcome)
    const work = gate.run(async () => 'stored')
    expect(await switching).toBe(outcome)
    await flush()
    expect(await work).toBe('stored')
    expect(gate.state()).toBe('open')
    await flush()
    expect(sync.resume).toHaveBeenCalledTimes(1)
    expect(isDoorClosed()).toBe(false)
  })

  it.each([
    ['failed', async (): Promise<SignInOutcome> => 'failed'],
    ['cancelled', async (): Promise<SignInOutcome> => 'cancelled'],
    ['thrown', async (): Promise<SignInOutcome> => Promise.reject(new Error('listener'))],
  ])('%s, but another session was stored: the answer is read again, never the state before', async (_name, signIn) => {
    const { gate, sync, readStoredUser, log } = await opened()
    readStoredUser.mockResolvedValueOnce('user-a').mockResolvedValue('user-b')
    sync.accountState.mockResolvedValue(otherAccount)
    const switching = gate.switchAccount(signIn)
    const waiting = expect(gate.run(async () => undefined)).rejects.toBeInstanceOf(AccountGateClosedError)
    expect(await switching).toBe('otherAccount')
    await waiting
    expect(log).toContain('binding')
  })

  it('failed, but the owner’s own session was stored: signed in', async () => {
    const { gate, readStoredUser } = await opened()
    readStoredUser.mockResolvedValueOnce(null).mockResolvedValue('user-a')
    expect(await gate.switchAccount(async () => 'failed')).toBe('signedIn')
    expect(gate.state()).toBe('open')
  })

  it.each([['invalidCode', 'invalidCode'], ['cancelled', 'cancelled'], ['signedIn', 'failed']] as const)(
    '%s, and nobody is stored any more: %s, never signed in, and the answer is read again',
    async (outcome, expected) => {
      const { gate, sync, readStoredUser } = await opened()
      readStoredUser.mockResolvedValueOnce('user-a').mockResolvedValue(null)
      sync.accountState.mockClear()
      sync.accountState.mockResolvedValue({ state: 'open', isSignedIn: false })
      expect(await gate.switchAccount(async () => outcome)).toBe(expected)
      expect(sync.accountState).toHaveBeenCalledTimes(1)
    },
  )

  it('failed, and the stored user cannot be read: not the state before', async () => {
    const { gate, sync, readStoredUser } = await opened()
    readStoredUser.mockResolvedValueOnce('user-a').mockRejectedValue(new Error('keychain'))
    sync.accountState.mockRejectedValue(new Error('keychain'))
    void gate.switchAccount(async () => 'failed')
    await flush()
    expect(gate.state()).toBe('unreadable')
  })

  it('a user auth reports during the sign-in is only noted: no read before the database is bound', async () => {
    const { gate, sync, log } = await opened()
    sync.accountState.mockClear()
    expect(
      await gate.switchAccount(async () => {
        await gate.recheck('user-b')
        await gate.refresh()
        log.push('signedIn')
        return 'signedIn'
      }),
    ).toBe('signedIn')
    await flush()
    expect(log.indexOf('signedIn')).toBeLessThan(log.indexOf('binding'))
    expect(sync.accountState.mock.calls).toEqual([['user-b']])
  })

  it('cancelled while the first answer is still being read: sync goes on once that answer opens the app', async () => {
    const answer = defer<AccountAnswer>()
    const { gate, sync } = setUp(() => answer.promise)
    void gate.refresh()
    await flush()
    const switching = gate.switchAccount(async () => 'cancelled')
    await flush()
    expect(await switching).toBe('cancelled')
    expect(gate.state()).toBe('checking')
    expect(sync.pause).toHaveBeenCalledTimes(1)
    expect(sync.resume).not.toHaveBeenCalled()
    answer.resolve(open)
    await flush()
    expect(gate.state()).toBe('open')
    expect(sync.resume).toHaveBeenCalledTimes(1)
  })

  it('a mismatch sync reported during a cancelled sign-in is checked after it', async () => {
    const { gate, sync } = await opened()
    sync.accountState.mockResolvedValue(otherAccount)
    await gate.switchAccount(async () => {
      void gate.recheck()
      return 'cancelled'
    })
    await flush()
    expect(gate.state()).toBe('otherAccount')
  })

  it('a sign-in that throws gives the state back too', async () => {
    const { gate, sync } = await opened()
    await expect(gate.switchAccount(async () => Promise.reject(new Error('native')))).rejects.toThrow('native')
    expect(gate.state()).toBe('open')
    await flush()
    expect(sync.resume).toHaveBeenCalledTimes(1)
  })

  it('a second call while one runs gets the first one’s result and starts no second sign-in', async () => {
    const { gate } = await opened()
    const second = jest.fn(signedIn)
    const first = gate.switchAccount(async () => 'invalidCode')
    expect(gate.switchAccount(second)).toBe(first)
    expect(await first).toBe('invalidCode')
    expect(second).not.toHaveBeenCalled()
    expect(await gate.switchAccount(second)).toBe('signedIn')
  })

  it('an answer that cannot be read after the sign-in: unreadable, and the promise waits for Try again', async () => {
    const { gate, sync } = await opened()
    sync.accountState.mockRejectedValueOnce(new Error('database'))
    const done = jest.fn()
    void gate.switchAccount(signedIn).then(done)
    await flush()
    expect(gate.state()).toBe('unreadable')
    expect(done).not.toHaveBeenCalled()
    await gate.retry()
    await flush()
    expect(done).toHaveBeenCalledWith('signedIn')
    expect(sync.accountBinding).toHaveBeenCalledTimes(2)
  })
})

describe('gateDatabase', () => {
  let db: SqlDatabase
  beforeEach(async () => {
    jest.useRealTimers()
    db = await openTestDatabase()
  })

  it('a transaction that runs when a sign-in starts finishes whole: its statements do not wait for the gate', async () => {
    const { gate } = setUp()
    await gate.refresh()
    const gated = gateDatabase(db, gate.run)
    const middle = defer<void>()
    const saving = gated.transaction(async (tx) => {
      await tx.run("INSERT INTO sync_state (key, value) VALUES ('one', '1')")
      await middle.promise
      await tx.run("INSERT INTO sync_state (key, value) VALUES ('two', '2')")
    })
    const signIn = jest.fn(signedIn)
    const switching = gate.switchAccount(signIn)
    await new Promise((resolve) => setImmediate(resolve))
    expect(signIn).not.toHaveBeenCalled()
    middle.resolve()
    await saving
    expect(await switching).toBe('signedIn')
    expect(await db.getAll("SELECT key FROM sync_state WHERE key IN ('one', 'two') ORDER BY key")).toEqual([{ key: 'one' }, { key: 'two' }])
  })

  it('refuses every kind of statement for another account', async () => {
    const { gate } = setUp(async () => otherAccount)
    await gate.refresh()
    const gated = gateDatabase(db, gate.run)
    const task = jest.fn(async () => undefined)
    for (const statement of [
      () => gated.run('DELETE FROM sync_state'),
      () => gated.execute('DELETE FROM sync_state'),
      () => gated.getAll('SELECT * FROM sync_state'),
      () => gated.getFirst('SELECT * FROM sync_state'),
      () => gated.transaction(task),
    ]) {
      await expect(statement()).rejects.toBeInstanceOf(AccountGateClosedError)
    }
    expect(task).not.toHaveBeenCalled()
  })
})

describe('gateHealthAdapter', () => {
  const range: LocalDayRange = { dateKeys: ['2026-12-22'], start: new Date(0), end: new Date(1) }
  const profile = { birthYear: 1968, sex: 'female' as const, heightCm: 165, wheelchair: false }
  const adapterWith = (overrides: Partial<HealthAdapter> = {}): HealthAdapter => ({
    platform: 'ios',
    getPermissionStatus: async () => ({ state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] }),
    requestPermissions: async () => ({ state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] }),
    readDailySteps: async () => [],
    readSleepSegments: async () => [],
    readDataSources: async () => ({ steps: [], sleep: [] }),
    readWorkouts: async () => [],
    canReadWorkouts: async () => true,
    canReadWeights: async () => true,
    readWeights: async () => [],
    canReadBloodPressure: async () => null,
    readBloodPressure: async () => [],
    readProfileDetails: async () => profile,
    openSettings: async () => undefined,
    ...overrides,
  })

  it('the owner: the reads and what they were asked for pass through', async () => {
    const { gate } = setUp()
    await gate.refresh()
    const readWorkouts = jest.fn<ReturnType<HealthAdapter['readWorkouts']>, Parameters<HealthAdapter['readWorkouts']>>(async () => [])
    const readDataSources = jest.fn<ReturnType<HealthAdapter['readDataSources']>, Parameters<HealthAdapter['readDataSources']>>(async () => ({ steps: [], sleep: [] }))
    const readBloodPressure = jest.fn<ReturnType<HealthAdapter['readBloodPressure']>, Parameters<HealthAdapter['readBloodPressure']>>(async () => [])
    const health = gateHealthAdapter(adapterWith({ readWorkouts, readDataSources, readBloodPressure }), gate.run)
    const since = new Date(0)
    const options = { maxMinutes: 480, since }
    await health.readWorkouts(range, options)
    expect(readWorkouts).toHaveBeenCalledWith(range, options)
    await health.readDataSources(range, ['sleep'], since)
    expect(readDataSources).toHaveBeenCalledWith(range, ['sleep'], since)
    await health.readBloodPressure(range, since)
    expect(readBloodPressure).toHaveBeenCalledWith(range, since)
    expect(await health.readProfileDetails()).toEqual(profile)
  })

  it('another account: every read rejects, none answers "no data"', async () => {
    const { gate } = setUp(async () => otherAccount)
    await gate.refresh()
    const health = gateHealthAdapter(adapterWith(), gate.run)
    await expect(health.readDailySteps(range)).rejects.toBeInstanceOf(AccountGateClosedError)
    await expect(health.readSleepSegments(range)).rejects.toBeInstanceOf(AccountGateClosedError)
    await expect(health.readDataSources(range)).rejects.toBeInstanceOf(AccountGateClosedError)
    await expect(health.readWorkouts(range, { maxMinutes: 480 })).rejects.toBeInstanceOf(AccountGateClosedError)
    await expect(health.canReadWorkouts()).rejects.toBeInstanceOf(AccountGateClosedError)
    await expect(health.canReadWeights()).rejects.toBeInstanceOf(AccountGateClosedError)
    await expect(health.readWeights(range)).rejects.toBeInstanceOf(AccountGateClosedError)
    await expect(health.canReadBloodPressure()).rejects.toBeInstanceOf(AccountGateClosedError)
    await expect(health.readBloodPressure(range)).rejects.toBeInstanceOf(AccountGateClosedError)
    await expect(health.readProfileDetails()).rejects.toBeInstanceOf(AccountGateClosedError)
  })

  it.each([
    ['a cancelled sign-in: the read is made again', 'cancelled' as const, open],
    ['the owner signs in: the read is made again', 'signedIn' as const, open],
    ['another account: the read rejects, and its late answer is dropped', 'signedIn' as const, otherAccount],
  ])('cut off, then %s', async (_name, outcome, next) => {
    const { gate, sync } = setUp()
    await gate.refresh()
    const late = defer<DailySteps[]>()
    const read = jest.fn<Promise<DailySteps[]>, []>().mockReturnValueOnce(late.promise).mockResolvedValue([{ date: '2026-12-22', steps: 4000 }])
    const reading = gateHealthAdapter(adapterWith({ readDailySteps: read }), gate.run).readDailySteps(range)
    const settledReading = reading.then((days) => days, (error: unknown) => error)
    sync.accountState.mockResolvedValue(next)
    const switching = gate.switchAccount(async () => outcome)
    await jest.advanceTimersByTimeAsync(5_000)
    await switching
    late.resolve([])
    const result = await settledReading
    if (next === otherAccount) expect(result).toBeInstanceOf(AccountGateClosedError)
    else expect(result).toEqual([{ date: '2026-12-22', steps: 4000 }])
    expect(read).toHaveBeenCalledTimes(next === otherAccount ? 1 : 2)
  })
})

describe('what the screens follow', () => {
  it('a hold keeps the last answer on screen while work follows the state; the release tells the screens', async () => {
    const { gate, sync } = setUp()
    await gate.refresh()
    const release = gate.holdScreens()
    sync.accountState.mockResolvedValue(otherAccount)
    const reading = gate.recheck('user-b')
    expect([gate.state(), gate.screenState()]).toEqual(['rechecking', 'open'])
    await reading
    expect([gate.state(), gate.screenState()]).toEqual(['otherAccount', 'open'])
    await expect(gate.run(async () => undefined)).rejects.toBeInstanceOf(AccountGateClosedError)
    const onChange = jest.fn()
    gate.onChange(onChange)
    release()
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(gate.screenState()).toBe('otherAccount')
    // A second release takes nobody else's hold away.
    gate.holdScreens()
    release()
    sync.accountState.mockResolvedValue(open)
    await gate.refresh()
    expect([gate.state(), gate.screenState()]).toEqual(['open', 'otherAccount'])
  })

  it('a hold that begins under the cover lifts it: the self-harm sheet is never hidden', async () => {
    const { gate, sync } = setUp()
    await gate.refresh()
    sync.accountState.mockImplementation(never)
    void gate.recheck('user-b')
    expect(gate.screenState()).toBe('rechecking')
    const release = gate.holdScreens()
    expect(gate.screenState()).toBe('open')
    release()
    expect(gate.screenState()).toBe('rechecking')
  })
})

describe('a read that never comes back', () => {
  it('Try again does not wait for it once its 10 s are over, and a late answer of it changes nothing', async () => {
    const lost = defer<AccountAnswer>()
    const { gate, sync } = setUp(() => lost.promise)
    void gate.refresh()
    await jest.advanceTimersByTimeAsync(10_000)
    sync.accountState.mockResolvedValue(otherAccount)
    await gate.retry()
    expect(gate.state()).toBe('otherAccount')
    // The new read had the same user as the lost one.
    expect(sync.accountState.mock.calls).toEqual([['user-a'], ['user-a']])
    lost.resolve(open)
    await flush()
    expect(gate.state()).toBe('otherAccount')
  })

  it('a sign-in behind it ends after Try again', async () => {
    const { gate, sync } = setUp()
    await gate.refresh()
    sync.accountState.mockImplementationOnce(never)
    const result = gate.switchAccount(signedIn)
    await jest.advanceTimersByTimeAsync(10_000)
    expect(gate.state()).toBe('unreadable')
    await gate.retry()
    await expect(result).resolves.toBe('signedIn')
    expect(gate.state()).toBe('open')
  })

  it('the stored session not answering before a sign-in does not hold it', async () => {
    const { gate, readStoredUser } = setUp()
    await gate.refresh()
    readStoredUser.mockImplementationOnce(never)
    const signIn = jest.fn(signedIn)
    const result = gate.switchAccount(signIn)
    await jest.advanceTimersByTimeAsync(10_000)
    expect(signIn).toHaveBeenCalledTimes(1)
    await expect(result).resolves.toBe('signedIn')
  })
})

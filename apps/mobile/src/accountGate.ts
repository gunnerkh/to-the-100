import type { ProviderSignInResult, RequestDoor, VerifyEmailCodeResult } from '@tothe100/platform-auth'
import type { HealthAdapter } from '@tothe100/platform-health'
import type { SqlDatabase } from '@tothe100/platform-storage'
import type { AccountAnswer, AppSync } from './sync'

/**
 * The account gate (RF-126, architecture 5.3.3): whether personal work may run, answered once for the whole app, so no
 * screen, repository or save checks the account itself.
 *
 * - `checking`: app start, no answer yet. Work waits.
 * - `open`: the data may be shown and changed. Work runs.
 * - `switching`: a sign-in is running. Work waits.
 * - `rechecking`: another user was reported and the answer is read again. Work waits and a cover hides the screens.
 * - `otherAccount`: the data belongs to someone else. Work is refused.
 * - `unreadable`: the phone can't tell. Work waits.
 */
export type AccountGateState = 'checking' | 'open' | 'switching' | 'rechecking' | 'otherAccount' | 'unreadable'

/** What a sign-in answers, whichever way it was started. */
export type SignInOutcome = ProviderSignInResult | VerifyEmailCodeResult

export class AccountGateClosedError extends Error {
  constructor() {
    super('The information on this phone belongs to another account')
    this.name = 'AccountGateClosedError'
  }
}

/** The work outlived the limit of a sign-in: its result is dropped. */
export class WorkCutOffError extends Error {
  constructor() {
    super('A sign-in did not wait for this work')
    this.name = 'WorkCutOffError'
  }
}

/**
 * Personal work. `cutOff` is aborted when a sign-in stopped waiting for it: from then on it may finish writing to the
 * database, but makes no file, shares nothing and hands no result on (Dr. Fatima, 22 Dec 2026).
 */
export type GatedWork<T> = (cutOff: AbortSignal) => Promise<T>

export type AccountGate = {
  state: () => AccountGateState
  /** Whether a session is stored on this phone, as last read (the mismatch screen's words). */
  isSignedIn: () => boolean
  /** Called after every change of the state. Returns an unsubscribe. */
  onChange: (listener: () => void) => () => void
  /** What the screens follow: `state()`, or the last answer while a hold keeps them as they are. */
  screenState: () => AccountGateState
  /**
   * Keeps the screens as they are while Need help or the self-harm sheet is open: neither is ever covered or closed.
   * Work follows `state()` all the same. Returns the release.
   */
  holdScreens: () => () => void
  /** Whether Need help or the self-harm sheet is on top now. */
  isHeld: () => boolean
  /** Runs, waits or is refused, by the state. Never call it from inside gated work: that would wait for itself. */
  run: <T>(work: GatedWork<T>) => Promise<T>
  /** Resolves when no personal work is running. */
  settled: () => Promise<void>
  /** Resolves when the data may be read. Rejects when a read fails, so the caller's own "Try again" asks again. */
  whenOpen: () => Promise<void>
  /** Reads again with nothing pointing to another user: the last answer stays meanwhile, and after a failed read. */
  refresh: () => Promise<void>
  /**
   * Another user was reported (`userId` from auth, none from sync): work waits during the read, and a failed one leaves
   * `unreadable`. No earlier answer comes back until a read succeeds.
   */
  recheck: (userId?: string) => Promise<void>
  /**
   * "Try again": waits for a read that is still within its limit, else starts one, with a new limit. A read that ran out
   * of time is not waited for: one lost answer would otherwise hold every later read, and the sign-in behind it, for ever.
   */
  retry: () => Promise<void>
  /**
   * The only way to start a session: running work and sync finish first (at most `finishLimitMs`) and the rest is cut
   * off, then `signIn` runs, then the new answer is read. Its word is not enough: supabase-js can store the new session
   * and still fail, so the state before comes back only when the stored user is the same. A call while one runs gets
   * that one's result.
   */
  switchAccount: (signIn: () => Promise<SignInOutcome>) => Promise<SignInOutcome | 'otherAccount'>
}

export type AccountGateDependencies = {
  /** A build without a backend has no accounts: always open. */
  hasBackend: boolean
  /** The user of the session stored when the app started, read before the backend client exists (it can remove it). */
  readUserAtStart: () => Promise<string | null>
  /** The user of the session stored now. */
  readStoredUser: () => Promise<string | null>
  openSync: () => Promise<Pick<AppSync, 'accountBinding' | 'accountState' | 'pause' | 'resume'>>
  /** Every server call goes through it. Open only while the owner is not in doubt (`isDoorOpen` below). */
  door: Pick<RequestDoor, 'close' | 'open'>
  /** How long an answer may take before the state is `unreadable`. A later answer still counts. */
  readLimitMs?: number
  /** How long a sign-in waits for running work. */
  finishLimitMs?: number
}

type WaitingWork = { start: () => void; refuse: () => void }

const ignore = (): void => undefined

export const createAccountGate = ({
  hasBackend,
  readUserAtStart,
  readStoredUser,
  openSync,
  door,
  readLimitMs = 10_000,
  finishLimitMs = 5_000,
}: AccountGateDependencies): AccountGate => {
  let answer: AccountAnswer | null = hasBackend ? null : { state: 'open', isSignedIn: false }
  let isUnreadable = false
  // Another user was reported and no read has succeeded since.
  let isSuspect = false
  // `signingIn`: until `signIn` has answered. `answering`: signed in, the new answer isn't read yet.
  let phase: 'none' | 'signingIn' | 'answering' = 'none'
  let hasCutOff = false
  // The door was closed since sync last resumed: sync may be paused, or a pass refused. Neither goes on by itself.
  let needsResume = false
  let cutOff = new AbortController()

  let isFirstRead = true
  // A user to use instead of the stored session, which may be gone by now. Kept until a read with it succeeds.
  let knownUserId: string | null | undefined
  let latestRead = 0
  let reading: Promise<void> | null = null
  let readTimer: ReturnType<typeof setTimeout> | undefined
  let wantsAfterSwitch: 'nothing' | 'refresh' | 'recheck' = 'nothing'
  let switching: Promise<SignInOutcome | 'otherAccount'> | null = null

  const running = new Set<Promise<unknown>>()
  let waitingWork: WaitingWork[] = []
  let openListeners: (() => void)[] = []
  let answerListeners: (() => void)[] = []
  const changeListeners = new Set<() => void>()
  let screenHolds = 0
  let lastShownAnswer: AccountAnswer['state'] | null = answer?.state ?? null

  const state = (): AccountGateState => {
    if (phase === 'signingIn') return 'switching'
    if (isUnreadable) return 'unreadable'
    if (phase === 'answering') return 'switching'
    if (isSuspect) return 'rechecking'
    return answer?.state ?? 'checking'
  }

  const screenState = (): AccountGateState => (screenHolds > 0 && lastShownAnswer ? lastShownAnswer : state())

  const tellListeners = () => {
    const current = state()
    if (screenHolds === 0 && (current === 'open' || current === 'otherAccount')) lastShownAnswer = current
    changeListeners.forEach((listener) => listener())
  }

  const holdScreens = () => {
    screenHolds += 1
    let isHeld = true
    tellListeners()
    return () => {
      if (!isHeld) return
      isHeld = false
      screenHolds -= 1
      tellListeners()
    }
  }

  const track = <T>(work: GatedWork<T>): Promise<T> => {
    const { signal } = cutOff
    const task = (async () => work(signal))()
    running.add(task)
    void task.catch(ignore).then(() => running.delete(task))
    return task
  }

  // Ends the pause and asks for one pass.
  const resumeSync = () => {
    openSync().then((sync) => sync.resume(), ignore)
  }

  // Open at start and while a sign-in waits for running work, so that work can finish.
  const isDoorOpen = () => !hasCutOff && !isSuspect && !isUnreadable && answer?.state !== 'otherAccount'

  // After every change: the door follows the state, and what waited runs or is refused.
  const settleState = () => {
    if (isDoorOpen()) {
      door.open()
    } else {
      door.close()
      needsResume = true
    }
    const current = state()
    if (current === 'open' || current === 'otherAccount') {
      const work = waitingWork
      waitingWork = []
      work.forEach(({ start, refuse }) => (current === 'open' ? start() : refuse()))
    }
    if (current === 'open') {
      const listeners = openListeners
      openListeners = []
      listeners.forEach((listener) => listener())
      if (needsResume) {
        needsResume = false
        resumeSync()
      }
    }
    tellListeners()
  }

  const cutOffWork = () => {
    cutOff.abort()
    cutOff = new AbortController()
  }

  const giveUpReading = () => {
    if (answer && !isSuspect && phase === 'none') return
    isUnreadable = true
    settleState()
  }

  const startReadTimer = () => {
    clearTimeout(readTimer)
    readTimer = setTimeout(giveUpReading, readLimitMs)
  }

  const load = async (): Promise<{ next: AccountAnswer; userId: string | null | undefined }> => {
    if (isFirstRead && phase === 'none' && knownUserId === undefined) knownUserId = await readUserAtStart()
    const userId = knownUserId
    const sync = await openSync()
    // First after a sign-in: it adopts data without an owner (5.3.3).
    if (phase === 'answering') await sync.accountBinding()
    return { next: await sync.accountState(userId), userId }
  }

  // One read at a time, or a later one could miss the `otherAccountSeen` an earlier one is about to write. Only a read
  // that ran out of time is overtaken: the new one has the same user, so it finds and writes the same.
  const read = (earlier = reading): Promise<void> => {
    const id = (latestRead += 1)
    startReadTimer()
    const task = (async () => {
      await earlier?.catch(ignore)
      if (id !== latestRead) return
      try {
        const { next, userId } = await load()
        if (id !== latestRead) return
        isFirstRead = false
        if (knownUserId === userId) knownUserId = undefined
        answer = next
        isUnreadable = false
        isSuspect = false
        if (phase === 'answering') {
          phase = 'none'
          hasCutOff = false
        }
      } catch (error) {
        if (id === latestRead) giveUpReading()
        throw error
      } finally {
        if (id === latestRead) {
          clearTimeout(readTimer)
          reading = null
        }
      }
      const listeners = answerListeners
      answerListeners = []
      settleState()
      // However the read began: nothing that started while the data was open goes on.
      if (answer.state === 'otherAccount') cutOffWork()
      listeners.forEach((listener) => listener())
    })()
    reading = task
    void task.catch(ignore)
    return task
  }

  const isSwitching = () => phase === 'signingIn' || (phase === 'answering' && !isUnreadable)

  // While a sign-in runs, reports are only noted: a read of their own could open the gate before the sign-in has bound
  // the database.
  const refresh = async (): Promise<void> => {
    if (!hasBackend) return
    if (isSwitching()) {
      if (wantsAfterSwitch === 'nothing') wantsAfterSwitch = 'refresh'
      return
    }
    await read().catch(ignore)
  }

  const recheck = async (userId?: string): Promise<void> => {
    if (!hasBackend) return
    if (userId !== undefined) knownUserId = userId
    if (isSwitching()) {
      wantsAfterSwitch = 'recheck'
      return
    }
    isSuspect = true
    settleState()
    cutOffWork()
    await read().catch(ignore)
  }

  const retry = async (): Promise<void> => {
    if (!hasBackend || phase === 'signingIn' || state() === 'open' || state() === 'otherAccount') return
    const isOutOfTime = reading !== null && isUnreadable
    if (reading && !isOutOfTime) startReadTimer()
    const task = isOutOfTime ? read(null) : (reading ?? read())
    isUnreadable = false
    settleState()
    await task.catch(ignore)
  }

  const settled = async () => {
    while (running.size > 0) await Promise.allSettled([...running])
  }

  // Sync and personal work finish or the limit passes; what is left is cut off.
  const finishRunningWork = async (): Promise<void> => {
    let isOver = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const pauseSync = async () => {
      const sync = await openSync()
      if (!isOver) await sync.pause()
    }
    const limit = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, finishLimitMs)
    })
    await Promise.race([Promise.all([pauseSync().catch(ignore), settled()]), limit])
    clearTimeout(timer)
    isOver = true
    hasCutOff = true
    settleState()
    cutOffWork()
  }

  // The new answer, however often it has to be asked for.
  const readAfterSignIn = async () => {
    phase = 'answering'
    answer = null
    isUnreadable = false
    isSuspect = false
    isFirstRead = false
    wantsAfterSwitch = 'nothing'
    const answered = new Promise<void>((resolve) => answerListeners.push(resolve))
    settleState()
    void read().catch(ignore)
    await answered
  }

  // Undefined when it can't be read, or not in time, which is no answer.
  const storedUserInTime = async (): Promise<string | null | undefined> => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limit = new Promise<undefined>((resolve) => {
      timer = setTimeout(() => resolve(undefined), readLimitMs)
    })
    const user = await Promise.race([readStoredUser().catch(() => undefined), limit])
    clearTimeout(timer)
    return user
  }

  const switchOnce = async (signIn: () => Promise<SignInOutcome>): Promise<SignInOutcome | 'otherAccount'> => {
    phase = 'signingIn'
    settleState()
    await finishRunningWork()
    const userBefore = await storedUserInTime()
    const knownBefore = knownUserId
    // From here on it is the user auth reports during this sign-in.
    knownUserId = undefined
    wantsAfterSwitch = 'nothing'
    const result = await signIn().then(
      (outcome) => ({ outcome }),
      (error: unknown) => ({ error }),
    )
    const reported = 'outcome' in result ? result.outcome : 'failed'
    const userNow = await storedUserInTime()
    const isSameUser = userBefore !== undefined && userNow === userBefore && (knownUserId ?? userBefore) === userBefore
    if (reported !== 'signedIn' && isSameUser) {
      phase = 'none'
      hasCutOff = false
      knownUserId = knownBefore
      settleState()
    } else {
      await readAfterSignIn()
      if (state() === 'otherAccount' && answer?.isSignedIn) return 'otherAccount'
      if (userNow !== null && answer?.isSignedIn) return 'signedIn'
    }
    if ('error' in result) throw result.error
    return reported === 'signedIn' ? 'failed' : reported
  }

  return {
    state,
    isSignedIn: () => answer?.isSignedIn ?? false,
    onChange: (listener) => {
      changeListeners.add(listener)
      return () => {
        changeListeners.delete(listener)
      }
    },
    run: (work) => {
      const current = state()
      if (current === 'open') return track(work)
      if (current === 'otherAccount') return Promise.reject(new AccountGateClosedError())
      return new Promise((resolve, reject) => {
        waitingWork.push({
          start: () => void track(work).then(resolve, reject),
          refuse: () => reject(new AccountGateClosedError()),
        })
      })
    },
    screenState,
    holdScreens,
    isHeld: () => screenHolds > 0,
    settled,
    whenOpen: async () => {
      if (state() === 'checking' || (state() === 'unreadable' && !reading && phase === 'none')) await (reading ?? read())
      if (state() !== 'open') await new Promise<void>((resolve) => openListeners.push(resolve))
    },
    refresh,
    recheck,
    retry,
    switchAccount: (signIn) => {
      switching ??= switchOnce(signIn).finally(() => {
        switching = null
        const wanted = wantsAfterSwitch
        wantsAfterSwitch = 'nothing'
        if (wanted === 'recheck' && state() !== 'otherAccount') void recheck()
        else if (wanted !== 'nothing') void refresh()
      })
      return switching
    },
  }
}

/**
 * The database behind the gate. A transaction is one piece of work: its own statements use the handle it is given and
 * don't queue again, or they would wait for a gate that waits for them.
 */
export const gateDatabase = (db: SqlDatabase, run: AccountGate['run']): SqlDatabase => ({
  execute: (sql) => run(() => db.execute(sql)),
  run: (sql, params) => run(() => db.run(sql, params)),
  getAll: (sql, params) => run(() => db.getAll(sql, params)),
  getFirst: (sql, params) => run(() => db.getFirst(sql, params)),
  transaction: (task) => run(() => db.transaction(task)),
  close: () => db.close(),
})

const untilCutOff = <T>(task: Promise<T>, cutOff: AbortSignal): Promise<T> =>
  new Promise((resolve, reject) => {
    cutOff.addEventListener('abort', () => reject(new WorkCutOffError()))
    task.then(resolve, reject)
  })

/**
 * Health reads behind the gate. They wait or are refused, and never answer "no data": the day would be scored without
 * Health, and sent later as the owner's. A read that a sign-in cut off is made again once the gate is open.
 */
export const gateHealthAdapter = (adapter: HealthAdapter, run: AccountGate['run']): HealthAdapter => {
  const read = async <T>(readHealth: () => Promise<T>): Promise<T> => {
    for (;;) {
      try {
        return await run((cutOff) => untilCutOff(readHealth(), cutOff))
      } catch (error) {
        if (!(error instanceof WorkCutOffError)) throw error
      }
    }
  }
  return {
    ...adapter,
    readDailySteps: (range) => read(() => adapter.readDailySteps(range)),
    readSleepSegments: (range) => read(() => adapter.readSleepSegments(range)),
    readDataSources: (range, dataTypes, since) => read(() => adapter.readDataSources(range, dataTypes, since)),
    readWorkouts: (range, options) => read(() => adapter.readWorkouts(range, options)),
    canReadWorkouts: () => read(() => adapter.canReadWorkouts()),
    canReadWeights: () => read(() => adapter.canReadWeights()),
    readWeights: (range) => read(() => adapter.readWeights(range)),
    canReadBloodPressure: () => read(() => adapter.canReadBloodPressure()),
    readBloodPressure: (range, since) => read(() => adapter.readBloodPressure(range, since)),
    readProfileDetails: (details) => read(() => adapter.readProfileDetails(details)),
  }
}

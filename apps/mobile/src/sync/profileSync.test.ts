/**
 * @jest-environment node
 */
import type { AuthService } from '@tothe100/platform-auth'
import {
  createOnboardingRepository,
  createWeeklyReviewStateRepository,
  eraseHealthData,
  profileCopyEditedKey,
  profileCopyPendingKey,
  reviewDayCopiedKey,
  storeConsentFloors,
  tobaccoCopyPendingKey,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import type { RpcCaller } from '@tothe100/platform-sync'
import { storeHealthDecision, storeSyncedHealthYes } from '../healthConsentTestHarness'
import { noWeeklyReviewSafeguards } from '../noSafeguardsTestHarness'
import { emptyAnswers, type OnboardingAnswers } from '../onboardingAnswers'
import { createOnboardingStore, withSyncedProfile } from '../onboardingStore'
import { createWeeklyReviewStore } from '../weeklyReviewStore'
import {
  appPullTables,
  countHeldOnboardingCopies,
  createAppSync,
  healthEraseSyncTables,
  localOnlyRecordTables,
  onAnyTableChanged,
  profileSyncTables,
  weeklyReviewSyncTables,
  type AppSyncDependencies,
} from './appSync'
import { openTestDatabase } from './testDatabase'

// The phone half of profile sync (RF-89): the pull list, the adapter, pull first then settle (queued and merged ask for
// a push), the write hooks, the screens reading the synced profile and the sign-out count. Gunduz's storage tests
// (platform-storage profileRepository.test.ts) cover the repository itself.

jest.mock('expo-secure-store', () => ({}))

let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`
const now = () => new Date('2026-12-10T10:00:00.000Z')

const fakeAuth = (): AuthService => ({
  sendEmailCode: jest.fn(async () => 'sent' as const),
  verifyEmailCode: jest.fn(async () => 'signedIn' as const),
  signInWithProvider: jest.fn(async () => 'unavailable' as const),
  hasProvider: () => false,
  current: async () => ({ userId: 'user-1' }),
  storedUserId: async () => 'user-1',
  currentSession: async () => ({ userId: 'user-1', accessToken: 'token' }),
  onChange: () => () => undefined,
  signOut: async () => undefined,
})

type PushArgs = { p_table: string; p_records: { op: string; record: { id: string } & Record<string, unknown> }[] }

const accountProfileId = '77777777-7777-4777-8777-777777777777'

const profileDefaults = { birth_year: null, sex: null, height_cm: null, wheelchair: null, typical_day: null, region: null, language: null, hide_weight: false }

// The account's profile on the server, written from another phone.
const accountProfile = (overrides: Record<string, unknown> = {}) => ({
  id: accountProfileId,
  birth_year: 1961,
  sex: 'female',
  height_cm: 158,
  wheelchair: false,
  typical_day: 'mostlySitting',
  region: 'AZ',
  language: 'az',
  hide_weight: true,
  deleted: false,
  device_id: 'phone-a',
  ...overrides,
})

// A server holding one user's profile row, like tobaccoSync.test's: an insert that meets the live row is applied to it
// and comes back rekeyed; every write gets a later server time; a pull returns the row when it changed since the cursor.
// `failPulls` makes every pull fail with an error that is not retried (a pass that is not complete). `unanswered` leaves
// every call without an answer (the sign-out's last pass then stops at its limit). `replaceRow` is a write from another
// phone.
const profileServer = (initial: Record<string, unknown> | null = null) => {
  let version = 0
  const stamp = () => `2026-12-10T10:00:${String((version += 1)).padStart(2, '0')}.000000+00:00`
  let row: Record<string, unknown> | null = initial ? { ...initial, updated_at: stamp() } : null
  let rowVersion = version
  const profilePushes: PushArgs['p_records'] = []
  // `young`: the row is younger than the settle window, so a profile pull leaves it out with held_back true (RF-111).
  // `duringPush` runs once, when the server has stored a profile push and the phone doesn't have the answer yet.
  const control = { failPulls: false, unanswered: false, young: false, duringPush: undefined as (() => Promise<unknown>) | undefined }
  const rpc: RpcCaller = jest.fn(async (fn, args) => {
    if (control.unanswered) return new Promise<never>(() => undefined)
    if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
    if (fn === 'sync_push') {
      const push = args as unknown as PushArgs
      if (push.p_table !== 'profile') {
        return { data: { accepted: push.p_records.map(({ record }) => ({ ...record, updated_at: stamp() })) }, error: null }
      }
      profilePushes.push(...push.p_records)
      const accepted: unknown[] = []
      const rekeyed: unknown[] = []
      for (const { op, record } of push.p_records) {
        // As sync_push: a record changes only the columns it names, and a new row takes the defaults for the rest.
        const isOtherId = op === 'insert' && row !== null && row.id !== record.id
        row = { ...profileDefaults, ...row, ...record, id: isOtherId ? row?.id : record.id, updated_at: stamp() }
        if (isOtherId) rekeyed.push({ from_id: record.id, record: row })
        else accepted.push(row)
        rowVersion = version
      }
      const { duringPush } = control
      control.duringPush = undefined
      await duringPush?.()
      return { data: { accepted, rejected: [], dropped: [], rekeyed }, error: null }
    }
    if (control.failPulls) return { data: null, error: { code: '22023', message: 'bad cursor' }, status: 400 }
    const from = args.p_cursor === null || args.p_cursor === undefined ? -1 : Number(args.p_cursor)
    if (args.p_table === 'profile' && control.young) {
      return { data: { records: [], next_cursor: args.p_cursor ?? null, has_more: false, held_back: true }, error: null }
    }
    const records = args.p_table === 'profile' && row && rowVersion > from ? [row] : []
    return { data: { records, next_cursor: args.p_table === 'profile' ? String(version) : (args.p_cursor ?? null), has_more: false }, error: null }
  })
  // Another phone changed the row on the server.
  const replaceRow = (next: Record<string, unknown>) => {
    row = { ...next, updated_at: stamp() }
    rowVersion = version
  }
  return { rpc, profilePushes, row: () => row, replaceRow, control }
}

let db: SqlDatabase

beforeEach(async () => {
  ids = 0
  db = await openTestDatabase()
})

// Every sync opened here is stopped after the test, so a pass a test asked for never runs later.
const opened: { stop: () => void }[] = []
afterEach(() => {
  opened.splice(0).forEach((sync) => sync.stop())
})

const open = async (overrides: Partial<AppSyncDependencies> = {}) => {
  const sync = await createAppSync({
    db,
    backend: { auth: fakeAuth(), rpc: profileServer().rpc },
    hasHealthConsent: async () => true,
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now,
    signOutSyncLimitMs: 20,
    ...overrides,
  })
  opened.push(sync)
  return sync
}

type OpenedSync = Awaited<ReturnType<typeof open>>

// The onboarding store as the app builds it (onboardingServices.ts `openAppOnboardingStore`).
const onboardingStoreOf = (sync: OpenedSync, database = db) =>
  createOnboardingStore(createOnboardingRepository(database, { onRecordChanged: sync.onRecordChanged }), {
    now,
    newId,
    region: 'GB',
    language: () => 'en',
    profile: sync.profile,
    onProfileChanged: onAnyTableChanged(sync, profileSyncTables),
  })

// What this phone answered in onboarding after a reinstall.
const reinstallAnswers: OnboardingAnswers = {
  ...emptyAnswers,
  // No setup weight: it is held and copied by itself (setupAnswersSync.test.ts).
  profile: { birthYear: 1990, sex: 'male', heightCm: 180, weightKg: null, wheelchair: null, hideWeight: false },
}

// Finishing onboarding, as `useOnboardingState.complete` does: the profile and the finished state in one step. What was left
// unanswered keeps the row's value.
const finishOnboarding = async (store: ReturnType<typeof onboardingStoreOf>, answers: OnboardingAnswers = reinstallAnswers) => {
  const keepsHealthAnswers = await store.keepsHealthAnswers()
  const merged = withSyncedProfile(answers, await store.loadProfile?.(), false)
  await store.save({ answers: merged, currentStep: 'save', completed: true }, { setupProfile: { keepsHealthAnswers } })
  await reviewDayIsInAccount()
}

// The setup review day has its own one-time copy, which asks for a pass too (reviewDaysSync.test.ts): here it was made.
const reviewDayIsInAccount = () => db.run("INSERT INTO sync_state (key, value) VALUES (?, '1')", [reviewDayCopiedKey])

const heldCopyId = async () => (await db.getFirst<{ value: string | null }>('SELECT value FROM sync_state WHERE key = ?', [profileCopyPendingKey]))?.value ?? null

const profileOutbox = () => db.getAll<{ operation: string; record: string }>("SELECT operation, record FROM sync_outbox WHERE table_name = 'profile'")

describe('profile sync lists (RF-89)', () => {
  it('is pulled right after consents, is not local only, and is not a health table the erase empties', () => {
    expect(appPullTables.slice(0, 3)).toEqual(['user_settings', 'consents', 'profile'])
    expect(localOnlyRecordTables).toEqual([])
    expect(healthEraseSyncTables).not.toContain('profile')
  })

  it('has a local copy, so the pass pulls it', async () => {
    const server = profileServer()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    expect(sync.pullTables).toContain('profile')
    await sync.syncNow()
    expect(jest.mocked(server.rpc).mock.calls.filter(([fn, args]) => fn === 'sync_pull' && args.p_table === 'profile')).toHaveLength(1)
  })
})

describe('the profile adapter (RF-89)', () => {
  it('stores a pulled profile in the local shape and tells the listeners', async () => {
    const sync = await open({ backend: { auth: fakeAuth(), rpc: profileServer(accountProfile()).rpc } })
    const listener = jest.fn()
    onAnyTableChanged(sync, profileSyncTables)(listener)

    await sync.syncNow()

    expect(listener).toHaveBeenCalled()
    expect(await sync.profile.load()).toEqual({
      id: accountProfileId,
      updatedAt: '2026-12-10T10:00:01.000000+00:00',
      birthYear: 1961,
      sex: 'female',
      heightCm: 158,
      wheelchair: false,
      typicalDay: 'mostlySitting',
      region: 'AZ',
      language: 'az',
      hideWeight: true,
    })
  })

  it('skips a pulled row this app cannot hold (a sex from a newer app): the local row stays as it was', async () => {
    const server = profileServer(accountProfile())
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await sync.syncNow()
    const before = await sync.profile.load()

    server.replaceRow(accountProfile({ sex: 'other', birth_year: 1950 }))
    await sync.syncNow()

    expect(await sync.profile.load()).toEqual(before)
    expect(server.profilePushes).toEqual([])
  })
})

describe('screens read the pulled profile (RF-89)', () => {
  it('the onboarding answers show the account profile, and the weekly review its typical day, after a pull', async () => {
    const sync = await open({ backend: { auth: fakeAuth(), rpc: profileServer(accountProfile()).rpc } })
    const onboarding = onboardingStoreOf(sync)
    await onboarding.save({ answers: emptyAnswers, currentStep: 'save', completed: true })
    // As onboardingServices.ts builds the weekly review store.
    const weekly = createWeeklyReviewStore(
      {
        weeklyAnswers: sync.weeklyAnswers,
        periodicAnswers: sync.periodicAnswers, healthWeights: sync.healthWeights,
        focus: sync.focus,
        state: createWeeklyReviewStateRepository(db, { onRecordChanged: sync.onRecordChanged }),
      },
      { ...noWeeklyReviewSafeguards, now, newId, deviceId: sync.deviceId, onExternalChange: onAnyTableChanged(sync, [...weeklyReviewSyncTables, ...profileSyncTables]) },
    )
    const onboardingListener = jest.fn()
    const weeklyListener = jest.fn()
    onboarding.onExternalChange?.(onboardingListener)
    weekly.onExternalChange?.(weeklyListener)
    expect((await weekly.load('2026-12-10')).typicalDay).toBeNull()

    await sync.syncNow()

    expect(onboardingListener).toHaveBeenCalled()
    expect(weeklyListener).toHaveBeenCalled()
    expect((await onboarding.load()).answers.profile).toEqual({ birthYear: 1961, sex: 'female', heightCm: 158, weightKg: null, wheelchair: false, hideWeight: true })
    expect((await weekly.load('2026-12-10')).typicalDay).toBe('mostlySitting')
  })
})

describe('pull first, then settle the onboarding copy (RF-89, Hirao on #272)', () => {
  it('a reinstall with no edits: the account profile comes back, the copy is dropped, nothing is pushed', async () => {
    const server = profileServer(accountProfile())
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const store = onboardingStoreOf(sync)
    await finishOnboarding(store)
    expect(await heldCopyId()).toEqual(expect.any(String))
    const request = jest.spyOn(sync.scheduler, 'request')

    await sync.syncNow()
    await sync.syncNow()

    expect(request).not.toHaveBeenCalledWith('recordSaved')
    expect(server.profilePushes).toEqual([])
    expect(await heldCopyId()).toBeNull()
    expect(await sync.profile.load()).toMatchObject({ id: accountProfileId, birthYear: 1961, sex: 'female', heightCm: 158, typicalDay: 'mostlySitting' })
    expect(await db.getFirst('SELECT count(*) AS n FROM profile')).toEqual({ n: 1 })
    expect((await store.load()).answers.profile).toEqual({ birthYear: 1961, sex: 'female', heightCm: 158, weightKg: null, wheelchair: false, hideWeight: true })
  })

  it('merged: an edit on the copy before the first pull goes onto the account row, and a push is asked for', async () => {
    const server = profileServer(accountProfile())
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const store = onboardingStoreOf(sync)
    await finishOnboarding(store)
    await storeSyncedHealthYes(db)
    // The weekly review's typical day, written on the held copy (as the app builds that repository).
    await createWeeklyReviewStateRepository(db, { onRecordChanged: sync.onRecordChanged }).setTypicalDay('onFeet', '2026-12-10T09:00:00.000Z')
    expect(await profileOutbox()).toEqual([])
    const listener = jest.fn()
    onAnyTableChanged(sync, profileSyncTables)(listener)
    const request = jest.spyOn(sync.scheduler, 'request')

    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })

    expect(request).toHaveBeenCalledWith('recordSaved')
    expect(server.profilePushes).toEqual([])
    const merged = await sync.profile.load()
    expect(merged).toMatchObject({ id: accountProfileId, birthYear: 1961, sex: 'female', typicalDay: 'onFeet', hideWeight: true })
    // Told after the merge, so the screens read the edit too.
    expect(listener).toHaveBeenCalled()
    expect((await store.load()).answers.profile).toMatchObject({ birthYear: 1961, sex: 'female', heightCm: 158 })

    // The pass that was asked for sends only the typical day.
    await sync.syncNow()
    expect(server.profilePushes).toEqual([
      {
        op: 'update',
        record: { id: accountProfileId, updated_at: expect.any(String), deleted: false, device_id: 'phone-a', typical_day: 'onFeet' },
      },
    ])
    expect(server.row()).toMatchObject({ id: accountProfileId, birth_year: 1961, typical_day: 'onFeet' })
    expect(await sync.outbox.size()).toBe(0)
    expect(await db.getFirst('SELECT value FROM sync_state WHERE key = ?', [profileCopyEditedKey])).toBeNull()
  })

  it('queued: no server row, the copy goes up as an insert on the pass that was asked for', async () => {
    const server = profileServer()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const store = onboardingStoreOf(sync)
    await finishOnboarding(store)
    const copyId = await heldCopyId()
    const request = jest.spyOn(sync.scheduler, 'request')

    await sync.syncNow()
    expect(request).toHaveBeenCalledWith('recordSaved')
    expect(server.profilePushes).toEqual([])
    expect(await heldCopyId()).toBeNull()

    await sync.syncNow()
    expect(server.profilePushes).toEqual([
      {
        op: 'insert',
        record: expect.objectContaining({ id: copyId, birth_year: 1990, sex: 'male', height_cm: 180, region: 'GB', language: 'en' }),
      },
    ])
    expect(server.row()).toMatchObject({ wheelchair: null, typical_day: null, hide_weight: false })
    expect(await sync.outbox.size()).toBe(0)
  })

  it('RF-111: the account profile is younger than the settle window: the copy stays held, then is dropped, nothing sent', async () => {
    const server = profileServer(accountProfile())
    server.control.young = true
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await finishOnboarding(onboardingStoreOf(sync))
    const copyId = await heldCopyId()

    expect(await sync.syncNow()).toMatchObject({ status: 'complete', heldBack: ['profile'] })
    expect(await sync.syncNow()).toMatchObject({ status: 'complete', heldBack: ['profile'] })
    expect(await heldCopyId()).toBe(copyId)
    expect(await profileOutbox()).toEqual([])
    expect(server.profilePushes).toEqual([])

    server.control.young = false
    await sync.syncNow()
    await sync.syncNow()
    expect(await heldCopyId()).toBeNull()
    expect(server.profilePushes).toEqual([])
    expect(await sync.profile.load()).toMatchObject({ id: accountProfileId, birthYear: 1961, sex: 'female' })
    expect(server.row()).toMatchObject({ id: accountProfileId, birth_year: 1961 })
  })

  it('does not settle after a pass that did not complete, or without the health-data consent', async () => {
    const server = profileServer()
    let health = false
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, hasHealthConsent: async () => health })
    await finishOnboarding(onboardingStoreOf(sync))
    const copyId = await heldCopyId()
    // A waiting consent decision lets the consents-only pass run.
    await createOnboardingRepository(db).recordConsent({ id: 'c1', purpose: 'healthProcessing', version: 'v', granted: false, recordedAt: '2026-12-10T09:00:00.000Z' })

    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(await heldCopyId()).toBe(copyId)

    health = true
    server.control.failPulls = true
    expect(await sync.syncNow()).toMatchObject({ status: 'failed', phase: 'pull' })
    expect(await heldCopyId()).toBe(copyId)
    expect(await profileOutbox()).toEqual([])
  })
})

describe('the two settles are independent (#273)', () => {
  // Settling clears the copy's key; that write fails (the pass has its own repositories, RF-131).
  const failClearing = (key: string) => {
    const run = db.run
    jest.spyOn(db, 'run').mockImplementation(async (sql, params = []) => {
      if (sql.startsWith('DELETE FROM sync_state') && params.includes(key)) throw new Error('disk full')
      return run(sql, params)
    })
  }

  it('a throw in the tobacco settle still settles the profile and asks for its push; the pass reports the error', async () => {
    const server = profileServer()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await storeSyncedHealthYes(db)
    await sync.tobacco.saveOnboardingCopy(
      { status: 'current', quitDate: null, products: ['cigarettes'], smokingAtHome: null, answeredOn: '2026-12-10', stoppedAgo: null },
      { updatedAt: now().toISOString(), newId },
    )
    await finishOnboarding(onboardingStoreOf(sync))
    failClearing(tobaccoCopyPendingKey)
    const request = jest.spyOn(sync.scheduler, 'request')

    await expect(sync.syncNow()).rejects.toThrow('disk full')

    expect(await heldCopyId()).toBeNull()
    expect(await profileOutbox()).toEqual([expect.objectContaining({ operation: 'insert' })])
    expect(request).toHaveBeenCalledWith('recordSaved')
  })

  it('a throw in the profile settle still settles the tobacco copy and asks for its push', async () => {
    const sync = await open({ backend: { auth: fakeAuth(), rpc: profileServer().rpc } })
    await storeSyncedHealthYes(db)
    await sync.tobacco.saveOnboardingCopy(
      { status: 'current', quitDate: null, products: ['cigarettes'], smokingAtHome: null, answeredOn: '2026-12-10', stoppedAgo: null },
      { updatedAt: now().toISOString(), newId },
    )
    failClearing(profileCopyPendingKey)
    const request = jest.spyOn(sync.scheduler, 'request')

    await expect(sync.syncNow()).rejects.toThrow('disk full')

    expect(await db.getFirst('SELECT value FROM sync_state WHERE key = ?', [tobaccoCopyPendingKey])).toBeNull()
    expect(await db.getAll("SELECT operation FROM sync_outbox WHERE table_name = 'tobacco'")).toEqual([{ operation: 'insert' }])
    expect(request).toHaveBeenCalledWith('recordSaved')
  })
})

describe('a second phone (#273)', () => {
  it('with local check-ins and no profile row, pulls the account profile; the check-ins go up, nothing of the profile does', async () => {
    const server = profileServer(accountProfile())
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    const onboarding = onboardingStoreOf(sync)
    await onboarding.save({ answers: emptyAnswers, currentStep: 'save', completed: true })
    await reviewDayIsInAccount()
    for (const day of ['2026-12-08', '2026-12-09']) {
      await sync.checkIns.saveAnswers(day, { mood: 4 }, { updatedAt: now().toISOString(), newId, deviceId: sync.deviceId })
    }
    expect(await sync.profile.load()).toBeNull()
    const request = jest.spyOn(sync.scheduler, 'request')

    expect(await sync.syncNow()).toMatchObject({ status: 'complete', pushed: 2 })

    const pushedTables = jest
      .mocked(server.rpc)
      .mock.calls.filter(([fn]) => fn === 'sync_push')
      .map(([, args]) => args.p_table)
    expect(pushedTables).toEqual(['checkins'])
    expect(server.profilePushes).toEqual([])
    expect(request).not.toHaveBeenCalledWith('recordSaved')
    expect(await sync.profile.load()).toMatchObject({ id: accountProfileId, birthYear: 1961, sex: 'female', heightCm: 158, typicalDay: 'mostlySitting' })
    expect(await heldCopyId()).toBeNull()
    expect(await sync.checkIns.loadDay('2026-12-09')).toMatchObject({ mood: 4 })
    expect((await onboarding.load()).answers.profile).toMatchObject({ birthYear: 1961, sex: 'female', heightCm: 158, wheelchair: false, hideWeight: true })
    expect(await sync.outbox.size()).toBe(0)
  })
})

describe('profile writes ask for a pass (RF-89)', () => {
  it('an onboarding answer and the typical day on a synced row are queued and ask for a pass; the held copy asks for nothing', async () => {
    const sync = await open()
    await storeSyncedHealthYes(db)
    const request = jest.spyOn(sync.scheduler, 'request')
    const store = onboardingStoreOf(sync)
    const state = createWeeklyReviewStateRepository(db, { onRecordChanged: sync.onRecordChanged })

    await finishOnboarding(store)
    await state.setTypicalDay('mostlySitting', '2026-12-10T09:00:00.000Z')
    expect(request).not.toHaveBeenCalled()

    // After the first complete pull (no server row) the copy is queued; from then on every write is real.
    await sync.syncNow()
    request.mockClear()
    await state.setTypicalDay('onFeet', '2026-12-10T09:30:00.000Z')
    expect(request).toHaveBeenCalledWith('recordSaved')
    request.mockClear()
    const changed = { ...reinstallAnswers, profile: { ...reinstallAnswers.profile, heightCm: 181 } }
    await store.save({ answers: changed, currentStep: 'save', completed: true }, { setupProfile: { keepsHealthAnswers: false } })
    expect(request).toHaveBeenCalledWith('recordSaved')
  })
})

describe('finishing onboarding on a phone that already pulled the account profile (RF-89)', () => {
  it('keeps the account values for what was left unanswered: Skip does not blank the profile', async () => {
    const server = profileServer(accountProfile())
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    // "I already have an account": signed in and the health consent on before the steps, so a pass pulls first.
    await sync.syncNow()
    const store = onboardingStoreOf(sync)

    await finishOnboarding(store, emptyAnswers)
    await sync.syncNow()

    expect(server.row()).toMatchObject({ id: accountProfileId, birth_year: 1961, sex: 'female', height_cm: 158, wheelchair: false, hide_weight: true, typical_day: 'mostlySitting' })
    expect(await sync.profile.load()).toMatchObject({ birthYear: 1961, sex: 'female', heightCm: 158 })
  })

  it('a value the person typed wins by last write', async () => {
    const server = profileServer(accountProfile())
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await sync.syncNow()

    await finishOnboarding(onboardingStoreOf(sync), { ...emptyAnswers, profile: { ...emptyAnswers.profile, heightCm: 160 } })
    await sync.syncNow()

    expect(server.row()).toMatchObject({ birth_year: 1961, height_cm: 160 })
  })
})

describe('two phones change different profile fields (RF-252, RF-217)', () => {
  type ProfileChange = Parameters<OpenedSync['profile']['save']>[0]
  const save = (phone: OpenedSync, change: ProfileChange) => phone.profile.save(change, { updatedAt: '2026-12-10T09:00:00.000Z', newId, deviceId: phone.deviceId })
  const twoPhones = async (initial: Record<string, unknown> | null = accountProfile()) => {
    const server = profileServer(initial)
    const openPhone = async () => open({ db: await openTestDatabase(), backend: { auth: fakeAuth(), rpc: server.rpc } })
    const phones = { server, a: await openPhone(), b: await openPhone() }
    await syncBoth(phones.a, phones.b)
    return phones
  }
  // Twice: a phone sees the other's last change with its next sync.
  const syncBoth = async (...phones: OpenedSync[]) => {
    for (const phone of [...phones, ...phones]) expect(await phone.syncNow()).toMatchObject({ status: 'complete' })
  }
  const expectBoth = async (phones: OpenedSync[], profile: ProfileChange) => {
    for (const phone of phones) {
      expect(await phone.profile.load()).toMatchObject(profile)
      expect(await phone.outbox.size()).toBe(0)
    }
  }

  it.each<[string, ProfileChange, ProfileChange]>([
    ['birth year on A, height on B (RF-217)', { birthYear: 1958 }, { heightCm: 170 }],
    ['the wheelchair answer on A, birth year on B', { wheelchair: true }, { birthYear: 1958 }],
    ['height on A, the wheelchair answer on B', { heightCm: 170 }, { wheelchair: true }],
    ['"Hide my weight" on A, sex on B', { hideWeight: false }, { sex: 'male' }],
    ['the typical day on A, "Hide my weight" on B', { typicalDay: 'onFeet' }, { hideWeight: false }],
  ])('%s, while B is offline: both stay', async (_, onA, onB) => {
    const { server, a, b } = await twoPhones()
    await save(b, onB)
    await save(a, onA)
    await a.syncNow()
    await syncBoth(b, a)
    await expectBoth([a, b], { birthYear: 1961, sex: 'female', heightCm: 158, wheelchair: false, typicalDay: 'mostlySitting', hideWeight: true, ...onA, ...onB })
    expect(Object.keys(server.profilePushes.at(-1)?.record ?? {})).toHaveLength(5)
  })

  it('the same field on both: the last one to reach the server wins', async () => {
    const { a, b } = await twoPhones()
    await save(b, { heightCm: 170 })
    await save(a, { heightCm: 171, birthYear: 1958 })
    await a.syncNow()
    await syncBoth(b, a)
    await expectBoth([a, b], { heightCm: 170, birthYear: 1958 })
  })

  it('neither had a profile: the first one of B lands on the one of A, and nothing of A is lost', async () => {
    const { a, b } = await twoPhones(null)
    await save(a, { birthYear: 1958, hideWeight: true })
    await save(b, { heightCm: 170 })
    await a.syncNow()
    await syncBoth(b, a)
    await expectBoth([a, b], { birthYear: 1958, hideWeight: true, heightCm: 170 })
    expect(await b.profile.listIds()).toEqual(await a.profile.listIds())
  })

  it('both finish setup before either profile is on the server: what B left empty clears nothing of A', async () => {
    const server = profileServer()
    const inSetup = async (profile: Partial<OnboardingAnswers['profile']>) => {
      const database = await openTestDatabase()
      await storeHealthDecision(database, { recordedAt: '2026-12-02T10:00:00.000Z' })
      const phone = await open({ db: database, backend: { auth: fakeAuth(), rpc: server.rpc } })
      const answers = { ...emptyAnswers, profile: { ...emptyAnswers.profile, ...profile } }
      await onboardingStoreOf(phone, database).save({ answers, currentStep: 'save', completed: true }, { setupProfile: { keepsHealthAnswers: true } })
      return phone
    }
    const a = await inSetup({ birthYear: 1958, sex: 'female', wheelchair: true, hideWeight: true })
    const b = await inSetup({ birthYear: 1959, heightCm: 170 })
    // Each looks for a profile, finds none and queues its own.
    await a.syncNow()
    await b.syncNow()
    expect(server.profilePushes).toEqual([])

    await syncBoth(a, b)
    expect(server.profilePushes.map(({ op }) => op)).toEqual(['insert', 'insert'])
    await expectBoth([a, b], { birthYear: 1959, sex: 'female', heightCm: 170, wheelchair: true, hideWeight: true })
    expect(await b.profile.listIds()).toEqual(await a.profile.listIds())
  })

  it('B edits again while its first profile is being sent and lands on the one of A: nothing of A is lost, on B neither', async () => {
    const { server, a, b } = await twoPhones(null)
    await save(a, { birthYear: 1958, hideWeight: true })
    await a.syncNow()
    await save(b, { heightCm: 170 })
    server.control.duringPush = () => save(b, { sex: 'male' })
    await b.syncNow()
    expect(await b.outbox.size()).toBe(1)
    const both = { birthYear: 1958, hideWeight: true, heightCm: 170, sex: 'male' } as const
    expect(await b.profile.load()).toMatchObject(both)
    await syncBoth(b, a)
    await expectBoth([a, b], both)
  })

  it('setup finished again on B with the answers it showed: only what the person changed there goes up', async () => {
    const { server, a, b } = await twoPhones()
    await save(a, { birthYear: 1958, wheelchair: true })
    await a.syncNow()
    const answers = { id: newId(), birthYear: 1961, sex: 'female', heightCm: 160, wheelchair: false, region: 'AZ', language: 'az', hideWeight: true } as const
    await b.profile.save(answers, { updatedAt: '2026-12-10T09:00:00.000Z', newId, deviceId: b.deviceId })
    await syncBoth(b, a)
    expect(server.profilePushes.at(-1)?.record).not.toHaveProperty('birth_year')
    await expectBoth([a, b], { birthYear: 1958, wheelchair: true, heightCm: 160 })
  })

  it('"Delete my health information" on B with a change waiting: a wheelchair answer given on A after it stays', async () => {
    const database = await openTestDatabase()
    const server = profileServer(accountProfile({ wheelchair: true }))
    const b = await open({ db: database, backend: { auth: fakeAuth(), rpc: server.rpc } })
    await b.syncNow()
    await save(b, { heightCm: 170 })
    await eraseHealthData(database, { at: '2026-12-10T09:30:00.000Z', serverErasePending: false })
    // The server cleared it too, and the person answered again on A.
    server.replaceRow(accountProfile({ wheelchair: false }))
    await b.syncNow()
    expect(server.row()).toMatchObject({ wheelchair: false, height_cm: 170 })
    expect(await b.profile.load()).toMatchObject({ wheelchair: false, heightCm: 170 })
  })
})

describe('sign-out count (RF-89, architecture 5.3.3)', () => {
  it('counts a waiting profile change in pending', async () => {
    const server = profileServer()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await sync.profile.save({ birthYear: 1970 }, { updatedAt: now().toISOString(), newId, deviceId: sync.deviceId })
    server.control.unanswered = true

    expect(await sync.signOut()).toMatchObject({ pending: 1, stuck: 0 })
  })

  const tobaccoAnswer = { status: 'current' as const, quitDate: null, products: ['cigarettes'], smokingAtHome: null, answeredOn: '2026-12-10', stoppedAgo: null }
  // The copy is of the stored onboarding answer: a smoker's onboarding (the copy is refused once an erase cleared it, MF-20).
  const smokerAnswers: OnboardingAnswers = { ...reinstallAnswers, tobacco: { ...reinstallAnswers.tobacco, status: 'yes', products: ['cigarettes'] } }

  it('consent off: a held profile copy sets the held flag, not stuck or pending; it would never go up (Malik, #273)', async () => {
    const server = profileServer()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, hasHealthConsent: async () => false })
    await finishOnboarding(onboardingStoreOf(sync))

    expect(await sync.signOut()).toEqual({ pending: 0, stuck: 0, heldOnPhone: true, healthErasePending: false })
    expect(await heldCopyId()).toEqual(expect.any(String))
    // The floors only, which carry nothing of the person.
    expect(jest.mocked(server.rpc).mock.calls.map(([fn]) => fn)).toEqual(['health_consent_floors'])
  })

  it('consent off: the held tobacco copy sets the same flag, with no count', async () => {
    const sync = await open({ backend: { auth: fakeAuth(), rpc: profileServer().rpc }, hasHealthConsent: async () => false })
    await finishOnboarding(onboardingStoreOf(sync), smokerAnswers)
    await storeSyncedHealthYes(db)
    await sync.tobacco.saveOnboardingCopy(tobaccoAnswer, { updatedAt: now().toISOString(), newId })

    expect(await sync.signOut()).toEqual({ pending: 0, stuck: 0, heldOnPhone: true, healthErasePending: false })
  })

  it('consent on, before the first complete pass (offline): held copies count in pending, so Try again shows; no held flag', async () => {
    const server = profileServer()
    server.control.unanswered = true
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await finishOnboarding(onboardingStoreOf(sync), smokerAnswers)
    await storeSyncedHealthYes(db)
    await sync.tobacco.saveOnboardingCopy(tobaccoAnswer, { updatedAt: now().toISOString(), newId })

    expect(await sync.signOut()).toEqual({ pending: 2, stuck: 0, heldOnPhone: false, healthErasePending: false })
  })

  it('turning the consent on: the held flag is gone and the copy syncs', async () => {
    const server = profileServer()
    let health = false
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, hasHealthConsent: async () => health })
    await finishOnboarding(onboardingStoreOf(sync))
    expect(await sync.signOut()).toMatchObject({ heldOnPhone: true })

    health = true
    await sync.syncNow()
    await sync.syncNow()

    expect(server.profilePushes).toEqual([{ op: 'insert', record: expect.objectContaining({ birth_year: 1990, sex: 'male', height_cm: 180 }) }])
    expect(await heldCopyId()).toBeNull()
    expect(await sync.signOut()).toEqual({ pending: 0, stuck: 0, heldOnPhone: false, healthErasePending: false })
  })

  // Dr. Fatima's condition 1: the warning is true, signing out anyway deletes held copies from this phone. They live
  // only in this database (the `profile` and `tobacco` rows and their `sync_state` marks), and the wipe deletes the
  // database file and its key (platform-storage openEncryptedDatabase.test.ts, "deleteEncryptedDatabase closes the
  // open connection, deletes the file, then removes the key"). Here the fake delete swaps in a fresh database, as a
  // new start does after `resetAppServices`.
  it('signing out anyway deletes the held copies from this phone (Dr. Fatima, condition 1)', async () => {
    const marker = new Map<string, string>()
    const deleteDatabase = jest.fn(async () => {
      db = await openTestDatabase()
    })
    const sync = await open({
      backend: { auth: fakeAuth(), rpc: profileServer().rpc },
      hasHealthConsent: async () => false,
      localData: {
        marker: {
          getItem: async (key) => marker.get(key) ?? null,
          setItem: async (key, value) => {
            marker.set(key, value)
          },
          removeItem: async (key) => {
            marker.delete(key)
          },
        },
        deleteDatabase,
        cancelNotifications: async () => undefined,
        removeDeviceSettings: async () => undefined,
      },
    })
    await finishOnboarding(onboardingStoreOf(sync), smokerAnswers)
    await storeSyncedHealthYes(db)
    await sync.tobacco.saveOnboardingCopy(tobaccoAnswer, { updatedAt: now().toISOString(), newId })
    expect(await countHeldOnboardingCopies(db)).toBe(2)
    expect(await sync.signOut()).toMatchObject({ heldOnPhone: true })

    await sync.wipe('signOut')

    expect(deleteDatabase).toHaveBeenCalledTimes(1)
    const fresh = await open({ backend: null })
    expect(await fresh.profile.load()).toBeNull()
    expect(await fresh.tobacco.load()).toBeNull()
    expect(await countHeldOnboardingCopies(db)).toBe(0)
  })

  it('counts a settled copy once, in pending, and a stale mark not at all', async () => {
    const server = profileServer()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await finishOnboarding(onboardingStoreOf(sync))
    // The first complete pass finds no server row: the copy is queued (no longer held), the next pass would send it.
    await sync.syncNow()
    server.control.unanswered = true

    expect(await sync.signOut()).toMatchObject({ pending: 1, stuck: 0 })

    await db.run('INSERT INTO sync_state (key, value) VALUES (?, ?)', [tobaccoCopyPendingKey, 'no-such-row'])
    expect(await countHeldOnboardingCopies(db)).toBe(0)
  })
})

describe('the phone-only build (no backend, RF-89)', () => {
  it('reads the profile onboarding saved exactly as the answers, and never settles or syncs it', async () => {
    const sync = await open({ backend: null })
    const store = onboardingStoreOf(sync)
    await finishOnboarding(store)

    expect(await sync.syncNow()).toBe('notAllowed')
    expect((await store.load()).answers).toEqual(reinstallAnswers)
    expect(await heldCopyId()).toEqual(expect.any(String))
    expect(await profileOutbox()).toEqual([])
  })
})

it("wheelchair use follows the app's rule for an agreement that counts, not only the latest answer (RF-248)", async () => {
  const sync = await open()
  const save = () => sync.profile.save({ wheelchair: true }, { updatedAt: now().toISOString(), newId, needsHealthConsent: true })
  // A "yes" without a saved country: nobody knows which text it was for.
  await createOnboardingRepository(db).recordConsent({ id: newId(), purpose: 'healthProcessing', version: '0.0-uk', granted: true, recordedAt: '2026-12-01T10:00:00.000Z' })
  await expect(save()).rejects.toMatchObject({ code: 'healthConsentRequired' })
  await storeHealthDecision(db, { recordedAt: '2026-12-02T10:00:00.000Z' })
  await save()
  expect(await sync.profile.load()).toMatchObject({ wheelchair: true })
})

it('wheelchair use is refused under a "yes" to a text that is too old now, with the country saved (RF-248)', async () => {
  const sync = await open()
  const save = (wheelchair: boolean) => sync.profile.save({ wheelchair }, { updatedAt: now().toISOString(), newId, needsHealthConsent: true })
  await storeHealthDecision(db, { recordedAt: '2026-12-02T10:00:00.000Z', market: 'uk' })
  await save(true)
  // The same "yes": only the version the server asks for changes.
  await storeConsentFloors(db, { uk: 1 })
  await expect(save(false)).rejects.toMatchObject({ code: 'healthConsentRequired' })
  expect(await sync.profile.load()).toMatchObject({ wheelchair: true })
})

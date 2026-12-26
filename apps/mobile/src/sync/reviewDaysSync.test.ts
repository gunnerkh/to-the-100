/**
 * @jest-environment node
 */
import type { AuthService } from '@tothe100/platform-auth'
import { createOnboardingRepository, type SqlDatabase } from '@tothe100/platform-storage'
import type { RpcCaller } from '@tothe100/platform-sync'
import { defaultRhythm, emptyAnswers, type OnboardingAnswers, type ReviewDay } from '../onboardingAnswers'
import { createOnboardingStore } from '../onboardingStore'
import { reviewDayOn, type ReviewDaysStore } from '../reviewDays'
import { createReviewDaysStore } from '../reviewDaysStore'
import { createAppSync, onAnyTableChanged, reviewDaysSyncTables, type AppSyncDependencies } from './appSync'
import { openTestDatabase } from './testDatabase'

// RF-210 part A through sync (docs/architecture/rf210-answers-sync.md section 3): the weekly review day. 26 Dec 2026 is a
// Saturday; the last review was Sunday 20 December.

jest.mock('expo-secure-store', () => ({}))

let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`
const now = () => new Date('2026-12-26T10:00:00.000Z')
const setupAt = '2026-12-01T10:00:00.000Z'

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

type Row = Record<string, unknown> & { id: string; from_day?: unknown }

/** One account with the server's rule for `from_day`: at most 14 days after today. */
const fakeAccount = (entries: [fromDay: string, day: string][] = []) => {
  const heldBack: string[] = []
  let clock = 0
  const stamp = () => `2026-12-26T10:00:${String((clock += 1)).padStart(2, '0')}.000000+00:00`
  const tables: Record<string, Row[]> = {
    review_days: entries.map(([fromDay, day], index) => ({ id: `22222222-2222-4222-8222-${String(index).padStart(12, '0')}`, from_day: fromDay, day, deleted: false, device_id: 'phone-b', updated_at: stamp() })),
  }
  const rpc: RpcCaller = async (fn, args) => {
    if (fn === 'health_consent_floors') return { data: [], error: null }
    if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
    const table = String(args.p_table)
    if (fn === 'sync_push') {
      const records = (args.p_records as unknown as { record: Row }[]).map(({ record }) => record)
      const isRefused = (record: Row) => table === 'review_days' && record.deleted !== true && String(record.from_day) > '2027-01-09'
      const accepted = records.filter((record) => !isRefused(record)).map((record) => ({ ...record, updated_at: stamp() }))
      for (const record of accepted) tables[table] = [...(tables[table] ?? []).filter(({ id }) => id !== record.id), record]
      return { data: { accepted, rejected: records.filter(isRefused).map(({ id }) => ({ id, reason: 'invalid' })) }, error: null }
    }
    const cursor = typeof args.p_cursor === 'string' ? args.p_cursor : ''
    const records = (tables[table] ?? []).filter((row) => String(row.updated_at) > cursor)
    const next = records.map((row) => String(row.updated_at)).sort().at(-1) ?? (cursor || null)
    return { data: { records, next_cursor: next, has_more: false, held_back: heldBack.includes(table) }, error: null }
  }
  const live = () =>
    (tables.review_days ?? [])
      .filter(({ deleted }) => deleted !== true)
      .map((row) => [row.from_day, row.day])
      .sort()
  return { rpc, live, heldBack, tables }
}

type Account = ReturnType<typeof fakeAccount>

const opened: { stop: () => void }[] = []
afterEach(() => {
  opened.splice(0).forEach((sync) => sync.stop())
})

const openPhone = async (account: Account, overrides: Partial<AppSyncDependencies> = {}) => {
  const db = overrides.db ?? (await openTestDatabase())
  const sync = await createAppSync({
    db,
    backend: { auth: fakeAuth(), rpc: account.rpc },
    hasHealthConsent: async () => true,
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now,
    ...overrides,
  })
  opened.push(sync)
  const store = createReviewDaysStore(sync.reviewDays, { now, newId, deviceId: sync.deviceId, onExternalChange: onAnyTableChanged(sync, reviewDaysSyncTables) })
  return { db, sync, store }
}

const answersWith = (reviewDay: ReviewDay): OnboardingAnswers => ({ ...emptyAnswers, rhythm: { ...defaultRhythm, reviewDay } })

const finishSetup = (db: SqlDatabase, reviewDay: ReviewDay, completedAt: string | null = setupAt) =>
  createOnboardingRepository(db).saveState({ currentStep: 'done', answers: JSON.stringify(answersWith(reviewDay)), completedAt, updatedAt: setupAt })

const passes = async ({ sync }: Awaited<ReturnType<typeof openPhone>>, count: number) => {
  for (let pass = 0; pass < count; pass += 1) await sync.syncNow()
}

describe('the setup review day', () => {
  it('goes to the account once, and a new phone uses it for every week', async () => {
    const account = fakeAccount()
    const phone = await openPhone(account)
    await finishSetup(phone.db, 'sat')
    const heard = jest.fn()
    phone.store.onExternalChange?.(heard)
    await passes(phone, 3)
    expect(account.live()).toEqual([['2026-12-01', 'sat']])
    expect(heard).toHaveBeenCalled()

    const other = await openPhone(account)
    await finishSetup(other.db, 'sun', now().toISOString())
    await passes(other, 2)
    expect(await other.store.load()).toEqual([{ fromDay: '2026-12-01', day: 'sat' }])
    expect(account.live()).toEqual([['2026-12-01', 'sat']])
  })

  it('waits while the pull holds rows back, and asks for another pass', async () => {
    const account = fakeAccount()
    const phone = await openPhone(account)
    await phone.sync.syncNow()
    await finishSetup(phone.db, 'mon')
    account.heldBack.push('review_days')
    const request = jest.spyOn(phone.sync.scheduler, 'request')
    await passes(phone, 2)
    expect(account.live()).toEqual([])
    expect(request).toHaveBeenCalledWith('settleHeld')
    account.heldBack.length = 0
    await passes(phone, 2)
    expect(account.live()).toEqual([['2026-12-01', 'mon']])
  })

  it("never puts this phone's day over one only a newer app knows", async () => {
    const account = fakeAccount([['2026-11-01', 'fri']])
    const phone = await openPhone(account)
    await finishSetup(phone.db, 'sun')
    await passes(phone, 2)
    expect(account.live()).toEqual([['2026-11-01', 'fri']])
    expect(await phone.store.load()).toEqual([])
  })

  it('that only a newer app knew is read after the app update, although the row was downloaded before', async () => {
    const account = fakeAccount([['2026-11-01', 'fri']])
    const phone = await openPhone(account)
    await passes(phone, 1)
    phone.sync.stop()

    // The row never changes again. The newer app knows its day: here one this build knows, at the same time stamp.
    const row = account.tables.review_days?.[0]
    if (row) row.day = 'sat'
    const same = await openPhone(account, { db: phone.db })
    await passes(same, 1)
    expect(await same.store.load()).toEqual([])
    same.sync.stop()

    const updated = await openPhone(account, { db: phone.db, appVersion: '1.1.0' })
    await passes(updated, 1)
    expect(await updated.store.load()).toEqual([{ fromDay: '2026-11-01', day: 'sat' }])
  })
})

describe('a change', () => {
  it('reaches the other phone, and the weeks before it keep their day', async () => {
    const account = fakeAccount()
    const first = await openPhone(account)
    await finishSetup(first.db, 'sun')
    await passes(first, 2)
    const second = await openPhone(account)
    await finishSetup(second.db, 'sun')
    await second.sync.syncNow()

    const heard = jest.fn()
    second.store.onExternalChange?.(heard)
    await first.store.change({ fromDay: '2026-12-24', day: 'mon' })
    await first.sync.syncNow()
    await second.sync.syncNow()
    expect(heard).toHaveBeenCalled()
    const history = await second.store.load()
    expect(reviewDayOn(history, '2026-12-20')).toBe('sun')
    expect(reviewDayOn(history, '2026-12-28')).toBe('mon')
  })

  it('refused for good by the account goes from the phone too, and the account day shows again', async () => {
    const account = fakeAccount([['2026-12-01', 'sat']])
    const phone = await openPhone(account)
    await phone.sync.syncNow()
    // A phone whose clock is a month ahead.
    await phone.store.change({ fromDay: '2027-01-28', day: 'mon' })
    const heard = jest.fn()
    phone.store.onExternalChange?.(heard)
    await passes(phone, 3)
    expect(await phone.store.load()).toEqual([{ fromDay: '2026-12-01', day: 'sat' }])
    expect(heard).toHaveBeenCalled()
    expect(await phone.sync.signOut()).toMatchObject({ pending: 0, stuck: 0, heldOnPhone: false })
  })
})

describe('the sign-out check (Dr. Fatima, RF-210 ruling 4.2)', () => {
  const healthOff = { hasHealthConsent: async () => false }

  it('says so when the only thing held on this phone is a review day other than Sunday', async () => {
    const phone = await openPhone(fakeAccount(), healthOff)
    await finishSetup(phone.db, 'sun')
    expect(await phone.sync.signOut()).toMatchObject({ pending: 0, stuck: 0, heldOnPhone: false })
    await finishSetup(phone.db, 'sat')
    expect(await phone.sync.signOut()).toMatchObject({ pending: 0, stuck: 0, heldOnPhone: true })
  })

  it('says the same for a day changed in Me: with health information off, Try again would never help', async () => {
    const account = fakeAccount()
    const phone = await openPhone(account, healthOff)
    await finishSetup(phone.db, 'sun')
    await phone.store.change({ fromDay: '2026-12-24', day: 'mon' })
    expect(await phone.sync.signOut()).toMatchObject({ pending: 0, stuck: 0, heldOnPhone: true })
    expect(account.live()).toEqual([])
  })
})

describe('setup repeated on a new phone', () => {
  const setUp = async (rows: [string, string][]) => {
    const account = fakeAccount(rows)
    const phone = await openPhone(account)
    await finishSetup(phone.db, 'sun', null)
    await phone.sync.syncNow()
    const reviewDays: ReviewDaysStore = phone.store
    const store = createOnboardingStore(createOnboardingRepository(phone.db), { now, newId, region: 'GB', language: () => 'en', deviceId: phone.sync.deviceId, reviewDays, hasUnknownReviewDay: () => phone.sync.reviewDays.hasUnknownDay() })
    return { ...phone, account, store }
  }

  it("shows the account's day, and sends nothing when the person leaves it", async () => {
    const { store, account, sync } = await setUp([['2026-12-01', 'mon'], ['2036-01-01', 'sat']])
    const { answers } = await store.load()
    expect(answers.rhythm.reviewDay).toBe('mon')
    await store.save({ answers, currentStep: 'save', completed: true })
    await sync.syncNow()
    await sync.syncNow()
    expect(account.live()).toEqual([['2026-12-01', 'mon'], ['2036-01-01', 'sat']])
  })

  it('a day the person picks counts too when only a newer app knows the account day', async () => {
    const { store, account, sync } = await setUp([['2026-12-01', 'fri']])
    await store.save({ answers: answersWith('mon'), currentStep: 'rhythm', completed: false }, { setupChoices: { reviewDay: 'mon' } })
    await store.save({ answers: answersWith('mon'), currentStep: 'save', completed: true })
    await sync.syncNow()
    expect(account.live().at(-1)).toEqual([expect.any(String), 'mon'])
    expect(account.live()[0]).toEqual(['2026-12-01', 'fri'])
  })

  it('a day the person picks is a change from the coming weeks on, also Sunday', async () => {
    const { store, account, sync } = await setUp([['2026-12-01', 'mon']])
    await store.save({ answers: answersWith('sun'), currentStep: 'rhythm', completed: false }, { setupChoices: { reviewDay: 'sun' } })
    expect((await store.load()).answers.rhythm.reviewDay).toBe('sun')
    await sync.syncNow()
    expect(account.live()).toEqual([['2026-12-01', 'mon'], ['2026-12-25', 'sun']])
  })
})

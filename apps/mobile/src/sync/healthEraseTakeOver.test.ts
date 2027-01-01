/**
 * @jest-environment node
 */
import { createHealthEraseStore, createSyncStateRepository, readHealthEraseCount, type SqlDatabase } from '@tothe100/platform-storage'
import { createAccountServer, createSwitchableAuth } from '../healthEraseTakeOverTestHarness'
import { createAppSync, type AppSync, type AppSyncDependencies } from './appSync'
import { carriedHealthEraseKey } from './carriedHealthErase'
import { storeSyncedHealthYes } from '../healthConsentTestHarness'
import { openTestDatabase } from './testDatabase'

jest.mock('expo-secure-store', () => ({}))

// RF-134 (Dr. Fatima and Hirao, 22 Dec 2026): the account ran "Delete my health information" once; a new phone holds
// entries from before its sign-in. With the app's real sync and phone tables; only the server and session are stand-ins.
// The screens are in healthEraseTakeOverHome.test.tsx.

const now = new Date(2026, 11, 12, 10, 0)
const inJanuary = new Date(2026, 0, 15, 12, 0).toISOString()
const tenDaysAgo = new Date(2026, 11, 2, 12, 0).toISOString()
const week = ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12']

let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`
const options = () => ({ updatedAt: now.toISOString(), newId })

let db: SqlDatabase
let auth: ReturnType<typeof createSwitchableAuth>
const opened: AppSync[] = []

beforeEach(async () => {
  ids = 0
  db = await openTestDatabase()
  auth = createSwitchableAuth()
})
afterEach(() => opened.splice(0).forEach((sync) => sync.stop()))

type Server = ReturnType<typeof createAccountServer>

/** The app on this database; called again, it is a restart. */
const openApp = async (server: Server, overrides: Partial<AppSyncDependencies> = {}) => {
  const sync = await createAppSync({
    db,
    backend: { auth, rpc: server.rpc },
    hasHealthConsent: async () => true,
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now: () => now,
    // No pass by itself: each test runs its own.
    scheduler: { timers: { setTimeout: () => 0 as never, clearTimeout: () => undefined } },
    ...overrides,
  })
  opened.push(sync)
  return sync
}

const enter = async (sync: AppSync, days: readonly string[]) => {
  for (const day of days) await sync.checkIns.saveAnswers(day, { mood: 4 }, options())
}
// Saved under a "yes" (RF-250), which goes again: these tests have their own answers.
const underYes = async (save: () => Promise<unknown>) => {
  await storeSyncedHealthYes(db)
  await save()
  await db.run('DELETE FROM consents')
  await db.run('DELETE FROM user_settings')
}
const saveScores = (sync: AppSync, days: readonly string[]) =>
  underYes(async () => {
    for (const day of days) {
      await sync.scoreSnapshots.saveScoreSnapshot(day, { score: 61, measuredCount: 7, configVersion: '1', pillarFractions: { activity: 0.5 } }, options())
    }
  })
const daysOnPhone = async (table = 'checkins') =>
  (await db.getAll<{ day: string }>(`SELECT day FROM ${table} WHERE deleted = 0 ORDER BY day`)).map(({ day }) => day)

describe('signing in on a new phone after an earlier delete (RF-134)', () => {
  it('1: a delete in January, then a week of entries: the week is on the phone and the server, and nothing else is', async () => {
    const server = createAccountServer({ erasedAt: inJanuary })
    const sync = await openApp(server)
    await enter(sync, week)
    auth.signIn('user-1')
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(await daysOnPhone()).toEqual(week)
    expect(server.days('checkins')).toEqual(week)
    expect(server.calls.filter((name) => name === 'health_erase_status')).toHaveLength(1)
  })

  it('2: results from Health days before the delete are gone and never uploaded, also a later score that used them', async () => {
    const server = createAccountServer({ erasedAt: tenDaysAgo })
    const sync = await openApp(server)
    await enter(sync, week)
    await saveScores(sync, ['2026-12-01', '2026-12-08'])
    const focusDay = (day: string, source: 'tap' | 'automatic') => ({ weekStart: '2026-12-01', day, action: 'activity.walkAfterDinner', source, markedOn: day })
    const focusDays = [focusDay('2026-12-01', 'tap'), focusDay('2026-12-02', 'automatic'), focusDay('2026-12-03', 'automatic')]
    await underYes(() => sync.focusDays.insertFocusDays(focusDays, options()))
    auth.signIn('user-1')
    await sync.syncNow()
    expect(await daysOnPhone('score_snapshots')).toEqual([])
    expect(server.receivedDays('score_snapshots')).toEqual([])
    expect(await daysOnPhone('focus_days')).toEqual(['2026-12-01', '2026-12-03'])
    expect(server.receivedDays('focus_days')).toEqual(['2026-12-01', '2026-12-03'])
    expect(server.days('checkins')).toEqual(week)
  })

  it('3: a phone that already belonged to the account and missed the delete: its records go', async () => {
    const server = createAccountServer()
    auth.signIn('user-1')
    const sync = await openApp(server)
    await enter(sync, ['2026-12-01'])
    await sync.syncNow()
    server.eraseFromAnotherPhone(tenDaysAgo)
    await enter(sync, ['2026-12-05'])
    await sync.syncNow()
    expect(await daysOnPhone()).toEqual([])
    expect(server.days('checkins')).toEqual([])
  })

  it('4a: the first sync is cut off before the count is stored: nothing syncs, Health is not read, the entries stay', async () => {
    const server = createAccountServer({ erasedAt: inJanuary })
    const sync = await openApp(server)
    await enter(sync, week)
    auth.signIn('user-1')
    server.cutOff('health_erase_status')
    await expect(sync.syncNow()).rejects.toThrow('still pending')
    expect(await sync.healthImportFloor()).toEqual({ canReadHealth: false, reason: 'offline' })
    expect(server.calls.filter((name) => name.startsWith('sync_'))).toEqual([])
    expect(await daysOnPhone()).toEqual(week)

    server.reconnect()
    const restarted = await openApp(server)
    expect(await restarted.syncNow()).toMatchObject({ status: 'complete' })
    expect(await daysOnPhone()).toEqual(week)
    expect(server.days('checkins')).toEqual(week)
  })

  it('4b: the first sync is cut off after the count is stored: the entries stay and go up after a restart', async () => {
    const server = createAccountServer({ erasedAt: inJanuary })
    const sync = await openApp(server)
    await enter(sync, week)
    auth.signIn('user-1')
    server.cutOff('sync_push:checkins')
    await sync.syncNow().catch(() => undefined)
    expect(server.calls).toContain('sync_push:checkins')
    expect(server.days('checkins')).toEqual([])
    expect((await createHealthEraseStore(db, newId).getState()).healthEpoch).toBe(3)
    expect(await daysOnPhone()).toEqual(week)

    server.reconnect()
    const restarted = await openApp(server)
    expect(await restarted.syncNow()).toMatchObject({ status: 'complete' })
    expect(await daysOnPhone()).toEqual(week)
    expect(server.days('checkins')).toEqual(week)
  })

  it('5: a carried delete on a new phone database: the server erase runs first, and the entries stay', async () => {
    const server = createAccountServer({ erasedAt: inJanuary })
    const items = new Map([[carriedHealthEraseKey, JSON.stringify([{ owner: 'user-1', at: tenDaysAgo, requestId: 'carried', requestedAt: tenDaysAgo, knownEpoch: 3 }])]])
    const sync = await openApp(server, {
      localData: {
        marker: {
          getItem: async (key) => items.get(key) ?? null,
          setItem: async (key, value) => void items.set(key, value),
          removeItem: async (key) => void items.delete(key),
        },
        deleteDatabase: async () => undefined,
        cancelNotifications: async () => undefined,
        removeDeviceSettings: async () => undefined,
      },
    })
    await enter(sync, week)
    await saveScores(sync, ['2026-12-11'])
    auth.signIn('user-1')
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(server.calls[0]).toBe('erase_my_health_data')
    expect(await daysOnPhone()).toEqual(week)
    expect(server.days('checkins')).toEqual(week)
    expect(server.receivedDays('score_snapshots')).toEqual([])
    expect(await createHealthEraseStore(db, newId).getState()).toMatchObject({ healthEpoch: 4, serverErasePending: false })
  })

  it('6: Health information off at sign-in: nothing of it is uploaded and the entries stay; turned on, they go up', async () => {
    const server = createAccountServer({ erasedAt: tenDaysAgo })
    let isHealthOn = false
    const sync = await openApp(server, { hasHealthConsent: async () => isHealthOn })
    await enter(sync, week)
    await saveScores(sync, ['2026-12-08'])
    auth.signIn('user-1')
    await sync.syncNow()
    expect(await daysOnPhone()).toEqual(week)
    expect(server.receivedDays('checkins')).toEqual([])

    isHealthOn = true
    expect(await sync.syncNow()).toMatchObject({ status: 'complete' })
    expect(await daysOnPhone()).toEqual(week)
    expect(server.days('checkins')).toEqual(week)
    expect(server.receivedDays('score_snapshots')).toEqual([])
  })

  it('7: a delete on another phone after the takeover is followed', async () => {
    const server = createAccountServer({ erasedAt: inJanuary })
    const sync = await openApp(server)
    await enter(sync, week)
    auth.signIn('user-1')
    await sync.syncNow()
    server.eraseFromAnotherPhone(now.toISOString())
    await sync.syncNow()
    expect(await daysOnPhone()).toEqual([])
  })

  it('10: a sign-in 30 or more days after the delete: scores from day 30 on stay and go up', async () => {
    const server = createAccountServer({ erasedAt: new Date(2026, 10, 10, 12, 0).toISOString() })
    const sync = await openApp(server)
    await saveScores(sync, ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'])
    auth.signIn('user-1')
    await sync.syncNow()
    expect(await daysOnPhone('score_snapshots')).toEqual(['2026-12-10', '2026-12-11'])
    expect(server.receivedDays('score_snapshots')).toEqual(['2026-12-10', '2026-12-11'])
  })

  // RF-178: scores and automatic focus days go in a takeover, and a file made before still holds them.
  it('an export from before the takeover ends, once; without a delete on the account it goes on', async () => {
    const endExport = jest.fn(async () => undefined)
    const clearPhotoFiles = jest.fn()
    const sync = await openApp(createAccountServer({ erasedAt: tenDaysAgo }), { endExport, clearPhotoFiles })
    await enter(sync, week)
    auth.signIn('user-1')
    await sync.syncNow()
    await sync.syncNow()
    expect(endExport).toHaveBeenCalledTimes(1)
    // RF-182: what the person entered here stays, and so do the photos.
    expect(clearPhotoFiles).not.toHaveBeenCalled()

    db = await openTestDatabase()
    const quiet = await openApp(createAccountServer(), { endExport })
    await quiet.syncNow()
    expect(await createSyncStateRepository(db).get('healthTakeOverPending')).toBeNull()
    expect(endExport).toHaveBeenCalledTimes(1)
  })

  it('tells the screens once, and Health is read from the delete on; without a delete nothing reloads', async () => {
    const server = createAccountServer({ erasedAt: tenDaysAgo })
    const sync = await openApp(server)
    const reloads = jest.fn()
    sync.onHealthErased(reloads)
    auth.signIn('user-1')
    expect(await sync.healthImportFloor()).toEqual({ canReadHealth: true, healthImportSince: tenDaysAgo })
    await sync.syncNow()
    expect(reloads).toHaveBeenCalledTimes(1)
    expect(await readHealthEraseCount(db)).toBe(1)

    db = await openTestDatabase()
    const quiet = await openApp(createAccountServer())
    quiet.onHealthErased(reloads)
    await quiet.syncNow()
    expect(await createSyncStateRepository(db).get('healthTakeOverPending')).toBeNull()
    expect(reloads).toHaveBeenCalledTimes(1)
  })
})

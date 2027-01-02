/**
 * @jest-environment node
 */
// RF-231: what phones do after the server was restored from a backup, for real (architecture 5.3.12, section 15): the
// simulated phones of twoDevices.integration.test.ts, a real server, a real pg_dump, and the commands of the runbook. Started
// by apps/backend/scripts/test-server-restore.sh only, which makes a stack for it and plays the operator. Skipped in the
// normal test run.
//
// A restore takes the whole server back, so all stories share one: each runs until the backup, waits, goes on with its own
// account and phones until the restore, waits again, and then its phones come back. A story that fails doesn't stop the others.
import { createOnboardingRepository, resentTables } from '@tothe100/platform-storage'
import { execFile } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { aiLoggingConsentPurpose, healthConsentPurpose, healthConsentVersionFor } from '../consts'
import { openOnboardingRepository } from '../healthConsent'
import type { SessionRpcCaller } from './appSync'
import {
  admin,
  closeAdmin,
  closeOpenedPhones,
  createTestUser,
  describeIfStack,
  emailCode,
  expireAccessToken,
  finishSetup,
  healthVersion,
  haveAccountMarket,
  isConsentRequired,
  leaveUnsentTimes,
  localCount,
  night,
  noTimes,
  openPhone,
  otherNight,
  reviewDaysOn,
  serverCount,
  serverPeriodicAnswers,
  serverReviewDays,
  serverRows,
  serverSetupAnswers,
  serverTimes,
  sleepDay,
  step,
  syncNow,
  syncOk,
  syncUntil,
  timesOn,
  waitForSettleWindow,
  type Phone,
} from './simulatedPhonesTestHarness'

// platform-auth's index also exports the Keychain store; sessions are kept in memory here.
jest.mock('expo-secure-store', () => ({}))

const script = process.env.REHEARSAL_SCRIPT ?? ''
const runFolder = process.env.REHEARSAL_DIR ?? ''
const describeIfRehearsal = script && runFolder ? describeIfStack : describe.skip
// Two runs of the same stories. `complete`: the whole old database could be read, so the restored server has every answer
// before a phone is back. `left-out`: no table with answers could be read, so the phones fill the gaps.
const run = process.env.REHEARSAL_RUN
if (script && run !== 'complete' && run !== 'left-out') throw new Error('REHEARSAL_RUN is not complete or left-out')
const isComplete = run === 'complete'
/** What the server has right after the restore, before any phone is back. */
const byRun = <T,>(values: { complete: T; leftOut: T }): T => (isComplete ? values.complete : values.leftOut)
// The address of the run's own stack: these stories never run against another one.
const rehearsalUrl = isComplete ? 'http://127.0.0.1:55921' : 'http://127.0.0.1:55821'
if (script && process.env.SYNC_TEST_SUPABASE_URL !== rehearsalUrl) throw new Error(`The restore rehearsal runs against ${rehearsalUrl} only`)

// The operator -----------------------------------------------------------------------------------------------------------------

const operatorLimitMs = 240_000
const operator = async (command: 'backup' | 'save-old' | 'restore' | 'age' | 'support', userId?: string): Promise<void> => {
  try {
    await promisify(execFile)('bash', [script, command, ...(userId ? [userId] : [])], { timeout: operatorLimitMs })
  } catch {
    // What it said is in operator.log, which the script prints at the end.
    throw new Error(`The operator's step "${command}" failed`)
  }
}
const whatTheCheckSaid = (name: 'check-unprepared.txt' | 'check-prepared.txt') => readFileSync(join(runFolder, name), 'utf8')

// The stories ------------------------------------------------------------------------------------------------------------------

const moments = ['backup', 'save-old', 'restore'] as const
/** `yield 'backup'` waits until the backup was taken; `yield 'restore'` until the restored server is open. */
type Story = AsyncGenerator<(typeof moments)[number], void, void>
type RunningStory = { story: Story; waitsFor: (typeof moments)[number] | null; failure: { error: unknown } | null }

const stories: RunningStory[] = []

const goOn = async (running: RunningStory): Promise<void> => {
  try {
    const { done, value } = await running.story.next()
    running.waitsFor = done ? null : value
  } catch (error) {
    running.failure = { error }
    running.waitsFor = null
  }
}

const rehearse = (name: string, play: () => Story): void => {
  const running: RunningStory = { story: play(), waitsFor: null, failure: null }
  stories.push(running)
  it(name, () => {
    if (running.failure) throw running.failure.error
    expect(running.waitsFor).toBeNull()
  })
}

const playAll = async (): Promise<void> => {
  await Promise.all(stories.map(goOn))
  for (const moment of moments) {
    await operator(moment)
    // The runbook waits an access token's lifetime before it opens, so no row of the old database is young then. Here the
    // restore takes only seconds, and sync_pull would hold the newest rows back.
    if (moment === 'restore' && isComplete) await waitForSettleWindow()
    await Promise.all(stories.filter(({ waitsFor }) => waitsFor === moment).map(goOn))
  }
}

// Phones and server ------------------------------------------------------------------------------------------------------------

/** Not deleted afterwards: the stack is. */
const newAccount = async (label: string): Promise<{ email: string; userId: string }> => {
  const email = `restore-${label}-${randomUUID()}@example.test`
  return { email, userId: await createTestUser(email) }
}

type Mood = 1 | 2 | 3 | 4 | 5
const saveMood = (phone: Phone, day: string, mood: Mood) => phone.checkIns.saveAnswers(day, { mood })
const moodOn = async (phone: Phone, day: string) => (await phone.sync.checkIns.loadDay(day))?.mood
const daysOn = async (phone: Phone) =>
  Object.fromEntries((await phone.sync.checkIns.listDays('2026-12-01', '2026-12-31')).map(({ day, mood }) => [day, mood]))
const daysOnServer = async (userId: string) =>
  Object.fromEntries((await serverRows(userId)).filter(({ deleted }) => !deleted).map(({ day, mood }) => [String(day), Number(mood)]))
const writeOptions = (phone: Phone) => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: phone.sync.deviceId })
const consentsOf = (phone: Phone) => openOnboardingRepository(phone.db)
const isHealthOn = async (phone: Phone) => (await consentsOf(phone).latestConsent(healthConsentPurpose))?.granted
const agree = (phone: Phone, purpose: string, version: string) =>
  consentsOf(phone).recordConsent({ id: randomUUID(), purpose, version, granted: true, recordedAt: new Date().toISOString() })

const editTables = resentTables.filter((table) => table !== 'consents')
// Synced on the server, but no phone has them yet (architecture 5.1), so phones can't send them again.
const tablesNoPhoneHas = ['activities', 'extras', 'people_time']
/** Every row of a person in every synced table that can be edited, with the server's time. */
const everyServerRowAndTime = async (userId: string): Promise<Record<string, Record<string, unknown>>> => {
  const rows: Record<string, Record<string, unknown>> = {}
  for (const table of editTables) {
    const { data, error } = await step(`read the server ${table}`, admin().from(table).select('*').eq('user_id', userId))
    if (error) throw new Error(`Could not read the server ${table}`)
    for (const row of data) rows[`${table} ${String(row.id)}`] = row
  }
  return rows
}
const everyServerRow = async (userId: string): Promise<Record<string, unknown>> =>
  Object.fromEntries(Object.entries(await everyServerRowAndTime(userId)).map(([key, row]) => [key, { ...row, updated_at: null }]))

/**
 * All phones sync until nothing can change any more: the server holds back rows of the last 10 seconds, so what one phone
 * sends in a round reaches the others in the next, and what that brings about in the one after.
 */
const syncRounds = async (phones: readonly Phone[]): Promise<void> => {
  for (let round = 1; round <= 3; round += 1) {
    if (round > 1) await waitForSettleWindow()
    for (const phone of phones) await syncOk(phone)
  }
}

/** A connection that can end when the server says it was restored: the app stops after the recovery, before it sends a row. */
const createNetwork = () => {
  let endsAtRefusal = false
  let isDown = false
  const through =
    (rpc: SessionRpcCaller): SessionRpcCaller =>
    async (fn, args, accessToken) => {
      if (isDown) throw new TypeError('offline')
      const answer = await rpc(fn, args, accessToken)
      if (endsAtRefusal && answer.error?.code === 'PT410') isDown = true
      return answer
    }
  return {
    through,
    endAtRefusal: () => {
      endsAtRefusal = true
    },
    back: () => {
      endsAtRefusal = false
      isDown = false
    },
  }
}

describeIfRehearsal('the restore rehearsal: the server goes back to a backup, and the phones come back', () => {
  beforeAll(playAll, 900_000)
  afterAll(async () => {
    await closeOpenedPhones()
    await closeAdmin()
  })

  // 18 ---------------------------------------------------------------------------------------------------------------------------

  rehearse('18: no row is lost, no deleted row is back, and a withdrawn agreement stays withdrawn', async function* () {
    const [kept, edited, removed, added] = ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'] as const
    const { email, userId } = await newAccount('rows')
    const oldPhone = await openPhone('old', email)
    for (const day of [kept, edited, removed]) await saveMood(oldPhone, day, 1)
    await syncOk(oldPhone)
    // From before the time that phones send again, so what the backup has and nobody changed stays as it is.
    await operator('age', userId)
    const a = await openPhone('A', email)
    const b = await openPhone('B', email)
    for (const phone of [a, b]) await syncUntil(phone, async () => Object.keys(await daysOn(phone)).length === 3)
    const timeOf = async (day: string) => {
      const { data } = await step('read the time of a row', admin().from('checkins').select('updated_at').eq('user_id', userId).eq('day', day))
      return data?.map((row) => String(row.updated_at))
    }
    const keptTime = await timeOf(kept)
    yield 'backup'

    await saveMood(a, edited, 5)
    await saveMood(a, added, 4)
    await a.sync.checkIns.deleteDay(removed, writeOptions(a))
    await a.sync.healthNumbers.insertReading(
      { numberType: 'hba1c', value: 5.9, valueSecondary: null, unit: 'percent', measuredOn: '2026-12-13', inTargetRange: 'yes', source: 'manual' },
      writeOptions(a),
    )
    await a.sync.tobacco.save({ status: 'quitting', quitDate: '2026-12-20', products: ['cigarettes'], smokingAtHome: null, answeredOn: '2026-12-13', stoppedAgo: null }, writeOptions(a))
    expect(await syncOk(a)).toMatchObject({ pushed: 5, rejected: [] })
    await consentsOf(b).withdrawHealthConsent({ version: healthVersion, recordedAt: new Date().toISOString(), newId: randomUUID })
    await syncOk(b)
    const before = await everyServerRow(userId)
    const beforeWithTimes = await everyServerRowAndTime(userId)
    expect(new Set(Object.keys(before).map((key) => key.split(' ')[0]))).toEqual(new Set(['checkins', 'health_numbers', 'tobacco', 'user_settings']))
    const daysBefore = { [kept]: 1, [edited]: 5, [added]: 4 }
    expect(await daysOnServer(userId)).toEqual(daysBefore)
    yield 'restore'

    // Left out: the server is really back at the backup. Complete: every row is there with its time, from the old database.
    const daysAfterRestore = byRun<Record<string, number>>({ complete: daysBefore, leftOut: { [kept]: 1, [edited]: 1, [removed]: 1 } })
    expect(await daysOnServer(userId)).toEqual(daysAfterRestore)
    if (isComplete) expect(await everyServerRowAndTime(userId)).toEqual(beforeWithTimes)
    // A hasn't heard of the "no". It is refused, and keeps everything.
    expect(isConsentRequired(await syncNow(a))).toBe(true)
    expect(await daysOn(a)).toEqual(daysBefore)
    await syncOk(b)
    await syncUntil(a, async () => (await isHealthOn(a)) === false, { consentRequiredIsOk: true })
    expect(await isHealthOn(b)).toBe(false)
    expect(await daysOnServer(userId)).toEqual(daysAfterRestore)

    // The person agrees again: now everything the server lost comes back, and nothing else.
    await agree(a, healthConsentPurpose, healthVersion)
    await syncRounds([a, b])
    expect({ server: await daysOnServer(userId), a: await daysOn(a), b: await daysOn(b) }).toEqual({ server: daysBefore, a: daysBefore, b: daysBefore })
    expect(await everyServerRow(userId)).toEqual(before)
    expect(await timeOf(kept)).toEqual(keptTime)
    // Phones that send what the server already has change nothing, not even a time.
    if (isComplete) expect(await everyServerRowAndTime(userId)).toEqual(beforeWithTimes)
  })

  // The person signed out, or lost the phone. An accepted limit when the tables were left out (5.3.12, section 11).
  rehearse(isComplete ? '18: a new day, an edit and a delete survive when no phone comes back' : 'LIMIT: without the old tables, what no phone brings back is lost', async function* () {
    const [edited, removed, added] = ['2026-12-11', '2026-12-12', '2026-12-13'] as const
    const { email, userId } = await newAccount('no-phone')
    const phone = await openPhone('gone', email)
    for (const day of [edited, removed]) await saveMood(phone, day, 1)
    await syncOk(phone)
    const backup = await everyServerRowAndTime(userId)
    yield 'backup'

    await saveMood(phone, edited, 5)
    await saveMood(phone, added, 4)
    await phone.sync.checkIns.deleteDay(removed, writeOptions(phone))
    expect(await syncOk(phone)).toMatchObject({ pushed: 3, rejected: [] })
    const before = await everyServerRowAndTime(userId)
    expect(await daysOnServer(userId)).toEqual({ [edited]: 5, [added]: 4 })
    yield 'restore'

    // No sync at all.
    expect(await everyServerRowAndTime(userId)).toEqual(byRun({ complete: before, leftOut: backup }))
    expect(await daysOnServer(userId)).toEqual(byRun<Record<string, number>>({ complete: { [edited]: 5, [added]: 4 }, leftOut: { [edited]: 1, [removed]: 1 } }))
  })

  // Every sign-in ends with a restore, but an access token lasts until its hour is over, which is longer than this run. So
  // only this phone's hour ends here; the other stories go on with their tokens.
  rehearse('a phone with an unsent edit loses its session, signs in again, and the edit arrives', async function* () {
    const [saved, unsent] = ['2026-12-11', '2026-12-12'] as const
    const { email, userId } = await newAccount('signed-out')
    const phone = await openPhone('S', email)
    await saveMood(phone, saved, 1)
    await syncOk(phone)
    yield 'backup'
    await saveMood(phone, saved, 2)
    await syncOk(phone)
    await saveMood(phone, saved, 3)
    await saveMood(phone, unsent, 4)
    yield 'restore'

    const onServer = { [saved]: byRun({ complete: 2, leftOut: 1 }) }
    await expireAccessToken(phone)
    expect(await syncNow(phone)).toBe('notAllowed')
    expect(await daysOnServer(userId)).toEqual(onServer)
    expect(await daysOn(phone)).toEqual({ [saved]: 3, [unsent]: 4 })

    expect(await step('S: sign in again', phone.auth.verifyEmailCode(email, await emailCode('S', email)))).toBe('signedIn')
    await syncRounds([phone])
    const all = { [saved]: 3, [unsent]: 4 }
    expect({ server: await daysOnServer(userId), phone: await daysOn(phone) }).toEqual({ server: all, phone: all })
  })

  rehearse('18: a deleted account stays deleted, also when a phone of it comes back', async function* () {
    const { email, userId } = await newAccount('deleted')
    const phone = await openPhone('D', email)
    await saveMood(phone, '2026-12-10', 2)
    await syncOk(phone)
    yield 'backup'

    await saveMood(phone, '2026-12-11', 3)
    const receipt = `\\x${randomBytes(32).toString('hex')}`
    // What the edge function delete-account does, in its order.
    const call = async (fn: string, args: Record<string, unknown>): Promise<unknown> => {
      const { data, error } = await step(fn, admin().rpc(fn, args))
      if (error) throw new Error(`${fn} failed (${error.code})`)
      return data
    }
    await call('account_deletion_start', { p_user_id: userId, p_apple_required: false, p_receipt_hash: receipt })
    await call('account_deletion_step', { p_user_id: userId, p_step: 'revenuecat' })
    expect((await step('delete the sign-in', admin().auth.admin.deleteUser(userId))).error).toBeNull()
    await call('account_deletion_step', { p_user_id: userId, p_step: 'auth' })
    yield 'restore'

    const whatIsLeft = async () => {
      const { data } = await step('look for the account', admin().auth.admin.getUserById(userId))
      const counts = await Promise.all(resentTables.map((table) => serverCount(table, userId)))
      return { user: data.user, rows: counts.reduce((sum, count) => sum + count, 0) }
    }
    expect(await whatIsLeft()).toEqual({ user: null, rows: 0 })
    expect(await call('account_deletion_receipt_found', { p_hash: receipt })).toBe(true)
    // Its session is still good for a while. Whatever the pass answers, nothing of the person may be stored.
    await syncNow(phone).catch(() => undefined)
    expect(await whatIsLeft()).toEqual({ user: null, rows: 0 })
  })

  // 19 ---------------------------------------------------------------------------------------------------------------------------

  for (const first of ['A', 'B'] as const) {
    rehearse(`19: both phones had version 2 and B saved version 3: with ${first} back first, version 3 wins everywhere`, async function* () {
      const day = '2026-12-10'
      const { email, userId } = await newAccount('versions')
      const a = await openPhone('A', email)
      const b = await openPhone('B', email)
      await saveMood(a, day, 1)
      await syncOk(a)
      await syncUntil(b, async () => (await moodOn(b, day)) === 1)
      yield 'backup'

      await saveMood(a, day, 2)
      await syncOk(a)
      await syncUntil(b, async () => (await moodOn(b, day)) === 2)
      await saveMood(b, day, 3)
      await syncOk(b)
      expect(await moodOn(a, day)).toBe(2)
      yield 'restore'

      expect(await daysOnServer(userId)).toEqual({ [day]: byRun({ complete: 3, leftOut: 1 }) })
      const [one, two] = first === 'A' ? [a, b] : [b, a]
      const beforePhones = await everyServerRowAndTime(userId)
      await syncOk(one)
      if (isComplete) expect(await everyServerRowAndTime(userId)).toEqual(beforePhones)
      // The second comes seconds later. Left out: the server holds the first one's row back. Complete: it already had version 3,
      // so the first one changed nothing and there is no young row to hold back.
      const { heldBack } = await syncOk(two)
      if (isComplete) expect(heldBack).not.toContain('checkins')
      else expect(heldBack).toContain('checkins')
      await syncRounds([one, two])
      expect({ server: await daysOnServer(userId), a: await daysOn(a), b: await daysOn(b) }).toEqual({ server: { [day]: 3 }, a: { [day]: 3 }, b: { [day]: 3 } })
      if (isComplete) expect(await everyServerRowAndTime(userId)).toEqual(beforePhones)
    })
  }

  // 20 ---------------------------------------------------------------------------------------------------------------------------

  it('20: the check reports a server that nobody prepared, and passes after the preparation', () => {
    const unprepared = whatTheCheckSaid('check-unprepared.txt')
    expect(unprepared).toContain('exit status 3')
    // "name (count)" for every line that isn't 0.
    const reported = /restore check FAILED: (.*)/.exec(unprepared)?.[1] ?? ''
    for (const problem of ['rows of deleted accounts', 'deletions not in the log', 'differs from the old database: public.consents', 'no restore recorded']) {
      expect(reported).toContain(`${problem} (`)
    }
    const prepared = whatTheCheckSaid('check-prepared.txt')
    expect(prepared).toContain('restore check passed')
    // The tables that were left out are named, with everyone in the old database: nothing of them could be read.
    const leftOut = [...prepared.matchAll(/^ +(\w+) +\| +\| +\| +([1-9]\d*)$/gm)].map(([, table]) => table)
    expect(leftOut.sort()).toEqual(isComplete ? [] : editTables.filter((table) => table !== 'user_settings').concat(tablesNoPhoneHas).sort())
  })

  // 23 ---------------------------------------------------------------------------------------------------------------------------

  rehearse("23: a phone that knows a delete the server lost is refused and deletes nothing; after support's steps both phones sync", async function* () {
    const [inBackup, onB, onA, waitingOnB] = ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'] as const
    const { email, userId } = await newAccount('epoch')
    const a = await openPhone('A', email)
    const b = await openPhone('B', email)
    await saveMood(a, inBackup, 1)
    await syncOk(a)
    await syncUntil(b, async () => (await moodOn(b, inBackup)) === 1)
    yield 'backup'
    await saveMood(b, onB, 2)
    await syncOk(b)
    // A deletes the health information after the old database was saved: the one way the runbook can lose it.
    yield 'save-old'
    expect(await step('A: delete my health information', a.sync.deleteHealthData())).toMatchObject({ server: 'erased' })
    await saveMood(a, onA, 3)
    await syncOk(a)
    await saveMood(b, waitingOnB, 4)
    yield 'restore'

    const expectRefused = async () =>
      expect(await syncNow(a)).toMatchObject({ status: 'failed', parked: [], rejected: [], error: { kind: 'healthEpochAhead' } })
    await expectRefused()
    // Complete: what B had sent before the old database was saved is there.
    expect(await daysOnServer(userId)).toEqual(byRun<Record<string, number>>({ complete: { [inBackup]: 1, [onB]: 2 }, leftOut: { [inBackup]: 1 } }))
    expect(await daysOn(a)).toEqual({ [onA]: 3 })

    // The country and the agreements still go up from A ...
    await createOnboardingRepository(a.db).recordHealthDecision({
      granted: true,
      market: 'eu',
      version: healthConsentVersionFor('eu'),
      language: 'en',
      recordedAt: new Date().toISOString(),
      newId: randomUUID,
    })
    await expectRefused()
    const { data: settings } = await step('read the market', admin().from('user_settings').select('consent_market').eq('user_id', userId))
    expect(settings).toEqual([{ consent_market: 'eu' }])
    // ... and come down to it. Support's step 1: the person opens the other phone and lets it sync.
    await agree(b, aiLoggingConsentPurpose, '0.1-en')
    await syncOk(b)
    expect(await daysOnServer(userId)).toEqual({ [inBackup]: 1, [onB]: 2, [waitingOnB]: 4 })
    await waitForSettleWindow()
    await expectRefused()
    expect(await consentsOf(a).latestConsent(aiLoggingConsentPurpose)).toMatchObject({ granted: true })
    expect(await daysOn(a)).toEqual({ [onA]: 3 })

    const before = await everyServerRow(userId)
    await operator('support', userId)
    await syncRounds([a, b])
    const all = { [inBackup]: 1, [onB]: 2, [onA]: 3, [waitingOnB]: 4 }
    expect({ server: await daysOnServer(userId), a: await daysOn(a), b: await daysOn(b) }).toEqual({ server: all, a: all, b: all })
    expect(await everyServerRow(userId)).toMatchObject(before)
  })

  // RF-226 (5.3.13) ---------------------------------------------------------------------------------------------------------------

  // The old database always brings the answers back, in both runs. Only a "no" given after it was saved is lost, and then
  // phone A sends it again.
  for (const isNoCopied of [true, false]) {
    for (const isBFirst of [true, false]) {
      const how = isNoCopied ? 'copied back' : 'lost and sent again by A'
      rehearse(`a health "yes" waiting on B, whose clock is ahead, loses to A's later "no" that is ${how}, ${isBFirst ? 'B' : 'A'} back first`, async function* () {
        const { email, userId } = await newAccount('answers')
        const a = await openPhone('A', email)
        const b = await openPhone('B', email, { consent: false, clock: { offsetMs: 3 * 24 * 60 * 60 * 1000 } })
        const answerOnB = (granted: boolean) =>
          consentsOf(b).recordHealthDecision({ granted, market: 'ww', version: healthVersion, language: 'en', recordedAt: b.now().toISOString(), newId: randomUUID })
        const serverAnswers = async () => {
          const { data, error } = await step(
            'read the server answers',
            admin().from('consents').select('granted, device_id, order_unknown_with').eq('user_id', userId).eq('purpose', 'health_processing').order('decided_at').order('updated_at'),
          )
          if (error) throw new Error('Could not read the server answers')
          return data
        }
        const isOnFor = async (phone: Phone) => {
          const { data, error } = await step('ask the server whether health counts', phone.client.rpc('health_consent_ok'))
          if (error) throw new Error('Could not ask the server')
          return { server: data as boolean, phone: await isHealthOn(phone) }
        }
        // The server refuses the health tables to a phone that has just learned of the "no".
        const pass = async (phone: Phone) => {
          const result = await syncNow(phone)
          if (!isConsentRequired(result)) expect(result).toMatchObject({ status: 'complete' })
        }
        await answerOnB(true)
        await syncOk(b)
        // A knows this "yes", so its "no" is only uncertain against what B says next.
        await syncUntil(a, async () => (await localCount(a, 'consents')) === 2)
        yield 'backup'

        // B is offline: off and on again. Then A turns it off.
        await answerOnB(false)
        await answerOnB(true)
        await saveMood(b, '2026-12-11', 3)
        if (!isNoCopied) yield 'save-old'
        await consentsOf(a).withdrawHealthConsent({ version: healthVersion, recordedAt: new Date().toISOString(), newId: randomUUID })
        await syncOk(a)
        expect((await serverAnswers()).map(({ granted }) => granted)).toEqual([true, true, false])
        yield 'restore'

        expect((await serverAnswers()).map(({ granted }) => granted)).toEqual(isNoCopied ? [true, true, false] : [true, true])
        expect(await b.db.getFirst("SELECT count(*) AS waiting FROM sync_outbox WHERE table_name = 'consents'")).toEqual({ waiting: 2 })
        const phones = isBFirst ? [b, a] : [a, b]
        for (let round = 1; round <= 3; round += 1) {
          if (round > 1) await waitForSettleWindow()
          for (const phone of phones) await pass(phone)
        }

        const answers = await serverAnswers()
        // Everything both phones said is there once. The last one is a "no", and B's "yes" and A's "no" are marked as a pair.
        expect(answers).toHaveLength(5)
        expect(answers.at(-1)).toMatchObject({ granted: false })
        const marked = answers.filter((answer) => answer.order_unknown_with !== null)
        expect(marked).toEqual([expect.objectContaining(isBFirst && !isNoCopied ? { granted: false, device_id: a.sync.deviceId } : { granted: true, device_id: b.sync.deviceId })])
        for (const phone of [a, b]) expect([phone.name, await isOnFor(phone)]).toEqual([phone.name, { server: false, phone: false }])
        // Nothing more goes up. B's first day did only where the server didn't have the "no" yet.
        await saveMood(b, '2026-12-12', 4)
        await pass(b)
        expect(await daysOnServer(userId)).toEqual(isBFirst && !isNoCopied ? { '2026-12-11': 3 } : {})
      })
    }
  }

  // Sleep times ------------------------------------------------------------------------------------------------------------------

  type Times = Awaited<ReturnType<typeof timesOn>>
  const nights = async (userId: string, first: Phone, second: Phone) => ({ server: await serverTimes(userId), phones: [await timesOn(first), await timesOn(second)] })
  const everywhere = (times: Times) => ({ server: [times], phones: [times, times] })
  const hasNight = async (phone: Phone) => (await timesOn(phone))?.sleepEnd === night.sleepEnd

  for (const isKnownDay of [true, false]) {
    for (const isBFirst of [true, false]) {
      rehearse(`a night B confirmed stays when C has only a waiting mood for ${isKnownDay ? 'a day of the backup' : 'a new day'}, ${isBFirst ? 'B' : 'C'} back first`, async function* () {
        const { email, userId } = await newAccount('night')
        const b = await openPhone('B', email)
        const c = await openPhone('C', email)
        if (isKnownDay) {
          await saveMood(b, sleepDay, 1)
          await syncOk(b)
          await syncUntil(c, async () => (await moodOn(c, sleepDay)) === 1)
        }
        yield 'backup'
        await b.checkIns.saveAnswers(sleepDay, night)
        await syncOk(b)
        await saveMood(c, sleepDay, 4)
        yield 'restore'

        await syncRounds(isBFirst ? [b, c] : [c, b])
        expect(await nights(userId, b, c)).toEqual(everywhere(night))
        expect([await daysOnServer(userId), await moodOn(b, sleepDay), await moodOn(c, sleepDay)]).toEqual([{ [sleepDay]: 4 }, 4, 4])
      })
    }
  }

  for (const isBFirst of [true, false]) {
    rehearse(`a night B confirmed stays when C edits a row sent again before it is sent, ${isBFirst ? 'B' : 'C'} back first`, async function* () {
      const { email, userId } = await newAccount('resent')
      const network = createNetwork()
      const b = await openPhone('B', email)
      const c = await openPhone('C', email, { throughNetwork: network.through })
      yield 'backup'
      await saveMood(c, sleepDay, 1)
      await syncOk(c)
      await syncUntil(b, async () => (await moodOn(b, sleepDay)) === 1)
      await b.checkIns.saveAnswers(sleepDay, night)
      await syncOk(b)
      yield 'restore'

      if (isBFirst) await syncOk(b)
      network.endAtRefusal()
      expect(await syncNow(c)).toMatchObject({ status: 'failed' })
      expect(await c.db.getFirst("SELECT 1 AS found FROM sync_outbox WHERE table_name = 'checkins' AND original_stamp IS NOT NULL")).not.toBeNull()
      await saveMood(c, sleepDay, 4)
      network.back()
      await syncRounds([c, b])
      expect(await nights(userId, b, c)).toEqual(everywhere(night))
      expect(await daysOnServer(userId)).toEqual({ [sleepDay]: 4 })
    })
  }

  for (const isBFirst of [true, false]) {
    rehearse(`a night B clears after the restore, before its first pass, stays cleared, ${isBFirst ? 'B' : 'C'} back first`, async function* () {
      const { email, userId } = await newAccount('cleared-after')
      const b = await openPhone('B', email)
      const c = await openPhone('C', email)
      yield 'backup'
      await b.checkIns.saveAnswers(sleepDay, { mood: 1, ...night })
      await syncOk(b)
      await syncUntil(c, () => hasNight(c))
      yield 'restore'
      await b.checkIns.saveAnswers(sleepDay, noTimes)
      await syncRounds(isBFirst ? [b, c] : [c, b])
      expect(await nights(userId, b, c)).toEqual(everywhere(noTimes))
    })
  }

  rehearse('a night C clears once everything is back stays cleared', async function* () {
    const { email, userId } = await newAccount('cleared-later')
    const b = await openPhone('B', email)
    const c = await openPhone('C', email)
    yield 'backup'
    await b.checkIns.saveAnswers(sleepDay, { mood: 1, ...night })
    await syncOk(b)
    yield 'restore'
    await syncRounds([b, c])
    expect(await nights(userId, b, c)).toEqual(everywhere(night))
    await c.checkIns.saveAnswers(sleepDay, noTimes)
    await syncRounds([c, b])
    expect(await nights(userId, b, c)).toEqual(everywhere(noTimes))
  })

  // The server marks a cleared night when it changes a row (`sleep_cleared`). A row it lost comes back as a new one, without
  // the mark. C has the cleared night still. D never sent its own older times for it: what phone migration 21 leaves.
  for (const other of ['C', 'D'] as const) {
    for (const isInBackup of [true, false]) {
      for (const isBFirst of [true, false]) {
        const where = isInBackup ? 'had it in the backup' : 'had no such day in the backup'
        const who = other === 'C' ? 'the other phone still has it' : 'the other phone has older times it never sent'
        rehearse(`a night cleared after the backup stays cleared when the server ${where} and ${who}, ${isBFirst ? 'B' : other} back first`, async function* () {
          const { email, userId } = await newAccount('cleared')
          const b = await openPhone('B', email)
          const second = await openPhone(other, email)
          const confirm = async () => {
            await saveMood(b, sleepDay, 1)
            await syncOk(b)
            if (other === 'D') {
              await syncUntil(second, async () => (await moodOn(second, sleepDay)) === 1)
              await leaveUnsentTimes(second, otherNight)
            }
            await b.checkIns.saveAnswers(sleepDay, night)
            await syncOk(b)
            if (other === 'C') await syncUntil(second, () => hasNight(second))
          }
          if (isInBackup) await confirm()
          yield 'backup'
          if (!isInBackup) await confirm()
          await b.checkIns.saveAnswers(sleepDay, noTimes)
          await syncOk(b)
          yield 'restore'

          // Complete: the day is there as B left it, without the night.
          expect(await serverTimes(userId)).toEqual(byRun({ complete: [noTimes], leftOut: isInBackup ? [night] : [] }))
          await syncRounds(isBFirst ? [b, second] : [second, b])
          expect(await nights(userId, b, second)).toEqual(everywhere(noTimes))
        })
      }
    }
  }

  // The stories called LIMIT are accepted limits of the left-out run (architecture 5.3.12, section 11): what happens today, not
  // what is wanted. If one fails because the wanted thing happens, the limit is gone: make it a normal story there too and take
  // it out of section 11. With the whole old database it doesn't happen: the server has the cleared mark from the start.
  const thirdPhone = isComplete
    ? 'a cleared night stays cleared, also when a third phone with the older night is back before the phone that cleared it'
    : 'LIMIT: a cleared night comes back when a third phone with the older night fills it before the clear arrives'
  rehearse(thirdPhone, async function* () {
    const { email, userId } = await newAccount('limit')
    const b = await openPhone('B', email)
    const c = await openPhone('C', email)
    const e = await openPhone('E', email)
    yield 'backup'
    await b.checkIns.saveAnswers(sleepDay, { mood: 1, ...night })
    await syncOk(b)
    await syncUntil(e, () => hasNight(e))
    await b.checkIns.saveAnswers(sleepDay, noTimes)
    await syncOk(b)
    await saveMood(c, sleepDay, 4)
    yield 'restore'
    await syncRounds([c, e, b])
    const times = byRun<Times>({ complete: noTimes, leftOut: night })
    expect(await nights(userId, b, e)).toEqual(everywhere(times))
    expect(await timesOn(c)).toEqual(times)
  })

  // D's own next pass sends the older times, and they make the day count as changed now. RF-320 fixes it.
  const unsentTimes = isComplete
    ? 'a cleared night stays cleared and the newer mood stays, also when a phone with older times it never sent makes two passes before the phone that cleared it is back'
    : 'LIMIT: a cleared night and the newer mood are lost when a phone with older times it never sent makes two passes before the phone that cleared it is back'
  rehearse(unsentTimes, async function* () {
    const { email, userId } = await newAccount('limit-unsent')
    const b = await openPhone('B', email)
    const d = await openPhone('D', email)
    yield 'backup'
    await saveMood(b, sleepDay, 1)
    await syncOk(b)
    await syncUntil(d, async () => (await moodOn(d, sleepDay)) === 1)
    await leaveUnsentTimes(d, otherNight)
    await b.checkIns.saveAnswers(sleepDay, night)
    await syncOk(b)
    await b.checkIns.saveAnswers(sleepDay, { mood: 4, ...noTimes })
    await syncOk(b)
    yield 'restore'
    await syncRounds([d, d, b])
    expect(await nights(userId, b, d)).toEqual(everywhere(byRun<Times>({ complete: noTimes, leftOut: otherNight })))
    const mood = byRun({ complete: 4, leftOut: 1 })
    expect(await daysOnServer(userId)).toEqual({ [sleepDay]: mood })
    expect([await moodOn(b, sleepDay), await moodOn(d, sleepDay)]).toEqual([mood, mood])
  })

  // The weight from the health app -----------------------------------------------------------------------------------------------

  // B is offline when it saves a corrected number, so it doesn't know that A deleted the day. Without the rule that a deleted
  // day goes without its original stamp, the number is back in the left-out run with B first.
  for (const isAFirst of [true, false]) {
    rehearse(`a weight A deleted stays deleted when B has a corrected one waiting, a replaced one stays replaced and a typed one stays, ${isAFirst ? 'A' : 'B'} back first`, async function* () {
      const [replaced, removed, today] = ['2026-12-10', '2026-12-11', '2026-12-12'] as const
      const { email, userId } = await newAccount('weight')
      const a = await openPhone('A', email)
      const b = await openPhone('B', email)
      const readOnB = (weights: { day: string; kg: number }[]) =>
        b.sync.healthWeights.settleReading({ weights, fromDay: '2026-12-01', toDay: today, isAllowed: true }, { ...writeOptions(b), today, arePastDaysSaved: true })
      const weightsOnServer = async () => {
        const { data, error } = await step('read the server weights', admin().from('health_daily').select('day, weight_kg, weight_deleted').eq('user_id', userId).eq('deleted', false).order('day'))
        if (error) throw new Error('Could not read the server weights')
        return data.map((row) => ({ day: String(row.day), kg: row.weight_kg === null ? null : Number(row.weight_kg), isRemoved: row.weight_deleted === true }))
      }
      await readOnB([{ day: replaced, kg: 71.4 }])
      await syncOk(b)
      yield 'backup'

      await readOnB([{ day: replaced, kg: 71.4 }, { day: removed, kg: 70.9 }])
      await syncOk(b)
      await syncUntil(a, async () => (await a.sync.healthWeights.load()).weights[0]?.day === removed)
      expect(await a.sync.healthWeights.deleteWeight(removed, writeOptions(a))).toBe(true)
      await a.sync.periodicAnswers.saveAnswer({ answerType: 'weight', answeredOn: removed, value: 72.4, itemAnswers: null }, writeOptions(a))
      await syncOk(a)
      expect((await readOnB([{ day: replaced, kg: 71.4 }, { day: removed, kg: 71.9 }])).isChanged).toBe(true)
      const before = [{ day: replaced, kg: null, isRemoved: false }, { day: removed, kg: null, isRemoved: true }]
      expect(await weightsOnServer()).toEqual(before)
      yield 'restore'

      expect(await weightsOnServer()).toEqual(byRun<unknown>({ complete: before, leftOut: [{ day: replaced, kg: 71.4, isRemoved: false }] }))
      await syncRounds(isAFirst ? [a, b] : [b, a])
      expect(await weightsOnServer()).toEqual(before)
      expect((await serverPeriodicAnswers(userId)).map((row) => ({ ...row, value: Number(row.value) }))).toEqual([{ answer_type: 'weight', answered_on: removed, value: 72.4 }])
      for (const phone of [a, b]) {
        expect(await phone.sync.healthWeights.load()).toEqual({ weights: [], replacedDays: [replaced], deletedDays: [removed] })
        expect(await phone.sync.periodicAnswers.listAnswers(replaced)).toMatchObject([{ answerType: 'weight', answeredOn: removed, value: 72.4 }])
      }
    })
  }

  // Held-back rows ---------------------------------------------------------------------------------------------------------------

  // C finished setup on its own, and its answers wait for a complete pull, which decides whether the account has them.
  const plan = { quitDate: null, smokingAtHome: false, answeredOn: '2026-12-01', stoppedAgo: null } as const
  type SetupAnswer = {
    name: string
    table: 'tobacco' | 'profile' | 'setup_answers' | 'review_days'
    /** C's own answer, before its first pass. */
    onC: (c: Phone) => Promise<unknown>
    onA: (a: Phone) => Promise<unknown>
    read: (phone: Phone) => Promise<unknown>
    readServer: (userId: string) => Promise<unknown>
    ofA: unknown
    ofC: unknown
    /**
     * An accepted limit of the left-out run (architecture 5.3.12, section 11): what the server has instead of A's answer alone,
     * when C is back first. With the whole old database C downloads A's answers and drops its own, as in the other order.
     */
    limitWhenCIsFirst?: { name: string; server: unknown }
  }
  const liveValues = async (table: string, column: string, userId: string): Promise<unknown> => {
    const { data, error } = await step(`read the server ${table}`, admin().from(table).select('*').eq('user_id', userId).eq('deleted', false))
    if (error) throw new Error(`Could not read the server ${table}`)
    const values = data.map((row: Record<string, unknown>) => row[column])
    return values.length > 1 ? values : values[0]
  }
  const setupAnswersKept: readonly SetupAnswer[] = [
    {
      name: 'quit plan',
      table: 'tobacco',
      onC: (c) => c.sync.tobacco.saveOnboardingCopy({ ...plan, status: 'current', products: ['vape'] }, writeOptions(c)),
      onA: (a) => a.sync.tobacco.save({ ...plan, status: 'quitting', quitDate: '2026-12-20', products: ['cigarettes'] }, writeOptions(a)),
      read: async (phone) => (await phone.sync.tobacco.load())?.status,
      readServer: (userId) => liveValues('tobacco', 'status', userId),
      ofA: 'quitting',
      ofC: 'current',
    },
    {
      name: 'height in the profile',
      table: 'profile',
      onC: (c) => {
        const at = new Date().toISOString()
        const profile = { id: randomUUID(), birthYear: 1960, sex: null, heightCm: 181, wheelchair: null, region: null, language: null, hideWeight: false }
        return createOnboardingRepository(c.db).saveState(
          { currentStep: 'save', answers: '{}', completedAt: at, updatedAt: at },
          { setupProfile: { profile, keepsHealthAnswers: false } },
        )
      },
      onA: (a) => a.sync.profile.save({ heightCm: 165 }, writeOptions(a)),
      read: async (phone) => (await phone.sync.profile.load())?.heightCm,
      readServer: (userId) => liveValues('profile', 'height_cm', userId),
      ofA: 165,
      ofC: 181,
    },
    {
      name: 'alcohol answer, main focus, weight and close people',
      table: 'setup_answers',
      onC: (c) => finishSetup(c.db, { alcohol: 'yes', mainFocus: 'stress', weightKg: 81, closePeople: '1-2' }),
      onA: (a) => finishSetup(a.db, { alcohol: 'noOrRarely', mainFocus: 'sleep', weightKg: 70, closePeople: '3-5' }),
      read: (phone) => phone.sync.setupAnswers.load(),
      readServer: async (userId) => ({
        choices: Object.fromEntries((await serverSetupAnswers(userId)).filter(({ deleted }) => !deleted).map(({ question, answer }) => [question, answer])),
        dated: (await serverPeriodicAnswers(userId)).map(({ answer_type, value }) => `${answer_type} ${Number(value)}`).sort(),
      }),
      ofA: { alcohol: 'noOrRarely', main_focus: 'sleep' },
      ofC: {},
      // An account may have many weights, so nothing tells the server that these two are the same question. The choices do win.
      limitWhenCIsFirst: {
        name: "both phones' weight and close people stay, and only A's alcohol answer and main focus win",
        server: { choices: { alcohol: 'noOrRarely', main_focus: 'sleep' }, dated: ['close_people 1', 'close_people 3', 'weight 70', 'weight 81'] },
      },
    },
    {
      name: 'review day',
      table: 'review_days',
      onC: (c) => finishSetup(c.db, { reviewDay: 'mon' }),
      onA: (a) => finishSetup(a.db, { reviewDay: 'sat' }),
      read: async (phone) => (await reviewDaysOn(phone).load()).map(({ day }) => day),
      readServer: async (userId) => (await serverReviewDays(userId)).live.map(({ day }) => day),
      ofA: ['sat'],
      ofC: [],
    },
  ]
  for (const { name, table, onC, onA, read, readServer, ofA, ofC, limitWhenCIsFirst } of setupAnswersKept) {
    for (const isAFirst of [true, false]) {
      const limit = isAFirst || isComplete ? undefined : limitWhenCIsFirst
      const story = `A's ${name} from after the backup wins over C's answer from setup that waits for its first full pull, ${isAFirst ? 'A' : 'C'} back first`
      rehearse(limit ? `LIMIT: ${limit.name}, C back first` : story, async function* () {
        const { email, userId } = await newAccount('held')
        const a = await openPhone('A', email)
        const c = await openPhone('C', email, { consent: false })
        await agree(c, healthConsentPurpose, healthVersion)
        await haveAccountMarket(c)
        await onC(c)
        yield 'backup'
        await onA(a)
        // Answers from setup are queued at the end of a pass and go up with the next one.
        await syncOk(a)
        await syncOk(a)
        const accountsAnswer = await readServer(userId)
        expect(await read(a)).toEqual(ofA)
        /** The server holds A's answer back, so C can't know yet whether the account has one. */
        const expectStillWaiting = async () => {
          expect((await syncOk(c)).heldBack).toContain(table)
          expect(await readServer(userId)).toEqual(accountsAnswer)
          expect(await read(c)).toEqual(ofC)
          expect(await c.db.getFirst('SELECT 1 AS found FROM sync_outbox WHERE table_name = ?', [table])).toBeNull()
        }
        await expectStillWaiting()
        yield 'restore'

        // Complete: A's answer is there. Left out: the server lost it.
        if (isComplete) expect(await readServer(userId)).toEqual(accountsAnswer)
        else expect(await serverCount(table, userId)).toBe(0)
        if (isAFirst) {
          await syncOk(a)
          // Complete: A changed nothing, so nothing is young, and C knows at once that the account has an answer.
          if (isComplete) expect((await syncOk(c)).heldBack).not.toContain(table)
          else await expectStillWaiting()
        }
        await syncRounds(isAFirst ? [a, c] : [c, a])
        expect({ server: await readServer(userId), a: await read(a), c: await read(c) }).toEqual({ server: limit?.server ?? accountsAnswer, a: ofA, c: ofA })
      })
    }
  }

  rehearse("A's quit plan from after the backup wins over C's setup answer that was already queued before the restore, C back first", async function* () {
    const { email, userId } = await newAccount('queued')
    const a = await openPhone('A', email)
    const c = await openPhone('C', email, { consent: false })
    await agree(c, healthConsentPurpose, healthVersion)
    await haveAccountMarket(c)
    await c.sync.tobacco.saveOnboardingCopy({ ...plan, status: 'current', products: ['vape'] }, writeOptions(c))
    // The account has no answer yet, so C's copy may go up with its next pass, which comes only after the restore.
    await syncOk(c)
    expect(await serverCount('tobacco', userId)).toBe(0)
    expect(await c.db.getFirst("SELECT operation FROM sync_outbox WHERE table_name = 'tobacco'")).toEqual({ operation: 'insert' })
    yield 'backup'
    await a.sync.tobacco.save({ ...plan, status: 'quitting', quitDate: '2026-12-20', products: ['cigarettes'] }, writeOptions(a))
    await syncOk(a)
    yield 'restore'
    expect(await liveValues('tobacco', 'status', userId)).toEqual(byRun({ complete: 'quitting', leftOut: undefined }))
    await syncRounds([c, a])
    const statusOn = async (phone: Phone) => (await phone.sync.tobacco.load())?.status
    expect({ server: await liveValues('tobacco', 'status', userId), a: await statusOn(a), c: await statusOn(c) }).toEqual({ server: 'quitting', a: 'quitting', c: 'quitting' })
  })
})

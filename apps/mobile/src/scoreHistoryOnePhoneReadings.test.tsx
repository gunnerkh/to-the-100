import { act } from '@testing-library/react-native'
import {
  createHealthNumbersRepository,
  createSyncStateRepository,
  firstFullPullKey,
  type HealthNumberInput,
  type HealthNumberRowSyncRecord,
} from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import {
  areasOf,
  at,
  changeAnswers,
  type App,
  daysWithRow,
  db,
  deleteWeight,
  hold,
  latest,
  list,
  options,
  rowFromPhoneB,
  rowOf,
  scoresOf,
  settle,
  setUp,
  setUpScoreHistoryTests,
  six,
  start,
  today,
  typedWeight,
  yesterday,
} from './scoreHistoryOnePhoneTestHarness'

// Past scores and the saved health readings (RF-223, RF-237; scoring spec 8.1, design tests 22 to 30): a deleted reading is
// followed, a late one too, and a corrected one takes nothing away.
setUpScoreHistoryTests()

const readings = () => createHealthNumbersRepository(db)
const input = (change: Partial<HealthNumberInput> = {}): HealthNumberInput => ({
  numberType: 'blood_pressure',
  value: 131,
  valueSecondary: 83,
  unit: 'mmHg',
  measuredOn: '2026-11-20',
  inTargetRange: 'yes',
  source: 'manual',
  ...change,
})
const ldl = { numberType: 'ldl_cholesterol', value: 2.6, valueSecondary: null, unit: 'mmol/L' } as const
const hba1c = { numberType: 'hba1c', value: 5.6, valueSecondary: null, unit: 'percent' } as const
const saveOn = async (day: string, change: Partial<HealthNumberInput> = {}, time = at(day)) =>
  (await readings().insertReading(input(change), { ...options, updatedAt: time.toISOString() })).id
const remove = (id: string) => readings().deleteReading(id, { updatedAt: options.updatedAt })

// A reading as the other phone sends it.
const fromPhoneB = (id: string, savedOn: string, change: Partial<HealthNumberRowSyncRecord> = {}): HealthNumberRowSyncRecord => ({
  ...input(),
  id,
  updatedAt: at(savedOn).toISOString(),
  deleted: false,
  deviceId: 'phone-b',
  savedAt: at(savedOn).toISOString(),
  measuredAt: null,
  dateSetOn: savedOn,
  ...change,
})
const tombstone = (id: string) =>
  fromPhoneB(id, today, { deleted: true, numberType: null, value: null, valueSecondary: null, unit: null, measuredOn: null, inTargetRange: null, source: null, savedAt: null, dateSetOn: null })
const signIn = async ({ hasPulled = true } = {}) => {
  await createSyncStateRepository(db).set('syncedUserId', 'account-1')
  if (hasPulled) await createSyncStateRepository(db).set(firstFullPullKey, 'account-1')
}

const lastDays = (count: number) => Array.from({ length: count }, (_, index) => addDays(today, index - count))
const openOn = async (days: readonly string[]) => {
  for (const day of days) await start({ day })
}
const daysWithNumbers = async () => {
  const days: string[] = []
  for (const day of await daysWithRow()) if ((await areasOf(day)).includes('healthNumbers')) days.push(day)
  return days
}
// Alcohol isn't measured, so Health numbers is the sixth area.
const setUpSixWithReading = async (savedOn: string) => {
  await setUp({ answers: { ...six, alcohol: null } })
  await db.run('UPDATE checkins SET drinks = NULL')
  return saveOn(savedOn)
}

describe('a corrected reading', () => {
  it.each([
    ['"Yes" to "No"', { inTargetRange: 'no' }],
    ['"Yes" to "Not sure"', { inTargetRange: 'not_sure' }],
    ['a new date', { measuredOn: today }],
  ] as const)('22: %s: no past day changes, also one scored again for another reason; nothing is on the list', async (_name, change) => {
    await setUp()
    const id = await saveOn(addDays(today, -5))
    const days = lastDays(3)
    await openOn(days)
    await readings().updateReading(id, input(change), { updatedAt: options.updatedAt })
    expect(await list()).toEqual([])
    await start()
    await act(async () => latest!.answer(days[0]!, { goodGroups: ['vegetables'] }))
    await settle()
    expect(await daysWithNumbers()).toEqual(expect.arrayContaining(days))
    expect((await areasOf(today)).includes('healthNumbers')).toBe('measuredOn' in change)
  })

  // The accepted limit in the spec: it looks like a reading that arrived late.
  it('"No" to "Yes": yesterday, which every start scores again, can get the area; no other day', async () => {
    await setUp()
    const id = await saveOn(addDays(today, -5), { inTargetRange: 'no' })
    await openOn(lastDays(2))
    await readings().updateReading(id, input(), { updatedAt: options.updatedAt })
    await start()
    expect(await daysWithNumbers()).toEqual([yesterday, today])
  })

  it('25: another reading deleted as well: the past day keeps the area, today counts neither', async () => {
    await setUp()
    const corrected = await saveOn(addDays(today, -5))
    const gone = await saveOn(addDays(today, -5), ldl)
    await openOn(lastDays(2))
    await readings().updateReading(corrected, input({ inTargetRange: 'no' }), { updatedAt: options.updatedAt })
    await remove(gone)
    await start()
    expect(await daysWithNumbers()).toEqual(lastDays(2))
    expect(await list()).toEqual([])
  })

  it('25: corrected before the end of the past day: it explains nothing there, so the area goes', async () => {
    await setUp()
    const corrected = await saveOn(addDays(today, -5))
    const gone = await saveOn(addDays(today, -5), ldl)
    await readings().updateReading(corrected, input({ inTargetRange: 'no' }), { updatedAt: at(addDays(today, -3)).toISOString() })
    await openOn(lastDays(2))
    expect(await daysWithNumbers()).toEqual(lastDays(2))
    await remove(gone)
    await start()
    expect(await daysWithNumbers()).toEqual([])
  })

  it.each([
    ['with the day it got the date (RF-238)', false, false],
    ['without that day', true, false],
    ['with the day, another reading deleted', false, true],
    ['without that day, another reading deleted', true, true],
  ])('26: given the new date at 01:00 and uploaded at 08:00: yesterday stays, %s', async (_name, isOldRow, isOtherDeleted) => {
    await setUp()
    const id = await saveOn(addDays(today, -5))
    const other = await saveOn(addDays(today, -5), ldl)
    await openOn([yesterday])
    await readings().updateReading(id, input({ measuredOn: today }), { updatedAt: new Date(2026, 11, 2, 1, 0).toISOString() })
    const uploadedAt = new Date(2026, 11, 2, 8, 0).toISOString()
    await db.run(`UPDATE health_numbers SET updated_at = ?${isOldRow ? ', date_set_on = NULL' : ''} WHERE id = ?`, [uploadedAt, id])
    if (isOtherDeleted) await remove(other)
    await start()
    expect(await daysWithNumbers()).toEqual([yesterday, today])
  })
})

describe('a deleted reading', () => {
  it.each([
    ['here', 'manual', remove],
    ['here, from a photo', 'lab_photo', remove],
    ['on the other phone', 'manual', (id: string) => readings().putSyncRecords([tombstone(id)])],
    ['by the server, which no longer has it', 'manual', (id: string) => readings().markDeleted([id])],
  ] as const)('23: %s (%s): Health numbers goes on each of the 7 days, and nothing else', async (_name, source, deleteIt) => {
    await setUp()
    const id = await saveOn(addDays(today, -9), { source })
    await openOn(lastDays(8))
    const before = await Promise.all(lastDays(8).map(rowOf))
    expect(await daysWithNumbers()).toEqual(lastDays(8))
    await deleteIt(id)
    await start()
    // The eighth day back is outside the bounds.
    expect(await daysWithNumbers()).toEqual([addDays(today, -8)])
    for (const row of before.slice(1)) {
      const { healthNumbers: _gone, ...others } = row.pillarFractions
      expect((await rowOf(row.day)).pillarFractions).toEqual(others)
    }
    expect(await list()).toEqual([])
  })

  it('from the day it was saved: a day before it is not scored again', async () => {
    await setUp()
    await openOn([addDays(today, -4)])
    const id = await saveOn(addDays(today, -3))
    await openOn([addDays(today, -3)])
    await remove(id)
    const rowDays: string[] = []
    await start({ prepare: (app) => {
      const save = scoresOf(app).save
      jest.spyOn(scoresOf(app), 'save').mockImplementation(async (day, ...rest) => {
        rowDays.push(day)
        return save(day, ...rest)
      })
    } })
    expect(rowDays).toEqual([addDays(today, -3)])
    expect(await daysWithNumbers()).toEqual([])
  })

  it('while the app is open: at once', async () => {
    await setUp()
    const id = await saveOn(addDays(today, -5))
    await openOn(lastDays(2))
    const app = await start()
    await remove(id)
    await act(async () => app.readingChanges.notify())
    await settle()
    expect(await daysWithNumbers()).toEqual([])
    expect(await list()).toEqual([])
  })

  it('24: a "No" over an older "Yes": the area comes', async () => {
    await setUp()
    await saveOn(addDays(today, -6))
    const no = await saveOn(addDays(today, -5), { measuredOn: '2026-11-25', inTargetRange: 'no' })
    await openOn(lastDays(3))
    expect(await daysWithNumbers()).toEqual([])
    await remove(no)
    await start()
    expect(await daysWithNumbers()).toEqual([...lastDays(3), today])
  })

  it("below 6 areas the row goes, also another phone's; one from before the save stays", async () => {
    const id = await setUpSixWithReading(addDays(today, -3))
    const areas = { food: 0.5, mood: 1, body: 1, familyFriends: 1, smokeFree: 1, healthNumbers: 1 }
    await openOn([addDays(today, -3)])
    for (const day of [addDays(today, -4), addDays(today, -2), today]) await rowFromPhoneB(day, areas)
    await remove(id)
    await start()
    expect(await daysWithRow()).toEqual([addDays(today, -4)])
  })

  it("only corrected: another phone's row stays", async () => {
    const id = await setUpSixWithReading(addDays(today, -3))
    await rowFromPhoneB(today)
    await readings().updateReading(id, input({ inTargetRange: 'no' }), { updatedAt: options.updatedAt })
    await start()
    expect(await daysWithRow()).toEqual([today])
  })

  it('29: together with "Leave blood sugar out of my score": the deletion wins', async () => {
    await setUp()
    const id = await saveOn(addDays(today, -5), hba1c)
    await openOn(lastDays(2))
    const settings = await start().then((app) => app.readingSettings)
    await settings.saveSettings({ bloodSugarLeftOut: true, bloodSugarLeftOutOn: today }, options)
    await remove(id)
    await start()
    expect(await daysWithNumbers()).toEqual([])
  })
})

describe('a new or late reading', () => {
  it('27: pulled while the app is open: the days from its save get it', async () => {
    await setUp()
    await signIn()
    await openOn(lastDays(3))
    const app = await start()
    await readings().putSyncRecords([fromPhoneB('late', addDays(today, -2))])
    await act(async () => app.readingChanges.notify())
    await settle()
    expect(await daysWithNumbers()).toEqual([addDays(today, -2), yesterday, today])
    expect(await list()).toEqual([])
  })

  it('27: there at the first read, and the app closed before the past days were written: the next start does it', async () => {
    await setUp()
    await signIn()
    await openOn(lastDays(3))
    await readings().putSyncRecords([fromPhoneB('late', addDays(today, -2))])
    await start({ prepare: (app) => void jest.spyOn(scoresOf(app), 'save').mockRejectedValue(new Error('disk')) })
    expect(await daysWithNumbers()).toEqual([today])
    expect(await list()).toEqual([`readingArrived ${addDays(today, -2)}`])
    await start()
    expect(await daysWithNumbers()).toEqual([addDays(today, -2), yesterday, today])
    expect(await list()).toEqual([])
  })

  it('28: saved, app closed, opened two days later: the day it was saved gets it', async () => {
    const day = addDays(today, -2)
    await setUp()
    await openOn([day])
    await saveOn(day)
    await start()
    expect(await daysWithNumbers()).toEqual([day, today])
  })

  it('saved today with an earlier date: no past day gets it, and the entry goes', async () => {
    await setUp()
    await openOn(lastDays(2))
    const app = await start()
    await saveOn(today)
    await act(async () => app.readingChanges.notify())
    await settle()
    expect(await daysWithNumbers()).toEqual([today])
    expect(await list()).toEqual([])
  })

  it('from a later day than today: nothing to score, and the entry goes', async () => {
    await setUp()
    await openOn(lastDays(2))
    await signIn()
    await readings().putSyncRecords([fromPhoneB('later', addDays(today, 1), { measuredOn: addDays(today, 1) })])
    expect(await list()).toEqual([`readingArrived ${addDays(today, 1)}`])
    await start()
    expect(await daysWithNumbers()).toEqual([])
    expect(await list()).toEqual([])
  })

  it("30: a new phone's first pull with 20 readings: no past day is scored for them", async () => {
    await setUp()
    await signIn({ hasPulled: false })
    const days = lastDays(4)
    for (const day of days) await rowFromPhoneB(day)
    await readings().putSyncRecords(Array.from({ length: 20 }, (_, index) => fromPhoneB(`first-${index}`, addDays(today, -6))))
    const before = await Promise.all(days.slice(0, 3).map(rowOf))
    await signIn()
    await start()
    expect(await Promise.all(days.slice(0, 3).map(rowOf))).toEqual(before)
  })
})

describe('the readings and the list', () => {
  const weighed = addDays(today, -6)
  const setUpBoth = async () => {
    await setUp({ answers: { ...six, profile: { ...six.profile!, weightKg: null } }, seed: typedWeight(weighed) })
    const id = await saveOn(addDays(today, -5))
    await saveOn(addDays(today, -5), { ...ldl, inTargetRange: 'no' })
    await openOn(lastDays(2))
    return id
  }
  const failReads = (app: App) => jest.spyOn(app.readings, 'listReadings').mockRejectedValue(new Error('disk'))

  it('the readings can not be read: nothing is followed or cleared; after "Try again" the weight and the reading both are', async () => {
    const id = await setUpBoth()
    await deleteWeight(weighed)
    await remove(id)
    const before = await rowOf(yesterday)
    let read: jest.SpyInstance | null = null
    const app = await start({ prepare: (next) => void (read = failReads(next)) })
    expect(await rowOf(yesterday)).toEqual(before)
    expect(await list()).toHaveLength(2)
    read!.mockRestore()
    await act(async () => app.readingChanges.notify())
    await settle()
    // Neither Body nor Health numbers: 5 areas, so the rows go.
    expect(await daysWithRow()).toEqual([])
    expect(await list()).toEqual([])
  })

  it('deleted after the readings were read: that pass follows and clears only the weight', async () => {
    const id = await setUpBoth()
    await deleteWeight(weighed)
    const { held, release } = hold(async () => undefined)
    const app = await start({
      prepare: (next) => {
        const { noteAnswers } = scoresOf(next)
        jest.spyOn(scoresOf(next), 'noteAnswers').mockImplementationOnce(async (...args) => {
          await held()
          return noteAnswers(...args)
        })
      },
    })
    await remove(id)
    release()
    await settle()
    expect(await areasOf(yesterday)).toEqual(expect.arrayContaining(['healthNumbers']))
    expect(await areasOf(yesterday)).not.toContain('body')
    expect(await list()).toEqual([`readingDeleted ${addDays(today, -5)}`])
    await act(async () => app.readingChanges.notify())
    await settle()
    expect(await daysWithRow()).toEqual([])
    expect(await list()).toEqual([])
  })

  it('today can not be written: the change waits', async () => {
    await setUp()
    const id = await saveOn(addDays(today, -5))
    await openOn(lastDays(2))
    await remove(id)
    await start({ prepare: (app) => void jest.spyOn(app.scoreRepository, 'saveShownScore').mockRejectedValueOnce(new Error('disk')) })
    expect(await daysWithNumbers()).toEqual([])
    expect(await list()).toEqual([`readingDeleted ${addDays(today, -5)}`])
    await act(async () => latest!.answer(today, { mood: 4 }))
    await settle()
    expect(await list()).toEqual([])
  })

  it("a list that can't be read: this phone's own rows are worked out from the readings that are left, another phone's stay", async () => {
    await setUp()
    const id = await saveOn(addDays(today, -5))
    const own = addDays(today, -3)
    const other = addDays(today, -2)
    await openOn([own])
    await rowFromPhoneB(other, { ...(await rowOf(own)).pillarFractions })
    const before = await rowOf(other)
    await remove(id)
    await db.run("UPDATE sync_state SET value = 'not json' WHERE key = 'scoreSnapshots.changes'")
    await start()
    expect(await areasOf(own)).not.toContain('healthNumbers')
    expect(await rowOf(other)).toEqual(before)
    expect(await list()).toEqual([])
  })

  it('a changed answer keeps its own area while a deleted reading goes', async () => {
    await setUp()
    const id = await saveOn(addDays(today, -5))
    await openOn(lastDays(2))
    await changeAnswers({ alcohol: 'noOrRarely' })
    const before = await rowOf(yesterday)
    await remove(id)
    await start()
    const { healthNumbers: _gone, ...others } = before.pillarFractions
    expect((await rowOf(yesterday)).pillarFractions).toEqual(others)
  })
})

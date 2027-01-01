import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { scoreChangesKey } from './consts/scoreChangesKey'
import { migrations } from './consts/migrations'
import { eraseHealthData, syncStateMarkClasses } from './healthErase'
import { runMigrations } from './runMigrations'
import { addScoreChange, clearScoreChanges, expireScoreChanges, isChangeOnDay, isDeletionOnDay, keepStoredScoreChanges, readScoreChanges, type ScoreChange } from './scoreChanges'
import type { SqlDatabase } from './types'

let db: SqlDatabase

const stored = async () => (await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [scoreChangesKey]))?.value ?? null
const store = (value: string) => db.run('INSERT INTO sync_state (key, value) VALUES (?, ?)', [scoreChangesKey, value])
const withoutToken = (changes: readonly ScoreChange[]) => changes.map(({ token: _token, ...change }) => change)

beforeEach(async () => {
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
})

describe('the list of changes the past days still have to follow', () => {
  it('is empty on a new phone', async () => {
    expect(await readScoreChanges(db)).toEqual([])
  })

  it('keeps one entry per kind and day', async () => {
    await addScoreChange(db, { kind: 'weightDeleted', day: '2026-12-10' })
    await addScoreChange(db, { kind: 'weightDeleted', day: '2026-12-11' })
    await addScoreChange(db, { kind: 'readingDeleted', day: '2026-12-10' })
    await addScoreChange(db, { kind: 'weightDeleted', day: '2026-12-10' })
    expect(withoutToken(await readScoreChanges(db))).toEqual([
      { kind: 'weightDeleted', day: '2026-12-11' },
      { kind: 'readingDeleted', day: '2026-12-10' },
      { kind: 'weightDeleted', day: '2026-12-10' },
    ])
  })

  it('goes back with the change it belongs to', async () => {
    await expect(
      db.transaction(async (transaction) => {
        await addScoreChange(transaction, { kind: 'waistDeleted', day: '2026-12-10' })
        throw new Error('the change failed')
      }),
    ).rejects.toThrow('the change failed')
    expect(await readScoreChanges(db)).toEqual([])
  })

  // Design test 36.
  it('holds the kind, the day, a token and the date it was added, and nothing is queued', async () => {
    // A caller can pass more than the type names, such as the whole row.
    const row = { kind: 'readingDeleted', day: '2026-12-10', id: 'reading-1', value: 142 } as const
    await addScoreChange(db, row)
    const entries: unknown = JSON.parse((await stored()) ?? 'null')
    expect(entries).toEqual([{ kind: 'readingDeleted', day: '2026-12-10', token: expect.stringMatching(/^[0-9a-f]{32}$/), addedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) }])
    expect(await db.getAll('SELECT * FROM sync_outbox')).toEqual([])
  })

  it('refuses a day that is not a date, without the value in the message', async () => {
    await expect(addScoreChange(db, { kind: 'readingDeleted', day: '2026-02-30' })).rejects.toThrow(/^score changes: the day is not a date$/)
    expect(await stored()).toBeNull()
  })
})

describe('a first day that is only a guess (RF-283)', () => {
  const guess = { kind: 'readingDeleted', day: '2026-12-10', isFirstDayGuess: true } as const
  const sure = { kind: 'readingDeleted', day: '2026-12-10' } as const

  it('is stored, and stays one when the end of the list is checked', async () => {
    await addScoreChange(db, guess)
    await expireScoreChanges(db, new Date())
    expect(withoutToken(await readScoreChanges(db))).toEqual([guess])
  })

  it.each([
    ['first the guess', [guess, sure], sure],
    ['the guess last', [sure, guess], sure],
    ['two guesses', [guess, guess], guess],
  ])('with another deletion on the same day it is certain: %s', async (_name, changes, expected) => {
    for (const change of changes) await addScoreChange(db, change)
    expect(withoutToken(await readScoreChanges(db))).toEqual([expected])
  })

  it('proves no deletion on that day, but does from the next one; the day is scored again', async () => {
    await addScoreChange(db, guess)
    const changes = await readScoreChanges(db)
    expect(['2026-12-09', '2026-12-10', '2026-12-11'].map((day) => isDeletionOnDay(changes, day))).toEqual([false, false, true])
    expect(isChangeOnDay(changes[0]!, '2026-12-10')).toBe(true)
  })
})

describe('clearing', () => {
  // Design test 31: the writer clears only after today's row, so an entry it never cleared is there on the next pass.
  it('leaves every entry it is not given', async () => {
    await addScoreChange(db, { kind: 'weightDeleted', day: '2026-12-10' })
    const seen = await readScoreChanges(db)
    await addScoreChange(db, { kind: 'readingArrived', day: '2026-12-12' })
    await clearScoreChanges(db, seen)
    expect(withoutToken(await readScoreChanges(db))).toEqual([{ kind: 'readingArrived', day: '2026-12-12' }])
  })

  // Design test 32.
  it('leaves an entry that was added again since it was read', async () => {
    await addScoreChange(db, { kind: 'weightDeleted', day: '2026-12-10' })
    const seen = await readScoreChanges(db)
    await addScoreChange(db, { kind: 'weightDeleted', day: '2026-12-10' })
    await clearScoreChanges(db, seen)
    expect(withoutToken(await readScoreChanges(db))).toEqual([{ kind: 'weightDeleted', day: '2026-12-10' }])
  })

  it('leaves an entry that was added again after another pass had cleared it', async () => {
    await addScoreChange(db, { kind: 'weightDeleted', day: '2026-12-10' })
    const seen = await readScoreChanges(db)
    await clearScoreChanges(db, seen)
    await addScoreChange(db, { kind: 'weightDeleted', day: '2026-12-10' })
    await clearScoreChanges(db, seen)
    expect(await readScoreChanges(db)).toHaveLength(1)
  })

  it('leaves no value behind when the list is empty', async () => {
    await addScoreChange(db, { kind: 'weightDeleted', day: '2026-12-10' })
    await clearScoreChanges(db, await readScoreChanges(db))
    expect(await stored()).toBeNull()
  })

  // Design test 33.
  it('takes a cleared entry out of an older snapshot, and one that was added again', async () => {
    await addScoreChange(db, { kind: 'weightDeleted', day: '2026-12-10' })
    await addScoreChange(db, { kind: 'readingDeleted', day: '2026-12-10' })
    await addScoreChange(db, { kind: 'waistDeleted', day: '2026-12-10' })
    const seen = await readScoreChanges(db)
    await clearScoreChanges(db, seen.filter(({ kind }) => kind === 'weightDeleted'))
    await addScoreChange(db, { kind: 'waistDeleted', day: '2026-12-10' })
    expect(withoutToken(await keepStoredScoreChanges(db, seen))).toEqual([{ kind: 'readingDeleted', day: '2026-12-10' }])
  })
})

// Dr. Fatima's ruling of 1 January 2027: also without a "yes", because then no score takes them off the list.
describe('the end after 7 days (RF-272)', () => {
  const entry = (kind: string, addedOn?: string) => ({ kind, day: '2026-12-10', token: `t-${kind}`, ...(addedOn ? { addedOn } : {}) })
  const on = (date: string) => expireScoreChanges(db, new Date(`${date}T12:00:00`))
  const kinds = async () => (await readScoreChanges(db)).map(({ kind }) => kind)

  it('an entry goes at the first start more than 7 days after it was added, not before', async () => {
    await store(JSON.stringify([entry('weightDeleted', '2026-12-10'), entry('waistDeleted', '2026-12-12')]))
    await on('2026-12-17')
    expect(await kinds()).toEqual(['weightDeleted', 'waistDeleted'])
    await on('2026-12-18')
    expect(await kinds()).toEqual(['waistDeleted'])
    await on('2027-02-01')
    expect(await stored()).toBeNull()
  })

  it('one without a date, or with a later one, counts from the first start that sees it', async () => {
    await store(JSON.stringify([entry('weightDeleted'), entry('waistDeleted', '2030-01-01')]))
    await on('2026-12-20')
    await on('2026-12-27')
    expect(await kinds()).toEqual(['weightDeleted', 'waistDeleted'])
    await on('2026-12-28')
    expect(await stored()).toBeNull()
  })

  it('so does a list that cannot be read, which still counts as every change until then', async () => {
    await store('not JSON')
    const unreadable = await readScoreChanges(db)
    await on('2026-12-20')
    expect(await readScoreChanges(db)).toEqual(unreadable)
    await on('2026-12-28')
    expect(await stored()).toBeNull()
  })

  it('clearing one keeps the date of the others, and adding it again gives it a new one', async () => {
    await store(JSON.stringify([entry('weightDeleted', '2026-12-10'), entry('waistDeleted', '2026-12-10'), entry('readingDeleted', '2026-12-10')]))
    await clearScoreChanges(db, [{ kind: 'weightDeleted', day: '2026-12-10', token: 't-weightDeleted' }])
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-14T12:00:00') })
    try {
      await addScoreChange(db, { kind: 'waistDeleted', day: '2026-12-10' })
    } finally {
      vi.useRealTimers()
    }
    expect(JSON.parse((await stored()) ?? '[]')).toEqual([
      entry('readingDeleted', '2026-12-10'),
      { kind: 'waistDeleted', day: '2026-12-10', token: expect.any(String), addedOn: '2026-12-14' },
    ])
  })

  describe('goes by the check-in day, not by the date in Greenwich', () => {
    const zone = process.env.TZ
    afterEach(() => {
      vi.useRealTimers()
      if (zone === undefined) delete process.env.TZ
      else process.env.TZ = zone
    })

    it.each([
      // Japan is 9 hours ahead: at 08:00 it is still the day before in Greenwich.
      ['Asia/Tokyo', '2027-01-10T08:00:00', '2027-01-17T09:30:00'],
      ['Asia/Tokyo', '2027-01-10T23:30:00', '2027-01-18T03:59:00'],
      ['America/Los_Angeles', '2027-01-10T20:00:00', '2027-01-18T03:59:00'],
    ])('%s, added at %s: there at %s, gone from 04:00 on 18 January', async (timeZone, added, lastStart) => {
      process.env.TZ = timeZone
      vi.useFakeTimers({ toFake: ['Date'], now: new Date(added) })
      await addScoreChange(db, { kind: 'weightDeleted', day: '2027-01-10' })
      await expireScoreChanges(db, new Date(lastStart))
      expect(await kinds()).toEqual(['weightDeleted'])
      await expireScoreChanges(db, new Date('2027-01-18T04:00:00'))
      expect(await kinds()).toEqual([])
    })
  })

  it('without a list nothing is written', async () => {
    await on('2026-12-20')
    expect(await stored()).toBeNull()
  })
})

describe('a value that cannot be read', () => {
  const everything = ['readingArrived', 'readingDeleted', 'weightDeleted', 'waistDeleted', 'sleepCleared', 'checkInAnswered', 'weeklyAnswered'].map((kind) => ({ kind, day: '2000-01-01' }))

  it.each([
    ['no JSON', '[{"kind":'],
    ['no list', '{"kind":"weightDeleted"}'],
    ['an unknown kind', '[{"kind":"heightDeleted","day":"2026-12-10","token":"a"}]'],
    ['a day that is no date', '[{"kind":"weightDeleted","day":"yesterday","token":"a"}]'],
    ['no token', '[{"kind":"weightDeleted","day":"2026-12-10"}]'],
    ['an entry that is null', '[null]'],
  ])('counts as every kind of change on every day: %s', async (_, value) => {
    await store(value)
    expect(withoutToken(await readScoreChanges(db))).toEqual(everything)
  })

  it('keeps the entries that can be read', async () => {
    await store('[{"kind":"weightDeleted","day":"2026-12-10","token":"a"},7]')
    expect(withoutToken(await readScoreChanges(db))).toEqual([{ kind: 'weightDeleted', day: '2026-12-10' }, ...everything])
  })

  it('stays so when a change is added, and is over once the pass has cleared it', async () => {
    await store('broken')
    const seen = await readScoreChanges(db)
    await addScoreChange(db, { kind: 'waistDeleted', day: '2026-12-12' })
    expect(withoutToken(await readScoreChanges(db))).toEqual([...everything, { kind: 'waistDeleted', day: '2026-12-12' }])
    await clearScoreChanges(db, seen)
    expect(withoutToken(await readScoreChanges(db))).toEqual([{ kind: 'waistDeleted', day: '2026-12-12' }])
  })
})

describe('a deletion covers a day', () => {
  const deleted = (kind: ScoreChange['kind']): ScoreChange[] => [{ kind, day: '2026-12-10', token: 'a' }]

  it.each(['readingDeleted', 'weightDeleted', 'waistDeleted', 'sleepCleared'] as const)('from the day of the entry on: %s', (kind) => {
    expect(isDeletionOnDay(deleted(kind), '2026-12-09')).toBe(false)
    expect(isDeletionOnDay(deleted(kind), '2026-12-10')).toBe(true)
    expect(isDeletionOnDay(deleted(kind), '2026-12-11')).toBe(true)
  })

  it('a cleared night covers only the 7 days that count it', () => {
    expect(isDeletionOnDay(deleted('sleepCleared'), '2026-12-16')).toBe(true)
    expect(isDeletionOnDay(deleted('sleepCleared'), '2026-12-17')).toBe(false)
    expect(isDeletionOnDay(deleted('weightDeleted'), '2026-12-17')).toBe(true)
  })

  it('but a reading that arrived is no deletion, and an unreadable list proves none', async () => {
    expect(isDeletionOnDay(deleted('readingArrived'), '2026-12-11')).toBe(false)
    await store('broken')
    expect(isDeletionOnDay(await readScoreChanges(db), '2026-12-11')).toBe(false)
  })
})

// Design test 34.
it('goes with "Delete my health information", and clearing after it brings nothing back', async () => {
  expect(syncStateMarkClasses[scoreChangesKey]).toBe('health')
  await addScoreChange(db, { kind: 'weightDeleted', day: '2026-12-10' })
  await addScoreChange(db, { kind: 'readingDeleted', day: '2026-12-10' })
  const seen = await readScoreChanges(db)
  await eraseHealthData(db, { at: '2026-12-21T09:00:00.000Z', serverErasePending: false })
  expect(await stored()).toBeNull()
  await clearScoreChanges(db, seen.slice(0, 1))
  expect(await stored()).toBeNull()
})

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { defaultPullTables, syncTables } from './consts/syncTables'
import { reviewDayChoices, reviewDaysSyncTable, toReviewDaySyncRecord } from './reviewDays'
import { setupAnswerChoices, setupAnswersSyncTable, toSetupAnswerSyncRecord } from './setupAnswers'
import { fromWireRecord, toWireRecord } from './supabaseTransport'
import type { SyncRecord } from './types'

const metadata = { id: 'r-1', updatedAt: '2026-12-26T19:00:00.000Z', deleted: false, deviceId: 'device-1' }
const wireMetadata = { id: 'r-1', updated_at: '2026-12-26T19:00:00.000Z', deleted: false, device_id: 'device-1' }
const recordOf = (fields: Record<string, unknown>): SyncRecord => ({ ...metadata, ...fields }) as SyncRecord

const migration = readFileSync(
  fileURLToPath(new URL('../../../apps/backend/supabase/migrations/20270106100000_setup_answers_and_review_days.sql', import.meta.url)),
  'utf8',
)
const sqlList = (values: readonly string[]) => `(${values.map((value) => `'${value}'`).join(', ')})`

describe('setup_answers wire record (RF-210)', () => {
  it('is a synced table, pushed and pulled by default', () => {
    expect(syncTables).toContain(setupAnswersSyncTable)
    expect(defaultPullTables).toContain(setupAnswersSyncTable)
  })

  it('accepts the same questions and answers as the server', () => {
    for (const [question, answers] of Object.entries(setupAnswerChoices)) {
      expect(migration).toContain(`when '${question}' then answer in ${sqlList(answers)}`)
    }
  })

  it('maps to the server columns and back', () => {
    const record = toSetupAnswerSyncRecord(recordOf({ question: 'main_focus', answer: 'quitSmoking' }))
    const wire = toWireRecord(record as SyncRecord)
    expect(wire).toEqual({ ...wireMetadata, question: 'main_focus', answer: 'quitSmoking' })
    expect(toSetupAnswerSyncRecord(fromWireRecord({ ...wire, user_id: 'someone' }))).toEqual(record)
  })

  it.each([
    ['an unknown question', { question: 'why', answer: 'yes' }],
    ['an inherited property name as the question', { question: 'toString', answer: 'yes' }],
    ['no question', { answer: 'yes' }],
    ['an answer of the other question', { question: 'alcohol', answer: 'sleep' }],
    ['free text', { question: 'main_focus', answer: 'my back hurts' }],
    ['no answer', { question: 'alcohol', answer: null }],
  ])('drops a live row with %s', (_case, fields) => {
    expect(toSetupAnswerSyncRecord(recordOf(fields))).toBeNull()
  })

  it('returns a tombstone with its question and no answer', () => {
    expect(toSetupAnswerSyncRecord(recordOf({ deleted: true, question: 'alcohol', answer: 'yes' }))).toEqual({
      ...metadata,
      deleted: true,
      question: 'alcohol',
      answer: null,
    })
  })
})

describe('review_days wire record (RF-210)', () => {
  it('is a synced table, pushed and pulled by default', () => {
    expect(syncTables).toContain(reviewDaysSyncTable)
    expect(defaultPullTables).toContain(reviewDaysSyncTable)
  })

  it('accepts the same days as the server', () => {
    expect(migration).toContain(`check (day in ${sqlList(reviewDayChoices)})`)
  })

  it('maps to the server columns and back', () => {
    const record = toReviewDaySyncRecord(recordOf({ fromDay: '2026-12-28', day: 'mon' }))
    const wire = toWireRecord(record as SyncRecord)
    expect(wire).toEqual({ ...wireMetadata, from_day: '2026-12-28', day: 'mon' })
    expect(toReviewDaySyncRecord(fromWireRecord({ ...wire, user_id: 'someone' }))).toEqual(record)
  })

  it.each([
    ['a day the app does not offer', { fromDay: '2026-12-28', day: 'wed' }],
    ['no day', { fromDay: '2026-12-28', day: null }],
    ['no date', { day: 'mon' }],
    ['a date that does not exist', { fromDay: '2026-02-30', day: 'mon' }],
    ['a date in another form', { fromDay: '28/12/2026', day: 'mon' }],
  ])('drops a live row with %s', (_case, fields) => {
    expect(toReviewDaySyncRecord(recordOf(fields))).toBeNull()
  })

  it('returns a tombstone with its date and no day', () => {
    expect(toReviewDaySyncRecord(recordOf({ deleted: true, fromDay: '2026-12-28', day: 'mon' }))).toEqual({
      ...metadata,
      deleted: true,
      fromDay: '2026-12-28',
      day: null,
    })
  })
})

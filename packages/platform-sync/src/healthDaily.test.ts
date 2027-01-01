import { describe, expect, it } from 'vitest'
import { toHealthDailySyncRecord } from './healthDaily'

const meta = { id: 'a', updatedAt: 't', deleted: false, deviceId: null }
const wire = (fields: Record<string, unknown>) => toHealthDailySyncRecord({ ...meta, ...fields })

describe('toHealthDailySyncRecord', () => {
  it('keeps the weight columns and ignores the others', () => {
    expect(wire({ day: '2026-12-20', weightKg: 71.4, weightDeleted: null, steps: 6000 })).toEqual({ ...meta, day: '2026-12-20', weightKg: 71.4, weightDeleted: false })
    expect(wire({ day: '2026-12-20', steps: 6000 })).toEqual({ ...meta, day: '2026-12-20', weightKg: null, weightDeleted: false })
  })

  it('a deleted weight and a tombstone never carry a number', () => {
    expect(wire({ day: '2026-12-20', weightKg: 71.4, weightDeleted: true })).toMatchObject({ weightKg: null, weightDeleted: true })
    expect(wire({ day: '2026-12-20', weightKg: 71.4, weightDeleted: true, deleted: true })).toMatchObject({ weightKg: null, weightDeleted: false, deleted: true })
  })

  it('a wrong date: only a yes is kept, also without a number, and not on a deleted weight or a tombstone (RF-286)', () => {
    const wrong = { day: '2026-12-20', dateWasWrong: true }
    expect(wire({ ...wrong, weightKg: 71.4 })).toMatchObject({ weightKg: 71.4, dateWasWrong: true })
    expect(wire({ ...wrong, weightKg: null })).toMatchObject({ weightKg: null, dateWasWrong: true })
    for (const fields of [{ dateWasWrong: null }, { dateWasWrong: false }, { weightDeleted: true }, { deleted: true }]) expect(wire({ ...wrong, ...fields })).not.toHaveProperty('dateWasWrong')
  })

  it.each([{ day: '2026-02-30', weightKg: 70 }, { day: null, weightKg: 70 }, { day: '2026-12-20', weightKg: 19.9 }, { day: '2026-12-20', weightKg: '70' }])('drops %o', (fields) => {
    expect(wire(fields)).toBeNull()
  })
})

import { describe, expect, it } from 'vitest'
import { toHealthDailySyncRecord } from './healthDaily'
import type { SyncRecord } from './types'

const meta = { id: 'a', updatedAt: 't', deleted: false, deviceId: null }
const wire = (fields: Record<string, unknown>) => toHealthDailySyncRecord({ ...meta, ...fields } as SyncRecord)

describe('toHealthDailySyncRecord', () => {
  it('keeps the weight columns and ignores the others', () => {
    expect(wire({ day: '2026-12-20', weightKg: 71.4, weightDeleted: null, steps: 6000 })).toEqual({ ...meta, day: '2026-12-20', weightKg: 71.4, weightDeleted: false })
    expect(wire({ day: '2026-12-20', steps: 6000 })).toEqual({ ...meta, day: '2026-12-20', weightKg: null, weightDeleted: false })
  })

  it('a deleted weight and a tombstone never carry a number', () => {
    expect(wire({ day: '2026-12-20', weightKg: 71.4, weightDeleted: true })).toMatchObject({ weightKg: null, weightDeleted: true })
    expect(wire({ day: '2026-12-20', weightKg: 71.4, weightDeleted: true, deleted: true })).toMatchObject({ weightKg: null, weightDeleted: false, deleted: true })
  })

  it.each([{ day: '2026-02-30', weightKg: 70 }, { day: null, weightKg: 70 }, { day: '2026-12-20', weightKg: 19.9 }, { day: '2026-12-20', weightKg: '70' }])('drops %o', (fields) => {
    expect(wire(fields)).toBeNull()
  })
})

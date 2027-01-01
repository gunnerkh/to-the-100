/**
 * @jest-environment node
 */
// RF-22: the stores name a product event after a successful write, and never after a failed one.
import type { NewFocusDay } from '@tothe100/core-scoring'
import type { CheckInRepository, FocusDaysRepository, WeeklyAnswersRepository } from '@tothe100/platform-storage'
import { createCheckInStore } from './checkInStore'
import { createFocusDaysStore } from './focusDaysStore'
import { noCheckInSafeguards, noFocusDaysSafeguards, noWeeklyReviewSafeguards } from './noSafeguardsTestHarness'
import type { ProductEventName } from './sync'
import { createWeeklyReviewStore, type WeeklyReviewRepositories } from './weeklyReviewStore'

const now = () => new Date('2026-12-07T09:00:00.000Z')
const newId = () => 'id-1'

const recorder = () => {
  const events: ProductEventName[] = []
  return { events, onEvent: (name: ProductEventName) => void events.push(name) }
}

describe('check-in', () => {
  const repository = (fail = false) =>
    ({
      setDoneAt: async () => {
        if (fail) throw new Error('write failed')
      },
    }) as unknown as CheckInRepository

  it('checkin_completed when the day is marked done; nothing when Done is undone', async () => {
    const { events, onEvent } = recorder()
    const store = createCheckInStore(repository(), { ...noCheckInSafeguards, now, newId, onEvent })
    await store.setDoneAt('2026-12-07', now().toISOString())
    await store.setDoneAt('2026-12-07', null)
    expect(events).toEqual(['checkin_completed'])
  })

  it('nothing when the write fails', async () => {
    const { events, onEvent } = recorder()
    const store = createCheckInStore(repository(true), { ...noCheckInSafeguards, now, newId, onEvent })
    await expect(store.setDoneAt('2026-12-07', now().toISOString())).rejects.toThrow()
    expect(events).toEqual([])
  })
})

describe('weekly review', () => {
  const repositories = (fail = false) =>
    ({
      weeklyAnswers: {
        markCompleted: async () => {
          if (fail) throw new Error('write failed')
        },
      } as unknown as WeeklyAnswersRepository,
    }) as unknown as WeeklyReviewRepositories

  it('weekly_review_completed when the review is marked done', async () => {
    const { events, onEvent } = recorder()
    await createWeeklyReviewStore(repositories(), { ...noWeeklyReviewSafeguards, now, newId, onEvent }).markCompleted('2026-11-30')
    expect(events).toEqual(['weekly_review_completed'])
  })

  it('nothing when the write fails', async () => {
    const { events, onEvent } = recorder()
    await expect(createWeeklyReviewStore(repositories(true), { ...noWeeklyReviewSafeguards, now, newId, onEvent }).markCompleted('2026-11-30')).rejects.toThrow()
    expect(events).toEqual([])
  })
})

describe('focus days', () => {
  const repository = (fail = false) =>
    ({
      insertFocusDays: async (rows: readonly NewFocusDay[]) => {
        if (fail) throw new Error('write failed')
        return rows.map((row, index) => ({ ...row, id: `fd-${index}` }))
      },
    }) as unknown as Pick<FocusDaysRepository, 'listFocusDays' | 'insertFocusDays' | 'requireAgreement' | 'tombstoneFocusDays'>

  const rows = [{ day: '2026-12-07' }, { day: '2026-12-08' }] as unknown as NewFocusDay[]

  it('one focus_day_counted per counted day', async () => {
    const { events, onEvent } = recorder()
    await createFocusDaysStore(repository(), { ...noFocusDaysSafeguards, now, newId, onEvent }).insertFocusDays(rows)
    expect(events).toEqual(['focus_day_counted', 'focus_day_counted'])
  })

  it('nothing when the write fails', async () => {
    const { events, onEvent } = recorder()
    await expect(createFocusDaysStore(repository(true), { ...noFocusDaysSafeguards, now, newId, onEvent }).insertFocusDays(rows)).rejects.toThrow()
    expect(events).toEqual([])
  })
})

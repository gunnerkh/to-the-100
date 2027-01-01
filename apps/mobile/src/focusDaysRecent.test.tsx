import { act, render, waitFor } from '@testing-library/react-native'
import { AppState, type AppStateStatus } from 'react-native'
import { createFocusRepository, StorageError, type SqlDatabase } from '@tothe100/platform-storage'
import { createMemoryFocusDaysStore, type FocusDaysStore, type MemoryFocusDaysStore } from './focusDaysStore'
import { useFocusDays, useOptionalWeeklyReview, type FocusDaysContextValue } from './hooks'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { setUpWeeklyReview } from './weeklyReviewTestHarness'

// The provider's `recentDays` (weekly review 8.1, RF-112, Hirao): the counted days of the latest focus rows, read
// besides the counting week. A failed read leaves it empty and never blocks "Done today" or Undo.

const now = new Date(2026, 11, 2, 14, 0)
const thisWeek = '2026-11-30'
const lastWeek = '2026-11-23'
const tryNew = 'familyFriends.trySomething'

const seedFocus = async (db: SqlDatabase) => {
  let id = 0
  const options = { updatedAt: '2026-11-30T10:00:00.000Z', newId: () => `seed-${(id += 1)}` }
  const focus = createFocusRepository(db)
  await focus.saveFocus({ weekStart: lastWeek, pillar: 'familyFriends', action: tryNew, progressDays: 0, dismissedPillars: [] }, options)
  await focus.saveFocus({ weekStart: thisWeek, pillar: 'sleep', action: 'sleep.sameBedtime', progressDays: 0, dismissedPillars: [] }, options)
}

const onboarding = {
  tobacco: { ...emptyTobacco, status: 'never' as const, smokeAtHome: false },
  alcohol: 'noOrRarely' as const,
  profile: { birthYear: 1960, sex: 'female' as const, heightCm: 165, weightKg: 70, wheelchair: false, hideWeight: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' as const },
}

const lastWeekDone = { id: 'd-last', weekStart: lastWeek, day: '2026-11-24', action: tryNew, source: 'tap' as const, markedOn: '2026-11-24' }

const renderProvider = async (store: FocusDaysStore) => {
  const probe: { current: FocusDaysContextValue | null } = { current: null }
  const Probe = () => {
    probe.current = useFocusDays()
    return null
  }
  const harness = await setUpWeeklyReview({ now, onboarding, seed: seedFocus, focusDaysStore: store })
  await render(
    <harness.Providers>
      <Probe />
    </harness.Providers>,
  )
  const value = () => {
    if (!probe.current) throw new Error('provider not rendered')
    return probe.current
  }
  return value
}

// Reads of older weeks fail; the counting week's read works.
const failingHistory = (base: MemoryFocusDaysStore): FocusDaysStore => ({
  ...base,
  listFocusDays: (weekStart) => (weekStart === thisWeek ? base.listFocusDays(weekStart) : Promise.reject(new Error('read failed'))),
})

describe('FocusDaysProvider recentDays (8.1)', () => {
  afterEach(() => jest.restoreAllMocks())

  it('reads last week\'s counted days with this week\'s live ones, and is marked loaded', async () => {
    const value = await renderProvider(createMemoryFocusDaysStore([lastWeekDone]))
    await waitFor(() => expect(value().recentLoaded).toBe(true))
    expect(value().recentDays).toEqual([lastWeekDone])
    await act(() => value().mark('2026-12-02'))
    expect(value().recentDays.map((day) => day.day)).toEqual(['2026-11-24', '2026-12-02'])
  })

  describe('the review ends the focus, and the app stays open until the next day', () => {
    const openOnSunday = async (store: FocusDaysStore) => {
      const appListeners: ((state: AppStateStatus) => void)[] = []
      jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
        appListeners.push(listener)
        return { remove: () => undefined }
      })
      const sunday = new Date(2026, 11, 6, 15, 0)
      let time = sunday
      const probe: { focusDays?: FocusDaysContextValue; weekly?: ReturnType<typeof useOptionalWeeklyReview> } = {}
      const Probe = () => {
        probe.focusDays = useFocusDays()
        probe.weekly = useOptionalWeeklyReview()
        return null
      }
      const seed = (db: SqlDatabase) =>
        createFocusRepository(db)
          .saveFocus({ weekStart: thisWeek, pillar: 'familyFriends', action: tryNew, progressDays: 0, dismissedPillars: [] }, { updatedAt: 't', newId: () => 'focus' })
          .then(() => undefined)
      const harness = await setUpWeeklyReview({ now: sunday, onboarding, seed, focusDaysStore: store, services: { now: () => time } })
      await render(
        <harness.Providers>
          <Probe />
        </harness.Providers>,
      )
      await waitFor(() => expect(probe.focusDays).toMatchObject({ status: 'ready', recentLoaded: true }))
      const reviewAndNextDay = async () => {
        await act(async () => void (await probe.weekly?.saveWeek(thisWeek, null, probe.weekly.eraseCountNow())))
        time = new Date(2026, 11, 7, 9, 0)
        await act(async () => appListeners.forEach((listener) => listener('active')))
        // The focus has ended.
        await waitFor(() => expect(probe.focusDays?.days).toEqual([]))
      }
      return { probe, reviewAndNextDay, recent: () => probe.focusDays?.recentDays.map((day) => day.day) }
    }

    it.each([['marked', false], ['marked and undone', true]])('a day %s is still right', async (_name, isUndone) => {
      const { probe, reviewAndNextDay, recent } = await openOnSunday(createMemoryFocusDaysStore([]))
      await act(async () => void (await probe.focusDays?.mark('2026-12-06')))
      if (isUndone) await act(async () => void (await probe.focusDays?.undo('2026-12-06')))
      await reviewAndNextDay()
      expect(recent()).toEqual(isUndone ? [] : ['2026-12-06'])
    })

    it('a day counted on another phone that comes in after that is there too', async () => {
      const base = createMemoryFocusDaysStore([])
      const listeners = new Set<() => void>()
      const { reviewAndNextDay, recent } = await openOnSunday({
        ...base,
        onExternalChange: (listener) => {
          listeners.add(listener)
          return () => void listeners.delete(listener)
        },
      })
      await reviewAndNextDay()
      base.rows.push({ id: 'd-other', weekStart: thisWeek, day: '2026-12-06', action: tryNew, source: 'tap', markedOn: '2026-12-06' })
      await act(async () => listeners.forEach((listener) => listener()))
      await waitFor(() => expect(recent()).toEqual(['2026-12-06']))
      expect(listeners.size).toBe(1)
    })
  })

  it('a failed read of the older weeks: recentDays is empty, loaded, and "Done today" and Undo still work', async () => {
    const base = createMemoryFocusDaysStore([lastWeekDone])
    const value = await renderProvider(failingHistory(base))
    await waitFor(() => expect(value().status).toBe('ready'))
    await waitFor(() => expect(value().recentLoaded).toBe(true))
    expect(value().recentDays).toEqual([])

    await act(() => value().mark('2026-12-02'))
    expect(value().days.map((day) => day.day)).toEqual(['2026-12-02'])
    expect(base.rows.filter((row) => row.weekStart === thisWeek)).toHaveLength(1)
    // This week's own rows still come through, from the live days.
    expect(value().recentDays.map((day) => day.day)).toEqual(['2026-12-02'])

    await act(() => value().undo('2026-12-02'))
    expect(value().days).toEqual([])
    expect(base.rows.filter((row) => row.weekStart === thisWeek)).toEqual([])
    expect(value().recentDays).toEqual([])
  })

  it('`failReads` (every read fails): recentDays is empty and loaded, so a picker is never stuck on "Loading…"', async () => {
    const store = createMemoryFocusDaysStore([lastWeekDone])
    store.failReads = true
    const value = await renderProvider(store)
    await waitFor(() => expect(value().status).toBe('error'))
    await waitFor(() => expect(value().recentLoaded).toBe(true))
    expect(value().recentDays).toEqual([])
  })

  it('not loaded while the older weeks are still being read', async () => {
    const base = createMemoryFocusDaysStore([lastWeekDone])
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const value = await renderProvider({
      ...base,
      listFocusDays: async (weekStart) => {
        if (weekStart !== thisWeek) await gate
        return base.listFocusDays(weekStart)
      },
    })
    await waitFor(() => expect(value().status).toBe('ready'))
    expect(value().recentLoaded).toBe(false)
    expect(value().recentDays).toEqual([])
    await act(async () => release())
    await waitFor(() => expect(value().recentLoaded).toBe(true))
    expect(value().recentDays).toEqual([lastWeekDone])
  })
})

it('a day that is counted already, and the health agreement stopped counting: a second tap gets the reason, and Undo works (RF-250)', async () => {
  const store = createMemoryFocusDaysStore()
  const value = await renderProvider(store)
  await waitFor(() => expect(value().status).toBe('ready'))
  const day = '2026-12-02'
  await act(async () => void (await value().mark(day)))
  store.requireAgreement = async () => Promise.reject(new StorageError('healthConsentRequired', 'off', { refusedAs: 'healthOff' }))
  await act(async () => void (await expect(value().mark(day)).rejects.toMatchObject({ refusedAs: 'healthOff' })))
  expect(store.rows).toHaveLength(1)
  await act(async () => value().undo(day))
  expect(store.rows).toEqual([])
})

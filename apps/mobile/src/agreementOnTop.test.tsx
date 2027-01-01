import { act, fireEvent, screen } from '@testing-library/react-native'
import { createFocusRepository, type FocusInput, type SqlDatabase } from '@tothe100/platform-storage'
import { router, Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { AccessibilityInfo, Text } from 'react-native'
import FocusRoute from './app/focus'
import FocusPickerRoute from './app/focus-picker'
import { NotSavedToastHost } from './components'
import { storeHealthDecision } from './healthConsentTestHarness'
import { notSavedToast } from './notSavedToast'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { setUpWeeklyReview } from './weeklyReviewTestHarness'

// RF-250, part 4 (design README 7.1): another page on top while a focus or a focus day is refused. Only the database knows of the "no".

const wednesday = new Date(2026, 11, 2, 14, 0)
const onboarding = {
  tobacco: { ...emptyTobacco, status: 'never' as const, smokeAtHome: false },
  alcohol: 'noOrRarely' as const,
  profile: { birthYear: 1965, sex: 'male' as const, heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' as const },
}
const focusRow: FocusInput = { weekStart: '2026-11-30', pillar: 'activity', action: 'activity.walkAfterLunch', progressDays: 0, dismissedPillars: [] }
let ids = 0
const stamp = { updatedAt: '2026-11-30T10:00:00.000Z', newId: () => `seed-${(ids += 1)}` }
const withFocus = async (db: SqlDatabase) => void (await createFocusRepository(db).saveFocus(focusRow, stamp))

beforeEach(() => void jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined))
afterEach(async () => {
  await act(async () => notSavedToast.dismiss())
  jest.restoreAllMocks()
})

type Harness = Awaited<ReturnType<typeof setUpWeeklyReview>>
const sayNo = ({ db }: Harness) => storeHealthDecision(db, { granted: false, recordedAt: '2026-12-02T13:00:00.000Z' })
const stored = async ({ db }: Harness) => ({
  weeks: await db.getAll('SELECT week_start, social_days, strength_days, completed_at FROM weekly_answers WHERE deleted = 0'),
  focus: await db.getAll('SELECT week_start, action FROM focus WHERE deleted = 0'),
  days: await db.getAll('SELECT day FROM focus_days WHERE deleted = 0'),
})
// The next call waits until `finish`.
const hold = <Store extends object>(store: Store, method: keyof Store) => {
  let go: () => void = () => undefined
  const held = new Promise<void>((resolve) => (go = resolve))
  const original = store[method] as (...values: unknown[]) => Promise<unknown>
  store[method] = (async (...values: unknown[]) => (await held, original(...values))) as Store[keyof Store]
  return () => go()
}

describe('another page on top of a focus page while its save is refused', () => {
  const settle = async () => {
    for (let round = 0; round < 3; round += 1) await act(async () => void (await jest.advanceTimersByTimeAsync(200)))
  }
  const press = async (testID: string) => {
    await fireEvent.press(await screen.findByTestId(testID))
    await settle()
  }
  const go = async (move: () => void) => {
    await act(async () => move())
    await settle()
  }
  const open = async (url: string) => {
    const harness = await setUpWeeklyReview({ onboarding, now: wednesday, seed: withFocus })
    const view = await renderRouter(
      {
        _layout: () => (
          <harness.Providers>
            <Stack screenOptions={{ headerShown: false }} />
            <NotSavedToastHost />
          </harness.Providers>
        ),
        index: () => <Text>Home</Text>,
        other: () => <Text>Other</Text>,
        focus: FocusRoute,
        'focus-picker': FocusPickerRoute,
      },
      { initialUrl: '/' },
    )
    await settle()
    await go(() => router.push(url as '/focus'))
    return { harness, path: () => view.getPathname(), count: notSavedToast.count() }
  }
  const pick = async () => {
    await press('weeklyReview.focus.otherArea')
    await press('weeklyReview.areaPicker.area.familyFriends')
    await press('weeklyReview.focus.idea0')
  }
  const noToast = () => expect(screen.queryByTestId('notSaved.toast')).toBeNull()

  it('the focus page, "Done today": the page on top stays, and the message comes with the return', async () => {
    const { harness, path, count } = await open('/focus')
    const finish = hold(harness.focusDaysRepository, 'insertFocusDays')
    await press('focus.detail.doneToday')
    await go(() => router.push('/other' as '/focus'))
    await sayNo(harness)
    await go(finish)
    expect(path()).toBe('/other')
    noToast()
    await go(() => router.back())
    expect(path()).toBe('/')
    expect(screen.getByTestId('notSaved.toast')).toBeOnTheScreen()
    expect(notSavedToast.count()).toBe(count + 1)
    expect((await stored(harness)).days).toEqual([])
  })

  it('the focus page under the picker ("Change focus" right after "Done today"): the picker stays', async () => {
    const { harness, path, count } = await open('/focus')
    const finish = hold(harness.focusDaysRepository, 'insertFocusDays')
    await press('focus.detail.doneToday')
    await press('focus.detail.changeFocus')
    await sayNo(harness)
    await go(finish)
    expect(path()).toBe('/focus-picker')
    noToast()
    await press('weeklyReview.back')
    expect(path()).toBe('/')
    expect(notSavedToast.count()).toBe(count + 1)
  })

  it.each(['/focus-picker', '/focus-picker?mode=change'])('the picker (%s): the page on top stays, and the message comes with the return', async (url) => {
    const { harness, path, count } = await open(url)
    await pick()
    const before = await stored(harness)
    const finish = hold(harness.weeklyReviewStore, 'saveFocus')
    await press('weeklyReview.focus.save')
    await go(() => router.push('/other' as '/focus'))
    await sayNo(harness)
    await go(finish)
    expect(path()).toBe('/other')
    noToast()
    await go(() => router.back())
    expect(path()).toBe('/')
    expect(screen.getByTestId('notSaved.toast')).toBeOnTheScreen()
    expect(screen.queryByTestId('home.toast.focusSaved')).toBeNull()
    expect(notSavedToast.count()).toBe(count + 1)
    expect(await stored(harness)).toEqual(before)
  })

  it('the picker, X during the refused save: closed once, one toast', async () => {
    const { harness, path, count } = await open('/focus-picker')
    await pick()
    const finish = hold(harness.weeklyReviewStore, 'saveFocus')
    await press('weeklyReview.focus.save')
    await press('weeklyReview.close')
    await sayNo(harness)
    await go(finish)
    expect(path()).toBe('/')
    expect(notSavedToast.count()).toBe(count + 1)
  })

  it('both the focus page and the picker refused: one toast', async () => {
    const { harness, path, count } = await open('/focus')
    const finish = hold(harness.focusDaysRepository, 'insertFocusDays')
    await press('focus.detail.doneToday')
    await press('focus.detail.changeFocus')
    await pick()
    await sayNo(harness)
    await go(finish)
    await press('weeklyReview.focus.save')
    expect(path()).toBe('/')
    expect(notSavedToast.count()).toBe(count + 1)
  })

  it('the picker, X during a save that works: X does nothing, as Back', async () => {
    const { harness, path } = await open('/focus-picker?mode=change')
    await pick()
    const finish = hold(harness.weeklyReviewStore, 'saveFocus')
    await press('weeklyReview.focus.save')
    await press('weeklyReview.close')
    expect(path()).toBe('/focus-picker')
    await go(finish)
    expect(path()).toBe('/')
  })
})

import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { createFocusRepository, createWeeklyAnswersRepository, eraseHealthData, type SqlDatabase } from '@tothe100/platform-storage'
import { useState, type ReactElement } from 'react'
import { AccessibilityInfo, BackHandler } from 'react-native'
import { checkInRecord } from './checkInTestHarness'
import { AreaDetailScreen, CheckInSheet, NotSavedToastHost, WeeklyReviewScreen } from './components'
import { storeHealthDecision } from './healthConsentTestHarness'
import { useCheckIn } from './hooks'
import { notSavedToast } from './notSavedToast'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import type { ScreenId } from './weeklyReview'
import { setUpWeeklyReview, type WeeklyReviewSetup } from './weeklyReviewTestHarness'

// RF-250, part 4 (design README 7.1): "Save my week" with a health delete from another phone in between, one toast at a
// time, and what always works. Only the database knows of the "no".

const weekStart = '2026-11-23'
const wednesday = new Date(2026, 11, 2, 14, 0)
const onboarding = {
  tobacco: { ...emptyTobacco, status: 'never' as const, smokeAtHome: false },
  alcohol: 'noOrRarely' as const,
  profile: { birthYear: 1965, sex: 'male' as const, heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' as const },
}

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

const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 30)))
const press = async (testID: string) => {
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}
const show = async (page: ReactElement, setup: Partial<WeeklyReviewSetup>) => {
  const harness = await setUpWeeklyReview({ onboarding, ...setup })
  await render(
    <harness.Providers>
      {page}
      <NotSavedToastHost />
    </harness.Providers>,
  )
  return { ...harness, count: notSavedToast.count() }
}
const nextWeek = '2026-11-30'
const openReview = async (screens: ScreenId[], week = false, focus = false) => {
  const onClose = jest.fn()
  const harness = await show(<WeeklyReviewScreen mode="review" onClose={onClose} onNeedHelp={jest.fn()} onOpenQuitPlan={jest.fn()} onOpenScoreReason={jest.fn()} />, {
    seed: async (db) => {
      await db.run("INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('review', ?, 't')", [JSON.stringify({ plan: { weekStart, screens }, reached: { weekStart, screen: screens[1] } })])
      if (week) await db.run(`INSERT INTO weekly_answers (id, week_start, strength_days, updated_at) VALUES ('w', '${weekStart}', 2, 't')`)
      if (focus) await createFocusRepository(db).saveFocus({ weekStart: nextWeek, pillar: 'activity', action: 'activity.walkAfterLunch', progressDays: 0, dismissedPillars: [] }, { updatedAt: 't', newId: () => 'old' })
    },
  })
  return { ...harness, onClose }
}
// "Change answers" of a week that is done.
const openEdit = async (screens: ScreenId[]) => {
  const onClose = jest.fn()
  const harness = await show(<WeeklyReviewScreen mode="edit" onClose={onClose} onNeedHelp={jest.fn()} onOpenQuitPlan={jest.fn()} onOpenScoreReason={jest.fn()} />, {
    seed: async (db) => {
      await createWeeklyAnswersRepository(db).markCompleted(weekStart, '2026-11-29T14:00:00.000Z', { updatedAt: 't', newId: () => 'week' })
      await db.run("INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('review', ?, 't')", [JSON.stringify({ plan: { weekStart, screens } })])
    },
  })
  return { ...harness, onClose }
}
const erase = (db: SqlDatabase) => eraseHealthData(db, { at: '2026-11-29T14:00:00.000Z', serverErasePending: false })

describe('"Save my week" and all health information deleted on another phone', () => {
  it.each([
    ['before the tap', false],
    ['while it is being saved', true],
  ])('%s, with its "no": nothing is stored, and the review closes once with the reason', async (_name, isDuring) => {
    const app = await openReview(['week', 'focus'])
    await press('weeklyReview.focus.idea0')
    const finish = hold(app.weeklyReviewStore, 'markCompleted')
    const deleteAll = async () => {
      await erase(app.db)
      await sayNo(app)
    }
    if (!isDuring) await deleteAll()
    await press('weeklyReview.focus.save')
    if (isDuring) await deleteAll()
    await act(async () => finish())
    await settle()
    expect(app.onClose.mock.calls).toEqual([[null]])
    expect([notSavedToast.current(), notSavedToast.count()]).toEqual(['healthOff', app.count + 1])
    expect(await stored(app)).toEqual({ weeks: [], focus: [], days: [] })
  })

  it('and the agreement counts again: nothing of the old week is stored, and it is never called saved', async () => {
    const app = await openReview(['week', 'focus'])
    await press('weeklyReview.focus.idea0')
    await erase(app.db)
    await press('weeklyReview.focus.save')
    expect(app.onClose).not.toHaveBeenCalledWith('weekSaved')
    expect(notSavedToast.count()).toBe(app.count)
    expect(await stored(app)).toEqual({ weeks: [], focus: [], days: [] })
  })

  it('the focus deleted on another phone in between: the new one and the week are saved together', async () => {
    const app = await openReview(['week', 'focus'], false, true)
    await press('weeklyReview.focus.idea0')
    await app.db.run('UPDATE focus SET deleted = 1, pillar = NULL, action = NULL')
    expect(await app.db.getAll('SELECT week_start, deleted, action FROM focus')).toEqual([{ week_start: nextWeek, deleted: 1, action: null }])
    await press('weeklyReview.focus.save')
    expect(app.onClose.mock.calls).toEqual([['weekSaved']])
    const now = await stored(app)
    expect(now.weeks).toMatchObject([{ week_start: weekStart, completed_at: expect.any(String) }])
    expect(now.focus).toEqual([{ week_start: nextWeek, action: expect.any(String) }])
  })
})

it('X during "Save my week" that works: X does nothing, as Back', async () => {
  const app = await openReview(['week', 'focus'])
  await press('weeklyReview.focus.idea0')
  const finish = hold(app.weeklyReviewStore, 'markCompleted')
  await press('weeklyReview.focus.save')
  await press('weeklyReview.close')
  await act(async () => finish())
  await settle()
  expect(app.onClose.mock.calls).toEqual([['weekSaved']])
})

it('"Save my week" while an earlier answer is still being saved, and that one fails: the week is not called saved', async () => {
  const app = await openReview(['week', 'strength', 'focus'])
  await screen.findByTestId('weeklyReview.strength.days.increase')
  jest.spyOn(app.weeklyReviewStore, 'saveWeeklyAnswers').mockRejectedValue(new Error('disk full'))
  const finish = hold(app.weeklyReviewStore, 'saveWeeklyAnswers')
  await press('weeklyReview.strength.days.increase')
  await press('weeklyReview.continue')
  await press('weeklyReview.focus.idea0')
  await press('weeklyReview.focus.save')
  await act(async () => finish())
  await settle()
  expect(app.onClose).not.toHaveBeenCalled()
  expect(screen.getByTestId('weeklyReview.saveError')).toBeOnTheScreen()
  expect((await stored(app)).weeks).toEqual([])
})

describe('an answer that fails, and where the person is in the review is saved after it', () => {
  const lineIsShown = () => expect(screen.getByTestId('weeklyReview.saveError')).toBeOnTheScreen()
  const failOnce = (app: Harness) => jest.spyOn(app.weeklyReviewStore, 'saveWeeklyAnswers').mockRejectedValueOnce(new Error('disk full'))

  it('the line is still there on the next page, until an answer is saved', async () => {
    const app = await openReview(['week', 'strength', 'social', 'focus'])
    await screen.findByTestId('weeklyReview.strength.days.increase')
    failOnce(app)
    const saveState = jest.spyOn(app.weeklyReviewStore, 'saveState')
    await press('weeklyReview.strength.days.increase')
    saveState.mockClear()
    await press('weeklyReview.continue')
    await screen.findByTestId('weeklyReview.social')
    expect(saveState).toHaveBeenCalledTimes(1)
    lineIsShown()
    await press('weeklyReview.social.days.increase')
    expect(screen.queryByTestId('weeklyReview.saveError')).toBeNull()
  })

  it('"Change answers", with a skipped WHO-5 page at the end: Done stays, and the line says why', async () => {
    const { onClose, ...app } = await openEdit(['week', 'strength', 'who5.4', 'focus'])
    await screen.findByTestId('weeklyReview.strength.days.increase')
    failOnce(app)
    const saveState = jest.spyOn(app.weeklyReviewStore, 'saveState')
    await press('weeklyReview.strength.days.increase')
    await press('weeklyReview.continue')
    saveState.mockClear()
    await press('weeklyReview.skip')
    expect(saveState).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()
    lineIsShown()
  })

  it('only the place fails: the line goes once the place is saved', async () => {
    const app = await openReview(['week', 'strength', 'social', 'sitting', 'focus'])
    await screen.findByTestId('weeklyReview.strength.days.increase')
    jest.spyOn(app.weeklyReviewStore, 'saveState').mockRejectedValueOnce(new Error('disk full'))
    await press('weeklyReview.continue')
    lineIsShown()
    await press('weeklyReview.continue')
    expect(screen.queryByTestId('weeklyReview.saveError')).toBeNull()
  })
})

it('a purpose statement that fails, then Done: the review stays with its line', async () => {
  const { onClose, ...app } = await openEdit(['week', 'purpose.0', 'focus'])
  const option = (await screen.findAllByTestId(/^weeklyReview\.purpose\..*\.\d$/))[0]
  if (!option) throw new Error('no answer')
  jest.spyOn(app.weeklyReviewStore, 'saveState').mockRejectedValue(new Error('disk full'))
  await fireEvent.press(option)
  await act(async () => new Promise((resolve) => setTimeout(resolve, 600)))
  expect(onClose).not.toHaveBeenCalled()
  expect(screen.getByTestId('weeklyReview.saveError')).toBeOnTheScreen()
})

const states: readonly [string, (app: Harness) => Promise<unknown>][] = [
  ['"no"', sayNo],
  ['never answered', ({ db }) => db.run('DELETE FROM consents')],
]
it.each(states)('"Clear" in the review works (%s), without a message', async (_name, change) => {
  const app = await openReview(['week', 'strength', 'focus'], true)
  await screen.findByTestId('weeklyReview.strength.days.clear')
  await change(app)
  await press('weeklyReview.strength.days.clear')
  expect((await stored(app)).weeks).toMatchObject([{ strength_days: null }])
  expect(app.onClose).not.toHaveBeenCalled()
  expect(notSavedToast.count()).toBe(app.count)
  expect(screen.queryByTestId('weeklyReview.saveError')).toBeNull()
})

it('a refused "Make it my focus", then a saved one: only the last toast is there', async () => {
  const app = await show(<AreaDetailScreen pillar="familyFriends" onBack={jest.fn()} onOpen={jest.fn()} />, { now: wednesday })
  await screen.findByTestId('area.detail.nextStep.makeFocus')
  await sayNo(app)
  await press('area.detail.nextStep.makeFocus')
  expect(screen.getByTestId('notSaved.toast')).toBeOnTheScreen()
  await storeHealthDecision(app.db, { recordedAt: '2026-12-02T13:30:00.000Z' })
  await press('area.detail.nextStep.makeFocus')
  expect(screen.getByTestId('home.toast.focusSaved')).toBeOnTheScreen()
  expect(screen.queryByTestId('notSaved.toast')).toBeNull()
  await act(async () => notSavedToast.show('healthOff'))
  expect(screen.getByTestId('notSaved.toast')).toBeOnTheScreen()
  expect(screen.queryByTestId('home.toast.focusSaved')).toBeNull()
})

describe('the weekly question in the check-in', () => {
  const openCheckIn = async (doneAt: string | null) => {
    const seen: { toast: string | null; close: () => void } = { toast: null, close: () => undefined }
    const Page = () => {
      const [isOpen, setOpen] = useState(true)
      seen.toast = useCheckIn().toast
      seen.close = () => setOpen(false)
      return isOpen ? <CheckInSheet onClose={() => setOpen(false)} onFinished={() => setOpen(false)} onNeedHelp={jest.fn()} /> : null
    }
    const app = await show(<Page />, { now: new Date(2026, 10, 30, 15, 0), records: [checkInRecord('2026-11-30', { mood: 4, doneAt })] })
    await screen.findByTestId('checkIn.catchUp.days')
    return { app, seen }
  }

  it('a typed number and Android Back: the toast comes on the next page', async () => {
    const listeners: (() => unknown)[] = []
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, listener) => {
      listeners.push(listener as () => unknown)
      return { remove: () => void listeners.splice(listeners.indexOf(listener as () => unknown), 1) }
    })
    const { app, seen } = await openCheckIn(null)
    await fireEvent.press(screen.getByTestId('checkIn.catchUp.days.value'))
    await fireEvent.changeText(screen.getByTestId('checkIn.catchUp.days.input'), '5')
    await sayNo(app)
    await act(async () => {
      ;[...listeners].reverse().some((listener) => listener() === true)
      // The system closes it.
      seen.close()
    })
    await settle()
    expect([notSavedToast.current(), notSavedToast.count()]).toEqual(['healthOff', app.count + 1])
    expect((await stored(app)).weeks).toEqual([])
  })

  it('a refused tap, then Done on a day done before, with nothing else changed: no "Changes saved."', async () => {
    const { app, seen } = await openCheckIn('2026-11-30T10:00:00.000Z')
    await sayNo(app)
    await press('checkIn.catchUp.days.increase')
    expect(screen.getByTestId('notSaved.line')).toBeOnTheScreen()
    await press('checkIn.footer.done')
    expect(seen.toast).toBeNull()
  })

  it('the same, and a saved mood after it: "Changes saved."', async () => {
    const { app, seen } = await openCheckIn('2026-11-30T10:00:00.000Z')
    await sayNo(app)
    await press('checkIn.catchUp.days.increase')
    await press('checkIn.mood.answer.5')
    await press('checkIn.footer.done')
    expect(seen.toast).toBe('changesSaved')
  })
})

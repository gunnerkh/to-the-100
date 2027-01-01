import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { createFocusDaysRepository, createFocusRepository, type FocusInput, type SqlDatabase } from '@tothe100/platform-storage'
import type { ReactElement } from 'react'
import { AccessibilityInfo } from 'react-native'
import { checkInRecord } from './checkInTestHarness'
import { AreaDetailScreen, CheckInSheet, FocusDetailScreen, FocusPickerScreen, NotSavedToastHost, WeeklyReviewScreen } from './components'
import { storeHealthDecision } from './healthConsentTestHarness'
import { useCheckIn } from './hooks'
import { notSavedToast } from './notSavedToast'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import type { ScreenId } from './weeklyReview'
import { reviewSunday, setUpWeeklyReview, type WeeklyReviewSetup } from './weeklyReviewTestHarness'

// RF-250, part 4: the health agreement stops counting between the tap and the save, in the weekly review, the check-in's weekly
// question and everywhere a focus or a focus day is saved. Only the database knows of it, as when another phone's "no" has just
// been downloaded (design README 7.1).

const weekStart = '2026-11-23'
const wednesday = new Date(2026, 11, 2, 14, 0)
const onboarding = {
  tobacco: { ...emptyTobacco, status: 'never' as const, smokeAtHome: false },
  alcohol: 'noOrRarely' as const,
  profile: { birthYear: 1965, sex: 'male' as const, heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' as const },
}
const focusRow = (week = '2026-11-30'): FocusInput => ({ weekStart: week, pillar: 'activity', action: 'activity.walkAfterLunch', progressDays: 0, dismissedPillars: [] })
let ids = 0
const stamp = { updatedAt: '2026-11-30T10:00:00.000Z', newId: () => `seed-${(ids += 1)}` }
const reviewAt = (screens: ScreenId[]) => async (db: SqlDatabase) => {
  await db.run("INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('review', ?, 't')", [JSON.stringify({ plan: { weekStart, screens }, reached: { weekStart, screen: screens[1] } })])
}

let announce: jest.SpyInstance
beforeEach(() => {
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
  announce.mockClear()
})
afterEach(async () => {
  await act(async () => notSavedToast.dismiss())
  jest.restoreAllMocks()
})

// Every write that was started is done after this.
const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 30)))
const press = async (testID: string) => {
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}
const isHandler = (value: unknown): value is (event: object) => void => typeof value === 'function'
// All in the same moment, before anything is saved or drawn again.
const pressTogether = async (testIDs: readonly string[]) => {
  const handlers = testIDs.map((testID) => {
    const onClick: unknown = screen.getByTestId(testID).props.onClick
    if (!isHandler(onClick)) throw new Error(`${testID} has no handler`)
    return onClick
  })
  await act(async () => handlers.forEach((onClick) => onClick({ nativeEvent: {}, stopPropagation: () => undefined, persist: () => undefined })))
  await settle()
}
type Setup = Partial<WeeklyReviewSetup>
const open = async (page: ReactElement, setup: Setup = {}) => {
  const harness = await setUpWeeklyReview({ onboarding, ...setup })
  await render(
    <harness.Providers>
      {page}
      <NotSavedToastHost />
    </harness.Providers>,
  )
  const stored = async () => ({
    weeks: await harness.db.getAll('SELECT week_start, social_days, strength_days, completed_at FROM weekly_answers'),
    focus: await harness.db.getAll('SELECT week_start, action FROM focus WHERE deleted = 0'),
    days: await harness.db.getAll('SELECT day FROM focus_days WHERE deleted = 0'),
    typicalDay: await harness.repositories.state.getTypicalDay(),
  })
  return { ...harness, stored, count: notSavedToast.count(), sayNo: () => storeHealthDecision(harness.db, { granted: false, recordedAt: '2026-12-02T13:00:00.000Z' }) }
}
const expectRefusedOnce = (count: number) => {
  expect([notSavedToast.current(), notSavedToast.count() - count]).toEqual(['healthOff', 1])
  expect(screen.queryByText(/[Tt]ry again/)).toBeNull()
  expect(screen.queryByTestId('home.toast.focusSaved')).toBeNull()
}

describe('the weekly review closes once, with the toast', () => {
  const openReview = async (screens: ScreenId[], mode: 'review' | 'edit' = 'review') => {
    const onClose = jest.fn()
    const app = await open(<WeeklyReviewScreen mode={mode} onClose={onClose} onNeedHelp={jest.fn()} onOpenQuitPlan={jest.fn()} onOpenScoreReason={jest.fn()} />, { seed: reviewAt(screens) })
    return { ...app, onClose }
  }

  it.each<[string, ScreenId[], string[]]>([
    ['the strength days', ['week', 'strength', 'focus'], ['weeklyReview.strength.days.increase']],
    ['several quick taps', ['week', 'strength', 'focus'], ['weeklyReview.strength.days.increase', 'weeklyReview.strength.days.increase']],
    ['the typical day', ['week', 'typicalDay', 'focus'], ['weeklyReview.typicalDay.option.mostlySitting']],
    ['"Save my week"', ['week', 'focus'], ['weeklyReview.focus.save']],
  ])('%s', async (_name, screens, taps) => {
    const app = await openReview(screens)
    for (const tap of taps) await screen.findByTestId(tap)
    const before = await app.stored()
    await app.sayNo()
    await pressTogether(taps)
    await waitFor(() => expect(app.onClose.mock.calls).toEqual([[null]]))
    expectRefusedOnce(app.count)
    expect(await app.stored()).toEqual(before)
  })

  it('"Save my week" tapped twice saves and closes once', async () => {
    const app = await openReview(['week', 'focus'])
    await screen.findByTestId('weeklyReview.focus.save')
    const write = jest.spyOn(app.weeklyReviewStore, 'markCompleted')
    await pressTogether(['weeklyReview.focus.save', 'weeklyReview.focus.save'])
    expect(app.onClose.mock.calls).toEqual([['weekSaved']])
    expect(write).toHaveBeenCalledTimes(1)
  })
})

describe("the check-in's weekly question", () => {
  const seen: { toast: string | null } = { toast: null }
  const ToastProbe = () => {
    seen.toast = useCheckIn().toast
    return null
  }
  const openCheckIn = async (doneAt: string | null = null) => {
    const props = { onClose: jest.fn(), onFinished: jest.fn() }
    const page = (
      <>
        <CheckInSheet {...props} onNeedHelp={jest.fn()} />
        <ToastProbe />
      </>
    )
    const app = await open(page, { now: new Date(2026, 10, 30, 15, 0), records: [checkInRecord('2026-11-30', { mood: 4, doneAt })] })
    await screen.findByTestId('checkIn.catchUp.days')
    return { ...app, ...props, closed: () => props.onClose.mock.calls.length + props.onFinished.mock.calls.length, sayNo: () => storeHealthDecision(app.db, { granted: false, recordedAt: '2026-11-30T14:00:00.000Z' }) }
  }
  const type = async () => {
    await fireEvent.press(screen.getByTestId('checkIn.catchUp.days.value'))
    await fireEvent.changeText(screen.getByTestId('checkIn.catchUp.days.input'), '5')
  }

  it('a tap: the line above Done until the next answer, and no toast', async () => {
    const app = await openCheckIn()
    await app.sayNo()
    await press('checkIn.catchUp.days.increase')
    expect(screen.getByTestId('notSaved.line')).toHaveTextContent(/That wasn't saved, because health information is off\.$/)
    expect(screen.queryByTestId('checkIn.footer.saveError')).toBeNull()
    expect(notSavedToast.current()).toBeNull()
    expect((await app.stored()).weeks).toEqual([])
    await press('checkIn.mood.answer.5')
    expect(screen.queryByTestId('notSaved.line')).toBeNull()
  })

  it.each(['checkIn.footer.done', 'checkIn.sheet.close'])('a typed number, saved by leaving (%s): the check-in closes, and the toast says it', async (button) => {
    const app = await openCheckIn()
    await type()
    await app.sayNo()
    await press(button)
    await waitFor(() => expect(app.closed()).toBe(1))
    expectRefusedOnce(app.count)
    expect(screen.queryByTestId('notSaved.line')).toBeNull()
    expect((await app.stored()).weeks).toEqual([])
  })

  describe('Done on a day that was done before', () => {
    it.each([
      ['all is saved: "Changes saved."', false, 'changesSaved'],
      ['the typed number is refused: only the reason', true, null],
    ])('%s', async (_name, isRefused, toast) => {
      const app = await openCheckIn('2026-11-30T10:00:00.000Z')
      await type()
      if (isRefused) await app.sayNo()
      await press('checkIn.footer.done')
      await waitFor(() => expect(app.onClose).toHaveBeenCalledTimes(1))
      expect(seen.toast).toBe(toast)
      expect(notSavedToast.current()).toBe(isRefused ? 'healthOff' : null)
    })

    it.each(['checkIn.footer.done', 'checkIn.sheet.close'])('the typed number is refused and Done itself fails: the reason comes with the next %s', async (button) => {
      const app = await openCheckIn('2026-11-30T10:00:00.000Z')
      await type()
      await app.sayNo()
      jest.spyOn(app.checkInStore, 'setDoneAt').mockRejectedValueOnce(new Error('disk full'))
      await press('checkIn.footer.done')
      expect(screen.getByTestId('checkIn.footer.saveError')).toBeOnTheScreen()
      expect(app.onClose).not.toHaveBeenCalled()
      await press(button)
      expect(app.onClose).toHaveBeenCalledTimes(1)
      expect([notSavedToast.current(), notSavedToast.count() - app.count]).toEqual(['healthOff', 1])
      expect(seen.toast).toBeNull()
    })
  })
})

describe('a focus', () => {
  const pick = async () => {
    await press('weeklyReview.focus.otherArea')
    await press('weeklyReview.areaPicker.area.familyFriends')
    await press('weeklyReview.focus.idea0')
  }

  it.each(['choose', 'change'] as const)('the picker (%s) closes with the toast, and keeps the old focus', async (mode) => {
    const onClose = jest.fn()
    const app = await open(<FocusPickerScreen mode={mode} onClose={onClose} />, { now: wednesday, seed: async (db) => void (await createFocusRepository(db).saveFocus(focusRow(), stamp)) })
    await pick()
    const before = await app.stored()
    await app.sayNo()
    await press('weeklyReview.focus.save')
    expect(onClose.mock.calls).toEqual([[false]])
    expectRefusedOnce(app.count)
    expect(await app.stored()).toEqual(before)
  })

  it('the picker: two quick taps save once, and Back during the save does nothing', async () => {
    const onClose = jest.fn()
    const app = await open(<FocusPickerScreen onClose={onClose} />, { now: wednesday, seed: async (db) => void (await createFocusRepository(db).saveFocus(focusRow(), stamp)) })
    await pick()
    const { saveFocus } = app.weeklyReviewStore
    let write: () => void = () => undefined
    const held = new Promise<void>((resolve) => (write = resolve))
    const save = jest.spyOn(app.weeklyReviewStore, 'saveFocus').mockImplementation(async (...focus) => (await held, saveFocus(...focus)))
    await press('weeklyReview.focus.save')
    await press('weeklyReview.focus.save')
    await press('weeklyReview.back')
    expect(onClose).not.toHaveBeenCalled()
    await act(async () => write())
    await settle()
    expect(save).toHaveBeenCalledTimes(1)
    expect(onClose.mock.calls).toEqual([[true]])
  })

  it.each([
    ['none yet', reviewSunday, []],
    ['after "Change focus?"', wednesday, [focusRow()]],
  ])('"Make it my focus" on the area page, %s: the toast, and the card stays as it was', async (_name, now, rows) => {
    const app = await open(<AreaDetailScreen pillar="familyFriends" onBack={jest.fn()} onOpen={jest.fn()} />, {
      now,
      seed: async (db) => {
        for (const row of rows) await createFocusRepository(db).saveFocus(row, stamp)
      },
    })
    await screen.findByTestId('area.detail.nextStep.makeFocus')
    const before = await app.stored()
    await app.sayNo()
    await press('area.detail.nextStep.makeFocus')
    if (rows.length > 0) await press('area.changeFocus.confirm')
    expectRefusedOnce(app.count)
    expect(screen.getByTestId('area.detail.nextStep.makeFocus')).toBeOnTheScreen()
    expect(await app.stored()).toEqual(before)
  })
})

it.each([
  ['"Make it my focus"', [], 'area.detail.nextStep.makeFocus'],
  ['"Change focus?"', [focusRow()], 'area.changeFocus.confirm'],
])('%s tapped twice saves once', async (_name, rows, button) => {
  const app = await open(<AreaDetailScreen pillar="familyFriends" onBack={jest.fn()} onOpen={jest.fn()} />, {
    now: wednesday,
    seed: async (db) => {
      for (const row of rows) await createFocusRepository(db).saveFocus(row, stamp)
    },
  })
  await screen.findByTestId('area.detail.nextStep.makeFocus')
  if (rows.length > 0) await press('area.detail.nextStep.makeFocus')
  const save = jest.spyOn(app.weeklyReviewStore, 'saveFocus')
  await pressTogether([button, button])
  expect(save).toHaveBeenCalledTimes(1)
})

describe('the focus page', () => {
  const openDetail = async (now: Date, tapped: string[] = []) => {
    const props = { onBack: jest.fn(), onChange: jest.fn(), onChoose: jest.fn(), onClose: jest.fn() }
    const app = await open(<FocusDetailScreen {...props} />, {
      now,
      seed: async (db) => {
        await createFocusRepository(db).saveFocus(focusRow(), stamp)
        await createFocusDaysRepository(db).insertFocusDays(tapped.map((day) => ({ weekStart: '2026-11-30', day, action: 'activity.walkAfterLunch', source: 'tap' as const, markedOn: day })), stamp)
      },
    })
    return { ...app, ...props }
  }

  it.each([
    ['Done today', wednesday, ['focus.detail.doneToday']],
    ['Done yesterday', new Date(2026, 11, 2, 9, 0), ['focus.detail.doneYesterday']],
    ['both, one after the other', new Date(2026, 11, 2, 9, 0), ['focus.detail.doneToday', 'focus.detail.doneYesterday']],
  ])('%s: closes with one toast, and nothing is counted or read out as counted', async (_name, now, buttons) => {
    const app = await openDetail(now)
    for (const button of buttons) await screen.findByTestId(button)
    await app.sayNo()
    await pressTogether(buttons)
    expect(app.onClose).toHaveBeenCalledTimes(1)
    expectRefusedOnce(app.count)
    expect(screen.queryByTestId('focus.detail.state.countedToday')).toBeNull()
    expect(announce).not.toHaveBeenCalledWith(expect.stringMatching(/^Counted/))
    expect((await app.stored()).days).toEqual([])
  })

  it('Undo works without the agreement', async () => {
    const app = await openDetail(wednesday, ['2026-12-02'])
    await screen.findByTestId('focus.detail.undoToday')
    await app.sayNo()
    await press('focus.detail.undoToday')
    expect((await app.stored()).days).toEqual([])
    expect(app.onClose).not.toHaveBeenCalled()
    expect(notSavedToast.current()).toBeNull()
  })
})

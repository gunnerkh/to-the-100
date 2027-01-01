import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import { eraseHealthData } from '@tothe100/platform-storage'
import { AccessibilityInfo, AppState, BackHandler, ScrollView, type AppStateStatus } from 'react-native'
import { checkInRecord } from './checkInTestHarness'
import { CheckInSheet, WeeklyReviewScreen } from './components'
import { storeHealthDecision } from './healthConsentTestHarness'
import { notSavedToast } from './notSavedToast'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { setUpWeeklyReview, type WeeklyReviewSetup } from './weeklyReviewTestHarness'
import type { ScreenId } from './weeklyReview'

// The test renderer has no native views, so here findNodeHandle answers whether there is a view to give focus to.
jest.mock('react-native', () =>
  Object.setPrototypeOf({ findNodeHandle: (instance: unknown) => (instance ? 1 : null) }, jest.requireActual('react-native')),
)

// RF-168: a number still being typed is saved by every button that leaves the screen, and dropped by Skip, "Clear" and
// "Same as last week" (weekly review 5.7).

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))

const weekStart = '2026-11-23'
const lastWeekStart = '2026-11-16'
const mondayAfter = new Date(2026, 10, 30, 15, 0)

// Android asks the newest listener first and stops at the first `true`. Without one, the system closes the screen.
type BackListener = Parameters<typeof BackHandler.addEventListener>[1]
const backEvent = {} as Parameters<BackListener>[0]
let backListeners: BackListener[] = []
const pressAndroidBack = async () => {
  await act(async () => {
    [...backListeners].reverse().some((listener) => listener(backEvent) === true)
  })
}

let appStateListeners: ((state: AppStateStatus) => void)[] = []
const setAppState = (...states: AppStateStatus[]) =>
  act(async () => states.forEach((state) => [...appStateListeners].forEach((listener) => listener(state))))

beforeEach(() => {
  mockFontScale = 1
  appStateListeners = []
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    const added = listener as (state: AppStateStatus) => void
    appStateListeners.push(added)
    return {
      remove: () => {
        appStateListeners = appStateListeners.filter((other) => other !== added)
      },
    }
  })
  backListeners = []
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, listener) => {
    backListeners.push(listener)
    return {
      remove: () => {
        backListeners = backListeners.filter((other) => other !== listener)
      },
    }
  })
})
afterEach(() => {
  jest.restoreAllMocks()
})

type Row = Record<string, number | string>
type Seed = { screens?: ScreenId[]; week?: Row; lastWeek?: Row; hideWeight?: boolean; healthWeightKg?: number }

const setUp = ({ screens, week, lastWeek, hideWeight = false, healthWeightKg }: Seed, extra: Partial<WeeklyReviewSetup> = {}) =>
  setUpWeeklyReview({
    onboarding: {
      tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
      alcohol: 'noOrRarely',
      profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair: false, hideWeight },
      baseline: { ...emptyBaseline, closePeople: '3-5' },
    },
    seed: async (db) => {
      await db.run("INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('typicalDay', 'mostlySitting', 't')")
      if (screens) {
        const state = { plan: { weekStart, screens }, reached: { weekStart, screen: screens[1] } }
        await db.run("INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('review', ?, 't')", [JSON.stringify(state)])
      }
      if (healthWeightKg !== undefined) await db.run("INSERT INTO health_daily (id, day, weight_kg, updated_at) VALUES ('h-1', '2026-11-28', ?, 't')", [healthWeightKg])
      for (const [start, answers] of [[weekStart, week], [lastWeekStart, lastWeek]] as const) {
        if (!answers) continue
        const columns = Object.keys(answers)
        await db.run(
          `INSERT INTO weekly_answers (id, week_start, updated_at, ${columns.join(', ')}) VALUES (?, ?, 't'${', ?'.repeat(columns.length)})`,
          [start, start, ...Object.values(answers)],
        )
      }
    },
    ...extra,
  })

type Harness = Awaited<ReturnType<typeof setUp>>

const renderReview = async (seed: Seed, mode: 'review' | 'edit' = 'review') => {
  const harness = await setUp(seed)
  const onClose = jest.fn()
  await render(
    <harness.Providers>
      <WeeklyReviewScreen mode={mode} onClose={onClose} onNeedHelp={jest.fn()} onOpenQuitPlan={jest.fn()} onOpenPaywall={jest.fn()} onOpenScoreReason={jest.fn()} />
    </harness.Providers>,
  )
  return { ...harness, onClose }
}

const renderCheckIn = async (seed: Seed = {}) => {
  const harness = await setUp(seed, { now: mondayAfter, records: [checkInRecord('2026-11-30', { mood: 4 })] })
  const onClose = jest.fn()
  await render(
    <harness.Providers>
      {/* Close, or Done to the finished screen: both leave the check-in. */}
      <CheckInSheet onClose={onClose} onFinished={onClose} onNeedHelp={jest.fn()} />
    </harness.Providers>,
  )
  return { ...harness, onClose }
}

const press = (testID: string) => fireEvent.press(screen.getByTestId(testID))

const typeIn = async (testID: string, text: string) => {
  await fireEvent.press(await screen.findByTestId(`${testID}.value`))
  await fireEvent.changeText(screen.getByTestId(`${testID}.input`), text)
}

// Every write that was started is done after this.
const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
const loadWeek = async (harness: Harness) => {
  await settle()
  return harness.repositories.weeklyAnswers.loadWeek(weekStart)
}
const loadMeasures = async (harness: Harness) => {
  await settle()
  return (await harness.repositories.periodicAnswers.listAnswers('2026-01-01')).map(({ answerType, value }) => ({ answerType, value }))
}

const social = 'weeklyReview.social.days'
const socialScreens: ScreenId[] = ['week', 'social', 'strength', 'focus']

const leaveReview = [
  { name: 'Continue', mode: 'review', leave: () => press('weeklyReview.continue') },
  { name: 'Close', mode: 'review', leave: () => press('weeklyReview.close') },
  { name: 'Back', mode: 'review', leave: () => press('weeklyReview.back') },
  { name: 'Android Back', mode: 'review', leave: pressAndroidBack },
] as const

describe('leaving the weekly review while typing', () => {
  it.each(leaveReview)('$name saves the typed number', async ({ leave }) => {
    const harness = await renderReview({ screens: socialScreens })
    await typeIn(social, '5')
    await leave()
    expect(await loadWeek(harness)).toMatchObject({ socialDays: 5 })
  })

  it.each(leaveReview)('$name does not save a number that is not allowed; the earlier 3 stays', async ({ leave }) => {
    const harness = await renderReview({ screens: socialScreens, week: { social_days: 3 } })
    await typeIn(social, '40')
    await leave()
    expect(await loadWeek(harness)).toMatchObject({ socialDays: 3 })
  })

  it('without an earlier answer, a number that is not allowed leaves the question unanswered', async () => {
    const harness = await renderReview({ screens: socialScreens })
    await typeIn(social, '40')
    await press('weeklyReview.continue')
    expect(await loadWeek(harness)).toBeNull()
  })

  it('"Done" in "Change answers" saves the typed number', async () => {
    const harness = await renderReview({ screens: ['week', 'social', 'focus'], week: { social_days: 3, call_share: 0.5, completed_at: '2026-11-29T05:00:00.000Z' } }, 'edit')
    await typeIn(social, '5')
    await press('weeklyReview.edit.done')
    expect(await loadWeek(harness)).toMatchObject({ socialDays: 5 })
    expect(harness.onClose).toHaveBeenCalledWith('changesSaved')
  })

  it('checks the limits before rounding: 6.7 hours is 6.5, and 16.2 hours is not saved', async () => {
    const harness = await renderReview({ screens: ['week', 'sitting', 'focus'] })
    await typeIn('weeklyReview.sitting.sitting', '6,7')
    await typeIn('weeklyReview.sitting.tv', '16.2')
    await press('weeklyReview.close')
    expect(await loadWeek(harness)).toMatchObject({ sittingHours: 6.5, tvHours: null })
  })

  it('saves both open fields of one screen', async () => {
    const harness = await renderReview({ screens: ['week', 'sitting', 'focus'] })
    await typeIn('weeklyReview.sitting.sitting', '6')
    await typeIn('weeklyReview.sitting.tv', '2')
    await press('weeklyReview.continue')
    expect(await loadWeek(harness)).toMatchObject({ sittingHours: 6, tvHours: 2 })
  })

  it('at large text, Continue saves the typed sitting hours and still asks the TV question it has not shown', async () => {
    mockFontScale = 2
    const harness = await renderReview({ screens: ['week', 'sitting', 'focus'] })
    await typeIn('weeklyReview.sitting.sitting', '6')
    expect(screen.queryByTestId('weeklyReview.sitting.tv')).toBeNull()
    await press('weeklyReview.continue')
    expect(await loadWeek(harness)).toMatchObject({ sittingHours: 6, tvHours: null })
    expect(screen.getByTestId('weeklyReview.sitting.tv')).toBeTruthy()
    expect(screen.queryByTestId('weeklyReview.sitting.sitting')).toBeNull()
  })
})

describe('Continue with a typed number of social days', () => {
  const followUp = `${social.replace('.days', '')}.answer.half`
  const scrollMock = Object.getPrototypeOf(ScrollView.prototype) as { scrollTo: jest.Mock; scrollToEnd: jest.Mock; measureInWindow: jest.Mock; getInnerViewRef: () => unknown }
  const { scrollTo, scrollToEnd } = scrollMock
  // Jest lays nothing out: the page shows 0 to 500, and only the follow-up's question and the page have a place.
  type Answer = (x: number, y: number, width: number, height: number) => void
  const placeFollowUp = (top: number) => {
    jest.spyOn(scrollMock, 'measureInWindow').mockImplementation(function measure(this: { props: { testID?: string; children?: unknown } }, answer: Answer) {
      if (this.props.testID === 'weeklyReview.scroll') answer(0, 0, 390, 500)
      if (this.props.children === 'Mostly in person, or by phone or video?') answer(0, top, 350, 60)
    })
    jest.spyOn(scrollMock, 'getInnerViewRef').mockReturnValue({ measureInWindow: (answer: Answer) => answer(0, 0, 390, 3000) })
  }
  const layOutFollowUp = async () => {
    await fireEvent(screen.getByTestId('weeklyReview.social.followUp'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 200 } } })
    await settle()
  }

  it.each([1, 2])('at %s text, 1 or more: shows the follow-up first, and the next Continue moves on without an answer', async (fontScale) => {
    mockFontScale = fontScale
    const harness = await renderReview({ screens: socialScreens })
    await typeIn(social, '5')
    expect(screen.queryByTestId(followUp)).toBeNull()
    await press('weeklyReview.continue')
    expect(await loadWeek(harness)).toMatchObject({ socialDays: 5, callShare: null })
    expect(screen.getByTestId(followUp)).toBeOnTheScreen()
    await press('weeklyReview.continue')
    expect(screen.queryByTestId(social)).toBeNull()
    expect(screen.getByTestId('weeklyReview.strength')).toBeOnTheScreen()
  })

  it('brings the follow-up into view and gives it screen reader focus, once and only after Continue', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
    await renderReview({ screens: socialScreens })
    placeFollowUp(600)
    await typeIn(social, '5')
    await press('weeklyReview.continue')
    focus.mockClear()
    scrollTo.mockClear()
    await layOutFollowUp()
    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(focus).toHaveBeenCalledTimes(1)
    await layOutFollowUp()
    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scrollToEnd).not.toHaveBeenCalled()
  })

  it.each([
    { typed: '0', title: '0 days' },
    { typed: '40', title: 'a number that is not allowed' },
  ])('$title: moves on at once', async ({ typed }) => {
    await renderReview({ screens: socialScreens })
    await typeIn(social, typed)
    await press('weeklyReview.continue')
    expect(screen.getByTestId('weeklyReview.strength')).toBeOnTheScreen()
  })

  it('the follow-up was on the screen already and its question was seen: moves on at once', async () => {
    placeFollowUp(300)
    await renderReview({ screens: socialScreens, week: { social_days: 3 } })
    await screen.findByTestId(followUp)
    await layOutFollowUp()
    await typeIn(social, '5')
    await press('weeklyReview.continue')
    expect(screen.getByTestId('weeklyReview.strength')).toBeOnTheScreen()
  })

  it('moves on when an earlier answer could not be saved and nothing is typed now', async () => {
    const harness = await renderReview({ screens: socialScreens })
    await screen.findByTestId(social)
    jest.spyOn(harness.repositories.weeklyAnswers, 'saveAnswers').mockRejectedValueOnce(new Error('disk full'))
    await press(`${social}.increase`)
    await settle()
    expect(screen.queryByTestId(followUp)).toBeNull()
    await press('weeklyReview.continue')
    expect(screen.getByTestId('weeklyReview.strength')).toBeOnTheScreen()
  })

  it('a typed number that could not be saved: stays with the error and no follow-up, and the next Continue moves on', async () => {
    const harness = await renderReview({ screens: socialScreens })
    await typeIn(social, '5')
    jest.spyOn(harness.repositories.weeklyAnswers, 'saveAnswers').mockRejectedValueOnce(new Error('disk full'))
    await press('weeklyReview.continue')
    await settle()
    expect(screen.getByTestId('weeklyReview.saveError')).toBeOnTheScreen()
    expect(screen.getByTestId(social)).toBeOnTheScreen()
    expect(screen.queryByTestId('weeklyReview.social.followUp')).toBeNull()
    await press('weeklyReview.continue')
    expect(screen.getByTestId('weeklyReview.strength')).toBeOnTheScreen()
  })
})

// RF-165: typed on what was there before the delete, so it must not come back after it.
describe('a number typed before a health delete', () => {
  const eraseHealth = (harness: Harness) => act(async () => eraseHealthData(harness.db, { at: 't2', serverErasePending: false }))

  it.each([
    { name: 'Continue', leave: () => press('weeklyReview.continue'), movesOn: true },
    { name: 'leaving the field', leave: () => fireEvent(screen.getByTestId(`${social}.input`), 'blur'), movesOn: false },
  ])('social days, $name: is not saved', async ({ leave, movesOn }) => {
    const harness = await renderReview({ screens: socialScreens })
    await typeIn(social, '5')
    await eraseHealth(harness)
    await leave()
    expect(await loadWeek(harness)).toBeNull()
    expect(screen.queryByTestId('weeklyReview.saveError')).toBeNull()
    if (!movesOn) return
    await settle()
    expect(screen.queryByTestId('weeklyReview.social.followUp')).toBeNull()
    await press('weeklyReview.continue')
    expect(screen.getByTestId('weeklyReview.strength')).toBeOnTheScreen()
  })

  it.each([
    { name: 'Close', leave: () => press('weeklyReview.close') },
    { name: 'leaving the field', leave: () => fireEvent(screen.getByTestId('weeklyReview.weight.field'), 'blur') },
  ])('weight, $name: is not saved', async ({ leave }) => {
    const harness = await renderReview({ screens: ['week', 'weight', 'focus'] })
    await fireEvent.changeText(await screen.findByTestId('weeklyReview.weight.field'), '80')
    await eraseHealth(harness)
    await leave()
    expect(await loadMeasures(harness)).toEqual([])
  })

  it.each(['checkIn.sheet.close', 'checkIn.footer.done'])('the check-in, %s: is not saved, and is no failed save', async (button) => {
    const harness = await renderCheckIn()
    await typeIn('checkIn.catchUp.days', '5')
    await eraseHealth(harness)
    await press(button)
    expect(await loadWeek(harness)).toBeNull()
    expect(screen.queryByTestId('checkIn.footer.saveError')).toBeNull()
    expect(harness.onClose).toHaveBeenCalledTimes(1)
  })

  it('a tap after the delete is still saved', async () => {
    const harness = await renderReview({ screens: socialScreens })
    await screen.findByTestId(social)
    await eraseHealth(harness)
    await press(`${social}.increase`)
    expect(await loadWeek(harness)).toMatchObject({ socialDays: 3 })
  })
})

// Areas to add saves the same row (home-and-pillars A4, case 11b).
it('"Change answers", and the number was typed before a health delete: never "Changes saved."', async () => {
  const harness = await renderReview({ screens: ['week', 'strength', 'focus'], week: { social_days: 3, completed_at: '2026-11-29T05:00:00.000Z' } }, 'edit')
  await typeIn('weeklyReview.strength.days', '3')
  await eraseHealthData(harness.db, { at: 't2', serverErasePending: false })
  await press('weeklyReview.edit.done')
  await settle()
  expect(harness.onClose.mock.calls).toEqual([[null]])
})

describe('strength days given in Areas to add before the review', () => {
  it('are filled in, and a change replaces them: one weekly answer', async () => {
    const harness = await renderReview({ screens: ['week', 'strength', 'focus'], week: { strength_days: 2 } })
    expect(await screen.findByTestId('weeklyReview.strength.days.value')).toHaveTextContent('2 days')
    await press('weeklyReview.strength.days.increase')
    expect(await loadWeek(harness)).toMatchObject({ strengthDays: 3 })
    expect(await harness.db.getAll('SELECT strength_days FROM weekly_answers WHERE week_start = ?', [weekStart])).toEqual([{ strength_days: 3 }])
  })
})

describe('staying on the screen', () => {
  it.each(['blur', 'submitEditing'])('%s shows and saves the nearest allowed value', async (event) => {
    const harness = await renderReview({ screens: socialScreens })
    await typeIn(social, '40')
    await fireEvent(screen.getByTestId(`${social}.input`), event)
    expect(screen.getByTestId(`${social}.value`)).toHaveTextContent('7 days')
    expect(await loadWeek(harness)).toMatchObject({ socialDays: 7 })
  })
})

describe('dropping the typed number', () => {
  // The field's last `onBlur`, which the phone may send after the field is closed.
  const lateBlur = () => (screen.getByTestId(`${social}.input`).props as { onBlur: () => void }).onBlur

  it('Skip saves nothing new, also when the field loses focus afterwards', async () => {
    const harness = await renderReview({ screens: socialScreens, week: { social_days: 3 } })
    await typeIn(social, '5')
    const blur = lateBlur()
    await press('weeklyReview.skip')
    await act(async () => blur())
    expect(await loadWeek(harness)).toMatchObject({ socialDays: 3 })
  })

  it('"Clear" shows "—" and stays empty', async () => {
    const harness = await renderReview({ screens: socialScreens, week: { social_days: 3 } })
    await typeIn(social, '5')
    const blur = lateBlur()
    await press(`${social}.clear`)
    await act(async () => blur())
    expect(await loadWeek(harness)).toMatchObject({ socialDays: null })
    expect(screen.getByTestId(`${social}.value`)).toHaveTextContent('—')
  })

  it('"Same as last week" shows and keeps last week\'s value', async () => {
    const harness = await renderReview({ screens: socialScreens, lastWeek: { social_days: 2 } })
    await typeIn(social, '5')
    const blur = lateBlur()
    await press(`${social}.sameAsLastWeek`)
    await act(async () => blur())
    expect(await loadWeek(harness)).toMatchObject({ socialDays: 2 })
    expect(screen.getByTestId(`${social}.value`)).toHaveTextContent('2 days')
  })
})

describe('weight and waist', () => {
  const measures = [
    { kind: 'weight', typed: '80' },
    { kind: 'waist', typed: '90' },
  ] as const
  const cases = measures.flatMap((measure) => leaveReview.map((way) => ({ ...measure, ...way })))

  it.each(cases)('$kind: $name saves the typed number', async ({ kind, typed, leave }) => {
    const harness = await renderReview({ screens: ['week', kind, 'focus'] })
    await fireEvent.changeText(await screen.findByTestId(`weeklyReview.${kind}.field`), typed)
    await leave()
    expect(await loadMeasures(harness)).toEqual([{ answerType: kind, value: Number(typed) }])
  })

  it.each(measures)('$kind: Skip drops it, also when the field loses focus afterwards', async ({ kind, typed }) => {
    const harness = await renderReview({ screens: ['week', kind, 'focus'] })
    await fireEvent.changeText(await screen.findByTestId(`weeklyReview.${kind}.field`), typed)
    const { onBlur } = screen.getByTestId(`weeklyReview.${kind}.field`).props as { onBlur: () => void }
    await press('weeklyReview.skip')
    await act(async () => onBlur())
    expect(await loadMeasures(harness)).toEqual([])
  })

  // One check for every screen with a height, weight or waist (profile 5).
  const openMeasure = async (kind: 'weight' | 'waist', typed: string, hideWeight = false) => {
    const harness = await renderReview({ screens: ['week', kind, 'focus'], hideWeight })
    await fireEvent.changeText(await screen.findByTestId(`weeklyReview.${kind}.field`), typed)
    return harness
  }

  it('Continue asks "Is this right?": Change it stays with the number, Yes saves it and moves on', async () => {
    const harness = await openMeasure('weight', '172')
    await press('weeklyReview.continue')
    expect(within(screen.getByTestId('valueCheck.window')).getByText('You entered 172 kg.')).toBeOnTheScreen()
    await press('valueCheck.window.change')
    expect(screen.queryByTestId('valueCheck.window')).toBeNull()
    expect(screen.getByTestId('weeklyReview.weight.field').props.value).toBe('172')
    expect(await loadMeasures(harness)).toEqual([])
    await press('weeklyReview.continue')
    await press('valueCheck.window.confirm')
    expect(await screen.findByTestId('weeklyReview.focus')).toBeOnTheScreen()
    expect(await loadMeasures(harness)).toEqual([{ answerType: 'weight', value: 172 }])
  })

  it('Continue also compares with the weight from the health app, and says nothing about it', async () => {
    const harness = await renderReview({ screens: ['week', 'weight', 'focus'], healthWeightKg: 60 })
    await fireEvent.changeText(await screen.findByTestId('weeklyReview.weight.field'), '80')
    await press('weeklyReview.continue')
    const asked = within(screen.getByTestId('valueCheck.window'))
    expect(asked.getByText('You entered 80 kg.')).toBeOnTheScreen()
    expect(asked.queryByText(/60/)).toBeNull()
    expect(await loadMeasures(harness)).toEqual([])
  })

  it('Continue refuses a number that cannot be right, with a line; Skip still leaves', async () => {
    const harness = await openMeasure('waist', '29')
    await press('weeklyReview.continue')
    expect(within(screen.getByTestId('weeklyReview.waist.refused')).getByText(/^This doesn't look like a waist measurement in cm/)).toBeOnTheScreen()
    expect(screen.queryByTestId('valueCheck.window')).toBeNull()
    await fireEvent.changeText(screen.getByTestId('weeklyReview.waist.field'), '2')
    expect(screen.queryByTestId('weeklyReview.waist.refused')).toBeNull()
    await press('weeklyReview.skip')
    expect(await screen.findByTestId('weeklyReview.focus')).toBeOnTheScreen()
    expect(await loadMeasures(harness)).toEqual([])
  })

  it.each([...leaveReview.filter(({ name }) => name !== 'Continue'), { name: 'leaving the field', leave: () => fireEvent(screen.getByTestId('weeklyReview.weight.field'), 'blur') }])(
    '$name does not save a number that needs a question, and asks nothing',
    async ({ leave }) => {
      const harness = await openMeasure('weight', '172')
      await leave()
      expect(screen.queryByTestId('valueCheck.window')).toBeNull()
      expect(await loadMeasures(harness)).toEqual([])
    },
  )

  it.each(['weight', 'waist'] as const)('%s with weight numbers hidden: dots, and no number in the window', async (kind) => {
    await openMeasure(kind, '210', true)
    expect(screen.getByTestId(`weeklyReview.${kind}.field`).props.secureTextEntry).toBe(true)
    await press('weeklyReview.continue')
    expect(within(screen.getByTestId('valueCheck.window')).queryByText(/210/)).toBeNull()
  })
})

// RF-250: only the database knows of the "no", as when another phone's has just been downloaded.
describe('a typed weight or waist the health agreement refuses', () => {
  const sayNo = (harness: Harness) => storeHealthDecision(harness.db, { granted: false, recordedAt: '2026-11-29T14:59:00.000Z' })
  const openWith = async (kind: 'weight' | 'waist', typed: string) => {
    const harness = await renderReview({ screens: ['week', kind, 'focus'] })
    await fireEvent.changeText(await screen.findByTestId(`weeklyReview.${kind}.field`), typed)
    return { harness, count: notSavedToast.count() }
  }
  const expectRefused = async ({ harness, count }: Awaited<ReturnType<typeof openWith>>) => {
    expect(await loadMeasures(harness)).toEqual([])
    expect(harness.onClose.mock.calls).toEqual([[null]])
    expect([notSavedToast.current(), notSavedToast.count()]).toEqual(['healthOff', count + 1])
    expect(screen.queryByTestId('weeklyReview.saveError')).toBeNull()
  }
  afterEach(() => notSavedToast.dismiss())

  const editWeight = async () => {
    const harness = await renderReview({ screens: ['week', 'weight', 'focus'], week: { social_days: 3, completed_at: '2026-11-29T05:00:00.000Z' } }, 'edit')
    await fireEvent.changeText(await screen.findByTestId('weeklyReview.weight.field'), '90')
    return harness
  }

  it('"Change answers", Done on the last question: never "Changes saved."', async () => {
    const harness = await editWeight()
    await sayNo(harness)
    await press('weeklyReview.edit.done')
    await settle()
    expect(harness.onClose.mock.calls).toEqual([[null]])
    expect(notSavedToast.current()).toBe('healthOff')
  })

  it('"Change answers", and the save fails for another reason: the screen stays, and Done works the next time', async () => {
    const harness = await editWeight()
    const write = jest.spyOn(harness.db, 'transaction').mockRejectedValueOnce(new Error('disk'))
    await press('weeklyReview.edit.done')
    await settle()
    expect(harness.onClose).not.toHaveBeenCalled()
    write.mockRestore()
    await press('weeklyReview.edit.done')
    await settle()
    expect(harness.onClose.mock.calls).toEqual([['changesSaved']])
    expect(await loadMeasures(harness)).toEqual([{ answerType: 'weight', value: 90 }])
  })

  it.each([
    ['its "no" is here too: the toast says it', true, 'healthOff'],
    ['the agreement still counts: closed without a claim', false, null],
  ])('all health information deleted elsewhere while typing, %s', async (_name, saysNo, toast) => {
    const harness = await editWeight()
    await eraseHealthData(harness.db, { at: 't2', serverErasePending: false })
    if (saysNo) await sayNo(harness)
    await press('weeklyReview.edit.done')
    await settle()
    expect(harness.onClose.mock.calls).toEqual([[null]])
    expect(notSavedToast.current()).toBe(toast)
    expect(await loadMeasures(harness)).toEqual([])
  })

  it.each((['weight', 'waist'] as const).flatMap((kind) => leaveReview.map(({ name, leave }) => ({ kind, name, leave }))))(
    '$kind, $name: nothing is stored, the review closes once, and one toast says why',
    async ({ kind, leave }) => {
      const opened = await openWith(kind, '90')
      await sayNo(opened.harness)
      await leave()
      await expectRefused(opened)
    },
  )

  it('after "Is this right?": the window and the review close, with the toast', async () => {
    const opened = await openWith('weight', '172')
    await press('weeklyReview.continue')
    await sayNo(opened.harness)
    await press('valueCheck.window.confirm')
    await expectRefused(opened)
    expect(screen.queryByTestId('valueCheck.window')).toBeNull()
  })
})

// The phone can close an app in the background, and the field gets no `onBlur` for it.
describe('going out of the app while typing', () => {
  const typeMeasure = async (kind: 'weight' | 'waist', typed: string) => {
    await fireEvent.changeText(await screen.findByTestId(`weeklyReview.${kind}.field`), typed)
  }
  const openWith = (kind: 'weight' | 'waist') => renderReview({ screens: ['week', kind, 'focus'] })

  it.each([
    { kind: 'weight', typed: '80' },
    { kind: 'waist', typed: '90' },
  ] as const)('$kind: saves the number, and the field keeps it', async ({ kind, typed }) => {
    const harness = await openWith(kind)
    await typeMeasure(kind, typed)
    await setAppState('inactive', 'background')
    expect(await loadMeasures(harness)).toEqual([{ answerType: kind, value: Number(typed) }])
    await setAppState('active')
    expect(screen.getByTestId(`weeklyReview.${kind}.field`).props.value).toBe(typed)
  })

  it.each([
    { kind: 'weight', earlier: '80', typed: '172', name: 'one that needs "Is this right?"' },
    { kind: 'waist', earlier: '90', typed: '29', name: 'one that is refused' },
  ] as const)('$kind, $name: the earlier number stays saved, and nothing is shown until Continue', async ({ kind, earlier, typed }) => {
    const harness = await openWith(kind)
    await typeMeasure(kind, earlier)
    await fireEvent(screen.getByTestId(`weeklyReview.${kind}.field`), 'blur')
    await typeMeasure(kind, typed)
    await setAppState('background')
    await setAppState('active')
    expect(await loadMeasures(harness)).toEqual([{ answerType: kind, value: Number(earlier) }])
    expect(screen.queryByTestId('valueCheck.window')).toBeNull()
    expect(screen.queryByTestId(`weeklyReview.${kind}.refused`)).toBeNull()
    expect(screen.getByTestId(`weeklyReview.${kind}.field`).props.value).toBe(typed)
    await press('weeklyReview.continue')
    expect(screen.getByTestId(kind === 'weight' ? 'valueCheck.window' : 'weeklyReview.waist.refused')).toBeOnTheScreen()
  })

  it('an empty field saves nothing', async () => {
    const harness = await openWith('weight')
    await screen.findByTestId('weeklyReview.weight.field')
    await setAppState('background')
    expect(await loadMeasures(harness)).toEqual([])
  })

  it('social days: saves the number and leaves the field open, so typing goes on', async () => {
    const harness = await renderReview({ screens: socialScreens })
    await typeIn(social, '1')
    await setAppState('inactive')
    expect(await loadWeek(harness)).toMatchObject({ socialDays: 1 })
    await setAppState('active')
    await fireEvent.changeText(screen.getByTestId(`${social}.input`), '5')
    await setAppState('background')
    expect(await loadWeek(harness)).toMatchObject({ socialDays: 5 })
  })

  it('social days: one that is not allowed is not saved, stays in the field, and the earlier 3 stays', async () => {
    const harness = await renderReview({ screens: socialScreens, week: { social_days: 3 } })
    await typeIn(social, '40')
    await setAppState('background')
    expect(await loadWeek(harness)).toMatchObject({ socialDays: 3 })
    expect(screen.getByTestId(`${social}.input`).props.value).toBe('40')
  })

  it('"Clear" stays cleared', async () => {
    const harness = await renderReview({ screens: socialScreens, week: { social_days: 3 } })
    await typeIn(social, '5')
    await press(`${social}.clear`)
    await setAppState('background')
    expect((await loadWeek(harness))?.socialDays ?? null).toBeNull()
  })

  it('the check-in saves its typed number too, and stays open', async () => {
    const harness = await renderCheckIn()
    await typeIn('checkIn.catchUp.days', '5')
    await setAppState('background')
    expect(await loadWeek(harness)).toMatchObject({ socialDays: 5 })
    expect(harness.onClose).not.toHaveBeenCalled()
  })
})

// language-and-units.md 3, rule 5: the number stays, and now is in the other unit.
describe('weight and waist: another unit', () => {
  const type = async (kind: 'weight' | 'waist', typed: string) => {
    const harness = await renderReview({ screens: ['week', kind, 'focus'] })
    const field = await screen.findByTestId(`weeklyReview.${kind}.field`)
    await fireEvent.changeText(field, typed)
    await fireEvent(field, 'blur')
    return harness
  }

  it('159 in kg would be asked about; in lb it is saved as 72.1 kg without a question', async () => {
    const harness = await type('weight', '159')
    expect(await loadMeasures(harness)).toEqual([])
    await press('area.add.unit.lb')
    expect(screen.getByTestId('weeklyReview.weight.field').props.value).toBe('159')
    await press('weeklyReview.continue')
    expect(await screen.findByTestId('weeklyReview.focus')).toBeOnTheScreen()
    expect(await loadMeasures(harness)).toEqual([{ answerType: 'weight', value: 72.1 }])
  })

  // Test 7a. The last weight is 75 kg, from setup.
  describe('80 in kg, then lb', () => {
    const typeAndSwitch = async () => {
      const harness = await type('weight', '80')
      await waitFor(async () => expect(await loadMeasures(harness)).toEqual([{ answerType: 'weight', value: 80 }]))
      await press('area.add.unit.lb')
      return harness
    }

    it('closing keeps the 80 kg', async () => {
      const harness = await typeAndSwitch()
      await pressAndroidBack()
      expect(await loadMeasures(harness)).toEqual([{ answerType: 'weight', value: 80 }])
    })

    it('Continue and "Yes, save it": 36.3 kg, once', async () => {
      const harness = await typeAndSwitch()
      await press('weeklyReview.continue')
      expect(screen.getByTestId('valueCheck.window')).toHaveTextContent(/80.lb/)
      await press('valueCheck.window.confirm')
      expect(await screen.findByTestId('weeklyReview.focus')).toBeOnTheScreen()
      expect(await loadMeasures(harness)).toEqual([{ answerType: 'weight', value: 36.3 }])
    })

    it('Continue, "Change it", then closing: 80 kg', async () => {
      const harness = await typeAndSwitch()
      await press('weeklyReview.continue')
      await press('valueCheck.window.change')
      await pressAndroidBack()
      expect(await loadMeasures(harness)).toEqual([{ answerType: 'weight', value: 80 }])
    })
  })

  it('a number that was saved is saved again in the new unit', async () => {
    const harness = await type('waist', '60')
    await waitFor(async () => expect(await loadMeasures(harness)).toEqual([{ answerType: 'waist', value: 60 }]))
    await press('area.add.unit.in')
    await waitFor(async () => expect(await loadMeasures(harness)).toEqual([{ answerType: 'waist', value: 152.4 }]))
  })

  it('a refusal goes with the unit it was about', async () => {
    await type('waist', '29')
    await press('weeklyReview.continue')
    expect(screen.getByTestId('weeklyReview.waist.refused')).toBeOnTheScreen()
    await press('area.add.unit.in')
    await waitFor(() => expect(screen.queryByTestId('weeklyReview.waist.refused')).toBeNull())
  })
})

describe('weight and waist: a typed number never goes away without a word on Continue (Hirao, step 1a)', () => {
  const open = async (typed: string, hideWeight = false) => {
    const harness = await renderReview({ screens: ['week', 'weight', 'focus'], hideWeight })
    await fireEvent.changeText(await screen.findByTestId('weeklyReview.weight.field'), typed)
    return harness
  }

  it.each(['0', ',', '0,0'])('Continue with "%s": the line, and the screen stays', async (typed) => {
    const harness = await open(typed)
    await press('weeklyReview.continue')
    expect(within(screen.getByTestId('weeklyReview.weight.refused')).getByText(/^This doesn't look like a weight in kg/)).toBeOnTheScreen()
    expect(screen.queryByTestId('weeklyReview.focus')).toBeNull()
    expect(await loadMeasures(harness)).toEqual([])
  })

  it('"7.5.2" is cleaned while typing, as on /add: the field shows what Continue checks', async () => {
    await open('7.5.2')
    expect(screen.getByTestId('weeklyReview.weight.field').props.value).toBe('7.5')
    await press('weeklyReview.continue')
    expect(screen.getByTestId('weeklyReview.weight.refused')).toBeOnTheScreen()
  })

  it('only an empty field moves on, and saves nothing', async () => {
    const harness = await open('')
    await press('weeklyReview.continue')
    expect(await screen.findByTestId('weeklyReview.focus')).toBeOnTheScreen()
    expect(await loadMeasures(harness)).toEqual([])
  })

  it('a number typed after a health delete is saved, one typed before it is not', async () => {
    const harness = await open('80')
    await act(async () => eraseHealthData(harness.db, { at: 't2', serverErasePending: false }))
    await fireEvent(screen.getByTestId('weeklyReview.weight.field'), 'blur')
    expect(await loadMeasures(harness)).toEqual([])
    await fireEvent.changeText(screen.getByTestId('weeklyReview.weight.field'), '81')
    await press('weeklyReview.continue')
    expect(await loadMeasures(harness)).toEqual([{ answerType: 'weight', value: 81 }])
  })

  it.each([
    { name: 'Back', leave: () => press('weeklyReview.back') },
    { name: 'Close', leave: () => press('weeklyReview.close') },
  ])('$name with 172, which needs "Is this right?": it is kept nowhere', async ({ leave }) => {
    const harness = await open('172')
    await leave()
    expect(await loadMeasures(harness)).toEqual([])
    const stored = await Promise.all(['weekly_review_state', 'sync_outbox', 'periodic_answers'].map((table) => harness.db.getAll(`SELECT * FROM ${table}`)))
    expect(JSON.stringify(stored)).not.toContain('172')
  })

  it('with weight numbers hidden, "Saved" shows only for what is saved: not after a change, not after a failed save', async () => {
    const harness = await open('80', true)
    await fireEvent(screen.getByTestId('weeklyReview.weight.field'), 'blur')
    await settle()
    expect(screen.getByText('Saved')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByTestId('weeklyReview.weight.field'), '81')
    expect(screen.queryByText('Saved')).toBeNull()
    jest.spyOn(harness.repositories.periodicAnswers, 'saveAnswer').mockRejectedValueOnce(new Error('disk full'))
    await fireEvent(screen.getByTestId('weeklyReview.weight.field'), 'blur')
    await settle()
    expect(screen.queryByText('Saved')).toBeNull()
    expect(await loadMeasures(harness)).toEqual([{ answerType: 'weight', value: 80 }])
  })

  it('a number changed while the one before it is still being saved: no "Saved" beside the new one', async () => {
    const harness = await open('80', true)
    const { periodicAnswers } = harness.repositories
    const saveAnswer = periodicAnswers.saveAnswer.bind(periodicAnswers)
    let release = () => {}
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    jest.spyOn(periodicAnswers, 'saveAnswer').mockImplementationOnce(async (...args) => {
      await held
      return saveAnswer(...args)
    })
    const field = () => screen.getByTestId('weeklyReview.weight.field')
    await fireEvent(field(), 'blur')
    await fireEvent.changeText(field(), '81')
    release()
    expect(await loadMeasures(harness)).toEqual([{ answerType: 'weight', value: 80 }])
    expect(screen.queryByText('Saved')).toBeNull()
    await fireEvent(field(), 'blur')
    await settle()
    expect(screen.getByText('Saved')).toBeOnTheScreen()
  })
})

describe('leaving the check-in while typing', () => {
  const catchUp = 'checkIn.catchUp.days'
  const leaveCheckIn = [
    { name: 'Done', leave: () => press('checkIn.footer.done'), closes: true },
    { name: 'Close', leave: () => press('checkIn.sheet.close'), closes: true },
    // The system closes the screen itself.
    { name: 'Android Back', leave: pressAndroidBack, closes: false },
  ]

  it.each(leaveCheckIn)('$name saves the typed number', async ({ leave, closes }) => {
    const harness = await renderCheckIn()
    await typeIn(catchUp, '5')
    await leave()
    expect(await loadWeek(harness)).toMatchObject({ socialDays: 5 })
    expect(harness.onClose).toHaveBeenCalledTimes(closes ? 1 : 0)
  })

  it.each(leaveCheckIn)('$name does not save a number that is not allowed', async ({ leave }) => {
    const harness = await renderCheckIn()
    await typeIn(catchUp, '40')
    await leave()
    expect((await loadWeek(harness))?.socialDays ?? null).toBeNull()
  })

  it('leaves Android Back to the system', async () => {
    await renderCheckIn()
    await screen.findByTestId(catchUp)
    expect(backListeners.map((listener) => listener(backEvent))).not.toContain(true)
  })

  it('Done stays open with the error line when the typed number could not be saved; the next Done closes', async () => {
    const harness = await renderCheckIn()
    await typeIn(catchUp, '5')
    jest.spyOn(harness.repositories.weeklyAnswers, 'saveAnswers').mockRejectedValueOnce(new Error('disk full'))
    await press('checkIn.footer.done')
    expect(await screen.findByTestId('checkIn.footer.saveError')).toBeTruthy()
    await settle()
    expect(harness.onClose).not.toHaveBeenCalled()
    await press('checkIn.footer.done')
    await waitFor(() => expect(harness.onClose).toHaveBeenCalledTimes(1))
  })

  it('Done stays open with the error line when only the first of two typed numbers could not be saved', async () => {
    const harness = await renderCheckIn({ week: { social_days: 3, strength_days: 1 } })
    await typeIn('checkIn.catchUp.sitting', '6')
    await typeIn('checkIn.catchUp.tv', '2')
    jest.spyOn(harness.repositories.weeklyAnswers, 'saveAnswers').mockRejectedValueOnce(new Error('disk full'))
    await press('checkIn.footer.done')
    await settle()
    expect(screen.getByTestId('checkIn.footer.saveError')).toBeTruthy()
    expect(harness.onClose).not.toHaveBeenCalled()
  })

  // The save stays open until the test ends it.
  const holdSave = (harness: Harness) => {
    let fail: () => void = () => undefined
    jest.spyOn(harness.repositories.weeklyAnswers, 'saveAnswers').mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          fail = () => reject(new Error('disk full'))
        }),
    )
    return () => act(async () => fail())
  }

  it.each([
    { name: 'the field was left just before Done', first: () => fireEvent(screen.getByTestId(`${catchUp}.input`), 'blur') },
    { name: 'Done was tapped twice', first: () => press('checkIn.footer.done') },
  ])('$name: Done waits for the save that is still running, and stays open when it fails', async ({ first }) => {
    const harness = await renderCheckIn()
    await typeIn(catchUp, '5')
    const failSave = holdSave(harness)
    await first()
    await press('checkIn.footer.done')
    await settle()
    expect(harness.onClose).not.toHaveBeenCalled()
    await failSave()
    await settle()
    expect(screen.getByTestId('checkIn.footer.saveError')).toBeTruthy()
    expect(harness.onClose).not.toHaveBeenCalled()
  })

  it('Done tapped twice, or Close while Done waits, closes once', async () => {
    const harness = await renderCheckIn()
    await typeIn(catchUp, '5')
    await act(async () => {
      void fireEvent.press(screen.getByTestId('checkIn.footer.done'))
      void fireEvent.press(screen.getByTestId('checkIn.footer.done'))
      void fireEvent.press(screen.getByTestId('checkIn.sheet.close'))
    })
    await settle()
    expect(harness.onClose).toHaveBeenCalledTimes(1)
  })
})

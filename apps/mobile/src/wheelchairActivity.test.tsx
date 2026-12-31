import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { calculateScore, checkInDayFor } from '@tothe100/core-scoring'
import { createScoreSnapshotRepository, type CheckInRecord } from '@tothe100/platform-storage'
import { useState, type ContextType, type ReactNode } from 'react'
import { AccessibilityInfo } from 'react-native'
import { NavigationContext } from 'expo-router/react-navigation'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn, type CheckInSetup } from './checkInTestHarness'
import { setUpAreasToAdd, type AreasToAddSetup } from './areasToAddTestHarness'
import { AreaDetailScreen, AreasToAddScreen, HomeScreen, ReviewDaysProvider, ScoreInfoScreen, WhyMattersScreen, WhyScoreMovedScreen } from './components'
import { hrefForAreaLink } from './areaRoutes'
import { createHealthPhone } from './healthPhoneTestHarness'
import { emptyBaseline, emptyProfile, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { useOnboarding, useQuitPlan, useReviewDays } from './hooks'
import { createFakeHealthAdapter } from './onboardingTestHarness'
import { historyFromSetup, withReviewDay, type ReviewDayHistory, type ReviewDaysStore } from './reviewDays'
import { createScoreSnapshotStore } from './scoreSnapshots'
import { openAgreedDatabase } from './healthConsentTestHarness'

// PRD-002 and RF-249: Activity is scored on steps only after "No" to "Do you use a wheelchair?". What each of the three
// answers shows (pillar-detail 4.5, home-and-pillars, scoring spec 6.1).

jest.mock('react-native', () => Object.setPrototypeOf({ findNodeHandle: () => 42 }, jest.requireActual('react-native')))
let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockFontScale }),
}))
beforeEach(() => {
  mockFontScale = 1
})
afterEach(() => {
  jest.restoreAllMocks()
})

// Thursday, 15:00. The review day is Sunday 29 November.
const today = '2026-12-03'
const now = new Date(2026, 11, 3, 15, 0)
const reviewDay = '2026-11-29'

const answersWith = (wheelchair: boolean | null, change: Partial<OnboardingAnswers> = {}): Partial<OnboardingAnswers> => ({
  alcohol: 'noOrRarely',
  profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74, wheelchair },
  tobacco: { ...emptyTobacco, status: 'never' },
  baseline: { ...emptyBaseline, closePeople: '3-5' },
  healthConnection: 'connected',
  ...change,
})

const allowed = { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] } as const
/** 9,000 steps every day, no sleep. */
const steppingPhone = () => createFakeHealthAdapter('android', { ...allowed, grantedDataTypes: [...allowed.grantedDataTypes] })
/** Connected, and nothing arrives. */
const quietPhone = () => ({ ...steppingPhone(), readDailySteps: jest.fn(async ({ dateKeys }: { dateKeys: readonly string[] }) => dateKeys.map((date) => ({ date, steps: null }))) })

const daily: CheckInRecord[] = Array.from({ length: 30 }, (_, index) => checkInRecord(addDays(today, index - 29), { mood: 4 }))

const setUp = (wheelchair: boolean | null, setup: CheckInSetup = {}) =>
  setUpCheckIn({ onboarding: answersWith(wheelchair), records: daily, now, services: { region: 'GB', healthAdapter: steppingPhone() }, ...setup })

// React Native's own mock keeps its calls between tests.
const focusSpy = () => jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockReset()

const settle = async () => {
  for (let tick = 0; tick < 10; tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 5)))
}

// What Profile's own question saves.
const profileEdit: { save?: ReturnType<typeof useOnboarding>['editProfile'] } = {}
const ProfileProbe = () => {
  profileEdit.save = useOnboarding().editProfile
  return null
}
const answerInProfile = async (wheelchair: boolean | null) => {
  await act(async () => {
    await profileEdit.save?.({ wheelchair })
  })
  await settle()
}

const renderActivity = async (wheelchair: boolean | null, setup: CheckInSetup = {}) => {
  const app = setUp(wheelchair, setup)
  const onOpen = jest.fn()
  await render(<app.Providers><ProfileProbe /><AreaDetailScreen pillar="activity" onOpen={onOpen} onBack={jest.fn()} /></app.Providers>)
  await screen.findByTestId(/^area\.detail\.state\.(?!loading)/)
  await settle()
  return { ...app, onOpen }
}

const measuredElsewhere = "The app can't measure Activity yet for people who use a wheelchair. It isn't counted as 0. Any 6 other areas are enough for a score."
const whyAsked = "Activity isn't counted until this question is answered. Your answer tells the app if it can measure Activity for you."
const hiddenParts = ['area.detail.whatCounts', 'area.detail.points', 'area.detail.weight', 'area.detail.gapHelper', 'area.detail.nextStep']
const expectNoStepTexts = () => {
  for (const testID of hiddenParts) expect(screen.queryByTestId(testID)).toBeNull()
  expect(screen.queryByText(/steps|Not added yet|Not counted yet|Building|don't lower/i)).toBeNull()
}

describe('the Activity page after "Yes"', () => {
  it('says that the app can\'t measure Activity, without steps, points or a main button', async () => {
    await renderActivity(true)
    expect(screen.getByTestId('area.detail.state.notMeasured')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.level')).toHaveTextContent('Not measured')
    expect(screen.getByTestId('area.detail.header').props.accessibilityLabel).toBe('Activity. Not measured.')
    expect(screen.getByText(measuredElsewhere)).toBeOnTheScreen()
    expect(screen.queryByText('Do you use a wheelchair?')).toBeNull()
    expectNoStepTexts()
    expect(screen.getByTestId('area.detail.whyMatters')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.howScoreWorks')).toBeOnTheScreen()
  })

  it('"Change answer" opens the question in Profile and says which answer', async () => {
    const { onOpen } = await renderActivity(true)
    const change = screen.getByTestId('area.detail.wheelchair.change')
    expect(change).toHaveTextContent('Change answer')
    expect(change.props.accessibilityLabel).toBe('Change answer: Do you use a wheelchair?')
    await fireEvent.press(change)
    expect(onOpen).toHaveBeenCalledWith({ to: 'wheelchairQuestion' })
    expect(hrefForAreaLink({ to: 'wheelchairQuestion' })).toBe('/profile/wheelchair')
  })
})

describe('the Activity page without an answer', () => {
  it('asks the question, with nothing picked', async () => {
    await renderActivity(null)
    expect(screen.getByTestId('area.detail.level')).toHaveTextContent('Not measured')
    expect(screen.getByText('Do you use a wheelchair?')).toBeOnTheScreen()
    expect(screen.getByText(whyAsked)).toBeOnTheScreen()
    expect(screen.queryByText(measuredElsewhere)).toBeNull()
    for (const id of ['yes', 'no']) {
      const answer = screen.getByTestId(`area.detail.wheelchair.answer.${id}`)
      expect(answer.props.accessibilityRole).toBe('radio')
      expect(answer.props.accessibilityState).toMatchObject({ selected: false })
    }
    expect(screen.getByTestId('area.detail.wheelchair.answers').props).toMatchObject({ accessibilityRole: 'radiogroup', accessibilityLabel: 'Do you use a wheelchair?' })
    expectNoStepTexts()
  })

  it('"No": Activity is back at once from the saved steps, the answer is saved and focus goes to the title', async () => {
    const setAccessibilityFocus = focusSpy()
    const { repository } = await renderActivity(null)
    expect(setAccessibilityFocus).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('area.detail.wheelchair.answer.no'))
    await settle()
    expect(screen.queryByText('Do you use a wheelchair?')).toBeNull()
    expect(screen.getByTestId('area.detail.levelPill')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.part.steps')).toHaveTextContent(/9,000 steps a day/)
    expect(JSON.parse(JSON.stringify(repository.state)).answers).toMatch(/"wheelchair":false/)
    expect(setAccessibilityFocus).toHaveBeenCalledTimes(1)
  })

  it('"Yes": the page says that the app can\'t measure it, and focus goes to the title', async () => {
    const setAccessibilityFocus = focusSpy()
    await renderActivity(null)
    await fireEvent.press(screen.getByTestId('area.detail.wheelchair.answer.yes'))
    await settle()
    expect(screen.getByText(measuredElsewhere)).toBeOnTheScreen()
    expect(setAccessibilityFocus).toHaveBeenCalledTimes(1)
  })

  describe('screen-reader focus after the answer', () => {
    // The page with another screen on top of it (or not).
    const renderInStack = async () => {
      const stack = { isInFront: true }
      const navigation: NonNullable<ContextType<typeof NavigationContext>> = {
        isFocused: () => stack.isInFront,
        addListener: () => () => undefined,
        removeListener: jest.fn(),
        canGoBack: () => true,
        dispatch: jest.fn(),
        dispatchSync: jest.fn(),
        getId: jest.fn(),
        getParent: jest.fn(),
        getState: jest.fn(),
        goBack: jest.fn(),
        navigate: jest.fn(),
        preload: jest.fn(),
        reset: jest.fn(),
        setOptions: jest.fn(),
        setParams: jest.fn(),
        replaceParams: jest.fn(),
      }
      const { Providers, profile } = await setUpAreasToAdd({ onboarding: answersWith(null), now, services: { healthAdapter: steppingPhone() } })
      await render(
        <Providers>
          <ProfileProbe />
          <NavigationContext.Provider value={navigation}>
            <AreaDetailScreen pillar="activity" onOpen={jest.fn()} onBack={jest.fn()} />
          </NavigationContext.Provider>
        </Providers>,
      )
      await screen.findByTestId('area.detail.state.notMeasured')
      return { stack, profile }
    }

    it.each([
      ['stays on a screen opened on top while the answer was saved', false, 0],
      ['goes to the title after a slow save with the page still in front', true, 1],
    ])('%s', async (_name, isInFront, moves) => {
      const setAccessibilityFocus = focusSpy()
      const { stack, profile } = await renderInStack()
      const save = profile.save
      let finish: () => void = () => undefined
      const slow = new Promise<void>((resolve) => (finish = resolve))
      jest.spyOn(profile, 'save').mockImplementation(async (...input) => {
        await slow
        return save(...input)
      })
      await fireEvent.press(screen.getByTestId('area.detail.wheelchair.answer.no'))
      await settle()
      expect(setAccessibilityFocus).not.toHaveBeenCalled()
      stack.isInFront = isInFront
      await act(async () => finish())
      await settle()
      expect(screen.queryByText('Do you use a wheelchair?')).toBeNull()
      expect(setAccessibilityFocus).toHaveBeenCalledTimes(moves)
    })

    it.each([
      [true, true, 1],
      [false, true, 1],
      [true, false, 0],
      [false, false, 0],
    ])('an answer from elsewhere (%s) takes the question away: with the page in front %s, focus moves %s times', async (wheelchair, isInFront, moves) => {
      const setAccessibilityFocus = focusSpy()
      const { stack } = await renderInStack()
      stack.isInFront = isInFront
      await answerInProfile(wheelchair)
      expect(screen.queryByText('Do you use a wheelchair?')).toBeNull()
      expect(setAccessibilityFocus).toHaveBeenCalledTimes(moves)
    })
  })

  it('a failed save says so, and the question stays without an answer', async () => {
    const { Providers, profile } = await setUpAreasToAdd({ onboarding: answersWith(null), now, services: { healthAdapter: steppingPhone() } })
    await render(<Providers><AreaDetailScreen pillar="activity" onOpen={jest.fn()} onBack={jest.fn()} /></Providers>)
    await screen.findByTestId('area.detail.state.notMeasured')
    const save = jest.spyOn(profile, 'save').mockRejectedValue(new Error('disk full'))
    await fireEvent.press(screen.getByTestId('area.detail.wheelchair.answer.no'))
    await settle()
    expect(screen.getByTestId('area.detail.wheelchair.error')).toBeOnTheScreen()
    expect(screen.getByText('Do you use a wheelchair?')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.wheelchair.answer.no').props.accessibilityState).toMatchObject({ selected: false })
    save.mockRestore()
    await fireEvent.press(screen.getByTestId('area.detail.wheelchair.answer.no'))
    await settle()
    expect(screen.queryByTestId('area.detail.wheelchair.error')).toBeNull()
    expect(screen.getByTestId('area.detail.levelPill')).toBeOnTheScreen()
  })

  it.each([true, null])('with the health agreement off there is no question (answer %s)', async (wheelchair) => {
    await renderActivity(wheelchair, { consent: false })
    expect(screen.getByTestId('area.detail.state.scoreOff')).toBeOnTheScreen()
    expect(screen.queryByText('Do you use a wheelchair?')).toBeNull()
    expect(screen.queryByText(measuredElsewhere)).toBeNull()
  })
})

describe('a changed answer while the Activity page is open', () => {
  const expectPage = (wheelchair: boolean | null) => {
    expect(screen.queryAllByTestId('area.detail.levelPill')).toHaveLength(wheelchair === false ? 1 : 0)
    expect(screen.queryAllByText(measuredElsewhere)).toHaveLength(wheelchair === true ? 1 : 0)
    expect(screen.queryAllByText('Do you use a wheelchair?')).toHaveLength(wheelchair === null ? 1 : 0)
  }

  it.each([
    [true, false],
    [false, true],
    [true, null],
    [false, null],
  ])('from %s to %s', async (before, after) => {
    await renderActivity(before)
    expectPage(before)
    await answerInProfile(after)
    expectPage(after)
  })
})

describe('the Activity page in every language and at 200% text', () => {
  it.each([
    ['az', 'Ölçülmür', 'Təkərli kreslodan istifadə edirsiniz?', /təkərli kreslodan istifadə edənlər üçün Hərəkət sahəsini hələ ölçə bilmir/],
    ['ja', 'スコアに入っていません', '車いすを使っていますか？', /車いすを使う方の活動量を測ることができません/],
  ])('%s', async (language, level, question, text) => {
    await renderActivity(null, { language })
    expect(screen.getByTestId('area.detail.level')).toHaveTextContent(level)
    expect(screen.getByText(question)).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('area.detail.wheelchair.answer.yes'))
    await settle()
    expect(screen.getByText(text)).toBeOnTheScreen()
  })

  it.each([
    [true, measuredElsewhere],
    [null, whyAsked],
  ])('is never cut off (answer %s)', async (wheelchair, text) => {
    mockFontScale = 2
    await renderActivity(wheelchair)
    expect(screen.getByText(text).props.numberOfLines).toBeUndefined()
  })
})

it('Why this matters names no steps or walking unless the answer is "No"', async () => {
  const general = 'Moving more during the day is linked to a longer, healthier life.'
  for (const wheelchair of [true, null, false]) {
    const { Providers } = setUp(wheelchair)
    const view = await render(<Providers><WhyMattersScreen pillar="activity" onOpen={jest.fn()} onBack={jest.fn()} /></Providers>)
    const text = await screen.findByTestId('area.why.text')
    if (wheelchair === false) expect(text).toHaveTextContent(/including walking/)
    else expect(text).toHaveTextContent(general)
    await view.unmount()
  }
})

describe('Home', () => {
  const renderHome = async (wheelchair: boolean | null, setup: CheckInSetup = {}) => {
    const { Providers } = setUp(wheelchair, setup)
    const onOpen = jest.fn()
    await render(<Providers><HomeScreen onOpen={onOpen} /></Providers>)
    await screen.findByTestId('home.today.checkInRow')
    await settle()
    return { onOpen }
  }

  it('"No": steps with the goal', async () => {
    await renderHome(false)
    expect(screen.getByTestId('home.today.stepsRow')).toHaveTextContent(/9,000 \/ /)
    expect(screen.getByTestId('home.area.activity').props.accessibilityLabel).not.toMatch(/not measured/)
  })

  it('"Yes": no steps row', async () => {
    await renderHome(true)
    expect(screen.queryByTestId('home.today.stepsRow')).toBeNull()
    expect(screen.getByTestId('home.today.sleepRow')).toBeOnTheScreen()
  })

  it('without an answer: the plain number, which opens the Activity page', async () => {
    const { onOpen } = await renderHome(null)
    const row = screen.getByTestId('home.today.stepsRow')
    expect(row).toHaveTextContent('Steps9,000')
    expect(row.props.accessibilityLabel).toBe('Steps, 9,000')
    await fireEvent.press(row)
    expect(onOpen).toHaveBeenCalledWith({ to: 'area', pillar: 'activity' })
  })

  it('without an answer and without steps today: no row', async () => {
    await renderHome(null, { services: { region: 'GB', healthAdapter: quietPhone() } })
    expect(screen.queryByTestId('home.today.stepsRow')).toBeNull()
  })

  it.each([true, null, false])('the link to connect the health app stands under Sleep (answer %s)', async (wheelchair) => {
    const { onOpen } = await renderHome(wheelchair, { onboarding: answersWith(wheelchair, { healthConnection: null }), services: { region: 'GB', healthAdapter: createHealthPhone('ios').adapter } })
    const today = within(screen.getByTestId('home.today'))
    const order = today.getAllByTestId(/^home\.today\.(sleepRow|connectHealth|stepsRow)$/).map((node) => node.props.testID)
    expect(order).toEqual(wheelchair === false ? ['home.today.sleepRow', 'home.today.connectHealth', 'home.today.stepsRow'] : ['home.today.sleepRow', 'home.today.connectHealth'])
    await fireEvent.press(screen.getByTestId('home.today.connectHealth'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'connectHealth' })
  })

  it.each([true, null])('with 5 other areas there is no number, and with "No" it is there (answer %s)', async (wheelchair) => {
    const { Providers } = setUp(wheelchair)
    await render(<Providers><ProfileProbe /><HomeScreen onOpen={jest.fn()} /></Providers>)
    await screen.findByTestId('home.today.checkInRow')
    await settle()
    expect(within(screen.getByTestId('home.score')).getByText(/^Building your score/)).toBeOnTheScreen()
    expect(screen.queryByTestId('home.score.number', { includeHiddenElements: true })).toBeNull()
    await answerInProfile(false)
    expect(screen.queryByText(/^Building your score/)).toBeNull()
    expect(screen.getByTestId('home.score.number', { includeHiddenElements: true })).toBeOnTheScreen()
  })

  it('"Yes" on a connected phone that sends sleep but no steps: nothing to check in the settings', async () => {
    const { adapter } = createHealthPhone('android', { allowed: ['steps', 'sleep'] })
    await renderHome(true, { services: { region: 'GB', healthAdapter: { ...adapter, readDailySteps: quietPhone().readDailySteps } } })
    expect(screen.queryByTestId('home.today.checkSettings')).toBeNull()
  })

  it.each([true, null])('Your areas reads "not measured", never "yet" or "not added" (answer %s)', async (wheelchair) => {
    await renderHome(wheelchair)
    const row = screen.getByTestId('home.area.activity')
    expect(row.props.accessibilityLabel).toBe('Activity, not measured')
    expect(row).toHaveTextContent(/—/)
  })
})

describe('Areas to add', () => {
  const renderList = async (wheelchair: boolean | null, setup: AreasToAddSetup = {}) => {
    const { Providers } = await setUpAreasToAdd({ onboarding: { profile: { ...emptyProfile, wheelchair } }, ...setup })
    const onOpen = jest.fn()
    await render(<Providers><AreasToAddScreen onOpen={onOpen} onBack={jest.fn()} onHome={jest.fn()} /></Providers>)
    await screen.findByTestId('area.add.measured')
    return { onOpen }
  }

  it('without an answer: one item, which opens the question', async () => {
    const { onOpen } = await renderList(null)
    const row = screen.getByTestId('area.add.row.activity')
    expect(row).toHaveTextContent(/Answer one question about using a wheelchair\./)
    expect(screen.queryByTestId('area.add.fillingIn.activity')).toBeNull()
    await fireEvent.press(screen.getByTestId('area.add.row.activity.button'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'area', pillar: 'activity' })
  })

  it('"Yes": in neither list', async () => {
    await renderList(true)
    expect(screen.queryByTestId('area.add.row.activity')).toBeNull()
    expect(screen.queryByTestId('area.add.fillingIn.activity')).toBeNull()
  })

  it('"No": as before', async () => {
    await renderList(false)
    expect(within(screen.getByTestId('area.add.row.activity')).queryByText(/wheelchair/)).toBeNull()
  })
})

describe('How your score works', () => {
  it.each([true, null, false])('gives everyone the same line about wheelchairs (answer %s)', async (wheelchair) => {
    const { Providers } = setUp(wheelchair)
    await render(<Providers><ScoreInfoScreen onOpen={jest.fn()} onBack={jest.fn()} /></Providers>)
    const row = await screen.findByTestId('scoreInfo.area.activity')
    expect(row).toHaveTextContent(new RegExp(measuredElsewhere))
    expect(row.props.accessibilityLabel).toContain(measuredElsewhere)
  })
})

describe('What changed, for someone whose review day still has Activity', () => {
  let ids = 0
  // What sync tells the quit plan after a pull.
  const pulls = new Set<() => void>()
  beforeEach(() => pulls.clear())
  const paused = 'Not counted in your score right now: Activity.'
  const question = `${paused} There's one question about it.`

  /** The app's first start after the update: the review day's row was saved while no answer counted as "No". */
  const start = async (wheelchair: boolean | null, node: (onOpen: jest.Mock) => React.JSX.Element, { score = 80, setup = {}, around = (app) => app }: { score?: number; setup?: CheckInSetup; around?: (app: ReactNode) => ReactNode } = {}) => {
    const repository = createScoreSnapshotRepository(await openAgreedDatabase())
    const pillarFractions = { activity: 0.9, smokeFree: 1, alcohol: 1, body: 1, mood: 0.75, familyFriends: 0.8 }
    await repository.saveScoreSnapshot(
      reviewDay,
      { score, configVersion: calculateScore({ ageYears: 60, sex: 'male', country: 'GB', wheelchair: false }).configVersion, measuredCount: 6, pillarFractions },
      { updatedAt: 't', newId: () => `row-${(ids += 1)}`, deviceId: 'this-phone' },
    )
    const app = setUp(wheelchair, setup)
    if (app.quitPlanStore) {
      app.quitPlanStore.onExternalChange = (listener) => {
        pulls.add(listener)
        return () => pulls.delete(listener)
      }
    }
    app.store.scoreSnapshots = createScoreSnapshotStore(repository, { now: () => now, newId: () => `s-${(ids += 1)}`, deviceId: 'this-phone' })
    const onOpen = jest.fn()
    await render(<>{around(<app.Providers><ProfileProbe />{node(onOpen)}</app.Providers>)}</>)
    for (let tick = 0; tick < 30; tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 10)))
    return { ...app, onOpen, repository }
  }
  const info = (onOpen: jest.Mock) => <ScoreInfoScreen onOpen={onOpen} onBack={jest.fn()} />
  const why = (onOpen: jest.Mock) => <WhyScoreMovedScreen onOpen={onOpen} onBack={jest.fn()} />

  it('without an answer, How your score works names the question and leads to it', async () => {
    const { onOpen } = await start(null, info)
    expect(screen.getByTestId('scoreInfo.screen.change.paused.activity')).toHaveTextContent(question)
    expect(screen.queryByText(/recent data/)).toBeNull()
    await fireEvent.press(screen.getByText('Answer the question'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'area', pillar: 'activity' })
  })

  it('without an answer, Why your score moved does the same, with fewer than 6 areas too', async () => {
    const { onOpen, repository } = await start(null, why)
    expect(screen.getByTestId('progress.why.state.building')).toBeOnTheScreen()
    const line = screen.getByTestId('progress.why.change.paused.activity')
    expect(within(line).getByText(question)).toBeOnTheScreen()
    expect(within(line).getByText('Answer the question')).toBeOnTheScreen()
    expect(line.props.accessibilityLabel).toBe(`${question} Answer the question`)
    await fireEvent.press(line)
    expect(onOpen).toHaveBeenCalledWith({ to: 'area', pillar: 'activity' })
    expect((await repository.listScoreSnapshots(reviewDay, reviewDay))[0]?.pillarFractions).toHaveProperty('activity')
  })

  it.each([
    ['How your score works', info, 'scoreInfo.screen.change.paused.activity'],
    ['Why your score moved', why, 'progress.why.change.paused.activity'],
  ])('after "Yes", %s says it in one sentence, without the question', async (_name, node, testID) => {
    await start(true, node)
    expect(screen.getByTestId(testID)).toBeOnTheScreen()
    expect(screen.getByText(paused)).toBeOnTheScreen()
    expect(screen.queryByText('Answer the question')).toBeNull()
    expect(screen.queryByText(/one question|recent data/)).toBeNull()
  })

  // The weekly score isn't read in these two, maybe not until the next start. What is known must not wait for it.
  describe('Why your score moved while the weekly score can\'t be read', () => {
    const expectBuildingAlone = () => {
      expect(screen.queryByTestId('progress.why.state.loading')).toBeNull()
      expect(screen.getByTestId('progress.why.state.building')).toBeOnTheScreen()
      expect(screen.queryByTestId('progress.why.change.paused.activity')).toBeNull()
    }
    beforeEach(() => {
      jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    })

    it('the review days can\'t be read: building at once, and what changed once they are', async () => {
      const days: { retry?: () => void } = {}
      let fails = true
      const store: ReviewDaysStore = {
        load: async () => {
          if (fails) throw new Error('disk')
          return historyFromSetup('sun')
        },
        change: async () => undefined,
      }
      const openStore = async () => store
      const Days = () => {
        days.retry = useReviewDays().retry
        return null
      }
      await start(null, (onOpen) => <><Days />{why(onOpen)}</>, { around: (app) => <ReviewDaysProvider openStore={openStore}>{app}</ReviewDaysProvider> })
      expectBuildingAlone()
      fails = false
      await act(async () => days.retry?.())
      await settle()
      expect(screen.getByTestId('progress.why.state.building')).toBeOnTheScreen()
      expect(screen.getByTestId('progress.why.change.paused.activity')).toBeOnTheScreen()
    })

    it('the quit plan can\'t be read again: building at once', async () => {
      const seen: { plan?: ReturnType<typeof useQuitPlan>; days?: ReturnType<typeof useReviewDays> } = {}
      let show: () => void = () => undefined
      let history: ReviewDayHistory = historyFromSetup('sun')
      const store: ReviewDaysStore = {
        load: async () => history,
        change: async (entry) => {
          history = withReviewDay(history, entry)
        },
      }
      const openStore = async () => store
      const Later = ({ children }: { children: ReactNode }) => {
        const [isShown, setIsShown] = useState(false)
        seen.plan = useQuitPlan()
        seen.days = useReviewDays()
        show = () => setIsShown(true)
        return isShown ? <>{children}</> : null
      }
      const { quitPlanStore } = await start(null, (onOpen) => <Later>{why(onOpen)}</Later>, {
        setup: { tobacco: { status: 'never', quitDate: null, products: [], smokingAtHome: false, answeredOn: '2026-11-20', stoppedAgo: null } },
        around: (app) => <ReviewDaysProvider openStore={openStore}>{app}</ReviewDaysProvider>,
      })
      jest.spyOn(quitPlanStore!, 'load').mockRejectedValue(new Error('database is locked'))
      await act(async () => pulls.forEach((listener) => listener()))
      await settle()
      expect(seen.plan?.status).toBe('error')
      // Another day to compare with: the weekly score is read again only when the quit plan is.
      await act(async () => void (await seen.days?.change?.({ fromDay: '2026-11-24', day: 'sat' })))
      await settle()
      await act(async () => show())
      await settle()
      expectBuildingAlone()
    })
  })

  it('Why your score moved follows an answer given from its link', async () => {
    await start(null, why)
    await answerInProfile(true)
    expect(screen.getByText(paused)).toBeOnTheScreen()
    expect(screen.queryByText('Answer the question')).toBeNull()
    await answerInProfile(false)
    expect(screen.queryByTestId('progress.why.change.paused.activity')).toBeNull()
  })

  it('after "No" nothing changed: Activity counts', async () => {
    await start(false, info)
    expect(screen.queryByTestId('scoreInfo.screen.change.paused.activity')).toBeNull()
  })

  it.each([
    ['az', /Hərəkət sahəsi hazırda balınıza hesablanmır\. Bununla bağlı bir sual var\./, 'Suala cavab verin'],
    ['ja', /活動量は、今はスコアに入っていません。これについて、質問が1つあります。/, '質問に答える'],
  ])('in %s', async (language, text, link) => {
    await start(null, info, { setup: { language } })
    expect(screen.getByTestId('scoreInfo.screen.change.paused.activity')).toHaveTextContent(text)
    expect(screen.getByText(link)).toBeOnTheScreen()
  })
})

it('today is the check-in day the tests expect', () => {
  expect(checkInDayFor(now)).toBe(today)
})

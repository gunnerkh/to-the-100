import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import type { PillarId } from '@tothe100/core-scoring'
import { createFocusDaysRepository, createFocusRepository, createWeeklyAnswersRepository } from '@tothe100/platform-storage'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn, type CheckInSetup } from './checkInTestHarness'
import { StyleSheet } from 'react-native'
import { AreaDetailScreen, MealLogProvider, ScoreInfoScreen, WhyMattersScreen } from './components'
import { NextStepCard } from './components/AreaDetailScreen/NextStepCard'
import type { NextStep } from './areaDetail'
import { colors, focusLibrary } from './consts'
import { useCheckIn } from './hooks'
import { glyph } from './iconTestHarness'
import { expectEndFlushLink, expectFlushLink } from './linkTestHarness'
import { createMemoryMealLogStore } from './mealLogTestHarness'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { setUpWeeklyReview } from './weeklyReviewTestHarness'
import type * as WindowTestHarness from './windowTestHarness'
import { watchWindows } from './windowTestHarness'

jest.mock('./components/AppModal', () => jest.requireActual<typeof WindowTestHarness>('./windowTestHarness').createWatchedAppModal())

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))
beforeEach(() => {
  mockFontScale = 1
})

// Monday 30 November 2026, 15:00 (the harness clock).
const today = '2026-11-30'

const neverSmoker: CheckInSetup['onboarding'] = {
  tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
  alcohol: 'noOrRarely',
  profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' },
}

// Answers to our three alcohol questions that leave "An alcohol-free day" open.
const drinker: CheckInSetup['onboarding'] = { ...neverSmoker, alcohol: 'yes', drinking: { days: '2', usual: '2', most: '3' } }

const sleepNight = (offset: number) => ({
  sleepStart: new Date(2026, 10, 29 + offset, 23, 0).toISOString(),
  sleepEnd: new Date(2026, 10, 30 + offset, 7, 0).toISOString(),
})
const foodAnswers = { goodGroups: ['vegetables', 'fruit', 'fishSeafood'], limitAnswer: false }

const renderArea = async (pillar: PillarId, setup: CheckInSetup = {}) => {
  const { Providers, store } = setUpCheckIn({ onboarding: neverSmoker, ...setup })
  const onOpen = jest.fn()
  const onBack = jest.fn()
  const mealLogs = createMemoryMealLogStore()
  await render(
    <Providers>
      <MealLogProvider openStore={async () => mealLogs}>
        <AreaDetailScreen pillar={pillar} onOpen={onOpen} onBack={onBack} />
      </MealLogProvider>
    </Providers>,
  )
  await screen.findByTestId(`area.detail.pillar.${pillar}`)
  return { onOpen, onBack, store }
}

const settle = async (stateID: string) => screen.findByTestId(stateID)

describe('Area detail: Not added (S3, test 5)', () => {
  it('Health numbers: "Add a reading" opens blood pressure entry, and each row opens its own number (health-numbers 3)', async () => {
    const { onOpen } = await renderArea('healthNumbers')
    await settle('area.detail.state.notAdded')
    await fireEvent.press(screen.getByTestId('area.detail.nextStep.addReading'))
    expect(onOpen).toHaveBeenLastCalledWith({ to: 'healthNumberEntry', number: 'bloodPressure' })
    expectEndFlushLink('area.detail.readingAdd.cholesterol')
    await fireEvent.press(screen.getByTestId('area.detail.readingAdd.cholesterol'))
    expect(onOpen).toHaveBeenLastCalledWith({ to: 'healthNumberEntry', number: 'cholesterol' })
  })

  it('Purpose never answered: how to add it with "Add now", the weight and the not-counted line, no 0 anywhere', async () => {
    const { onOpen } = await renderArea('purpose')
    await settle('area.detail.state.notAdded')

    expect(screen.getByTestId('area.detail.title')).toHaveTextContent('Purpose')
    expect(screen.getByTestId('area.detail.level')).toHaveTextContent('Not added yet')
    // Not added stays plain text (4.2): no pill.
    expect(screen.queryByTestId('area.detail.levelPill')).toBeNull()
    expect(screen.getByText('Answer 2 short questions. About 30 seconds.')).toBeOnTheScreen()
    expect(screen.getByText("Areas you haven't added don't lower your score.")).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.weight')).toHaveTextContent('Purpose is worth up to 3 of the 100 points in your score.')
    expect(screen.getByText("Not counted yet. Areas you haven't added don't lower your score.")).toBeOnTheScreen()
    expect(screen.queryByTestId('area.detail.data')).toBeNull()
    expect(screen.queryByText(/ of 3 points/)).toBeNull()

    await fireEvent.press(screen.getByTestId('area.detail.nextStep.addNow'))
    expect(onOpen).toHaveBeenLastCalledWith({ to: 'addQuestion', question: 'purpose' })
  })

  it('has one primary button at most', async () => {
    await renderArea('mood')
    await settle('area.detail.state.notAdded')
    const buttons = screen.getAllByRole('button').filter((button) => button.props.testID?.startsWith('area.detail.nextStep.'))
    expect(buttons).toHaveLength(1)
  })
})

describe('Area detail: Building (S4, tests 7 and 8)', () => {
  it('Sleep on 2 nights with today confirmed: the progress, and nothing more to do today', async () => {
    await renderArea('sleep', { records: [-1, 0].map((offset) => checkInRecord(addDays(today, offset), sleepNight(offset))) })
    await settle('area.detail.state.building')

    expect(screen.getByTestId('area.detail.level')).toHaveTextContent('Building · 2 of 4 nights')
    expect(screen.getByText('2 of 4 nights so far. Sleep joins your score at 4.')).toBeOnTheScreen()
    expect(screen.getByText('Nothing more to do today.')).toBeOnTheScreen()
    expect(screen.queryByTestId('area.detail.nextStep.startCheckIn')).toBeNull()
    // Your data shows the nights that have a value; a night with nothing is "—", never 0.
    expect(screen.getByTestId('area.detail.data.row0')).toHaveTextContent('Today so far8 h 0 min')
    expect(screen.getByTestId('area.detail.data.row2')).toHaveTextContent('Sat 28 Nov—')
    expect(screen.getByTestId('area.detail.data.row2').props.accessibilityLabel).toMatch(/nothing recorded\.$/)
  })

  // RF-105: the spoken date of a data row follows the phone's region, not the language alone.
  it.each([
    ['GB', 'day before month', /^Saturday 28 November\b/],
    ['US', 'month before day', /^Saturday, November 28\b/],
  ])('a %s phone: the spoken data-row date reads %s', async (region, _order, spoken) => {
    const records = [-1, 0].map((offset) => checkInRecord(addDays(today, offset), sleepNight(offset)))
    await renderArea('sleep', { records, services: { region } })
    await settle('area.detail.state.building')
    expect(screen.getByTestId('area.detail.data.row2').props.accessibilityLabel).toMatch(spoken)
  })

  it('Food with today still open offers the check-in', async () => {
    const { onOpen } = await renderArea('food', { records: [checkInRecord(addDays(today, -1), foodAnswers)] })
    await settle('area.detail.state.building')

    expect(screen.getByText('1 of 3 days so far. Food joins your score at 3.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('area.detail.nextStep.startCheckIn'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'checkIn' })
  })
})

// looks-2026-12-25: screens-1.html 6 and notes.md 18.
describe('Area detail: the Morning Garden look', () => {
  const hidden = { includeHiddenElements: true }
  const styleOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID, hidden).props.style)
  const threeDays = { records: [-2, -1, 0].map((offset) => checkInRecord(addDays(today, offset), foodAnswers)) }

  it.each([
    ['sleep', 'moon-outline'],
    ['food', 'restaurant-outline'],
    ['mood', 'happy-outline'],
  ] as const)("%s: Home's icon in the same circle, hidden from the screen reader", async (pillar, icon) => {
    await renderArea(pillar)
    // iOS reads the first, Android the second.
    expect(screen.getByTestId('area.detail.picture', hidden).props).toMatchObject({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' })
    expect(styleOf('area.detail.picture')).toMatchObject({ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.light.areaCircle })
    expect(screen.getByTestId('area.detail.picture.icon', hidden)).toHaveTextContent(glyph(icon))
    expect(styleOf('area.detail.picture.icon')).toMatchObject({ fontSize: 28, color: colors.light.text })
  })

  it('beside the name, and above it from 150% text', async () => {
    await renderArea('food')
    expect(styleOf('area.detail.header').flexDirection).toBe('row')
    mockFontScale = 1.5
    await renderArea('food')
    expect(styleOf('area.detail.header').flexDirection).toBe('column')
  })

  // Jest has no layout: this holds the rule that puts a pill alone on its line at the left, and beside the name at the right.
  it('the pill wraps under the name to the left, with nothing pushing it to the right', async () => {
    await renderArea('food', threeDays)
    await screen.findByTestId(/^area\.detail\.state\.(partial|full)$/)
    expect(styleOf('area.detail.header.text')).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' })
    expect(styleOf('area.detail.level')?.marginStart).toBeUndefined()
  })

  it.each<[string, NextStep]>([
    ['turnOn', { kind: 'scoreOff' }],
    ['seeWhy', { kind: 'scorePaused' }],
    ['seeFocus', { kind: 'focus', actionKey: 'common.yes', daysDone: 1, target: 5 }],
  ])('the next step link "%s" lines up with the text of its card', async (link, step) => {
    const { Providers } = setUpCheckIn({ onboarding: neverSmoker })
    await render(
      <Providers>
        <NextStepCard step={step} pillar="food" area="Food" locale="en-GB" onOpen={jest.fn()} onOpenHealth={jest.fn()} onMakeFocus={jest.fn()} />
      </Providers>,
    )
    await screen.findByTestId(`area.detail.nextStep.${link}`)
    expectFlushLink(`area.detail.nextStep.${link}`)
  })

  it('the points have a bar as long as their share, which the screen reader skips', async () => {
    await renderArea('food', threeDays)
    await screen.findByTestId(/^area\.detail\.state\.(partial|full)$/)
    const [, points, max] = /(\d+) of (\d+) points/.exec(screen.getByText(/^\d+ of 15 points$/).props.children as string)!
    expect(screen.queryByTestId('area.detail.points.bar')).toBeNull()
    const bar = screen.getByTestId('area.detail.points.bar', hidden)
    expect(StyleSheet.flatten(bar.props.style).height).toBe(8)
    const fill = StyleSheet.flatten((bar.children[0] as typeof bar).props.style)
    expect(fill).toMatchObject({ width: `${Math.round((Number(points) / Number(max)) * 100)}%`, borderRadius: 4 })
  })

  it('no bar when weight numbers are hidden', async () => {
    await renderArea('body', { onboarding: { ...neverSmoker, profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: true } } })
    await settle('area.detail.state.partial')
    expect(screen.queryByTestId('area.detail.points.bar', hidden)).toBeNull()
  })

  it('the parts share one card, with a line only between them', async () => {
    await renderArea('food', threeDays)
    await screen.findByTestId(/^area\.detail\.state\.(partial|full)$/)
    const rows = screen.getByTestId('area.detail.whatCounts.card').children as ReturnType<typeof screen.getByTestId>[]
    expect(rows.length).toBeGreaterThan(1)
    expect(rows.map((row) => StyleSheet.flatten(row.props.style)?.borderTopWidth ?? 0)).toEqual(rows.map((_, index) => (index === 0 ? 0 : 1)))
  })
})

describe('Area detail: Building, the parts the daily check-in fills', () => {
  it('Food: each row is one element that says so, no "Add", no line about parts not added', async () => {
    await renderArea('food', { records: [checkInRecord(addDays(today, -1), foodAnswers)] })
    await screen.findByTestId('area.detail.state.building')
    expect(screen.getByTestId('area.detail.part.goodGroups').props.accessibilityLabel).toBe(
      'Good food groups. Vegetables, fruit, whole grains, beans and soy, nuts and seeds, fish, and olive, rapeseed (canola) or sesame oil. Asked in your daily check-in',
    )
    expect(screen.getByTestId('area.detail.part.limitFoods').props.accessibilityLabel).toMatch(/Asked in your daily check-in$/)
    expect(screen.queryByTestId(/^area\.detail\.addPart\./)).toBeNull()
    expect(screen.queryByTestId('area.detail.gapHelper')).toBeNull()
    expect(screen.queryByText('Not added yet')).toBeNull()
  })

  it('Not added stays as it was', async () => {
    await renderArea('food')
    await screen.findByTestId('area.detail.state.notAdded')
    expect(screen.queryByText('Asked in your daily check-in')).toBeNull()
    expect(screen.getByTestId('area.detail.addPart.goodGroups')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.gapHelper')).toBeOnTheScreen()
  })
})

describe('Area detail: measured', () => {
  it('Food on 3 days: level, status lines, a focus idea and the points', async () => {
    await renderArea('food', { records: [-2, -1, 0].map((offset) => checkInRecord(addDays(today, offset), foodAnswers)) })
    const state = await screen.findByTestId(/^area\.detail\.state\.(partial|full)$/)

    expect(screen.getByTestId('area.detail.level')).toBeOnTheScreen()
    expect(within(state).getByTestId('area.detail.part.goodGroups').props.accessibilityLabel).toContain('3 a day on average, 3 days logged')
    expect(screen.getByTestId('area.detail.nextStep.makeFocus').props.accessibilityLabel).toBe('Make it my focus: Vegetables at two meals a day')
    expect(screen.getByText(/^\d+ of 15 points$/)).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.source')).toHaveTextContent('From your check-ins')
    expect(screen.getByTestId('area.detail.data')).toBeOnTheScreen()
  })

  // RF-57 (Halimat H-11): the level is the same pill as the Home row (section 3), not plain text.
  it('Food on 3 days: the level is the Home level pill', async () => {
    await renderArea('food', { records: [-2, -1, 0].map((offset) => checkInRecord(addDays(today, offset), foodAnswers)) })
    await screen.findByTestId(/^area\.detail\.state\.(partial|full)$/)

    const pill = within(screen.getByTestId('area.detail.level')).getByTestId('area.detail.levelPill')
    expect(pill).toHaveTextContent(/^(Getting started|Good|Great)$/)
  })

  it('Dr. Fatima 5.4: drinks on 6 of the last 7 days show the talk-to-a-doctor line in Alcohol, as plain text', async () => {
    const records = [-5, -4, -3, -2, -1, 0].map((offset) => checkInRecord(addDays(today, offset), { drinks: 3 }))
    await renderArea('alcohol', { onboarding: drinker, records })
    expect(await screen.findByTestId('area.detail.alcoholCaution')).toHaveTextContent(
      'If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day.',
    )
    expect(screen.queryByText('An alcohol-free day')).toBeNull()
  })

  it('no caution line with drinks on 5 of 7 days', async () => {
    const records = [-4, -3, -2, -1, 0].map((offset) => checkInRecord(addDays(today, offset), { drinks: 3 }))
    await renderArea('alcohol', { onboarding: drinker, records })
    await screen.findByTestId('area.detail.title')
    expect(screen.queryByTestId('area.detail.alcoholCaution')).toBeNull()
  })

  // One entry for each check-in day, the oldest first and today last.
  it.each<[string, (number | null)[], string, boolean]>([
    ['only 6 days answered', [3, 0, 0, 3, 0, 3], 'Choose a smaller glass', false],
    ['test 2, 7 days answered, drinks on 5', [3, 3, 0, 3, 0, 3, 3], 'An alcohol-free day', false],
    ['test 3, 7 days answered, drinks on 6', [3, 3, 0, 3, 3, 3, 3], 'Choose a smaller glass', true],
    ['test 4, one day missing, drinks on 3', [9, 9, null, 0, 0, 0, 9], 'Choose a smaller glass', false],
    ['test 5, today unanswered, drinks on 3 of the 7 days before', [9, 0, 9, 0, 0, 9, 0, null], 'An alcohol-free day', false],
    ['test 6, today unanswered, drinks on all 6 days before', [0, 3, 3, 3, 3, 3, 3, null], 'Choose a smaller glass', true],
  ])('RF-146, %s: the next step in Alcohol and the note', async (_name, drinksAnswers, idea, showsNote) => {
    const records = drinksAnswers.map((drinks, index) => checkInRecord(addDays(today, index - drinksAnswers.length + 1), { drinks }))
    await renderArea('alcohol', { onboarding: drinker, records })
    const button = await screen.findByTestId('area.detail.nextStep.makeFocus')
    expect(button.props.accessibilityLabel).toBe(`Make it my focus: ${idea}`)
    expect(screen.queryByTestId('area.detail.alcoholCaution') !== null).toBe(showsNote)
  })

  it('RF-146, test 1, day 1: Alcohol has no idea yet and no note', async () => {
    await renderArea('alcohol', { onboarding: drinker, records: [checkInRecord(today, { drinks: 9 })] })
    await screen.findByTestId('area.detail.state.building')
    expect(screen.queryByTestId('area.detail.nextStep.makeFocus')).toBeNull()
    expect(screen.queryByTestId('area.detail.alcoholCaution')).toBeNull()
  })

  it.each(['noOrRarely', null] as const)('RF-146, test 8, setup answer %s: no Alcohol idea and no note', async (alcohol) => {
    await renderArea('alcohol', { onboarding: { ...neverSmoker, alcohol } })
    await screen.findByTestId(/^area\.detail\.state\.(partial|full|notAdded)$/)
    expect(screen.queryByTestId('area.detail.nextStep.makeFocus')).toBeNull()
    expect(screen.queryByTestId('area.detail.alcoholCaution')).toBeNull()
  })

  it('RF-146: "No or rarely" in setup but drinks logged on 6 of 7 days: the note, and no Alcohol idea', async () => {
    const records = [3, 3, 3, 0, 3, 3, 3].map((drinks, index) => checkInRecord(addDays(today, index - 6), { drinks }))
    await renderArea('alcohol', { onboarding: { ...neverSmoker, alcohol: 'noOrRarely' }, records })
    expect(await screen.findByTestId('area.detail.alcoholCaution')).toBeOnTheScreen()
    expect(screen.queryByTestId('area.detail.nextStep.makeFocus')).toBeNull()
  })

  it.each([
    ['still offered', 0, 'alcohol.oneMoreFreeDay'],
    ['not offered any more', 3, 'activity.walkAfterLunch'],
  ] as const)('RF-146, the idea is %s when the change is confirmed', async (_name, drinksToday, savedAction) => {
    const now = new Date(2026, 11, 2, 14, 0)
    const day = '2026-12-02'
    const records = [0, 3, 3, 3, 3, 3, 0].map((drinks, index) => checkInRecord(addDays(day, index - 6), { drinks }))
    const harness = await setUpWeeklyReview({
      now,
      onboarding: drinker,
      records,
      seed: (db) =>
        createFocusRepository(db).saveFocus(
          { weekStart: '2026-11-30', pillar: 'activity', action: 'activity.walkAfterLunch', progressDays: 0, dismissedPillars: [] },
          { updatedAt: '2026-11-30T10:00:00.000Z', newId: () => 'seed-1' },
        ),
    })
    const checkIn = { answer: (async () => false) as ReturnType<typeof useCheckIn>['answer'] }
    const Probe = () => {
      checkIn.answer = useCheckIn().answer
      return null
    }
    await render(
      <harness.Providers>
        <Probe />
        <AreaDetailScreen pillar="alcohol" onOpen={jest.fn()} onBack={jest.fn()} />
      </harness.Providers>,
    )
    const button = await screen.findByTestId('area.detail.nextStep.makeFocus')
    expect(button.props.accessibilityLabel).toBe('Make it my focus: An alcohol-free day')
    await fireEvent.press(button)
    await screen.findByTestId('area.changeFocus.confirm')
    await act(async () => checkIn.answer(day, { drinks: drinksToday }))
    await fireEvent.press(screen.getByTestId('area.changeFocus.confirm'))
    await waitFor(() => expect(screen.queryByTestId('area.changeFocus')).toBeNull())
    await act(async () => undefined)
    const rows = await harness.db.getAll<{ action: string }>("SELECT action FROM focus WHERE week_start = '2026-11-30'")
    expect(rows.map(({ action }) => action)).toEqual([savedAction])
  })

  it('the "change focus" sheet opens again after "keep", with nothing there while closed', async () => {
    const windows = watchWindows()
    const harness = await setUpWeeklyReview({
      now: new Date(2026, 10, 30, 15, 0),
      onboarding: neverSmoker,
      records: [-2, -1, 0].map((offset) => checkInRecord(addDays(today, offset), foodAnswers)),
      seed: (db) =>
        createFocusRepository(db).saveFocus(
          { weekStart: '2026-11-30', pillar: 'activity', action: 'activity.walkAfterLunch', progressDays: 0, dismissedPillars: [] },
          { updatedAt: '2026-11-30T10:00:00.000Z', newId: () => 'seed-1' },
        ),
    })
    await render(
      <harness.Providers>
        <AreaDetailScreen pillar="food" onOpen={jest.fn()} onBack={jest.fn()} />
      </harness.Providers>,
    )
    await screen.findByTestId('area.detail.nextStep.makeFocus')
    for (let time = 0; time < 2; time += 1) {
      expect(screen.queryAllByTestId(/^area\.changeFocus/, { includeHiddenElements: true })).toEqual([])
      await fireEvent.press(screen.getByTestId('area.detail.nextStep.makeFocus'))
      expect(await screen.findByTestId('area.changeFocus.keep')).toBeOnTheScreen()
      await fireEvent.press(screen.getByTestId('area.changeFocus.keep'))
    }
    expect(screen.queryAllByTestId(/^area\.changeFocus/, { includeHiddenElements: true })).toEqual([])
    windows.expectNoneRemovedOpen()
  })

  describe('"Make it my focus" saves for the week the person is choosing for', () => {
    const sunday = '2026-12-06'
    const thisWeek = '2026-11-30'
    const nextWeek = '2026-12-07'
    const walk = { pillar: 'activity', action: 'activity.walkAfterLunch' } as const
    const bedtime = { pillar: 'sleep', action: 'sleep.sameBedtime' } as const

    const openFood = async (rows: readonly { weekStart: string; pillar: PillarId; action: string }[], wheelchair: boolean | null) => {
      const harness = await setUpWeeklyReview({
        now: new Date(2026, 11, 6, 15, 0),
        onboarding: { ...neverSmoker, profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair, hideWeight: false } },
        records: [-2, -1, 0].map((offset) => checkInRecord(addDays(sunday, offset), foodAnswers)),
        seed: async (db) => {
          for (const row of rows) {
            await createFocusRepository(db).saveFocus({ ...row, progressDays: 0, dismissedPillars: [] }, { updatedAt: '2026-11-30T10:00:00.000Z', newId: () => row.weekStart })
          }
        },
      })
      await render(
        <harness.Providers>
          <AreaDetailScreen pillar="food" onOpen={jest.fn()} onBack={jest.fn()} />
        </harness.Providers>,
      )
      await fireEvent.press(await screen.findByTestId('area.detail.nextStep.makeFocus'))
      const savedRows = async () =>
        (await harness.repositories.focus.listFocus('2026-11-01', '2026-12-31'))
          .map(({ weekStart, pillar }) => `${weekStart} ${pillar}`)
          .sort()
      return { savedRows }
    }

    it("next week's focus saved and shown: the sheet and the toast say next week, and only that row changes", async () => {
      const { savedRows } = await openFood([{ ...bedtime, weekStart: thisWeek }, { ...walk, weekStart: nextWeek }], false)
      const sheet = within(await screen.findByTestId('area.changeFocus'))
      expect(sheet.getByText("Change next week's focus")).toBeOnTheScreen()
      expect(sheet.getByText('Your new focus starts tomorrow.')).toBeOnTheScreen()
      expect(sheet.queryByText(/starts today/)).toBeNull()
      await fireEvent.press(screen.getByTestId('area.changeFocus.confirm'))
      expect(await screen.findByTestId('home.toast.focusSaved')).toHaveTextContent(/Next week's focus: /)
      expect(await savedRows()).toEqual([`${thisWeek} sleep`, `${nextWeek} food`])
    })

    it("next week's focus saved but hidden: it is replaced without a sheet, so tomorrow has a focus", async () => {
      const { savedRows } = await openFood([{ ...bedtime, weekStart: thisWeek }, { ...walk, weekStart: nextWeek }], null)
      expect(await screen.findByTestId('home.toast.focusSaved')).toHaveTextContent(/Next week's focus: /)
      expect(screen.queryByTestId('area.changeFocus')).toBeNull()
      expect(await savedRows()).toEqual([`${thisWeek} sleep`, `${nextWeek} food`])
    })

    it('an ordinary week: the sheet says today, and this week is saved', async () => {
      const { savedRows } = await openFood([{ ...bedtime, weekStart: thisWeek }], false)
      const sheet = within(await screen.findByTestId('area.changeFocus'))
      expect(sheet.getByText("Change this week's focus?")).toBeOnTheScreen()
      expect(sheet.getByText(/^Your new focus starts today\./)).toBeOnTheScreen()
      await fireEvent.press(screen.getByTestId('area.changeFocus.confirm'))
      expect(await screen.findByTestId('home.toast.focusSaved')).toHaveTextContent(/This week's focus: /)
      expect(await savedRows()).toEqual([`${thisWeek} food`])
    })

    it('a focus with an idea this app does not know is named by its area in the sheet', async () => {
      await openFood([{ weekStart: thisWeek, pillar: 'sleep', action: 'sleep.fromANewerApp' }], false)
      const sheet = within(await screen.findByTestId('area.changeFocus'))
      expect(sheet.getByText(/\bSleep\b/)).toBeOnTheScreen()
    })

    it('a one-off idea done five focus weeks before next week is offered again', async () => {
      const done = { weekStart: '2026-11-02', day: '2026-11-03', action: 'smokeFree.smokeFreeHome', source: 'tap', markedOn: '2026-11-03' } as const
      const options = { updatedAt: '2026-11-30T10:00:00.000Z', newId: () => 'done-1' }
      const harness = await setUpWeeklyReview({
        now: new Date(2026, 11, 6, 15, 0),
        onboarding: { ...neverSmoker, tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: true } },
        records: [checkInRecord(sunday, foodAnswers)],
        seed: async (db) => {
          for (const weekStart of ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', thisWeek, nextWeek]) {
            await createFocusRepository(db).saveFocus({ ...bedtime, weekStart, progressDays: 0, dismissedPillars: [] }, { ...options, newId: () => weekStart })
          }
          await createFocusDaysRepository(db).insertFocusDays([done], options)
        },
      })
      await render(
        <harness.Providers>
          <AreaDetailScreen pillar="smokeFree" onOpen={jest.fn()} onBack={jest.fn()} />
        </harness.Providers>,
      )
      expect(await screen.findByTestId('area.detail.nextStep.makeFocus')).toBeOnTheScreen()
    })
  })

  // RF-262.
  describe('after "Save my week": the area page of next week\'s focus', () => {
    const sunday = '2026-12-06'
    const walk = { pillar: 'activity', action: 'activity.walkAfterLunch' } as const
    const [foodIdea = '', otherFoodIdea = ''] = focusLibrary.filter(({ pillar }) => pillar === 'food').map(({ id }) => id)
    const food = { pillar: 'food', action: foodIdea } as const
    const thisWeek = '2026-11-30'
    const nextWeek = '2026-12-07'

    type Row = { weekStart: string; pillar: PillarId; action: string }
    const openArea = async (pillar: PillarId, rows: readonly Row[], { now = new Date(2026, 11, 6, 15, 0), wheelchair = false as boolean | null } = {}) => {
      const harness = await setUpWeeklyReview({
        now,
        onboarding: { ...neverSmoker, profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair, hideWeight: false } },
        records: [-2, -1, 0].map((offset) => checkInRecord(addDays(sunday, offset), foodAnswers)),
        seed: async (db) => {
          for (const row of rows) {
            await createFocusRepository(db).saveFocus({ ...row, progressDays: 0, dismissedPillars: [] }, { updatedAt: '2026-11-30T10:00:00.000Z', newId: () => row.weekStart })
          }
          await createWeeklyAnswersRepository(db).markCompleted(thisWeek, '2026-12-06T14:00:00.000Z', { updatedAt: 't', newId: () => 'week' })
        },
      })
      await render(
        <harness.Providers>
          <AreaDetailScreen pillar={pillar} onOpen={jest.fn()} onBack={jest.fn()} />
        </harness.Providers>,
      )
      await screen.findByTestId('area.detail.nextStep')
      return harness
    }
    const cardTexts = () =>
      within(screen.getByTestId('area.detail.nextStep'))
        .getAllByText(/.+/)
        .map((line) => line.props.children)
    const nextLines = ['Your next step', "Next week's focus", expect.any(String), 'Starts tomorrow']

    it('shows the idea and that it starts tomorrow, with no button, day count or link', async () => {
      await openArea('food', [{ ...walk, weekStart: thisWeek }, { ...food, weekStart: nextWeek }])
      expect(await screen.findByTestId('area.detail.nextStep.nextFocus')).toBeOnTheScreen()
      expect(cardTexts()).toEqual(nextLines)
      expect(within(screen.getByTestId('area.detail.nextStep')).queryAllByRole('button')).toEqual([])
      expect(within(screen.getByTestId('area.detail.nextStep')).queryAllByRole('link')).toEqual([])
    })

    it("wins over this week's focus in the same area", async () => {
      await openArea('food', [{ ...food, action: otherFoodIdea, weekStart: thisWeek }, { ...food, weekStart: nextWeek }])
      expect(await screen.findByTestId('area.detail.nextStep.nextFocus')).toBeOnTheScreen()
      expect(screen.queryByTestId('area.detail.nextStep.isFocus')).toBeNull()
    })

    it('another area still offers its idea', async () => {
      await openArea('food', [{ weekStart: nextWeek, pillar: 'sleep', action: 'sleep.sameBedtime' }])
      expect(await screen.findByTestId('area.detail.nextStep.makeFocus')).toBeOnTheScreen()
      expect(screen.queryByTestId('area.detail.nextStep.nextFocus')).toBeNull()
    })

    it('a hidden walking focus for next week is not shown: the food page with a walking idea keeps its offer', async () => {
      await openArea('food', [{ weekStart: nextWeek, pillar: 'food', action: walk.action }], { wheelchair: null })
      expect(await screen.findByTestId('area.detail.nextStep.makeFocus')).toBeOnTheScreen()
      expect(screen.queryByTestId('area.detail.nextStep.nextFocus')).toBeNull()
    })

    it('appears right after "Make it my focus" that day, with the toast', async () => {
      await openArea('food', [])
      await fireEvent.press(await screen.findByTestId('area.detail.nextStep.makeFocus'))
      expect(await screen.findByTestId('home.toast.focusSaved')).toHaveTextContent(/Next week's focus: /)
      expect(await screen.findByTestId('area.detail.nextStep.nextFocus')).toBeOnTheScreen()
      expect(cardTexts()).toEqual(nextLines)
    })

    it.each([
      ['03:59', new Date(2026, 11, 7, 3, 59), 'nextFocus', 'isFocus'],
      ['04:00', new Date(2026, 11, 7, 4, 0), 'isFocus', 'nextFocus'],
    ])('at %s the next morning', async (_time, now, shown, gone) => {
      await openArea('food', [{ ...food, weekStart: nextWeek }], { now })
      expect(await screen.findByTestId(`area.detail.nextStep.${shown}`)).toBeOnTheScreen()
      expect(screen.queryByTestId(`area.detail.nextStep.${gone}`)).toBeNull()
    })
  })

  it('Alcohol for a non-drinker: the answer, no list and no alcohol-free count (test 23)', async () => {
    await renderArea('alcohol')
    await screen.findByTestId(/^area\.detail\.state\.(partial|full)$/)

    expect(screen.getByTestId('area.detail.part.pattern').props.accessibilityLabel).toContain("You told us you don't drink")
    expect(screen.queryByTestId('area.detail.data')).toBeNull()
  })

  it('Body with "Hide weight numbers": level kept, points replaced by the hidden line (test 17)', async () => {
    const { onOpen } = await renderArea('body', { onboarding: { ...neverSmoker, profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: true } } })
    await settle('area.detail.state.partial')

    expect(screen.getByTestId('area.detail.level')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.pointsHidden')).toHaveTextContent('Points are hidden because you chose to hide weight numbers.')
    expect(screen.queryByText(/ of \d+ points$/)).toBeNull()
    // The waist was never added: a gap line with "Add" and the helper, never "missing".
    expect(screen.getByTestId('area.detail.part.waistToHeight')).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('area.detail.addPart.waistToHeight'))
    expect(onOpen).toHaveBeenLastCalledWith({ to: 'addQuestion', question: 'waist' })
    expect(screen.getByTestId('area.detail.gapHelper')).toHaveTextContent("Parts you haven't added don't lower this area.")
  })
})

describe('Area detail: Smoke-free (section 11, test 22)', () => {
  it('a current smoker sees the quit plan, no points lines, and when points start', async () => {
    const { onOpen } = await renderArea('smokeFree', {
      onboarding: { ...neverSmoker, tobacco: { ...emptyTobacco, status: 'yes', products: ['cigarettes'], perDay: 10, smokeAtHome: true } },
    })
    await settle('area.detail.state.quitPlan')

    expect(screen.getByTestId('area.detail.level')).toHaveTextContent('Quit plan')
    // RF-57: the same outlined pill as Home, without Home's "›" (the header is not a link).
    expect(screen.getByTestId('area.detail.levelPill')).toHaveTextContent('Quit plan')
    expect(screen.getByText("When you're ready, a quit plan helps one day at a time.")).toBeOnTheScreen()
    expect(screen.queryByText(/of 13/)).toBeNull()
    expect(screen.getByText('Points start the day after your quit date and rise over the years after.')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.part.smokeFreeHome')).toHaveTextContent('Your answer: someone smokes inside your home')
    await fireEvent.press(screen.getByTestId('area.detail.nextStep.startQuit'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'quitSetup' })
  })

  const smoker = { ...neverSmoker, tobacco: { ...emptyTobacco, status: 'yes' as const, products: ['cigarettes' as const], perDay: 10, smokeAtHome: false } }

  it('quit plan day 1 (decision 54): today is the quit date, no points yet, and they start on day 2 from the check-in day start', async () => {
    await renderArea('smokeFree', { onboarding: smoker, settings: { quitDate: today, extrasTurnedOn: false } })
    await settle('area.detail.state.quitPlan')

    expect(screen.getByText('Day 1 of your quit plan. Your Smoke-free points start on day 2, from 04:00.')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.pointsFromQuit')).toHaveTextContent('Points start on day 2 of your quit plan, from 04:00.')
    expect(screen.queryByText('Points start the day after your quit date and rise over the years after.')).toBeNull()
    expect(screen.queryByText(/of 13/)).toBeNull()
    expect(screen.queryByTestId('area.detail.nextStep.startQuit')).toBeNull()
  })

  // RF-108: the day-start time in the next-step card and the points section follows the phone's region.
  it.each([
    ['GB', '04:00'],
    ['US', '4:00 AM'],
  ])('quit plan day 1 on a %s phone: the next step and the points line give the day start as %s', async (region, time) => {
    await renderArea('smokeFree', { onboarding: smoker, settings: { quitDate: today, extrasTurnedOn: false }, services: { region } })
    await settle('area.detail.state.quitPlan')

    expect(screen.getByText(`Day 1 of your quit plan. Your Smoke-free points start on day 2, from ${time}.`)).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.pointsFromQuit')).toHaveTextContent(`Points start on day 2 of your quit plan, from ${time}.`)
  })

  it('quit plan day 2: the quit date has passed, so the area scores as quit under 1 year with its points lines', async () => {
    await renderArea('smokeFree', { onboarding: smoker, settings: { quitDate: addDays(today, -1), extrasTurnedOn: false } })
    await screen.findByTestId(/^area\.detail\.state\.(partial|full)$/)

    expect(screen.getByText(/^\d+ of 13 points$/)).toBeOnTheScreen()
    expect(screen.queryByTestId('area.detail.pointsFromQuit')).toBeNull()
  })
})

describe('Area detail: score off, Mood, error (tests 16 and 24)', () => {
  it('with the score off: no level, points, data or statuses; the weight line and Turn it on', async () => {
    const { onOpen } = await renderArea('sleep', { consent: false })
    await settle('area.detail.state.scoreOff')

    expect(screen.queryByTestId('area.detail.level')).toBeNull()
    expect(screen.getByText('Your score is off')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.weight')).toHaveTextContent('Sleep is worth up to 8 of the 100 points in your score.')
    expect(screen.queryByTestId('area.detail.data')).toBeNull()
    expect(screen.queryByText(/ points$/)).toBeNull()
    await fireEvent.press(screen.getByTestId('area.detail.nextStep.turnOn'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'scoreConsent' })
  })

  // RF-57 (Halimat H-11): What counts stays with the score off, as part names and help lines from the config (4.2).
  it('with the score off: What counts lists the part names and help lines, with no status or gap lines', async () => {
    await renderArea('sleep', { consent: false })
    await settle('area.detail.state.scoreOff')

    const whatCounts = screen.getByTestId('area.detail.whatCounts')
    expect(within(whatCounts).getByText('What counts')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.part.duration').props.accessibilityLabel).toBe('Sleep length')
    // Nothing in the app fills Regular times yet.
    expect(screen.queryByTestId('area.detail.part.regularity')).toBeNull()
    expect(screen.getByTestId('area.detail.part.rested').props.accessibilityLabel).toBe('Feeling rested. The optional faces on the sleep card')
    expect(screen.queryByText('Not added yet')).toBeNull()
    expect(screen.queryByTestId('area.detail.gapHelper')).toBeNull()
    expect(screen.queryByTestId(/^area\.detail\.addPart\./)).toBeNull()
  })

  it('with the score off: parts that cannot be added stay out of What counts (Fitness: cardio fitness, functional test)', async () => {
    await renderArea('fitness', { consent: false })
    await settle('area.detail.state.scoreOff')

    expect(screen.queryByTestId('area.detail.part.cardio')).toBeNull()
    expect(screen.getByTestId('area.detail.part.strength')).toBeOnTheScreen()
    expect(screen.queryByTestId('area.detail.part.functional')).toBeNull()
  })

  it('Mood shows Need help? straight after the header, also with the score off', async () => {
    const { onOpen } = await renderArea('mood', { consent: false })
    await settle('area.detail.state.scoreOff')
    await fireEvent.press(screen.getByTestId('area.detail.needHelp'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'needHelp' })
  })

  it('shows the error with Try again when the check-ins cannot be read', async () => {
    const { Providers, store } = setUpCheckIn({ onboarding: neverSmoker })
    store.loadDays = async () => {
      throw new Error('locked')
    }
    await render(
      <Providers>
        <AreaDetailScreen pillar="mood" onOpen={jest.fn()} onBack={jest.fn()} />
      </Providers>,
    )
    await settle('area.detail.state.error')
    expect(screen.getByText("Couldn't load this area. Try again.")).toBeOnTheScreen()
    expectFlushLink('area.detail.tryAgain')
    expect(screen.getByTestId('area.detail.needHelp')).toBeOnTheScreen()
  })

  it('Back and the two links', async () => {
    const { onOpen, onBack } = await renderArea('purpose')
    await settle('area.detail.state.notAdded')
    await fireEvent.press(screen.getByTestId('area.back'))
    expect(onBack).toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('area.detail.whyMatters'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'why', pillar: 'purpose' })
    await fireEvent.press(screen.getByTestId('area.detail.howScoreWorks'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'howScoreWorks' })
  })
})

describe('How your score works (section 14, tests 25 and 26)', () => {
  const renderInfo = async (setup: CheckInSetup = {}) => {
    const { Providers } = setUpCheckIn({ onboarding: neverSmoker, ...setup })
    const onOpen = jest.fn()
    await render(
      <Providers>
        <ScoreInfoScreen onOpen={onOpen} onBack={jest.fn()} />
      </Providers>,
    )
    await screen.findByTestId('scoreInfo.screen')
    return { onOpen }
  }

  it('explains the method: groups, weights, research words and the K5 line; no method link in v1', async () => {
    const { onOpen } = await renderInfo()

    expect(await screen.findByText('4 of 11 areas measured.')).toBeOnTheScreen()
    expect(screen.getByText('Physical · 39 points')).toBeOnTheScreen()
    expect(screen.getByText('Daily habits · 34 points')).toBeOnTheScreen()
    expect(screen.getByText('Mind and people · 17 points')).toBeOnTheScreen()
    expect(screen.getByText('Health numbers · 10 points')).toBeOnTheScreen()
    expect(screen.getByTestId('scoreInfo.area.alcohol')).toHaveTextContent(/Up to 6 points · Research: Moderate/)
    expect(screen.getByTestId('scoreInfo.area.fitness')).toHaveTextContent(/Functional test \(2 points\): coming soon/)
    expect(screen.getByTestId('scoreInfo.area.smokeFree')).toHaveTextContent(
      /For people who smoke, this area counts 0 points until the day after their quit date\. From then it gives part of the points, with more after 1, 5 and 15 years\./,
    )
    expect(screen.queryByText(/Research: Good/)).toBeNull()
    expect(screen.getByText(/doesn't diagnose anything or predict how long you'll live/)).toBeOnTheScreen()
    expect(screen.getByTestId('scoreInfo.screen.footer')).toHaveTextContent('A habits score, not a medical test.')
    expect(screen.queryByText('Full method and sources')).toBeNull()

    await fireEvent.press(screen.getByTestId('scoreInfo.area.purpose'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'area', pillar: 'purpose' })
  })

  it('with the score off, the first line is "Your score is off · Turn it on" and the rest stays', async () => {
    const { onOpen } = await renderInfo({ consent: false })
    await fireEvent.press(await screen.findByTestId('scoreInfo.turnOn'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'scoreConsent' })
    expect(screen.getByTestId('scoreInfo.area.sleep')).toBeOnTheScreen()
  })
})

describe('Why this matters (section 12)', () => {
  it('shows the why line, the research line and the sources', async () => {
    const { Providers } = setUpCheckIn({ onboarding: neverSmoker })
    await render(
      <Providers>
        <WhyMattersScreen pillar="smokeFree" onOpen={jest.fn()} onBack={jest.fn()} />
      </Providers>,
    )
    expect(await screen.findByTestId('area.why.title')).toHaveTextContent('Why Smoke-free matters')
    expect(screen.getByTestId('area.why.text')).toHaveTextContent(/the points go up at 1, 5 and 15 years/)
    expect(screen.getByTestId('area.why.evidence')).toHaveTextContent(/Research: Strong/)
    expect(screen.getByTestId('area.why.source0')).toHaveTextContent('Jha et al., NEJM 2013')
  })
})

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import {
  createCheckInRepository as createCheckIns,
  createHealthNumberSettingsRepository as createSettings,
  createHealthNumbersRepository as createReadings,
  createPeriodicAnswersRepository as createPeriodic,
  createWeeklyAnswersRepository,
  eraseHealthData,
  type HealthNumberInput,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import { StyleSheet } from 'react-native'
import { areasNow, newTestId, setUpAreasToAdd, type AreasToAddSetup } from './areasToAddTestHarness'
import { addDays } from './checkInAnswers'
import { AddEntryScreen, AreaDetailScreen, AreasToAddScreen, HomeScreen } from './components'
import { colors } from './consts'
import { emptyAnswers, emptyBaseline, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { joinCharacters } from './japaneseBreaks'
import { createFakeHealthAdapter } from './onboardingTestHarness'
import { openTestDatabase } from './sync/testDatabase'
import { purposeAnswer } from './weeklyReview'

// The Home card, the list and the area pages of Areas to add (home-and-pillars A2, A3, A9; pillar-detail 5) on the app's
// own stores and database. Wednesday 2 December 2026, 15:00.
const today = '2026-12-02'

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockFontScale }),
}))
let mockScheme: 'light' | 'dark' = 'light'
jest.mock('./hooks/useAppColorScheme', () => ({ useAppColorScheme: () => mockScheme }))

// RF-120: sql.js compiles its WebAssembly on the first open.
beforeAll(async () => {
  await (await openTestDatabase()).close()
})
beforeEach(() => {
  mockFontScale = 1
  mockScheme = 'light'
})

const profile = (change: Partial<OnboardingAnswers['profile']>): OnboardingAnswers['profile'] => ({ ...emptyAnswers.profile, ...change })
// Smoke-free, Family and friends, Body: 3 areas.
const threeAreas: Partial<OnboardingAnswers> = {
  tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' },
  profile: profile({ heightCm: 170, weightKg: 72 }),
}
const reading = (measuredOn: string, change: Partial<HealthNumberInput> = {}): HealthNumberInput => ({
  numberType: 'blood_pressure',
  value: 131,
  valueSecondary: 83,
  unit: 'mmHg',
  measuredOn,
  inTargetRange: 'yes',
  source: 'manual',
  ...change,
})
const writeOptions = { updatedAt: areasNow.toISOString(), newId: newTestId }

const strengthAnswered = async (db: SqlDatabase) => void (await createWeeklyAnswersRepository(db).saveAnswers('2026-11-30', { strengthDays: 2 }, writeOptions))
// 3 answered days, one of them with drinks.
const drinksRecently = async (db: SqlDatabase) => {
  for (const [back, drinks] of [[1, 0], [2, 3], [3, 0]] as const) await createCheckIns(db).saveAnswers(addDays(today, -back), { drinks }, writeOptions)
}

type App = Awaited<ReturnType<typeof setUpAreasToAdd>>
const saveReading = (app: App, input: HealthNumberInput) =>
  act(async () => {
    await app.readings.insertReading(input, writeOptions)
    app.readingChanges.notify()
  })

const renderList = async (setup: AreasToAddSetup = {}) => {
  const app = await setUpAreasToAdd(setup)
  const onOpen = jest.fn()
  const onHome = jest.fn()
  await render(
    <app.Providers>
      <AreasToAddScreen onOpen={onOpen} onBack={jest.fn()} onHome={onHome} />
    </app.Providers>,
  )
  if (setup.consent !== false) await screen.findByTestId('area.add.measured')
  return { ...app, onOpen, onHome }
}
const renderHome = async (setup: AreasToAddSetup = {}) => {
  const app = await setUpAreasToAdd(setup)
  const onOpen = jest.fn()
  await render(
    <app.Providers>
      <HomeScreen onOpen={onOpen} />
    </app.Providers>,
  )
  await screen.findByTestId(/^home\.score\.state\.(building|number|off)$/)
  return { ...app, onOpen }
}
const renderArea = async (pillar: Parameters<typeof AreaDetailScreen>[0]['pillar'], setup: AreasToAddSetup = {}) => {
  const app = await setUpAreasToAdd(setup)
  const onOpen = jest.fn()
  await render(
    <app.Providers>
      <AreaDetailScreen pillar={pillar} onOpen={onOpen} onBack={jest.fn()} />
    </app.Providers>,
  )
  await screen.findByTestId(/^area\.detail\.state\.(notAdded|building|partial|full)$/)
  return { ...app, onOpen }
}

const press = (testID: string) => fireEvent.press(screen.getByTestId(testID))
// "area.add.row.purpose" in the order of the page.
const rows = () => screen.getAllByTestId(/^area\.add\.row\.[A-Za-z]+$/).map((row) => (row.props.testID as string).replace('area.add.row.', ''))
const fillingIn = () => screen.queryAllByTestId(/^area\.add\.fillingIn\./).map((row) => (row.props.testID as string).replace('area.add.fillingIn.', ''))

describe('the list (A3)', () => {
  it('one row with a primary button, the others as whole rows, and what fills in; together with measured 11', async () => {
    const { onOpen } = await renderList({ onboarding: threeAreas })
    expect(screen.getByTestId('area.add.measured')).toHaveTextContent('3 of 11 areas measured.')
    expect(rows()).toEqual(['purpose', 'activity', 'strength', 'healthNumbers', 'alcohol'])
    expect(fillingIn()).toEqual(['food', 'sleep', 'mood'])
    expect(3 + rows().length + fillingIn().length).toBe(11)
    expect(screen.getByTestId('area.add.row.purpose.button')).toHaveTextContent('Add now')
    await press('area.add.row.purpose.button')
    expect(onOpen).toHaveBeenLastCalledWith({ to: 'addQuestion', question: 'purpose' })
    expect(screen.getByTestId('area.add.row.strength.button').props.accessibilityRole).toBe('button')
    expect(screen.getByLabelText('Purpose. Answer 2 short questions. About 30 seconds.')).toBeOnTheScreen()
    await press('area.add.row.healthNumbers.button')
    expect(onOpen).toHaveBeenLastCalledWith({ to: 'healthNumberEntry', number: null })
    // Drawn with "check-in" in one piece; a screen reader gets the plain line (Halimat, 26 Dec).
    const food = screen.getByTestId('area.add.fillingIn.food')
    expect(food).toHaveTextContent(/today's c\u2060h\u2060e\u2060c\u2060k\u2060-\u2060i\u2060n\./)
    expect(food.props.accessibilityLabel).toMatch(/today's check-in\.$/)
    await press('area.add.fillingIn.food')
    expect(onOpen).toHaveBeenLastCalledWith({ to: 'area', pillar: 'food' })
  })

  it('11h: "Add 2 more" only while 2 areas that count at once are left', async () => {
    const { baseline: _closePeople, ...withoutFamily } = threeAreas
    await renderList({ onboarding: { ...withoutFamily, alcohol: 'noOrRarely', profile: profile({ heightCm: 170, weightKg: 72 }) } })
    expect(screen.getByTestId('area.add.measured')).toHaveTextContent('3 of 11 areas measured.')
  })

  it('a reading in the target range measures Health numbers at once', async () => {
    const app = await renderList({ onboarding: threeAreas })
    await saveReading(app, reading('2026-12-01'))
    await waitFor(() => expect(screen.getByTestId('area.add.measured')).toHaveTextContent('4 of 11 areas measured.'))
    expect(rows()).not.toContain('healthNumbers')
    expect(fillingIn()).not.toContain('healthNumbers')
  })

  it('a reading with "No" moves Health numbers to filling in with its line, at once', async () => {
    const app = await renderList({ onboarding: threeAreas })
    await saveReading(app, reading('2026-12-01', { inTargetRange: 'no' }))
    await waitFor(() => expect(rows()).not.toContain('healthNumbers'))
    expect(fillingIn()).toContain('healthNumbers')
    expect(screen.getByTestId('area.add.fillingIn.healthNumbers')).toHaveTextContent(/Your reading is saved\. It doesn't count in your score right now\./)
    expect(screen.getByTestId('area.add.measured')).toHaveTextContent('3 of 11 areas measured.')
    expect(screen.queryByText(/131|83/)).toBeNull()
  })

  it('the same with "Not sure", and "Delete my health information" makes it an item again', async () => {
    const app = await renderList({ onboarding: threeAreas, seed: async (db) => void (await createReadings(db).insertReading(reading('2026-12-01', { inTargetRange: 'not_sure' }), writeOptions)) })
    expect(fillingIn()).toContain('healthNumbers')
    await act(async () => {
      await eraseHealthData(app.db, { at: 't2', serverErasePending: false })
      app.readingChanges.notify()
    })
    await waitFor(() => expect(rows()).toContain('healthNumbers'))
  })

  it.each([
    ['366 days old', reading(addDays(today, -366)), false],
    ['blood sugar, left out of the score', reading('2026-12-01', { numberType: 'hba1c', value: 5.6, valueSecondary: null, unit: 'percent' }), true],
  ] as const)('a reading %s: still an item', async (_name, input, leavesOutSugar) => {
    await renderList({
      onboarding: threeAreas,
      seed: async (db) => {
        await createReadings(db).insertReading(input, writeOptions)
        if (leavesOutSugar) await createSettings(db).saveSettings({ bloodSugarLeftOut: true, bloodSugarLeftOutOn: today }, writeOptions)
      },
    })
    expect(rows()).toContain('healthNumbers')
    expect(fillingIn()).not.toContain('healthNumbers')
    if (leavesOutSugar) expect(screen.getByText('Blood pressure or cholesterol, if you have a recent reading.')).toBeOnTheScreen()
  })

  it('score off: Home at once, with nothing shown', async () => {
    const { onHome } = await renderList({ consent: false })
    await waitFor(() => expect(onHome).toHaveBeenCalledTimes(1))
    expect(screen.queryByTestId('area.add')).toBeNull()
  })

  it.each((['en', 'az', 'ja'] as const).flatMap((language) => (['light', 'dark'] as const).map((scheme) => [language, scheme] as const)))(
    'at 195%% text in %s, %s: nothing has a line limit, one primary button, no "0"',
    async (language, scheme) => {
      mockFontScale = 1.95
      mockScheme = scheme
      await renderList({ onboarding: threeAreas, language })
      const texts = within(screen.getByTestId('area.add')).getAllByText(/./)
      for (const text of texts) expect(text.props.numberOfLines).toBeUndefined()
      const primary = screen.getAllByRole('button').filter((button) => StyleSheet.flatten(button.props.style)?.backgroundColor === colors[scheme].accent)
      expect(primary).toHaveLength(1)
      expect(screen.queryByText(/(^|\s)0(\s|$)/)).toBeNull()
    },
  )
})

describe('the Home card (A2)', () => {
  it('names one area, with a secondary button; "Not now" shows the next one and keeps the count', async () => {
    const { onOpen } = await renderHome({ onboarding: threeAreas })
    expect(screen.getByText('Areas to add · 5 left')).toBeOnTheScreen()
    expect(screen.getByTestId('home.areasToAdd.item.purpose', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByLabelText('Purpose. Answer 2 short questions. About 30 seconds.')).toBeOnTheScreen()
    await press('home.areasToAdd.add')
    expect(onOpen).toHaveBeenLastCalledWith({ to: 'addQuestion', question: 'purpose' })
    await press('home.areasToAdd.notNow')
    expect(screen.queryByTestId('home.areasToAdd.item.purpose', { includeHiddenElements: true })).toBeNull()
    expect(screen.getByText('Areas to add · 5 left')).toBeOnTheScreen()
  })

  it('A9 case 12: with weight numbers hidden Body is counted but never suggested', async () => {
    await renderHome({ onboarding: { ...threeAreas, profile: profile({ hideWeight: true }), baseline: emptyBaseline } })
    const shown: string[] = []
    while (screen.queryByTestId('home.areasToAdd')) {
      shown.push((screen.getByTestId(/^home\.areasToAdd\.item\./, { includeHiddenElements: true }).props.testID as string).replace('home.areasToAdd.item.', ''))
      await press('home.areasToAdd.notNow')
    }
    expect(shown).not.toContain('body')
    // Before there is a score a reading is never suggested: it may not count.
    expect(shown).not.toContain('healthNumbers')
    expect(shown).toEqual(expect.arrayContaining(['purpose', 'closePeople', 'strength', 'alcohol']))
  })

  it('a newer "No" takes the sixth area away: the number goes, and a newer "Yes" brings it back', async () => {
    const app = await renderHome({
      onboarding: { ...threeAreas, alcohol: 'noOrRarely' },
      seed: async (db) => {
        await createPeriodic(db).saveAnswer(purposeAnswer([4, 4], '2026-11-29'), writeOptions)
        await createReadings(db).insertReading(reading('2026-11-30'), writeOptions)
      },
    })
    expect(await screen.findByTestId('home.score.state.number')).toBeOnTheScreen()
    await saveReading(app, reading('2026-12-01', { inTargetRange: 'no' }))
    expect(await screen.findByTestId('home.score.state.building')).toBeOnTheScreen()
    expect(screen.queryByTestId('home.score.state.number')).toBeNull()
    await saveReading(app, reading('2026-12-02'))
    expect(await screen.findByTestId('home.score.state.number')).toBeOnTheScreen()
  })

  it('score off: no card', async () => {
    await renderHome({ consent: false })
    expect(screen.queryByTestId('home.areasToAdd')).toBeNull()
  })

  it('A9 case 11g: Your areas tell saved, building and not added apart for a screen reader', async () => {
    const app = await renderHome({ onboarding: threeAreas })
    expect(screen.getByTestId('home.area.healthNumbers').props.accessibilityLabel).toBe('Health numbers, not added yet')
    await saveReading(app, reading('2026-12-01', { inTargetRange: 'no' }))
    await waitFor(() => expect(screen.getByTestId('home.area.healthNumbers').props.accessibilityLabel).toBe('Health numbers, saved, not measured right now'))
    await saveReading(app, reading('2026-12-02'))
    await waitFor(() => expect(screen.getByTestId('home.area.healthNumbers').props.accessibilityLabel).not.toMatch(/not measured/))
  })
})

describe('the weight from setup stops counting after 90 days (RF-210)', () => {
  // Setup finished on 20 November 2026: the last day that counts is 18 February 2027.
  const lastDay = new Date(2027, 1, 18, 15, 0)
  const dayAfter = new Date(2027, 1, 19, 15, 0)
  const lastAdded = 'Last added November 2026. You can add a new one.'
  // Everything the Home card can offer, in order.
  const suggestions = async () => {
    const shown: Record<string, string> = {}
    while (screen.queryByTestId('home.areasToAdd')) {
      const id = (screen.getByTestId(/^home\.areasToAdd\.item\./, { includeHiddenElements: true }).props.testID as string).replace('home.areasToAdd.item.', '')
      shown[id] = within(screen.getByTestId('home.areasToAdd')).queryByText(lastAdded) ? 'expired' : 'other'
      await press('home.areasToAdd.notNow')
    }
    return shown
  }
  const typedWeight = (answeredOn: string) => async (db: SqlDatabase) =>
    void (await createPeriodic(db).saveAnswer({ answerType: 'weight', answeredOn, value: 71, itemAnswers: null }, writeOptions))

  it("Home's card offers it from day 91, not on day 90", async () => {
    await renderHome({ onboarding: threeAreas, now: lastDay })
    expect(await suggestions()).not.toHaveProperty('body')
    await screen.unmount()
    await renderHome({ onboarding: threeAreas, now: dayAfter })
    expect(await suggestions()).toHaveProperty('body', 'expired')
  })

  it('the list says when it was added', async () => {
    await renderList({ onboarding: threeAreas, now: dayAfter })
    expect(within(screen.getByTestId('area.add.row.body')).getByText(lastAdded)).toBeOnTheScreen()
  })

  it('the list asks for the weight again with the height, when that is missing too', async () => {
    await renderList({ onboarding: { ...threeAreas, profile: profile({ weightKg: 72 }) }, now: dayAfter })
    expect(within(screen.getByTestId('area.add.row.body')).getByText('Add your height and weight.')).toBeOnTheScreen()
  })

  it("Body's page says when it was added, with the question", async () => {
    const { onOpen } = await renderArea('body', { onboarding: threeAreas, now: dayAfter })
    expect(screen.getAllByText(lastAdded).length).toBeGreaterThan(0)
    await press('area.detail.nextStep.addNow')
    expect(onOpen).toHaveBeenLastCalledWith({ to: 'addQuestion', question: 'weight' })
  })

  it('a newer weight typed since then counts instead', async () => {
    await renderList({ onboarding: threeAreas, now: dayAfter, seed: typedWeight('2027-01-10') })
    expect(rows()).not.toContain('body')
  })

  it('weekly answers that could not be read: no month, as a newer weight may be among them', async () => {
    const app = await setUpAreasToAdd({ onboarding: threeAreas, now: dayAfter, seed: typedWeight('2027-01-10') })
    jest.spyOn(app.weekly, 'load').mockRejectedValue(new Error('disk'))
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    await render(<app.Providers><AreaDetailScreen pillar="body" onOpen={jest.fn()} onBack={jest.fn()} /></app.Providers>)
    await screen.findByTestId('area.detail.state.error')
    expect(screen.queryByText(/Last added/)).toBeNull()
    warn.mockRestore()
  })
})

// Only the drawn text has joiners (Halimat, 26 Dec); a screen reader and the walk-throughs get the plain one.
describe('Japanese words that stay in one piece', () => {
  const asDrawn = { normalizer: (text: string) => text }
  const helper = '追加していない項目があっても、スコアは下がりません。'
  const drawnHelper = `追加していない項目があっても、スコアは${joinCharacters('下がりません。')}`
  const noLabelHasJoiners = () => {
    const labelled = screen.getAllByLabelText(/./)
    expect(labelled.length).toBeGreaterThan(3)
    for (const { props } of labelled) expect(props.accessibilityLabel ?? '').not.toContain('\u2060')
  }

  it.each([
    ['ios', 'ヘルスケアと連携する'],
    ['android', 'ヘルスコネクトと連携する'],
  ] as const)('%s: the button on Home and the line under it', async (platform, label) => {
    const setup: AreasToAddSetup = { onboarding: { ...threeAreas, profile: profile({ heightCm: 170, weightKg: 72, wheelchair: false }), mainFocus: 'energy' }, language: 'ja', services: { healthAdapter: createFakeHealthAdapter(platform) } }
    const drawnLabel = label.replace('連携する', joinCharacters('連携する'))
    const { onOpen } = await renderHome(setup)
    while (!screen.queryByTestId('home.areasToAdd.item.activity', { includeHiddenElements: true })) await press('home.areasToAdd.notNow')
    const button = screen.getByTestId('home.areasToAdd.add')
    expect(within(button).getByText(drawnLabel, asDrawn)).toBeOnTheScreen()
    expect(button.props.accessibilityLabel).toBe(label)
    expect(screen.getByText(drawnHelper, asDrawn).props.accessibilityLabel).toBe(helper)
    noLabelHasJoiners()
    await fireEvent.press(button)
    expect(onOpen).toHaveBeenLastCalledWith({ to: 'connectHealth' })
  })

  it('the same button in the list', async () => {
    const { onOpen } = await renderList({
      onboarding: { ...threeAreas, profile: profile({ heightCm: 170, weightKg: 72, wheelchair: false }), mainFocus: 'energy' },
      language: 'ja',
      services: { healthAdapter: createFakeHealthAdapter('ios') },
      seed: async (db) => void (await createPeriodic(db).saveAnswer({ answerType: 'purpose', answeredOn: '2026-12-01', value: 4, itemAnswers: [4, 4] }, writeOptions)),
    })
    const button = screen.getByTestId('area.add.row.activity.button')
    expect(within(button).getByText(`ヘルスケアと${joinCharacters('連携する')}`, asDrawn)).toBeOnTheScreen()
    expect(button.props.accessibilityLabel).toBe('ヘルスケアと連携する')
    noLabelHasJoiners()
    await fireEvent.press(button)
    expect(onOpen).toHaveBeenLastCalledWith({ to: 'connectHealth' })
  })

  it('the list: the line about the score, Mood and Health numbers', async () => {
    await renderList({ onboarding: threeAreas, language: 'ja' })
    expect(screen.getByText(drawnHelper, asDrawn).props.accessibilityLabel).toBe(helper)
    const mood = screen.getByTestId('area.add.fillingIn.mood')
    expect(within(mood).getByText(`今日のチェックで、今の気分をタップして${joinCharacters('ください。')}`, asDrawn)).toBeOnTheScreen()
    const numbers = screen.getByTestId('area.add.row.healthNumbers.button')
    expect(within(numbers).getByText(`血圧、血糖値、コレステロールのうち、最近の${joinCharacters('数値')}があれば追加できます。`, asDrawn)).toBeOnTheScreen()
    noLabelHasJoiners()
  })
})

describe('the area pages ask only for what can be answered there (RF-198)', () => {
  it.each([
    ['smokeFree', 'tobacco'],
    ['fitness', 'strength'],
    ['familyFriends', 'closePeople'],
    ['purpose', 'purpose'],
    ['body', 'weight'],
    ['alcohol', 'alcohol'],
  ] as const)('%s with setup skipped: "Add now" opens %s', async (pillar, question) => {
    const { onOpen } = await renderArea(pillar)
    await press('area.detail.nextStep.addNow')
    expect(onOpen).toHaveBeenLastCalledWith({ to: 'addQuestion', question })
  })

  it.each([
    ['fitness', { seed: strengthAnswered }, 'Your answer counts from your review day. This area is measured once you have 2 weekly answers.'],
    ['alcohol', { onboarding: { alcohol: 'noOrRarely' as const }, seed: drinksRecently }, 'This area updates by itself 7 days after your last check-in with drinks.'],
  ] as const)('%s, answered but not measured: only that line, no button and no "so far"', async (pillar, setup, line) => {
    await renderArea(pillar, setup)
    expect(screen.getByTestId('area.detail.nextStep.saved')).toHaveTextContent(line)
    expect(screen.getByTestId('area.detail.level')).toHaveTextContent('Saved, not measured right now')
    expect(screen.queryByText(/(days|weeks) so far|of 4 days|of 2 weeks/)).toBeNull()
    expect(screen.queryByTestId('area.detail.nextStep.addNow')).toBeNull()
    expect(screen.queryByTestId('area.detail.nextStep.startCheckIn')).toBeNull()
    expect(screen.queryByText(/Not counted yet/)).toBeNull()
    // The other part of Fitness can still be added; Alcohol has no other.
    expect(screen.queryAllByTestId('area.detail.gapHelper')).toHaveLength(pillar === 'fitness' ? 1 : 0)
  })

  it('nothing saved: "Not counted yet" and the line about parts stay', async () => {
    await renderArea('alcohol')
    expect(screen.getByText(/Not counted yet/)).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.gapHelper')).toBeOnTheScreen()
  })

  it('Health numbers with a reading that does not count: its date and answer, never its value; the line once, on the card', async () => {
    await renderArea('healthNumbers', { seed: async (db) => void (await createReadings(db).insertReading(reading('2026-12-01', { inTargetRange: 'no' }), writeOptions)) })
    expect(screen.getByTestId('area.detail.reading.bloodPressure')).toHaveTextContent(/Measured .*1 .*Dec.*In the target range your doctor gave you: No$/)
    expect(screen.getByTestId('area.detail.reading.cholesterol')).toHaveTextContent(/Not added yet/)
    expect(screen.queryByText(/131/)).toBeNull()
    expect(screen.getAllByText("Your reading is saved. It doesn't count in your score right now.")).toHaveLength(1)
    expect(screen.getByTestId('area.detail.nextStep.saved')).toHaveTextContent("Your reading is saved. It doesn't count in your score right now.")
    expect(screen.queryByText(/Not counted yet/)).toBeNull()
  })

  it('Health numbers with one that counts and one that does not: the line is on the second, and the next step asks for the third', async () => {
    const { onOpen } = await renderArea('healthNumbers', {
      seed: async (db) => {
        await createReadings(db).insertReading(reading('2026-12-01', { inTargetRange: 'not_sure' }), writeOptions)
        await createReadings(db).insertReading(reading('2026-11-20', { numberType: 'ldl_cholesterol', value: 2.6, valueSecondary: null, unit: 'mmol/L' }), writeOptions)
      },
    })
    const pressure = screen.getByTestId('area.detail.reading.bloodPressure')
    expect(pressure).toHaveTextContent(/Ask your doctor what your target is\..*It doesn't count in your score right now\./)
    expect(screen.getByTestId('area.detail.reading.cholesterol')).toHaveTextContent(/In the target range your doctor gave you: Yes$/)
    expect(screen.queryByTestId('area.detail.nextStep.saved')).toBeNull()
    await press('area.detail.nextStep.addReading')
    expect(onOpen).toHaveBeenLastCalledWith({ to: 'healthNumberEntry', number: 'bloodSugar' })
  })

  it('an answer that no longer counts says when it was added, with "Add now"', async () => {
    const { onOpen } = await renderArea('purpose', {
      seed: async (db) =>
        void (await createPeriodic(db).saveAnswer({ answerType: 'purpose', answeredOn: '2026-04-10', value: 4, itemAnswers: [4, 4] }, writeOptions)),
    })
    expect(screen.getByText('Last added April 2026. You can add a new one.')).toBeOnTheScreen()
    await press('area.detail.addPart.purpose')
    expect(onOpen).toHaveBeenLastCalledWith({ to: 'addQuestion', question: 'purpose' })
  })
})

describe('"Start check-in" only while its question is there (RF-208)', () => {
  // Yesterday's food and drinks are answered; the areas are still building.
  const building = (hours: number): AreasToAddSetup => ({
    now: new Date(2026, 11, 2, hours, 0),
    onboarding: { alcohol: 'yes' },
    seed: async (db) => void (await createCheckIns(db).saveAnswers('2026-12-01', { drinks: 1, goodGroups: ['fruit'], limitAnswer: false }, writeOptions)),
  })

  it.each([
    ['food', 'The food question comes back at 12:00.'],
    ['alcohol', /comes? back at 12:00\./],
  ] as const)('%s at 08:00: no button, and when the question comes back', async (pillar, line) => {
    await renderArea(pillar, building(8))
    expect(screen.queryByTestId('area.detail.nextStep.startCheckIn')).toBeNull()
    expect(screen.getByText(line)).toBeOnTheScreen()
  })

  it.each(['food', 'alcohol'] as const)('%s at 12:00: "Start check-in"', async (pillar) => {
    const { onOpen } = await renderArea(pillar, building(12))
    await press('area.detail.nextStep.startCheckIn')
    expect(onOpen).toHaveBeenLastCalledWith({ to: 'checkIn' })
    expect(screen.queryByText(/12:00/)).toBeNull()
  })

  describe('left open past 12:00', () => {
    // The app's own timer, a second after 12:00, with nothing else changing.
    const openBeforeNoon = () => {
      const clock = { now: new Date(2026, 11, 2, 11, 59, 59, 900) }
      const setup: AreasToAddSetup = { ...building(8), now: clock.now, services: { now: () => clock.now } }
      const passNoon = () => {
        clock.now = new Date(2026, 11, 2, 12, 0, 1)
      }
      return { setup, passNoon }
    }
    const wait = { timeout: 4000 }

    it.each(['food', 'alcohol'] as const)('%s: "Start check-in" comes by itself', async (pillar) => {
      const { setup, passNoon } = openBeforeNoon()
      await renderArea(pillar, setup)
      expect(screen.queryByTestId('area.detail.nextStep.startCheckIn')).toBeNull()
      passNoon()
      expect(await screen.findByTestId('area.detail.nextStep.startCheckIn', {}, wait)).toBeOnTheScreen()
      expect(screen.queryByText(/12:00/)).toBeNull()
    })

    it("Home's Today card counts the food and drinks questions again", async () => {
      const { setup, passNoon } = openBeforeNoon()
      await renderHome(setup)
      expect(await screen.findByText('2 questions')).toBeOnTheScreen()
      passNoon()
      expect(await screen.findByText('4 questions', {}, wait)).toBeOnTheScreen()
    })
  })
})

describe('from the page to the answer and back (A9 case 3)', () => {
  it('Purpose: both answers, then the page shows the level', async () => {
    const app = await renderArea('purpose')
    const onClose = jest.fn()
    await screen.rerender(
      <app.Providers>
        <AddEntryScreen question="purpose" onOpenAlcoholQuestion={jest.fn()} onClose={onClose} onHome={jest.fn()} />
      </app.Providers>,
    )
    await fireEvent.press(await screen.findByTestId('area.add.answer.4'))
    await press('area.add.answer.4')
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
    await screen.rerender(
      <app.Providers>
        <AreaDetailScreen pillar="purpose" onOpen={jest.fn()} onBack={jest.fn()} />
      </app.Providers>,
    )
    expect(await screen.findByTestId('area.detail.state.full')).toBeOnTheScreen()
  })
})

describe('saved readings that could not be read', () => {
  const setUpFailing = async () => {
    const app = await setUpAreasToAdd({ onboarding: threeAreas, seed: async (db) => void (await createReadings(db).insertReading(reading('2026-12-01'), writeOptions)) })
    jest.spyOn(app.readings, 'listReadings').mockRejectedValueOnce(new Error('disk'))
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    return app
  }
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('the list says so, and "Try again" reads them again', async () => {
    const app = await setUpFailing()
    await render(<app.Providers><AreasToAddScreen onOpen={jest.fn()} onBack={jest.fn()} onHome={jest.fn()} /></app.Providers>)
    await fireEvent.press(await screen.findByTestId('area.add.tryAgain'))
    expect(await screen.findByTestId('area.add.measured')).toHaveTextContent('4 of 11 areas measured.')
    expect(rows()).not.toContain('healthNumbers')
    expect(screen.queryByTestId('area.add.error')).toBeNull()
  })

  it('Home gives no count and never calls Health numbers not added', async () => {
    const app = await setUpFailing()
    await render(<app.Providers><HomeScreen onOpen={jest.fn()} /></app.Providers>)
    await waitFor(() => expect(screen.getByTestId('home.area.healthNumbers').props.accessibilityLabel).toBe('Health numbers, not measured yet'))
    await waitFor(() => expect(console.warn).toHaveBeenCalled())
    await act(async () => undefined)
    expect(screen.getByTestId('home.area.healthNumbers').props.accessibilityLabel).toBe('Health numbers, not measured yet')
    expect(screen.queryByTestId('home.areasToAdd')).toBeNull()
  })

  it('an area that needs no readings still opens', async () => {
    const app = await setUpFailing()
    await render(<app.Providers><AreaDetailScreen pillar="purpose" onOpen={jest.fn()} onBack={jest.fn()} /></app.Providers>)
    expect(await screen.findByTestId('area.detail.state.notAdded')).toBeOnTheScreen()
  })

  it('Health numbers never says "Not added yet" for them; "Try again" shows the reading', async () => {
    const app = await setUpFailing()
    await render(<app.Providers><AreaDetailScreen pillar="healthNumbers" onOpen={jest.fn()} onBack={jest.fn()} /></app.Providers>)
    await screen.findByTestId('area.detail.state.error')
    expect(screen.queryByText(/Not added yet/)).toBeNull()
    await press('area.detail.tryAgain')
    await waitFor(() => expect(screen.getByTestId('area.detail.reading.bloodPressure')).toHaveTextContent(/Measured .*1 .*Dec/))
  })
})

describe('weekly answers that could not be read (RF-216)', () => {
  const weeklyAreas = [
    ['body', 'Body'],
    ['purpose', 'Purpose'],
    ['familyFriends', 'Family and friends'],
    ['fitness', 'Fitness and strength'],
  ] as const
  const saveWeekly = async (db: SqlDatabase) => {
    const periodic = createPeriodic(db)
    await periodic.saveAnswer({ answerType: 'weight', answeredOn: '2026-11-29', value: 72, itemAnswers: null }, writeOptions)
    await periodic.saveAnswer(purposeAnswer([4, 4], '2026-11-29'), writeOptions)
    await periodic.saveAnswer({ answerType: 'close_people', answeredOn: '2026-11-29', value: 4, itemAnswers: null }, writeOptions)
    await strengthAnswered(db)
  }
  const setUpFailing = async (onboarding: Partial<OnboardingAnswers> = { profile: profile({ heightCm: 170 }) }, seed = saveWeekly) => {
    const app = await setUpAreasToAdd({ onboarding, seed })
    jest.spyOn(app.weekly, 'load').mockRejectedValueOnce(new Error('disk'))
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    return app
  }
  const renderPage = async (app: App, pillar: 'body' | 'purpose' | 'familyFriends' | 'fitness' | 'sleep') => {
    await render(<app.Providers><AreaDetailScreen pillar={pillar} onOpen={jest.fn()} onBack={jest.fn()} /></app.Providers>)
  }
  const rowLabel = (pillar: string) => screen.getByTestId(`home.area.${pillar}`).props.accessibilityLabel
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it.each(weeklyAreas)('%s: the error in place of "Not added yet", also under the name; "Try again" shows what is saved', async (pillar, name) => {
    await renderPage(await setUpFailing(), pillar)
    expect(await screen.findByTestId('area.detail.state.error')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.header').props.accessibilityLabel).toBe(name)
    expect(screen.queryByTestId('area.detail.level')).toBeNull()
    expect(screen.queryByText(/not added yet/i)).toBeNull()
    expect(screen.queryByTestId('area.detail.nextStep')).toBeNull()
    await press('area.detail.tryAgain')
    // Strength days count from the review day, so Fitness and strength is saved but not measured yet.
    if (pillar === 'fitness') expect(await screen.findByText('Saved, not measured right now')).toBeOnTheScreen()
    else expect(await screen.findByTestId('area.detail.levelPill')).toBeOnTheScreen()
    expect(screen.queryByTestId('area.detail.state.error')).toBeNull()
  })

  it('an area that is measured keeps its level, and one that needs no weekly answers still opens', async () => {
    await renderPage(await setUpFailing(threeAreas), 'body')
    expect(await screen.findByTestId('area.detail.levelPill')).toBeOnTheScreen()
    expect(screen.queryByTestId('area.detail.state.error')).toBeNull()
    await screen.unmount()
    await renderPage(await setUpFailing(), 'sleep')
    expect(await screen.findByTestId('area.detail.state.notAdded')).toBeOnTheScreen()
  })

  const unreadParts = [
    ['body', 'waistToHeight', 'waist'],
    ['familyFriends', 'groups', 'groups'],
  ] as const
  it.each(unreadParts)('a saved part of a measured area, %s %s: the error, never "Not added yet"; "Try again" shows the answer', async (pillar, part, answerType) => {
    const saveParts = async (db: SqlDatabase) => void (await createPeriodic(db).saveAnswer({ answerType, answeredOn: '2026-11-29', value: answerType === 'waist' ? 80 : 1, itemAnswers: null }, writeOptions))
    await renderPage(await setUpFailing(threeAreas, saveParts), pillar)
    const shown = async () => (await screen.findByTestId(`area.detail.part.${part}`)).props.accessibilityLabel as string
    expect(await shown()).not.toMatch(/not added yet/i)
    const unreadLabel = await shown()
    const points = () => screen.getByText(/ of \d+ points/).props.children as string
    const unreadPoints = points()
    expect(screen.queryByText(/not added yet/i)).toBeNull()
    expect(screen.queryByTestId(`area.detail.addPart.${part}`)).toBeNull()
    // "Parts you haven't added" isn't about it. In Family and friends the weekly question is such a part.
    if (pillar === 'body') expect(screen.queryByTestId('area.detail.gapHelper')).toBeNull()
    expect(screen.getByTestId('area.detail.levelPill')).toBeOnTheScreen()
    expect(within(screen.getByTestId('area.detail.partsError')).getByText("Couldn't load this area. Try again.")).toBeOnTheScreen()
    // No "You have all N points", idea or "nothing to change" while the error stands.
    expect(screen.queryByTestId('area.detail.nextStep')).toBeNull()
    await press('area.detail.tryAgain')
    await waitFor(() => expect(screen.queryByTestId('area.detail.partsError')).toBeNull())
    expect(await screen.findByTestId('area.detail.nextStep')).toBeOnTheScreen()
    // The answer is in the points now, and after the name.
    await waitFor(() => expect(points()).not.toBe(unreadPoints))
    expect(await shown()).toContain(`${unreadLabel}. `)
    expect(screen.queryByTestId(`area.detail.addPart.${part}`)).toBeNull()
    expect(screen.queryByText(/not added yet/i)).toBeNull()
  })

  it('the weight has no line while a newer one may be saved; "Try again" shows the newest (RF-296)', async () => {
    await renderPage(await setUpFailing(threeAreas, async (db) => void (await createPeriodic(db).saveAnswer({ answerType: 'weight', answeredOn: '2026-11-29', value: 70, itemAnswers: null }, writeOptions))), 'body')
    await screen.findByTestId('area.detail.partsError')
    const weight = () => screen.getByTestId('area.detail.part.bmi').props.accessibilityLabel as string
    expect(weight()).toBe('Weight and height')
    await press('area.detail.tryAgain')
    await waitFor(() => expect(weight()).toMatch(/70.kg · added 29 November$/))
  })

  it('a part that was never added says so again after "Try again"', async () => {
    await renderPage(await setUpFailing(threeAreas, async () => undefined), 'body')
    await screen.findByTestId('area.detail.partsError')
    await press('area.detail.tryAgain')
    await waitFor(() => expect(screen.getByTestId('area.detail.part.waistToHeight')).toHaveTextContent(/Not added yet/))
    expect(screen.getByTestId('area.detail.addPart.waistToHeight')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.gapHelper')).toBeOnTheScreen()
  })

  it('Home says "not measured yet" for the four areas, and only for them', async () => {
    const app = await setUpFailing()
    await render(<app.Providers><HomeScreen onOpen={jest.fn()} /></app.Providers>)
    await waitFor(() => expect(console.warn).toHaveBeenCalled())
    await screen.findByTestId('home.area.sleep')
    await act(async () => undefined)
    for (const [pillar, name] of weeklyAreas) expect(rowLabel(pillar)).toBe(`${name}, not measured yet`)
    expect(rowLabel('sleep')).toBe('Sleep, not added yet')
    expect(screen.queryByTestId('home.areasToAdd')).toBeNull()
  })

  it('Home still says "not added yet" once the weekly answers are read and hold nothing', async () => {
    const app = await setUpAreasToAdd({})
    await render(<app.Providers><HomeScreen onOpen={jest.fn()} /></app.Providers>)
    for (const [pillar, name] of weeklyAreas) await waitFor(() => expect(rowLabel(pillar)).toBe(`${name}, not added yet`))
  })
})

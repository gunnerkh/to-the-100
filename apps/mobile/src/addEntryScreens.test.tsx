import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import { AccessibilityInfo, BackHandler, StyleSheet } from 'react-native'
import { createI18n } from '@tothe100/core-i18n'
import { createCheckInRepository, eraseHealthData, type SqlDatabase } from '@tothe100/platform-storage'
import { areasNow, newTestId, setUpAreasToAdd, type AreasToAddSetup } from './areasToAddTestHarness'
import { addDays } from './checkInAnswers'
import { AddEntryScreen, healthNumbersToast, type EntryQuestion } from './components'
import { colors } from './consts'
import { storeHealthDecision } from './healthConsentTestHarness'
import { notSavedToast } from './notSavedToast'
import { emptyAnswers, emptyTobacco } from './onboardingAnswers'
import { openTestDatabase } from './sync/testDatabase'
import { createMemoryUnits } from './unitTestHarness'
import type * as WindowHarness from './windowTestHarness'
import { watchWindows } from './windowTestHarness'

// The entry screens of Areas to add (home-and-pillars, A4 and A9) on the app's own stores and database. Wednesday
// 2 December 2026; its review week started on Monday 30 November.
const today = '2026-12-02'

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))
let mockScheme: 'light' | 'dark' = 'light'
jest.mock('./hooks/useAppColorScheme', () => ({ useAppColorScheme: () => mockScheme }))
jest.mock('./components/AppModal', () => jest.requireActual<typeof WindowHarness>('./windowTestHarness').createWatchedAppModal())

type BackListener = Parameters<typeof BackHandler.addEventListener>[1]
let backListeners: BackListener[] = []
const pressAndroidBack = () =>
  act(async () => {
    [...backListeners].reverse().some((listener) => listener({} as Parameters<BackListener>[0]) === true)
  })

// RF-120: sql.js compiles its WebAssembly on the first open.
beforeAll(async () => {
  await (await openTestDatabase()).close()
})

let announced: jest.SpyInstance
beforeEach(() => {
  mockFontScale = 1
  mockScheme = 'light'
  backListeners = []
  announced = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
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
  healthNumbersToast.dismiss()
})

const open = async (question: EntryQuestion, setup: AreasToAddSetup = {}) => {
  const app = await setUpAreasToAdd(setup)
  const onClose = jest.fn()
  const onHome = jest.fn()
  await render(
    <app.Providers>
      <AddEntryScreen question={question} onClose={onClose} onHome={onHome} onOpenAlcoholQuestion={jest.fn()} />
    </app.Providers>,
  )
  if (setup.consent !== false) await waitFor(() => expect(screen.queryByTestId('area.add.loading')).toBeNull())
  return { ...app, onClose, onHome }
}

// The message has an icon before its words.
const expectMessage = async (text: string) => expect(within(await screen.findByTestId('area.add.message')).getByText(text)).toBeOnTheScreen()
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID))
const type = (text: string) => fireEvent.changeText(screen.getByTestId('area.add.field'), text)
const isClosed = (app: { onClose: jest.Mock }) => waitFor(() => expect(app.onClose).toHaveBeenCalledTimes(1))
const profileWith = (change: Partial<(typeof emptyAnswers)['profile']>) => ({ onboarding: { profile: { ...emptyAnswers.profile, heightCm: 170, ...change } } })
const strengthOf = async (app: Awaited<ReturnType<typeof open>>) => (await app.weekly.load(today)).weeks.find((week) => week.weekStart === '2026-11-30')?.strengthDays

describe('/add/strength', () => {
  it('Save with "—" says what is missing, aloud each time, and saves nothing', async () => {
    const app = await open('strength')
    await press('area.add.save')
    await expectMessage('Choose a number of days first.')
    await press('area.add.save')
    expect(announced.mock.calls.filter(([text]) => text === 'Choose a number of days first.')).toHaveLength(2)
    expect(app.onClose).not.toHaveBeenCalled()
    expect(await strengthOf(app)).toBeUndefined()
  })

  it('saves the days for this review week and closes; the line goes once a number is chosen', async () => {
    const app = await open('strength')
    await press('area.add.save')
    await press('area.add.strength.days.increase')
    expect(screen.queryByTestId('area.add.message')).toBeNull()
    await press('area.add.strength.days.increase')
    await press('area.add.save')
    await isClosed(app)
    expect(await strengthOf(app)).toBe(2)
  })

  it('0 is an answer', async () => {
    const app = await open('strength')
    await press('area.add.strength.days.increase')
    await press('area.add.strength.days.decrease')
    await press('area.add.save')
    await isClosed(app)
    expect(await strengthOf(app)).toBe(0)
  })

  it('Save takes a number that is still being typed', async () => {
    const app = await open('strength')
    await press('area.add.strength.days.value')
    await fireEvent.changeText(screen.getByTestId('area.add.strength.days.input'), '5')
    await press('area.add.save')
    await isClosed(app)
    expect(await strengthOf(app)).toBe(5)
  })
})

describe('the questions with answer buttons: a tap saves and closes', () => {
  it('close people', async () => {
    const app = await open('closePeople')
    expect(screen.queryByTestId('area.add.save')).toBeNull()
    await press('area.add.answer.3to5')
    await isClosed(app)
    expect(await app.periodic()).toEqual([{ answer_type: 'close_people', answered_on: today, value: 3, item_answers: null }])
  })

  it('groups: No is saved as an answer', async () => {
    const app = await open('groups')
    await press('area.add.answer.no')
    await isClosed(app)
    expect(await app.periodic()).toEqual([{ answer_type: 'groups', answered_on: today, value: 0, item_answers: null }])
  })

  it('purpose: nothing is saved before the second answer; Back from it shows the first one ticked', async () => {
    const app = await open('purpose')
    expect(screen.getByTestId('area.add.statement1')).toBeOnTheScreen()
    await press('area.add.answer.4')
    expect(screen.getByTestId('area.add.statement2')).toBeOnTheScreen()
    expect(await app.periodic()).toEqual([])
    await press('area.add.back')
    expect(app.onClose).not.toHaveBeenCalled()
    expect(screen.getByTestId('area.add.statement1')).toBeOnTheScreen()
    expect(screen.getByTestId('area.add.answer.4')).toBeSelected()
    await press('area.add.answer.4')
    await press('area.add.answer.3')
    await isClosed(app)
    expect(await app.periodic()).toEqual([{ answer_type: 'purpose', answered_on: today, value: 3.5, item_answers: '[4,3]' }])
  })

  it('purpose: leaving before the second answer saves nothing', async () => {
    const app = await open('purpose')
    await press('area.add.answer.4')
    await pressAndroidBack()
    await pressAndroidBack()
    expect(app.onClose).toHaveBeenCalledTimes(1)
    expect(await app.periodic()).toEqual([])
  })

  it('a failed save says so and stays open; the same tap tries again', async () => {
    const app = await open('closePeople')
    const real = app.weekly.savePeriodic
    app.weekly.savePeriodic = async () => {
      throw new Error('disk full')
    }
    await press('area.add.answer.3to5')
    await expectMessage("That wasn't saved. Try again.")
    expect(announced).toHaveBeenCalledWith("That wasn't saved. Try again.")
    expect(app.onClose).not.toHaveBeenCalled()
    app.weekly.savePeriodic = real
    await press('area.add.answer.3to5')
    await isClosed(app)
  })
})

describe('/add/weight, /add/height, /add/waist', () => {
  it('a weight starts empty; Save without a number asks for one', async () => {
    const app = await open('weight', profileWith({ weightKg: 72 }))
    expect(screen.getByTestId('area.add.field').props.value).toBe('')
    expect(screen.getByLabelText('Your weight, kilograms')).toBeOnTheScreen()
    await press('area.add.save')
    await expectMessage('Enter a number first.')
    expect(announced).toHaveBeenCalledWith('Enter a number first.')
    expect(await app.periodic()).toEqual([])
  })

  it('saves a usual weight, dated today, without a question', async () => {
    const app = await open('weight', profileWith({}))
    await type('72,5')
    await press('area.add.save')
    await isClosed(app)
    expect(await app.periodic()).toEqual([{ answer_type: 'weight', answered_on: today, value: 72.5, item_answers: null }])
    expect(healthNumbersToast.current()).toBeNull()
  })

  it.each([
    { question: 'weight', number: '401', line: "This doesn't look like a weight in kg. Check the number and the unit." },
    { question: 'height', number: '1', line: "This doesn't look like a height in cm. Check the number and the unit." },
    { question: 'waist', number: '29', line: "This doesn't look like a waist measurement in cm. Check the number and the unit." },
  ] as const)('$question $number is refused: the line, the number stays, nothing is saved', async ({ question, number, line }) => {
    const app = await open(question, profileWith({}))
    await type(number)
    await press('area.add.save')
    await expectMessage(line)
    expect(announced).toHaveBeenCalledWith(line)
    expect(screen.queryByTestId('valueCheck.window')).toBeNull()
    expect(screen.getByTestId('area.add.field').props.value).toBe(number)
    expect(await app.periodic()).toEqual([])
    expect((await app.storedAnswers()).profile.heightCm).toBe(170)
    await type('80')
    expect(screen.queryByTestId('area.add.message')).toBeNull()
  })

  it('"Is this right?": Change it keeps the number, saving it again asks again, Yes saves it', async () => {
    const windows = watchWindows()
    const app = await open('weight', profileWith({}))
    await type('210')
    await press('area.add.save')
    const dialog = await screen.findByTestId('valueCheck.window')
    expect(within(dialog).getByText('You entered 210 kg.')).toBeOnTheScreen()
    await press('valueCheck.window.change')
    expect(screen.queryByTestId('valueCheck.window')).toBeNull()
    expect(screen.getByTestId('area.add.field').props.value).toBe('210')
    expect(await app.periodic()).toEqual([])
    await press('area.add.save')
    await screen.findByTestId('valueCheck.window')
    await press('valueCheck.window.confirm')
    await isClosed(app)
    expect(await app.periodic()).toEqual([{ answer_type: 'weight', answered_on: today, value: 210, item_answers: null }])
    windows.expectNoneRemovedOpen()
  })

  it('asks when the weight is far from the last one', async () => {
    await open('weight', profileWith({ weightKg: 72 }))
    await type('158')
    await press('area.add.save')
    expect(await screen.findByTestId('valueCheck.window')).toBeOnTheScreen()
  })

  it.each(['weight', 'waist'] as const)('%s with weight numbers hidden: dots, no number in the window, then "Saved"', async (question) => {
    const app = await open(question, profileWith({ hideWeight: true }))
    const field = screen.getByTestId('area.add.field')
    expect(field.props.secureTextEntry).toBe(true)
    await type('210')
    await press('area.add.save')
    const dialog = await screen.findByTestId('valueCheck.window')
    expect(within(dialog).queryByText(/210/)).toBeNull()
    expect(within(dialog).getByText(/^You chose to hide weight numbers/)).toBeOnTheScreen()
    await press('valueCheck.window.confirm')
    await isClosed(app)
    expect(healthNumbersToast.current()).toBe('common.saved')
    expect(announced.mock.calls.flat().join()).not.toContain('210')
  })

  it('a height is never hidden, and shows the saved one to correct', async () => {
    const app = await open('height', profileWith({ hideWeight: true, heightCm: 170 }))
    const field = screen.getByTestId('area.add.field')
    expect(field.props).toMatchObject({ value: '170', secureTextEntry: false })
    await type('171.5')
    await press('area.add.save')
    await isClosed(app)
    expect((await app.storedAnswers()).profile.heightCm).toBe(171.5)
  })

  it('/add/weight without a height: height first, each saved by itself; Back from the weight shows the height', async () => {
    const app = await open('weight', profileWith({ heightCm: null }))
    expect(screen.getByTestId('area.add.height')).toBeOnTheScreen()
    await type('168')
    await press('area.add.save')
    expect(await screen.findByTestId('area.add.weight')).toBeOnTheScreen()
    expect(app.onClose).not.toHaveBeenCalled()
    expect((await app.storedAnswers()).profile.heightCm).toBe(168)
    await press('area.add.back')
    expect(screen.getByTestId('area.add.field').props.value).toBe('168')
    await press('area.add.save')
    await screen.findByTestId('area.add.weight')
    await type('70')
    await press('area.add.save')
    await isClosed(app)
    expect(await app.periodic()).toHaveLength(1)
  })

  it('a number typed before a health delete is not saved', async () => {
    const app = await open('weight', profileWith({}))
    await type('72')
    await act(async () => eraseHealthData(app.db, { at: 't2', serverErasePending: false }))
    await press('area.add.save')
    await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(await app.periodic()).toEqual([])
  })
})

describe('a health delete while the screen is open (the answers from before it are not saved)', () => {
  const erase = (app: Awaited<ReturnType<typeof open>>) => act(async () => eraseHealthData(app.db, { at: 't2', serverErasePending: false }))
  const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 20)))

  it('weight: a number typed after it is saved', async () => {
    const app = await open('weight', profileWith({}))
    await type('72')
    await erase(app)
    await press('area.add.save')
    await expectMessage("That wasn't saved. Try again.")
    expect(await app.periodic()).toEqual([])
    await type('73')
    await press('area.add.save')
    await settle()
    expect(await app.periodic()).toEqual([expect.objectContaining({ answer_type: 'weight', value: 73 })])
  })

  it('strength: days tapped before it are not saved, a tap after it is', async () => {
    const app = await open('strength')
    await press('area.add.strength.days.increase')
    await press('area.add.strength.days.increase')
    await erase(app)
    await press('area.add.save')
    await expectMessage("That wasn't saved. Try again.")
    expect(app.onClose).not.toHaveBeenCalled()
    expect(await strengthOf(app)).toBeUndefined()
    await press('area.add.strength.days.increase')
    await press('area.add.save')
    await isClosed(app)
    expect(await strengthOf(app)).toBe(3)
  })
})

describe('answers and weeks stay what the screen shows', () => {
  it('a second tap during a slow save does nothing: the ticked answer is the saved one', async () => {
    const app = await open('closePeople')
    const real = app.weekly.savePeriodic
    let finish: () => void = () => undefined
    app.weekly.savePeriodic = async (...args) => {
      await new Promise<void>((resolve) => {
        finish = resolve
      })
      return real(...args)
    }
    await press('area.add.answer.3to5')
    await press('area.add.answer.1to2')
    expect(screen.getByTestId('area.add.answer.3to5')).toBeSelected()
    expect(screen.getByTestId('area.add.answer.1to2')).not.toBeSelected()
    await act(async () => finish())
    await isClosed(app)
    expect(await app.periodic()).toEqual([expect.objectContaining({ answer_type: 'close_people', value: 3 })])
  })

  it('strength: saved for the week on the screen, also when the next one began meanwhile', async () => {
    let now = areasNow
    const app = await open('strength', { services: { now: () => now } })
    await press('area.add.strength.days.increase')
    now = new Date(2026, 11, 8, 10, 0)
    await press('area.add.save')
    await isClosed(app)
    expect(await app.db.getAll('SELECT week_start, strength_days FROM weekly_answers')).toEqual([{ week_start: '2026-11-30', strength_days: 1 }])
  })
})

describe('/add/alcohol (setup question 6; profile 7.4)', () => {
  // The last 7 days with drinks, one row each.
  const drinksOn = (days: number) => ({
    seed: async (db: SqlDatabase) => {
      for (let back = 1; back <= days; back += 1) {
        await createCheckInRepository(db).saveAnswers(addDays(today, -back), { drinks: 2 }, { updatedAt: 't', newId: newTestId })
      }
    },
  })

  // "Yes" stays and shows our three questions: alcoholQuestionsProfile.test.tsx.
  it('"No or rarely" saves and closes', async () => {
    const app = await open('alcohol')
    expect(screen.queryByTestId('area.add.save')).toBeNull()
    expect(screen.queryByTestId('area.add.alcoholCaution')).toBeNull()
    await press('area.add.answer.noOrRarely')
    await isClosed(app)
    expect((await app.storedAnswers()).alcohol).toBe('noOrRarely')
  })

  it('drinks on 6 of the last 7 days: the safety note is there from the start, and is read with the question', async () => {
    await open('alcohol', drinksOn(6))
    const text = createI18n({ language: 'en' }).t('focusDetail.alcoholCaution')
    expect(within(screen.getByTestId('area.add.alcoholCaution', { includeHiddenElements: true })).getByText(text, { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByTestId('area.add.alcohol.title').props.accessibilityLabel).toContain(text)
  })

  it('drinks on 5 of them: no note', async () => {
    await open('alcohol', drinksOn(5))
    expect(screen.queryByTestId('area.add.alcoholCaution', { includeHiddenElements: true })).toBeNull()
  })
})

describe('/add/tobacco', () => {
  it('the health agreement stops counting before the save: Home, with the toast (RF-250)', async () => {
    const app = await open('tobacco')
    await press('area.add.answer.never')
    await press('area.add.smokeAtHome.no')
    await storeHealthDecision(app.db, { granted: false, recordedAt: '2026-12-02T14:59:00.000Z' })
    await press('area.add.save')
    await waitFor(() => expect(app.onHome).toHaveBeenCalledTimes(1))
    expect(notSavedToast.current()).toBe('healthOff')
    expect(screen.queryByTestId('area.add.message')).toBeNull()
    expect(app.onClose).not.toHaveBeenCalled()
    expect(await app.tobacco.load()).toBeNull()
    notSavedToast.dismiss()
  })

  it('Back while the refused answer is saved: closed once, and the toast still says it', async () => {
    const app = await open('tobacco')
    await press('area.add.answer.never')
    await press('area.add.smokeAtHome.no')
    await storeHealthDecision(app.db, { granted: false, recordedAt: '2026-12-02T14:59:00.000Z' })
    let read: () => void = () => undefined
    const held = new Promise<void>((resolve) => (read = resolve))
    const load = app.tobacco.load
    jest.spyOn(app.tobacco, 'load').mockImplementationOnce(async () => (await held, load()))
    await press('area.add.save')
    await press('area.add.save')
    await press('area.add.back')
    expect(app.onClose).toHaveBeenCalledTimes(1)
    const count = notSavedToast.count()
    await act(async () => read())
    await waitFor(() => expect(notSavedToast.current()).toBe('healthOff'))
    expect(notSavedToast.count()).toBe(count + 1)
    expect(app.onHome).not.toHaveBeenCalled()
    expect((await app.storedAnswers()).tobacco.status).toBeNull()
    notSavedToast.dismiss()
  })

  const needAnswer = 'Choose an answer for each question first.'

  it('the setup question and its follow-ups, without the quit plan offer; saves the answer', async () => {
    const app = await open('tobacco')
    await press('area.add.save')
    await expectMessage(needAnswer)
    await press('area.add.answer.yes')
    expect(screen.queryByTestId('area.add.message')).toBeNull()
    expect(screen.queryByTestId('area.add.quitPlan.no')).toBeNull()
    await press('area.add.save')
    await expectMessage(needAnswer)
    expect(await app.tobacco.load()).toBeNull()
    await press('area.add.type.cigarettes')
    await press('area.add.smokeAtHome.no')
    await press('area.add.save')
    await isClosed(app)
    expect((await app.storedAnswers()).tobacco).toMatchObject({ status: 'yes', products: ['cigarettes'], smokeAtHome: false, wantsQuitPlan: null })
  })

  it('"I used to" needs the time', async () => {
    const app = await open('tobacco')
    await press('area.add.answer.usedTo')
    await press('area.add.save')
    await expectMessage(needAnswer)
    expect(app.onClose).not.toHaveBeenCalled()
  })

  it('closes when there is an answer already', async () => {
    const app = await open('tobacco', { onboarding: { tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false } } })
    await isClosed(app)
  })
})

describe('every entry screen', () => {
  const questions = ['strength', 'closePeople', 'groups', 'purpose', 'weight', 'height', 'waist', 'tobacco', 'alcohol'] as const

  it.each(questions)('%s: Back and Android Back close once and save nothing', async (question) => {
    const app = await open(question, profileWith({}))
    app.requestSync.mockClear()
    await press('area.add.back')
    await pressAndroidBack()
    expect(app.onClose).toHaveBeenCalledTimes(1)
    expect(app.requestSync).not.toHaveBeenCalled()
    expect(await app.periodic()).toEqual([])
  })

  it.each(questions)('%s: without the health agreement it goes Home and shows nothing', async (question) => {
    const app = await open(question, { consent: false })
    await waitFor(() => expect(app.onHome).toHaveBeenCalledTimes(1))
    expect(screen.queryByTestId(`area.add.${question}`)).toBeNull()
    expect(app.onClose).not.toHaveBeenCalled()
  })

  it.each(questions.flatMap((question) => (['light', 'dark'] as const).map((scheme) => ({ question, scheme }))))(
    '$question in $scheme at 195% text: its colours, a heading, and Save in the page that scrolls',
    async ({ question, scheme }) => {
      mockScheme = scheme
      mockFontScale = 1.95
      await open(question, profileWith({}))
      const root = screen.getByTestId(`area.add.${question}`)
      expect(StyleSheet.flatten(root.props.style)).toMatchObject({ backgroundColor: colors[scheme].background })
      expect(screen.getAllByRole('header').length).toBeGreaterThan(0)
      const save = within(screen.getByTestId(`area.add.${question}.scroll`)).queryByTestId('area.add.save')
      expect(save !== null).toBe(!['closePeople', 'groups', 'purpose', 'alcohol'].includes(question))
    },
  )

  it('at default text Save stays under the page', async () => {
    await open('strength')
    expect(within(screen.getByTestId('area.add.strength.scroll')).queryByTestId('area.add.save')).toBeNull()
    expect(screen.getByTestId('area.add.save')).toBeOnTheScreen()
  })

  it.each([
    { language: 'az', title: 'Bu düzdür?', body: 'Yazdığınız: 210,5 kq.' },
    { language: 'ja', title: 'これで合っていますか？', body: '入力した値は210.5 kgです。' },
  ] as const)('"Is this right?" in $language', async ({ language, title, body }) => {
    await open('weight', { ...profileWith({}), language })
    await type('210.5')
    await press('area.add.save')
    const dialog = await screen.findByTestId('valueCheck.window')
    expect(within(dialog).getByText(title)).toBeOnTheScreen()
    expect(within(dialog).getByText(body)).toBeOnTheScreen()
  })
})

// language-and-units.md 3 and its test 7.
describe('units on the entry screens', () => {
  it('a typed weight stays when the unit changes, and is saved in the new one', async () => {
    const { setting } = createMemoryUnits()
    const app = await open('weight', { ...profileWith({}), services: { units: setting } })
    await type('159')
    await press('area.add.unit.lb')
    await waitFor(() => expect(screen.getByTestId('area.add.unit.lb').props.accessibilityState.selected).toBe(true))
    expect(screen.getByTestId('area.add.field').props.value).toBe('159')
    expect(screen.getByTestId('area.add.field').props.accessibilityLabel).toMatch(/pounds/)
    await press('area.add.save')
    await isClosed(app)
    const { periodic } = await app.weekly.load(today)
    expect(periodic.find(({ answerType }) => answerType === 'weight')?.value).toBe(72.1)
  })

  it('pounds are whole: no decimal key, and a pasted "159.5" is 159', async () => {
    const { setting } = createMemoryUnits('US')
    await open('weight', { ...profileWith({}), services: { units: setting } })
    await type('159.5')
    expect(screen.getByTestId('area.add.field').props.keyboardType).toBe('number-pad')
    expect(screen.getByTestId('area.add.field').props.value).toBe('159')
    await press('area.add.unit.kg')
    await waitFor(() => expect(screen.getByTestId('area.add.field').props.keyboardType).toBe('decimal-pad'))
  })

  it('test 7d: a typed height is shown in the other unit and saved as it was typed; 5 in cm becomes 5 ft', async () => {
    const { setting } = createMemoryUnits()
    const app = await open('height', { services: { units: setting } })
    const boxes = () => ['', '.inches'].map((end) => screen.queryByTestId(`area.add.field${end}`)?.props.value as string | undefined)
    await type('5')
    await press('area.add.unit.ftIn')
    await waitFor(() => expect(boxes()).toEqual(['5', '']))
    await press('area.add.unit.cm')
    await waitFor(() => expect(boxes()[1]).toBeUndefined())
    await type('164')
    await press('area.add.unit.ftIn')
    await waitFor(() => expect(boxes()).toEqual(['5', '5']))
    await press('area.add.unit.cm')
    await waitFor(() => expect(boxes()).toEqual(['164', undefined]))
    await press('area.add.unit.ftIn')
    await waitFor(() => expect(boxes()).toEqual(['5', '5']))
    await press('area.add.save')
    await isClosed(app)
    expect((await app.profile.load())?.heightCm).toBe(164)
  })

  it('a waist is in inches with feet and inches chosen', async () => {
    const { setting } = createMemoryUnits('US')
    const app = await open('waist', { services: { units: setting } })
    await type('34')
    await press('area.add.save')
    await isClosed(app)
    const { periodic } = await app.weekly.load(today)
    expect(periodic.find(({ answerType }) => answerType === 'waist')?.value).toBe(86.4)
  })

  it('a height in feet and inches: 12 inches is refused, 5 is saved', async () => {
    const { setting } = createMemoryUnits('US')
    const app = await open('height', { services: { units: setting } })
    await type('5')
    await fireEvent.changeText(screen.getByTestId('area.add.field.inches'), '12')
    await press('area.add.save')
    expect(await screen.findByTestId('area.add.message')).toBeOnTheScreen()
    expect(app.onClose).not.toHaveBeenCalled()
    await fireEvent.changeText(screen.getByTestId('area.add.field.inches'), '5')
    await press('area.add.save')
    await isClosed(app)
    expect((await app.profile.load())?.heightCm).toBe(165.1)
  })

  it('that can not be saved: the old unit stays, and the line is under the choice', async () => {
    const { setting, storage } = createMemoryUnits()
    storage.isBroken = true
    await open('weight', { ...profileWith({}), services: { units: setting } })
    await press('area.add.unit.lb')
    expect(await screen.findByTestId('area.add.unit.saveError')).toBeOnTheScreen()
    expect(screen.getByTestId('area.add.unit.kg').props.accessibilityState.selected).toBe(true)
  })
})

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import { StorageError, type TobaccoInput } from '@tothe100/platform-storage'
import type { ReactElement } from 'react'
import { AccessibilityInfo, AppState, type AppStateStatus } from 'react-native'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn, type CheckInSetup } from './checkInTestHarness'
import { AreaDetailScreen, NotSavedToastHost, QuitDateScreen, QuitPlanScreen } from './components'
import { notSavedToast } from './notSavedToast'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import type * as WindowTestHarness from './windowTestHarness'
import { watchWindows } from './windowTestHarness'

jest.mock('./components/AppModal', () => jest.requireActual<typeof WindowTestHarness>('./windowTestHarness').createWatchedAppModal())

// The quit plan (docs/design/quit-plan.md 1.1; Malik's quit-plan test plan). The harness clock is Monday 30 November
// 2026, 15:00, so today's check-in day is 2026-11-30; onboarding finished on 20 November.
// The harness phone region is GB, so dates read day before month ("Tuesday 1 December"; RF-105).
const today = '2026-11-30'

const profile = { birthYear: 1965, sex: 'male' as const, heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false }
const smokerOnboarding: CheckInSetup['onboarding'] = {
  tobacco: { ...emptyTobacco, status: 'yes', products: ['cigarettes'], perDay: 10, smokeAtHome: false },
  alcohol: 'noOrRarely',
  profile,
  baseline: emptyBaseline,
}
const vaperOnboarding: CheckInSetup['onboarding'] = {
  ...smokerOnboarding,
  tobacco: { ...emptyTobacco, status: 'yes', products: ['vape'], perDay: null, smokeAtHome: false },
}

const smokerRow: TobaccoInput = { status: 'current', quitDate: null, products: ['cigarettes'], smokingAtHome: false, answeredOn: '2026-11-20', stoppedAgo: null }
const vaperRow: TobaccoInput = { ...smokerRow, products: ['vape'] }
const planRow = (quitDate: string, row: TobaccoInput = smokerRow): TobaccoInput => ({ ...row, status: 'quitting', quitDate })
const slips = (...days: string[]) => days.map((day) => checkInRecord(day, { smokeFree: false }))
const yesDays = (...days: string[]) => days.map((day) => checkInRecord(day, { smokeFree: true }))

const renderWith = async (element: ReactElement, setup: CheckInSetup) => {
  const harness = setUpCheckIn({ tobacco: null, onboarding: smokerOnboarding, ...setup })
  await render(<harness.Providers>{element}</harness.Providers>)
  return harness
}

const renderSetup = async (setup: CheckInSetup, mode: 'start' | 'change' = 'start') => {
  const onDone = jest.fn()
  const harness = await renderWith(<QuitDateScreen mode={mode} onBack={jest.fn()} onDone={onDone} />, setup)
  await screen.findByTestId('quit.setup.title')
  return { ...harness, onDone }
}

const renderPlan = async (setup: CheckInSetup) => {
  const onClosed = jest.fn()
  const onChangeDate = jest.fn()
  const harness = await renderWith(<QuitPlanScreen onBack={jest.fn()} onChangeDate={onChangeDate} onClosed={onClosed} />, setup)
  await screen.findByTestId('quit.screen.hero')
  return { ...harness, onClosed, onChangeDate }
}

const renderArea = async (setup: CheckInSetup) => {
  const onOpen = jest.fn()
  const harness = await renderWith(<AreaDetailScreen pillar="smokeFree" onOpen={onOpen} onBack={jest.fn()} />, setup)
  await screen.findByTestId(/^area\.detail\.state\.(quitPlan|partial|full)$/)
  return { ...harness, onOpen }
}

const given = <Value,>(value: Value | null | undefined): Value => {
  if (value === null || value === undefined) throw new Error('Not there')
  return value
}
const isHandler = (value: unknown): value is (event: object) => void => typeof value === 'function'

const isSelected = (testID: string) => screen.getByTestId(testID).props.accessibilityState?.selected === true

describe('the tobacco row (architecture 6.3)', () => {
  it('copies the onboarding answer once, dated the day onboarding finished', async () => {
    const { quitPlanStore } = await renderSetup({ tobacco: null })
    expect(quitPlanStore?.saves).toEqual([smokerRow])
  })
})

describe('Set your quit date (quit-plan 3; tests 1, 4, 5)', () => {
  it('nothing is chosen; "Set my quit date" with nothing chosen says "Choose a day first." and saves nothing', async () => {
    const { quitPlanStore, onDone } = await renderSetup({ tobacco: smokerRow })
    expect(screen.getByTestId('quit.setup.title')).toHaveTextContent('When do you want to stop smoking?')
    expect(screen.getByTestId('quit.setup.pointsNote')).toHaveTextContent('Points start the day after your quit date and rise over the years after.')
    expect(isSelected('quit.setup.option.today')).toBe(false)
    expect(isSelected('quit.setup.option.tomorrow')).toBe(false)

    await fireEvent.press(screen.getByTestId('quit.setup.confirm'))
    expect(screen.getByTestId('quit.setup.chooseFirst')).toHaveTextContent('Choose a day first.')
    expect(quitPlanStore?.saves).toEqual([])
    expect(onDone).not.toHaveBeenCalled()
  })

  it('Tomorrow: the plan is set for that day, answered_on doesn\'t move, and the toast says so', async () => {
    const { quitPlanStore, onDone } = await renderSetup({ tobacco: smokerRow })
    expect(screen.getByTestId('quit.setup.option.tomorrow').props.accessibilityLabel).toBe('Tomorrow, Tuesday 1 December')
    await fireEvent.press(screen.getByTestId('quit.setup.option.tomorrow'))
    expect(isSelected('quit.setup.option.tomorrow')).toBe(true)
    await fireEvent.press(screen.getByTestId('quit.setup.confirm'))

    await waitFor(() => expect(onDone).toHaveBeenCalledWith('saved'))
    expect(quitPlanStore?.row).toMatchObject({ status: 'quitting', quitDate: '2026-12-01', answeredOn: '2026-11-20' })
    expect(await screen.findByTestId('quit.toast')).toHaveTextContent(/Your quit plan is set\./)
  })

  // RF-105: the dates follow the phone's region, not the language alone.
  it('a GB phone: the quit-date options read day before month', async () => {
    await renderSetup({ tobacco: smokerRow, services: { region: 'GB' } })
    expect(screen.getByTestId('quit.setup.option.today')).toHaveTextContent(/Monday 30 November/)
    expect(screen.getByTestId('quit.setup.option.tomorrow').props.accessibilityLabel).toBe('Tomorrow, Tuesday 1 December')
    await fireEvent.press(screen.getByTestId('quit.setup.option.anotherDay'))
    expect(screen.getByTestId('quit.setup.date.d5').props.accessibilityLabel).toBe('Saturday 5 December')
    expect(screen.queryByText(/December 1\b|November 30/)).toBeNull()
  })

  it('a US phone: the quit-date options read month before day', async () => {
    await renderSetup({ tobacco: smokerRow, services: { region: 'US' } })
    expect(screen.getByTestId('quit.setup.option.tomorrow').props.accessibilityLabel).toBe('Tomorrow, Tuesday, December 1')
    await fireEvent.press(screen.getByTestId('quit.setup.option.anotherDay'))
    expect(screen.getByTestId('quit.setup.date.d5').props.accessibilityLabel).toBe('Saturday, December 5')
  })

  it('Another day lists 13 dates, d2 to d14; choosing d5 saves today + 5', async () => {
    const { quitPlanStore, onDone } = await renderSetup({ tobacco: smokerRow })
    await fireEvent.press(screen.getByTestId('quit.setup.option.anotherDay'))
    expect(screen.getByTestId('quit.setup.date.d2')).toBeOnTheScreen()
    expect(screen.getByTestId('quit.setup.date.d14')).toBeOnTheScreen()
    expect(screen.queryByTestId('quit.setup.date.d15')).toBeNull()
    expect(screen.queryByTestId('quit.setup.date.d1')).toBeNull()

    await fireEvent.press(screen.getByTestId('quit.setup.confirm'))
    expect(screen.getByTestId('quit.setup.chooseFirst')).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('quit.setup.date.d5'))
    await fireEvent.press(screen.getByTestId('quit.setup.confirm'))
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('saved'))
    expect(quitPlanStore?.row?.quitDate).toBe(addDays(today, 5))
  })

  it('a vaper: "stop vaping" and the vaper points line (ruling 4)', async () => {
    await renderSetup({ onboarding: vaperOnboarding, tobacco: vaperRow })
    expect(screen.getByTestId('quit.setup.title')).toHaveTextContent('When do you want to stop vaping?')
    expect(screen.getByTestId('quit.setup.pointsNote')).toHaveTextContent(
      'Your Smoke-free points stay as they are until your quit date. From the next day, they go up.',
    )
  })

  it('a failed save keeps the choice and offers Try again', async () => {
    const { quitPlanStore, onDone } = await renderSetup({ tobacco: smokerRow })
    if (quitPlanStore) quitPlanStore.failNextWrite = true
    await fireEvent.press(screen.getByTestId('quit.setup.option.today'))
    await fireEvent.press(screen.getByTestId('quit.setup.confirm'))
    expect(await screen.findByTestId('quit.setup.error')).toHaveTextContent(/^Couldn't save your quit date\. Try again\./)
    expect(isSelected('quit.setup.option.today')).toBe(true)
    expect(onDone).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByTestId('quit.setup.tryAgain'))
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('saved'))
    expect(quitPlanStore?.row).toMatchObject({ status: 'quitting', quitDate: today })
  })
})

describe('Change your quit date (6.1; test 10)', () => {
  it('ahead: the current date is ticked, no notes; saving the same date closes with no toast', async () => {
    const { onDone } = await renderSetup({ tobacco: planRow('2026-12-01') }, 'change')
    expect(screen.getByTestId('quit.setup.mode.change')).toBeOnTheScreen()
    expect(screen.getByTestId('quit.setup.title')).toHaveTextContent('Change your quit date')
    expect(screen.getByTestId('quit.setup.current')).toHaveTextContent('Your quit date now: Tuesday 1 December')
    expect(isSelected('quit.setup.option.tomorrow')).toBe(true)
    expect(screen.queryByTestId('quit.setup.restartNote')).toBeNull()
    expect(screen.queryByTestId('quit.setup.pointsRestart')).toBeNull()

    await fireEvent.press(screen.getByTestId('quit.setup.confirm'))
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('unchanged'))
    expect(screen.queryByTestId('quit.toast')).toBeNull()
  })

  it('day 30: the restart and points notes; saving Today restarts at day 1 with "Quit date changed."', async () => {
    const { quitPlanStore, onDone } = await renderSetup({ tobacco: planRow('2026-11-01') }, 'change')
    expect(screen.getByTestId('quit.setup.restartNote')).toHaveTextContent(
      "Your day count starts again from the new date. The smoke-free days you've had stay in your check-ins.",
    )
    expect(screen.getByTestId('quit.setup.pointsRestart')).toHaveTextContent('Smoke-free points start again the day after your new quit date.')
    await fireEvent.press(screen.getByTestId('quit.setup.option.today'))
    await fireEvent.press(screen.getByTestId('quit.setup.confirm'))
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('saved'))
    expect(quitPlanStore?.row).toMatchObject({ status: 'quitting', quitDate: today, answeredOn: '2026-11-20' })
    expect(await screen.findByTestId('quit.toast')).toHaveTextContent(/Quit date changed\./)
  })

  it('a vaper on day 30: the vape-free restart note and the vaper points note', async () => {
    await renderSetup({ onboarding: vaperOnboarding, tobacco: planRow('2026-11-01', vaperRow) }, 'change')
    expect(screen.getByTestId('quit.setup.restartNote')).toHaveTextContent(/vape-free days you've had/)
    expect(screen.getByTestId('quit.setup.pointsRestart')).toHaveTextContent(
      'Your Smoke-free points go back to where they started until the day after your new quit date.',
    )
  })
})

// Malik, PR 627.
it.each(['date', 'stop'])('two taps in the same moment close the page once (%s)', async (which) => {
  const isDate = which === 'date'
  const page = isDate ? await renderSetup({ tobacco: planRow('2026-11-19') }, 'change') : await renderPlan({ tobacco: planRow('2026-11-19') })
  await fireEvent.press(screen.getByTestId(isDate ? 'quit.setup.option.tomorrow' : 'quit.screen.stop'))
  const onClick: unknown = screen.getByTestId(isDate ? 'quit.setup.confirm' : 'quit.stop.answer.no').props.onClick
  if (!isHandler(onClick)) throw new Error('The button has no handler')
  await act(async () => [1, 2].forEach(() => onClick({ nativeEvent: {}, stopPropagation: () => undefined, persist: () => undefined })))
  const closed = 'onDone' in page ? page.onDone : page.onClosed
  await waitFor(() => expect(closed).toHaveBeenCalled())
  await act(async () => undefined)
  expect(closed).toHaveBeenCalledTimes(1)
})

it('Back while the new date is saved: it is saved, and nothing else closes', async () => {
  const { quitPlanStore, onDone } = await renderSetup({ tobacco: planRow('2026-11-19') }, 'change')
  const store = given(quitPlanStore)
  const { save: write } = store
  let finish: () => void = () => undefined
  const held = new Promise<void>((resolve) => (finish = resolve))
  const save = jest.spyOn(store, 'save').mockImplementation(async (row) => (await held, write(row)))
  await fireEvent.press(screen.getByTestId('quit.setup.option.tomorrow'))
  await fireEvent.press(screen.getByTestId('quit.setup.confirm'))
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
  await screen.unmount()
  await act(async () => finish())
  expect(store.row?.quitDate).toBe('2026-12-01')
  expect(onDone).not.toHaveBeenCalled()
})

it('a tap on "Save new date" while the page is closing after a save does nothing', async () => {
  const { onDone } = await renderSetup({ tobacco: planRow('2026-11-19') }, 'change')
  await fireEvent.press(screen.getByTestId('quit.setup.option.tomorrow'))
  await fireEvent.press(screen.getByTestId('quit.setup.confirm'))
  await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
  await fireEvent.press(screen.getByTestId('quit.setup.confirm'))
  await act(async () => undefined)
  expect(onDone).toHaveBeenCalledTimes(1)
})

it('"Quit plan stopped." and "That wasn\'t saved" never cover each other: the newer one shows', async () => {
  const onClosed = jest.fn()
  await renderWith(
    <>
      <QuitPlanScreen onBack={jest.fn()} onChangeDate={jest.fn()} onClosed={onClosed} />
      <NotSavedToastHost />
    </>,
    { tobacco: planRow('2026-11-19') },
  )
  await screen.findByTestId('quit.screen.hero')
  await act(async () => notSavedToast.show('healthOff'))
  expect(screen.getByTestId('notSaved.toast')).toBeOnTheScreen()
  await fireEvent.press(screen.getByTestId('quit.screen.stop'))
  await fireEvent.press(screen.getByTestId('quit.stop.answer.no'))
  expect(await screen.findByTestId('quit.toast')).toHaveTextContent(/Quit plan stopped\./)
  expect(screen.queryByTestId('notSaved.toast')).toBeNull()

  await act(async () => notSavedToast.show('healthOff'))
  expect(screen.getByTestId('notSaved.toast')).toBeOnTheScreen()
  expect(screen.queryByTestId('quit.toast')).toBeNull()
  await act(async () => notSavedToast.dismiss())
})

// The agreement stops counting between the tap and the save (RF-250, design README 7.1). These pages stay open.
describe('a save the health agreement refuses', () => {
  type Store = NonNullable<ReturnType<typeof setUpCheckIn>['quitPlanStore']>
  const refuse = (store: Store | null, refusedAs: 'healthOff' | 'agreementNeeded' | 'updateFirst' = 'healthOff') =>
    jest.spyOn(given(store), 'save').mockRejectedValue(new StorageError('healthConsentRequired', 'RF-250', { refusedAs }))
  const line = () => screen.queryByTestId('notSaved.line')
  afterEach(() => {
    notSavedToast.dismiss()
    jest.restoreAllMocks()
  })

  it.each([
    ['healthOff', /That wasn't saved, because health information is off\.$/],
    ['agreementNeeded', /That wasn't saved\. Answer the health agreement first\.$/],
    ['updateFirst', /That wasn't saved\. Update the app first, then answer the health agreement\.$/],
  ] as const)('a changed date, %s: the saved date is ticked again, one line says why, and nothing offers "Try again"', async (refusedAs, text) => {
    const { quitPlanStore, onDone } = await renderSetup({ tobacco: planRow('2026-12-01') }, 'change')
    refuse(quitPlanStore, refusedAs)
    await fireEvent.press(screen.getByTestId('quit.setup.option.today'))
    await fireEvent.press(screen.getByTestId('quit.setup.confirm'))
    expect(await screen.findByTestId('notSaved.line')).toHaveTextContent(text)
    expect([isSelected('quit.setup.option.today'), isSelected('quit.setup.option.tomorrow')]).toEqual([false, true])
    expect([screen.queryByTestId('quit.setup.error'), screen.queryByTestId('quit.setup.tryAgain'), screen.queryByTestId('quit.toast')]).toEqual([null, null, null])
    expect(notSavedToast.current()).toBeNull()
    expect(onDone).not.toHaveBeenCalled()
    expect(quitPlanStore?.row?.quitDate).toBe('2026-12-01')

    // Until the next tap on an answer.
    await fireEvent.press(screen.getByTestId('quit.setup.option.anotherDay'))
    expect(line()).toBeNull()
  })

  it('another phone had changed the date: that one is ticked, not the one from before the save', async () => {
    const { quitPlanStore } = await renderSetup({ tobacco: planRow('2026-12-01') }, 'change')
    if (quitPlanStore?.row) quitPlanStore.row = { ...quitPlanStore.row, quitDate: today }
    refuse(quitPlanStore)
    await fireEvent.press(screen.getByTestId('quit.setup.option.anotherDay'))
    await fireEvent.press(screen.getByTestId('quit.setup.date.d5'))
    await fireEvent.press(screen.getByTestId('quit.setup.confirm'))
    await screen.findByTestId('notSaved.line')
    expect(screen.getByTestId('quit.setup.current')).toHaveTextContent(/Monday 30 November/)
    expect([isSelected('quit.setup.option.today'), isSelected('quit.setup.option.tomorrow')]).toEqual([true, false])
  })

  it('a first quit date: nothing is ticked any more', async () => {
    const { quitPlanStore } = await renderSetup({ tobacco: smokerRow })
    refuse(quitPlanStore)
    await fireEvent.press(screen.getByTestId('quit.setup.option.today'))
    await fireEvent.press(screen.getByTestId('quit.setup.confirm'))
    await screen.findByTestId('notSaved.line')
    expect(isSelected('quit.setup.option.today')).toBe(false)
  })

  it('another failure, then a refusal: only one line at a time', async () => {
    const { quitPlanStore } = await renderSetup({ tobacco: smokerRow })
    const save = jest.spyOn(given(quitPlanStore), 'save').mockRejectedValueOnce(new Error('full'))
    await fireEvent.press(screen.getByTestId('quit.setup.option.today'))
    await fireEvent.press(screen.getByTestId('quit.setup.confirm'))
    await screen.findByTestId('quit.setup.error')
    expect(line()).toBeNull()
    save.mockRestore()
    refuse(quitPlanStore)
    await fireEvent.press(screen.getByTestId('quit.setup.tryAgain'))
    await screen.findByTestId('notSaved.line')
    expect(screen.queryByTestId('quit.setup.error')).toBeNull()
  })

  it('Back while it is saved: the toast says it on the next page', async () => {
    const { quitPlanStore } = await renderSetup({ tobacco: smokerRow })
    let refuseNow: () => void = () => undefined
    const save = jest.spyOn(given(quitPlanStore), 'save').mockImplementation(
      () => new Promise((_resolve, reject) => (refuseNow = () => reject(new StorageError('healthConsentRequired', 'RF-250', { refusedAs: 'healthOff' })))),
    )
    await fireEvent.press(screen.getByTestId('quit.setup.option.today'))
    await fireEvent.press(screen.getByTestId('quit.setup.confirm'))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    await screen.unmount()
    await act(async () => refuseNow())
    expect(notSavedToast.current()).toBe('healthOff')
  })

  it('"Yes, keep my quit date": the plan goes on, the window stays with one line, and "No, not right now" still works', async () => {
    const { quitPlanStore, onClosed } = await renderPlan({ tobacco: planRow('2026-11-19') })
    const save = refuse(quitPlanStore)
    await fireEvent.press(screen.getByTestId('quit.screen.stop'))
    await fireEvent.press(screen.getByTestId('quit.stop.answer.yes'))
    expect(await screen.findByTestId('notSaved.line')).toHaveTextContent(/That wasn't saved, because health information is off\.$/)
    expect([screen.queryByTestId('quit.stop.error'), screen.queryByTestId('quit.toast')]).toEqual([null, null])
    expect(onClosed).not.toHaveBeenCalled()
    expect(quitPlanStore?.row).toMatchObject({ status: 'quitting', quitDate: '2026-11-19' })

    save.mockRestore()
    await fireEvent.press(screen.getByTestId('quit.stop.answer.no'))
    await waitFor(() => expect(onClosed).toHaveBeenCalledWith('saved'))
    expect(line()).toBeNull()
  })

  it('"Yes, keep my quit date", and the window is closed while it is saved: the toast says it', async () => {
    const { quitPlanStore } = await renderPlan({ tobacco: planRow('2026-11-19') })
    let refuseNow: () => void = () => undefined
    const save = jest.spyOn(given(quitPlanStore), 'save').mockImplementation(
      () => new Promise((_resolve, reject) => (refuseNow = () => reject(new StorageError('healthConsentRequired', 'RF-250', { refusedAs: 'healthOff' })))),
    )
    await fireEvent.press(screen.getByTestId('quit.screen.stop'))
    await fireEvent.press(screen.getByTestId('quit.stop.answer.yes'))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    await fireEvent.press(screen.getByTestId('quit.stop.close'))
    expect(notSavedToast.current()).toBeNull()
    await act(async () => refuseNow())
    expect(notSavedToast.current()).toBe('healthOff')
    expect(line()).toBeNull()
  })

  it('the window opens again without the line', async () => {
    const { quitPlanStore } = await renderPlan({ tobacco: planRow('2026-11-19') })
    refuse(quitPlanStore)
    await fireEvent.press(screen.getByTestId('quit.screen.stop'))
    await fireEvent.press(screen.getByTestId('quit.stop.answer.yes'))
    await screen.findByTestId('notSaved.line')
    await fireEvent.press(screen.getByTestId('quit.stop.keep'))
    await fireEvent.press(screen.getByTestId('quit.screen.stop'))
    expect(line()).toBeNull()
  })
})

describe('Your quit plan (5)', () => {
  it('ahead, vaper: "Starts …", no days block, "Vape-free today?", the support line, no buddy prompt, no smoke-free days', async () => {
    await renderPlan({ onboarding: vaperOnboarding, tobacco: planRow('2026-12-01', vaperRow) })
    expect(screen.getByTestId('quit.screen.phase.ahead')).toBeOnTheScreen()
    expect(screen.getByTestId('quit.screen.hero')).toHaveTextContent('Starts Tuesday 1 December')
    expect(screen.queryByTestId('quit.screen.freeDays')).toBeNull()
    expect(screen.getByTestId('quit.screen.how')).toHaveTextContent(/From your quit date, your daily check-in asks “Vape-free today\?”/)
    expect(screen.getByTestId('quit.screen.support')).toHaveTextContent(
      'For help with quitting, including nicotine replacement, talk to a pharmacist or your doctor.',
    )
    const all = screen.getByTestId('quit.screen')
    expect(within(all).queryByText(/budd(y|ies)|share|invite|tell a/i)).toBeNull()
    expect(within(all).queryByText(/smoke-free days?/i)).toBeNull()
  })

  it('day 1, smoker: "Day 1", the quit date line and the day-2 points line', async () => {
    await renderPlan({ tobacco: planRow(today) })
    expect(screen.getByTestId('quit.screen.phase.dayOne')).toBeOnTheScreen()
    expect(screen.getByTestId('quit.screen.hero')).toHaveTextContent('Day 1')
    expect(screen.getByTestId('quit.screen.quitDate')).toHaveTextContent('Quit date: Monday 30 November')
    expect(screen.getByText('Points start on day 2 of your quit plan, from 04:00.')).toBeOnTheScreen()
    expect(screen.queryByTestId('quit.screen.freeDays')).toBeNull()
  })

  // RF-108: the day-start time follows the phone's region, not the language alone.
  it('day 1 on a GB phone: the points line gives the day start as 04:00', async () => {
    await renderPlan({ tobacco: planRow(today), services: { region: 'GB' } })
    expect(screen.getByText('Points start on day 2 of your quit plan, from 04:00.')).toBeOnTheScreen()
  })

  it('day 1 on a US phone: the points line gives the day start as 4:00 AM', async () => {
    await renderPlan({ tobacco: planRow(today), services: { region: 'US' } })
    expect(screen.getByText('Points start on day 2 of your quit plan, from 4:00 AM.')).toBeOnTheScreen()
  })

  it('day 12 with "Yes" on 2 days and slips on others: "2 smoke-free days so far", never a slip count (test 6)', async () => {
    const records = [...yesDays('2026-11-20', '2026-11-25'), ...slips('2026-11-21', '2026-11-22'), ...yesDays('2026-11-10')]
    await renderPlan({ tobacco: planRow('2026-11-19'), records })
    expect(screen.getByTestId('quit.screen.phase.dayN')).toBeOnTheScreen()
    expect(screen.getByTestId('quit.screen.hero')).toHaveTextContent('Day 12')
    expect(await screen.findByTestId('quit.screen.freeDays')).toHaveTextContent(/^2 smoke-free days so far/)
    expect(screen.getByText('Your check-in asks every day. Answering takes a few seconds.')).toBeOnTheScreen()
    expect(screen.queryByText(/slipped 2|2 slips/i)).toBeNull()
  })

  // Two limits (8): at 200% text the day is 55 pt and the date about 44, so neither breaks inside a word.
  it.each([
    ['the day', '2026-11-19', 44, 1.25],
    ['the start date', '2026-12-01', 29, 1.5],
  ])('the big line, %s, grows less than other text', async (_name, quitDate, fontSize, limit) => {
    await renderPlan({ tobacco: planRow(quitDate) })
    const hero = screen.getByTestId('quit.screen.hero')
    expect(hero.props.maxFontSizeMultiplier).toBe(limit)
    expect(hero).toHaveStyle({ fontSize })
  })

  it('the quit date is drawn under the day count, and a screen reader hears it once, with the day', async () => {
    await renderPlan({ tobacco: planRow('2026-11-19'), records: yesDays('2026-11-20') })
    await screen.findByTestId('quit.screen.freeDays')
    const drawn = within(screen.getByTestId('quit.screen.dayCard')).getAllByText(/./, { includeHiddenElements: true }).map((line) => String(line.props.children))
    expect(drawn).toEqual(['Day 12', '1 smoke-free day so far', 'Counted from your daily check-in.', 'Quit date: Thursday 19 November'])
    expect(screen.getByLabelText('Day 12 of your quit plan. Quit date: Thursday 19 November.')).toBeOnTheScreen()
    expect(screen.queryByTestId('quit.screen.quitDate')).toBeNull()
  })

  it('day 12 with no "Yes" answers: no days block (missing is not bad)', async () => {
    await renderPlan({ tobacco: planRow('2026-11-19') })
    await waitFor(() => expect(screen.getByTestId('quit.screen.phase.dayN')).toBeOnTheScreen())
    expect(screen.queryByTestId('quit.screen.freeDays')).toBeNull()
  })

  it('a vaper on day 12: "vape-free days so far", never "smoke-free days"', async () => {
    await renderPlan({ onboarding: vaperOnboarding, tobacco: planRow('2026-11-19', vaperRow), records: yesDays('2026-11-20') })
    expect(await screen.findByTestId('quit.screen.freeDays')).toHaveTextContent(/^1 vape-free day so far/)
    expect(within(screen.getByTestId('quit.screen')).queryByText(/smoke-free days?/i)).toBeNull()
  })

  it('Change quit date opens the change screen', async () => {
    const { onChangeDate } = await renderPlan({ tobacco: planRow(today) })
    await fireEvent.press(screen.getByTestId('quit.screen.changeDate'))
    expect(onChangeDate).toHaveBeenCalled()
  })
})

describe('Stop the quit plan (6.2; tests 11, 12, 20c)', () => {
  it('day 1: no question; Keep changes nothing; Stop removes the date, keeps answered_on, "Quit plan stopped."', async () => {
    const { quitPlanStore, onClosed } = await renderPlan({ tobacco: planRow(today) })
    await fireEvent.press(screen.getByTestId('quit.screen.stop'))
    expect(screen.getByTestId('quit.stop')).toBeOnTheScreen()
    expect(screen.queryByTestId('quit.stop.answer.yes')).toBeNull()
    await fireEvent.press(screen.getByTestId('quit.stop.keep'))
    expect(screen.queryByTestId('quit.stop')).toBeNull()
    expect(quitPlanStore?.row?.status).toBe('quitting')

    await fireEvent.press(screen.getByTestId('quit.screen.stop'))
    await fireEvent.press(screen.getByTestId('quit.stop.confirm'))
    await waitFor(() => expect(onClosed).toHaveBeenCalledWith('saved'))
    expect(quitPlanStore?.row).toMatchObject({ status: 'current', quitDate: null, answeredOn: '2026-11-20' })
    expect(await screen.findByTestId('quit.toast')).toHaveTextContent(/Quit plan stopped\./)
  })

  // On iOS the sheet has to stay mounted (AppModal); a mounted one keeps its state, so each opening must start clean.
  it('opens again after "Keep my plan", without the error of the first time, and with nothing there while closed', async () => {
    const windows = watchWindows()
    const { quitPlanStore } = await renderPlan({ tobacco: planRow(today) })
    const save = jest.spyOn(given(quitPlanStore), 'save').mockRejectedValue(new Error('full'))
    await fireEvent.press(screen.getByTestId('quit.screen.stop'))
    await fireEvent.press(screen.getByTestId('quit.stop.confirm'))
    expect(await screen.findByTestId('quit.stop.error')).toBeOnTheScreen()

    await fireEvent.press(screen.getByTestId('quit.stop.keep'))
    expect(screen.queryAllByTestId(/^quit\.stop/, { includeHiddenElements: true })).toEqual([])

    await fireEvent.press(screen.getByTestId('quit.screen.stop'))
    expect(screen.getByTestId('quit.stop.keep')).toBeOnTheScreen()
    expect(screen.queryByTestId('quit.stop.error')).toBeNull()
    save.mockRestore()
    await fireEvent.press(screen.getByTestId('quit.stop.confirm'))
    await waitFor(() => expect(quitPlanStore?.row?.status).toBe('current'))
    windows.expectNoneRemovedOpen()
  })

  it('an answer that fails after the sheet was closed says nothing in the next one, which can be answered', async () => {
    const { quitPlanStore, onClosed } = await renderPlan({ tobacco: planRow(today) })
    let fail = () => undefined as void
    const save = jest.spyOn(given(quitPlanStore), 'save').mockImplementation(
      () => new Promise((_resolve, reject) => {
        fail = () => reject(new Error('full'))
      }),
    )
    await fireEvent.press(screen.getByTestId('quit.screen.stop'))
    await fireEvent.press(screen.getByTestId('quit.stop.confirm'))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    await fireEvent.press(screen.getByTestId('quit.stop.keep'))
    await fireEvent.press(screen.getByTestId('quit.screen.stop'))
    await act(async () => fail())
    expect(screen.queryByTestId('quit.stop.error')).toBeNull()

    save.mockRestore()
    await fireEvent.press(screen.getByTestId('quit.stop.confirm'))
    await waitFor(() => expect(onClosed).toHaveBeenCalledWith('saved'))
  })

  it('an answer that fails after "Keep my plan" is not read out: the sheet is gone', async () => {
    const { quitPlanStore } = await renderPlan({ tobacco: planRow(today) })
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
    let fail = () => undefined as void
    const save = jest.spyOn(given(quitPlanStore), 'save').mockImplementation(
      () => new Promise((_resolve, reject) => {
        fail = () => reject(new Error('full'))
      }),
    )
    await fireEvent.press(screen.getByTestId('quit.screen.stop'))
    await fireEvent.press(screen.getByTestId('quit.stop.confirm'))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    await fireEvent.press(screen.getByTestId('quit.stop.keep'))
    announce.mockClear()
    await act(async () => fail())
    expect(announce).not.toHaveBeenCalled()
  })

  it('day 12, "Yes, keep my quit date": finished, a fresh answer dated today, "Your quit date is kept."', async () => {
    const { quitPlanStore, onClosed } = await renderPlan({ tobacco: planRow('2026-11-19') })
    await fireEvent.press(screen.getByTestId('quit.screen.stop'))
    expect(screen.getByText('Are you smoke-free now?')).toBeOnTheScreen()
    expect(screen.getByTestId('quit.stop.answer.yes').props.accessibilityLabel).toBe(
      'Yes, keep my quit date, The daily question stops. Your quit date stays Thursday 19 November.',
    )
    await fireEvent.press(screen.getByTestId('quit.stop.answer.yes'))
    await waitFor(() => expect(onClosed).toHaveBeenCalledWith('saved'))
    expect(quitPlanStore?.row).toMatchObject({ status: 'former', quitDate: '2026-11-19', answeredOn: today })
    expect(await screen.findByTestId('quit.toast')).toHaveTextContent(/Your quit date is kept\./)
  })

  it('day 12, a vaper is asked about both, and "No, not right now" removes the date', async () => {
    const { quitPlanStore, onClosed } = await renderPlan({ onboarding: vaperOnboarding, tobacco: planRow('2026-11-19', vaperRow) })
    await fireEvent.press(screen.getByTestId('quit.screen.stop'))
    expect(screen.getByText('Are you vape-free and smoke-free now?')).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('quit.stop.answer.no'))
    await waitFor(() => expect(onClosed).toHaveBeenCalledWith('saved'))
    expect(quitPlanStore?.row).toMatchObject({ status: 'current', quitDate: null, answeredOn: '2026-11-20' })
  })
})

describe('The first anniversary (6.3, decision 61; tests 20, 20a, 21)', () => {
  it('fewer than 3 slip days: finished on read, 9 of 13, no message of any kind', async () => {
    const { quitPlanStore } = await renderArea({ tobacco: planRow('2025-11-30'), records: slips('2026-11-28', '2026-11-29') })
    expect(quitPlanStore?.row).toMatchObject({ status: 'former', quitDate: '2025-11-30', answeredOn: today })
    expect(screen.getByText('9 of 13 points')).toBeOnTheScreen()
    expect(screen.queryByTestId('area.detail.nextStep.openQuit')).toBeNull()
    expect(screen.queryByTestId('area.detail.nextStep.startQuit')).toBeNull()
    expect(screen.queryByTestId('quit.toast')).toBeNull()
    expect(screen.queryByText(/congratulat|well done|milestone|anniversary|one year/i)).toBeNull()
  })

  it('3 slip days in the 7 before it (the guard): removed, back to "Start a quit plan", answered_on unchanged', async () => {
    const { quitPlanStore } = await renderArea({ tobacco: planRow('2025-11-30'), records: slips('2026-11-24', '2026-11-27', '2026-11-29') })
    expect(quitPlanStore?.row).toMatchObject({ status: 'current', quitDate: null, answeredOn: '2026-11-20' })
    expect(screen.getByTestId('area.detail.nextStep.startQuit')).toBeOnTheScreen()
    expect(screen.queryByText(/of 13/)).toBeNull()
    expect(screen.queryByTestId('quit.toast')).toBeNull()
  })

  it('a vaper with the guard goes back to 3 of 13, never 0', async () => {
    await renderArea({ onboarding: vaperOnboarding, tobacco: planRow('2025-11-30', vaperRow), records: slips('2026-11-24', '2026-11-27', '2026-11-29') })
    expect(screen.getByText('3 of 13 points')).toBeOnTheScreen()
    expect(screen.getByText("A quit plan works for vaping too, when you're ready.")).toBeOnTheScreen()
  })

  it('the plan screen open across 04:00 on the anniversary: Stop closes it to area detail, no toast, nothing else saved', async () => {
    let clock = new Date(2026, 10, 30, 15, 0)
    const { quitPlanStore, onClosed } = await renderPlan({ tobacco: planRow('2025-12-01'), services: { now: () => clock } })
    expect(screen.getByTestId('quit.screen.hero')).toHaveTextContent('Day 365')

    clock = new Date(2026, 11, 1, 4, 0)
    await fireEvent.press(screen.getByTestId('quit.screen.stop'))
    await fireEvent.press(screen.getByTestId('quit.stop.answer.no'))
    await waitFor(() => expect(onClosed).toHaveBeenCalledWith('planEnded'))
    expect(quitPlanStore?.row).toMatchObject({ status: 'former', quitDate: '2025-12-01', answeredOn: '2026-12-01' })
    expect(screen.queryByTestId('quit.toast')).toBeNull()
  })
})

describe('The anniversary when the app comes back to the foreground (6.3, decision 61)', () => {
  let appStateListener: ((state: AppStateStatus) => void) | null = null
  beforeEach(() => {
    appStateListener = null
    jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
      if (type === 'change') appStateListener = listener as (state: AppStateStatus) => void
      return { remove: jest.fn() }
    })
  })
  afterEach(() => jest.restoreAllMocks())

  const comeBack = async () => {
    await act(async () => {
      appStateListener?.('active')
    })
  }

  it('back on the anniversary after 04:00: the plan ends quietly on that read; another return that day reads nothing', async () => {
    let clock = new Date(2026, 10, 30, 15, 0)
    const { quitPlanStore } = await renderArea({ tobacco: planRow('2025-12-01'), services: { now: () => clock } })
    expect(quitPlanStore?.row).toMatchObject({ status: 'quitting' })
    const load = jest.spyOn(given(quitPlanStore), 'load')

    // Same check-in day (before 04:00 the next morning): nothing is read.
    clock = new Date(2026, 11, 1, 3, 59)
    await comeBack()
    expect(load).not.toHaveBeenCalled()

    clock = new Date(2026, 11, 1, 4, 0)
    await comeBack()
    await waitFor(() => expect(quitPlanStore?.row).toMatchObject({ status: 'former', quitDate: '2025-12-01', answeredOn: '2026-12-01' }))
    expect(screen.queryByTestId('quit.toast')).toBeNull()
    const reads = load.mock.calls.length

    clock = new Date(2026, 11, 1, 18, 0)
    await comeBack()
    expect(load.mock.calls.length).toBe(reads)
  })

  it('going to the background reads nothing', async () => {
    let clock = new Date(2026, 10, 30, 15, 0)
    const { quitPlanStore } = await renderArea({ tobacco: planRow('2025-12-01'), services: { now: () => clock } })
    const load = jest.spyOn(given(quitPlanStore), 'load')
    clock = new Date(2026, 11, 1, 9, 0)
    await act(async () => {
      appStateListener?.('background')
    })
    expect(load).not.toHaveBeenCalled()
    expect(quitPlanStore?.row).toMatchObject({ status: 'quitting' })
  })
})

describe('Smoke-free area detail with a plan (4, 4.1; Malik QF4; ruling tests 13-15)', () => {
  it('vaper ahead: "Quit plan", 3 of 13 (never 0), the vaper line and "Open your quit plan"', async () => {
    const { onOpen } = await renderArea({ onboarding: vaperOnboarding, tobacco: planRow('2026-12-01', vaperRow) })
    expect(screen.getByTestId('area.detail.state.quitPlan')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.level')).toHaveTextContent('Quit plan')
    expect(screen.getByText('3 of 13 points')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.pointsFromQuit')).toHaveTextContent(
      'Your Smoke-free points stay as they are until your quit date. From the next day, they go up.',
    )
    expect(screen.getByText('Your quit date is Tuesday 1 December.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('area.detail.nextStep.openQuit'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'quitPlan' })
  })

  // RF-105: the area's quit-date line follows the phone's region.
  it('a GB phone: the quit-date line reads day before month', async () => {
    await renderArea({ tobacco: planRow('2026-12-01'), services: { region: 'GB' } })
    expect(screen.getByText('Your quit date is Tuesday 1 December.')).toBeOnTheScreen()
  })

  it('a US phone: the quit-date line reads month before day', async () => {
    await renderArea({ tobacco: planRow('2026-12-01'), services: { region: 'US' } })
    expect(screen.getByText('Your quit date is Tuesday, December 1.')).toBeOnTheScreen()
  })

  it('vaper day 1: "Quit plan · day 1", still 3, the vaper day-1 lines', async () => {
    await renderArea({ onboarding: vaperOnboarding, tobacco: planRow(today, vaperRow) })
    expect(screen.getByTestId('area.detail.level')).toHaveTextContent('Quit plan · day 1')
    expect(screen.getByText('Day 1 of your quit plan. Your Smoke-free points go up on day 2, from 04:00.')).toBeOnTheScreen()
    expect(screen.getByText('3 of 13 points')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.pointsFromQuit')).toHaveTextContent('Your Smoke-free points go up on day 2 of your quit plan, from 04:00.')
  })

  it('vaper day 11 with 3 slip days: 3 of 13 and the vaper line, never "Points are paused"', async () => {
    await renderArea({ onboarding: vaperOnboarding, tobacco: planRow('2026-11-20', vaperRow), records: slips('2026-11-25', '2026-11-27', '2026-11-29') })
    expect(screen.getByTestId('area.detail.level')).toHaveTextContent('Quit plan · day 11')
    expect(screen.getByText('3 of 13 points')).toBeOnTheScreen()
    expect(screen.getByTestId('area.detail.pointsFromQuit')).toHaveTextContent(/back where they started for now/)
    expect(screen.queryByText(/Points are paused/)).toBeNull()
  })

  it('vaper day 2 with no slips: 6 of 13, "Day 2 of your quit plan."', async () => {
    await renderArea({ onboarding: vaperOnboarding, tobacco: planRow(addDays(today, -1), vaperRow) })
    expect(screen.getByText('6 of 13 points')).toBeOnTheScreen()
    expect(screen.getByText('Day 2 of your quit plan.')).toBeOnTheScreen()
    expect(screen.queryByTestId('area.detail.pointsFromQuit')).toBeNull()
  })

  it('smoker day 12 with 3 slip days: no points lines (K5) and "Points are paused for now…"', async () => {
    await renderArea({ tobacco: planRow('2026-11-19'), records: slips('2026-11-25', '2026-11-27', '2026-11-29') })
    expect(screen.getByTestId('area.detail.level')).toHaveTextContent('Quit plan · day 12')
    expect(screen.queryByText(/of 13/)).toBeNull()
    expect(screen.getByTestId('area.detail.pointsFromQuit')).toHaveTextContent(/^Points are paused for now/)
  })

  it('a finished plan ("Yes") shows the quit rows: "Quit less than a year ago", no plan rows', async () => {
    await renderArea({ tobacco: { ...smokerRow, status: 'former', quitDate: '2026-11-19', answeredOn: today } })
    expect(screen.getByText(/Quit less than a year ago/)).toBeOnTheScreen()
    expect(screen.queryByTestId('area.detail.nextStep.openQuit')).toBeNull()
    expect(screen.getByText('6 of 13 points')).toBeOnTheScreen()
  })
})

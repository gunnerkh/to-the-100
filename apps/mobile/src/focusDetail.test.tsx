import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { createFocusDaysRepository, createFocusRepository, eraseHealthData, type FocusInput, type SqlDatabase } from '@tothe100/platform-storage'
import { useState } from 'react'
import { AccessibilityInfo, Text } from 'react-native'
import { addDays } from './checkInAnswers'
import { checkInRecord } from './checkInTestHarness'
import { FocusDetailScreen, FocusPickerScreen, HomeScreen } from './components'
import { storeHealthDecision } from './healthConsentTestHarness'
import { createMemoryFocusDaysStore } from './focusDaysStore'
import { useFocusDays } from './hooks'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { createFakeHealthAdapter } from './onboardingTestHarness'
import { setUpWeeklyReview, type WeeklyReviewSetup } from './weeklyReviewTestHarness'

// Wednesday 2 December 2026. This week's focus started on Monday 30 November; the review day is Sunday 6 December.
const at = (hour: number, minute = 0, date = 2) => new Date(2026, 11, date, hour, minute)
const writeOptions = { updatedAt: '2026-11-30T10:00:00.000Z', newId: (() => { let id = 0; return () => `seed-${(id += 1)}` })() }

const focusRow = (action: string, weekStart = '2026-11-30', extra: Partial<FocusInput> = {}): FocusInput => ({
  weekStart,
  pillar: action.split('.')[0] ?? 'activity',
  action,
  progressDays: 0,
  dismissedPillars: [],
  ...extra,
})

// What was saved before: the health agreement counted then, also where it is off now.
const whileItCounted = { checkHealthAgreement: async () => null }

type Seed = { focus?: FocusInput[]; tapped?: string[]; action?: string }

const seedWith =
  ({ focus = [focusRow('activity.walkAfterLunch')], tapped = [], action = 'activity.walkAfterLunch' }: Seed) =>
  async (db: SqlDatabase) => {
    for (const row of focus) await createFocusRepository(db, whileItCounted).saveFocus(row, writeOptions)
    const rows = tapped.map((day) => ({ weekStart: '2026-11-30', day, action, source: 'tap' as const, markedOn: day }))
    await createFocusDaysRepository(db, whileItCounted).insertFocusDays(rows, writeOptions)
  }

const known = {
  tobacco: { ...emptyTobacco, status: 'never' as const, smokeAtHome: true },
  alcohol: 'yes' as const,
  // Answers that leave "An alcohol-free day" open.
  drinking: { days: '2' as const, usual: '2' as const, most: '3' as const },
  profile: { birthYear: 1960, sex: 'female' as const, heightCm: 165, weightKg: 70, wheelchair: false, hideWeight: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' as const },
}

type Setup = WeeklyReviewSetup & Seed & { readFirst?: () => Promise<void>; readWeeklyFirst?: () => Promise<void> }

const renderDetail = async ({ focus, tapped, action, readFirst, readWeeklyFirst, ...setup }: Setup = {}) => {
  const harness = await setUpWeeklyReview({ now: at(14), onboarding: known, seed: seedWith({ focus, tapped, action }), ...setup })
  if (readFirst) {
    const { loadState } = harness.onboardingRepository
    harness.onboardingRepository.loadState = async () => {
      await readFirst()
      return loadState()
    }
  }
  if (readWeeklyFirst) {
    const { load } = harness.weeklyReviewStore
    harness.weeklyReviewStore.load = async (today) => {
      await readWeeklyFirst()
      return load(today)
    }
  }
  const props = { onBack: jest.fn(), onChange: jest.fn(), onChoose: jest.fn(), onClose: jest.fn() }
  await render(
    <harness.Providers>
      <FocusDetailScreen {...props} />
    </harness.Providers>,
  )
  return { ...harness, ...props }
}

const storedDays = async (harness: { focusDaysRepository: ReturnType<typeof createFocusDaysRepository> }) =>
  (await harness.focusDaysRepository.listFocusDays('2026-11-30')).map((row) => `${row.day}:${row.source}`)

describe('focus detail: Done today and Undo (tap habit, target 5)', () => {
  it('case 5 and 6: 14:00 with 2 days counted, Done today counts today; Undo takes it back', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility')
    const harness = await renderDetail({ tapped: ['2026-11-30', '2026-12-01'] })
    expect(await screen.findByTestId('focus.detail.progress')).toHaveTextContent('2 of 5 days')
    expect(screen.getByTestId('focus.detail.area')).toHaveTextContent("This week's focus · Activity")
    expect(screen.getByTestId('focus.detail.action')).toHaveTextContent('Walk 20 minutes after lunch')
    expect(screen.getByTestId('focus.detail.howItCounts')).toHaveTextContent('On each day you do it, tap Done today.')
    expect(screen.getByTestId('focus.detail.until')).toHaveTextContent('Until Sunday 6 December')
    expect(screen.getByTestId('focus.detail.daysCounted')).toHaveTextContent('Days counted: Monday, Tuesday')
    // 13:00 and later: no yesterday block at all (case 11).
    expect(screen.queryByTestId('focus.detail.doneYesterday')).toBeNull()

    await fireEvent.press(screen.getByTestId('focus.detail.doneToday'))
    expect(await screen.findByTestId('focus.detail.state.countedToday')).toHaveTextContent('Counted for today', { exact: false })
    expect(screen.queryByTestId('focus.detail.doneToday')).toBeNull()
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent('3 of 5 days')
    expect(screen.getByTestId('focus.detail.daysCounted')).toHaveTextContent('Days counted: Monday, Tuesday, Wednesday')
    expect(announce).toHaveBeenCalledWith('Counted. 3 of 5 days')
    expect(await storedDays(harness)).toEqual(['2026-11-30:tap', '2026-12-01:tap', '2026-12-02:tap'])

    expect(screen.getByTestId('focus.detail.undoToday').props.accessibilityLabel).toBe('Undo today')
    await fireEvent.press(screen.getByTestId('focus.detail.undoToday'))
    expect(await screen.findByTestId('focus.detail.doneToday')).toBeTruthy()
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent('2 of 5 days')
    expect(announce).toHaveBeenCalledWith('Not counted. 2 of 5 days')
    expect(await storedDays(harness)).toEqual(['2026-11-30:tap', '2026-12-01:tap'])
    announce.mockRestore()
  })

  it('case 7: a day counted once stays counted, with no button, when the screen opens again', async () => {
    await renderDetail({ tapped: ['2026-12-02'] })
    expect(await screen.findByTestId('focus.detail.state.countedToday')).toBeTruthy()
    expect(screen.queryByTestId('focus.detail.doneToday')).toBeNull()
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent('1 of 5 days')
  })

  it('case 23: at 5 of 5 a habit still shows Done today; the line stays "done for this week" and the day is listed', async () => {
    await renderDetail({ now: at(14, 0, 5), tapped: ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'] })
    expect(await screen.findByTestId('focus.detail.progress')).toHaveTextContent('5 of 5 days · done for this week')
    await fireEvent.press(screen.getByTestId('focus.detail.doneToday'))
    expect(await screen.findByTestId('focus.detail.state.countedToday')).toBeTruthy()
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent('5 of 5 days · done for this week')
    expect(screen.getByTestId('focus.detail.daysCounted')).toHaveTextContent('Days counted: Monday, Tuesday, Wednesday, Thursday, Friday, Saturday')
  })
})

describe('focus detail: yesterday in the morning window', () => {
  it('case 10 and 14: 11:00, Done yesterday counts yesterday; both days can be counted, each with its own Undo', async () => {
    const harness = await renderDetail({ now: at(11) })
    await fireEvent.press(await screen.findByTestId('focus.detail.doneYesterday'))
    expect(await screen.findByTestId('focus.detail.state.countedYesterday')).toHaveTextContent('Counted for yesterday', { exact: false })
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent('1 of 5 days')
    await fireEvent.press(screen.getByTestId('focus.detail.doneToday'))
    expect(await screen.findByTestId('focus.detail.undoToday')).toBeTruthy()
    expect(screen.getByTestId('focus.detail.undoYesterday').props.accessibilityLabel).toBe('Undo yesterday')
    await fireEvent.press(screen.getByTestId('focus.detail.undoYesterday'))
    expect(await screen.findByTestId('focus.detail.doneYesterday')).toBeTruthy()
    expect(screen.getByTestId('focus.detail.state.countedToday')).toBeTruthy()
    expect(await storedDays(harness)).toEqual(['2026-12-02:tap'])
  })

  it('case 13: a focus that started today shows no yesterday block, and "0 of 5 days · starts today"', async () => {
    await renderDetail({ now: at(9), focus: [focusRow('activity.walkAfterLunch', '2026-12-02')] })
    expect(await screen.findByTestId('focus.detail.progress')).toHaveTextContent('0 of 5 days · starts today')
    expect(screen.queryByTestId('focus.detail.doneYesterday')).toBeNull()
    expect(screen.queryByTestId('focus.detail.daysCounted')).toBeNull()
  })
})

describe('focus detail: automatic steps idea', () => {
  const stepsSetup = (steps: Record<string, number>): Setup => {
    const healthAdapter = createFakeHealthAdapter('android', { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] })
    healthAdapter.readDailySteps = jest.fn(async (range) => range.dateKeys.map((date) => ({ date, steps: steps[date] ?? 3000 })))
    return {
      onboarding: { ...known, healthConnection: 'connected' },
      services: { healthAdapter },
      focus: [focusRow('activity.steps')],
      action: 'activity.steps',
    }
  }

  it('case 15 and 17: days at 7,000 steps count by themselves, with no Undo and no Done today', async () => {
    const harness = await renderDetail(stepsSetup({ '2026-12-01': 8000, '2026-12-02': 7200 }))
    expect(await screen.findByTestId('focus.detail.state.countedTodaySteps')).toHaveTextContent('Counted for today from your steps', { exact: false })
    expect(screen.queryByTestId('focus.detail.doneToday')).toBeNull()
    expect(screen.queryByTestId('focus.detail.undoToday')).toBeNull()
    expect(screen.getByTestId('focus.detail.howItCounts')).toHaveTextContent('Counts by itself on days with 7,000 steps or more. You can also tap Done today.')
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent('2 of 5 days')
    expect(await storedDays(harness)).toEqual(['2026-12-01:automatic', '2026-12-02:automatic'])
  })

  it('RF-250: without a valid health agreement they wait, the page works, and nothing is logged as a failure', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    const setup = stepsSetup({ '2026-12-01': 8000, '2026-12-02': 7200 })
    let db: SqlDatabase | null = null
    const read = setup.services!.healthAdapter!.readDailySteps
    // Another phone's "no" is here before the days are saved; the app's screens don't know it yet.
    setup.services!.healthAdapter!.readDailySteps = async (range) => {
      await storeHealthDecision(db!, { granted: false, recordedAt: '2026-12-01T10:00:00.000Z' })
      return read(range)
    }
    const seed = seedWith({ focus: setup.focus, action: setup.action })
    const harness = await renderDetail({ ...setup, seed: async (database) => ((db = database), seed(database)) })
    expect(await screen.findByTestId('focus.detail.progress')).toHaveTextContent('0 of 5 days')
    await act(async () => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(await storedDays(harness)).toEqual([])
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('RF-131: "Delete my health information" while the steps are being read: no day is counted from them', async () => {
    const setup = stepsSetup({ '2026-12-01': 8000, '2026-12-02': 7200 })
    const read = setup.services?.healthAdapter?.readDailySteps
    if (!read) throw new Error('no Health adapter')
    let release: () => void = () => undefined
    const released = new Promise<void>((resolve) => (release = resolve))
    const readDailySteps = jest.fn(async (range: Parameters<typeof read>[0]) => released.then(() => read(range)))
    const harness = await renderDetail({ ...setup, services: { healthAdapter: { ...setup.services!.healthAdapter!, readDailySteps } } })
    const insert = jest.spyOn(harness.focusDaysRepository, 'insertFocusDays')
    await waitFor(() => expect(readDailySteps).toHaveBeenCalled())
    expect(await screen.findByTestId('focus.detail.doneToday')).toBeTruthy()
    await eraseHealthData(harness.db, { at: at(14).toISOString(), serverErasePending: false })
    await act(async () => release())
    await waitFor(() => expect(insert).toHaveBeenCalled())
    expect(await insert.mock.results[0]?.value).toEqual([])
    expect(await storedDays(harness)).toEqual([])
  })

  it('case 19: under the number, Done today and the steps line; never a warning', async () => {
    await renderDetail(stepsSetup({}))
    expect(await screen.findByTestId('focus.detail.doneToday')).toBeTruthy()
    expect(screen.getByTestId('focus.detail.howItCounts')).toHaveTextContent('7,000 steps', { exact: false })
  })
})

describe('focus detail: one-off idea (target 1)', () => {
  it('case 20: Done today reaches the target; Undo brings Done today back', async () => {
    await renderDetail({ focus: [focusRow('smokeFree.smokeFreeHome')], action: 'smokeFree.smokeFreeHome' })
    expect(await screen.findByTestId('focus.detail.howItCounts')).toHaveTextContent("When you've done it, tap Done today.")
    await fireEvent.press(screen.getByTestId('focus.detail.doneToday'))
    expect(await screen.findByTestId('focus.detail.progress')).toHaveTextContent('1 of 1 day · done for this week')
    await fireEvent.press(screen.getByTestId('focus.detail.undoToday'))
    expect(await screen.findByTestId('focus.detail.progress')).toHaveTextContent('0 of 1 day')
  })

  it('case 21: the next day, no Done today, no Undo; the day is listed', async () => {
    await renderDetail({ focus: [focusRow('smokeFree.smokeFreeHome')], action: 'smokeFree.smokeFreeHome', tapped: ['2026-11-30'] })
    expect(await screen.findByTestId('focus.detail.progress')).toHaveTextContent('1 of 1 day · done for this week')
    expect(screen.queryByTestId('focus.detail.doneToday')).toBeNull()
    expect(screen.queryByTestId('focus.detail.undoToday')).toBeNull()
    expect(screen.getByTestId('focus.detail.daysCounted')).toHaveTextContent('Days counted: Monday')
  })
})

describe('focus detail: other states', () => {
  it('S8 (case 3): no focus, "Choose a focus" opens the picker', async () => {
    const harness = await renderDetail({ focus: [] })
    expect(await screen.findByTestId('focus.detail.state.noFocus')).toBeTruthy()
    expect(screen.getByText('Pick one small step for this week.')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('focus.detail.choose'))
    expect(harness.onChoose).toHaveBeenCalled()
    expect(screen.queryByTestId('focus.detail.changeFocus')).toBeNull()
  })

  it('S7 (case 25): after "Save my week" the new focus shows "Starts tomorrow", no bar, no Done buttons', async () => {
    await renderDetail({ now: at(10, 0, 6), focus: [focusRow('activity.walkAfterLunch'), focusRow('sleep.sameBedtime', '2026-12-07')] })
    expect(await screen.findByTestId('focus.detail.state.startsTomorrow')).toBeTruthy()
    expect(screen.getByTestId('focus.detail.action')).toHaveTextContent('Go to bed at about the same time each night')
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent('Starts tomorrow')
    expect(screen.queryByTestId('focus.detail.bar')).toBeNull()
    expect(screen.queryByTestId('focus.detail.doneToday')).toBeNull()
    expect(screen.queryByTestId('focus.detail.doneYesterday')).toBeNull()
  })

  // Next week's walking focus goes after "Yes", or once the wheelchair question has no answer (PRD-002). The finished week
  // stays finished.
  it.each([
    ['yes', true],
    ['not answered', null],
  ])('S7 with next week\'s focus hidden (wheelchair answer %s): this week\'s focus without Done or Undo buttons', async (_name, wheelchair) => {
    const focus = [focusRow('sleep.sameBedtime'), focusRow('activity.walkAfterLunch', '2026-12-07')]
    const onboarding = { ...known, profile: { ...known.profile, wheelchair } }
    const view = await renderDetail({ now: at(10, 0, 6), onboarding, focus, action: 'sleep.sameBedtime', tapped: ['2026-12-05'] })
    expect(await screen.findByTestId('focus.detail.state.active')).toBeTruthy()
    expect(screen.getByTestId('focus.detail.action')).toHaveTextContent('Go to bed at about the same time each night')
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent('1 of 5 days')
    for (const id of ['doneToday', 'doneYesterday', 'undoToday', 'undoYesterday']) expect(screen.queryByTestId(`focus.detail.${id}`)).toBeNull()
    expect(view.onClose).not.toHaveBeenCalled()
  })

  it('S7 with next week\'s focus hidden: a day counted before "Save my week" stays counted, without Undo', async () => {
    const focus = [focusRow('sleep.sameBedtime'), focusRow('activity.walkAfterLunch', '2026-12-07')]
    await renderDetail({ now: at(14, 0, 6), onboarding: { ...known, profile: { ...known.profile, wheelchair: true } }, focus, action: 'sleep.sameBedtime', tapped: ['2026-12-06'] })
    expect(await screen.findByTestId('focus.detail.state.countedToday')).toBeTruthy()
    expect(screen.queryByTestId('focus.detail.undoToday')).toBeNull()
  })

  it('S13 (case 26): a failed write says so and keeps the button; a second tap succeeds', async () => {
    const store = createMemoryFocusDaysStore()
    store.failNextWrite = true
    await renderDetail({ focusDaysStore: store })
    await fireEvent.press(await screen.findByTestId('focus.detail.doneToday'))
    expect(await screen.findByTestId('focus.detail.state.saveError')).toHaveTextContent("Couldn't save that. Try again.")
    await fireEvent.press(screen.getByTestId('focus.detail.doneToday'))
    expect(await screen.findByTestId('focus.detail.state.countedToday')).toBeTruthy()
    expect(screen.queryByTestId('focus.detail.state.saveError')).toBeNull()
  })

  it('S12 (case 27): a failed read shows the error with Try again', async () => {
    const store = createMemoryFocusDaysStore()
    store.failReads = true
    await renderDetail({ focusDaysStore: store })
    expect(await screen.findByTestId('focus.detail.state.loadError')).toHaveTextContent("Couldn't load your focus. Try again.", { exact: false })
    store.failReads = false
    await fireEvent.press(screen.getByTestId('focus.detail.tryAgain'))
    expect(await screen.findByTestId('focus.detail.doneToday')).toBeTruthy()
  })

  it('S9 (case 4): health information off closes to Home with no message', async () => {
    const harness = await renderDetail({ consent: false })
    await waitFor(() => expect(harness.onClose).toHaveBeenCalled())
    expect(screen.queryByTestId('focus.detail')).toBeNull()
  })

  it('a slow start from a link: shows loading until the agreement is read, then the focus (RF-205)', async () => {
    let finishRead: () => void = () => undefined
    const { onClose } = await renderDetail({ readFirst: () => new Promise((resolve) => { finishRead = resolve }) })
    expect(screen.getByTestId('focus.detail.state.loading')).toBeOnTheScreen()
    expect(onClose).not.toHaveBeenCalled()
    await act(async () => finishRead())
    expect(await screen.findByTestId('focus.detail.doneToday')).toBeOnTheScreen()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('a start that cannot read the answers: the error with "Try again", then the focus (RF-205)', async () => {
    let attempts = 0
    const readFirst = async () => {
      attempts += 1
      if (attempts === 1) throw new Error('database')
    }
    const { onClose } = await renderDetail({ readFirst })
    await fireEvent.press(await screen.findByTestId('onboarding.storageError.tryAgain'))
    expect(await screen.findByTestId('focus.detail.doneToday')).toBeOnTheScreen()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('opened by a link with setup not finished: closes to Home, which goes on with setup, and shows nothing (RF-205)', async () => {
    const { onClose } = await renderDetail({ completedAt: null })
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(screen.queryByTestId('focus.detail')).toBeNull()
  })

  it('the weekly review cannot be read: the error, and "Try again" reads it again (RF-205)', async () => {
    let attempts = 0
    const readWeeklyFirst = async () => {
      attempts += 1
      if (attempts === 1) throw new Error('database')
    }
    await renderDetail({ readWeeklyFirst })
    expect(await screen.findByTestId('focus.detail.state.loadError')).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId('focus.detail.tryAgain'))
    expect(await screen.findByTestId('focus.detail.doneToday')).toBeOnTheScreen()
  })

  it('Dr. Fatima 5.4: "An alcohol-free day" with drinks on 6 of 7 days shows the talk-to-a-doctor line once', async () => {
    const records = ['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'].map((day) => checkInRecord(day, { drinks: 3 }))
    await renderDetail({ focus: [focusRow('alcohol.oneMoreFreeDay')], action: 'alcohol.oneMoreFreeDay', records })
    expect(await screen.findByTestId('focus.detail.alcoholCaution')).toHaveTextContent(
      'If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day.',
    )
    expect(screen.getAllByText(/talk to a doctor/)).toHaveLength(1)
  })

  it('RF-146, test 7: a focus already on it stays and counts while drinks answers are missing, with the talk-to-a-doctor line', async () => {
    await renderDetail({ focus: [focusRow('alcohol.oneMoreFreeDay')], action: 'alcohol.oneMoreFreeDay', records: [checkInRecord('2026-12-01', { drinks: 0 })] })
    expect(await screen.findByTestId('focus.detail.action')).toHaveTextContent('An alcohol-free day')
    expect(await screen.findByTestId('focus.detail.alcoholCaution')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('focus.detail.doneToday'))
    expect(await screen.findByTestId('focus.detail.state.countedToday')).toBeTruthy()
  })

  it('RF-146: while the check-ins load, the skeleton and no "Done today"; then the note and the button together', async () => {
    const harness = await setUpWeeklyReview({
      now: at(14),
      onboarding: known,
      seed: seedWith({ focus: [focusRow('alcohol.oneMoreFreeDay')], action: 'alcohol.oneMoreFreeDay' }),
    })
    const loadDays = harness.checkInStore.loadDays
    let letCheckInsLoad = () => undefined as void
    const held = new Promise<void>((resolve) => (letCheckInsLoad = resolve))
    harness.checkInStore.loadDays = async (days) => {
      await held
      return loadDays(days)
    }
    const Probe = () => <Text testID="probe">{useFocusDays().status}</Text>
    await render(
      <harness.Providers>
        <Probe />
        <FocusDetailScreen onBack={jest.fn()} onChange={jest.fn()} onChoose={jest.fn()} onClose={jest.fn()} />
      </harness.Providers>,
    )
    // The focus itself has loaded: only the check-ins are missing.
    await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('ready'))
    expect(screen.getByTestId('focus.detail.state.loading')).toBeOnTheScreen()
    expect(screen.queryByTestId('focus.detail.doneToday')).toBeNull()
    await act(async () => letCheckInsLoad())
    await waitFor(() => expect(screen.queryByTestId('focus.detail.state.loading')).toBeNull())
    expect(screen.getByTestId('focus.detail.doneToday')).toBeOnTheScreen()
    expect(screen.getByTestId('focus.detail.alcoholCaution')).toBeOnTheScreen()
  })

  it('no caution line with 7 answered days and drinks on 5', async () => {
    const days = ['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']
    const records = days.map((day, index) => checkInRecord(day, { drinks: index < 2 ? 0 : 3 }))
    await renderDetail({ focus: [focusRow('alcohol.oneMoreFreeDay')], action: 'alcohol.oneMoreFreeDay', records })
    expect(await screen.findByTestId('focus.detail.doneToday')).toBeTruthy()
    expect(screen.queryByTestId('focus.detail.alcoholCaution')).toBeNull()
  })
})

describe('Home focus card reads the counted days', () => {
  it('shows the same count as focus detail (no longer progress_days)', async () => {
    const harness = await setUpWeeklyReview({
      now: at(14),
      onboarding: known,
      seed: seedWith({ focus: [focusRow('activity.walkAfterLunch', '2026-11-30', { progressDays: 9 })], tapped: ['2026-11-30', '2026-12-01'] }),
    })
    await render(
      <harness.Providers>
        <HomeScreen onOpen={jest.fn()} />
      </harness.Providers>,
    )
    await waitFor(() => expect(screen.getByTestId('home.focus.progress')).toHaveTextContent('2 of 5 days'))
  })
})

describe('focus picker on its own', () => {
  it('case 33: from Home "Choose a focus" the title is "This week\'s focus"', async () => {
    const harness = await setUpWeeklyReview({ now: at(14), onboarding: known, seed: seedWith({ focus: [] }) })
    await render(
      <harness.Providers>
        <FocusPickerScreen onClose={jest.fn()} />
      </harness.Providers>,
    )
    expect(await screen.findByText("This week's focus")).toBeTruthy()
    expect(screen.queryByText("Next week's focus")).toBeNull()
  })

  it.each([
    ['this week not saved yet: for this week', [], "This week's focus", '2026-12-06', 'today'],
    ['this week saved, next week\'s walking focus hidden: for next week', [focusRow('activity.walkAfterLunch', '2026-12-07')], "Next week's focus", '2026-12-07', 'tomorrow'],
  ])('"Choose a focus" after "Yes" to the wheelchair question, %s', async (_name, focus, title, weekStart, startsOn) => {
    const onboarding = { ...known, profile: { ...known.profile, wheelchair: true } }
    const harness = await setUpWeeklyReview({ now: at(10, 0, 6), onboarding, seed: seedWith({ focus }) })
    const Flow = () => {
      const [isPickerOpen, setPickerOpen] = useState(false)
      return isPickerOpen ? <FocusPickerScreen onClose={() => setPickerOpen(false)} /> : <FocusDetailScreen onBack={jest.fn()} onClose={jest.fn()} onChange={jest.fn()} onChoose={() => setPickerOpen(true)} />
    }
    await render(
      <harness.Providers>
        <Flow />
      </harness.Providers>,
    )
    await fireEvent.press(await screen.findByTestId('focus.detail.choose'))
    expect(await screen.findByText(title)).toBeTruthy()
    await fireEvent.press(screen.getByTestId('weeklyReview.focus.idea0'))
    await act(async () => {
      void fireEvent.press(screen.getByTestId('weeklyReview.focus.save'))
    })
    expect(await screen.findByTestId('focus.detail.progress')).toHaveTextContent(startsOn === 'today' ? /starts today$/ : 'Starts tomorrow')
    const rows = await harness.repositories.focus.listFocus('2026-11-01', '2026-12-31')
    expect(rows).toMatchObject([{ weekStart, countsFrom: null }])
    expect(rows[0]?.action).not.toBe('activity.walkAfterLunch')
  })

  // Focus detail and the picker in one tree, as the stack holds them.
  const DetailWithPicker = () => {
    const [isPickerOpen, setPickerOpen] = useState(false)
    return isPickerOpen ? (
      <FocusPickerScreen mode="change" onClose={() => setPickerOpen(false)} />
    ) : (
      <FocusDetailScreen onBack={jest.fn()} onClose={jest.fn()} onChoose={jest.fn()} onChange={() => setPickerOpen(true)} />
    )
  }

  it('case 29 and 30: change mode, no Keep, the current action left out; Save replaces the week and counts from today', async () => {
    const harness = await setUpWeeklyReview({
      now: at(14),
      onboarding: known,
      seed: seedWith({ focus: [focusRow('activity.walkAfterLunch')], tapped: ['2026-11-30'] }),
    })
    await render(
      <harness.Providers>
        <DetailWithPicker />
      </harness.Providers>,
    )
    await fireEvent.press(await screen.findByTestId('focus.detail.changeFocus'))
    expect(await screen.findByText("Change this week's focus")).toBeTruthy()
    expect(screen.getByTestId('weeklyReview.focus.changeHelper')).toHaveTextContent('Your new focus starts today. Days already counted stay counted.')
    expect(screen.queryByTestId('weeklyReview.focus.keep')).toBeNull()
    expect(screen.queryByText('Walk 20 minutes after lunch')).toBeNull()

    await fireEvent.press(screen.getByTestId('weeklyReview.focus.idea0'))
    const chosen = screen.getByTestId('weeklyReview.focus.idea0').props.accessibilityLabel as string
    await act(async () => {
      void fireEvent.press(screen.getByTestId('weeklyReview.focus.save'))
    })
    expect(await screen.findByTestId('focus.detail.progress')).toHaveTextContent(/^0 of \d+ days? · starts today$/)
    expect(await screen.findByTestId('home.toast.focusSaved')).toHaveTextContent(`This week's focus: ${chosen.split(',')[0]}`, { exact: false })
    const rows = await harness.repositories.focus.listFocus('2026-11-01', '2026-12-31')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ weekStart: '2026-11-30', countsFrom: '2026-12-02' })
    // The old focus's day stays stored.
    expect(await storedDays(harness)).toEqual(['2026-11-30:tap'])
  })

  it.each<[string, (number | null)[], boolean]>([
    ['7 days answered, drinks on 5', [3, 3, 0, 3, 0, 3, 3], true],
    ['only 6 days answered', [3, 3, null, 0, 0, 0, 3], false],
  ])('RF-146, %s: the Alcohol ideas in Change focus', async (_name, drinksAnswers, isOffered) => {
    const records = drinksAnswers.map((drinks, index) => checkInRecord(addDays('2026-12-02', index - 6), { drinks }))
    const harness = await setUpWeeklyReview({ now: at(14), onboarding: known, records, seed: seedWith({}) })
    await render(
      <harness.Providers>
        <DetailWithPicker />
      </harness.Providers>,
    )
    await fireEvent.press(await screen.findByTestId('focus.detail.changeFocus'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.focus.otherArea'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.areaPicker.area.alcohol'))
    expect(await screen.findByText('Choose a smaller glass')).toBeOnTheScreen()
    expect(screen.getByText('A glass of water between drinks')).toBeOnTheScreen()
    expect(screen.queryByText('An alcohol-free day') !== null).toBe(isOffered)
  })

  it('case 31: Save with nothing ticked closes with nothing changed and no toast', async () => {
    const harness = await setUpWeeklyReview({ now: at(14), onboarding: known, seed: seedWith({}) })
    await render(
      <harness.Providers>
        <DetailWithPicker />
      </harness.Providers>,
    )
    await fireEvent.press(await screen.findByTestId('focus.detail.changeFocus'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.focus.save'))
    expect(await screen.findByTestId('focus.detail.action')).toHaveTextContent('Walk 20 minutes after lunch')
    expect(screen.queryByTestId('home.toast.focusSaved')).toBeNull()
    expect(await harness.repositories.focus.listFocus('2026-11-01', '2026-12-31')).toMatchObject([{ action: 'activity.walkAfterLunch', countsFrom: null }])
  })

  it.each([
    ['shown', false, 'activity.walkAfterLunch', 'sleep.sameBedtime'],
    ['hidden after "Yes" to the wheelchair question', true, 'sleep.sameBedtime', 'activity.walkAfterLunch'],
  ])('case 32: in S7 the picker changes next week\'s focus (%s)', async (_name, wheelchair, thisWeek, nextWeek) => {
    const harness = await setUpWeeklyReview({
      now: at(10, 0, 6),
      onboarding: { ...known, profile: { ...known.profile, wheelchair } },
      seed: seedWith({ focus: [focusRow(thisWeek), focusRow(nextWeek, '2026-12-07')] }),
    })
    await render(
      <harness.Providers>
        <DetailWithPicker />
      </harness.Providers>,
    )
    await fireEvent.press(await screen.findByTestId('focus.detail.changeFocus'))
    expect(await screen.findByText("Change next week's focus")).toBeTruthy()
    expect(screen.getByTestId('weeklyReview.focus.changeHelper')).toHaveTextContent('Your new focus starts tomorrow.')
    await fireEvent.press(screen.getByTestId('weeklyReview.focus.idea0'))
    await act(async () => {
      void fireEvent.press(screen.getByTestId('weeklyReview.focus.save'))
    })
    expect(await screen.findByTestId('home.toast.focusSaved')).toHaveTextContent(/Next week's focus: /)
    const rows = await harness.repositories.focus.listFocus('2026-11-01', '2026-12-31')
    expect(rows.map((row) => row.weekStart)).toEqual(['2026-11-30', '2026-12-07'])
    expect(rows[0]?.action).toBe(thisWeek)
    expect(rows[1]?.action).not.toBe(nextWeek)
  })
})

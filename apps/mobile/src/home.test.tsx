import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import { AppState, StyleSheet } from 'react-native'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn, type CheckInSetup } from './checkInTestHarness'
import { CheckInSheet, HomeScreen } from './components'
import { maxFontSizeMultiplier } from './consts'

// Monday 30 November 2026, 15:00. Onboarding was on 20 November unless a test says otherwise.
const today = '2026-11-30'

// Tobacco, alcohol, body and family and friends from onboarding: 4 areas.
const fourAreas: CheckInSetup['onboarding'] = {
  tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
  alcohol: 'noOrRarely',
  profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' },
}

const sleepNight = (offset: number) => ({
  sleepStart: new Date(2026, 10, 29 + offset, 23, 0).toISOString(),
  sleepEnd: new Date(2026, 10, 30 + offset, 7, 0).toISOString(),
})
const foodAnswers = { goodGroups: ['vegetables', 'fruit', 'fishSeafood'], limitAnswer: false }

// Sleep confirmed on 4 mornings (5 areas), and Food on 3 days (6 areas).
const sleepRecords = [-3, -2, -1, 0].map((offset) => checkInRecord(addDays(today, offset), sleepNight(offset)))
const sixAreaRecords = [-3, -2, -1, 0].map((offset) =>
  checkInRecord(addDays(today, offset), { ...sleepNight(offset), ...(offset >= -2 ? foodAnswers : {}) }),
)

const renderHome = async (setup: CheckInSetup = {}) => {
  const { Providers, store } = setUpCheckIn({ onboarding: fourAreas, ...setup })
  const onOpen = jest.fn()
  await render(
    <Providers>
      <HomeScreen onOpen={onOpen} />
    </Providers>,
  )
  await screen.findByTestId('home.today')
  return { onOpen, store }
}

// React Native's Jest setup reports a font scale of 2; most tests here check the default text size.
let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))
const setFontScale = (fontScale: number) => {
  mockFontScale = fontScale
}
beforeEach(() => setFontScale(1))

describe('Home score card', () => {
  it('shows the number, the one status line and the areas line; the label reads them in order', async () => {
    const { onOpen } = await renderHome({ records: sixAreaRecords })
    const card = screen.getByTestId('home.score.state.number')
    const score = screen.getByTestId('home.score.number', { includeHiddenElements: true }).props.children as number

    expect(screen.getByTestId('home.score.status')).toHaveTextContent('First comparison after your review on Sunday')
    expect(screen.getByTestId('home.score.areas')).toHaveTextContent('6 of 11 areas · How it works')
    expect(card.props.accessibilityLabel).toBe(
      `Your score: ${score} out of 100. First comparison after your review on Sunday. 6 of 11 areas measured.`,
    )
    await fireEvent.press(card)
    expect(onOpen).toHaveBeenCalledWith({ to: 'howScoreWorks' })
  })

  it('shows the baseline line in the first 7 days', async () => {
    await renderHome({ records: sixAreaRecords, completedAt: new Date(2026, 10, 28, 10, 0).toISOString() })
    expect(screen.getByText('Building your baseline · day 3 of 7')).toBeTruthy()
  })

  it('shows "X of 11" and no number anywhere with fewer than 6 areas; the card opens Areas to add', async () => {
    const { onOpen } = await renderHome({ records: sleepRecords })
    const card = screen.getByTestId('home.score.state.building')

    expect(screen.queryByTestId('home.score.number', { includeHiddenElements: true })).toBeNull()
    expect(screen.getByText('Building your score · add 1 more area')).toBeTruthy()
    expect(screen.getByText('of 11', { includeHiddenElements: true })).toBeTruthy()
    expect(card.props.accessibilityLabel).toBe(
      'Your score is not shown yet. 5 of 11 areas measured. Add 1 more area to see your score.',
    )
    expect(card.props.accessibilityRole).toBe('button')
    await fireEvent.press(card)
    expect(onOpen).toHaveBeenCalledWith({ to: 'areasToAdd' })
    await fireEvent.press(screen.getByTestId('home.score.howItWorks'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'howScoreWorks' })
  })

  it('with no area yet: the empty ring without a number, and no count for screen readers', async () => {
    await renderHome({ onboarding: { tobacco: emptyTobacco, alcohol: null, baseline: emptyBaseline } })
    const card = screen.getByTestId('home.score.state.building')
    expect(card.props.accessibilityLabel).toBe('Your score is not shown yet. Your check-ins and weekly review can add areas.')
    expect(screen.getByTestId('home.score.ring', { includeHiddenElements: true })).toBeTruthy()
    expect(within(card).queryByText('0', { includeHiddenElements: true })).toBeNull()
    expect(within(card).queryByText('of 11', { includeHiddenElements: true })).toBeNull()
  })

  it.each([1, 1.6, 3.1])('at %s text the building line has no line limit, so it is never cut off', async (fontScale) => {
    setFontScale(fontScale)
    await renderHome({ records: sleepRecords })
    const line = screen.getByTestId('home.score.status')
    const texts = [line, ...within(line).queryAllByText(/./)]
    for (const text of texts) {
      expect(text.props.numberOfLines).toBeUndefined()
      expect(text.props.ellipsizeMode).toBeUndefined()
      expect(StyleSheet.flatten(text.props.style)?.height).toBeUndefined()
      expect(StyleSheet.flatten(text.props.style)?.maxHeight).toBeUndefined()
    }
    expect(line).toHaveTextContent('Building your score · add 1 more area')
  })

  it('H1: consent off shows the off ring, hides focus and areas, and keeps Today', async () => {
    const { onOpen } = await renderHome({ consent: false })
    expect(screen.getByText('Your score is off · Turn it on')).toBeTruthy()
    expect(screen.queryByTestId('home.score.number', { includeHiddenElements: true })).toBeNull()
    expect(screen.queryByTestId('home.focus')).toBeNull()
    expect(screen.queryByTestId('home.areas')).toBeNull()
    expect(screen.getByTestId('home.today.startCheckIn')).toBeTruthy()

    await fireEvent.press(screen.getByTestId('home.score.state.off'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'scoreConsent' })
  })

  it('updates the score right after a check-in answer, without leaving Home', async () => {
    const twoFoodDays = [-3, -2, -1, 0].map((offset) =>
      checkInRecord(addDays(today, offset), { ...sleepNight(offset), ...(offset === -2 || offset === -1 ? foodAnswers : {}) }),
    )
    const { Providers } = setUpCheckIn({ onboarding: fourAreas, records: twoFoodDays })
    await render(
      <Providers>
        <HomeScreen onOpen={jest.fn()} />
        <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} />
      </Providers>,
    )
    await screen.findByTestId('home.score.state.building')

    await fireEvent.press(screen.getByTestId('checkIn.food.option.vegetables'))
    await fireEvent.press(screen.getByTestId('checkIn.food.limit.answer.no'))

    expect(await screen.findByTestId('home.score.state.number')).toBeTruthy()
    expect(screen.getByTestId('home.score.areas')).toHaveTextContent('6 of 11 areas · How it works')
  })
})

// Build spec 3.1, "out of 100" placement (20 Dec): below 150% the 88 pt ring holds the number alone and "out of 100"
// sits under it, as secondary text that grows. The building ring's "of 11" stays inside.
describe('Home score ring below 150% text', () => {
  it.each([1, 1.4])('at %s text puts "out of 100" under the ring, not in it, as text that grows', async (fontScale) => {
    setFontScale(fontScale)
    await renderHome({ records: sixAreaRecords })

    const card = screen.getByTestId('home.score.state.number')
    expect(StyleSheet.flatten(card.props.style).flexDirection).toBe('row')
    const ring = within(screen.getByTestId('home.score.ring', { includeHiddenElements: true }))
    expect(ring.getByTestId('home.score.number', { includeHiddenElements: true })).toBeTruthy()
    expect(ring.queryByText('out of 100', { includeHiddenElements: true })).toBeNull()
    const outOf100 = within(card).getByText('out of 100', { includeHiddenElements: true })
    expect(outOf100.props.allowFontScaling).not.toBe(false)
    expect(outOf100.props.maxFontSizeMultiplier).toBe(maxFontSizeMultiplier)
    expect(outOf100.props.numberOfLines).toBeUndefined()
    // Screen readers: the card's label says it; the visible label is not read on its own.
    expect(screen.queryByText('out of 100')).toBeNull()
    expect(card.props.accessibilityLabel).toMatch(/^Your score: \d+ out of 100\./)
  })

  it.each([1, 1.4])('at %s text keeps the building ring\'s "of 11" inside the ring', async (fontScale) => {
    setFontScale(fontScale)
    await renderHome({ records: sleepRecords })

    const ring = within(screen.getByTestId('home.score.ring', { includeHiddenElements: true }))
    expect(ring.getByText('of 11', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.queryByText('out of 100', { includeHiddenElements: true })).toBeNull()
  })
})

describe('Home header, Today and below', () => {
  it('greets by time of day and shows the date at default text', async () => {
    await renderHome({ records: [checkInRecord('2026-11-29', { mood: 3 })] })
    expect(screen.getByTestId('home.header.greeting')).toHaveTextContent('Good afternoon')
    expect(screen.getByTestId('home.header.date')).toHaveTextContent('Monday 30 November')
    // Screen readers skip the logo.
    expect(screen.queryByTestId('home.header.logo')).toBeNull()
    expect(screen.getByTestId('home.header.logo', { includeHiddenElements: true })).toHaveStyle({ width: 80, height: 28 })
    expect(screen.queryByTestId('home.header.offline')).toBeNull()
  })

  it('says "Welcome back" after 3 days away', async () => {
    await renderHome({ completedAt: new Date(2026, 10, 25, 10, 0).toISOString(), records: [checkInRecord('2026-11-26', { mood: 3 })] })
    expect(screen.getByTestId('home.header.greeting')).toHaveTextContent('Welcome back')
  })

  // RF-53: "Welcome back" counts from the later of the last app open and the last check-in.
  const lastOpenStore = (day: string | null) => {
    const store: { day: string | null } = { day }
    const read = jest.fn(async () => store.day)
    const record = jest.fn(async (openDay: string) => {
      store.day = openDay
    })
    return { store, read, record }
  }
  const fiveDaysAgoCheckIn = [checkInRecord('2026-11-25', { mood: 3 })]

  it('RF-53: does not welcome back a person who opened yesterday but has not checked in for 5 days', async () => {
    const lastAppOpenDay = lastOpenStore('2026-11-29')
    await renderHome({ records: fiveDaysAgoCheckIn, services: { lastAppOpenDay } })
    await waitFor(() => expect(lastAppOpenDay.record).toHaveBeenCalledWith(today))
    expect(screen.getByTestId('home.header.greeting')).toHaveTextContent('Good afternoon')
  })

  it('RF-53: welcomes back a person who has not opened the app for 5 days, and keeps it after this open is stored', async () => {
    const lastAppOpenDay = lastOpenStore('2026-11-25')
    await renderHome({ records: fiveDaysAgoCheckIn, services: { lastAppOpenDay } })
    expect(await screen.findByText('Welcome back')).toBeTruthy()
    await waitFor(() => expect(lastAppOpenDay.record).toHaveBeenCalledWith(today))
    expect(lastAppOpenDay.store.day).toBe(today)
    expect(screen.getByTestId('home.header.greeting')).toHaveTextContent('Welcome back')
  })

  // RF-53 follow-up: opens and check-ins are 04:00 check-in days, so Home counts from today's check-in day, not midnight.
  it('RF-53: a 02:00 open on 14 Dec after an open on 11 Dec is 2 check-in days away, not "Welcome back"', async () => {
    const lastAppOpenDay = lastOpenStore('2026-12-11')
    await renderHome({
      now: new Date(2026, 11, 14, 2, 0),
      completedAt: new Date(2026, 11, 1, 10, 0).toISOString(),
      records: [checkInRecord('2026-12-10', { mood: 3 })],
      services: { lastAppOpenDay },
    })
    await waitFor(() => expect(lastAppOpenDay.record).toHaveBeenCalledWith('2026-12-13'))
    expect(screen.getByTestId('home.header.greeting')).toHaveTextContent('Good evening')
  })

  it('RF-53: an open at 04:00 on 14 Dec after an open on 11 Dec is 3 check-in days away: "Welcome back"', async () => {
    const lastAppOpenDay = lastOpenStore('2026-12-11')
    await renderHome({
      now: new Date(2026, 11, 14, 4, 0),
      completedAt: new Date(2026, 11, 1, 10, 0).toISOString(),
      records: [checkInRecord('2026-12-10', { mood: 3 })],
      services: { lastAppOpenDay },
    })
    expect(await screen.findByText('Welcome back')).toBeTruthy()
  })

  it('RF-311: a return to the app on the "deleted" page, with Home under it, reads nothing from the closed database', async () => {
    // A mock already in React Native's own test setup, so it is not restored at the end.
    const listen = jest.mocked(AppState.addEventListener)
    listen.mockClear()
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    const wipe = { isActive: false }
    const lastAppOpenDay = { ...lastOpenStore('2026-11-25'), isStopped: () => wipe.isActive }
    await renderHome({ records: fiveDaysAgoCheckIn, services: { lastAppOpenDay } })
    await waitFor(() => expect(lastAppOpenDay.record).toHaveBeenCalledWith(today))
    const comeBack = () => act(async () => listen.mock.calls.forEach(([, listener]) => listener('active')))
    lastAppOpenDay.read.mockRejectedValue(new Error('Access to closed resource'))

    wipe.isActive = true
    await comeBack()
    expect(warn).not.toHaveBeenCalled()
    expect(screen.getByTestId('home.header.greeting')).toHaveTextContent('Welcome back')

    // Without a wipe the same failure is a real one.
    wipe.isActive = false
    await comeBack()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('appOpen could not load'))
    warn.mockRestore()
  })

  it('puts "Start check-in" and "Snap or say a meal" side by side; Snap or say opens its screen', async () => {
    const { onOpen } = await renderHome()
    expect(screen.getByTestId('home.today.startCheckIn')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('home.today.snapOrSay'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'snapOrSay' })
  })

  it('after Done: the message, then "Snap or say a meal" under it, not beside it', async () => {
    await renderHome({ records: [checkInRecord(today, { mood: 4, doneAt: 'done' })] })
    const message = screen.getByTestId('home.today.doneMessage')
    expect(message.props.children).toBe('All done for today.\nSee you tomorrow.')
    expect(screen.getByTestId('home.today.snapOrSay')).toBeTruthy()
    expect(StyleSheet.flatten(message.parent?.props.style)?.flexDirection).toBeUndefined()
  })

  // Morning Garden: a link starts where the text above it starts.
  it('lines links up with the text above them: beside the sun, and in the focus card', async () => {
    await renderHome({ records: sleepRecords })
    const howItWorks = screen.getByTestId('home.score.howItWorks')
    expect(StyleSheet.flatten(howItWorks.props.style)).toMatchObject({ paddingHorizontal: 0, minHeight: 48 })
    // The ring (120) and the space beside it (16).
    expect(StyleSheet.flatten(howItWorks.parent?.props.style)).toMatchObject({ paddingStart: 136 })
    expect(StyleSheet.flatten(screen.getByTestId('home.focus.choose').props.style)).toMatchObject({ paddingHorizontal: 0, minHeight: 48 })
  })

  it('at 150% text the score card\'s link starts at the card\'s edge, under the text', async () => {
    setFontScale(1.5)
    await renderHome({ records: sleepRecords })
    expect(StyleSheet.flatten(screen.getByTestId('home.score.howItWorks').parent?.props.style)?.paddingStart).toBeUndefined()
  })

  it('a build that cannot read meals: no "Snap or say a meal", and the check-in button has the full width', async () => {
    await renderHome({ services: { canReadMeals: false } })
    expect(screen.queryByTestId('home.today.snapOrSay')).toBeNull()
    let node = screen.getByTestId('home.today.startCheckIn').parent
    while (node && node.props.testID !== 'home.today') {
      expect(StyleSheet.flatten(node.props.style)?.flexDirection).not.toBe('row')
      node = node.parent
    }
  })

  it('asks to confirm sleep, and offers to connect the phone without step data', async () => {
    const { onOpen } = await renderHome()
    expect(screen.getByText('Confirm in check-in')).toBeTruthy()
    expect(screen.getByText('No step data')).toBeTruthy()
    await fireEvent.press(await screen.findByTestId('home.today.connectHealth'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'connectHealth' })
  })

  it('shows confirmed sleep in hours and minutes', async () => {
    await renderHome({ records: sleepRecords })
    expect(screen.getByText('8 h 0 min')).toBeTruthy()
  })

  it('offers "Choose a focus" as a link when no focus was chosen', async () => {
    const { onOpen } = await renderHome()
    await fireEvent.press(screen.getByTestId('home.focus.choose'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'focusPicker' })
  })

  it('lists every area in fixed groups, with the level word or "—", and opens the area', async () => {
    const { onOpen } = await renderHome({ records: sixAreaRecords })
    expect(screen.getByTestId('home.area.purpose').props.accessibilityLabel).toBe('Purpose, not added yet')
    expect(screen.getByTestId('home.area.smokeFree').props.accessibilityLabel).toMatch(/^Smoke-free, (Getting started|Good|Great)$/)
    await fireEvent.press(screen.getByTestId('home.area.purpose'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'area', pillar: 'purpose' })
  })
})

describe('Home at 200% text', () => {
  it('hides the date, shortens the third line, and puts the buttons above the rows', async () => {
    setFontScale(2)
    await renderHome({ records: sixAreaRecords })

    expect(screen.queryByTestId('home.header.date')).toBeNull()
    expect(screen.queryByTestId('home.header.logo', { includeHiddenElements: true })).toBeNull()
    expect(screen.getByTestId('home.score.areas')).toHaveTextContent('How it works')
    // The label keeps the area count.
    expect(screen.getByTestId('home.score.state.number').props.accessibilityLabel).toContain('6 of 11 areas measured.')
    const inOrder = screen.getAllByTestId(/^home\.today\.(finishCheckIn|checkInRow)$/).map((node) => node.props.testID as string)
    expect(inOrder).toEqual(['home.today.finishCheckIn', 'home.today.checkInRow'])
  })

  it('stacks the ring above the text, with "out of 100" beside the ring as text that grows, not in the ring', async () => {
    setFontScale(2)
    await renderHome({ records: sixAreaRecords })

    expect(StyleSheet.flatten(screen.getByTestId('home.score.state.number').props.style).flexDirection).not.toBe('row')
    const ring = within(screen.getByTestId('home.score.ring', { includeHiddenElements: true }))
    expect(ring.queryByText('out of 100', { includeHiddenElements: true })).toBeNull()
    expect(screen.getByText('out of 100').props.allowFontScaling).not.toBe(false)
  })
})

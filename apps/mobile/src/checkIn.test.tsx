import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import { ScrollView, StyleSheet, Text } from 'react-native'
import { checkInRecord, setUpCheckIn, type CheckInSetup, type MemoryCheckInStore } from './checkInTestHarness'
import { CheckInSheet, HomeScreen } from './components'
import { useCheckIn } from './hooks'

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))
beforeEach(() => {
  mockFontScale = 1
})

const today = '2026-11-30'
const yesterday = '2026-11-29'

// Shows the Food pillar state so a test can see the score move after a tap.
const ScoreProbe = () => {
  const { score } = useCheckIn()
  if (score.status !== 'ready') return <Text testID="probe.score">{score.status}</Text>
  const food = score.result.pillars.find((pillar) => pillar.id === 'food')
  return <Text testID="probe.score">{food?.measured ? 'foodMeasured' : 'foodUnmeasured'}</Text>
}

const openSheet = async (setup: CheckInSetup = {}) => {
  const { store, Providers } = setUpCheckIn(setup)
  const onClose = jest.fn()
  const onFinished = jest.fn()
  const onNeedHelp = jest.fn()
  await render(
    <Providers>
      <CheckInSheet onClose={onClose} onFinished={onFinished} onNeedHelp={onNeedHelp} />
      <ScoreProbe />
    </Providers>,
  )
  await screen.findByTestId('checkIn.footer.done')
  return { store, onClose, onFinished, onNeedHelp }
}

const record = (store: MemoryCheckInStore, day: string) => store.records.find((entry) => entry.day === day)

describe('check-in sheet', () => {
  it('shows sleep, mood, alcohol and food for a drinker with no sleep data, in that order', async () => {
    await openSheet()
    expect(screen.getByTestId('checkIn.sleep')).toBeTruthy()
    expect(screen.getByText('Alcohol today')).toBeTruthy()
    expect(screen.getByText('What did you eat today?')).toBeTruthy()
    expect(screen.getByText('0 of 4 answered')).toBeTruthy()
    expect(screen.queryByTestId('checkIn.smokeFree')).toBeNull()
  })

  it('saves each answer the moment it is tapped, and nothing else', async () => {
    const { store } = await openSheet()
    await fireEvent.press(screen.getByTestId('checkIn.mood.answer.4'))

    await waitFor(() => expect(record(store, today)).toMatchObject({ mood: 4 }))
    expect(record(store, today)).toMatchObject({ drinks: null, goodGroups: null, limitAnswer: null, smokeFree: null, sleepStart: null })
    expect(screen.getByText('1 of 4 answered')).toBeTruthy()
  })

  it('never stores the suggested sleep times until "Yes"', async () => {
    const { store } = await openSheet()
    await fireEvent.press(screen.getByTestId('checkIn.sleep.rested.answer.4'))
    await waitFor(() => expect(record(store, today)).toMatchObject({ rested: 4, sleepStart: null, sleepEnd: null }))

    await fireEvent.press(screen.getByTestId('checkIn.sleep.answer.yes'))
    await waitFor(() => expect(record(store, today)?.sleepStart).not.toBeNull())
  })

  it('keeps the two food questions apart and needs a chip after "Yes"', async () => {
    const { store } = await openSheet()
    await fireEvent.press(screen.getByTestId('checkIn.food.option.vegetables'))
    await fireEvent.press(screen.getByTestId('checkIn.food.limit.answer.yes'))

    await waitFor(() => expect(record(store, today)).toMatchObject({ goodGroups: ['vegetables'], limitAnswer: true, limitGroups: [] }))
    expect(screen.getByText('Tap the ones you had.')).toBeTruthy()

    await fireEvent.press(screen.getByTestId('checkIn.food.limit.option.sweets'))
    await waitFor(() => expect(record(store, today)).toMatchObject({ limitGroups: ['sweetsPastries'] }))
    expect(screen.queryByText('Tap the ones you had.')).toBeNull()
  })

  it('makes "None of these" its own answer', async () => {
    const { store } = await openSheet()
    await fireEvent.press(screen.getByTestId('checkIn.food.option.noneOfThese'))
    await waitFor(() => expect(record(store, today)?.goodGroups).toEqual([]))
    expect(screen.getByTestId('checkIn.food.option.noneOfThese').props.accessibilityState).toMatchObject({ selected: true })
  })

  it('clears a card back to "not answered"', async () => {
    const { store } = await openSheet()
    await fireEvent.press(screen.getByTestId('checkIn.drinks.answer.none'))
    await waitFor(() => expect(record(store, today)?.drinks).toBe(0))

    await fireEvent.press(screen.getByTestId('checkIn.drinks.clear'))
    await waitFor(() => expect(record(store, today)?.drinks).toBeNull())
    expect(screen.queryByTestId('checkIn.drinks.clear')).toBeNull()
  })

  it('opens the drinks stepper at 3 for "3 or more"', async () => {
    const { store } = await openSheet()
    await fireEvent.press(screen.getByTestId('checkIn.drinks.answer.3plus'))
    await waitFor(() => expect(record(store, today)?.drinks).toBe(3))
    await fireEvent.press(screen.getByTestId('checkIn.drinks.count.increase'))
    await waitFor(() => expect(record(store, today)?.drinks).toBe(4))
  })

  it('never disables Done: with nothing answered it says what to do and stays open', async () => {
    const { store, onClose, onFinished } = await openSheet()
    await fireEvent.press(screen.getByTestId('checkIn.footer.done'))

    expect(await screen.findByText('Answer any question to save it, or close to come back later.')).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
    expect(onFinished).not.toHaveBeenCalled()
    expect(store.records).toEqual([])
  })

  it('marks the day done after Done with one answer and finishes', async () => {
    const { store, onFinished } = await openSheet()
    await fireEvent.press(screen.getByTestId('checkIn.mood.answer.3'))
    await fireEvent.press(screen.getByTestId('checkIn.footer.done'))

    await waitFor(() => expect(onFinished).toHaveBeenCalled())
    expect(record(store, today)?.doneAt).not.toBeNull()
  })

  it('recalculates the score after each saved answer', async () => {
    const foodDay = { goodGroups: ['vegetables', 'fruit'], limitAnswer: false }
    await openSheet({ records: [checkInRecord('2026-11-28', foodDay), checkInRecord(yesterday, foodDay)] })
    await waitFor(() => expect(screen.getByTestId('probe.score').props.children).toBe('foodUnmeasured'))

    await fireEvent.press(screen.getByTestId('checkIn.food.option.fish'))
    await fireEvent.press(screen.getByTestId('checkIn.food.limit.answer.no'))
    await waitFor(() => expect(screen.getByTestId('probe.score').props.children).toBe('foodMeasured'))
  })

  it('calculates no score without score consent and hides alcohol', async () => {
    const { store } = await openSheet({ consent: false })
    expect(screen.queryByTestId('checkIn.drinks')).toBeNull()
    expect(screen.getByTestId('probe.score').props.children).toBe('noConsent')

    await fireEvent.press(screen.getByTestId('checkIn.mood.answer.2'))
    // Answers are still kept on the phone.
    await waitFor(() => expect(record(store, today)?.mood).toBe(2))
  })

  // RF-103 (T-SP2): the sheet dates follow the phone's region like the rest of the app, not the language alone.
  it('writes the sheet dates for the phone region: a GB phone gets day-month order', async () => {
    await openSheet({ now: new Date(2026, 10, 30, 8, 0), services: { region: 'GB' } })
    expect(screen.getByText('Monday 30 November')).toBeTruthy()
    expect(screen.getAllByText('Yesterday · Sunday 29 November').length).toBe(2)
    expect(screen.queryByText('Monday, November 30')).toBeNull()
  })

  it('writes the sheet dates for the phone region: a US phone gets month-day order', async () => {
    await openSheet({ now: new Date(2026, 10, 30, 8, 0), services: { region: 'US' } })
    expect(screen.getByText('Monday, November 30')).toBeTruthy()
    expect(screen.getAllByText('Yesterday · Sunday, November 29').length).toBe(2)
  })

  // RF-108 (Hirao's #345 follow-up): the Sleep card's times follow the phone's region too. The app is in English on
  // both phones; a GB phone gets a two-digit 24-hour clock ("07:00"), a US phone a 12-hour one ("7:00 AM").
  it('writes the sleep times for a GB phone on a 24-hour clock', async () => {
    await openSheet({ services: { region: 'GB' } })
    expect(screen.getByText('Did you sleep from about 23:30 to 07:00?')).toBeTruthy()

    await fireEvent.press(screen.getByTestId('checkIn.sleep.answer.change'))
    expect(screen.getByTestId('checkIn.sleep.wokeUp.value')).toHaveTextContent('07:00')
  })

  it('writes the sleep times for a US phone on a 12-hour clock', async () => {
    await openSheet({ services: { region: 'US' } })
    expect(screen.getByText(/^Did you sleep from about 11:30\sPM to 7:00\sAM\?$/)).toBeTruthy()

    await fireEvent.press(screen.getByTestId('checkIn.sleep.answer.change'))
    expect(screen.getByTestId('checkIn.sleep.wokeUp.value')).toHaveTextContent(/^7:00\sAM$/)
  })

  it('asks the day cards about yesterday in the morning and saves them there', async () => {
    const { store } = await openSheet({ now: new Date(2026, 10, 30, 8, 0) })
    expect(screen.getByText('What did you eat yesterday?')).toBeTruthy()
    expect(screen.getByText('Alcohol yesterday')).toBeTruthy()
    expect(screen.getAllByText('Yesterday · Sunday 29 November').length).toBe(2)

    await fireEvent.press(screen.getByTestId('checkIn.drinks.answer.2'))
    await fireEvent.press(screen.getByTestId('checkIn.mood.answer.5'))
    await waitFor(() => expect(record(store, yesterday)?.drinks).toBe(2))
    expect(record(store, today)).toMatchObject({ mood: 5, drinks: null })
  })

  it('shows smoke-free in quit mode with a kind reply to a slip', async () => {
    const { store } = await openSheet({ settings: { quitDate: '2026-11-01', extrasTurnedOn: false } })
    await fireEvent.press(screen.getByTestId('checkIn.smokeFree.answer.slipped'))

    expect(await screen.findByText("That's okay. Every smoke-free day still counts.")).toBeTruthy()
    await waitFor(() => expect(record(store, today)?.smokeFree).toBe(false))
  })

  it('keeps "Need help?" on the mood card before any answer', async () => {
    const { onNeedHelp } = await openSheet()
    await fireEvent.press(screen.getByTestId('checkIn.mood.needHelp'))
    expect(onNeedHelp).toHaveBeenCalled()
  })

  it('shows Extras on a Sunday and stores only the ticked ones', async () => {
    const { store } = await openSheet({ now: new Date(2026, 10, 29, 15, 0) })
    await fireEvent.press(screen.getByTestId('checkIn.extras.option.sauna'))
    await waitFor(() => expect(record(store, yesterday)?.extras).toEqual(['sauna']))
  })

  it('says so when an answer could not be saved and shows what is stored', async () => {
    const { store } = await openSheet()
    store.failNextWrite = true
    await fireEvent.press(screen.getByTestId('checkIn.mood.answer.1'))

    expect(await screen.findByTestId('checkIn.footer.saveError')).toBeTruthy()
    await waitFor(() => expect(screen.getByText('0 of 4 answered')).toBeTruthy())
  })

  it('shows the edit hint when reopened after Done', async () => {
    await openSheet({ records: [checkInRecord(today, { mood: 3, doneAt: 'done' })] })
    expect(screen.getByText('You can change these until tomorrow morning.')).toBeTruthy()
  })
})

describe('Home Today card', () => {
  const renderHome = async (setup: CheckInSetup = {}) => {
    const { store, Providers } = setUpCheckIn(setup)
    const onOpen = jest.fn()
    await render(
      <Providers>
        <HomeScreen onOpen={onOpen} />
      </Providers>,
    )
    await screen.findByTestId('home.today')
    return { store, onOpen }
  }

  it('offers "Start check-in" with the number of questions', async () => {
    const { onOpen } = await renderHome()
    expect(screen.getByText('4 questions')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('home.today.startCheckIn'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'checkIn' })
  })

  it('offers "Finish check-in" after some answers', async () => {
    await renderHome({ records: [checkInRecord(today, { mood: 4 })] })
    expect(screen.getByText('3 questions left')).toBeTruthy()
    expect(screen.getByTestId('home.today.finishCheckIn')).toBeTruthy()
  })

  it('shows "Done ›" and the done message after Done', async () => {
    await renderHome({ records: [checkInRecord(today, { mood: 4, doneAt: 'done' })] })
    // The done ID sits on a plain view around the row button (TodayCard.tsx), so the value is inside it.
    expect(within(screen.getByTestId('home.today.checkInDone')).getByText('Done ›')).toBeTruthy()
    expect(screen.getByText('All done for today. See you tomorrow.')).toBeTruthy()
    expect(screen.queryByTestId('home.today.startCheckIn')).toBeNull()
  })

  it('counts every card answered as done, even without Done', async () => {
    const all = { mood: 4, rested: 3, drinks: 0, goodGroups: ['fruit'] }
    await renderHome({ records: [checkInRecord(today, all)] })
    expect(screen.getByTestId('home.today.checkInDone')).toBeTruthy()
  })
})

// docs/design/looks-2026-12-25, screens-1, 3.
describe('the check-in as drawn in Morning Garden', () => {
  const styleOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style)

  it('after "Yes" the times stand on one line with "Change", and the answers are gone', async () => {
    await openSheet({ services: { region: 'GB' } })
    expect(screen.queryByTestId('checkIn.sleep.confirmed')).toBeNull()
    await fireEvent.press(screen.getByTestId('checkIn.sleep.answer.yes'))

    const row = within(await screen.findByTestId('checkIn.sleep.confirmed'))
    expect(row.getByText('Slept 23:30 to 07:00')).toBeTruthy()
    expect(row.getByTestId('checkIn.sleep.answer.change')).toBeTruthy()
    expect(styleOf('checkIn.sleep.confirmed')).toMatchObject({ flexDirection: 'row' })
    expect(screen.queryByTestId('checkIn.sleep.answer.yes')).toBeNull()
  })

  it('"Change" on that line opens the times; they stay open while they change, and "Yes" brings the line back', async () => {
    await openSheet({ services: { region: 'GB' } })
    await fireEvent.press(screen.getByTestId('checkIn.sleep.answer.yes'))
    await screen.findByTestId('checkIn.sleep.confirmed')
    await fireEvent.press(screen.getByTestId('checkIn.sleep.answer.change'))
    await fireEvent.press(screen.getByTestId('checkIn.sleep.wokeUp.increase'))
    expect(await screen.findByText('Slept 23:30 to 07:15')).toBeTruthy()
    expect(screen.queryByTestId('checkIn.sleep.confirmed')).toBeNull()

    await fireEvent.press(screen.getByTestId('checkIn.sleep.answer.yes'))
    expect(await screen.findByTestId('checkIn.sleep.confirmed')).toBeTruthy()
    expect(screen.getByText('Slept 23:30 to 07:15')).toBeTruthy()
    expect(screen.queryByTestId('checkIn.sleep.wokeUp.value')).toBeNull()
  })

  it('at 150% text "Change" stands under the times, not beside them', async () => {
    mockFontScale = 1.5
    await openSheet()
    await fireEvent.press(screen.getByTestId('checkIn.sleep.answer.yes'))
    await screen.findByTestId('checkIn.sleep.confirmed')
    expect(styleOf('checkIn.sleep.confirmed')?.flexDirection).toBeUndefined()
  })

  it('"Need help?", "Clear" and "Close" line up with the text around them and stay 48 tall', async () => {
    await openSheet({ records: [checkInRecord(today, { mood: 3 })] })
    for (const link of ['checkIn.mood.needHelp', 'checkIn.mood.clear', 'checkIn.mood.affecting', 'checkIn.sheet.close']) {
      expect(styleOf(link)).toMatchObject({ paddingHorizontal: 0, minHeight: 48 })
    }
  })

  // notes.md 14. What stands above the answers has the same boxes before and after the tap.
  const boxesAboveAnswers = (card: string) => {
    const [first, second] = screen.getByTestId(card).children as unknown as { props: { testID?: string; style?: object } }[]
    return [first, second].map((box) => ({ testID: box?.props.testID, style: StyleSheet.flatten(box?.props.style) }))
  }

  it.each([
    ['checkIn.mood', 'checkIn.mood.answer.4'],
    ['checkIn.drinks', 'checkIn.drinks.answer.none'],
  ])('%s: "Clear" takes room that was kept for it, so the answers do not move', async (card, answer) => {
    await openSheet()
    const room = within(screen.getByTestId(`${card}.titleRow`)).getByTestId(`${card}.clearRoom`, { includeHiddenElements: true })
    expect(room).toHaveTextContent('Clear')
    // Not for screen readers.
    expect(screen.queryByTestId(`${card}.clearRoom`)).toBeNull()
    const roomBox = StyleSheet.flatten(room.props.style)
    const before = boxesAboveAnswers(card)

    await fireEvent.press(screen.getByTestId(answer))
    const clear = await within(screen.getByTestId(`${card}.titleRow`)).findByTestId(`${card}.clear`)
    expect(StyleSheet.flatten(clear.props.style)).toMatchObject(roomBox)
    expect(boxesAboveAnswers(card)).toEqual(before)
    expect(screen.queryByTestId(`${card}.clearRoom`, { includeHiddenElements: true })).toBeNull()
  })

  it('"Need help?" keeps its own row under the mood question', async () => {
    await openSheet({ records: [checkInRecord(today, { mood: 3 })] })
    expect(within(screen.getByTestId('checkIn.mood.titleRow')).queryByTestId('checkIn.mood.needHelp')).toBeNull()
    expect(screen.getByTestId('checkIn.mood.needHelp')).toBeTruthy()
  })

  // Halimat, after part 3: the 48-point tap area is the only room above "Need help?".
  it.each([1, 1.5])('text size %s: no gap between the title and "Need help?", which keeps its 48 points', async (fontScale) => {
    mockFontScale = fontScale
    await openSheet({ records: [checkInRecord(today, { mood: 3 })] })
    const header = screen.getByTestId('checkIn.mood.header')
    expect(within(header).getByTestId('checkIn.mood.needHelp')).toBeTruthy()
    expect(StyleSheet.flatten(header.props.style)?.gap ?? 0).toBe(0)
    expect(StyleSheet.flatten(screen.getByTestId('checkIn.mood.needHelp').props.style).minHeight).toBe(48)
  })

  it('"Clear" ends at the right edge of its 48 points', async () => {
    await openSheet({ records: [checkInRecord(today, { mood: 3 })] })
    expect(StyleSheet.flatten(screen.getByTestId('checkIn.mood.clear').props.style)).toMatchObject({ alignItems: 'flex-end', paddingHorizontal: 0, minWidth: 48, minHeight: 48 })
  })

  it('at 150% text "Clear" stands under the title', async () => {
    mockFontScale = 1.5
    await openSheet({ records: [checkInRecord(today, { mood: 3 })] })
    expect(screen.queryByTestId('checkIn.mood.titleRow')).toBeNull()
    expect(screen.getByTestId('checkIn.mood.clear')).toBeTruthy()
  })

  // The answered card gets taller or shorter in the same tap, so the first scroll goes to an old place.
  it('scrolls to where the next card is once the answered card has its new height, and not again later', async () => {
    const { scrollTo } = Object.getPrototypeOf(ScrollView.prototype) as { scrollTo: jest.Mock }
    await openSheet()
    const layOutMood = (y: number) => fireEvent(screen.getByTestId('checkIn.mood'), 'layout', { nativeEvent: { layout: { x: 0, y, width: 358, height: 200 } } })
    await layOutMood(400)
    scrollTo.mockClear()
    await fireEvent.press(screen.getByTestId('checkIn.sleep.answer.yes'))
    await layOutMood(360)
    expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y: 360 }))

    scrollTo.mockClear()
    await layOutMood(500)
    expect(scrollTo).not.toHaveBeenCalled()
  })
})

// docs/design/looks-2026-12-25/notes.md 6.
describe('after Done', () => {
  const renderBoth = async (setup: CheckInSetup = {}) => {
    const { store, Providers } = setUpCheckIn(setup)
    const onClose = jest.fn()
    const onFinished = jest.fn()
    await render(
      <Providers>
        <HomeScreen onOpen={jest.fn()} />
        <CheckInSheet onClose={onClose} onFinished={onFinished} onNeedHelp={jest.fn()} />
      </Providers>,
    )
    await screen.findByTestId('checkIn.footer.done')
    return { store, onClose, onFinished }
  }
  const all = { mood: 4, rested: 3, drinks: 0, goodGroups: ['fruit'] }

  it.each([
    ['some cards unanswered', {}],
    // MF-17: every card answered already counts as done for Home (4.2), but it is still the day's first Done.
    ['every card already answered', all],
  ])('the first Done opens the finished screen, with no toast: %s', async (_name, answers) => {
    const { onClose, onFinished } = await renderBoth({ records: [checkInRecord(today, answers)] })
    await fireEvent.press(screen.getByTestId('checkIn.mood.answer.5'))
    await fireEvent.press(screen.getByTestId('checkIn.footer.done'))
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1))
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.queryByTestId(/^home\.toast\./)).toBeNull()
  })

  it('a later Done the same day closes the check-in with "Changes saved."', async () => {
    const { onClose, onFinished } = await renderBoth({ records: [checkInRecord(today, { ...all, doneAt: 'done' })] })
    await fireEvent.press(screen.getByTestId('checkIn.mood.answer.5'))
    await fireEvent.press(screen.getByTestId('checkIn.footer.done'))
    expect(await screen.findByTestId('home.toast.changesSaved')).toBeTruthy()
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onFinished).not.toHaveBeenCalled()
  })

  it('Close does not open the finished screen', async () => {
    const { onClose, onFinished } = await renderBoth()
    await fireEvent.press(screen.getByTestId('checkIn.mood.answer.4'))
    await fireEvent.press(screen.getByTestId('checkIn.sheet.close'))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onFinished).not.toHaveBeenCalled()
  })

  it('a first Done that could not be saved keeps the check-in open', async () => {
    const { store, onFinished } = await renderBoth({ records: [checkInRecord(today, { mood: 4 })] })
    store.failNextWrite = true
    await fireEvent.press(screen.getByTestId('checkIn.footer.done'))
    expect(await screen.findByTestId('checkIn.footer.saveError')).toBeTruthy()
    expect(onFinished).not.toHaveBeenCalled()
  })
})

describe('"Saved to today." after a Snap or say log', () => {
  // Stands in for app/snap.tsx's onSaved, which knows where Snap or say was opened from.
  const SnapSaved = ({ place }: { place: 'home' | 'checkInSheet' }) => {
    const { showToast } = useCheckIn()
    return <Text testID="probe.snapSaved" onPress={() => showToast('snapSaved', place)} />
  }

  const renderBoth = async (place: 'home' | 'checkInSheet') => {
    const { Providers } = setUpCheckIn()
    await render(
      <Providers>
        <HomeScreen onOpen={jest.fn()} />
        <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} />
        <SnapSaved place={place} />
      </Providers>,
    )
    await screen.findByTestId('checkIn.footer.done')
  }

  it('from the check-in: drawn on the check-in sheet, which is on top, and not on Home under it', async () => {
    await renderBoth('checkInSheet')
    await fireEvent.press(screen.getByTestId('probe.snapSaved'))
    expect(await screen.findByTestId('checkIn.toast.snapSaved')).toHaveTextContent(/Saved to today\./)
    expect(screen.queryByTestId('home.toast.snapSaved')).toBeNull()
  })

  it('from Home: drawn on Home only', async () => {
    await renderBoth('home')
    await fireEvent.press(screen.getByTestId('probe.snapSaved'))
    expect(await screen.findByTestId('home.toast.snapSaved')).toBeTruthy()
    expect(screen.queryByTestId('checkIn.toast.snapSaved')).toBeNull()
  })

  it('the first Done afterwards takes it away', async () => {
    await renderBoth('checkInSheet')
    await fireEvent.press(screen.getByTestId('probe.snapSaved'))
    await fireEvent.press(screen.getByTestId('checkIn.mood.answer.4'))
    await fireEvent.press(screen.getByTestId('checkIn.footer.done'))
    await waitFor(() => expect(screen.queryByTestId('checkIn.toast.snapSaved')).toBeNull())
    expect(screen.queryByTestId('home.toast.snapSaved')).toBeNull()
  })
})

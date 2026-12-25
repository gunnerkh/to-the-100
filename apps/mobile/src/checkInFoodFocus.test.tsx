import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { ScrollView } from 'react-native'
import { requestCheckInFoodCard, takeCheckInFoodCardRequest } from './checkInFoodFocus'
import { setUpCheckIn, type CheckInSetup } from './checkInTestHarness'
import { CheckInSheet } from './components'

// MF-13: "Choose foods instead" on Snap or say lands the check-in on the Food card (snap-confirm 2.2 and 15.3,
// daily-check-in 7), not at the top on "Last night".

const today = '2026-11-30'
const yesterday = '2026-11-29'

// Jest's ScrollView mock keeps one shared `scrollTo` on its base class.
const scrollToMock = () => {
  const base = Object.getPrototypeOf(ScrollView.prototype) as { scrollTo: jest.Mock }
  base.scrollTo.mockClear()
  return base.scrollTo
}

const layOut = async (testID: string, y: number) => {
  await fireEvent(screen.getByTestId(testID), 'layout', { nativeEvent: { layout: { x: 0, y, width: 320, height: 300 } } })
}

const openSheet = async (focusFoodRequest: number, setup: CheckInSetup = {}) => {
  const { store, Providers } = setUpCheckIn(setup)
  const sheet = (request: number) => (
    <Providers>
      <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} focusFoodRequest={request} />
    </Providers>
  )
  const view = await render(sheet(focusFoodRequest))
  await screen.findByTestId('checkIn.footer.done')
  const scrollTo = scrollToMock()
  return { store, rerender: (request: number) => view.rerender(sheet(request)), scrollTo }
}

describe('the check-in opened by "Choose foods instead" (MF-13)', () => {
  it('lands on the Food card, without animation, once its place is known', async () => {
    const { scrollTo } = await openSheet(1)
    await layOut('checkIn.sleep', 0)
    expect(scrollTo).not.toHaveBeenCalled()
    await layOut('checkIn.food', 940)
    expect(scrollTo).toHaveBeenCalledWith({ y: 940, animated: false })
    expect(screen.getByText('What did you eat today?')).toBeTruthy()
  })

  it("before 12:00 with yesterday's Food card still open, lands on that one", async () => {
    const { scrollTo } = await openSheet(1, { now: new Date(2026, 10, 30, 8, 0) })
    const food = screen.getByTestId('checkIn.food')
    expect(food).toHaveTextContent(/Yesterday/)
    await layOut('checkIn.food', 720)
    expect(scrollTo).toHaveBeenCalledWith({ y: 720, animated: false })
  })

  it('opened from Home without the request: stays at the top', async () => {
    const { scrollTo } = await openSheet(0)
    await layOut('checkIn.food', 940)
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('back from Snap over the sheet (MT-CHK-10 step 2): back at the Food card, answers kept', async () => {
    const { store, rerender, scrollTo } = await openSheet(0)
    await fireEvent.press(screen.getByTestId('checkIn.mood.answer.4'))
    await waitFor(() => expect(store.records.find((entry) => entry.day === today)).toMatchObject({ mood: 4 }))
    await layOut('checkIn.food', 940)
    scrollTo.mockClear()
    await rerender(1)
    expect(scrollTo).toHaveBeenCalledWith({ y: 940, animated: false })
    expect(store.records.find((entry) => entry.day === today)).toMatchObject({ mood: 4 })
    expect(screen.getByText('1 of 4 answered')).toBeTruthy()
    expect(store.records.find((entry) => entry.day === yesterday)).toBeUndefined()
  })
})

describe('the Food card request', () => {
  it('is taken once', () => {
    expect(takeCheckInFoodCardRequest()).toBe(false)
    requestCheckInFoodCard()
    expect(takeCheckInFoodCardRequest()).toBe(true)
    expect(takeCheckInFoodCardRequest()).toBe(false)
  })
})

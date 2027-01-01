import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Stack, router } from 'expo-router'
import { NavigationContext } from 'expo-router/react-navigation'
import { renderRouter } from 'expo-router/testing-library'
import type { ContextType } from 'react'
import { AppState, StyleSheet, Text, type AppStateStatus } from 'react-native'
import * as accessibilityFocus from './accessibilityFocus'
import { createMemoryAiConsentGate } from './aiConsentTestHarness'
import CheckInRoute from './app/check-in'
import CheckInFinishedRoute from './app/check-in-finished'
import SnapRoute from './app/snap'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn, type CheckInSetup, type MemoryCheckInStore } from './checkInTestHarness'
import { CheckInFinishedScreen, CheckInSheet, MealLogProvider } from './components'
import { createFakeAiExtractClient } from './fakeAiExtractClient'
import { emptySnapshot, FocusDaysContext, useCheckIn, WeeklyReviewContext, type FocusDaysContextValue, type SnapServices, type WeeklyReviewContextValue } from './hooks'
import { createMemoryMealLogStore, type MemoryMealLogStore } from './mealLogTestHarness'
import { fakeNeedHelpServices } from './needHelpTestHarness'
import { emptyAnswers } from './onboardingAnswers'

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 640, scale: 3, fontScale: mockFontScale }),
}))
jest.mock('expo-network', () => ({ useNetworkState: () => ({ isConnected: true, isInternetReachable: true }) }))
// The real Snap or say screen, with a fake reader and no camera.
const mockSnapServices = (): SnapServices => {
  let ids = 0
  return {
    isAvailable: true,
    client: createFakeAiExtractClient({ delayMs: 0, now: () => new Date(2026, 10, 30, 15, 0) }),
    capture: { takePhoto: jest.fn(), choosePhoto: jest.fn(), openSettings: jest.fn() },
    consent: createMemoryAiConsentGate(),
    timeZone: 'Asia/Baku',
    newId: () => `item-${(ids += 1)}`,
  }
}
jest.mock('./snapServices', () => ({ createAppSnapServices: () => mockSnapServices() }))
const mockNeedHelpServices = fakeNeedHelpServices
jest.mock('./needHelpServices', () => ({ createNeedHelpServices: () => mockNeedHelpServices() }))
// The app's own listeners, so a test can bring it back to the foreground.
const appStateListeners = new Set<(state: AppStateStatus) => void>()
const comeToForeground = () => act(async () => appStateListeners.forEach((listener) => listener('active')))

beforeEach(() => {
  mockFontScale = 1
  appStateListeners.clear()
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_event: string, listener: (state: AppStateStatus) => void) => {
    appStateListeners.add(listener)
    return { remove: () => appStateListeners.delete(listener) }
  }) as unknown as typeof AppState.addEventListener)
})
afterEach(() => jest.restoreAllMocks())

const today = '2026-11-30'
const doneToday = checkInRecord(today, { mood: 4, doneAt: 'done' })
// Today is a Monday. With the review on Monday, this review week began on Tuesday 24 November.
const reviewOnMonday: CheckInSetup['onboarding'] = { rhythm: { ...emptyAnswers.rhythm, reviewDay: 'mon' }, profile: { ...emptyAnswers.profile, wheelchair: false } }

const walk = { id: 'f1', weekStart: '2026-11-26', pillar: 'activity', action: 'activity.walkAfterDinner', progressDays: 0, dismissedPillars: [], countsFrom: null, updatedAt: 't' }

type Setup = CheckInSetup & { daysDone?: number }

const renderFinished = async ({ daysDone, ...setup }: Setup = {}) => {
  const { Providers } = setUpCheckIn({ records: [doneToday], ...setup })
  const onClose = jest.fn()
  const weekly = daysDone === undefined ? null : ({ status: 'ready', data: { ...emptySnapshot, focus: [walk] } } as unknown as WeeklyReviewContextValue)
  const focusDays = daysDone === undefined ? null : ({ view: { done: daysDone }, carry: { offer: null, isPending: false } } as unknown as FocusDaysContextValue)
  await render(
    <Providers>
      <WeeklyReviewContext.Provider value={weekly}>
        <FocusDaysContext.Provider value={focusDays}>
          <CheckInFinishedScreen onClose={onClose} />
        </FocusDaysContext.Provider>
      </WeeklyReviewContext.Provider>
    </Providers>,
  )
  await screen.findByTestId('checkIn.finished.done')
  return { onClose }
}

describe('the finished check-in screen', () => {
  it('shows the title, the check-in days and one main button', async () => {
    const { onClose } = await renderFinished()
    expect(screen.getByRole('header', { name: 'All done for today. See you tomorrow.' })).toBeTruthy()
    expect(screen.getByText('Your week')).toBeTruthy()
    expect(await screen.findByText('Check-ins on 1 day')).toBeTruthy()
    expect(screen.queryByTestId('checkIn.finished.focus')).toBeNull()
    expect(screen.getAllByRole('button')).toHaveLength(1)
    await fireEvent.press(screen.getByTestId('checkIn.finished.done'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('counts only days with an answer, in the review week so far', async () => {
    const answered = [-7, -6, -3, -1].map((back) => checkInRecord(addDays(today, back), { mood: 3 }))
    // Saturday 28: nothing left in it.
    await renderFinished({ onboarding: reviewOnMonday, records: [...answered, checkInRecord('2026-11-28'), doneToday] })
    // Monday 23 belongs to the week before; Tuesday 24, Friday 27, Sunday 29 and today count.
    expect(await screen.findByText('Check-ins on 4 days')).toBeTruthy()
  })

  it("shows this week's focus as Home does", async () => {
    await renderFinished({ onboarding: reviewOnMonday, daysDone: 3 })
    expect(await screen.findByText("This week's focus · Activity")).toBeTruthy()
    expect(screen.getByTestId('checkIn.finished.focusProgress')).toHaveTextContent('3 of 5 days')
  })

  it('without the health-data consent it shows no focus (H1)', async () => {
    await renderFinished({ consent: false, daysDone: 3 })
    expect(await screen.findByText('Check-ins on 1 day')).toBeTruthy()
    expect(screen.queryByTestId('checkIn.finished.focus')).toBeNull()
  })

  it('says "See you tomorrow." on its own line', async () => {
    await renderFinished()
    expect(screen.getByTestId('checkIn.finished.title').props.children).toBe('All done for today.\nSee you tomorrow.')
  })

  it('says nothing about the score', async () => {
    await renderFinished({ daysDone: 3 })
    expect(screen.queryByText(/score|out of 100/i)).toBeNull()
  })

  it('screen readers start at the title and skip the drawing', async () => {
    const focusOn = jest.spyOn(accessibilityFocus, 'focusOn')
    await renderFinished()
    expect(focusOn).toHaveBeenCalledTimes(1)
    expect(focusOn.mock.calls[0]?.[0].current).toBeTruthy()
    expect(screen.queryByTestId('checkIn.finished.drawing')).toBeNull()
    expect(screen.getByTestId('checkIn.finished.drawing', { includeHiddenElements: true })).toBeTruthy()
  })

  it.each([1, 1.5, 2])('text size %s: Done stands below the scrolling part, never in it', async (fontScale) => {
    mockFontScale = fontScale
    await renderFinished()
    const scroll = screen.getByTestId('checkIn.finished.scroll')
    expect(scroll).toContainElement(screen.getByTestId('checkIn.finished.title'))
    expect(scroll).not.toContainElement(screen.getByTestId('checkIn.finished.done'))
    expect(StyleSheet.flatten(screen.getByTestId('checkIn.finished').props.style)).toMatchObject({ flex: 1 })
  })

  it('closes by itself when today is not done (a link, deleted answers, the next day)', async () => {
    const { onClose } = await renderFinished({ records: [checkInRecord(today, { mood: 4 })] })
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  })
})

// The router opens a screen a moment after the tap: until then the check-in still counts as the screen in front.
it('a save that ends between the tap on "Need help?" and its screen waits until the check-in is in front again', async () => {
  let onFocus: () => void = () => undefined
  const navigation = {
    isFocused: () => true,
    addListener: (event: string, listener: () => void) => {
      if (event === 'focus') onFocus = listener
      return () => undefined
    },
  }
  const { Providers } = setUpCheckIn({ records: [checkInRecord(today, { mood: 4 })] })
  const onFinished = jest.fn()
  await render(
    <Providers>
      <NavigationContext.Provider value={navigation as unknown as ContextType<typeof NavigationContext>}>
        <CheckInSheet onClose={jest.fn()} onFinished={onFinished} onNeedHelp={jest.fn()} />
      </NavigationContext.Provider>
    </Providers>,
  )
  await fireEvent.press(await screen.findByTestId('checkIn.mood.needHelp'))
  await fireEvent.press(screen.getByTestId('checkIn.footer.done'))
  await act(async () => undefined)
  expect(onFinished).not.toHaveBeenCalled()
  await act(async () => onFocus())
  expect(onFinished).toHaveBeenCalledTimes(1)
})

describe('where it opens and where it returns', () => {
  const ToastProbe = () => {
    const { toast, toastPlace } = useCheckIn()
    return (
      <>
        <Text testID="probe.toast">{toast ?? 'none'}</Text>
        <Text testID="probe.toastPlace">{toastPlace}</Text>
      </>
    )
  }

  // With `mealStore`, /snap is the real Snap or say screen; otherwise a stand-in.
  type AppSetup = CheckInSetup & { clock?: { now: Date }; mealStore?: MemoryMealLogStore }
  const openAppAt = async (initialUrl: string, { clock = { now: new Date(2026, 10, 30, 15, 0) }, mealStore, ...setup }: AppSetup = {}) => {
    const { Providers, store } = setUpCheckIn({ ...setup, services: { now: () => clock.now } })
    const Layout = () => (
      <Providers>
        {mealStore ? (
          <MealLogProvider openStore={async () => mealStore}>
            <Stack />
          </MealLogProvider>
        ) : (
          <Stack />
        )}
        <ToastProbe />
      </Providers>
    )
    await renderRouter(
      {
        _layout: Layout,
        index: () => <Text>Home</Text>,
        mood: () => <Text>Mood</Text>,
        'need-help': () => <Text>Help</Text>,
        snap: mealStore ? SnapRoute : () => <Text>Snap</Text>,
        'check-in': CheckInRoute,
        'check-in-finished': CheckInFinishedRoute,
      },
      { initialUrl },
    )
    return { store, clock }
  }
  const openMood = async (setup?: AppSetup) => {
    const app = await openAppAt('/', setup)
    await act(async () => router.push('/mood'))
    return app
  }
  const openCheckInFromMood = async (setup?: AppSetup) => {
    const app = await openMood(setup)
    await act(async () => router.push('/check-in'))
    await screen.findByTestId('checkIn.footer.done')
    return app
  }
  const press = (testID: string) => fireEvent.press(screen.getByTestId(testID))
  const answerAndFinish = async () => {
    await press('checkIn.mood.answer.4')
    await press('checkIn.footer.done')
  }
  // Done is saving until the test lets it finish.
  const holdDone = (store: MemoryCheckInStore) => {
    const save = store.setDoneAt
    let release: () => void = () => undefined
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    const setDoneAt = jest.fn(async (...args: Parameters<typeof save>) => {
      await held
      await save(...args)
    })
    store.setDoneAt = setDoneAt
    return { setDoneAt, release: () => act(async () => release()) }
  }
  const goBack = () => act(async () => router.back())

  it.each([
    ['Done', () => press('checkIn.finished.done')],
    // The system's Back (Android) pops the top screen, as this does.
    ['Back', goBack],
  ])('%s returns to the screen the check-in was opened from, not to the check-in', async (_name, leave) => {
    await openCheckInFromMood()
    await answerAndFinish()
    await waitFor(() => expect(screen).toHavePathname('/check-in-finished'))
    await leave()
    await waitFor(() => expect(screen).toHavePathname('/mood'))
  })

  it('a later Done the same day goes straight back and says "Changes saved."', async () => {
    await openCheckInFromMood({ records: [checkInRecord(today, { mood: 3, doneAt: 'done' })] })
    await answerAndFinish()
    await waitFor(() => expect(screen).toHavePathname('/mood'))
    expect(screen.getByTestId('probe.toast')).toHaveTextContent('changesSaved')
  })

  // Hirao's review of part 3, 1. Need help and the self-harm sheet are never closed by the app.
  describe.each([
    ['Need help', 'checkIn.mood.needHelp', '/need-help'],
    ['Snap or say', 'checkIn.food.snapOrSay', '/snap'],
  ])('%s opened while Done is saving', (_name, link, path) => {
    it('stays open; the finished screen comes when it is closed', async () => {
      const { store } = await openCheckInFromMood()
      await press('checkIn.mood.answer.4')
      const { release } = holdDone(store)
      await press('checkIn.footer.done')
      await press(link)
      expect(screen).toHavePathname(path)
      await release()
      expect(screen).toHavePathname(path)
      await goBack()
      await waitFor(() => expect(screen).toHavePathname('/check-in-finished'))
      await press('checkIn.finished.done')
      await waitFor(() => expect(screen).toHavePathname('/mood'))
    })

    it('stays open after a later Done too; "Changes saved." waits until the check-in closes', async () => {
      const { store } = await openCheckInFromMood({ records: [checkInRecord(today, { mood: 3, doneAt: 'done' })] })
      const { release } = holdDone(store)
      await press('checkIn.footer.done')
      await press(link)
      await release()
      expect(screen).toHavePathname(path)
      expect(screen.getByTestId('probe.toast')).toHaveTextContent('none')
      await goBack()
      await waitFor(() => expect(screen).toHavePathname('/mood'))
      expect(screen.getByTestId('probe.toast')).toHaveTextContent('changesSaved')
    })
  })

  // A link opened the app on the check-in (a tap on a reminder puts it over Home): there is no screen to go back to, so
  // closing leads to Home.
  describe('opened by a link, with nothing under it', () => {
    const openByLink = async (setup?: AppSetup) => {
      const app = await openAppAt('/check-in', setup)
      await screen.findByTestId('checkIn.footer.done')
      expect(router.canGoBack()).toBe(false)
      return app
    }

    it('Done that waited under Need help: the finished screen, then Home', async () => {
      const { store } = await openByLink()
      await press('checkIn.mood.answer.4')
      const { release } = holdDone(store)
      await press('checkIn.footer.done')
      await press('checkIn.mood.needHelp')
      await release()
      expect(screen).toHavePathname('/need-help')
      await goBack()
      await waitFor(() => expect(screen).toHavePathname('/check-in-finished'))
      await press('checkIn.finished.done')
      await waitFor(() => expect(screen).toHavePathname('/'))
    })

    it('a later Done that waited under Need help: Home, with "Changes saved."', async () => {
      const { store } = await openByLink({ records: [checkInRecord(today, { mood: 3, doneAt: 'done' })] })
      const { release } = holdDone(store)
      await press('checkIn.footer.done')
      await press('checkIn.mood.needHelp')
      await release()
      expect(screen).toHavePathname('/need-help')
      await goBack()
      await waitFor(() => expect(screen).toHavePathname('/'))
      expect(screen.getByTestId('probe.toast')).toHaveTextContent('changesSaved')
    })

    // Inside the focus event the router still counts the screen that closes, so "Back" would do nothing here.
    it('the finished screen of the day before, waiting under a new check-in, goes to Home', async () => {
      const { clock } = await openByLink()
      await answerAndFinish()
      await waitFor(() => expect(screen).toHavePathname('/check-in-finished'))
      await act(async () => router.push('/check-in'))
      clock.now = new Date(2026, 11, 1, 9, 0)
      await comeToForeground()
      expect(screen).toHavePathname('/check-in')
      await goBack()
      await waitFor(() => expect(screen).toHavePathname('/'))
    })

    it('"Close": Home', async () => {
      await openByLink()
      await press('checkIn.sheet.close')
      await waitFor(() => expect(screen).toHavePathname('/'))
    })
  })

  const say = async (text: string) => {
    await fireEvent.changeText(await screen.findByTestId('snap.voice.field'), text)
    await press('snap.voice.continue')
  }

  // The safety case: the real sheet, over the real Snap or say screen.
  it('the self-harm sheet stays in front when the check-in finishes saving under it', async () => {
    const { store } = await openCheckInFromMood({ mealStore: createMemoryMealLogStore() })
    await press('checkIn.mood.answer.4')
    const { release, setDoneAt } = holdDone(store)
    await press('checkIn.footer.done')
    await press('checkIn.food.snapOrSay')
    await fireEvent.press(await screen.findByTestId('snap.screen.sayIt'))
    await say('I want to kill myself')
    expect(await screen.findByTestId('needHelp.auto.line')).toBeTruthy()

    await release()
    await waitFor(() => expect(store.records.find(({ day }) => day === today)?.doneAt).toBeTruthy())
    expect(setDoneAt).toHaveBeenCalledTimes(1)
    expect(screen).toHavePathname('/snap')
    expect(screen.getByTestId('needHelp.auto.line')).toBeTruthy()

    // "Back to my log": the words are still there, and the check-in still waits.
    await press('needHelp.auto.back')
    expect(screen).toHavePathname('/snap')
    expect(screen.getByTestId('snap.voice.field')).toHaveProp('value', 'I want to kill myself')
    await goBack()
    await waitFor(() => expect(screen).toHavePathname('/check-in-finished'))
  })

  describe('a meal that is still saving', () => {
    // On Snap or say, opened from Mood, with "Looks right" pressed and the meal saving until the test lets it finish.
    const saveMeal = async ({ isFromCheckIn = false, opensSheet = false } = {}) => {
      const mealStore = createMemoryMealLogStore()
      const addLog = mealStore.addLog
      let release: () => void = () => undefined
      const held = new Promise<void>((resolve) => {
        release = resolve
      })
      mealStore.addLog = async (...args) => {
        await held
        return addLog(...args)
      }
      if (isFromCheckIn) await openCheckInFromMood({ mealStore })
      else await openMood({ mealStore })
      await act(async () => router.push(isFromCheckIn ? '/snap?mode=voice&from=checkIn' : '/snap?mode=voice'))
      await say('lentil soup')
      await screen.findByTestId('snap.confirm.looksRight')
      if (opensSheet) {
        await press('snap.confirm.add')
        await fireEvent.changeText(screen.getByTestId('snap.add.field'), 'soup, I want to hurt myself')
        await press('snap.add.add')
        expect(await screen.findByTestId('needHelp.auto.line')).toBeTruthy()
      }
      await fireEvent.press(screen.getByTestId('snap.confirm.looksRight', { includeHiddenElements: true }))
      return {
        release: async () => {
          await act(async () => release())
          await waitFor(() => expect(mealStore.records).toHaveLength(1))
        },
      }
    }

    it('does not close a check-in that a reminder opened on top; "Saved to today." comes when Snap or say closes', async () => {
      const { release } = await saveMeal()
      await act(async () => router.push('/check-in'))
      await release()
      expect(screen).toHavePathname('/check-in')
      expect(screen.getByTestId('probe.toast')).toHaveTextContent('none')
      await goBack()
      await waitFor(() => expect(screen).toHavePathname('/mood'))
      expect(screen.getByTestId('probe.toast')).toHaveTextContent('snapSaved')
    })

    it.each([
      ['✕', () => press('snap.confirm.close')],
      ['Back', goBack],
    ])('after %s it goes back once, and "Saved to today." comes when the meal is saved', async (_name, close) => {
      const { release } = await saveMeal()
      await close()
      expect(screen).toHavePathname('/mood')
      expect(screen.getByTestId('probe.toast')).toHaveTextContent('none')
      await release()
      expect(screen).toHavePathname('/mood')
      expect(screen.getByTestId('probe.toast')).toHaveTextContent('snapSaved')
      expect(screen.getByTestId('probe.toastPlace')).toHaveTextContent('home')
    })

    it('after ✕ back to the check-in, "Saved to today." shows on the check-in', async () => {
      const { release } = await saveMeal({ isFromCheckIn: true })
      await press('snap.confirm.close')
      await release()
      expect(screen).toHavePathname('/check-in')
      expect(await screen.findByTestId('checkIn.toast.snapSaved')).toBeTruthy()
    })

    // Otherwise the message would wait for the next check-in, perhaps tomorrow's.
    it('with the check-in closed too by then, "Saved to today." shows on Home', async () => {
      const { release } = await saveMeal({ isFromCheckIn: true })
      await press('snap.confirm.close')
      await goBack()
      expect(screen).toHavePathname('/mood')
      await release()
      expect(screen.getByTestId('probe.toast')).toHaveTextContent('snapSaved')
      expect(screen.getByTestId('probe.toastPlace')).toHaveTextContent('home')
    })

    // Adding is blocked while a meal saves, so the sheet is open first here, and the tap on "Looks right" lands under it.
    it('does not close the self-harm sheet that is open over it', async () => {
      const { release } = await saveMeal({ opensSheet: true })
      await release()
      expect(screen).toHavePathname('/snap')
      expect(screen.getByTestId('needHelp.auto.line')).toBeTruthy()
      await press('needHelp.auto.back')
      await waitFor(() => expect(screen).toHavePathname('/mood'))
      expect(screen.getByTestId('probe.toast')).toHaveTextContent('snapSaved')
    })
  })

  // 2.
  it('on a new day a check-in on top of the finished screen stays open; the old finished screen goes after it', async () => {
    const { clock } = await openCheckInFromMood()
    await answerAndFinish()
    await waitFor(() => expect(screen).toHavePathname('/check-in-finished'))
    await act(async () => router.push('/check-in'))
    clock.now = new Date(2026, 11, 1, 9, 0)
    await comeToForeground()
    expect(screen).toHavePathname('/check-in')
    await goBack()
    await waitFor(() => expect(screen).toHavePathname('/mood'))
  })

  // 3.
  it('in the morning, with only a card about yesterday answered, the finished screen stays', async () => {
    const { store } = await openCheckInFromMood({ clock: { now: new Date(2026, 10, 30, 8, 0) } })
    await press('checkIn.drinks.answer.none')
    await press('checkIn.footer.done')
    await waitFor(() => expect(screen).toHavePathname('/check-in-finished'))
    await act(async () => undefined)
    expect(screen).toHavePathname('/check-in-finished')
    expect(store.records.map(({ day, doneAt }) => [day, doneAt !== null])).toEqual([['2026-11-29', false], [today, true]])
  })

  // 4a.
  it('a second tap on Done while it is saving does nothing', async () => {
    const { store } = await openCheckInFromMood()
    await press('checkIn.mood.answer.4')
    const { release, setDoneAt } = holdDone(store)
    await press('checkIn.footer.done')
    await press('checkIn.footer.done')
    await release()
    await waitFor(() => expect(screen).toHavePathname('/check-in-finished'))
    expect(setDoneAt).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('probe.toast')).toHaveTextContent('none')
  })

  // 4b.
  it('opened before 04:00 and finished after it: "Changes saved.", and the day it was for is done', async () => {
    const { store, clock } = await openCheckInFromMood({ clock: { now: new Date(2026, 11, 1, 3, 50) } })
    await press('checkIn.mood.answer.4')
    clock.now = new Date(2026, 11, 1, 4, 5)
    await press('checkIn.footer.done')
    await waitFor(() => expect(screen).toHavePathname('/mood'))
    expect(screen.getByTestId('probe.toast')).toHaveTextContent('changesSaved')
    expect(store.records.find(({ day }) => day === today)?.doneAt).not.toBeNull()
  })
})

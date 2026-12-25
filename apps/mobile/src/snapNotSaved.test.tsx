import { en } from '@tothe100/core-i18n'
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Stack, router } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { useState } from 'react'
import { AccessibilityInfo, Platform, StyleSheet, Text } from 'react-native'
import { createMemoryAiConsentGate } from './aiConsentTestHarness'
import CheckInRoute from './app/check-in'
import SnapRoute from './app/snap'
import { checkInRecord, setUpCheckIn, type CheckInSetup } from './checkInTestHarness'
import { HomeScreen, MealLogProvider } from './components'
import { minTapTarget, spacing, toastDurationMs } from './consts'
import { createFakeAiExtractClient } from './fakeAiExtractClient'
import type { SnapServices } from './hooks'
import { createMemoryMealLogStore } from './mealLogTestHarness'
import { fakeNeedHelpServices } from './needHelpTestHarness'

// "What you just logged wasn't saved." (snap-confirm 7.3): a meal whose save fails after ✕ or Back closed Snap or say.

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))
jest.mock('expo-network', () => ({ useNetworkState: () => ({ isConnected: true, isInternetReachable: true }) }))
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

const text = en.snap.notSaved
const home = 'home.logNotSaved'
const checkIn = 'checkIn.logNotSaved'

let announce: jest.SpyInstance
let moveFocus: jest.SpyInstance
beforeEach(() => {
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
  moveFocus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
  announce.mockClear()
})
afterEach(() => jest.restoreAllMocks())

const timesRead = () => announce.mock.calls.filter(([said]) => said === text).length
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID))
const goBack = () => act(async () => router.back())
const open = (path: '/snap?mode=voice' | '/snap?mode=voice&from=checkIn' | '/check-in' | '/need-help') => act(async () => router.push(path))
const say = async (words: string) => {
  await fireEvent.changeText(await screen.findByTestId('snap.voice.field'), words)
  await press('snap.voice.continue')
}

// Home, with a meal store in which each save waits until the test ends it.
const openHome = async (setup?: CheckInSetup) => {
  const mealStore = createMemoryMealLogStore()
  const addLog = mealStore.addLog
  const saves: { succeed: () => void; fail: () => void }[] = []
  mealStore.addLog = async (...args) => {
    await new Promise<void>((resolve, reject) => saves.push({ succeed: resolve, fail: () => reject(new Error('disk full')) }))
    return addLog(...args)
  }
  const { Providers, store } = setUpCheckIn(setup)
  const erased = new Set<() => void>()
  store.onHealthErased = (listener) => {
    erased.add(listener)
    return () => erased.delete(listener)
  }
  // A new key makes the providers again, as the root layout does for another account and after a wipe.
  let remount: () => void = () => undefined
  const Layout = () => {
    const [key, setKey] = useState(0)
    remount = () => setKey((current) => current + 1)
    return (
      <Providers key={key}>
        <MealLogProvider openStore={async () => mealStore}>
          <Stack />
        </MealLogProvider>
      </Providers>
    )
  }
  await renderRouter(
    {
      _layout: Layout,
      index: () => <HomeScreen onOpen={jest.fn()} />,
      'need-help': () => <Text>Help</Text>,
      snap: SnapRoute,
      'check-in': CheckInRoute,
      'check-in-finished': () => <Text>Finished</Text>,
    },
    { initialUrl: '/' },
  )
  await screen.findByTestId('home.today')
  return {
    end: (index: number, how: 'succeed' | 'fail') => act(async () => saves[index]?.[how]()),
    erase: () => act(async () => [...erased].forEach((listener) => listener())),
    remount: () => act(async () => remount()),
  }
}

const startSaving = async (from: 'home' | 'checkIn' = 'home') => {
  await open(from === 'checkIn' ? '/snap?mode=voice&from=checkIn' : '/snap?mode=voice')
  await say('lentil soup')
  await press('snap.confirm.looksRight')
}
const closeWhileSaving = async (from?: 'home' | 'checkIn') => {
  await startSaving(from)
  await press('snap.confirm.close')
}

describe('a meal whose save fails after Snap or say was closed', () => {
  it.each([
    ['✕', () => press('snap.confirm.close')],
    ['Back', goBack],
  ])('after %s Home says so until "Close"', async (_name, close) => {
    const { end } = await openHome()
    await startSaving()
    await close()
    expect(screen.queryByTestId(home)).toBeNull()
    await end(0, 'fail')
    expect(screen.getByTestId(home)).toHaveTextContent(new RegExp(text.replace(/\./g, '\\.')))
    expect(screen.queryByTestId('home.toast.snapSaved')).toBeNull()
    await act(async () => void jest.advanceTimersByTime(toastDurationMs * 10))
    expect(screen.getByTestId(home)).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByTestId(`${home}.close`).props.style).minHeight).toBeGreaterThanOrEqual(48)
    expect(minTapTarget).toBeGreaterThanOrEqual(48)
    await press(`${home}.close`)
    expect(screen.queryByTestId(home)).toBeNull()
  })

  it.each(['ios', 'android'] as const)('%s: it is read once, and the focus does not move', async (platform) => {
    jest.replaceProperty(Platform, 'OS', platform)
    const { end } = await openHome()
    await closeWhileSaving()
    moveFocus.mockClear()
    await end(0, 'fail')
    expect(timesRead()).toBe(1)
    await open('/need-help')
    await goBack()
    expect(screen.getByTestId(home)).toBeTruthy()
    expect(timesRead()).toBe(1)
    expect(moveFocus).not.toHaveBeenCalled()
  })

  it('from the check-in it shows there; not closed, it is on Home after the check-in and is not read again', async () => {
    const { end } = await openHome()
    await open('/check-in')
    await closeWhileSaving('checkIn')
    await end(0, 'fail')
    expect(await screen.findByTestId(checkIn)).toBeTruthy()
    await press('checkIn.sheet.close')
    await waitFor(() => expect(screen).toHavePathname('/'))
    expect(await screen.findByTestId(home)).toBeTruthy()
    expect(timesRead()).toBe(1)
  })

  it('closed on the check-in, it does not come back on Home', async () => {
    const { end } = await openHome()
    await open('/check-in')
    await closeWhileSaving('checkIn')
    await end(0, 'fail')
    await press(`${checkIn}.close`)
    expect(screen.queryByTestId(checkIn)).toBeNull()
    await press('checkIn.sheet.close')
    await waitFor(() => expect(screen).toHavePathname('/'))
    expect(screen.queryByTestId(home)).toBeNull()
  })

  it('with the check-in closed too by then, it shows on Home', async () => {
    const { end } = await openHome()
    await open('/check-in')
    await closeWhileSaving('checkIn')
    await goBack()
    await end(0, 'fail')
    expect(await screen.findByTestId(home)).toBeTruthy()
  })

  it('Need help stays in front, with nothing read over it; Home says it once it is in front', async () => {
    const { end } = await openHome()
    await closeWhileSaving()
    await open('/need-help')
    await end(0, 'fail')
    await act(async () => void jest.advanceTimersByTime(toastDurationMs * 10))
    expect(screen).toHavePathname('/need-help')
    expect(screen.queryByTestId(home, { includeHiddenElements: true })).toBeNull()
    expect(timesRead()).toBe(0)
    await goBack()
    expect(await screen.findByTestId(home)).toBeTruthy()
    expect(timesRead()).toBe(1)
  })

  it('the self-harm sheet of the next log stays in front too', async () => {
    const { end } = await openHome()
    await closeWhileSaving()
    await open('/snap?mode=voice')
    await say('I want to kill myself')
    await end(0, 'fail')
    expect(screen.getByTestId('needHelp.auto.line')).toBeTruthy()
    expect(screen.queryByText(text, { includeHiddenElements: true })).toBeNull()
    expect(timesRead()).toBe(0)
    await press('needHelp.auto.back')
    await goBack()
    expect(await screen.findByTestId(home)).toBeTruthy()
  })

  it('goes when a new log is saved', async () => {
    const { end } = await openHome()
    await closeWhileSaving()
    await end(0, 'fail')
    await startSaving()
    await end(1, 'succeed')
    await waitFor(() => expect(screen).toHavePathname('/'))
    expect(await screen.findByTestId('home.toast.snapSaved')).toBeTruthy()
    expect(screen.queryByTestId(home)).toBeNull()
  })

  it('"Changes saved." shows above it on Home, not over it', async () => {
    const { end } = await openHome({ records: [checkInRecord('2026-11-30', { mood: 3, doneAt: 'done' })] })
    await closeWhileSaving()
    await end(0, 'fail')
    await fireEvent(screen.getByTestId(home), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 350, height: 130 } } })
    await open('/check-in')
    await press('checkIn.footer.done')
    await waitFor(() => expect(screen).toHavePathname('/'))
    const toast = await screen.findByTestId('home.toast.changesSaved')
    expect(StyleSheet.flatten(toast.props.style).bottom).toBe(130 + spacing.section)
    expect(screen.getByTestId(home)).toBeTruthy()
  })

  it('a second failed log is read again', async () => {
    const { end } = await openHome()
    await closeWhileSaving()
    await end(0, 'fail')
    await closeWhileSaving()
    await end(1, 'fail')
    expect(screen.getByTestId(home)).toBeTruthy()
    expect(timesRead()).toBe(2)
  })

  it('a save that works never shows it, and neither does one that fails while Snap or say is open', async () => {
    const { end } = await openHome()
    await closeWhileSaving()
    await end(0, 'succeed')
    expect(screen.queryByTestId(home)).toBeNull()
    await startSaving()
    await end(1, 'fail')
    expect(await screen.findByTestId('snap.confirm.saveError')).toBeTruthy()
    await goBack()
    expect(screen.queryByTestId(home)).toBeNull()
  })

  it('goes when the health information is deleted', async () => {
    const { end, erase } = await openHome()
    await closeWhileSaving()
    await end(0, 'fail')
    expect(screen.getByTestId(home)).toBeTruthy()
    await erase()
    await screen.findByTestId('home.today')
    expect(screen.queryByTestId(home)).toBeNull()
  })

  it('never shows for a log from before the health information was deleted', async () => {
    const { end, erase } = await openHome()
    await closeWhileSaving()
    await erase()
    await end(0, 'fail')
    await screen.findByTestId('home.today')
    expect(screen.queryByTestId(home)).toBeNull()
  })

  it('is gone after the providers are made again (another account, a wipe, a restart), also when the save fails after it', async () => {
    const { end, remount } = await openHome()
    await closeWhileSaving()
    await end(0, 'fail')
    expect(screen.getByTestId(home)).toBeTruthy()
    await remount()
    await screen.findByTestId('home.today')
    expect(screen.queryByTestId(home)).toBeNull()
    await closeWhileSaving()
    await remount()
    await end(1, 'fail')
    await screen.findByTestId('home.today')
    expect(screen.queryByTestId(home)).toBeNull()
  })
})

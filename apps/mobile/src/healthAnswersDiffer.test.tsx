import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useState, type ReactNode } from 'react'
import { NavigationContext } from 'expo-router/react-navigation'
import { initialAppLockSnapshot, type AppLockSnapshot } from './appLock'
import { createChangeSignal } from './changeSignal'
import { checkInRecord, setUpCheckIn, type CheckInSetup } from './checkInTestHarness'
import { HomeScreen } from './components'
import { AppLockContext } from './hooks'

// The dialog on Home when two answers about health information were given and the app can't tell which came last (RF-226,
// architecture 5.3.13, section 7). What counts as such a pair is platform-storage's (healthAnswersDiffer.test.ts).

const dialog = () => screen.queryByTestId('home.answersDiffer')

const createNotice = (ids: string[]) => {
  const changes = createChangeSignal()
  let unseen = ids
  return {
    read: jest.fn(async (): Promise<readonly string[]> => unseen),
    markSeen: jest.fn(async (seen: readonly string[]) => {
      unseen = unseen.filter((id) => !seen.includes(id))
    }),
    onChange: changes.subscribe,
    learn: async (next: string[]) => {
      unseen = next
      await act(async () => changes.notify())
    },
  }
}

// Home's place in the navigation: in front, or under another screen.
const createNavigation = (isFocused: boolean) => {
  const listeners = { focus: new Set<() => void>(), blur: new Set<() => void>() }
  const navigation = {
    focused: isFocused,
    isFocused: () => navigation.focused,
    addListener: (name: 'focus' | 'blur', listener: () => void) => {
      listeners[name].add(listener)
      return () => listeners[name].delete(listener)
    },
    move: async (toFront: boolean) => {
      navigation.focused = toFront
      await act(async () => listeners[toFront ? 'focus' : 'blur'].forEach((listener) => listener()))
    },
  }
  return navigation
}

const lockValue = (snapshot: Partial<AppLockSnapshot>) => ({
  snapshot: { ...initialAppLockSnapshot, setting: 'off' as const, ...snapshot },
  setEnabled: jest.fn(),
  confirmIdentity: jest.fn(),
  checkScreenLock: jest.fn(),
})

const openHome = async (ids: string[], { isFocused = true, setup, isAppTooOld = false }: { isFocused?: boolean; setup?: CheckInSetup; isAppTooOld?: boolean } = {}) => {
  const notice = createNotice(ids)
  const navigation = createNavigation(isFocused)
  const { Providers, repository } = setUpCheckIn({ consent: false, records: [checkInRecord('2026-11-30', {})], ...setup, services: { ...setup?.services, healthAnswersDiffer: notice } })
  if (isAppTooOld) repository.floors = { uk: 9 }
  const tree = (lock: Partial<AppLockSnapshot>, children: ReactNode) => (
    <AppLockContext.Provider value={lockValue(lock)}>
      <NavigationContext.Provider value={navigation as never}>
        <Providers>{children}</Providers>
      </NavigationContext.Provider>
    </AppLockContext.Provider>
  )
  const home = <HomeScreen onOpen={jest.fn()} />
  return { notice, navigation, home, tree }
}

const showHome = async (...args: Parameters<typeof openHome>) => {
  const opened = await openHome(...args)
  await render(opened.tree({}, opened.home))
  await screen.findByTestId('home.today', { includeHiddenElements: true })
  return opened
}

// Only the lock changes, as in the app: Home and its stores stay as they are.
const locked: Partial<AppLockSnapshot> = { setting: 'on', isLocked: true }
const showHomeWithLock = async (ids: string[]) => {
  const { notice, tree, home } = await openHome(ids)
  const inside = tree({}, home).props.children as ReactNode
  let change: (lock: Partial<AppLockSnapshot>) => void = () => undefined
  const LockHost = () => {
    const [lock, setLock] = useState<Partial<AppLockSnapshot>>({})
    change = setLock
    return <AppLockContext.Provider value={lockValue(lock)}>{inside}</AppLockContext.Provider>
  }
  await render(<LockHost />)
  await waitFor(() => expect(dialog()).toBeTruthy())
  return { notice, setLock: (lock: Partial<AppLockSnapshot>) => act(async () => change(lock)) }
}

describe('the dialog', () => {
  it.each(['OK', 'Back'])('shows at once on Home; %s closes it for good', async (way) => {
    const { notice, navigation } = await showHome(['pair'])
    await screen.findByTestId('home.answersDiffer')
    expect(screen.getAllByRole('button').map((button) => button.props.testID)).toContain('home.answersDiffer.ok')

    if (way === 'OK') await fireEvent.press(screen.getByTestId('home.answersDiffer.ok'))
    else await fireEvent(screen.getByTestId('home.answersDiffer'), 'requestClose')
    expect(dialog()).toBeNull()
    expect(notice.markSeen).toHaveBeenCalledWith(['pair'])

    await navigation.move(false)
    await navigation.move(true)
    expect(dialog()).toBeNull()
  })

  it('stays closed when that could not be saved', async () => {
    const { notice, navigation } = await showHome(['pair'])
    notice.markSeen.mockRejectedValue(new Error('storage failed'))
    await fireEvent.press(await screen.findByTestId('home.answersDiffer.ok'))
    await navigation.move(false)
    await navigation.move(true)
    expect(dialog()).toBeNull()
  })

  it('shows when the phone learns it while Home is in front', async () => {
    const { notice } = await showHome([])
    expect(dialog()).toBeNull()
    await notice.learn(['pair'])
    await waitFor(() => expect(dialog()).toBeTruthy())
  })

  it('waits while another screen is in front', async () => {
    const { notice, navigation } = await showHome([], { isFocused: false })
    await notice.learn(['pair'])
    expect(dialog()).toBeNull()
    await navigation.move(true)
    await waitFor(() => expect(dialog()).toBeTruthy())
  })

  it('does not come over a screen that opened while it was being read', async () => {
    const { notice, navigation } = await showHome([])
    let answer: (ids: string[]) => void = () => undefined
    notice.read.mockImplementationOnce(() => new Promise((resolve) => { answer = resolve }))
    await notice.learn(['pair'])
    await navigation.move(false)
    await act(async () => answer(['pair']))
    expect(dialog()).toBeNull()
  })

  it('goes away when another screen opens over it, and comes back with Home', async () => {
    const { navigation, notice } = await showHome(['pair'])
    await screen.findByTestId('home.answersDiffer')
    await navigation.move(false)
    expect(dialog()).toBeNull()
    expect(notice.markSeen).not.toHaveBeenCalled()
    await navigation.move(true)
    await waitFor(() => expect(dialog()).toBeTruthy())
  })

  it('goes away after a newer answer', async () => {
    const { notice } = await showHome(['pair'])
    await screen.findByTestId('home.answersDiffer')
    await notice.learn([])
    await waitFor(() => expect(dialog()).toBeNull())
    expect(notice.markSeen).not.toHaveBeenCalled()
  })

  it.each<[string, Partial<AppLockSnapshot>]>([
    ['app lock', { setting: 'on', isLocked: true }],
    ['the privacy cover', { setting: 'on', isCovered: true }],
    ['the start of app lock', { setting: 'loading' }],
    ['the app lock notice', { showsTurnedOffNotice: true }],
  ])('waits for %s', async (_name, lock) => {
    const { tree, home, notice } = await openHome(['pair'])
    const view = await render(tree(lock, home))
    await screen.findByTestId('home.today', { includeHiddenElements: true })
    expect(notice.read).not.toHaveBeenCalled()
    await view.rerender(tree({}, home))
    await waitFor(() => expect(dialog()).toBeTruthy())
  })

  it.each<[string, string[]]>([
    ['is gone when a newer answer arrived under the lock', []],
    ['comes back when nothing changed', ['pair']],
  ])('after unlocking, shows only once it was read again: %s', async (_name, found) => {
    const { notice, setLock } = await showHomeWithLock(['pair'])
    // Reads wait for the sync to end, so one that starts under the lock or after it can take a while.
    const waiting: (() => void)[] = []
    notice.read.mockImplementation(() => new Promise((resolve) => waiting.push(() => resolve(found))))
    await setLock(locked)
    // The lock covers it, so it isn't closed there.
    expect(dialog()).toBeTruthy()
    await notice.learn(found)
    await setLock({})
    expect(dialog()).toBeNull()
    await act(async () => waiting.forEach((finish) => finish()))
    expect(dialog() !== null).toBe(found.length > 0)
  })

  it('waits while the app is too old for the agreement', async () => {
    const { notice } = await showHome(['pair'], { isAppTooOld: true })
    expect(dialog()).toBeNull()
    expect(notice.read).not.toHaveBeenCalled()
  })
})

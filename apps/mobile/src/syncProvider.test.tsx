import { act, render } from '@testing-library/react-native'
import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from 'expo-network'
import { AppState, Text, type AppStateStatus } from 'react-native'
import { SyncProvider } from './components'
import type { AppSync } from './sync'

// RF-32 (Sulaman S-06): sync opens at start and is asked to run on every return to the front. If the first open
// fails (keychain or database not ready), the next foreground opens it again, never two opens at once.

jest.mock('expo-network', () => ({ addNetworkStateListener: jest.fn(), getNetworkStateAsync: jest.fn() }))

const online: NetworkState = { isConnected: true, isInternetReachable: true }
const offline: NetworkState = { isConnected: false, isInternetReachable: false }

type AppStateListener = (state: AppStateStatus) => void

let listeners: AppStateListener[] = []
const removeListener = jest.fn()
let networkListeners: ((state: NetworkState) => void)[] = []

beforeEach(() => {
  listeners = []
  removeListener.mockClear()
  networkListeners = []
  jest.mocked(getNetworkStateAsync).mockResolvedValue(online)
  jest.mocked(addNetworkStateListener).mockImplementation((listener) => {
    networkListeners.push(listener)
    return { remove: () => void (networkListeners = networkListeners.filter((other) => other !== listener)) }
  })
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    listeners.push(listener as AppStateListener)
    return { remove: removeListener }
  })
})

afterEach(() => jest.restoreAllMocks())

const changeAppState = async (state: AppStateStatus) => {
  await act(async () => {
    listeners.forEach((listener) => listener(state))
  })
}

const changeNetwork = async (...states: NetworkState[]) => {
  await act(async () => {
    states.forEach((state) => networkListeners.forEach((listener) => listener(state)))
  })
}

const fakeSync = () => {
  const sync = { request: jest.fn() }
  return { sync, asAppSync: sync as unknown as AppSync }
}

// An open that settles when the test says so.
const deferredOpen = () => {
  let settle: { resolve: (sync: AppSync) => void; reject: (error: unknown) => void } = { resolve: () => undefined, reject: () => undefined }
  const promise = new Promise<AppSync>((resolve, reject) => {
    settle = { resolve, reject }
  })
  return { promise, settle: () => settle }
}

const renderProvider = async (openSync: () => Promise<AppSync>, handlers: { onForeground?: () => void } = {}) =>
  render(
    <SyncProvider openSync={openSync} {...handlers}>
      <Text>app</Text>
    </SyncProvider>,
  )

describe('SyncProvider (RF-32)', () => {
  it('start: opens sync once and asks for an app-start pass', async () => {
    const { sync, asAppSync } = fakeSync()
    const openSync = jest.fn(async () => asAppSync)
    const onForeground = jest.fn()
    await renderProvider(openSync, { onForeground })

    expect(openSync).toHaveBeenCalledTimes(1)
    expect(sync.request).toHaveBeenCalledWith('appStart')
    expect(onForeground).toHaveBeenCalledTimes(1)
  })

  it('foreground: asks the open sync for a pass, without opening it again', async () => {
    const { sync, asAppSync } = fakeSync()
    const openSync = jest.fn(async () => asAppSync)
    const onForeground = jest.fn()
    await renderProvider(openSync, { onForeground })

    await changeAppState('background')
    await changeAppState('active')

    expect(openSync).toHaveBeenCalledTimes(1)
    expect(sync.request).toHaveBeenLastCalledWith('foreground')
    expect(onForeground).toHaveBeenCalledTimes(2)
  })

  it('a failed open is tried again on the next foreground, then sync runs', async () => {
    const { sync, asAppSync } = fakeSync()
    const openSync = jest.fn().mockRejectedValueOnce(new Error('keychain not ready')).mockResolvedValue(asAppSync)
    await renderProvider(openSync)
    expect(sync.request).not.toHaveBeenCalled()

    await changeAppState('active')

    expect(openSync).toHaveBeenCalledTimes(2)
    expect(sync.request).toHaveBeenCalledWith('foreground')
  })

  it('an open still running is not started again by a foreground', async () => {
    const { sync, asAppSync } = fakeSync()
    const pending = deferredOpen()
    const openSync = jest.fn(() => pending.promise)
    await renderProvider(openSync)

    await changeAppState('active')
    await changeAppState('active')
    expect(openSync).toHaveBeenCalledTimes(1)

    await act(async () => {
      pending.settle().resolve(asAppSync)
    })
    expect(sync.request).toHaveBeenCalledWith('appStart')
  })

  it('unmount: stops listening for app state', async () => {
    const { asAppSync } = fakeSync()
    const view = await renderProvider(async () => asAppSync)

    await view.unmount()

    expect(removeListener).toHaveBeenCalledTimes(1)
  })

  it('unmount before the open finishes: the late sync is not used', async () => {
    const { sync, asAppSync } = fakeSync()
    const pending = deferredOpen()
    const view = await renderProvider(() => pending.promise)

    await view.unmount()
    await act(async () => {
      pending.settle().resolve(asAppSync)
    })

    expect(sync.request).not.toHaveBeenCalled()
  })
})

describe('SyncProvider: the connection is back (MOB-008)', () => {
  const renderWithSync = async () => {
    const { sync, asAppSync } = fakeSync()
    const openSync = jest.fn(async () => asAppSync)
    const view = await renderProvider(openSync)
    sync.request.mockClear()
    return { sync, openSync, view }
  }

  it('offline to online asks for one pass; the same state again asks for nothing', async () => {
    const { sync } = await renderWithSync()
    await changeNetwork(online, offline, offline)
    expect(sync.request).not.toHaveBeenCalled()
    await changeNetwork(online, online)
    expect(sync.request.mock.calls).toEqual([['online']])
  })

  it('connected to a network without internet is still offline; a state that is not known is not', async () => {
    const { sync } = await renderWithSync()
    await changeNetwork({}, online, { isConnected: true, isInternetReachable: false })
    expect(sync.request).not.toHaveBeenCalled()
    await changeNetwork(online)
    expect(sync.request.mock.calls).toEqual([['online']])
  })

  it('the app opened offline: the first change to online counts', async () => {
    jest.mocked(getNetworkStateAsync).mockResolvedValue(offline)
    const { sync } = await renderWithSync()
    await changeNetwork(online)
    expect(sync.request.mock.calls).toEqual([['online']])
  })

  it('a first answer that comes after a change is not used', async () => {
    let answer: (state: NetworkState) => void = () => undefined
    jest.mocked(getNetworkStateAsync).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { sync } = await renderWithSync()
    await changeNetwork(online)
    await act(async () => answer(offline))
    await changeNetwork(online)
    expect(sync.request).not.toHaveBeenCalled()
  })

  it('a phone that cannot say its state still syncs on the next return', async () => {
    jest.mocked(getNetworkStateAsync).mockRejectedValue(new Error('no answer'))
    const { sync } = await renderWithSync()
    await changeNetwork(offline, online)
    expect(sync.request.mock.calls).toEqual([['online']])
  })

  it('not in front: nothing, because coming to the front syncs', async () => {
    const { sync } = await renderWithSync()
    await changeNetwork(offline)
    await changeAppState('background')
    await changeNetwork(online)
    expect(sync.request).not.toHaveBeenCalled()
    await changeAppState('active')
    expect(sync.request.mock.calls).toEqual([['foreground']])
  })

  it('sync could not be opened before: the return opens it', async () => {
    const { sync, asAppSync } = fakeSync()
    const openSync = jest.fn().mockRejectedValueOnce(new Error('keychain not ready')).mockResolvedValue(asAppSync)
    await renderProvider(openSync)
    await changeNetwork(offline, online)
    expect(openSync).toHaveBeenCalledTimes(2)
    expect(sync.request.mock.calls).toEqual([['online']])
  })

  it('unmount: stops listening', async () => {
    const { sync, view } = await renderWithSync()
    expect(networkListeners).toHaveLength(1)
    await view.unmount()
    expect(networkListeners).toHaveLength(0)
    expect(sync.request).not.toHaveBeenCalled()
  })

  // After a sign-out the app gives the provider a new key and opens a new sync (`_layout.tsx`).
  it('sign-out: the old listener is gone and only the new sync is asked', async () => {
    const before = fakeSync()
    const after = fakeSync()
    const tree = (key: string, openSync: () => Promise<AppSync>) => (
      <SyncProvider key={key} openSync={openSync}>
        <Text>app</Text>
      </SyncProvider>
    )
    const view = await render(tree('signed in', async () => before.asAppSync))
    before.sync.request.mockClear()
    await view.rerender(tree('signed out', async () => after.asAppSync))
    after.sync.request.mockClear()

    expect(networkListeners).toHaveLength(1)
    await changeNetwork(offline, online)
    expect(before.sync.request).not.toHaveBeenCalled()
    expect(after.sync.request.mock.calls).toEqual([['online']])
  })

  it('to the background: asks once, not while the app is only covered and not when offline', async () => {
    const { sync } = await renderWithSync()
    await changeAppState('inactive')
    expect(sync.request).not.toHaveBeenCalled()
    await changeAppState('background')
    expect(sync.request.mock.calls).toEqual([['background']])

    await changeNetwork(offline)
    await changeAppState('active')
    sync.request.mockClear()
    await changeAppState('background')
    expect(sync.request).not.toHaveBeenCalled()
  })

  it('to the background before sync could be opened: does not open it', async () => {
    const openSync = jest.fn().mockRejectedValue(new Error('keychain not ready'))
    await renderProvider(openSync)
    await changeAppState('background')
    expect(openSync).toHaveBeenCalledTimes(1)
  })
})

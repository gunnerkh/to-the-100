import { act, render } from '@testing-library/react-native'
import { AppState, Text, type AppStateStatus } from 'react-native'
import { SyncProvider } from './components'
import type { AppSync } from './sync'

// RF-32 (Sulaman S-06): sync opens at start and is asked to run on every return to the front. If the first open
// fails (keychain or database not ready), the next foreground opens it again, never two opens at once.

type AppStateListener = (state: AppStateStatus) => void

let listeners: AppStateListener[] = []
const removeListener = jest.fn()

beforeEach(() => {
  listeners = []
  removeListener.mockClear()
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

const fakeSync = () => {
  const stopMismatch = jest.fn()
  const sync = {
    request: jest.fn(),
    onAccountMismatch: jest.fn(() => stopMismatch),
  }
  return { sync, asAppSync: sync as unknown as AppSync, stopMismatch }
}

// An open that settles when the test says so.
const deferredOpen = () => {
  let settle: { resolve: (sync: AppSync) => void; reject: (error: unknown) => void } = { resolve: () => undefined, reject: () => undefined }
  const promise = new Promise<AppSync>((resolve, reject) => {
    settle = { resolve, reject }
  })
  return { promise, settle: () => settle }
}

const renderProvider = async (openSync: () => Promise<AppSync>, handlers: { onForeground?: () => void; onAccountMismatch?: () => void } = {}) =>
  render(
    <SyncProvider openSync={openSync} {...handlers}>
      <Text>app</Text>
    </SyncProvider>,
  )

describe('SyncProvider (RF-32)', () => {
  it('start: opens sync once and asks for an app-start pass; listens for an account mismatch', async () => {
    const { sync, asAppSync } = fakeSync()
    const openSync = jest.fn(async () => asAppSync)
    const onAccountMismatch = jest.fn()
    const onForeground = jest.fn()
    await renderProvider(openSync, { onAccountMismatch, onForeground })

    expect(openSync).toHaveBeenCalledTimes(1)
    expect(sync.request).toHaveBeenCalledWith('appStart')
    expect(sync.onAccountMismatch).toHaveBeenCalledWith(onAccountMismatch)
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
    const onAccountMismatch = jest.fn()
    await renderProvider(openSync, { onAccountMismatch })
    expect(sync.request).not.toHaveBeenCalled()

    await changeAppState('active')

    expect(openSync).toHaveBeenCalledTimes(2)
    expect(sync.request).toHaveBeenCalledWith('foreground')
    expect(sync.onAccountMismatch).toHaveBeenCalledTimes(1)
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

  it('unmount: stops listening for app state and for an account mismatch', async () => {
    const { asAppSync, stopMismatch } = fakeSync()
    const view = await renderProvider(async () => asAppSync, { onAccountMismatch: jest.fn() })

    await view.unmount()

    expect(removeListener).toHaveBeenCalledTimes(1)
    expect(stopMismatch).toHaveBeenCalledTimes(1)
  })

  it('unmount before the open finishes: the late sync is not used', async () => {
    const { sync, asAppSync } = fakeSync()
    const pending = deferredOpen()
    const view = await renderProvider(() => pending.promise, { onAccountMismatch: jest.fn() })

    await view.unmount()
    await act(async () => {
      pending.settle().resolve(asAppSync)
    })

    expect(sync.request).not.toHaveBeenCalled()
    expect(sync.onAccountMismatch).not.toHaveBeenCalled()
  })
})

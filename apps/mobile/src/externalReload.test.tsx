import { act, renderHook } from '@testing-library/react-native'
import type { MutableRefObject } from 'react'
import { useExternalReload, type ExternallyChangedStore } from './hooks'

// useExternalReload: how the check-in, the meal logs, the weekly review and Home's focus card reload after sync
// pulled changes from another phone.

type FakeStore = ExternallyChangedStore & { notify: () => void; listenerCount: () => number }

const createFakeStore = (): FakeStore => {
  const listeners = new Set<() => void>()
  return {
    onExternalChange: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    notify: () => listeners.forEach((listener) => listener()),
    listenerCount: () => listeners.size,
  }
}

const deferred = <T,>() => {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

const setUp = async (load: () => Promise<string>, isReady = true) => {
  const store = createFakeStore()
  const storeRef: MutableRefObject<FakeStore | null> = { current: store }
  const localWrites: MutableRefObject<Promise<unknown>> = { current: Promise.resolve() }
  const apply = jest.fn()
  const hook = await renderHook(
    ({ ready }: { ready: boolean }) => useExternalReload({ isReady: ready, storeRef, localWrites, load, apply }),
    { initialProps: { ready: isReady } },
  )
  return { store, localWrites, apply, hook }
}

describe('useExternalReload', () => {
  it('does not listen before the first load is ready, and stops listening when unmounted', async () => {
    const { store, hook } = await setUp(async () => 'loaded', false)
    expect(store.listenerCount()).toBe(0)
    await hook.rerender({ ready: true })
    expect(store.listenerCount()).toBe(1)
    await hook.unmount()
    expect(store.listenerCount()).toBe(0)
  })

  it('applies what a pull wrote', async () => {
    const { store, apply } = await setUp(async () => 'pulled')
    await act(async () => store.notify())
    expect(apply).toHaveBeenCalledWith('pulled')
  })

  it('folds changes that arrive during a reload into one more reload', async () => {
    const loads = [deferred<string>(), deferred<string>()]
    let calls = 0
    const { store, apply } = await setUp(() => (loads[calls++] ?? deferred<string>()).promise)
    await act(async () => {
      store.notify()
      store.notify()
      store.notify()
    })
    await act(async () => loads[0]?.resolve('first'))
    await act(async () => loads[1]?.resolve('second'))
    expect(calls).toBe(2)
    expect(apply.mock.calls).toEqual([['first'], ['second']])
  })

  it('waits for a local write, and loads again when a newer local write overtook the reload', async () => {
    const write = deferred<void>()
    const load = deferred<string>()
    let calls = 0
    const { store, localWrites, apply } = await setUp(() => {
      calls += 1
      return calls === 1 ? load.promise : Promise.resolve('after the new write')
    })
    localWrites.current = write.promise
    await act(async () => store.notify())
    expect(calls).toBe(0)
    await act(async () => write.resolve())
    expect(calls).toBe(1)
    // The user answers again while the reload reads the database.
    localWrites.current = Promise.resolve()
    await act(async () => load.resolve('before the new write'))
    expect(apply.mock.calls).toEqual([['after the new write']])
  })

  it('keeps what is on screen when the reload fails', async () => {
    const { store, apply } = await setUp(async () => {
      throw new Error('database closed')
    })
    await act(async () => store.notify())
    expect(apply).not.toHaveBeenCalled()
  })
})

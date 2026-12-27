import { act, renderHook } from '@testing-library/react-native'
import { useStoreRead } from './hooks'

// useStoreRead when a store reports a change just as a read ends, before React has drawn anything: that read is from
// before the change, so it is never shown as ready.

type Rows = { rows: string[]; healthEraseCount: number }

const deferred = <T,>() => {
  let resolve: (value: T) => void = () => undefined
  let reject: (error: Error) => void = () => undefined
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

const start = async (options?: { keepsWhenUnsure?: boolean }) => {
  const reads: ReturnType<typeof deferred<Rows>>[] = []
  const listeners = new Set<() => void>()
  const readHealthEraseCount = jest.fn(async () => 0)
  const store = {
    load: () => {
      const read = deferred<Rows>()
      reads.push(read)
      return read.promise
    },
    readHealthEraseCount,
    onExternalChange: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
  const openStore = async () => store
  const shown: string[] = []
  const { result } = await renderHook(() => {
    const read = useStoreRead(openStore, 'pastReadings', options)
    shown.push(`${read.status}: ${read.data?.rows.join() ?? 'none'}`)
    return read
  })
  const read = (index: number) => {
    const found = reads[index]
    if (!found) throw new Error(`Read ${index} has not started`)
    return found
  }
  return { result, shown, read, readHealthEraseCount, notify: () => listeners.forEach((listener) => listener()) }
}

const rows = (row: string, healthEraseCount = 0): Rows => ({ rows: [row], healthEraseCount })

beforeEach(() => void jest.spyOn(console, 'warn').mockImplementation(() => undefined))
afterEach(() => jest.restoreAllMocks())

it('a first read that ends right after a change is never shown', async () => {
  const { result, shown, read, notify } = await start()
  await act(async () => {
    notify()
    read(0).resolve(rows('old'))
  })
  expect(result.current).toMatchObject({ status: 'loading', data: null })
  await act(async () => read(1).resolve(rows('new')))
  expect(result.current).toMatchObject({ status: 'ready', data: { rows: ['new'] } })
  expect(shown.filter((text) => text.includes('old'))).toEqual([])
})

it('a later read that ends right after another change is never shown as ready', async () => {
  const { result, shown, read, notify } = await start()
  await act(async () => read(0).resolve(rows('first')))
  await act(async () => notify())
  await act(async () => {
    notify()
    read(1).resolve(rows('old'))
  })
  expect(result.current).toMatchObject({ status: 'loading', data: { rows: ['first'] } })
  await act(async () => read(2).resolve(rows('new')))
  expect(result.current).toMatchObject({ status: 'ready', data: { rows: ['new'] } })
  expect(shown.filter((text) => text.includes('old'))).toEqual([])
})

it('a read that fails right after a change shows no error: the read after it decides', async () => {
  const { result, shown, read, notify } = await start()
  await act(async () => {
    notify()
    read(0).reject(new Error('disk'))
  })
  await act(async () => read(1).resolve(rows('new')))
  expect(result.current).toMatchObject({ status: 'ready', data: { rows: ['new'] } })
  expect(shown.filter((text) => text.startsWith('error'))).toEqual([])
})

it.each([
  { keepsWhenUnsure: true, data: { rows: ['first'] } },
  { keepsWhenUnsure: false, data: null },
])('two failed reads and the erase count unknown, keepsWhenUnsure $keepsWhenUnsure: the last read decides', async ({ keepsWhenUnsure, data }) => {
  const { result, read, readHealthEraseCount, notify } = await start({ keepsWhenUnsure })
  await act(async () => read(0).resolve(rows('first')))
  readHealthEraseCount.mockRejectedValue(new Error('disk'))
  await act(async () => notify())
  await act(async () => {
    notify()
    read(1).reject(new Error('disk'))
  })
  await act(async () => read(2).reject(new Error('disk')))
  expect(result.current).toMatchObject({ status: 'error', data })
})

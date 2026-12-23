import { renderHook } from '@testing-library/react-native'
import { useBlockLinks } from './hooks'
import { appScreenLinks } from './screenLinks'

describe('useBlockLinks (RF-140)', () => {
  it('blocks while the work runs, and stops when it throws', async () => {
    const { result } = await renderHook(() => useBlockLinks())
    const work = result.current(async () => {
      expect(appScreenLinks.isBlocked()).toBe(true)
      throw new Error('stopped')
    })
    expect(appScreenLinks.isBlocked()).toBe(true)
    await expect(work).rejects.toThrow('stopped')
    expect(appScreenLinks.isBlocked()).toBe(false)
  })

  it('two at once: the first to end does not end the other', async () => {
    const { result } = await renderHook(() => useBlockLinks())
    let endSecond = () => undefined as void
    const second = result.current(() => new Promise<void>((resolve) => (endSecond = resolve)))
    await result.current(async () => undefined)
    expect(appScreenLinks.isBlocked()).toBe(true)
    endSecond()
    await second
    expect(appScreenLinks.isBlocked()).toBe(false)
  })

  it('stops when the screen goes, also while the work never ends', async () => {
    const { result, unmount } = await renderHook(() => useBlockLinks())
    void result.current(() => new Promise<void>(() => undefined))
    expect(appScreenLinks.isBlocked()).toBe(true)
    await unmount()
    expect(appScreenLinks.isBlocked()).toBe(false)
  })
})

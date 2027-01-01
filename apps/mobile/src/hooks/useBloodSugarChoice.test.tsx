import { act, renderHook } from '@testing-library/react-native'
import { StorageError } from '@tothe100/platform-storage'
import { noSavedReadings, type SavedReadings } from '../savedReadings'
import { useBloodSugarChoice } from './useBloodSugarChoice'

let mockReadings: SavedReadings
jest.mock('./useSavedReadings', () => ({
  useSavedReadings: () => ({ status: 'ready', isRead: true, readings: mockReadings, retry: () => undefined }),
}))

const readAgain = (bloodSugarLeftOut: boolean) => {
  mockReadings = { ...noSavedReadings, bloodSugarLeftOut }
}

describe('useBloodSugarChoice', () => {
  it('the readings are read again while the save runs: the choice stands until the next read', async () => {
    readAgain(false)
    let finishSave: () => void = () => undefined
    const save = () => new Promise<void>((resolve) => (finishSave = resolve))
    const { result, rerender } = await renderHook(() => useBloodSugarChoice(save, jest.fn()))

    let choosing: Promise<void> = Promise.resolve()
    await act(async () => {
      choosing = result.current.choose(true)
    })
    // This read began before the save, so it still has the old choice.
    readAgain(false)
    await rerender(undefined)
    await act(async () => {
      finishSave()
      await choosing
    })
    expect(result.current.isLeftOut).toBe(true)

    // Another phone counts it again: the next read wins.
    readAgain(false)
    await rerender(undefined)
    expect(result.current.isLeftOut).toBe(false)
  })

  it('two quick taps, the first fails and the second is refused: no "Try again" beside the reason (RF-250)', async () => {
    readAgain(false)
    const save = jest.fn<Promise<void>, [boolean]>().mockRejectedValueOnce(new Error('disk')).mockRejectedValueOnce(new StorageError('healthConsentRequired', 'refused', { refusedAs: 'healthOff' }))
    const onRefused = jest.fn()
    const { result } = await renderHook(() => useBloodSugarChoice(save, onRefused))
    await act(async () => void (await Promise.all([result.current.choose(true), result.current.choose(false)])))
    expect(onRefused.mock.calls).toEqual([['healthOff']])
    expect(result.current.saveError).toBeNull()
  })
})

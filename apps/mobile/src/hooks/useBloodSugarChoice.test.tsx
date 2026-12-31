import { act, renderHook } from '@testing-library/react-native'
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
})

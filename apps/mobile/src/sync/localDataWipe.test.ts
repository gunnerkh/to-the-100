/**
 * @jest-environment node
 */
import { finishPendingWipe, runLocalDataWipe, wipePendingKey, type PendingWipeSteps } from './localDataWipe'

const fakeSteps = (marker = new Map<string, string>()) => {
  const done: string[] = []
  const steps: PendingWipeSteps = {
    marker: {
      getItem: async (key) => marker.get(key) ?? null,
      setItem: async (key, value) => {
        marker.set(key, value)
      },
      removeItem: async (key) => {
        marker.delete(key)
      },
    },
    signOut: async () => void done.push('signOut'),
    deleteDatabase: async () => void done.push('deleteDatabase'),
    cancelNotifications: async () => void done.push('cancelNotifications'),
    removeDeviceSettings: async () => void done.push('removeDeviceSettings'),
  }
  return { steps, done, marker }
}

describe('finishPendingWipe', () => {
  it('does nothing on a normal start', async () => {
    const { steps, done } = fakeSteps()
    expect(await finishPendingWipe(steps)).toBe(false)
    expect(done).toEqual([])
  })

  it('finishes a wipe interrupted half way, then clears the marker', async () => {
    const { steps, done, marker } = fakeSteps()
    await expect(
      runLocalDataWipe({ ...steps, stopSync: async () => undefined, deleteDatabase: async () => Promise.reject(new Error('app killed')) }),
    ).rejects.toThrow('app killed')
    expect(marker.has(wipePendingKey)).toBe(true)

    expect(await finishPendingWipe(steps)).toBe(true)
    expect(done).toEqual(['signOut', 'signOut', 'deleteDatabase', 'cancelNotifications', 'removeDeviceSettings'])
    expect(marker.has(wipePendingKey)).toBe(false)
  })

  it('finishes a keep-session wipe (account mismatch) without signing out', async () => {
    const { steps, done } = fakeSteps(new Map([[wipePendingKey, 'keepSession']]))
    expect(await finishPendingWipe(steps)).toBe(true)
    expect(done).toEqual(['deleteDatabase', 'cancelNotifications', 'removeDeviceSettings'])
  })

  it('keeps the marker when a step fails again, so the start after that tries again', async () => {
    const { steps, marker } = fakeSteps(new Map([[wipePendingKey, 'signOut']]))
    await expect(finishPendingWipe({ ...steps, signOut: async () => Promise.reject(new Error('still signed in')) })).rejects.toThrow()
    expect(marker.has(wipePendingKey)).toBe(true)
  })
})

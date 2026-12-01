/**
 * @jest-environment node
 */
import { deletedNoticeKey, finishPendingWipe, runLocalDataWipe, takeDeletedNotice, wipePendingKey, type PendingWipeSteps } from './localDataWipe'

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

// Dr. Fatima's condition for `wipeFailedTitle` ("Your account is deleted") and "it finishes the next time you open it"
// (F15 checklist 9.5 item 5): the wipe marker must still be set after a wipe that threw part way.
describe('account deletion wipe (wipe-failed, then the next start)', () => {
  it.each(['deleteDatabase', 'cancelNotifications', 'removeDeviceSettings'] as const)(
    'the marker survives a wipe that throws at %s, and the next start finishes it and sets the notice once',
    async (failingStep) => {
      const { steps, done, marker } = fakeSteps()
      const failing = { ...steps, stopSync: async () => undefined, [failingStep]: async () => Promise.reject(new Error('stopped')) }
      await expect(runLocalDataWipe(failing, 'deleteAccount')).rejects.toThrow('stopped')
      expect(marker.get(wipePendingKey)).toBe('deleteAccount')
      expect(marker.has(deletedNoticeKey)).toBe(false)

      expect(await finishPendingWipe(steps)).toBe(true)
      expect(done.slice(-4)).toEqual(['signOut', 'deleteDatabase', 'cancelNotifications', 'removeDeviceSettings'])
      expect(marker.has(wipePendingKey)).toBe(false)
      expect(marker.get(deletedNoticeKey)).toBe('1')

      expect(await takeDeletedNotice(steps.marker)).toBe(true)
      expect(await takeDeletedNotice(steps.marker)).toBe(false)
    },
  )

  it('a wipe that finishes at once (the done state) sets no notice', async () => {
    const { steps, marker } = fakeSteps()
    await runLocalDataWipe({ ...steps, stopSync: async () => undefined }, 'deleteAccount')
    expect(marker.has(wipePendingKey)).toBe(false)
    expect(marker.has(deletedNoticeKey)).toBe(false)
  })

  it('a start-up finish of a sign-out or an account mismatch sets no notice', async () => {
    for (const mode of ['signOut', 'keepSession']) {
      const { steps, marker } = fakeSteps(new Map([[wipePendingKey, mode]]))
      await finishPendingWipe(steps)
      expect(marker.has(deletedNoticeKey)).toBe(false)
    }
  })
})

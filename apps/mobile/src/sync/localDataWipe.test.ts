/**
 * @jest-environment node
 */
import { deletionReceiptStorageKey } from '@tothe100/platform-sync'
import {
  appLockSettingKey,
  deletedNoticeKey,
  deletePendingShownKey,
  finishPendingWipe,
  needHelpCountryKey,
  removeDeviceSettingsFrom,
  runLocalDataWipe,
  takeDeletedNotice,
  takeWelcomeNotice,
  welcomeNoticeKey,
  wipePendingKey,
  type PendingWipeSteps,
} from './localDataWipe'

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

  it('says that it starts before anything is written or deleted; the start-up finish does not (RF-140)', async () => {
    const { steps, done, marker } = fakeSteps()
    const seen: unknown[] = []
    const watched = { ...steps, onStart: () => void seen.push([...done], marker.size) }
    await runLocalDataWipe({ ...watched, stopSync: async () => undefined }, 'deleteAccount')
    expect(seen).toEqual([[], 0])
    marker.set(wipePendingKey, 'deleteAccount')
    await finishPendingWipe(watched)
    expect(seen).toHaveLength(2)
  })

  it('a wipe that finishes at once (the done state) sets no notice', async () => {
    const { steps, marker } = fakeSteps()
    await runLocalDataWipe({ ...steps, stopSync: async () => undefined }, 'deleteAccount')
    expect(marker.has(wipePendingKey)).toBe(false)
    expect(marker.has(deletedNoticeKey)).toBe(false)
  })

  it('a start-up finish of a sign-out or an account mismatch sets no deleted notice', async () => {
    for (const mode of ['signOut', 'keepSession']) {
      const { steps, marker } = fakeSteps(new Map([[wipePendingKey, mode]]))
      await finishPendingWipe(steps)
      expect(marker.has(deletedNoticeKey)).toBe(false)
    }
  })
})

// Other-screens, "Sign out and the account mismatch screen": wipe-failed says "it finishes the next time you open it";
// the welcome screen then says once which wipe finished.
describe('the sign-out and mismatch notice on welcome', () => {
  it.each([
    ['signOut', 'signedOut'],
    ['keepSession', 'mismatchDone'],
  ] as const)('a start-up finish of %s sets %s once, after the device settings are gone', async (mode, notice) => {
    const { steps, marker } = fakeSteps(new Map([[wipePendingKey, mode]]))
    // A wipe that removes everything it knows: the notice must be written after it.
    const removeDeviceSettings = async () => {
      marker.delete(welcomeNoticeKey)
    }
    await finishPendingWipe({ ...steps, removeDeviceSettings })
    expect(marker.has(wipePendingKey)).toBe(false)
    expect(await takeWelcomeNotice(steps.marker)).toBe(notice)
    expect(await takeWelcomeNotice(steps.marker)).toBeNull()
  })

  it('a wipe that finishes in the session sets no notice by itself (the screen sets it)', async () => {
    const { steps, marker } = fakeSteps()
    await runLocalDataWipe({ ...steps, stopSync: async () => undefined }, 'signOut')
    expect(marker.has(welcomeNoticeKey)).toBe(false)
  })

  it('a stored value it does not know shows nothing and is cleared', async () => {
    const { steps, marker } = fakeSteps(new Map([[welcomeNoticeKey, 'somethingNew']]))
    expect(await takeWelcomeNotice(steps.marker)).toBeNull()
    expect(marker.has(welcomeNoticeKey)).toBe(false)
  })
})

// Architecture 5.4.2 section 5: the receipt and the reminder's day go in the wipe itself, so every wipe path (in-flow,
// start check, a start-up finish, sign-out, account mismatch) removes them.
describe('removeDeviceSettingsFrom', () => {
  it('removes the app lock setting, the Need help country, the deletion receipt and the reminder day, and empties the export folder', async () => {
    const secure = new Map([
      [appLockSettingKey, 'on'],
      [needHelpCountryKey, 'AZ'],
      [deletionReceiptStorageKey, '{}'],
      [deletePendingShownKey, '2026-12-03'],
      ['tothe100.other.v1', 'kept'],
    ])
    const clearExportFolder = jest.fn(async () => undefined)
    await removeDeviceSettingsFrom({ removeItem: async (key) => void secure.delete(key) }, clearExportFolder)()
    expect([...secure.keys()]).toEqual(['tothe100.other.v1'])
    expect(clearExportFolder).toHaveBeenCalled()
  })

  it('an interrupted account-delete wipe finished at start removes the receipt too', async () => {
    const { steps, marker } = fakeSteps(new Map([[wipePendingKey, 'deleteAccount'], [deletionReceiptStorageKey, '{}']]))
    await finishPendingWipe({ ...steps, removeDeviceSettings: removeDeviceSettingsFrom(steps.marker) })
    expect(marker.has(deletionReceiptStorageKey)).toBe(false)
    expect(marker.get(deletedNoticeKey)).toBe('1')
  })
})

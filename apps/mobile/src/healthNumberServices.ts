import type { HealthNumberType } from '@tothe100/core-health-numbers'
import { checkInDayFor } from '@tothe100/core-scoring'
import type { HealthNumberSettingsRepository, HealthNumbersRepository } from '@tothe100/platform-storage'
import { randomUUID } from 'expo-crypto'
import { Linking } from 'react-native'
import type { HealthNumberId } from './areaDetail'
import type { HealthNumberEntryServices } from './components'
import { numberForType } from './healthNumberEntry'
import { appReadingChanges, openAppSync } from './onboardingServices'
import type { ProductEventName } from './sync/appSync'

export type HealthNumberEntryDependencies = {
  readings: Pick<HealthNumbersRepository, 'insertReading' | 'listReadings' | 'updateReading' | 'answerImported' | 'deleteReading'>
  settings: Pick<HealthNumberSettingsRepository, 'getSettings' | 'saveSettings'>
  now: () => Date
  newId: () => string
  deviceId?: string
  // After a write: asks sync for a pass.
  onSaved?: () => void
  // `reading_saved` only, with no fields (design rule 8, ruling 6).
  recordEvent?: (name: ProductEventName) => void
  openUrl: (url: string) => Promise<unknown>
}

// The number pad entry's reads and writes (architecture 5.3.7): readings and the remembered units in the encrypted
// database, each write queued for sync in the same transaction (healthNumbersRepository). Nothing about the reading
// leaves the phone except through sync: the event has no fields, and no value goes to a log or a crash report.
export const createHealthNumberEntryServices = ({
  readings,
  settings,
  now,
  newId,
  deviceId,
  onSaved,
  recordEvent,
  openUrl,
}: HealthNumberEntryDependencies): HealthNumberEntryServices => ({
  loadPreferences: async () => {
    const [stored, rows] = await Promise.all([settings.getSettings(), readings.listReadings()])
    // listReadings is newest measurement first: the first row per number is the type used last (design 4.3 C).
    const lastTypes: Partial<Record<HealthNumberId, HealthNumberType>> = {}
    for (const row of rows) {
      const number = numberForType(row.numberType)
      lastTypes[number] ??= row.numberType
    }
    return { settings: stored, lastTypes }
  },
  saveReading: async (reading) => {
    await readings.insertReading(reading, { updatedAt: now().toISOString(), newId, deviceId })
    recordEvent?.('reading_saved')
    // Not redundant: recordEvent asks for a pass only when the event is queued, and it skips the event when product
    // events are off or health consent is missing. The reading still has to sync then.
    onSaved?.()
  },
  // No event: `reading_saved` counts new readings.
  changeReading: async (id, reading) => {
    const changed = await readings.updateReading(id, reading, { updatedAt: now().toISOString(), deviceId })
    // Also when it was gone: whoever shows it reads again.
    onSaved?.()
    return changed !== null
  },
  // No event either: `reading_saved` counts what people save themselves.
  answerImported: async (id, answer) => {
    const answered = await readings.answerImported(id, answer, { updatedAt: now().toISOString(), deviceId })
    onSaved?.()
    return answered !== null
  },
  deleteReading: async (id) => {
    await readings.deleteReading(id, { updatedAt: now().toISOString(), deviceId })
    onSaved?.()
  },
  rememberUnit: async (change) => {
    await settings.saveSettings(change, { updatedAt: now().toISOString(), newId, deviceId })
    onSaved?.()
  },
  leaveOutBloodSugar: async (isLeftOut) => {
    // Already so (a screen that hadn't heard of another phone's choice): its day stays.
    const { bloodSugarLeftOut } = await settings.getSettings()
    if (bloodSugarLeftOut !== isLeftOut) {
      const at = now()
      // It counts from today's check-in day (scoring spec 6.5).
      await settings.saveSettings(isLeftOut ? { bloodSugarLeftOut: true, bloodSugarLeftOutOn: checkInDayFor(at) } : { bloodSugarLeftOut: false }, { updatedAt: at.toISOString(), newId, deviceId })
    }
    onSaved?.()
  },
  openDialler: async (phoneNumber) => {
    await openUrl(`tel:${phoneNumber}`)
  },
})

// The app's services, on the same database as everything else (openAppSync).
export const createAppHealthNumberEntryServices = (): HealthNumberEntryServices => {
  const withSync = async () => {
    const sync = await openAppSync()
    return createHealthNumberEntryServices({
      readings: sync.healthNumbers,
      settings: sync.healthNumberSettings,
      now: () => new Date(),
      newId: randomUUID,
      deviceId: sync.deviceId,
      onSaved: () => {
        appReadingChanges.notify()
        sync.request('recordSaved')
      },
      recordEvent: (name) => void sync.recordEvent(name),
      openUrl: (url) => Linking.openURL(url),
    })
  }
  return {
    loadPreferences: async () => (await withSync()).loadPreferences(),
    saveReading: async (reading) => (await withSync()).saveReading(reading),
    changeReading: async (id, reading) => (await withSync()).changeReading(id, reading),
    answerImported: async (id, answer) => (await withSync()).answerImported(id, answer),
    deleteReading: async (id) => (await withSync()).deleteReading(id),
    rememberUnit: async (change) => (await withSync()).rememberUnit(change),
    leaveOutBloodSugar: async (isLeftOut) => (await withSync()).leaveOutBloodSugar(isLeftOut),
    openDialler: async (phoneNumber) => {
      await Linking.openURL(`tel:${phoneNumber}`)
    },
  }
}

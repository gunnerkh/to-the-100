import type { HealthNumberType } from '@tothe100/core-health-numbers'
import type { HealthNumberInput, HealthNumberSettings, HealthNumberSettingsChange, TargetRangeRowAnswer } from '@tothe100/platform-storage'
import type { HealthNumberId } from '../../areaDetail'

/** What the entry starts from: the remembered units (ruling 1) and the test type last used per number (design 4.3 C). */
export type HealthNumberEntryPreferences = {
  settings: HealthNumberSettings
  lastTypes: Partial<Record<HealthNumberId, HealthNumberType>>
}

// The number pad entry's storage and phone services, injected so tests can pass fakes (as NeedHelpServices).
export type HealthNumberEntryServices = {
  loadPreferences: () => Promise<HealthNumberEntryPreferences>
  /** Stores the reading on the phone (queued for sync in the same transaction) and records `reading_saved`. Rejects on a failed write. */
  saveReading: (reading: HealthNumberInput) => Promise<void>
  /** Changes a saved reading; its first save time stays. False when it was deleted meanwhile. Rejects on a failed write. */
  changeReading: (id: string, reading: HealthNumberInput) => Promise<boolean>
  /** Saves the answer for a blood pressure from the health app. False when it is gone. Rejects on a failed write. */
  answerImported: (id: string, answer: TargetRangeRowAnswer) => Promise<boolean>
  /** Deletes a reading here and, with sync, on every phone. Rejects on a failed write. */
  // False: it was gone already.
  deleteReading: (id: string) => Promise<boolean>
  /** Remembers the unit chosen for a number (design 4.5). */
  rememberUnit: (change: HealthNumberSettingsChange) => Promise<void>
  /** "Leave blood sugar out of my score", on or off (design 5.2). Rejects on a failed write. */
  leaveOutBloodSugar: (isLeftOut: boolean) => Promise<void>
  /** Opens the dialler with the number filled in; never dials by itself (ruling 4, 11.6). */
  openDialler: (phoneNumber: string) => Promise<void>
}

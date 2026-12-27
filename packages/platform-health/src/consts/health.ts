import type { HealthDataType, HealthProfileDetail } from '../types'

export const requiredDataTypes: readonly HealthDataType[] = ['steps', 'sleep']

// Device test sheet, case T6: days with at least 500 steps count as real coverage.
export const stepsCoverageThreshold = 500

export const coverageDayCount = 30

// Sleep samples closer together than this belong to the same session (a short wake-up does not split the night).
export const sleepSessionGapMinutes = 60

export const healthKitIdentifiers = {
  steps: 'HKQuantityTypeIdentifierStepCount',
  sleep: 'HKCategoryTypeIdentifierSleepAnalysis',
  workouts: 'HKWorkoutTypeIdentifier',
  weight: 'HKQuantityTypeIdentifierBodyMass',
  height: 'HKQuantityTypeIdentifierHeight',
  dateOfBirth: 'HKCharacteristicTypeIdentifierDateOfBirth',
  sex: 'HKCharacteristicTypeIdentifierBiologicalSex',
  wheelchair: 'HKCharacteristicTypeIdentifierWheelchairUse',
} as const

export const healthConnectRecordTypes = {
  steps: 'Steps',
  sleep: 'SleepSession',
  workouts: 'ExerciseSession',
  weight: 'Weight',
  height: 'Height',
} as const

export const profileDetails: readonly HealthProfileDetail[] = ['birthYear', 'sex', 'heightCm', 'wheelchair']

// The limits of the weight and height a person can type (platform-storage's weight check, platform-sync's profile).
export const weightKgRange = { min: 20, max: 400 } as const
export const heightCmRange = { min: 50, max: 260 } as const

// Apple's built-in sources (iPhone, Apple Watch) use bundle identifiers with this prefix.
export const appleBuiltInSourcePrefix = 'com.apple.health'

export const healthConnectPackageName = 'com.google.android.apps.healthdata'

// Opens the Play Store app on Android when it is installed, the web page otherwise.
export const healthConnectInstallUrl = `https://play.google.com/store/apps/details?id=${healthConnectPackageName}`

// Health Connect only returns package names. Brand names are proper nouns and are not translated.
export const knownHealthConnectApps: Readonly<Record<string, string>> = {
  android: 'Android',
  'com.google.android.apps.fitness': 'Google Fit',
  'com.google.android.apps.healthdata': 'Health Connect',
  'com.sec.android.app.shealth': 'Samsung Health',
  'com.mi.health': 'Mi Fitness',
  'com.xiaomi.wearable': 'Mi Fitness',
  'com.xiaomi.hm.health': 'Zepp Life',
  'com.huami.watch.hmwatchmanager': 'Zepp',
  'com.fitbit.FitbitMobile': 'Fitbit',
  'com.garmin.android.apps.connectmobile': 'Garmin Connect',
  'com.ouraring.oura': 'Oura',
  'com.withings.wiscale2': 'Withings',
  'com.sony.smartwear.healthcare': 'Sony Health',
  'jp.co.sharp.android.healthcare': 'SHARP Health',
}

import type { WorkoutKind } from '@tothe100/core-scoring'
import type { Interval } from './intervals'

export type { WorkoutKind }

export type HealthPlatform = 'ios' | 'android'

// The data types this package reads. Read-only: nothing is ever written back.
export type HealthDataType = 'steps' | 'sleep'

// iOS never reveals whether read access was denied, so "denied" and "unknown" are one state.
export type HealthPermissionState = 'granted' | 'deniedOrUnknown' | 'notInstalled' | 'unsupported'

export type HealthPermissionStatus = {
  state: HealthPermissionState
  // True when asking again can show the system sheet; false means only the system settings can change it.
  canRequest: boolean
  grantedDataTypes: readonly HealthDataType[]
}

// The user's local calendar day, formatted YYYY-MM-DD (scoring spec, section 2).
export type LocalDateKey = string

export type LocalDayRange = {
  // Local midnight at the start of the oldest day.
  start: Date
  end: Date
  // Oldest first, one entry per local day, the last one is today.
  dateKeys: readonly LocalDateKey[]
}

export type DailySteps = {
  date: LocalDateKey
  // null when the platform has no step data for that day; 0 is a real, recorded zero.
  steps: number | null
}

export type StepsBucket = {
  date: LocalDateKey
  steps: number | null
}

export type SleepSegmentKind = 'asleep' | 'inBed' | 'awake'

// One sleep sample or stage as the platform stores it, already mapped to our three kinds.
export type SleepSegment = {
  start: Date
  end: Date
  kind: SleepSegmentKind
  sourceId: string
}

export type SleepSession = {
  start: Date
  end: Date
  asleepMinutes: number
  inBedMinutes: number
  sourceIds: readonly string[]
}

// Sleep is assigned to the local date on which it ended (the wake-up day).
export type SleepNight = {
  date: LocalDateKey
  sessionCount: number
  asleepMinutes: number
  inBedMinutes: number
  sourceIds: readonly string[]
}

// One workout as one app or device recorded it. The same workout can have several of these.
export type RecordedWorkout = {
  start: Date
  end: Date
  // Pauses left out, where the platform knows them.
  minutes: number
  // When it was going on, without the pauses. null: the app gave fewer minutes, but not when the pauses were.
  active: readonly Interval[] | null
  kind: WorkoutKind
  sourceId: string
}

// One workout, counted once.
export type Workout = {
  // The local date on which it started.
  date: LocalDateKey
  start: Date
  end: Date
  minutes: number
  // When it was going on, without the pauses, oldest first. null: the pauses aren't known. Only for the calculation on the
  // phone: never saved or sent.
  active: readonly Interval[] | null
  kind: WorkoutKind
  // Time in its strength recordings, whatever `kind` is: weights inside a longer "other" workout. At most `minutes`.
  strengthMinutes: number
  // When the strength was, oldest first. Real times, so a part can lie in a pause of `active`, before `start` or after
  // `end`, and all parts can be more than `strengthMinutes`: a gym app recorded while the watch was paused or not started
  // yet. Empty: no strength. null: the pauses of a strength recording aren't known.
  strengthActive: readonly Interval[] | null
  // As `strengthActive`, but a strength recording whose pauses aren't known is here from start to end, so that the time it
  // shares with another workout can be found. Never null, never saved or sent.
  strengthBounds: readonly Interval[]
  sourceIds: readonly string[]
}

export type WorkoutReadOptions = {
  // A recording with more whole minutes than this was forgotten and is left out: `workoutMaxMinutes` of the scoring config.
  maxMinutes: number
  // Recordings that started earlier are left out (the Health import floor, after a deletion).
  since?: Date | null
}

export type RecordedWeight = {
  measuredAt: Date
  kilograms: number
  sourceId: string
}

export type DailyWeight = RecordedWeight & { date: LocalDateKey }

export type RecordedBloodPressure = {
  measuredAt: Date
  // Both in mmHg.
  systolic: number
  diastolic: number
  sourceId: string
}

export type BloodPressureReading = RecordedBloodPressure & { date: LocalDateKey }

export type HealthProfileDetail = 'birthYear' | 'sex' | 'heightCm' | 'wheelchair'

// null: the health app doesn't have it, or the person didn't allow it (iOS doesn't say which). Never a guess, never "no".
export type HealthProfileDetails = {
  birthYear: number | null
  // Apple Health's "Other" is null: our answers don't have it, so the person chooses.
  sex: 'female' | 'male' | null
  heightCm: number | null
  wheelchair: boolean | null
}

export type HealthDataSource = {
  // iOS bundle identifier or Android package name.
  id: string
  name: string
  // Apple's own sensors (iPhone, Apple Watch). Their names are device names and can contain a person's name.
  isBuiltInDevice: boolean
}

export type HealthDataSources = {
  steps: readonly HealthDataSource[]
  sleep: readonly HealthDataSource[]
}

export type StepsCoverage = {
  totalDays: number
  daysWithSteps: number
  daysAtLeastThreshold: number
  threshold: number
  percentWithSteps: number
  percentAtLeastThreshold: number
}

export type SleepCoverage = {
  totalNights: number
  nightsWithSleep: number
  percentWithSleep: number
}

// One typed surface over HealthKit and Health Connect. Reads run only while the app is open.
// Every function that reads health data is named `read…`: the app's import floor (healthImportFloor.ts) finds them by that name.
export type HealthAdapter = {
  platform: HealthPlatform
  getPermissionStatus: () => Promise<HealthPermissionStatus>
  requestPermissions: () => Promise<HealthPermissionStatus>
  readDailySteps: (range: LocalDayRange) => Promise<DailySteps[]>
  readSleepSegments: (range: LocalDayRange) => Promise<SleepSegment[]>
  /**
   * `dataTypes`: only these are read (Android refuses the whole read for one that isn't allowed). Left out: all. `since`:
   * an app that only has older data is not named (the Health import floor, after a deletion).
   */
  readDataSources: (range: LocalDayRange, dataTypes?: readonly HealthDataType[], since?: Date | null) => Promise<HealthDataSources>
  /**
   * The four below need permissions that `requestPermissions` doesn't ask for yet. Without the permission they reject.
   * Workouts that started in the range, each once also when several devices recorded it. What the options leave out
   * is gone before recordings are put together.
   */
  readWorkouts: (range: LocalDayRange, options: WorkoutReadOptions) => Promise<Workout[]>
  /**
   * Whether workouts may be read. Asks the person nothing. iPhone always answers null: Apple never says it, so an empty
   * reading there can't be told apart from a refused one.
   */
  canReadWorkouts: () => Promise<boolean | null>
  /**
   * Whether weights may be read. Asks the person nothing. iPhone always answers null: Apple never says it, so an empty
   * reading there can't be told apart from a refused one.
   */
  canReadWeights: () => Promise<boolean | null>
  /** The last weight of each day that has one, oldest first. */
  readWeights: (range: LocalDayRange) => Promise<DailyWeight[]>
  /**
   * Whether blood pressure may be read. Asks the person nothing. iPhone always answers null: Apple never says it, so an
   * empty reading there can't be told apart from a refused one.
   */
  canReadBloodPressure: () => Promise<boolean | null>
  /**
   * Every blood pressure reading, oldest first. The numbers stay on this phone (architecture 5.3.7, RF-39). `since`:
   * readings measured earlier are left out before copies are dropped (the Health import floor, after a deletion).
   */
  readBloodPressure: (range: LocalDayRange, since?: Date | null) => Promise<BloodPressureReading[]>
  /** `details`: only these are read, the others are null. Left out: all. Android has only the height. */
  readProfileDetails: (details?: readonly HealthProfileDetail[]) => Promise<HealthProfileDetails>
  // Where the user changes access: the app's page in iOS Settings, or the Health Connect settings on Android.
  openSettings: () => Promise<void>
}

export type HealthCoverageReport = {
  platform: HealthPlatform
  generatedAt: Date
  timeZone: string
  range: LocalDayRange
  permission: HealthPermissionStatus
  days: readonly DailySteps[]
  nights: readonly SleepNight[]
  stepsCoverage: StepsCoverage
  sleepCoverage: SleepCoverage
  sources: HealthDataSources
}

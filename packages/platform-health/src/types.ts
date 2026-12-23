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
export type HealthAdapter = {
  platform: HealthPlatform
  getPermissionStatus: () => Promise<HealthPermissionStatus>
  requestPermissions: () => Promise<HealthPermissionStatus>
  readDailySteps: (range: LocalDayRange) => Promise<DailySteps[]>
  readSleepSegments: (range: LocalDayRange) => Promise<SleepSegment[]>
  /** `dataTypes`: only these are read (Android refuses the whole read for one that isn't allowed). Left out: all. */
  readDataSources: (range: LocalDayRange, dataTypes?: readonly HealthDataType[]) => Promise<HealthDataSources>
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

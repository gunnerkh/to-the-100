import type { TranslationKey } from '@tothe100/core-i18n'
import {
  coverageDayCount,
  createLocalDayRange,
  toLocalDateKey,
  toSleepNights,
  type HealthAdapter,
  type HealthPermissionStatus,
  type HealthPlatform,
  type LocalDayRange,
} from '@tothe100/platform-health'
import type { HealthImportFloor } from '@tothe100/platform-sync'

// Me → Connected data (docs/design/connected-data.md): what arrives from Apple Health or Health Connect.

export type ConnectedItemId = 'steps' | 'sleep' | 'workouts' | 'weight' | 'height' | 'birthYear' | 'sex' | 'wheelchair'

type ItemFinding = { day: string } | 'found' | null

export type ConnectedItem = {
  id: ConnectedItemId
  labelKeys: Record<HealthPlatform, TranslationKey>
  platforms: readonly HealthPlatform[]
  // False: no row, and nothing is read. The pull request that uses the data turns it on (rulings of 27 Dec 2026, 3.1),
  // together with, in platform-health: `HealthDataType`, `requiredDataTypes`, and what each phone is asked for
  // (`authorizationRequest`; `readPermissions` and `toDataType`); in app.config.ts: the Android permission; and the texts
  // that name the items. People who are connected already were never asked for it: decide how they are.
  isOn: boolean
  // Where the reader looks at the last 30 days only. Elsewhere it takes a value of any age.
  recentOnly: readonly HealthPlatform[]
  read: (adapter: HealthAdapter, range: LocalDayRange) => Promise<ItemFinding>
}

export type ItemStatus =
  // Android only: Apple never says that an item is off.
  | { kind: 'off' }
  | { kind: 'latest'; day: string }
  | { kind: 'found' }
  | { kind: 'nothingRecent' }
  | { kind: 'nothingYet' }

export type ConnectedRow = { item: ConnectedItem; status: ItemStatus }

const both: readonly HealthPlatform[] = ['ios', 'android']

const onBoth = (key: TranslationKey) => ({ ios: key, android: key })

const newestOf = (days: readonly string[]): ItemFinding => {
  const newest = [...days].sort().at(-1)
  return newest === undefined ? null : { day: newest }
}

const foundIf = (isFound: boolean): ItemFinding => (isFound ? 'found' : null)

// In the order of the rows. The answer itself never leaves `read`.
export const connectedItems: readonly ConnectedItem[] = [
  {
    id: 'steps',
    labelKeys: onBoth('connectedData.item.steps'),
    platforms: both,
    isOn: true,
    recentOnly: both,
    read: async (adapter, range) => newestOf((await adapter.readDailySteps(range)).filter(({ steps }) => steps !== null).map(({ date }) => date)),
  },
  {
    id: 'sleep',
    labelKeys: onBoth('connectedData.item.sleep'),
    platforms: both,
    isOn: true,
    recentOnly: both,
    read: async (adapter, range) => {
      const nights = toSleepNights(await adapter.readSleepSegments(range), range)
      return newestOf(nights.filter(({ sessionCount }) => sessionCount > 0).map(({ date }) => date))
    },
  },
  {
    id: 'workouts',
    labelKeys: { ios: 'connectedData.item.workouts', android: 'connectedData.item.workoutsHealthConnect' },
    platforms: both,
    isOn: false,
    recentOnly: both,
    read: async (adapter, range) => newestOf((await adapter.readWorkouts(range)).map(({ date }) => date)),
  },
  {
    // TODO(Sulaman): the day of the saved weight, also an older one, once 2i saves it.
    id: 'weight',
    labelKeys: onBoth('connectedData.item.weight'),
    platforms: both,
    isOn: false,
    recentOnly: both,
    read: async (adapter, range) => newestOf((await adapter.readWeights(range)).map(({ date }) => date)),
  },
  {
    id: 'height',
    labelKeys: onBoth('connectedData.item.height'),
    platforms: both,
    isOn: false,
    recentOnly: ['android'],
    read: async (adapter) => foundIf((await adapter.readProfileDetails(['heightCm'])).heightCm !== null),
  },
  {
    id: 'birthYear',
    labelKeys: onBoth('onboarding.profile.birthYear'),
    platforms: ['ios'],
    isOn: false,
    recentOnly: [],
    read: async (adapter) => foundIf((await adapter.readProfileDetails(['birthYear'])).birthYear !== null),
  },
  {
    id: 'sex',
    labelKeys: onBoth('onboarding.profile.sex'),
    platforms: ['ios'],
    isOn: false,
    recentOnly: [],
    read: async (adapter) => foundIf((await adapter.readProfileDetails(['sex'])).sex !== null),
  },
  {
    id: 'wheelchair',
    labelKeys: onBoth('profile.wheelchair.row'),
    platforms: ['ios'],
    isOn: false,
    recentOnly: [],
    read: async (adapter) => foundIf((await adapter.readProfileDetails(['wheelchair'])).wheelchair !== null),
  },
]

export const itemsOn = (platform: HealthPlatform, items: readonly ConnectedItem[] = connectedItems): readonly ConnectedItem[] =>
  items.filter(({ isOn, platforms }) => isOn && platforms.includes(platform))

export type ReadConnectedDataOptions = {
  adapter: HealthAdapter
  permission: HealthPermissionStatus
  now: Date
  readFloor?: () => Promise<HealthImportFloor>
  items?: readonly ConnectedItem[]
}

/**
 * The rows, from the last 30 days. Rejects when a reading failed or the delete protection held it back: the screen may
 * say "No data found" only after a reading that worked.
 */
export const readConnectedData = async ({ adapter, permission, now, readFloor, items }: ReadConnectedDataOptions): Promise<ConnectedRow[]> => {
  const { platform } = adapter
  const range = createLocalDayRange(coverageDayCount, now)
  // Ids, and not the reader package's types: it knows only the types that the app asks for today.
  const allowed = new Set<string>(permission.grantedDataTypes)

  const readErasedAt = async (): Promise<string | null> => {
    const floor = await readFloor?.()
    if (floor && !floor.canReadHealth) throw new Error('Health is held back')
    return floor?.healthImportSince ?? null
  }

  await readErasedAt()
  const findings = await Promise.all(
    itemsOn(platform, items).map(async (item) => ({
      item,
      finding: platform === 'android' && !allowed.has(item.id) ? ('off' as const) : await item.read(adapter, range),
    })),
  )
  // Asked again: a reading held back meanwhile answered "no data".
  const erasedAt = await readErasedAt()
  const firstDay = range.dateKeys[0]
  // Older data may then be in the health app, but we don't read it.
  const isErasedRecently = erasedAt !== null && firstDay !== undefined && toLocalDateKey(new Date(erasedAt)) >= firstDay

  const statusOf = (item: ConnectedItem, finding: ItemFinding | 'off'): ItemStatus => {
    if (finding === 'off' || finding === 'found') return { kind: finding }
    if (finding !== null) return { kind: 'latest', day: finding.day }
    return { kind: item.recentOnly.includes(platform) && !isErasedRecently ? 'nothingRecent' : 'nothingYet' }
  }
  return findings.map(({ item, finding }) => ({ item, status: statusOf(item, finding) }))
}

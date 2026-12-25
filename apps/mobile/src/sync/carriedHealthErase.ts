import type { WipeMarkerStore } from './localDataWipe'

/**
 * A "Delete my health information" that had not reached the server when the person signed out anyway (F15 E2, the
 * offline-erase gap). The sign-out wipe deletes the database, and with it the flag that blocks sync until the server
 * erase succeeds, so the flag is carried here, in secure storage, outside the database. When the same account binds a
 * database on this phone again, the erase goes back on the new database as pending before any pass, so nothing
 * deleted comes back down and the server copy is deleted first.
 *
 * One entry per account: the account's id, the erase time (the Health import floor) and the request's id, so a try that
 * already reached the server is not run again (RF-129), with the time of the tap and the epoch the phone knew then, so an
 * erase that ran later is not undone by this one (RF-132). No health data. This device only: `marker` is the app's secure
 * storage. On iPhone it can stay after the app is deleted. The wipe's
 * `removeDeviceSettings` leaves it; "Delete my account" on this phone removes the entry for its own account. An entry has
 * no time limit: an erase the person asked for does not expire (Dr. Fatima, 22 Dec 2026).
 */
export const carriedHealthEraseKey = 'tothe100.carried-health-erase.v1'

/**
 * `at` is the Health import floor, which can be later than the tap (`requestedAt`). The nulls: an entry an app version
 * before RF-129 or RF-132 stored; it gets an id when it is restored, and its server erase always runs.
 */
export type CarriedHealthErase = { owner: string; at: string; requestId: string | null; requestedAt: string | null; knownEpoch: number | null }

type CarriedStore = Pick<WipeMarkerStore, 'getItem' | 'setItem' | 'removeItem'>

const carriedFrom = (value: unknown): CarriedHealthErase[] => {
  if (typeof value !== 'object' || value === null) return []
  const { owner, at, requestId, requestedAt, knownEpoch } = value as Record<string, unknown>
  if (typeof owner !== 'string' || typeof at !== 'string' || Number.isNaN(Date.parse(at))) return []
  return [
    {
      owner,
      at,
      requestId: typeof requestId === 'string' ? requestId : null,
      requestedAt: typeof requestedAt === 'string' ? requestedAt : null,
      knownEpoch: typeof knownEpoch === 'number' ? knownEpoch : null,
    },
  ]
}

const readAll = async (store: CarriedStore): Promise<CarriedHealthErase[]> => {
  const stored = await store.getItem(carriedHealthEraseKey)
  if (stored === null) return []
  try {
    const parsed: unknown = JSON.parse(stored)
    return Array.isArray(parsed) ? parsed.flatMap(carriedFrom) : []
  } catch {
    return []
  }
}

const writeAll = async (store: CarriedStore, entries: readonly CarriedHealthErase[]): Promise<void> => {
  if (entries.length === 0) await store.removeItem(carriedHealthEraseKey)
  else await store.setItem(carriedHealthEraseKey, JSON.stringify(entries))
}

/**
 * Keeps the pending erase of `owner` across the wipe. Of two for the same account the later one stays, whole: its server
 * erase covers the earlier one.
 */
export const carryHealthErase = async (store: CarriedStore, erase: CarriedHealthErase): Promise<void> => {
  const entries = await readAll(store)
  const earlier = entries.find((entry) => entry.owner === erase.owner)
  const later = earlier && Date.parse(earlier.at) > Date.parse(erase.at) ? earlier : erase
  await writeAll(store, [...entries.filter((entry) => entry.owner !== erase.owner), later])
}

/** The carried erase of `owner`, or null. */
export const readCarriedHealthErase = async (store: CarriedStore, owner: string): Promise<CarriedHealthErase | null> =>
  (await readAll(store)).find((entry) => entry.owner === owner) ?? null

/**
 * Whether an erase, of any account, is waiting here (RF-183). `unknown`: the storage can't be read, or any entry is
 * damaged. Ask before `dropCarriedHealthErase` too: it removes what is damaged. Never throws.
 */
export const carriedHealthEraseState = async (store: Pick<CarriedStore, 'getItem'>): Promise<'none' | 'waiting' | 'unknown'> => {
  try {
    const stored = await store.getItem(carriedHealthEraseKey)
    if (stored === null) return 'none'
    const parsed: unknown = JSON.parse(stored)
    if (!Array.isArray(parsed) || parsed.some((entry) => carriedFrom(entry).length === 0)) return 'unknown'
    return parsed.length > 0 ? 'waiting' : 'none'
  } catch {
    return 'unknown'
  }
}

/** Whether one may be waiting here: also when that can't be told. */
export const mayCarryHealthErase = async (store: Pick<CarriedStore, 'getItem'>): Promise<boolean> =>
  (await carriedHealthEraseState(store)) !== 'none'

/** Drops the carried erase of `owner`: it is back on the database as pending, or the account is deleted. */
export const dropCarriedHealthErase = async (store: CarriedStore, owner: string): Promise<void> => {
  const entries = await readAll(store)
  await writeAll(
    store,
    entries.filter((entry) => entry.owner !== owner),
  )
}

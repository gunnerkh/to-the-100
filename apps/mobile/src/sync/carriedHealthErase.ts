import type { WipeMarkerStore } from './localDataWipe'

/**
 * A "Delete my health information" that had not reached the server when the person signed out anyway (F15 E2, the
 * offline-erase gap). The sign-out wipe deletes the database, and with it the flag that blocks sync until the server
 * erase succeeds, so the flag is carried here, in secure storage, outside the database. When the same account binds a
 * database on this phone again, the erase goes back on the new database as pending before any pass, so nothing
 * deleted comes back down and the server copy is deleted first.
 *
 * One entry per account: the account's id and the erase time (the Health import floor). No health data. The wipe's
 * `removeDeviceSettings` leaves it; "Delete my account" removes the entry for its own account.
 */
export const carriedHealthEraseKey = 'tothe100.carried-health-erase.v1'

export type CarriedHealthErase = { owner: string; at: string }

type CarriedStore = Pick<WipeMarkerStore, 'getItem' | 'setItem' | 'removeItem'>

const isCarried = (value: unknown): value is CarriedHealthErase =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as CarriedHealthErase).owner === 'string' &&
  typeof (value as CarriedHealthErase).at === 'string' &&
  !Number.isNaN(Date.parse((value as CarriedHealthErase).at))

const readAll = async (store: CarriedStore): Promise<CarriedHealthErase[]> => {
  const stored = await store.getItem(carriedHealthEraseKey)
  if (stored === null) return []
  try {
    const parsed: unknown = JSON.parse(stored)
    return Array.isArray(parsed) ? parsed.filter(isCarried) : []
  } catch {
    return []
  }
}

const writeAll = async (store: CarriedStore, entries: readonly CarriedHealthErase[]): Promise<void> => {
  if (entries.length === 0) await store.removeItem(carriedHealthEraseKey)
  else await store.setItem(carriedHealthEraseKey, JSON.stringify(entries))
}

/** Keeps the pending erase of `owner` across the wipe. A second one for the same account keeps the later time. */
export const carryHealthErase = async (store: CarriedStore, erase: CarriedHealthErase): Promise<void> => {
  const entries = await readAll(store)
  const earlier = entries.find((entry) => entry.owner === erase.owner)
  const at = earlier && Date.parse(earlier.at) > Date.parse(erase.at) ? earlier.at : erase.at
  await writeAll(store, [...entries.filter((entry) => entry.owner !== erase.owner), { owner: erase.owner, at }])
}

/** The carried erase of `owner`, or null. */
export const readCarriedHealthErase = async (store: CarriedStore, owner: string): Promise<CarriedHealthErase | null> =>
  (await readAll(store)).find((entry) => entry.owner === owner) ?? null

/** Drops the carried erase of `owner`: it is back on the database as pending, or the account is deleted. */
export const dropCarriedHealthErase = async (store: CarriedStore, owner: string): Promise<void> => {
  const entries = await readAll(store)
  if (!entries.some((entry) => entry.owner === owner)) return
  await writeAll(
    store,
    entries.filter((entry) => entry.owner !== owner),
  )
}

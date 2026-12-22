import type { WipeMarkerStore } from './localDataWipe'

/**
 * A "Delete my health information" that had not reached the server when the person signed out anyway (F15 E2, the
 * offline-erase gap). The sign-out wipe deletes the database, and with it the flag that blocks sync until the server
 * erase succeeds, so the flag is carried here, in secure storage, outside the database. When the same account binds a
 * database on this phone again, the erase goes back on the new database as pending before any pass, so nothing
 * deleted comes back down and the server copy is deleted first.
 *
 * One entry per account: the account's id, the erase time (the Health import floor) and the request's id, so a try that
 * already reached the server is not run again (RF-129). No health data. The wipe's
 * `removeDeviceSettings` leaves it; "Delete my account" removes the entry for its own account. An entry expires 1 year
 * after the erase, as the deletion receipts do (Dr. Fatima, #261): an expired one is ignored and removed.
 */
export const carriedHealthEraseKey = 'tothe100.carried-health-erase.v1'

/** 1 year, the deletion receipts' lifetime. */
export const carriedHealthEraseMaxAgeMs = 365 * 24 * 60 * 60 * 1000

/** `requestId`: null for an entry an app version before RF-129 stored; it gets one when it is restored. */
export type CarriedHealthErase = { owner: string; at: string; requestId: string | null }

type CarriedStore = Pick<WipeMarkerStore, 'getItem' | 'setItem' | 'removeItem'>

const carriedFrom = (value: unknown): CarriedHealthErase[] => {
  if (typeof value !== 'object' || value === null) return []
  const { owner, at, requestId } = value as Record<string, unknown>
  if (typeof owner !== 'string' || typeof at !== 'string' || Number.isNaN(Date.parse(at))) return []
  return [{ owner, at, requestId: typeof requestId === 'string' ? requestId : null }]
}

const isLive = (entry: CarriedHealthErase, now: Date): boolean => now.getTime() - Date.parse(entry.at) <= carriedHealthEraseMaxAgeMs

const readAll = async (store: CarriedStore, now: Date): Promise<CarriedHealthErase[]> => {
  const stored = await store.getItem(carriedHealthEraseKey)
  if (stored === null) return []
  try {
    const parsed: unknown = JSON.parse(stored)
    return Array.isArray(parsed) ? parsed.flatMap(carriedFrom).filter((entry) => isLive(entry, now)) : []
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
export const carryHealthErase = async (store: CarriedStore, erase: CarriedHealthErase, now: Date): Promise<void> => {
  const entries = await readAll(store, now)
  const earlier = entries.find((entry) => entry.owner === erase.owner)
  const later = earlier && Date.parse(earlier.at) > Date.parse(erase.at) ? earlier : erase
  await writeAll(store, [...entries.filter((entry) => entry.owner !== erase.owner), later])
}

/** The carried erase of `owner`, or null (none, or expired: then the stored list is written again without it). */
export const readCarriedHealthErase = async (store: CarriedStore, owner: string, now: Date): Promise<CarriedHealthErase | null> => {
  const stored = await store.getItem(carriedHealthEraseKey)
  const entries = await readAll(store, now)
  if (stored !== null && JSON.stringify(entries) !== stored) await writeAll(store, entries)
  return entries.find((entry) => entry.owner === owner) ?? null
}

/** Drops the carried erase of `owner`: it is back on the database as pending, or the account is deleted. */
export const dropCarriedHealthErase = async (store: CarriedStore, owner: string, now: Date): Promise<void> => {
  const entries = await readAll(store, now)
  await writeAll(
    store,
    entries.filter((entry) => entry.owner !== owner),
  )
}

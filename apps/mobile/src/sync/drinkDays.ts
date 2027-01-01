import { hasRowFromOtherPhone, markOtherPhoneSeen, readOtherPhoneSeen, type SqlDatabase } from '@tothe100/platform-storage'
import type { SyncRecord, SyncTable, SyncTransport } from '@tothe100/platform-sync'

/**
 * Whether this phone can know the drinks of the last days (RF-267, Dr. Fatima, 31 Dec 2026). `onePhone`: no account, or no
 * other phone ever wrote to it, so everything is here. `known`: another phone does, and a full sync has finished since the
 * app was opened, on this check-in day. `notYet`: neither, or this account was never downloaded to the end.
 */
export type DrinkDaysAnswer = 'onePhone' | 'known' | 'notYet'

export type DrinkDays = {
  /** No network call. */
  read: () => Promise<DrinkDaysAnswer>
  /** Called when the answer may have changed. Returns an unsubscribe. */
  onChanged: (listener: () => void) => () => void
}

export type DrinkDaysTracker = DrinkDays & {
  /** The app was opened again: what the other phone did meanwhile isn't here yet. */
  opened: () => void
  /** Looks for another phone's name in everything the server answers, before a row is stored. */
  watch: (transport: SyncTransport) => SyncTransport
  /** Before the first request of a run. */
  runStarted: () => void
  /** After a run that ended complete, with health information on. */
  runCompleted: () => Promise<void>
  changed: () => void
}

export type DrinkDaysOptions = {
  // The plain database: a sync pass uses this, so it must not wait for the account gate.
  db: SqlDatabase
  deviceId: string
  checkInDay: () => string
  // The account whose rows this phone has or will have; null without one.
  account: () => Promise<string | null>
  firstFullPullOf: () => Promise<string | null>
  // Changes of this table that aren't on the server yet, parked ones included.
  waitingIds: (table: SyncTable) => Promise<ReadonlySet<string>>
  // Records of this table from the server that this phone can't store (RF-230).
  skippedIds: (table: SyncTable) => Promise<readonly string[]>
}

// What the rule reads: the drinks answers, and the days with a meal log.
const drinkTables = ['checkins', 'food_days'] as const satisfies readonly SyncTable[]

type Opening = { count: number; day: string }

export const createDrinkDays = ({ db, deviceId, checkInDay, account, firstFullPullOf, waitingIds, skippedIds }: DrinkDaysOptions): DrinkDaysTracker => {
  const listeners = new Set<() => void>()
  // The app's start is the first opening.
  let openings = 1
  let run: (Opening & { pulled: Set<SyncTable> }) | null = null
  let synced: Opening | null = null
  let hasOtherPhone = false
  let firstLook: Promise<void> | null = null

  const look = async () => {
    // A phone that downloaded its rows before this version watched for the name.
    if (!(await readOtherPhoneSeen(db)) && !(await hasRowFromOtherPhone(db, deviceId))) return
    await markOtherPhoneSeen(db)
    hasOtherPhone = true
  }
  // Once, when it is first needed and not while the app opens: it goes through every table. Tried again after an error.
  const lookOnce = () => {
    firstLook ??= look().catch((error: unknown) => {
      firstLook = null
      throw error
    })
    return firstLook
  }

  const changed = () =>
    listeners.forEach((listener) => {
      try {
        listener()
      } catch {
        // A screen's re-read must not end the pass.
      }
    })

  // The other phone's name can be gone from the row: the last phone writes its own over it. The server still knows.
  const namesOtherPhone = (table: SyncTable, record: SyncRecord) =>
    (record.deviceId !== null && record.deviceId !== deviceId) ||
    (table === 'food_days' && 'severalPhones' in record && record.severalPhones === true)

  const noteWriters = async (table: SyncTable, records: readonly SyncRecord[]) => {
    if (records.length === 0) return
    // Before these rows are stored: the food days read the mark.
    await lookOnce()
    if (hasOtherPhone || !records.some((record) => namesOtherPhone(table, record))) return
    await markOtherPhoneSeen(db)
    hasOtherPhone = true
    changed()
  }

  return {
    read: async () => {
      const owner = await account()
      if (owner === null) return 'onePhone'
      if ((await firstFullPullOf()) !== owner) return 'notYet'
      await lookOnce()
      if (!hasOtherPhone) return 'onePhone'
      return synced?.count === openings && synced.day === checkInDay() ? 'known' : 'notYet'
    },
    onChanged: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    opened: () => {
      openings += 1
      // Before the first look no answer depends on another phone.
      if (hasOtherPhone) changed()
    },
    watch: (transport) => ({
      push: async (table, changes) => {
        const result = await transport.push(table, changes)
        await noteWriters(table, [...result.accepted, ...result.rekeyed.map(({ record }) => record)])
        return result
      },
      pull: async (table, cursor, limit) => {
        const page = await transport.pull(table, cursor, limit)
        await noteWriters(table, page.records)
        run?.pulled.add(table)
        return page
      },
    }),
    runStarted: () => {
      run = { count: openings, day: checkInDay(), pulled: new Set() }
    },
    runCompleted: async () => {
      const finished = run
      // Health information went on or off during the run, or the server refused a table: the days didn't come.
      if (!finished || drinkTables.some((table) => !finished.pulled.has(table))) return
      // A day is missing here, also after a pass that did know all of them.
      const skipped = await Promise.all(drinkTables.map(skippedIds))
      if (skipped.some((ids) => ids.length > 0)) {
        if (synced === null) return
        synced = null
        return changed()
      }
      // A row with a change waiting here wasn't taken over from the server.
      const waiting = await Promise.all(drinkTables.map(waitingIds))
      if (waiting.some((ids) => ids.size > 0)) return
      synced = { count: finished.count, day: finished.day }
      changed()
    },
    changed,
  }
}

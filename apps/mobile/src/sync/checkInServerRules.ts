// Test helper only: what the server's triggers do with a check-in's drinks and the groups of a new log (the backend migration
// 20270201100000_drinks_from_log.sql), for the simulated servers. The real ones are tested by pgTAP 68.

type Columns = Record<string, unknown>

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
export const numberOrNull = (value: unknown): number | null => (typeof value === 'number' ? value : null)
const numberOr = (value: unknown, other: number) => (typeof value === 'number' ? value : other)

const keepHigherDrinks = (before: Columns | undefined, row: Columns, seen: number | null): Columns => {
  const drinks = row.drinks ?? null
  const mark = row.drinks_from_log === true && drinks !== null && seen !== null ? true : null
  const arrives = { drinks, drinks_from_log: mark, drinks_by: drinks === null ? null : (row.device_id ?? null) }
  if (!before) return arrives
  const stored = { drinks: before.drinks ?? null, drinks_from_log: before.drinks_from_log ?? null, drinks_by: before.drinks_by ?? null }
  const isSamePhone = stored.drinks_by !== null && stored.drinks_by === (row.device_id ?? null)
  if (drinks === stored.drinks) {
    if (seen === null) return { ...arrives, drinks_by: stored.drinks_by }
    if (mark === stored.drinks_from_log) return stored
    if (mark && !isSamePhone && seen !== -2) return { ...stored, drinks_from_log: null }
    return { ...arrives, drinks_by: row.device_id ?? null }
  }
  const [oldNumber, newNumber] = [numberOr(stored.drinks, -1), numberOr(drinks, -1)]
  const stays = () => {
    if (seen === null) return stored.drinks !== null && oldNumber > numberOr(drinks, 0) && !isSamePhone
    if (seen === -2 || isSamePhone) return false
    // A tap on the number shown replaces a lower one from a log. Like the SQL's `coalesce(drinks, -1)`, an empty number is the lowest.
    if (seen === newNumber) return !(mark === null && stored.drinks_from_log === true && newNumber > oldNumber)
    if (seen === oldNumber) return mark === true && stored.drinks_from_log === null && oldNumber > newNumber
    return oldNumber > newNumber
  }
  return stays() ? stored : arrives
}

/** The row the server stores when a phone sends `sent` for a day it has as `before`. */
export const checkInAsStored = <Row extends Columns>(before: Columns | undefined, sent: Row): Row => {
  const row = { ...before, ...sent }
  const good = list(sent.log_good_groups)
  const limit = list(sent.log_limit_groups)
  const namesDrinks = ['drinks', 'drinks_seen', 'drinks_from_log'].some((column) => column in sent)
  return {
    ...row,
    ...(good.length > 0 ? { good_groups: [...new Set([...list(row.good_groups), ...good])] } : {}),
    ...(limit.length > 0 ? { limit_groups: [...new Set([...list(row.limit_groups), ...limit])], limit_answer: true } : {}),
    ...(!before || namesDrinks ? keepHigherDrinks(before, row, numberOrNull(sent.drinks_seen)) : {}),
    log_good_groups: null,
    log_limit_groups: null,
    drinks_seen: null,
  }
}

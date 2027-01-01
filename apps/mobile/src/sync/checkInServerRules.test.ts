/**
 * @jest-environment node
 */
import { checkInAsStored } from './checkInServerRules'

// The cases of pgTAP 68 about the number a phone was showing already, for the copy of the rule in the simulated servers.

const from = (device_id: string, drinks: number | null, drinks_seen: number, drinks_from_log: true | null = null) => ({ device_id, drinks, drinks_seen, drinks_from_log })
type Change = ReturnType<typeof from>

const stored = (...changes: Change[]) => {
  const row = changes.reduce<Record<string, unknown> | undefined>((before, change) => checkInAsStored(before, change), undefined)
  return [row?.drinks, row?.drinks_by, row?.drinks_from_log]
}

const logged = from('a', 3, -1, true)
const lowerLog = from('a', 2, 3, true)
const tap = from('b', 3, 3)

it.each<[string, Change[], unknown[]]>([
  ['(40) a tap on the 3 that the other phone\'s log lowered', [logged, lowerLog, tap], [3, 'b', null]],
  ['(41) the other order', [logged, tap, lowerLog], [3, 'b', null]],
  ['(42) an empty number from a phone that showed none', [logged, from('b', null, -1)], [3, 'a', true]],
  ['(26) a 3 with its mark is no tap', [logged, from('a', 1, 3), from('b', 3, 3, true)], [1, 'a', null]],
  ['a 3 with its mark over a lower log', [logged, lowerLog, from('b', 3, 3, true)], [2, 'a', true]],
  ['a tap never replaces a higher log', [logged, from('a', 4, 3, true), tap], [4, 'a', true]],
])('%s', (_name, changes, result) => {
  expect(stored(...changes)).toEqual(result)
})

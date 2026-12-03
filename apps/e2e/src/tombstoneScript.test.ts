import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// The two-phone tombstone script (docs/qa/tombstone-two-phone-test-plan.md) only runs on a local stack, so `pnpm test`
// can't run it. These checks keep it safe and complete without a database: it always rolls back, its plan count
// matches its assertions, and it covers the four records of architecture 5.3.5 on every step.
const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const sql = readFileSync(join(packageRoot, 'local-stack', 'two-phone-tombstones.sql'), 'utf8')
const runner = readFileSync(join(packageRoot, 'scripts', 'two-phone-tombstones.sh'), 'utf8')
const code = sql
  .split('\n')
  .filter((line) => !line.trimStart().startsWith('--'))
  .join('\n')

// The four records of 5.3.5 on the phone, plus two server-synced tables no phone holds yet whose columns Gunduz's
// step 1 relaxes too (activities, health_numbers).
const tables = ['checkins', 'food_days', 'periodic_answers', 'focus', 'activities', 'health_numbers'] as const
const deletedIds = {
  checkins: 'e7000000-0000-0000-0000-0000000000c1',
  food_days: 'e7000000-0000-0000-0000-0000000000f1',
  periodic_answers: 'e7000000-0000-0000-0000-0000000000a1',
  focus: 'e7000000-0000-0000-0000-0000000000b1',
  activities: 'e7000000-0000-0000-0000-0000000000d1',
  health_numbers: 'e7000000-0000-0000-0000-0000000000e1',
} as const

/** The pushes to one table, as the text of each `sync_push('<table>', …)` call. */
const pushesTo = (table: string): string[] =>
  [...code.matchAll(new RegExp(`sync_push\\('${table}', \\$\\$([\\s\\S]*?)\\$\\$`, 'g'))].map((match) => match[1] ?? '')

describe('two-phone tombstone script (local stack)', () => {
  it('runs in one transaction that always rolls back, and never commits', () => {
    expect(code.trimStart().startsWith('begin;')).toBe(true)
    expect(code.trimEnd().endsWith('rollback;')).toBe(true)
    // A COMMIT would keep the throwaway user (`on commit drop` on the temp tables and plpgsql's `end;` are fine).
    expect(code).not.toMatch(/^\s*commit\s*;/im)
    expect(code.match(/^\s*begin\s*;/gim)).toHaveLength(1)
    expect(code).toContain('gen_random_uuid() as id')
  })

  it('plans exactly as many checks as it makes', () => {
    const planned = Number(/select plan\((\d+)\)/.exec(code)?.[1])
    const made = (code.match(/^select (is|ok|results_eq|lives_ok|throws_ok|isnt)\(/gm) ?? []).length
    expect(made).toBeGreaterThan(0)
    expect(planned).toBe(made)
  })

  it.each(tables)('%s: phone A inserts, phone A deletes, phone B pushes a late change', (table) => {
    const pushes = pushesTo(table)
    const id = deletedIds[table]
    expect(pushes.some((push) => push.includes(id) && push.includes('"op": "insert"') && push.includes('"phone-a"') && !push.includes('"deleted": true'))).toBe(true)
    expect(pushes.some((push) => push.includes(id) && push.includes('"deleted": true') && push.includes('"phone-a"'))).toBe(true)
    expect(pushes.some((push) => push.includes(id) && push.includes('"phone-b"'))).toBe(true)
  })

  it.each(tables)('%s: the server row, phone B\'s pull and the late edit are each checked for content', (table) => {
    const id = deletedIds[table]
    expect(code).toContain(`pg_temp.content_left('${table}', pg_temp.server_row('${table}', '${id}'))`)
    expect(code).toMatch(new RegExp(`phase = 'after' and r ->> 'id' = '${id}'`))
  })

  it('pushes two tombstones with content (older build) and two with null content (phone migration 10)', () => {
    expect(pushesTo('checkins').some((push) => push.includes('"deleted": true') && push.includes('"mood": 4'))).toBe(true)
    expect(pushesTo('periodic_answers').some((push) => push.includes('"deleted": true') && push.includes('"value": 18'))).toBe(true)
    expect(pushesTo('food_days').some((push) => push.includes('"deleted": true') && push.includes('"source": null'))).toBe(true)
    expect(pushesTo('focus').some((push) => push.includes('"deleted": true') && push.includes('"pillar": null') && push.includes('"action": null'))).toBe(true)
    expect(pushesTo('activities').some((push) => push.includes('"deleted": true') && push.includes('"minutes": 40'))).toBe(true)
    expect(pushesTo('health_numbers').some((push) => push.includes('"deleted": true') && push.includes('"number_type": null'))).toBe(true)
  })

  it('checks the server export leaves the four out and keeps a live row', () => {
    expect(code.match(/export_user_data\(/g)?.length).toBeGreaterThanOrEqual(3)
    for (const id of Object.values(deletedIds)) expect(code).toContain(`'${id}'`)
    expect(code).toContain("'e7000000-0000-0000-0000-0000000000c2'")
  })

  it('the runner never starts, stops or resets the stack, and fails on any "not ok"', () => {
    // Only the help text names `supabase`: no executable line runs it.
    const commands = runner.split('\n').filter((line) => !/^\s*#/.test(line) && !/\b(skip|echo)\s+"/.test(line))
    expect(commands.filter((line) => /\bsupabase\s/.test(line))).toEqual([])
    expect(runner).toContain("grep -c '^not ok'")
    expect(runner).toContain('ON_ERROR_STOP=1')
    expect(runner).toContain('REQUIRE_DATABASE')
  })
})

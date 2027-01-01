/**
 * @jest-environment node
 */
import type { TobaccoInput } from '@tothe100/platform-storage'
import { createAccount, openPhone, saved, type Phone } from './accountTestHarness'

// RF-326: a tobacco change sends only what changed, so a waiting one can't replace the quit plan another phone just made.

jest.mock('expo-secure-store', () => ({}))

const smoker: TobaccoInput = { status: 'current', quitDate: null, products: ['cigarettes'], smokingAtHome: true, answeredOn: '2026-11-20', stoppedAgo: null }
const plan = { status: 'quitting', quitDate: '2026-12-28' } as const

const sync = async (...phones: Phone[]) => {
  for (const phone of phones) await phone.sync.syncNow()
}
const change = ({ sync: { tobacco, deviceId } }: Phone, fields: Partial<TobaccoInput>) =>
  tobacco.edit((current) => ({ ...current, ...fields }), { updatedAt: saved().updatedAt, deviceId })

const twoPhonesWith = async (first: TobaccoInput) => {
  const account = createAccount()
  const [a, b] = [await openPhone(account), await openPhone(account)]
  await a.sync.tobacco.save(first, { ...saved(), deviceId: a.sync.deviceId })
  await sync(a, b)
  return { account, a, b }
}

type Order = 'A first' | 'B first'
const bothOrders: Order[] = ['A first', 'B first']
const inOrder = (order: Order, a: Phone, b: Phone) => sync(...(order === 'A first' ? [a, b, a] : [b, a, b]))
const expectOnBoth = async (phones: Phone[], row: TobaccoInput) => {
  for (const phone of phones) expect(await phone.sync.tobacco.load()).toMatchObject(row)
}
const moved = { quitDate: '2026-12-30' } as const
const stopped = { status: 'current', quitDate: null } as const
const running: TobaccoInput = { ...smoker, ...plan }
const vaper: TobaccoInput = { ...smoker, products: ['vape'] }
const usedTo = { status: 'former', quitDate: null, products: [], stoppedAgo: 'under1', answeredOn: '2026-12-26' } as const

describe.each(bothOrders)('a change waits on A while B changes the plan, %s', (order) => {
  it.each<[string, TobaccoInput, Partial<TobaccoInput>]>([
    ['makes one', smoker, plan],
    ['moves the quit date', running, moved],
    ['stops it', running, stopped],
  ])('B %s: "smoking at home" and an answer given again stay with it', async (_name, first, onB) => {
    const { a, b } = await twoPhonesWith(first)
    const onA = { smokingAtHome: false, answeredOn: '2026-12-26' }
    await change(a, onA)
    await change(b, onB)
    await inOrder(order, a, b)
    await expectOnBoth([a, b], { ...first, ...onB, ...onA })
  })

  // The products of the plan count when it arrives last; the answer date stays either way.
  it.each<[string, TobaccoInput, Partial<TobaccoInput>]>([
    ['makes one', smoker, plan],
    ['moves the quit date', running, moved],
    ['stops it', running, stopped],
  ])('B %s: products changed on A never undo it', async (_name, first, onB) => {
    const { a, b } = await twoPhonesWith(first)
    const onA = { products: ['cigarettes', 'vape'], answeredOn: '2026-12-26' }
    await change(a, onA)
    await change(b, onB)
    await inOrder(order, a, b)
    await expectOnBoth([a, b], { ...first, ...onB, ...onA, products: order === 'A first' ? first.products : onA.products })
  })
})

// Someone who only vapes must not count as smoking because the other phone's answer emptied the products.
it.each<[string, TobaccoInput, Partial<TobaccoInput>]>([
  ['a new plan', vaper, plan],
  ['Stop', { ...vaper, ...plan }, stopped],
  ['a moved date', { ...vaper, ...plan }, moved],
])('"I used to" on A, and %s on B that arrives later: the products come with it', async (_name, first, onB) => {
  const { a, b } = await twoPhonesWith(first)
  await change(a, usedTo)
  await change(b, onB)
  await sync(a, b, a)
  await expectOnBoth([a, b], { ...first, ...onB, answeredOn: usedTo.answeredOn })
})

it('"I used to" on A that arrives after the plan of B counts whole, without its products', async () => {
  const { a, b } = await twoPhonesWith(vaper)
  await change(a, usedTo)
  await change(b, plan)
  await sync(b, a, b)
  await expectOnBoth([a, b], { ...vaper, ...usedTo })
})

it('names only what changed, also when two changes wait together', async () => {
  const { account, a } = await twoPhonesWith(smoker)
  const names = () => Object.keys(account.pushed.at(-1) ?? {}).filter((name) => !['id', 'updated_at', 'deleted', 'device_id'].includes(name)).sort()
  await change(a, { smokingAtHome: false })
  await sync(a)
  expect(names()).toEqual(['smoking_at_home'])
  await change(a, { products: ['vape'] })
  await change(a, { smokingAtHome: null })
  await sync(a)
  expect(names()).toEqual(['products', 'smoking_at_home'])
  await a.sync.tobacco.edit((current) => ({ ...current, ...plan }), { updatedAt: saved().updatedAt })
  await a.sync.tobacco.stopPlan({ updatedAt: saved().updatedAt })
  await sync(a)
  expect(names()).toEqual(['products', 'quit_date', 'status', 'stopped_ago'])
})

it('the same answer saved again sends nothing', async () => {
  const { account, a } = await twoPhonesWith(smoker)
  const before = account.pushed.length
  await change(a, {})
  await sync(a)
  expect(account.pushed).toHaveLength(before)
})

it('a change made while another is being sent goes after it, and does not undo what came between', async () => {
  const { account, a, b } = await twoPhonesWith(smoker)
  await change(a, { smokingAtHome: false })
  account.setDuringPush(() => change(a, { answeredOn: '2026-12-26' }).then(() => undefined), 'tobacco')
  await sync(a)
  await change(b, plan)
  await sync(b, a, b)
  await expectOnBoth([a, b], { ...smoker, ...plan, smokingAtHome: false, answeredOn: '2026-12-26' })
})

it('two first answers made apart become one row, and an edit during the first send is laid over it', async () => {
  const account = createAccount()
  const [a, b] = [await openPhone(account), await openPhone(account)]
  await b.sync.tobacco.save(running, saved())
  await sync(b)
  await a.sync.tobacco.save(running, saved())
  account.setDuringPush(() => change(a, { smokingAtHome: false }).then(() => undefined), 'tobacco')
  await sync(a, a, b)
  expect(account.tables.tobacco).toHaveLength(1)
  await expectOnBoth([a, b], { ...running, smokingAtHome: false })
})

it('a lost reply: the change goes again and keeps the plan made meanwhile', async () => {
  const { account, a, b } = await twoPhonesWith(smoker)
  await change(a, { smokingAtHome: false })
  account.setDuringPush(async () => {
    throw new Error('connection lost')
  }, 'tobacco')
  await a.sync.syncNow().catch(() => undefined)
  await change(b, plan)
  await sync(b, a, b)
  await expectOnBoth([a, b], { ...smoker, ...plan, smokingAtHome: false })
})

it('after "Delete my health information" on B a waiting change never makes a row', async () => {
  const { account, a } = await twoPhonesWith(smoker)
  await change(a, { smokingAtHome: false })
  account.erase()
  await sync(a, a)
  expect(account.tables.tobacco ?? []).toEqual([])
  expect(await a.sync.tobacco.load()).toBeNull()
  expect(await a.db.getAll("SELECT 1 FROM sync_outbox WHERE table_name = 'tobacco'")).toEqual([])
})

// Queued by the version before RF-326 (only team phones): it can't be told apart. Accepted (Hirao, 2 Jan 2027).
it('a whole row that waited since before the update still goes whole, once', async () => {
  const { a, b } = await twoPhonesWith(smoker)
  await change(a, { smokingAtHome: false })
  const whole = { ...smoker, smokingAtHome: false }
  const waiting = await a.db.getFirst<{ record: string }>("SELECT record FROM sync_outbox WHERE table_name = 'tobacco'")
  const record = JSON.stringify({ ...JSON.parse(waiting?.record ?? '{}'), ...whole })
  await a.db.run("UPDATE sync_outbox SET record = ? WHERE table_name = 'tobacco'", [record])
  await change(b, plan)
  await sync(b, a, b)
  await expectOnBoth([a, b], whole)
  await change(b, plan)
  await change(a, { smokingAtHome: true })
  await sync(b, a, b)
  await expectOnBoth([a, b], { ...smoker, ...plan })
})

describe('a setup copy changed before the first download (RF-220)', () => {
  const withChangedCopy = async (account: ReturnType<typeof createAccount>, fields: Partial<TobaccoInput>) => {
    const a = await openPhone(account)
    await a.sync.tobacco.saveOnboardingCopy(smoker, saved())
    await change(a, fields)
    return a
  }

  it('wins over the account\'s answer and sends only what differs, so a plan made meanwhile stays', async () => {
    const account = createAccount()
    const b = await openPhone(account)
    await b.sync.tobacco.save(smoker, saved())
    await sync(b)
    const a = await withChangedCopy(account, { smokingAtHome: false })
    const before = account.pushed.length
    await sync(a)
    await sync(a)
    expect(account.pushed.slice(before)).toHaveLength(1)
    expect(account.pushed.at(-1)).not.toHaveProperty('status')
    expect(account.pushed.at(-1)).toMatchObject({ smoking_at_home: false })
    await expectOnBoth([a], { ...smoker, smokingAtHome: false })
  })

  it('with another status it sends the products too', async () => {
    const account = createAccount()
    const b = await openPhone(account)
    await b.sync.tobacco.save(smoker, saved())
    await sync(b)
    const a = await withChangedCopy(account, plan)
    await sync(a, a, b)
    expect(account.pushed.at(-1)).toMatchObject({ status: 'quitting', quit_date: plan.quitDate, products: smoker.products, stopped_ago: null })
    expect(account.pushed.at(-1)).not.toHaveProperty('smoking_at_home')
    await expectOnBoth([a, b], running)
  })

  it('without an answer in the account it goes up whole', async () => {
    const account = createAccount()
    const a = await withChangedCopy(account, { smokingAtHome: false })
    await sync(a, a)
    expect(account.tables.tobacco).toMatchObject([{ status: 'current', products: ['cigarettes'], smoking_at_home: false, answered_on: smoker.answeredOn }])
  })
})

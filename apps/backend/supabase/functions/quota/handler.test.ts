import { assertEquals, assertFalse } from '@std/assert'
import { createMemoryQuotaStore } from '../_shared/memoryQuotaStore.ts'
import { watchedRequest } from '../_shared/watchedBody.ts'
import { createQuotaHandler } from './handler.ts'

const userId = 'user-1'

const setup = (user: string | null = userId) => {
  const store = createMemoryQuotaStore()
  const handle = createQuotaHandler({ authenticate: async () => user, quota: store })
  const ask = async (body: unknown = { timeZone: 'Europe/Berlin' }) => {
    const response = await handle(new Request('http://localhost/quota', { method: 'POST', headers: { authorization: 'Bearer t' }, body: JSON.stringify(body) }))
    return { status: response.status, body: await response.json() }
  }
  return { store, ask }
}

const readAndFinish = async (store: ReturnType<typeof createMemoryQuotaStore>, succeeded: boolean, kind: 'meal_photo' | 'voice' | 'lab_report' = 'meal_photo') => {
  const reservation = await store.reserve(userId, kind, 'Europe/Berlin')
  if (reservation.allowed) await store.finish(userId, reservation.attemptId, succeeded, succeeded ? null : 'vendor_error')
}

Deno.test('a new Free user has 3 reads left today', async () => {
  const { ask } = setup()
  const { status, body } = await ask()
  assertEquals(status, 200)
  assertEquals(body.plan, 'free')
  assertEquals([body.dailyLimit, body.remaining, body.limitKind, body.canRead], [3, 3, 'free_daily', true])
})

Deno.test('remaining follows the counting rules: results count, failures and lab reports do not', async () => {
  const { store, ask } = setup()
  await readAndFinish(store, true)
  await readAndFinish(store, false)
  await readAndFinish(store, true, 'lab_report')
  await readAndFinish(store, true, 'voice')
  assertEquals((await ask()).body.remaining, 1)
  await readAndFinish(store, true)
  assertEquals((await ask()).body.canRead, false)
})

Deno.test('Plus and family members see the fair-use cap', async () => {
  const { store, ask } = setup()
  store.setPlan(userId, 'family')
  const { body } = await ask()
  assertEquals([body.plan, body.dailyLimit, body.remaining, body.limitKind], ['family', 30, 30, 'fair_use'])
})

Deno.test('needs a session and a known time zone; nothing else in the body', async () => {
  assertEquals((await setup(null).ask()).status, 401)
  const { ask } = setup()
  assertEquals((await ask({ timeZone: 'Mars/Olympus' })).status, 400)
  assertEquals((await ask({ timeZone: 'Europe/Berlin', steps: 100 })).status, 400)
  assertEquals((await ask({})).status, 400)
})

Deno.test('RF-65: no session is 401 before the body is read', async () => {
  const handle = createQuotaHandler({ authenticate: async () => null, quota: createMemoryQuotaStore() })
  const { request, wasRead } = watchedRequest('http://localhost/quota', { authorization: 'Bearer wrong' })
  assertEquals((await handle(request)).status, 401)
  assertFalse(wasRead(), 'the body was read before the session was checked')
})

import { assertEquals, assertRejects } from '@std/assert'
import type { LogEvent } from '../_shared/http.ts'
import { supabaseDeletionReceiptLookup } from '../_shared/accountDeletion.ts'
import { createAccountDeletionStatusHandler, receiptHashOf } from './handler.ts'

// A receipt as the phone makes it: 32 random bytes, base64url without padding (43 characters).
const receipt = 'q4kWzVYJb3n6xGfS0aT1mPZ8cLrE2dHuN7oKiQyB5wA'
const otherReceipt = 'Zz9yXw8vUt7sRq6pOn5mLk4jIh3gFe2dCb1aZ0yXw8v'

const setup = (options: { stored?: readonly string[]; registered?: readonly string[]; fail?: boolean; failRequested?: boolean } = {}) => {
  const lookups: string[] = []
  const logs: LogEvent[] = []
  const handler = createAccountDeletionStatusHandler({
    receipts: {
      found: async (hash) => {
        lookups.push(hash)
        if (options.fail) throw new Error('database down')
        return (options.stored ?? []).includes(hash)
      },
      requested: async (hash) => {
        lookups.push(`requested:${hash}`)
        if (options.failRequested) throw new Error('database down')
        return (options.registered ?? []).includes(hash)
      },
    },
    log: (event) => logs.push(event),
  })
  return { handler, lookups, logs }
}

// No authorization header at all: the endpoint must work after the session is gone.
const post = (body: string, headers: Record<string, string> = {}) =>
  new Request('http://localhost/account-deletion-status', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body })

const postReceipt = (value: unknown) => post(JSON.stringify({ receipt: value }))

Deno.test('the hash is the lowercase hex SHA-256 of the receipt (the phone sends the same to delete-account)', async () => {
  assertEquals(await receiptHashOf('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  assertEquals((await receiptHashOf(receipt)).length, 64)
})

Deno.test('a stored receipt answers deleted, with no authorization header', async () => {
  const { handler, lookups } = setup({ stored: [await receiptHashOf(receipt)] })
  const response = await handler(postReceipt(receipt))
  assertEquals(response.status, 200)
  assertEquals(await response.json(), { status: 'deleted' })
  assertEquals(lookups, [await receiptHashOf(receipt)])
})

Deno.test('an unknown receipt answers not_found, with the same status code and keys', async () => {
  const { handler } = setup({ stored: [await receiptHashOf(receipt)] })
  const found = await handler(postReceipt(receipt))
  const missing = await handler(postReceipt(otherReceipt))
  assertEquals(missing.status, found.status)
  const [foundBody, missingBody] = [await found.json(), await missing.json()]
  assertEquals(missingBody, { status: 'not_found' })
  assertEquals(Object.keys(missingBody), Object.keys(foundBody))
  assertEquals(missing.headers.get('access-control-allow-origin'), null)
})

Deno.test('ruling 7.4 E: a registered receipt with no deletion answers pending; deleted wins; same code and keys', async () => {
  const hash = await receiptHashOf(receipt)
  const { handler, lookups } = setup({ registered: [hash] })
  const pending = await handler(postReceipt(receipt))
  assertEquals(pending.status, 200)
  const body = await pending.json()
  assertEquals(body, { status: 'pending' })
  assertEquals(Object.keys(body), ['status'])
  assertEquals(lookups, [hash, `requested:${hash}`])

  const both = setup({ stored: [hash], registered: [hash] })
  assertEquals(await (await both.handler(postReceipt(receipt))).json(), { status: 'deleted' })
  assertEquals(both.lookups, [hash], 'requested is not asked once the receipt is found')
})

Deno.test('ruling 7.4 E: a failed registration lookup is 503, never not_found', async () => {
  const { handler } = setup({ failRequested: true })
  const response = await handler(postReceipt(receipt))
  assertEquals(response.status, 503)
  assertEquals(await response.json(), { status: 'unavailable' })
})

Deno.test('a session header changes nothing (the answer depends on the receipt only)', async () => {
  const { handler } = setup()
  const response = await handler(post(JSON.stringify({ receipt }), { authorization: 'Bearer expired-token' }))
  assertEquals(await response.json(), { status: 'not_found' })
})

Deno.test('405 for anything but POST', async () => {
  const { handler, lookups } = setup()
  for (const method of ['GET', 'PUT', 'DELETE']) {
    assertEquals((await handler(new Request('http://localhost/account-deletion-status', { method }))).status, 405)
  }
  assertEquals(lookups, [])
})

Deno.test('413 over 256 bytes', async () => {
  const { handler, lookups } = setup()
  const response = await handler(post(JSON.stringify({ receipt: 'a'.repeat(300) })))
  assertEquals(response.status, 413)
  assertEquals(lookups, [])
})

Deno.test('400 for a missing, extra, short, long or non-base64url receipt, and for a body that is not an object', async () => {
  const bodies = [
    '{}',
    JSON.stringify({ receipt, extra: 1 }),
    JSON.stringify({ receiptHash: receipt }),
    JSON.stringify({ receipt: receipt.slice(1) }),
    JSON.stringify({ receipt: `${receipt}A` }),
    JSON.stringify({ receipt: `${receipt.slice(1)}+` }),
    JSON.stringify({ receipt: `${receipt.slice(1)}=` }),
    JSON.stringify({ receipt: 42 }),
    JSON.stringify([receipt]),
    'not json',
    '',
  ]
  for (const body of bodies) {
    const { handler, lookups } = setup()
    const response = await handler(post(body))
    assertEquals(response.status, 400, body)
    assertEquals((await response.json()).field, 'receipt')
    assertEquals(lookups, [])
  }
})

Deno.test('503 when the lookup fails', async () => {
  const { handler } = setup({ fail: true })
  const response = await handler(postReceipt(receipt))
  assertEquals(response.status, 503)
  assertEquals(await response.json(), { status: 'unavailable' })
})

Deno.test('the logger never receives the receipt or its hash', async () => {
  const hash = await receiptHashOf(receipt)
  const runs = [setup({ stored: [hash] }), setup(), setup({ fail: true }), setup({ registered: [hash] })]
  for (const { handler } of runs) await handler(postReceipt(receipt))
  const { handler: badHandler, logs: badLogs } = setup()
  await badHandler(postReceipt(`${receipt}x`))
  const logged = [...runs.flatMap(({ logs }) => logs), ...badLogs]
  assertEquals(logged.length, 5)
  for (const event of logged) {
    for (const value of Object.values(event)) {
      const text = String(value)
      assertEquals(text.includes(receipt) || text.includes(hash) || text.includes(receipt.slice(0, 12)), false)
    }
  }
  assertEquals(
    logged.map((event) => [event.found, event.code]),
    [[true, null], [false, null], [null, 'store_failed'], [false, null], [null, 'bad_request']],
  )
})

Deno.test('the Supabase lookup calls account_deletion_receipt_found with the hash as bytea hex', async () => {
  const requests: { url: string; body: unknown }[] = []
  const fakeFetch = (answer: unknown, status = 200): typeof fetch => async (input, init) => {
    requests.push({ url: String(input), body: JSON.parse(String(init?.body)) })
    return new Response(JSON.stringify(answer), { status })
  }
  const env = { url: 'http://db.test', publishableKey: 'anon', secretKey: 'service' }
  const hash = 'a1'.repeat(32)
  assertEquals(await supabaseDeletionReceiptLookup(env, fakeFetch(true)).found(hash), true)
  assertEquals(requests[0], { url: 'http://db.test/rest/v1/rpc/account_deletion_receipt_found', body: { p_hash: `\\x${hash}` } })
  assertEquals(await supabaseDeletionReceiptLookup(env, fakeFetch(false)).found(hash), false)
  let failures = 0
  for (const lookup of [supabaseDeletionReceiptLookup(env, fakeFetch(null)), supabaseDeletionReceiptLookup(env, fakeFetch({}, 500))]) {
    await lookup.found(hash).catch(() => (failures += 1))
  }
  assertEquals(failures, 2)

  requests.length = 0
  assertEquals(await supabaseDeletionReceiptLookup(env, fakeFetch(true)).requested(hash), true)
  assertEquals(requests[0], { url: 'http://db.test/rest/v1/rpc/account_deletion_request_found', body: { p_hash: `\\x${hash}` } })
  await assertRejects(() => supabaseDeletionReceiptLookup(env, fakeFetch(null)).requested(hash))
  await assertRejects(() => supabaseDeletionReceiptLookup(env, fakeFetch({}, 500)).requested(hash))
})

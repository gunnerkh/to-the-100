import { assertEquals, assertFalse } from '@std/assert'
import { appleClientSecret, isRetrySecretRequest, retrySecretHeader } from '../_shared/accountDeletion.ts'
import type { LogEvent } from '../_shared/http.ts'
import { watchedRequest } from '../_shared/watchedBody.ts'
import {
  type AccountDeletionStore,
  createDeleteAccountHandler,
  type DeleteAccountDeps,
  type DeletionRecord,
  type DeletionStep,
  DeletionStepError,
} from './handler.ts'

const userId = '11111111-1111-1111-1111-111111111111'
const retrySecret = 'retry-only-secret-for-tests-0123456789abcdef'

type Row = DeletionRecord & { errors: string[] }

const fakeStore = (options: { failStart?: boolean } = {}) => {
  const rows = new Map<string, Row>()
  const calls: string[] = []
  const receiptHashes: (string | null)[] = []
  const store: AccountDeletionStore = {
    start: async (id, appleRequired, receiptHash) => {
      calls.push('start')
      receiptHashes.push(receiptHash)
      if (options.failStart) throw new Error('database down')
      const row = rows.get(id) ?? { dataDeleted: false, revenuecatDeleted: false, appleRequired, appleRevoked: false, authDeleted: false, errors: [] }
      row.dataDeleted = true
      row.appleRequired ||= appleRequired
      rows.set(id, row)
      return { ...row }
    },
    step: async (id, step: DeletionStep, errorCode) => {
      const row = rows.get(id)
      if (!row) throw new Error('no row')
      if (errorCode) {
        row.errors.push(errorCode)
        return
      }
      if (step === 'revenuecat') row.revenuecatDeleted = true
      if (step === 'apple') row.appleRevoked = true
      if (step === 'auth') row.authDeleted = true
    },
    due: async () =>
      [...rows.entries()]
        .filter(([, row]) => !row.dataDeleted || !row.revenuecatDeleted || !row.authDeleted)
        .map(([id, row]) => ({ userId: id, dataDeleted: row.dataDeleted, revenuecatDeleted: row.revenuecatDeleted, authDeleted: row.authDeleted })),
  }
  return { store, rows, calls, receiptHashes }
}

const setup = (overrides: Partial<DeleteAccountDeps> = {}, storeOptions: { failStart?: boolean } = {}) => {
  const { store, rows, calls, receiptHashes } = fakeStore(storeOptions)
  const logs: LogEvent[] = []
  const outside: string[] = []
  const deps: DeleteAccountDeps = {
    lookUpSession: async (req) => {
      const header = req.headers.get('authorization')
      if (header === 'Bearer user-token') return { kind: 'user', user: { id: userId, email: null, createdAt: null, lastSignInAt: null, providers: [] } }
      if (header === 'Bearer deleted-user-token') return { kind: 'gone' }
      return { kind: 'invalid' }
    },
    isServiceRequest: (req) => req.headers.get('authorization') === 'Bearer service-key',
    isRetrySecretRequest: isRetrySecretRequest(retrySecret),
    store,
    revenueCat: { deleteSubscriber: async (id) => void outside.push(`revenuecat:${id}`) },
    apple: { revoke: async (code) => void outside.push(`apple:${code}`) },
    auth: { deleteUser: async (id) => void outside.push(`auth:${id}`) },
    log: (event) => logs.push(event),
    ...overrides,
  }
  return { handler: createDeleteAccountHandler(deps), rows, calls, logs, outside, receiptHashes }
}

const request = (body: unknown, token = 'user-token') =>
  new Request('http://localhost/delete-account', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })

Deno.test('deletes the data, the RevenueCat subscriber and the auth user, in that order', async () => {
  const { handler, rows, outside } = setup()
  const response = await handler(request({}))
  assertEquals(response.status, 200)
  assertEquals(await response.json(), { status: 'deleted', pending: [] })
  assertEquals(outside, [`revenuecat:${userId}`, `auth:${userId}`])
  assertEquals(rows.get(userId)?.authDeleted, true)
})

Deno.test('revokes the Apple token when the phone sends an authorization code', async () => {
  const { handler, outside, rows } = setup()
  const response = await handler(request({ appleAuthorizationCode: 'code-1' }))
  assertEquals(response.status, 200)
  assertEquals(outside, [`revenuecat:${userId}`, 'apple:code-1', `auth:${userId}`])
  assertEquals(rows.get(userId)?.appleRequired, true)
  assertEquals(rows.get(userId)?.appleRevoked, true)
})

Deno.test('answers deleted when an outside step fails; the failure is recorded for the retry job (E8)', async () => {
  const { handler, rows, logs } = setup({
    revenueCat: {
      deleteSubscriber: async () => {
        throw new DeletionStepError('revenuecat_http_500')
      },
    },
  })
  const response = await handler(request({}))
  assertEquals(await response.json(), { status: 'deleted', pending: ['revenuecat'] })
  assertEquals(rows.get(userId)?.errors, ['revenuecat_http_500'])
  assertEquals(rows.get(userId)?.authDeleted, true)
  assertEquals(JSON.stringify(logs).includes(userId), false)
})

Deno.test('an unconfigured RevenueCat or Apple stays pending with a code, never silently done', async () => {
  const { handler, rows } = setup({ revenueCat: null, apple: null })
  const response = await handler(request({ appleAuthorizationCode: 'code-1' }))
  assertEquals(await response.json(), { status: 'deleted', pending: ['revenuecat', 'apple'] })
  assertEquals(rows.get(userId)?.errors, ['revenuecat_not_configured', 'apple_not_configured'])
})

Deno.test('a thrown error that is not a step error is stored as a generic code, not its message', async () => {
  const { handler, rows } = setup({
    auth: {
      deleteUser: async () => {
        throw new Error('secret detail about a@example.test')
      },
    },
  })
  await handler(request({}))
  assertEquals(rows.get(userId)?.errors, ['auth_failed'])
})

Deno.test('answers 503 and touches nothing outside when the data deletion fails (the phone keeps its data)', async () => {
  const { handler, outside } = setup({}, { failStart: true })
  const response = await handler(request({}))
  assertEquals(response.status, 503)
  assertEquals(outside, [])
})

Deno.test('refuses a missing session, other fields, and non-POST requests', async () => {
  const { handler, calls } = setup()
  assertEquals((await handler(request({}, 'wrong'))).status, 401)
  assertEquals((await handler(request({ userId }))).status, 400)
  assertEquals((await handler(request({ appleAuthorizationCode: 7 }))).status, 400)
  assertEquals((await handler(new Request('http://localhost/delete-account'))).status, 405)
  assertEquals(calls, [])
})

Deno.test('a repeat request is idempotent: done steps are not run again', async () => {
  const { handler, outside } = setup()
  await handler(request({}))
  await handler(request({}))
  assertEquals(outside, [`revenuecat:${userId}`, `auth:${userId}`])
})

Deno.test('the retry job needs the service role and finishes pending steps (not Apple)', async () => {
  let failRevenueCat = true
  const { handler, outside } = setup({
    revenueCat: {
      deleteSubscriber: async (id) => {
        if (failRevenueCat) throw new DeletionStepError('revenuecat_http_503')
        outside.push(`revenuecat:${id}`)
      },
    },
  })
  await handler(request({ appleAuthorizationCode: 'code-1' }))
  assertEquals((await handler(request({ retryPending: true }))).status, 401)
  failRevenueCat = false
  const response = await handler(request({ retryPending: true }, 'service-key'))
  assertEquals(await response.json(), { status: 'ok', due: 1, finished: 1 })
  assertEquals(outside, ['apple:code-1', `auth:${userId}`, `revenuecat:${userId}`])
})

// RF-19 option 2 (Hirao): the hourly job sends a retry-only secret, with the public anon key for the gateway.
const retryRequest = (body: string, options: { secret?: string; token?: string; url?: string } = {}) =>
  new Request(options.url ?? 'http://localhost/delete-account', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${options.token ?? 'anon-key'}`,
      'content-type': 'application/json',
      ...(options.secret === undefined ? {} : { [retrySecretHeader]: options.secret }),
    },
    body,
  })

Deno.test('the retry-only secret with any body but {"retryPending": true} is 403 and runs nothing', async () => {
  const { handler, calls, outside } = setup()
  for (const body of [
    '{}',
    '{"retryPending": true, "appleAuthorizationCode": "x"}',
    '{"retryPending": "true"}',
    '{"retryPending": false}',
    '{"appleAuthorizationCode": "code-1"}',
    '{"receiptHash": "' + 'a'.repeat(64) + '"}',
    '[true]',
    'not json',
  ]) {
    assertEquals((await handler(retryRequest(body, { secret: retrySecret }))).status, 403, body)
  }
  // Not even next to a user's own session: the secret never turns a request into a deletion.
  assertEquals((await handler(retryRequest('{}', { secret: retrySecret, token: 'user-token' }))).status, 403)
  assertEquals(calls, [])
  assertEquals(outside, [])
})

Deno.test('the retry-only secret with {"retryPending": true} runs the retry', async () => {
  let failRevenueCat = true
  const { handler, outside } = setup({
    revenueCat: {
      deleteSubscriber: async (id) => {
        if (failRevenueCat) throw new DeletionStepError('revenuecat_http_503')
        outside.push(`revenuecat:${id}`)
      },
    },
  })
  await handler(request({}))
  failRevenueCat = false
  const response = await handler(retryRequest('{"retryPending": true}', { secret: retrySecret }))
  assertEquals(response.status, 200)
  assertEquals(await response.json(), { status: 'ok', due: 1, finished: 1 })
  assertEquals(outside, [`auth:${userId}`, `revenuecat:${userId}`])
})

Deno.test('a wrong, missing or query-string retry secret is 401, and the secret is never logged', async () => {
  const { handler, calls, logs } = setup()
  const retry = '{"retryPending": true}'
  assertEquals((await handler(retryRequest(retry, { secret: retrySecret.slice(0, -1) + 'x' }))).status, 401)
  assertEquals((await handler(retryRequest(retry))).status, 401)
  const inUrl = `http://localhost/delete-account?${retrySecretHeader}=${retrySecret}&secret=${retrySecret}`
  assertEquals((await handler(retryRequest(retry, { url: inUrl }))).status, 401)
  assertEquals(calls, [])
  await handler(retryRequest(retry, { secret: retrySecret }))
  assertEquals(JSON.stringify(logs).includes(retrySecret), false)
})

Deno.test('a rejected retry logs one neutral event (401 and 403), never a header value', async () => {
  const { handler, logs } = setup()
  const rejected = { event: 'account_deletion_retry', ok: false, code: 'retry_secret_rejected' }
  const wrongSecret = retrySecret.slice(0, -1) + 'x'
  assertEquals((await handler(retryRequest('{"retryPending": true}', { secret: wrongSecret }))).status, 401)
  assertEquals((await handler(retryRequest('{}', { secret: retrySecret }))).status, 403)
  assertEquals(logs, [rejected, rejected])
  const logged = JSON.stringify(logs)
  for (const value of [retrySecret, wrongSecret, 'anon-key']) assertEquals(logged.includes(value), false)
})

Deno.test('retry secret edge cases (Malik): whitespace, header case, Authorization, duplicate key', async () => {
  const { handler } = setup()
  assertEquals((await handler(retryRequest('\n  { "retryPending" :\n\ttrue }\n', { secret: retrySecret }))).status, 200,
    'whitespace and newlines in the body')
  const upperCase = new Request('http://localhost/delete-account', {
    method: 'POST',
    headers: { Authorization: 'Bearer anon-key', 'X-Account-Deletion-Retry-Secret': retrySecret },
    body: '{"retryPending": true}',
  })
  assertEquals((await handler(upperCase)).status, 200, 'header names are case-insensitive')
  assertEquals((await handler(retryRequest('{"retryPending": true}', { token: retrySecret }))).status, 401,
    'the secret as Authorization: Bearer is not accepted')
  // JSON.parse keeps the last duplicate key, so this is exactly {"retryPending": true}.
  assertEquals(
    (await handler(retryRequest('{"retryPending": false, "retryPending": true}', { secret: retrySecret }))).status, 200,
    'a duplicate key: the last value wins')
})

Deno.test('the service role key still works: the user path is unchanged and an operator can still retry by hand', async () => {
  const { handler, outside } = setup()
  assertEquals((await handler(request({}))).status, 200)
  assertEquals(outside, [`revenuecat:${userId}`, `auth:${userId}`])
  const response = await handler(request({ retryPending: true }, 'service-key'))
  assertEquals(response.status, 200)
  assertEquals(await response.json(), { status: 'ok', due: 0, finished: 0 })
})

Deno.test('a missing or short ACCOUNT_DELETION_RETRY_SECRET never matches', () => {
  const withHeader = (value: string) => retryRequest('{"retryPending": true}', { secret: value })
  assertEquals(isRetrySecretRequest(undefined)(withHeader('')), false)
  assertEquals(isRetrySecretRequest('')(withHeader('')), false)
  assertEquals(isRetrySecretRequest('short-secret')(withHeader('short-secret')), false)
  assertEquals(isRetrySecretRequest(retrySecret)(withHeader(retrySecret)), true)
})

Deno.test('the Apple client secret is an ES256 JWT with the right claims', async () => {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey))
  const pem = `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...pkcs8))}\n-----END PRIVATE KEY-----`
  const jwt = await appleClientSecret({ teamId: 'TEAM', clientId: 'app.example', keyId: 'KEY', privateKeyPem: pem }, new Date(1_000_000_000_000))
  const [header, payload, signature] = jwt.split('.')
  const decode = (part: string) => JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')))
  assertEquals(decode(header ?? ''), { alg: 'ES256', kid: 'KEY' })
  assertEquals(decode(payload ?? ''), { iss: 'TEAM', iat: 1_000_000_000, exp: 1_000_000_300, aud: 'https://appleid.apple.com', sub: 'app.example' })
  const raw = Uint8Array.from(atob((signature ?? '').replace(/-/g, '+').replace(/_/g, '/') + '=='.slice(0, (4 - ((signature ?? '').length % 4)) % 4)), (c) =>
    c.charCodeAt(0),
  )
  const valid = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, raw, new TextEncoder().encode(`${header}.${payload}`))
  assertEquals(valid, true)
})

Deno.test('an account already deleted (Auth: user_not_found) answers deleted and runs nothing, so Try again moves on', async () => {
  const { handler, calls, outside, logs } = setup()
  const response = await handler(request({}, 'deleted-user-token'))
  assertEquals(response.status, 200)
  assertEquals(await response.json(), { status: 'deleted', pending: [] })
  assertEquals(calls, [])
  assertEquals(outside, [])
  assertEquals(logs, [{ event: 'account_deletion_start', ok: true, code: 'already_deleted' }])
})

Deno.test('a second call after a completed deletion whose answer was lost still ends in deleted', async () => {
  let deleted = false
  const { handler } = setup({
    lookUpSession: async () =>
      deleted ? { kind: 'gone' } : { kind: 'user', user: { id: userId, email: null, createdAt: null, lastSignInAt: null, providers: [] } },
    auth: {
      deleteUser: async () => {
        deleted = true
      },
    },
  })
  assertEquals((await (await handler(request({}))).json()).status, 'deleted')
  // The phone never saw that answer (connection dropped) and taps Try again.
  const retry = await handler(request({}))
  assertEquals(retry.status, 200)
  assertEquals(await retry.json(), { status: 'deleted', pending: [] })
})

// Deletion receipt (architecture 5.4.1) -------------------------------------------------------------------------------------

const receiptHash = 'a1'.repeat(32)

Deno.test('a valid receiptHash reaches account_deletion_start with step 1', async () => {
  const { handler, receiptHashes } = setup()
  const response = await handler(request({ receiptHash }))
  assertEquals(response.status, 200)
  assertEquals(receiptHashes, [receiptHash])
})

Deno.test('an invalid receiptHash is 400 and nothing runs', async () => {
  for (const bad of ['A1'.repeat(32), 'a1'.repeat(31), 'a1'.repeat(33), 'zz'.repeat(32), 42, null, '']) {
    const { handler, calls, outside } = setup()
    const response = await handler(request({ receiptHash: bad }))
    assertEquals(response.status, 400)
    assertEquals((await response.json()).field, 'receiptHash')
    assertEquals(calls, [])
    assertEquals(outside, [])
  }
})

Deno.test('without a receiptHash (older phones) the start gets null, as before', async () => {
  const { handler, receiptHashes } = setup()
  assertEquals((await handler(request({ appleAuthorizationCode: 'code-1' }))).status, 200)
  assertEquals(receiptHashes, [null])
})

Deno.test('RF-65: no session and no retry secret is 401 before the body is read; a wrong secret logs one neutral event', async () => {
  const { handler, calls, logs, outside } = setup()
  const noSession = watchedRequest('http://localhost/delete-account', { authorization: 'Bearer wrong' })
  assertEquals((await handler(noSession.request)).status, 401)
  assertFalse(noSession.wasRead(), 'the body was read before the session was checked')
  assertEquals(logs, [])

  const wrongSecret = retrySecret.slice(0, -1) + 'x'
  const withWrongSecret = watchedRequest('http://localhost/delete-account', { authorization: 'Bearer anon-key', [retrySecretHeader]: wrongSecret })
  assertEquals((await handler(withWrongSecret.request)).status, 401)
  assertFalse(withWrongSecret.wasRead(), 'the body was read before the retry secret was checked')
  assertEquals(logs, [{ event: 'account_deletion_retry', ok: false, code: 'retry_secret_rejected' }])
  assertEquals(JSON.stringify(logs).includes(wrongSecret), false)

  // Authenticated callers still have their body read (and an endless one is refused as too large).
  const authedHeaders: Record<string, string>[] = [{ authorization: 'Bearer user-token' }, { authorization: 'Bearer service-key' }, { [retrySecretHeader]: retrySecret }]
  for (const headers of authedHeaders) {
    const authed = watchedRequest('http://localhost/delete-account', headers)
    assertEquals((await handler(authed.request)).status, 413)
    assertEquals(authed.wasRead(), true)
  }
  assertEquals(calls, [])
  assertEquals(outside, [])
})

import { assertEquals, assertFalse, assertStringIncludes } from '@std/assert'
import type { LogEvent } from '../_shared/http.ts'
import { lookUpSessionWithSupabase, type SessionLookup, supabaseExportStore } from '../_shared/supabaseRest.ts'
import { createExportDataHandler, type ExportDataDeps, exportFileName } from './handler.ts'
import { watchedRequest } from '../_shared/watchedBody.ts'

const userId = '11111111-1111-1111-1111-111111111111'

const user: SessionLookup = {
  kind: 'user',
  user: { id: userId, email: 'a@example.test', createdAt: '2026-11-28T10:00:00Z', lastSignInAt: '2026-12-01T08:00:00Z', providers: ['apple'] },
}

const document = {
  format: 'tothe100-server-export',
  formatVersion: 1,
  exportedAt: '2026-12-01T09:00:00.123+00:00',
  userId,
  healthErase: { erasedAt: null },
  tables: { checkins: [{ id: 'c1', user_id: userId, day: '2026-11-30', mood: 4 }], consents: [] },
}

const setup = (overrides: Partial<ExportDataDeps> = {}) => {
  const logs: LogEvent[] = []
  const exported: string[] = []
  const deps: ExportDataDeps = {
    lookUpSession: async (req) => (req.headers.get('authorization') === 'Bearer user-token' ? user : { kind: 'invalid' }),
    store: {
      exportDocument: async (id) => {
        exported.push(id)
        return structuredClone(document)
      },
    },
    log: (event) => logs.push(event),
    ...overrides,
  }
  return { handler: createExportDataHandler(deps), logs, exported }
}

const request = (body: string | null = '{}', token = 'user-token', method = 'POST') =>
  new Request('http://localhost/export-data', { method, headers: { authorization: `Bearer ${token}` }, body })

Deno.test("answers the user's document with the account section, as a dated JSON file", async () => {
  const { handler, exported } = setup()
  const response = await handler(request())
  assertEquals(response.status, 200)
  assertEquals(response.headers.get('content-type'), 'application/json; charset=utf-8')
  assertEquals(response.headers.get('cache-control'), 'no-store')
  assertEquals(response.headers.get('content-disposition'), 'attachment; filename="tothe100-server-export-2026-12-01.json"')
  const { tables, ...header } = document
  assertEquals(await response.json(), {
    ...header,
    account: { email: 'a@example.test', createdAt: '2026-11-28T10:00:00Z', lastSignInAt: '2026-12-01T08:00:00Z', providers: ['apple'] },
    tables,
  })
  assertEquals(exported, [userId])
})

Deno.test('exports only for the user of the session token, never a user named in the body', async () => {
  const { handler, exported } = setup()
  assertEquals((await handler(request(JSON.stringify({ userId: '22222222-2222-2222-2222-222222222222' })))).status, 400)
  assertEquals(exported, [])
})

Deno.test('an empty body is accepted like {}', async () => {
  const { handler } = setup()
  assertEquals((await handler(request(null))).status, 200)
})

Deno.test('refuses other methods, large bodies and requests without a valid session', async () => {
  const { handler, exported } = setup()
  assertEquals((await handler(request(null, 'user-token', 'GET'))).status, 405)
  assertEquals((await handler(request(`{"x":"${'a'.repeat(2000)}"}`))).status, 413)
  assertEquals((await handler(request('{}', 'wrong'))).status, 401)
  assertEquals(exported, [])
})

Deno.test('a deleted account gets nothing (401)', async () => {
  const { handler, exported } = setup({ lookUpSession: async () => ({ kind: 'gone' }) })
  assertEquals((await handler(request())).status, 401)
  assertEquals(exported, [])
})

Deno.test('a database failure or a document for another user answers 503, and logs carry no content', async () => {
  const failing = setup({ store: { exportDocument: async () => Promise.reject(new Error('down')) } })
  assertEquals((await failing.handler(request())).status, 503)
  assertEquals(failing.logs, [{ event: 'export_data', ok: false, code: 'store_failed' }])

  const wrong = setup({ store: { exportDocument: async () => ({ ...document, userId: 'someone-else' }) } })
  assertEquals((await wrong.handler(request())).status, 503)
})

Deno.test('the success log has counts only', async () => {
  const { handler, logs } = setup()
  await handler(request())
  assertEquals(logs.length, 1)
  assertEquals(Object.keys(logs[0] ?? {}).sort(), ['bytes', 'event', 'ok', 'tables'])
  assertEquals(logs[0]?.tables, 2)
})

Deno.test('exportFileName uses the UTC day of the export time', () => {
  assertEquals(exportFileName('2026-12-01T23:59:59+00:00'), 'tothe100-server-export-2026-12-01.json')
  assertEquals(exportFileName(null), 'tothe100-server-export-undated.json')
})

// _shared/supabaseRest.ts -----------------------------------------------------------------------------------------------

const env = { url: 'https://project.example', publishableKey: 'anon-key', secretKey: 'service-key' }

const fakeFetch = (status: number, body: unknown, seen: Request[] = []): typeof fetch =>
  (async (input: RequestInfo | URL, init?: RequestInit) => {
    seen.push(new Request(input, init))
    return new Response(JSON.stringify(body), { status })
  }) as typeof fetch

const withToken = new Request('http://localhost/x', { headers: { authorization: 'Bearer user-token' } })

Deno.test('lookUpSession: a user, with sorted unique providers and no other fields', async () => {
  const seen: Request[] = []
  const lookup = lookUpSessionWithSupabase(
    env,
    fakeFetch(
      200,
      {
        id: userId,
        email: 'a@example.test',
        created_at: '2026-11-28T10:00:00Z',
        last_sign_in_at: null,
        app_metadata: { secret: 'x' },
        identities: [{ provider: 'email', id: 'i1' }, { provider: 'apple' }, { provider: 'apple' }, { provider: 'Bad Name' }],
      },
      seen,
    ),
  )
  assertEquals(await lookup(withToken), {
    kind: 'user',
    user: { id: userId, email: 'a@example.test', createdAt: '2026-11-28T10:00:00Z', lastSignInAt: null, providers: ['apple', 'email'] },
  })
  assertEquals(seen[0]?.url, 'https://project.example/auth/v1/user')
  assertEquals(seen[0]?.headers.get('authorization'), 'Bearer user-token')
})

Deno.test('lookUpSession: Auth saying user_not_found means the account is gone; other refusals are invalid', async () => {
  assertEquals(await lookUpSessionWithSupabase(env, fakeFetch(403, { error_code: 'user_not_found' }))(withToken), { kind: 'gone' })
  assertEquals(await lookUpSessionWithSupabase(env, fakeFetch(404, { error_code: 'user_not_found' }))(withToken), { kind: 'gone' })
  assertEquals(await lookUpSessionWithSupabase(env, fakeFetch(403, { error_code: 'bad_jwt' }))(withToken), { kind: 'invalid' })
  assertEquals(await lookUpSessionWithSupabase(env, fakeFetch(401, {}))(withToken), { kind: 'invalid' })
  assertEquals(await lookUpSessionWithSupabase(env, fakeFetch(500, { error_code: 'user_not_found' }))(withToken), { kind: 'invalid' })
  const offline = (async () => Promise.reject(new TypeError('network'))) as typeof fetch
  assertEquals(await lookUpSessionWithSupabase(env, offline)(withToken), { kind: 'invalid' })
  assertEquals(await lookUpSessionWithSupabase(env, fakeFetch(200, {}))(new Request('http://localhost/x')), { kind: 'invalid' })
})

Deno.test('supabaseExportStore calls export_data_document with the service role', async () => {
  const seen: Request[] = []
  const store = supabaseExportStore(env, fakeFetch(200, document, seen))
  assertEquals(await store.exportDocument(userId), document)
  assertEquals(seen[0]?.url, 'https://project.example/rest/v1/rpc/export_data_document')
  assertEquals(seen[0]?.headers.get('apikey'), 'service-key')
  assertEquals(await seen[0]?.json(), { p_user_id: userId })
})

Deno.test('supabaseExportStore throws on an HTTP error or a non-object answer, with the status only', async () => {
  const error = await supabaseExportStore(env, fakeFetch(500, { message: 'secret detail' }))
    .exportDocument(userId)
    .catch((caught: Error) => caught.message)
  assertStringIncludes(String(error), 'HTTP 500')
  assertEquals(String(error).includes('secret'), false)
  const nullAnswer = await supabaseExportStore(env, fakeFetch(200, null)).exportDocument(userId).then(
    () => 'resolved',
    () => 'rejected',
  )
  assertEquals(nullAnswer, 'rejected')
})

Deno.test('RF-65: an invalid or deleted session is 401 before the body is read', async () => {
  for (const lookUpSession of [async (): Promise<SessionLookup> => ({ kind: 'invalid' }), async (): Promise<SessionLookup> => ({ kind: 'gone' })]) {
    const { handler, exported } = setup({ lookUpSession })
    const { request: req, wasRead } = watchedRequest('http://localhost/export-data', { authorization: 'Bearer wrong' })
    assertEquals((await handler(req)).status, 401)
    assertFalse(wasRead(), 'the body was read before the session was checked')
    assertEquals(exported, [])
  }
})

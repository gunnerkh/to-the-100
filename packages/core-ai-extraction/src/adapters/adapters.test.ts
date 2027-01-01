import { describe, expect, it } from 'vitest'
import { buildVendorCall } from '../prompts.ts'
import { parseExtractRequest } from '../input.ts'
import { createFakeAdapter } from './fake.ts'
import { parseServiceAccountKey, serviceAccountTokenSource, signServiceAccountJwt } from './googleAuth.ts'
import { selectVendor } from './registry.ts'
import { VendorError } from './types.ts'
import { buildVertexRequestBody, createVertexGeminiAdapter, toVertexSchema, vertexAdapterFromEnv, vertexEndpoint } from './vertexGemini.ts'

const photoCall = () => {
  const parsed = parseExtractRequest({ kind: 'meal_photo', timeZone: 'Europe/Berlin', locale: 'en', image: { mimeType: 'image/jpeg', data: 'AAAA' } })
  if (!parsed.ok) throw new Error('request should parse')
  return buildVendorCall(parsed.value)
}

const toPem = (der: ArrayBuffer): string => {
  let binary = ''
  for (const byte of new Uint8Array(der)) binary += String.fromCharCode(byte)
  return `-----BEGIN PRIVATE KEY-----\n${btoa(binary)}\n-----END PRIVATE KEY-----\n`
}

const testKey = async () => {
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  )
  const pkcs8 = await crypto.subtle.exportKey('pkcs8', pair.privateKey)
  return { pair, key: { client_email: 'eval@test-project.iam.gserviceaccount.com', private_key: toPem(pkcs8) } }
}

describe('fake adapter', () => {
  it('records calls and answers from the script', async () => {
    const adapter = createFakeAdapter(() => ({ raw: '{"imageKind":"notFood","items":[]}' }))
    const reply = await adapter.generate(photoCall(), new AbortController().signal)
    expect(reply.raw).toContain('notFood')
    expect(reply.usage.images).toBe(1)
    expect(adapter.calls).toHaveLength(1)
  })

  it('fails or hangs until aborted when told to', async () => {
    await expect(createFakeAdapter(() => ({ error: 'vendor' })).generate(photoCall(), new AbortController().signal)).rejects.toBeInstanceOf(VendorError)
    const controller = new AbortController()
    const pending = createFakeAdapter(() => ({ error: 'hang' })).generate(photoCall(), controller.signal)
    controller.abort()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  })
})

describe('Vertex Gemini adapter', () => {
  it('converts the schema to the Vertex subset', () => {
    const schema = toVertexSchema(photoCall().responseSchema)
    expect(schema.type).toBe('OBJECT')
    const items = (schema.properties as Record<string, { items: { properties: Record<string, Record<string, unknown>> } }>).items
    expect(items?.items.properties.drink).toMatchObject({ type: 'OBJECT', nullable: true })
    expect(items?.items.properties.drink?.additionalProperties).toBeUndefined()
    expect(JSON.stringify(schema)).not.toContain('"null"')
  })

  it('calls the regional endpoint with the photo inline and nothing else', async () => {
    const requests: { url: string; body: string; auth: string | null }[] = []
    const fetchImpl: typeof fetch = async (input, init) => {
      requests.push({ url: String(input), body: String(init?.body), auth: new Headers(init?.headers).get('authorization') })
      return new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"imageKind":"notFood","items":[]}' }] } }], usageMetadata: { promptTokenCount: 300, candidatesTokenCount: 20 } }),
        { status: 200 },
      )
    }
    const adapter = createVertexGeminiAdapter({ projectId: 'tothe100-eval', region: 'europe-west3', model: 'gemini-test', tokenSource: async () => 'token-1', fetchImpl })
    const reply = await adapter.generate(photoCall(), new AbortController().signal)
    expect(reply.usage).toEqual({ inputTokens: 300, outputTokens: 20, images: 1 })
    expect(requests[0]?.url).toBe(vertexEndpoint({ projectId: 'tothe100-eval', region: 'europe-west3', model: 'gemini-test' }))
    expect(requests[0]?.url.startsWith('https://europe-west3-aiplatform.googleapis.com/')).toBe(true)
    expect(requests[0]?.auth).toBe('Bearer token-1')
    expect(JSON.parse(requests[0]?.body ?? '{}')).toEqual(buildVertexRequestBody(photoCall()))
  })

  // RF-298: EU only. Tokyo, London and Zurich are regional too, but outside the EU.
  it.each(['asia-northeast1', 'us-central1', 'europe-west2', 'europe-west6', 'global', ''])('refuses the region %j', (region) => {
    expect(() => createVertexGeminiAdapter({ projectId: 'tothe100-eval', region, model: 'm', tokenSource: async () => 't' })).toThrow(/not an allowed EU region/)
  })

  it('hides vendor error bodies', async () => {
    const fetchImpl: typeof fetch = async () => new Response('{"error":"your photo of soup..."}', { status: 429 })
    const adapter = createVertexGeminiAdapter({ projectId: 'tothe100-eval', region: 'europe-west4', model: 'm', tokenSource: async () => 't', fetchImpl })
    const error = await adapter.generate(photoCall(), new AbortController().signal).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(VendorError)
    expect((error as VendorError).status).toBe(429)
    expect((error as VendorError).message).not.toContain('soup')
  })

  it('signs a service-account JWT that verifies and caches the token', async () => {
    const { pair, key } = await testKey()
    const jwt = await signServiceAccountJwt(key, 1_800_000_000)
    const [header, claims, signature] = jwt.split('.')
    const fromBase64Url = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0))
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', pair.publicKey, fromBase64Url(signature ?? ''), new TextEncoder().encode(`${header}.${claims}`))
    expect(valid).toBe(true)
    expect(JSON.parse(new TextDecoder().decode(fromBase64Url(claims ?? '')))).toMatchObject({ iss: key.client_email, aud: 'https://oauth2.googleapis.com/token' })

    let tokenCalls = 0
    const fetchImpl: typeof fetch = async () => {
      tokenCalls += 1
      return new Response(JSON.stringify({ access_token: `t${tokenCalls}`, expires_in: 3600 }), { status: 200 })
    }
    const source = serviceAccountTokenSource(parseServiceAccountKey(JSON.stringify(key)), fetchImpl, () => 1_800_000_000_000)
    expect(await source()).toBe('t1')
    expect(await source()).toBe('t1')
    expect(tokenCalls).toBe(1)
  })

  it('lists missing settings instead of guessing', () => {
    expect(vertexAdapterFromEnv(() => undefined)).toEqual({
      ok: false,
      missing: ['GOOGLE_VERTEX_PROJECT_ID', 'GOOGLE_VERTEX_SERVICE_ACCOUNT_JSON (or GOOGLE_VERTEX_ACCESS_TOKEN)'],
    })
    expect(() => parseServiceAccountKey('{"client_email":"x"}')).toThrow()
  })
})

describe('selectVendor', () => {
  const env = (values: Record<string, string>) => (name: string) => values[name]

  it('needs AI_VENDOR and allows the fake only locally', () => {
    expect(selectVendor(env({}))).toMatchObject({ ok: false, problem: 'notConfigured' })
    expect(selectVendor(env({ AI_VENDOR: 'fake' }))).toMatchObject({ ok: false, problem: 'fakeNotAllowed' })
    expect(selectVendor(env({ AI_VENDOR: 'fake', AI_ALLOW_FAKE_VENDOR: '1' }))).toMatchObject({ ok: true })
    expect(selectVendor(env({ AI_VENDOR: 'openai-us' }))).toMatchObject({ ok: false, problem: 'unknownVendor' })
  })

  it('refuses a real vendor until compliance is verified', () => {
    const vertex = env({ AI_VENDOR: 'google-vertex-eu', GOOGLE_VERTEX_PROJECT_ID: 'tothe100-eval', GOOGLE_VERTEX_ACCESS_TOKEN: 't' })
    expect(selectVendor(vertex)).toMatchObject({ ok: false, problem: 'complianceNotVerified' })
    const verified = { euOrJapanProcessing: 'verified', zeroRetention: 'verified', noTrainingOnInputs: 'verified', dpaSigned: 'verified' } as const
    expect(selectVendor(vertex, { compliance: { 'google-vertex-eu': verified } })).toMatchObject({ ok: true })
  })
})

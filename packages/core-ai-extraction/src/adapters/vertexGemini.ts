import type { VendorCall } from '../prompts.ts'
import { parseServiceAccountKey, serviceAccountTokenSource, staticTokenSource, type TokenSource } from './googleAuth.ts'
import { VendorError, type VendorAdapter, type VendorReply } from './types.ts'

/**
 * Google Gemini on Vertex AI, pinned to a regional EU (or Tokyo) endpoint. Chosen as the first
 * real adapter from the shortlist (architecture 7, Hirao's tech-lead review: "Gemini Flash on
 * Vertex EU") because it takes photos, audio and text in one call and enforces a response
 * schema. It is not the vendor decision: that follows the accuracy and cost spike.
 *
 * Zero retention on Vertex is a project setting, not a request flag: the founder must turn off
 * data caching and get the abuse-monitoring logging exemption before real user data is sent
 * (see the README "Connect a real vendor").
 */

export const vertexAdapterId = 'google-vertex-eu'

/** Regional endpoints only; "global" and US regions are refused so data stays in the EU or Japan. */
export const allowedVertexRegions = [
  'europe-west1',
  'europe-west3',
  'europe-west4',
  'europe-west8',
  'europe-west9',
  'europe-north1',
  'europe-southwest1',
  'europe-central2',
  'asia-northeast1',
] as const

export const defaultVertexRegion = 'europe-west3'
/** Check the current model name on the Vertex model page before the run; it is a setting. */
export const defaultVertexModel = 'gemini-2.5-flash'

export type VertexConfig = {
  projectId: string
  region: string
  model: string
  tokenSource: TokenSource
  fetchImpl?: typeof fetch
}

type JsonSchema = Record<string, unknown>

const vertexTypeNames: Record<string, string> = {
  object: 'OBJECT',
  array: 'ARRAY',
  string: 'STRING',
  integer: 'INTEGER',
  number: 'NUMBER',
  boolean: 'BOOLEAN',
}

/**
 * Converts our portable JSON Schema to the OpenAPI subset Vertex accepts for responseSchema:
 * upper-case types, `nullable` instead of type unions with null, string enums only, and no
 * additionalProperties, maxLength, pattern or exclusive bounds. The server-side validator still
 * enforces everything that is dropped here.
 */
export const toVertexSchema = (schema: JsonSchema): JsonSchema => {
  const result: JsonSchema = {}
  const types = Array.isArray(schema.type) ? schema.type : [schema.type]
  const nonNullTypes = types.filter((type) => type !== 'null')
  const [mainType] = nonNullTypes
  if (typeof mainType === 'string') result.type = vertexTypeNames[mainType] ?? mainType.toUpperCase()
  if (nonNullTypes.length < types.length) result.nullable = true
  if (Array.isArray(schema.enum) && mainType === 'string') result.enum = schema.enum.filter((value) => typeof value === 'string')
  if (typeof schema.minimum === 'number') result.minimum = schema.minimum
  if (typeof schema.maximum === 'number') result.maximum = schema.maximum
  if (typeof schema.maxItems === 'number') result.maxItems = schema.maxItems
  if (Array.isArray(schema.required)) result.required = schema.required
  if (schema.items && typeof schema.items === 'object') result.items = toVertexSchema(schema.items as JsonSchema)
  if (schema.properties && typeof schema.properties === 'object') {
    const properties = Object.entries(schema.properties as Record<string, JsonSchema>)
    result.properties = Object.fromEntries(properties.map(([key, value]) => [key, toVertexSchema(value)]))
    result.propertyOrdering = properties.map(([key]) => key)
  }
  return result
}

export const buildVertexRequestBody = (call: VendorCall): Record<string, unknown> => {
  const parts: Record<string, unknown>[] = [{ text: call.userText }]
  if (call.media) parts.push({ inlineData: { mimeType: call.media.mimeType, data: call.media.base64 } })
  return {
    systemInstruction: { parts: [{ text: call.systemPrompt }] },
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature: 0,
      candidateCount: 1,
      maxOutputTokens: 2048,
      responseMimeType: 'application/json',
      responseSchema: toVertexSchema(call.responseSchema),
    },
  }
}

export const vertexEndpoint = (config: Pick<VertexConfig, 'projectId' | 'region' | 'model'>): string =>
  `https://${config.region}-aiplatform.googleapis.com/v1/projects/${encodeURIComponent(config.projectId)}` +
  `/locations/${config.region}/publishers/google/models/${encodeURIComponent(config.model)}:generateContent`

type VertexResponse = {
  candidates?: { content?: { parts?: { text?: unknown }[] }; finishReason?: unknown }[]
  usageMetadata?: { promptTokenCount?: unknown; candidatesTokenCount?: unknown }
}

const asCount = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0)

export const createVertexGeminiAdapter = (config: VertexConfig): VendorAdapter => {
  if (!(allowedVertexRegions as readonly string[]).includes(config.region)) {
    throw new Error(`Vertex region "${config.region}" is not an allowed EU or Japan region`)
  }
  if (!/^[a-z][a-z0-9-]{4,29}$/.test(config.projectId)) throw new Error('GOOGLE_VERTEX_PROJECT_ID is not a valid project id')
  const fetchImpl = config.fetchImpl ?? fetch
  const url = vertexEndpoint(config)

  return {
    id: vertexAdapterId,
    model: config.model,
    region: config.region,
    isFake: false,
    generate: async (call: VendorCall, signal: AbortSignal): Promise<VendorReply> => {
      const token = await config.tokenSource()
      const response = await fetchImpl(url, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(buildVertexRequestBody(call)),
        signal,
      })
      if (!response.ok) {
        // The body may echo the request; it is dropped, never logged.
        await response.body?.cancel()
        throw new VendorError('Vertex AI returned an error', response.status)
      }
      const body = (await response.json()) as VertexResponse
      const candidate = body.candidates?.[0]
      const text = candidate?.content?.parts?.map((part) => (typeof part.text === 'string' ? part.text : '')).join('') ?? ''
      if (text.length === 0) throw new VendorError('Vertex AI returned no text')
      return {
        raw: text,
        usage: {
          inputTokens: asCount(body.usageMetadata?.promptTokenCount),
          outputTokens: asCount(body.usageMetadata?.candidatesTokenCount),
          images: call.media?.mimeType.startsWith('image/') ? 1 : 0,
          audioClips: call.media?.mimeType.startsWith('audio/') ? 1 : 0,
        },
      }
    },
  }
}

/** Environment variable names. Values live only in Supabase secrets or a local, git-ignored .env. */
export const vertexEnvVars = {
  projectId: 'GOOGLE_VERTEX_PROJECT_ID',
  region: 'GOOGLE_VERTEX_REGION',
  model: 'GOOGLE_VERTEX_MODEL',
  serviceAccountJson: 'GOOGLE_VERTEX_SERVICE_ACCOUNT_JSON',
  accessToken: 'GOOGLE_VERTEX_ACCESS_TOKEN',
} as const

export type EnvReader = (name: string) => string | undefined

/** Builds the adapter from environment variables; lists what is missing instead of guessing. */
export const vertexAdapterFromEnv = (
  env: EnvReader,
  fetchImpl: typeof fetch = fetch,
): { ok: true; adapter: VendorAdapter } | { ok: false; missing: string[] } => {
  const value = (name: string): string | undefined => {
    const text = env(name)?.trim()
    return text ? text : undefined
  }
  const projectId = value(vertexEnvVars.projectId)
  const keyJson = value(vertexEnvVars.serviceAccountJson)
  const accessToken = value(vertexEnvVars.accessToken)
  const missing: string[] = []
  if (!projectId) missing.push(vertexEnvVars.projectId)
  if (!keyJson && !accessToken) missing.push(`${vertexEnvVars.serviceAccountJson} (or ${vertexEnvVars.accessToken})`)
  if (!projectId || (!keyJson && !accessToken)) return { ok: false, missing }
  const tokenSource = keyJson ? serviceAccountTokenSource(parseServiceAccountKey(keyJson), fetchImpl) : staticTokenSource(accessToken ?? '')
  return {
    ok: true,
    adapter: createVertexGeminiAdapter({
      projectId,
      region: value(vertexEnvVars.region) ?? defaultVertexRegion,
      model: value(vertexEnvVars.model) ?? defaultVertexModel,
      tokenSource,
      fetchImpl,
    }),
  }
}

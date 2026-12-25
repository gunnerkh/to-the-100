import { appVariants, builtInErrorNames, bundleNames, maxFrames, reportedStorageCodes } from './consts'
import type { CrashAppInfo, CrashEvent, CrashPhoneInfo } from './types'

type Fields = Record<string, unknown>

const fieldsOf = (value: unknown): Fields => (typeof value === 'object' && value !== null ? (value as Fields) : {})
const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const matching = (value: unknown, pattern: RegExp): string | undefined =>
  typeof value === 'string' && pattern.test(value) ? value : undefined
const oneOf = (value: unknown, allowed: readonly string[]): string | undefined => allowed.find((item) => item === value)
const positive = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined

const versionPattern = /^[\w.+-]{1,40}$/
const functionPattern = /^(?:async |new |get |set )?[\w$.<>?]{1,100}$/
const debugIdPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const eventIdPattern = /^[0-9a-f]{32}$/
const sdkNamePattern = /^sentry\.javascript\.[a-z-]{1,40}$/

/**
 * A new event with only the listed fields, each checked for its form, or null when a needed one is missing. Used twice:
 * when the event is built, and again on what is about to be sent.
 */
export const onlyListedFields = (value: unknown): CrashEvent | null => {
  const event = fieldsOf(value)
  const eventId = matching(event.event_id, eventIdPattern)
  const timestamp = typeof event.timestamp === 'number' && Number.isFinite(event.timestamp) ? event.timestamp : undefined
  const release = matching(event.release, versionPattern)
  const os = fieldsOf(fieldsOf(event.contexts).os)
  const system = os.name === 'iOS' || os.name === 'Android' ? os.name : undefined
  const [first] = listOf(fieldsOf(event.exception).values)
  const exception = fieldsOf(first)
  const type = oneOf(exception.type, builtInErrorNames)
  if (!eventId || !timestamp || !release || !system || !type) return null

  const frames = listOf(fieldsOf(exception.stacktrace).frames).flatMap((entry) => {
    const frame = fieldsOf(entry)
    const lineno = positive(frame.lineno)
    const colno = positive(frame.colno)
    if (lineno === undefined || colno === undefined) return []
    return [{ function: matching(frame.function, functionPattern), filename: bundleNames[system], lineno, colno }]
  })
  const debugIds = listOf(fieldsOf(event.debug_meta).images).flatMap((image) => matching(fieldsOf(image).debug_id, debugIdPattern) ?? [])
  const storageCode = oneOf(fieldsOf(event.tags).storage_code, reportedStorageCodes)
  const sdkName = matching(fieldsOf(event.sdk).name, sdkNamePattern)
  const sdkVersion = matching(fieldsOf(event.sdk).version, versionPattern)
  return {
    event_id: eventId,
    timestamp,
    platform: 'javascript',
    release,
    dist: matching(event.dist, versionPattern),
    environment: oneOf(event.environment, appVariants),
    contexts: { os: { name: system, version: matching(os.version, versionPattern) } },
    tags: storageCode ? { storage_code: storageCode } : undefined,
    exception: { values: [{ type, stacktrace: frames.length > 0 ? { frames } : undefined }] },
    debug_meta:
      debugIds.length > 0
        ? { images: [...new Set(debugIds)].map((id) => ({ type: 'sourcemap', code_file: bundleNames[system], debug_id: id })) }
        : undefined,
    sdk: sdkName && sdkVersion ? { name: sdkName, version: sdkVersion, settings: { infer_ip: 'never' } } : undefined,
  }
}

/**
 * The lines of a stack under its header. The header repeats the error's message, which can itself look like stack lines,
 * so without a header that ends exactly where the message does, there are no lines at all.
 */
const linesUnderMessage = ({ stack, message }: Error): string[] => {
  if (typeof stack !== 'string' || typeof message !== 'string') return []
  const start = stack.indexOf(message)
  if (start < 0 || !/^[\w$.]*(?:: )?$/.test(stack.slice(0, start))) return []
  const rest = message === '' ? stack.replace(/^[\w$.]*(?:: ?)?/, '') : stack.slice(start + message.length)
  return rest.startsWith('\n') ? rest.split('\n').slice(1) : []
}

const framePattern = /^ *at (?:([^()]{1,200}) \()?(address at )?([^()]{1,1000}):(\d{1,10}):(\d{1,10})\)?$/

/** Newest call last, as Sentry wants it. */
const framesOf = (error: Error) =>
  linesUnderMessage(error)
    .flatMap((line) => {
      const [, name, isBytecode, file = '', lineno, colno] = framePattern.exec(line) ?? []
      if (!lineno || !colno || file.endsWith('InternalBytecode.js')) return []
      // Hermes counts bytecode columns from 0, source maps from 1.
      return [{ function: name, lineno: Number(lineno), colno: Number(colno) + (isBytecode ? 1 : 0) }]
    })
    .slice(0, maxFrames)
    .reverse()

export type CrashEventInput = {
  error: unknown
  /** Sentry's own event: only its random number, time and source-map IDs are read. */
  sentryEvent: unknown
  app: CrashAppInfo
  phone: CrashPhoneInfo
}

/** Builds the report from the listed facts. Never copies the event Sentry made, or the error's message, cause or fields. */
export const buildCrashEvent = ({ error, sentryEvent, app, phone }: CrashEventInput): CrashEvent | null => {
  const { event_id, timestamp, debug_meta } = fieldsOf(sentryEvent)
  const isError = error instanceof Error
  return onlyListedFields({
    event_id,
    timestamp,
    debug_meta,
    release: app.version,
    dist: app.build,
    environment: app.variant,
    contexts: { os: { name: phone.system, version: phone.version } },
    tags: isError && error.name === 'StorageError' ? { storage_code: fieldsOf(error).code } : undefined,
    exception: {
      values: [{ type: (isError && oneOf(error.name, builtInErrorNames)) || 'Error', stacktrace: { frames: isError ? framesOf(error) : [] } }],
    },
  })
}

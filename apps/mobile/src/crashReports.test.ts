import { createCrashReports, reportedStorageCodes, type PostReport } from '@tothe100/platform-crash-reports'
import { StorageError, type SecureKeyStore, type StorageErrorCode } from '@tothe100/platform-storage'
import { crashReportsKey, createCrashChoice } from './crashReportServices'
import { documentUri, phoneFiles } from './fileSystemTestHarness'

// RF-196 (architecture 11.2) with the installed Sentry and a post that sends nothing. The rules without Sentry are tested
// in packages/platform-crash-reports.

const mark = 'SECRET'
const inventedDsn = 'https://0123456789abcdef0123456789abcdef@o0.ingest.de.sentry.io/1'
const installMark = `${documentUri}crash-reports-on`
const yes = { isYes: async () => true, saveYes: async () => undefined, clear: async () => undefined }

type FatalHandler = (error: unknown, isFatal?: boolean) => unknown
type RejectionTracking = { onUnhandled: (id: number, error: unknown) => void }
type PhoneGlobals = {
  __DEV__: boolean
  ErrorUtils: { getGlobalHandler: () => FatalHandler; setGlobalHandler: (handler: FatalHandler) => void }
  HermesInternal?: { hasPromise: () => boolean; enablePromiseRejectionTracker: (options: RejectionTracking) => void }
}
const phone = globalThis as unknown as PhoneGlobals
const phoneAtStart = { isDev: phone.__DEV__, errorUtils: phone.ErrorUtils }
let rejections: RejectionTracking | null = null

const reactNativeHandler = jest.fn<void, [unknown, boolean?]>()
let handler: FatalHandler = reactNativeHandler
const post = jest.fn<ReturnType<PostReport>, Parameters<PostReport>>()
const networkCall = jest.fn(async () => {
  throw new Error('no network in tests')
})
const realFetch = globalThis.fetch

const open = () =>
  createCrashReports({
    dsn: inventedDsn,
    isReleaseBuild: true,
    app: { version: '1.2.0', build: '42', variant: 'preview' },
    phone: { system: 'Android', version: '16' },
    choice: yes,
    post,
    // Jest can't run the package's own `import()`. This is the same installed copy.
    loadSdk: async () => jest.requireActual('../../../packages/platform-crash-reports/node_modules/@sentry/react-native'),
  })
let crashReports: ReturnType<typeof open>

const sentReports = () => post.mock.calls.map(([, { body }]) => body)
const nextTurns = () => new Promise((resolve) => setTimeout(resolve, 20))
// Sentry gives the report 2 seconds before it passes the error on.
const reactNativeHandled = async () => {
  for (let waited = 0; reactNativeHandler.mock.calls.length === 0 && waited < 6000; waited += 20) await nextTurns()
  return reactNativeHandler.mock.calls
}

// Marked values in every place an error has.
const markedError = (error: Error = new TypeError(`mood ${mark}`)) =>
  Object.assign(error, { code: mark, cause: new Error(mark), day: mark, answers: { mark }, componentStack: `\n    at ${mark} (${mark}.js:1:1)`, toJSON: () => mark })

beforeAll(async () => {
  phone.__DEV__ = false
  phone.ErrorUtils = { getGlobalHandler: () => handler, setGlobalHandler: (next) => void (handler = next) }
  // As on a phone, where the app runs on Hermes. Without it Sentry replaces the global Promise.
  phone.HermesInternal = { hasPromise: () => true, enablePromiseRejectionTracker: (options) => void (rejections = options) }
  globalThis.fetch = networkCall
  crashReports = open()
  await crashReports.start()
})
afterAll(() => {
  phone.__DEV__ = phoneAtStart.isDev
  phone.ErrorUtils = phoneAtStart.errorUtils
  delete phone.HermesInternal
  globalThis.fetch = realFetch
})
beforeEach(async () => {
  jest.clearAllMocks()
  post.mockResolvedValue({ status: 200 })
  await crashReports.start()
})
afterEach(() => expect(networkCall).not.toHaveBeenCalled())

describe('the envelope Sentry really sends', () => {
  it('holds only the listed fields', async () => {
    crashReports.report(markedError())
    await nextTurns()
    const [body = ''] = sentReports()
    const [header, item, report, ...rest] = body.split('\n').map((line) => JSON.parse(line))
    expect(rest).toEqual([])
    expect(header).toEqual({ event_id: report.event_id })
    expect(item).toEqual({ type: 'event' })
    expect(report).toEqual({
      event_id: expect.stringMatching(/^[0-9a-f]{32}$/),
      timestamp: expect.any(Number),
      platform: 'javascript',
      release: '1.2.0',
      dist: '42',
      environment: 'preview',
      contexts: { os: { name: 'Android', version: '16' } },
      exception: { values: [{ type: 'TypeError', stacktrace: { frames: expect.any(Array) } }] },
      sdk: { name: 'sentry.javascript.react-native', version: '8.28.1', settings: { infer_ip: 'never' } },
    })
    for (const frame of report.exception.values[0].stacktrace.frames) {
      expect(['function', 'filename', 'lineno', 'colno']).toEqual(expect.arrayContaining(Object.keys(frame)))
      expect(frame.filename).toBe('app:///index.android.bundle')
    }
    expect(body).not.toContain(mark)
  })

  it('an unlisted name, a StorageError with an unlisted code, and things that are no errors', async () => {
    const named = markedError(new Error(mark))
    named.name = mark
    for (const thrown of [named, new StorageError('healthErased', mark), mark, { [mark]: mark }]) crashReports.report(thrown)
    await nextTurns()
    expect(sentReports()).toHaveLength(4)
    for (const body of sentReports()) {
      expect(body).toContain('"type":"Error"')
      expect(body).not.toContain(mark)
      expect(body).not.toContain('health')
    }
  })

  it('a new random number per report', async () => {
    for (let index = 0; index < 3; index += 1) crashReports.report(new Error(`${index}`))
    await nextTurns()
    expect(new Set(sentReports().map((body) => body.split('\n')[0])).size).toBe(3)
  })

  it('an error whose fields fail when they are read sends nothing', async () => {
    const hostile = Object.defineProperty(new Error('x'), 'name', {
      get: () => {
        throw new Error(mark)
      },
    })
    expect(() => crashReports.report(hostile)).not.toThrow()
    await nextTurns()
    expect(sentReports().join()).not.toContain(mark)
  })
})

describe('a fatal error', () => {
  it('is reported, then reaches React Native’s handler', async () => {
    const error = markedError()
    await handler(error, true)
    expect(await reactNativeHandled()).toEqual([[error, true]])
    expect(post).toHaveBeenCalledTimes(1)
    expect(sentReports()[0]).not.toContain(mark)
  })

  it.each([
    ['offline', () => Promise.reject(new Error('offline'))],
    ['when the service never answers', () => new Promise<{ status: number }>(() => undefined)],
  ])('reaches React Native’s handler %s', async (_case, answer) => {
    post.mockImplementation(answer)
    const error = new Error('x')
    await handler(error, true)
    expect(await reactNativeHandled()).toEqual([[error, true]])
  })

  it('a promise nobody caught is reported the same way', async () => {
    rejections?.onUnhandled(1, markedError())
    await nextTurns()
    expect(post).toHaveBeenCalledTimes(1)
    expect(sentReports()[0]).not.toContain(mark)
  })
})

describe('off', () => {
  it('sends nothing any more, a crash still reaches React Native, and on again works', async () => {
    await crashReports.turnOff()
    crashReports.report(new Error('x'))
    const error = new Error('x')
    await handler(error, false)
    expect(await reactNativeHandled()).toEqual([[error, false]])
    expect(post).not.toHaveBeenCalled()

    await crashReports.turnOn()
    crashReports.report(new Error('x'))
    await nextTurns()
    expect(post).toHaveBeenCalledTimes(1)
  })
})

describe('the storage codes', () => {
  // A new StorageError code fails the type check here until it is reviewed: true only if it names no health topic.
  const isReported: Record<StorageErrorCode, boolean> = {
    invalidMigrations: true,
    databaseNewerThanApp: true,
    migrationFailed: true,
    invalidStoredKey: true,
    randomSourceFailed: true,
    databaseDamaged: true,
    encryptionUnavailable: true,
    openFailed: true,
    keyMissing: true,
    secureStoreUnavailable: true,
    healthConsentRequired: false,
    aiWithdrawalRequired: false,
    healthErased: false,
    // Names no health topic, but the pass runs again by itself, so there is nothing to report.
    restoreFollowed: false,
  }
  it('are the reviewed ones', () => {
    const reviewed = Object.entries(isReported).flatMap(([code, isSent]) => (isSent ? [code] : []))
    expect([...reportedStorageCodes].sort()).toEqual(reviewed.sort())
  })
})

describe('the saved yes', () => {
  const secureItems = new Map<string, string>()
  const store: SecureKeyStore = {
    getItem: async (key) => secureItems.get(key) ?? null,
    setItem: async (key, value) => void secureItems.set(key, value),
    removeItem: async (key) => void secureItems.delete(key),
  }
  const choice = createCrashChoice(store)
  beforeEach(() => {
    secureItems.clear()
    phoneFiles.contents.clear()
  })

  it('is off at first and keeps nothing', async () => {
    expect(await choice.isYes()).toBe(false)
    expect([secureItems.size, phoneFiles.contents.size]).toEqual([0, 0])
  })

  it('is kept, and cleared without a trace, also twice', async () => {
    await choice.saveYes()
    expect(await choice.isYes()).toBe(true)
    await choice.clear()
    await choice.clear()
    expect(await choice.isYes()).toBe(false)
    expect([secureItems.size, phoneFiles.contents.size]).toEqual([0, 0])
  })

  it('is cleared, and a wipe goes on, when the file can’t be deleted', async () => {
    await choice.saveYes()
    phoneFiles.failingDeletes.set(installMark, 1)
    await expect(choice.clear()).resolves.toBeUndefined()
    expect(phoneFiles.contents.has(installMark)).toBe(true)
    expect(await choice.isYes()).toBe(false)
  })

  it('a reinstall asks again: iOS keeps secure storage, but not the app’s files', async () => {
    await choice.saveYes()
    expect(phoneFiles.contents.delete(installMark)).toBe(true)
    expect(await choice.isYes()).toBe(false)
    expect(secureItems.has(crashReportsKey)).toBe(false)
  })
})

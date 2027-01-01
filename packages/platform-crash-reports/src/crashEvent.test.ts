import { describe, expect, it } from 'vitest'
import { reportedStorageCodes } from './consts'
import { buildCrashEvent, onlyListedFields } from './crashEvent'

const mark = 'SECRET'
const app = { version: '1.2.0', build: '42', variant: 'preview' }
const phone = { system: 'iOS', version: '26.1' } as const
const sentryEvent = { event_id: 'a'.repeat(32), timestamp: 1_766_000_000.5 }
const installPath = '/var/containers/Bundle/Application/0E7C-SECRET/SECRET.app/main.jsbundle'
const hermesStack = (header: string) =>
  `${header}\n    at saveAnswer (address at ${installPath}:1:2041)\n    at anonymous (native)\n    at next (address at InternalBytecode.js:1:7)\n    at ?anon_0_run (address at ${installPath}:1:99)`

const errorWith = (fields: Record<string, unknown>): Error => Object.assign(new Error('x'), fields)
const build = (error: unknown, event: unknown = sentryEvent) => buildCrashEvent({ error, sentryEvent: event, app, phone })
const framesIn = (error: unknown) => build(error)?.exception.values[0].stacktrace?.frames

describe('what a report holds', () => {
  it('only the listed facts, with a fixed file name in place of the install path', () => {
    const error = errorWith({ name: 'TypeError', message: `mood ${mark}`, stack: hermesStack(`TypeError: mood ${mark}`), cause: mark, day: mark })
    const event = { ...sentryEvent, user: { id: mark }, breadcrumbs: [mark], extra: { mark }, message: mark, server_name: mark }
    expect(JSON.parse(JSON.stringify(build(error, event)))).toEqual({
      event_id: 'a'.repeat(32),
      timestamp: 1_766_000_000.5,
      platform: 'javascript',
      release: '1.2.0',
      dist: '42',
      environment: 'preview',
      contexts: { os: { name: 'iOS', version: '26.1' } },
      exception: {
        values: [
          {
            type: 'TypeError',
            stacktrace: {
              frames: [
                { function: '?anon_0_run', filename: 'app:///main.jsbundle', lineno: 1, colno: 100 },
                { function: 'saveAnswer', filename: 'app:///main.jsbundle', lineno: 1, colno: 2042 },
              ],
            },
          },
        ],
      },
    })
  })

  it.each([mark, 'StorageError', 'toString', ''])('an unlisted name (%j) becomes Error', (name) => {
    expect(build(errorWith({ name }))?.exception.values[0].type).toBe('Error')
  })

  it.each([mark, undefined, null, 7, { message: mark }])('something thrown that is no error (%j) says only Error', (thrown) => {
    const report = build(thrown)
    expect(report?.exception.values[0]).toEqual({ type: 'Error', stacktrace: undefined })
    expect(JSON.stringify(report)).not.toContain(mark)
  })

  it('takes source-map IDs from Sentry, and no file name', () => {
    const debug_id = '3f0c2b1a-1111-4222-8333-444455556666'
    const images = [{ type: 'sourcemap', code_file: installPath, debug_id }, { type: 'sourcemap', debug_id: mark }]
    expect(build(new Error('x'), { ...sentryEvent, debug_meta: { images } })?.debug_meta).toEqual({
      images: [{ type: 'sourcemap', code_file: 'app:///main.jsbundle', debug_id }],
    })
  })
})

describe('the stack', () => {
  const fakeLine = `    at ${mark} (address at x.js:1:1)`

  it('a message that looks like stack lines is not read as one', () => {
    const message = `first\n${fakeLine}`
    const frames = framesIn(errorWith({ message, stack: hermesStack(`Error: ${message}`) }))
    expect(frames).toHaveLength(2)
    expect(JSON.stringify(frames)).not.toContain(mark)
  })

  it('a message that changed after the stack was made: no lines at all', () => {
    expect(framesIn(errorWith({ message: 'changed', stack: hermesStack(`Error: first\n${fakeLine}`) }))).toBeUndefined()
  })

  it('works without a message, and with only the message on top (a React render error)', () => {
    expect(framesIn(errorWith({ message: '', stack: hermesStack('Error') }))).toHaveLength(2)
    expect(framesIn(errorWith({ message: 'boom', stack: hermesStack('boom') }))).toHaveLength(2)
  })

  it('a function name that is not a plain name is left out', () => {
    const [frame] = framesIn(errorWith({ message: 'x', stack: `Error: x\n    at my ${mark} answer (address at a.js:1:1)` })) ?? []
    expect(frame).toEqual({ function: undefined, filename: 'app:///main.jsbundle', lineno: 1, colno: 2 })
  })
})

describe('storage codes', () => {
  const codeOf = (code: string) => build(errorWith({ name: 'StorageError', code }))?.tags?.storage_code

  // A new code goes in only after a review: it must not name a health topic (architecture 11.2, test 1).
  it('the reviewed list', () => {
    expect(reportedStorageCodes).toEqual([
      'databaseDamaged',
      'databaseNewerThanApp',
      'encryptionUnavailable',
      'invalidMigrations',
      'invalidStoredKey',
      'keyMissing',
      'migrationFailed',
      'openFailed',
      'randomSourceFailed',
      'secureStoreUnavailable',
    ])
  })

  it('a listed code is sent, any other is dropped', () => {
    expect(codeOf('openFailed')).toBe('openFailed')
    for (const code of ['healthConsentRequired', 'healthErased', 'aiWithdrawalRequired', mark]) expect(codeOf(code)).toBeUndefined()
  })

  it('a code on any other error is dropped', () => {
    expect(build(errorWith({ code: 'openFailed' }))?.tags).toBeUndefined()
  })
})

describe('onlyListedFields', () => {
  it('is null without a needed field', () => {
    const whole = build(new Error('x'))
    expect(onlyListedFields(whole)).toEqual(whole)
    for (const field of ['event_id', 'timestamp', 'release', 'contexts', 'exception']) expect(onlyListedFields({ ...whole, [field]: undefined })).toBeNull()
    expect(onlyListedFields(undefined)).toBeNull()
  })
  // The last check before sending: whatever made the event, an error type that isn't on the list never leaves the phone.
  it.each([mark, 'StorageError', 'toString', '', undefined])('an unlisted error type (%j): no report at all', (type) => {
    const whole = build(new Error('x'))
    const withType = (name: unknown) => ({ ...whole, exception: { values: [{ ...whole?.exception.values[0], type: name }] } })
    expect(onlyListedFields(withType('TypeError'))?.exception.values[0].type).toBe('TypeError')
    expect(onlyListedFields(withType(type))).toBeNull()
  })
})

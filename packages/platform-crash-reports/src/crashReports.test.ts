import type { ErrorEvent } from '@sentry/react-native'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { inventedDsn, setUp } from './crashReportsTestHarness'

const optionsOf = ({ sdk }: ReturnType<typeof setUp>) => {
  const options = sdk.init.mock.calls[0]?.[0]
  if (!options) throw new Error('Sentry was not started')
  return options
}

describe('when it is on', () => {
  it.each([
    ['no address', { dsn: undefined }],
    ['an empty address', { dsn: '' }],
    ['a US address', { dsn: inventedDsn.replace('.de.', '.us.') }],
    ['an address without a region', { dsn: inventedDsn.replace('.de.', '.') }],
    ['an address that only looks like the EU one', { dsn: inventedDsn.replace('sentry.io', 'sentry.io.example') }],
    ['an address without encryption', { dsn: inventedDsn.replace('https', 'http') }],
    ['a development build', { isReleaseBuild: false }],
  ])('%s: no start, no storage and no network, even after a yes', async (_case, options) => {
    const { crashReports, choice, post, loadSdk } = setUp(options, true)
    await crashReports.start()
    await crashReports.turnOn()
    crashReports.report(new Error('x'))
    expect(crashReports.isAvailable).toBe(false)
    expect(await crashReports.isOn()).toBe(false)
    for (const call of [choice.isYes, choice.saveYes, loadSdk, post]) expect(call).not.toHaveBeenCalled()
  })

  it('no yes: nothing loads, is stored or is sent', async () => {
    const { crashReports, choice, post, loadSdk } = setUp()
    const starting = crashReports.start()
    crashReports.report(new Error('x'))
    await starting
    crashReports.report(new Error('x'))
    expect(await crashReports.isOn()).toBe(false)
    for (const call of [choice.saveYes, choice.clear, loadSdk, post]) expect(call).not.toHaveBeenCalled()
  })

  it('an answer that can not be read counts as no', async () => {
    const { crashReports, choice, loadSdk } = setUp({}, true)
    choice.isYes.mockRejectedValueOnce(new Error('locked'))
    await crashReports.start()
    expect(loadSdk).not.toHaveBeenCalled()
  })

  it('after a yes it starts, now and at the next app start, once', async () => {
    const first = setUp()
    await first.crashReports.turnOn()
    await first.crashReports.start()
    expect(first.saved.isYes).toBe(true)
    expect(first.sdk.init).toHaveBeenCalledTimes(1)
    const next = setUp({}, true)
    await next.crashReports.start()
    expect(next.sdk.init).toHaveBeenCalledTimes(1)
  })

  it('an error while the app start still reads the yes is reported', async () => {
    const { crashReports, sdk } = setUp({}, true)
    const starting = crashReports.start()
    const failure = new Error('x')
    crashReports.report(failure)
    await starting
    await vi.waitFor(() => expect(sdk.captureException).toHaveBeenCalledExactlyOnceWith(failure))
  })

  it('a yes that can not be saved starts nothing', async () => {
    const { crashReports, choice, loadSdk } = setUp()
    choice.saveYes.mockRejectedValueOnce(new Error('full'))
    await expect(crashReports.turnOn()).rejects.toThrow('full')
    expect(loadSdk).not.toHaveBeenCalled()
  })
})

describe('off', () => {
  it('stops at once, before the answer is saved, also when saving fails', async () => {
    const { crashReports, choice, sdk, clientOptions } = setUp({}, true)
    await crashReports.start()
    choice.clear.mockRejectedValueOnce(new Error('full'))
    const turningOff = crashReports.turnOff()
    expect(clientOptions.enabled).toBe(false)
    await expect(turningOff).rejects.toThrow('full')
    crashReports.report(new Error('x'))
    expect(sdk.captureException).not.toHaveBeenCalled()
  })

  it('wins over a start or a yes that is still under way', async () => {
    const { crashReports, saved, sdk } = setUp({}, true)
    await Promise.all([crashReports.start(), crashReports.turnOff()])
    await Promise.all([crashReports.turnOn(), crashReports.turnOff()])
    expect(sdk.init).not.toHaveBeenCalled()
    expect(saved.isYes).toBe(false)
  })
})

describe('the settings', () => {
  it('are exactly these', async () => {
    const parts = setUp({}, true)
    await parts.crashReports.start()
    expect(optionsOf(parts)).toEqual({
      dsn: inventedDsn,
      release: '1.2.0',
      environment: 'preview',
      enableNative: false,
      autoInitializeNativeSdk: false,
      enableNativeCrashHandling: false,
      enableNativeNagger: false,
      defaultIntegrations: false,
      integrations: [{ name: 'ReactNativeErrorHandlers' }],
      sendDefaultPii: false,
      maxBreadcrumbs: 0,
      beforeBreadcrumb: expect.any(Function),
      attachStacktrace: false,
      attachScreenshot: false,
      attachViewHierarchy: false,
      enableAutoSessionTracking: false,
      enableAutoPerformanceTracing: false,
      enableCaptureFailedRequests: false,
      enableLogs: false,
      enableMetrics: false,
      sendClientReports: false,
      spotlight: false,
      beforeSendTransaction: expect.any(Function),
      beforeSend: expect.any(Function),
      transport: expect.any(Function),
    })
  })
})

describe('the filter and the transport', () => {
  const event = { type: undefined, event_id: 'b'.repeat(32), timestamp: 1_766_000_000 } as ErrorEvent
  const hint = { originalException: new Error('SECRET') }
  const sentrySdk = { name: 'sentry.javascript.react-native', version: '8.28.1' }
  const start = async () => {
    const parts = setUp({}, true)
    await parts.crashReports.start()
    const { beforeSend, transport: makeTransport } = optionsOf(parts)
    const transport = makeTransport?.({ recordDroppedEvent: () => undefined } as never)
    if (!transport || !beforeSend) throw new Error('not set')
    // Sentry adds its own name and version after the filter.
    const send = (sent: object | null, type = 'event', sdk: object = sentrySdk) =>
      transport.send([{ event_id: 'x', sent_at: 'SECRET' }, [[{ type }, sent && Object.assign(sent, { sdk })]]] as never)
    return { ...parts, beforeSend, transport, send }
  }
  const failingField = (target: object, field: string) =>
    Object.defineProperty(target, field, {
      get: () => {
        throw new Error('SECRET')
      },
    })

  it('sends what the filter built, without anything added after it', async () => {
    const { beforeSend, send, post } = await start()
    const report = await beforeSend(event, hint)
    await send({ ...report, user: { id: 'SECRET' }, SECRET: 1 })
    expect(post).toHaveBeenCalledTimes(1)
    const [url, request] = post.mock.calls[0] ?? []
    expect(url).toBe('https://o0.ingest.de.sentry.io/api/1/envelope/?sentry_version=7&sentry_key=0123456789abcdef0123456789abcdef')
    expect(request?.body).not.toContain('SECRET')
    expect(request?.credentials).toBe('omit')
  })

  it('a filter that fails sends nothing', async () => {
    const { beforeSend, send, post } = await start()
    expect(await beforeSend(event, { originalException: failingField(new Error('x'), 'stack') })).toBeNull()
    // Sentry can report its own failure around our filter: the transport doesn't know that event.
    await send({ ...event, release: '1.2.0', contexts: { os: { name: 'iOS' } }, exception: { values: [{ type: 'Error' }] } })
    expect(post).not.toHaveBeenCalled()
  })

  it('a transport check that fails sends nothing', async () => {
    const { beforeSend, transport, send, post } = await start()
    const report = await beforeSend(event, hint)
    await send(failingField({ ...report }, 'release'))
    await transport.send('SECRET' as never)
    expect(post).not.toHaveBeenCalled()
  })

  it('sends one approved report once, and no other kind of data', async () => {
    const { beforeSend, send, post } = await start()
    const report = await beforeSend(event, hint)
    await send(report, 'session')
    expect(post).not.toHaveBeenCalled()
    await send(report)
    await send(report)
    expect(post).toHaveBeenCalledTimes(1)
  })

  it('a report without Sentry’s name is not sent: it would lack the order not to note the internet address', async () => {
    const { beforeSend, send, post } = await start()
    await send(await beforeSend(event, hint), 'event', {})
    expect(post).not.toHaveBeenCalled()
    await send(await beforeSend(event, hint))
    expect(post.mock.calls[0]?.[1].body).toContain('"infer_ip":"never"')
  })

  it('off ends a report that is being sent, and sends no waiting one', async () => {
    const { crashReports, beforeSend, transport, send, post } = await start()
    post.mockImplementation((_url, { signal }) => new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(new Error('ended')))))
    const sending = send(await beforeSend(event, hint))
    const waiting = await beforeSend({ ...event, event_id: 'c'.repeat(32) }, hint)
    await crashReports.turnOff()
    await sending
    await send(waiting)
    expect(post).toHaveBeenCalledTimes(1)
    expect(await transport.flush(1000)).toBe(true)
  })

  it('offline: the report is lost, and the wait before a crash ends', async () => {
    const { beforeSend, transport, send, post } = await start()
    post.mockRejectedValueOnce(new Error('offline'))
    await send(await beforeSend(event, hint))
    expect(post).toHaveBeenCalledTimes(1)
    post.mockImplementation(() => new Promise(() => undefined))
    void send(await beforeSend(event, hint))
    expect(await transport.flush(20)).toBe(false)
  })

  it('stops for a while when the service says it is too much', async () => {
    const { beforeSend, send, post } = await start()
    post.mockResolvedValueOnce({ status: 429 })
    await send(await beforeSend(event, hint))
    await send(await beforeSend(event, hint))
    expect(post).toHaveBeenCalledTimes(1)
  })
})

describe('only this package uses Sentry', () => {
  const root = join(import.meta.dirname, '../../..')
  const filesIn = (folder: string): string[] =>
    readdirSync(join(root, folder), { withFileTypes: true }).flatMap((entry) => {
      const path = `${folder}/${entry.name}`
      if (entry.isDirectory()) return ['node_modules', 'ios', 'android'].includes(entry.name) ? [] : filesIn(path)
      return /(?<!\.test)\.(tsx?|jsx?|mjs|cjs)$/.test(entry.name) ? [path] : []
    })

  // The lint rule doesn't see `import()` and `require()`.
  it('no other file names it, but for the two that keep its native part out and let Jest read it', () => {
    const naming = ['apps', 'packages', 'tools'].flatMap(filesIn).filter((path) => readFileSync(join(root, path), 'utf8').includes('@sentry/'))
    expect(naming.filter((path) => !path.startsWith('packages/platform-crash-reports/')).sort()).toEqual(['apps/mobile/jest.config.js', 'apps/mobile/react-native.config.js'])
  })
})

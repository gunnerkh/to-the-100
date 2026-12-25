import { vi } from 'vitest'
import { createCrashReports, type CrashReportsOptions } from './crashReports'
import type { SentrySdk } from './sentryOptions'
import type { CrashChoice, PostReport } from './types'

/** Invented: no such project exists. */
export const inventedDsn = 'https://0123456789abcdef0123456789abcdef@o0.ingest.de.sentry.io/1'

const createMemoryChoice = (initial: boolean) => {
  const saved = { isYes: initial }
  const choice = {
    isYes: vi.fn(async () => saved.isYes),
    saveYes: vi.fn(async () => void (saved.isYes = true)),
    clear: vi.fn(async () => void (saved.isYes = false)),
  } satisfies CrashChoice
  return { choice, saved }
}

export const setUp = (options: Partial<CrashReportsOptions> = {}, isYes = false) => {
  const { choice, saved } = createMemoryChoice(isYes)
  const post = vi.fn<PostReport>(async () => ({ status: 200 }))
  const clientOptions = { enabled: true }
  const sdk = {
    captureException: vi.fn<SentrySdk['captureException']>(() => ''),
    getClient: (() => ({ getOptions: () => clientOptions })) as unknown as SentrySdk['getClient'],
    init: vi.fn<SentrySdk['init']>(),
    reactNativeErrorHandlersIntegration: vi.fn<SentrySdk['reactNativeErrorHandlersIntegration']>(() => ({ name: 'ReactNativeErrorHandlers' })),
  }
  const loadSdk = vi.fn(async () => sdk)
  const crashReports = createCrashReports({
    dsn: inventedDsn,
    isReleaseBuild: true,
    app: { version: '1.2.0', build: '42', variant: 'preview' },
    phone: { system: 'iOS', version: '26.1' },
    choice,
    post,
    loadSdk,
    ...options,
  })
  return { crashReports, choice, saved, post, sdk, clientOptions, loadSdk }
}

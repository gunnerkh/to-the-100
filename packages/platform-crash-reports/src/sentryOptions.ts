import type * as Sentry from '@sentry/react-native'
import { buildCrashEvent } from './crashEvent'
import type { CrashTransport } from './crashTransport'
import type { CrashAppInfo, CrashPhoneInfo } from './types'

export type SentrySdk = Pick<typeof Sentry, 'captureException' | 'getClient' | 'init' | 'reactNativeErrorHandlersIntegration'>

export type SentryOptionsInput = { sdk: SentrySdk; dsn: string; app: CrashAppInfo; phone: CrashPhoneInfo; transport: CrashTransport }

/**
 * Sentry's settings (architecture 11.2): JavaScript errors only. The filter and the transport already drop everything
 * unlisted; these settings stop Sentry from collecting it at all. `crashReports.test.ts` holds the exact list.
 */
export const sentryOptions = ({ sdk, dsn, app, phone, transport }: SentryOptionsInput): Sentry.ReactNativeOptions => ({
  dsn,
  release: app.version,
  environment: app.variant,
  // Its native part isn't in the app either (apps/mobile/react-native.config.js).
  enableNative: false,
  autoInitializeNativeSdk: false,
  enableNativeCrashHandling: false,
  enableNativeNagger: false,
  // `false` leaves out every built-in collector: breadcrumbs, device facts, screens, sessions, touches, network.
  defaultIntegrations: false,
  integrations: [sdk.reactNativeErrorHandlersIntegration()],
  sendDefaultPii: false,
  maxBreadcrumbs: 0,
  beforeBreadcrumb: () => null,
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
  beforeSendTransaction: () => null,
  beforeSend: (event, hint) => {
    try {
      const report = buildCrashEvent({ error: hint.originalException, sentryEvent: event, app, phone })
      if (!report) return null
      transport.approve(report.event_id)
      // Sentry's type wants `type: undefined`, which is not a field that is sent.
      return { ...report, type: undefined }
    } catch {
      return null
    }
  },
  transport: () => transport,
})

import { crashAddressFrom } from '@tothe100/platform-crash-reports'
import type { AppVariant } from './appIdentity'

/** Why a build may leave the team without crash reports: the founder's decision and its date. Null: it may not. */
export const noCrashReportsReason: string | null = null

/**
 * The crash report gate (RF-196): without an address the app sends nothing and hides its row in Me, so nobody would notice.
 * A preview or production build refuses while EXPO_PUBLIC_CRASH_REPORT_DSN is empty without a reason, or is an address the
 * app doesn't accept. Local and development builds are not checked. Null: no problem.
 */
export const crashReportReleaseProblem = (variant: AppVariant, configured: string | undefined, reason: string | null = noCrashReportsReason): string | null => {
  if (variant === 'local' || variant === 'development') return null
  if (configured) {
    return crashAddressFrom(configured) ? null : `EXPO_PUBLIC_CRASH_REPORT_DSN is not an address of a Sentry project in the EU, so a ${variant} build would send no crash reports.`
  }
  if (reason?.trim()) return null
  return `EXPO_PUBLIC_CRASH_REPORT_DSN is empty, so a ${variant} build would send no crash reports. Set it, or write the founder's reason in noCrashReportsReason (apps/mobile/release/crashReportGate.ts).`
}

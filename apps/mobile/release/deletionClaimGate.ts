import { readBackendConfig } from '@tothe100/platform-auth'
import type { AppVariant } from './appIdentity'

/**
 * G3 (F15 checklist; other-screens 3): the server delete (`delete-account`, `erase_my_health_data`), the 30-day backup
 * rule and the restore runbook have been built and tested end to end. Until then the signed-in deletion wording
 * ("from our servers", "backup copies within 30 days") would be a false deletion claim. Only a PR that links the G3
 * test record, approved by Dr. Fatima, sets this to true.
 */
export const g3Passed = false

/** Hosted sign-in mode: the build has a backend, so the signed-in wording can show (onboardingServices `backendConfig`). */
export const isHostedBuild = (supabaseUrl: string | undefined, supabasePublishableKey: string | undefined): boolean =>
  readBackendConfig(supabaseUrl, supabasePublishableKey) !== null

/**
 * The deletion-claim gate (Dr. Fatima's review of #233, RF-08): a preview or production build with hosted sign-in
 * refuses to ship while G3 has not passed. Phone-only builds show only the "from this phone" wording, and local and
 * development builds stay with the team, so both may build. Null: no problem.
 */
export const deletionClaimReleaseProblem = (variant: AppVariant, isHosted: boolean, hasPassedG3: boolean = g3Passed): string | null => {
  if (!isHosted || hasPassedG3) return null
  if (variant === 'local' || variant === 'development') return null
  return `A ${variant} build with hosted sign-in shows the signed-in deletion wording ("from our servers", "backup copies within 30 days"), but G3 has not passed (g3Passed is false in apps/mobile/release/deletionClaimGate.ts). Build without EXPO_PUBLIC_SUPABASE_URL, or pass G3 first.`
}

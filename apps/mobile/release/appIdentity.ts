// Which app identity (iOS bundle ID and Android package) a build gets. Read by app.config.ts.
//
// Founder decision 43: the store ID is neutral and company-based, with neither "To-the-100" nor "Hale" in it.
// It is one value, APP_BUNDLE_ID, set in eas.json (`build.base.env`), used for both iOS and Android.
//
// - Local builds (`pnpm ios`, `pnpm android`, the Maestro runs) have no APP_VARIANT and keep the local ID below,
//   so every `appId` in apps/e2e/flows keeps working (option A of the release-pipeline task). They refuse any
//   APP_BUNDLE_ID without "tothe100" in it, because the release checks don't stop a local build.
// - EAS builds set APP_VARIANT per profile. They refuse to start without a valid, neutral APP_BUNDLE_ID, so no
//   store build can go out with the placeholder or the local ID.
// - The development profile adds ".dev", so a development build installs next to the beta.

export type AppVariant = 'local' | 'development' | 'preview' | 'production'

// Never registered with Apple or Google; never leaves a developer's machine.
export const localBundleId = 'com.tothe100.app'

const easVariants = ['development', 'preview', 'production'] as const

// Lower-case reverse-domain segments, each starting with a letter: valid for both iOS and Android.
const reverseDomainPattern = /^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/

// Decision 43, plus words that mean someone forgot to fill in the placeholder.
const forbiddenWords = ['tothe100', 'hale', 'example', 'placeholder', 'todo', 'replace']

export const appVariantFrom = (value: string | undefined): AppVariant => {
  if (value === undefined || value === '') return 'local'
  const variant = easVariants.find((candidate) => candidate === value)
  if (!variant) throw new Error(`APP_VARIANT must be one of ${easVariants.join(', ')} (or unset for local builds), got "${value}".`)
  return variant
}

// Null when the ID can go to a store; otherwise the reason it can't.
export const storeBundleIdProblem = (bundleId: string | undefined): string | null => {
  if (!bundleId) return 'APP_BUNDLE_ID is not set. Put the company reverse-domain ID in eas.json (build.base.env).'
  if (!reverseDomainPattern.test(bundleId)) {
    return `APP_BUNDLE_ID "${bundleId}" is not a lower-case reverse-domain ID such as com.company.app.`
  }
  const word = forbiddenWords.find((forbidden) => bundleId.includes(forbidden))
  if (word) return `APP_BUNDLE_ID "${bundleId}" contains "${word}" (founder decision 43: neutral, company-based, no placeholder).`
  return null
}

const localBundleIdFor = (configuredId: string | undefined): string => {
  if (!configuredId) return localBundleId
  // Not storeBundleIdProblem: a store also takes IDs that break our own naming rule. "tothe100" is never in a store ID.
  if (!configuredId.includes('tothe100')) {
    throw new Error(
      `Cannot make a local build with APP_BUNDLE_ID "${configuredId}": that ID could go to a store. Unset APP_BUNDLE_ID to build with ${localBundleId}, or set APP_VARIANT=development for a team build.`,
    )
  }
  return configuredId
}

export const bundleIdFor = (variant: AppVariant, configuredId: string | undefined): string => {
  if (variant === 'local') return localBundleIdFor(configuredId)
  const problem = storeBundleIdProblem(configuredId)
  if (problem || !configuredId) throw new Error(`Cannot build the ${variant} profile: ${problem}`)
  return variant === 'development' ? `${configuredId}.dev` : configuredId
}

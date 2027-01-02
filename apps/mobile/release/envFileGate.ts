import type { AppVariant } from './appIdentity'

const isSettingsFile = (name: string): boolean => /^\.env(\.|$)/.test(name) && name !== '.env.example'

/**
 * Expo also reads `.env` files while it bundles, but the release checks see only the settings of the build (RF-305). So an
 * EAS build refuses a settings file that was committed by mistake. On a developer's machine they are normal and git-ignored.
 */
export const envFileReleaseProblem = (variant: AppVariant, fileNames: readonly string[]): string | null => {
  if (variant === 'local') return null
  const found = fileNames.filter(isSettingsFile)
  return found.length === 0 ? null : `apps/mobile has ${found.join(', ')}. A ${variant} build takes its settings from EAS only: remove it from git.`
}

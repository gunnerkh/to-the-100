import type { AppVariant } from './appIdentity'

/**
 * The links to the "not built yet" stub that the first external build may still show (RF-30 part 1). Kataoka owns this
 * list; empty until she decides, so every live stub link refuses a preview or production build.
 * TODO(Kataoka): list the dead ends that may stay visible in the first external build (F2/F8 gap-check rows).
 */
export const notBuiltAllowedInReleaseBuilds: readonly string[] = []

/**
 * The "not built yet" gate (RF-30, Sulaman S-04): a preview or production build refuses while a link to the stub is
 * live and not on the allowed list. Local and development builds keep the stub so taps and Maestro flows work.
 * Null: no problem.
 */
export const notBuiltReleaseProblem = (variant: AppVariant, liveTargets: readonly string[], allowed: readonly string[] = notBuiltAllowedInReleaseBuilds): string | null => {
  if (variant === 'local' || variant === 'development') return null
  const blocked = liveTargets.filter((target) => !allowed.includes(target))
  if (blocked.length === 0) return null
  return `Links still open the "not built yet" screen: ${blocked.join(', ')}. A ${variant} build needs them built, hidden, or on Kataoka's allowed list (release/notBuiltGate.ts).`
}

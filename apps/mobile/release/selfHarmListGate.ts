import { selfHarmListsReleaseProblem } from '@tothe100/core-self-harm-check'
import type { AppVariant } from './appIdentity'

/**
 * The self-harm phrase list gate (architecture 7.5, section 7): every list runs on every input, so a preview or
 * production build refuses to ship while any language's list is a draft or still waits for its native reviewer. The
 * package names the languages (`selfHarmListsReleaseProblem`). Local and development builds may use the drafts, so the
 * matcher can be built and tested before the mental-health advisor signs the lists off. Null: no problem.
 */
export const selfHarmListReleaseProblem = (variant: AppVariant, listsProblem: string | null = selfHarmListsReleaseProblem()): string | null => {
  if (listsProblem === null) return null
  if (variant === 'local' || variant === 'development') return null
  return `${listsProblem} A ${variant} build needs every list natively reviewed and signed off by the mental-health advisor first.`
}

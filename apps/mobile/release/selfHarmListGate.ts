import type { AppVariant } from './appIdentity'

/**
 * The self-harm phrase list gate (docs/compliance/self-harm-phrases-draft-2026-12-04.md, section 6): a preview or
 * production build refuses the list while it is a draft. Local and development builds may use the draft, so the
 * matcher can be built and tested before the mental-health advisor signs it off. Null: no problem.
 */
export const selfHarmListReleaseProblem = (status: 'draft' | 'approved', variant: AppVariant): string | null => {
  if (status === 'approved') return null
  if (variant === 'local' || variant === 'development') return null
  return `The self-harm phrase list is still a draft: a ${variant} build needs the mental-health advisor's written sign-off first.`
}

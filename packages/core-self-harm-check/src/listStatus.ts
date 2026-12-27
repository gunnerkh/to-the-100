import type { SelfHarmListLanguage, SelfHarmListStatus } from './types'

// Release status per language (architecture 7.5, section 7). Every list runs on every input, so every list ships:
// a release build needs all of them signed off.

export const selfHarmListLanguages: readonly SelfHarmListLanguage[] = ['en', 'az', 'ja', 'ru']

/**
 * One status per list. Only the mental-health advisor's written sign-off for that language (role and date in the
 * compliance file) changes one to `approved`, in its own PR (decision 38).
 */
export const selfHarmListStatuses: Readonly<Record<SelfHarmListLanguage, SelfHarmListStatus>> = {
  en: 'draft',
  az: 'draft',
  ja: 'draft',
  ru: 'draft',
}

/**
 * Lists written without a native speaker: Seima's AZ and JA drafts (4 Dec) and Dr. Fatima's RU draft (5 Dec). A list
 * leaves this set only when its native reviewer has checked it; until then it cannot be approved (unit test).
 */
export const selfHarmListsNeedingNativeReview: Readonly<Record<SelfHarmListLanguage, boolean>> = {
  en: false,
  az: true,
  ja: true,
  ru: true,
}

/**
 * The package's half of the release gate: null when every list is approved and natively reviewed, otherwise a message
 * that names the languages. The app decides which build variants may still use drafts or unreviewed lists
 * (`selfHarmListReleaseProblem` in apps/mobile/release); a preview or production build must refuse any non-null answer.
 */
export const selfHarmListsReleaseProblem = (
  statuses: Readonly<Record<SelfHarmListLanguage, SelfHarmListStatus>> = selfHarmListStatuses,
  needingNativeReview: Readonly<Record<SelfHarmListLanguage, boolean>> = selfHarmListsNeedingNativeReview,
): string | null => {
  const drafts = selfHarmListLanguages.filter((language) => statuses[language] !== 'approved')
  const unreviewed = selfHarmListLanguages.filter((language) => needingNativeReview[language])
  if (drafts.length === 0 && unreviewed.length === 0) return null
  const parts = [
    drafts.length > 0 ? `still a draft without the mental-health advisor's written sign-off: ${drafts.join(', ')}` : null,
    unreviewed.length > 0 ? `still waiting for a native reviewer: ${unreviewed.join(', ')}` : null,
  ].filter((part): part is string => part !== null)
  return `Self-harm phrase lists ${parts.join('; ')}.`
}

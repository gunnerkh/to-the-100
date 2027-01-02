import type { OnboardingAnswers } from './onboardingAnswers'
import type { ItemsDraft } from './weeklyReview'

/** The lines of "Saved only on this phone" on the sign-out screen, in their order (other-screens.md, RF-210). */
export const onlyHereLines = ['unfinishedReview', 'sleepTimes', 'logDetails', 'setupAnswers'] as const

export type OnlyHereLine = (typeof onlyHereLines)[number]

export type OnlyHereSources = {
  /** The setup answers; null when they couldn't be read. */
  answers: OnboardingAnswers | null
  /** Their JSON on this phone, or null without one. */
  readStoredAnswers: () => Promise<string | null>
  /** The weekly review's JSON on this phone, or null without one. */
  readReviewState: () => Promise<string | null>
  isReviewCompleted: (weekStart: string) => Promise<boolean>
  /** A confirmed sleep time that isn't in the account yet. */
  hasUnsentSleepTimes: () => Promise<boolean>
  hasLogDetails: () => Promise<boolean>
}

// The alcohol answer, main focus, weight and close people aren't here: they are in the account, or `heldLine` names them
// (RF-210 part A).
const hasSetupAnswers = ({ reasons, reasonOther, tobacco }: OnboardingAnswers): boolean =>
  reasons.length > 0 || reasonOther.trim() !== '' || tobacco.perDay !== null

const hasSetupAnswersOnlyHere = async ({ answers, readStoredAnswers }: OnlyHereSources): Promise<boolean> => {
  if (answers === null || hasSetupAnswers(answers)) return true
  // `parseAnswers` reads damaged answers as none, and what can't be read must show its line: this throws then.
  const stored = await readStoredAnswers()
  if (stored !== null) JSON.parse(stored)
  return false
}

const isPartlyAnswered = (draft: ItemsDraft): boolean =>
  draft.answers.some((answer) => answer !== null) && draft.answers.some((answer) => answer === null)

// A review's half-answered questions are only on this phone. The rest of it is in the account already.
const hasUnfinishedReview = async ({ readReviewState, isReviewCompleted }: OnlyHereSources): Promise<boolean> => {
  const stored = await readReviewState()
  if (stored === null) return false
  // Not `parseLocalState`: it reads a broken state as an empty one, and what can't be read must show its line.
  const { who5Draft, purposeDraft } = JSON.parse(stored) as { who5Draft?: ItemsDraft | null; purposeDraft?: ItemsDraft | null }
  for (const draft of [who5Draft, purposeDraft]) {
    if (draft && isPartlyAnswered(draft) && !(await isReviewCompleted(draft.weekStart))) return true
  }
  return false
}

/** What a sign-out deletes for good. A line whose source can't be read is there too: the app can't say it isn't true. */
export const readOnlyHereLines = async (sources: OnlyHereSources): Promise<OnlyHereLine[]> => {
  const { hasUnsentSleepTimes, hasLogDetails } = sources
  const reads: Record<OnlyHereLine, () => Promise<boolean>> = {
    unfinishedReview: () => hasUnfinishedReview(sources),
    sleepTimes: hasUnsentSleepTimes,
    logDetails: hasLogDetails,
    setupAnswers: () => hasSetupAnswersOnlyHere(sources),
  }
  const isShown = await Promise.all(onlyHereLines.map((line) => reads[line]().catch(() => true)))
  return onlyHereLines.filter((_line, index) => isShown[index])
}

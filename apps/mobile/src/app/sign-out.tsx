import { hasFoodLogDetails, hasUnsentSleepTimes, type SqlDatabase } from '@tothe100/platform-storage'
import { useRouter } from 'expo-router'
import { useRef } from 'react'
import { SignOutScreen } from '../components'
import { requestExportRowFocus } from '../exportRowFocus'
import { openOnboardingRepository } from '../healthConsent'
import { useOnboarding } from '../hooks'
import type { OnboardingAnswers } from '../onboardingAnswers'
import { openAppSync, openPersonalDatabase, restartAfterWipe } from '../onboardingServices'
import { createAppOpenSignOutSync } from '../privacyDeletionServices'
import { readOnlyHereLines } from '../signOutOnlyHere'
import { isReviewCompleted, readReviewState } from '../weeklyReviewStore'

const openSignOutSync = createAppOpenSignOutSync(openAppSync)

const readOnlyHereFrom = (answers: OnboardingAnswers | null, signal: AbortSignal) => {
  // Asked again after the open: the database can be a new one by then.
  const stopWhenAborted = () => {
    if (signal.aborted) throw new Error('Stopped reading for the sign-out screen')
  }
  const read = async <Result,>(query: (db: SqlDatabase) => Promise<Result>): Promise<Result> => {
    stopWhenAborted()
    const db = await openPersonalDatabase()
    stopWhenAborted()
    return query(db)
  }
  return readOnlyHereLines({
    answers,
    readStoredAnswers: () => read(async (db) => (await openOnboardingRepository(db).loadState())?.answers ?? null),
    readReviewState: () => read(readReviewState),
    isReviewCompleted: (weekStart) => read((db) => isReviewCompleted(db, weekStart)),
    hasUnsentSleepTimes: () => read(hasUnsentSleepTimes),
    hasLogDetails: () => read(hasFoodLogDetails),
  })
}

// Me → Sign out (architecture 5.3.3). After the wipe the app starts again at onboarding screen 1 with "You're signed
// out." once: the root layout remounts its providers on the reset, and the tabs redirect to onboarding because the new
// database has no answers.
const SignOutRoute = () => {
  const router = useRouter()
  const { status, answers } = useOnboarding()
  const readOnlyHere = useRef((signal: AbortSignal) => readOnlyHereFrom(status === 'ready' ? answers : null, signal)).current
  const openExport = () => {
    requestExportRowFocus()
    router.back()
  }
  return (
    <SignOutScreen
      variant="signOut"
      openSync={openSignOutSync}
      onWiped={restartAfterWipe}
      onClose={() => router.back()}
      readOnlyHere={readOnlyHere}
      onOpenExport={openExport}
    />
  )
}

export default SignOutRoute

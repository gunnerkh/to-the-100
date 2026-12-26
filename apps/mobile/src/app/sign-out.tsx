import { hasConfirmedSleepTimes, hasFoodLogDetails } from '@tothe100/platform-storage'
import { useRouter } from 'expo-router'
import { useRef } from 'react'
import { SignOutScreen } from '../components'
import { requestExportRowFocus } from '../exportRowFocus'
import { useOnboarding } from '../hooks'
import type { OnboardingAnswers } from '../onboardingAnswers'
import { openAppSync, openPersonalDatabase, restartAfterWipe } from '../onboardingServices'
import { createAppOpenSignOutSync } from '../privacyDeletionServices'
import { readOnlyHereLines } from '../signOutOnlyHere'
import { isReviewCompleted, readReviewState } from '../weeklyReviewStore'

const openSignOutSync = createAppOpenSignOutSync(openAppSync)

const readOnlyHereFrom = (answers: OnboardingAnswers | null) =>
  readOnlyHereLines({
    answers,
    readReviewState: async () => readReviewState(await openPersonalDatabase()),
    isReviewCompleted: async (weekStart) => isReviewCompleted(await openPersonalDatabase(), weekStart),
    hasSleepTimes: async () => hasConfirmedSleepTimes(await openPersonalDatabase()),
    hasLogDetails: async () => hasFoodLogDetails(await openPersonalDatabase()),
  })

// Me → Sign out (architecture 5.3.3). After the wipe the app starts again at onboarding screen 1 with "You're signed
// out." once: the root layout remounts its providers on the reset, and the tabs redirect to onboarding because the new
// database has no answers.
const SignOutRoute = () => {
  const router = useRouter()
  const { status, answers } = useOnboarding()
  const readOnlyHere = useRef(() => readOnlyHereFrom(status === 'ready' ? answers : null)).current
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

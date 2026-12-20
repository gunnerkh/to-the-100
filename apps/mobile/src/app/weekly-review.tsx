import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback } from 'react'
import { WeeklyReviewScreen, type ReviewExit } from '../components'
import { useCheckIn } from '../hooks'
import { notBuiltHref } from '../notBuiltTarget'
import { scoreReasonHref } from '../scoreReasonHref'

// The weekly review, pushed from Home's review card or Progress. `?mode=edit` is "Change answers" (section 11).
const WeeklyReviewRoute = () => {
  const router = useRouter()
  const { mode } = useLocalSearchParams<{ mode?: string }>()
  const { showToast } = useCheckIn()

  const close = useCallback(
    (exit: ReviewExit) => {
      if (exit) showToast(exit)
      if (router.canGoBack()) router.back()
      else router.replace('/')
    },
    [router, showToast],
  )

  return (
    <WeeklyReviewScreen
      mode={mode === 'edit' ? 'edit' : 'review'}
      onClose={close}
      onNeedHelp={() => router.push('/need-help')}
      onOpenQuitPlan={() => router.push('/quit-plan/date')}
      onOpenPaywall={() => router.push(notBuiltHref('paywall'))}
      // Step 1's "See why": pushed over the review, so Back returns to step 1 (section 4).
      onOpenScoreReason={(link) => router.push(scoreReasonHref(link))}
    />
  )
}

export default WeeklyReviewRoute

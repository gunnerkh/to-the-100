import { useNavigation, useRouter } from 'expo-router'
import { useState } from 'react'
import { useOnboarding } from './useOnboarding'
import { newNotice, type Notice } from './useReadOnShow'

export type FinishOnboarding = {
  /** A sign-in or the finish is running. */
  isBusy: boolean
  changeBusy: (isBusy: boolean) => void
  /** Stores the finished setup and opens Home, or sets one of the two failures below. */
  finish: (options?: { isSignedIn: boolean }) => Promise<void>
  finishError: Notice | null
  /** The same for someone signed in: `FinishFailedScreen` then replaces the step (step 1 rulings, 5.11). */
  signedInFinishError: Notice | null
}

// The end of setup, for the save step and, for someone signed in already, the step before it (onboarding.md, screen 9).
export const useFinishOnboarding = (): FinishOnboarding => {
  const router = useRouter()
  const navigation = useNavigation()
  const { complete } = useOnboarding()
  const [isBusy, setIsBusy] = useState(false)
  const [failure, setFailure] = useState<{ notice: Notice; isSignedIn: boolean } | null>(null)

  // The iOS edge swipe is Back too, which does nothing meanwhile.
  const changeBusy = (isNowBusy: boolean) => {
    setIsBusy(isNowBusy)
    navigation.setOptions({ gestureEnabled: !isNowBusy })
  }

  const finish = async ({ isSignedIn } = { isSignedIn: false }) => {
    try {
      await complete()
    } catch {
      // Nothing was marked done; the person stays here and can try again.
      setFailure({ notice: newNotice(), isSignedIn })
      return
    }
    router.replace('/')
  }

  return {
    isBusy,
    changeBusy,
    finish,
    finishError: failure && !failure.isSignedIn ? failure.notice : null,
    signedInFinishError: failure?.isSignedIn ? failure.notice : null,
  }
}

import { useNavigation, useRouter } from 'expo-router'
import { useCallback } from 'react'
import { closeToSmokeFree } from '../quitPlanRoutes'

// Leaves the quit plan's screens for Smoke-free area detail, by the screens open at that moment.
export const useCloseToSmokeFree = (): (() => void) => {
  const router = useRouter()
  const navigation = useNavigation()
  return useCallback(() => closeToSmokeFree(router, navigation.getState()?.routes ?? []), [navigation, router])
}

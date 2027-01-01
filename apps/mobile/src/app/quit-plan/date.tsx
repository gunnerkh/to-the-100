import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useRef } from 'react'
import { QuitDateScreen } from '../../components'
import { useCloseToSmokeFree, useLeaveInFront, useQuitPlan } from '../../hooks'
import { closeQuitScreen } from '../../quitPlanRoutes'

// Set your quit date: /quit-plan/date, tothe100://quit-plan/date; `?mode=change` while a plan is active (quit-plan
// 2.3, 6.1). Someone who can't start a plan and has none goes to Smoke-free area detail.
const QuitDateRoute = () => {
  const router = useRouter()
  const quitPlan = useQuitPlan()
  const closeToSmokeFree = useCloseToSmokeFree()
  // Another page can be opened on top while it is saved: that one must not be closed.
  const { leave } = useLeaveInFront()
  const { mode } = useLocalSearchParams<{ mode?: string }>()
  const isAllowed = quitPlan.activeQuitDate !== null || quitPlan.canStart
  // Only on the way in: after a save or a stop the screen closes by itself.
  const hasChecked = useRef(false)

  useEffect(() => {
    if (quitPlan.status !== 'ready' || hasChecked.current) return
    hasChecked.current = true
    if (!isAllowed) router.replace({ pathname: '/area/[pillar]', params: { pillar: 'smokeFree' } })
  }, [quitPlan.status, isAllowed, router])

  return (
    <QuitDateScreen
      mode={mode === 'change' ? 'change' : 'start'}
      onBack={() => closeQuitScreen(router)}
      onDone={(result) => leave(() => (result === 'planEnded' ? closeToSmokeFree() : closeQuitScreen(router)))}
    />
  )
}

// Expo Router requires a default export for route files.
export default QuitDateRoute

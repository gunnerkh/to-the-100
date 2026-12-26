import { useRouter } from 'expo-router'
import { useEffect, useRef } from 'react'
import { QuitPlanScreen } from '../../components'
import { useCloseToSmokeFree, useQuitPlan } from '../../hooks'
import { closeQuitScreen } from '../../quitPlanRoutes'

// Your quit plan: /quit-plan, tothe100://quit-plan (quit-plan 2.3). With no active plan: the setup when the person
// can start one, otherwise Smoke-free area detail (also after the first anniversary, decision 61).
const QuitPlanRoute = () => {
  const router = useRouter()
  const quitPlan = useQuitPlan()
  const closeToSmokeFree = useCloseToSmokeFree()
  // Only the way in redirects; once the plan screen has shown, stopping it navigates by itself.
  const hasShownPlan = useRef(false)
  if (quitPlan.activeQuitDate) hasShownPlan.current = true

  useEffect(() => {
    if (quitPlan.status !== 'ready' || quitPlan.activeQuitDate || hasShownPlan.current) return
    if (quitPlan.canStart) router.replace('/quit-plan/date')
    else router.replace({ pathname: '/area/[pillar]', params: { pillar: 'smokeFree' } })
  }, [quitPlan.status, quitPlan.activeQuitDate, quitPlan.canStart, router])

  return (
    <QuitPlanScreen
      onBack={() => closeQuitScreen(router)}
      onChangeDate={() => router.push({ pathname: '/quit-plan/date', params: { mode: 'change' } })}
      onClosed={closeToSmokeFree}
    />
  )
}

// Expo Router requires a default export for route files.
export default QuitPlanRoute

import { useRouter } from 'expo-router'
import { useEffect, useRef } from 'react'
import { QuitPlanScreen } from '../../components'
import { useCloseToSmokeFree, useLeaveInFront, useQuitPlan } from '../../hooks'
import { closeQuitScreen } from '../../quitPlanRoutes'

// Your quit plan: /quit-plan, tothe100://quit-plan (quit-plan 2.3). With no active plan: the setup when the person
// can start one, otherwise Smoke-free area detail (also after the first anniversary, decision 61).
const QuitPlanRoute = () => {
  const router = useRouter()
  const quitPlan = useQuitPlan()
  const closeToSmokeFree = useCloseToSmokeFree()
  const { leave } = useLeaveInFront()
  // Only the way in redirects.
  const hasShownPlan = useRef(false)
  if (quitPlan.activeQuitDate) hasShownPlan.current = true

  useEffect(() => {
    if (quitPlan.status !== 'ready' || quitPlan.activeQuitDate || hasShownPlan.current) return
    if (quitPlan.canStart) router.replace('/quit-plan/date')
    else router.replace({ pathname: '/area/[pillar]', params: { pillar: 'smokeFree' } })
  }, [quitPlan.status, quitPlan.activeQuitDate, quitPlan.canStart, router])

  // Stopped here, or on another phone while the page was open. `leave`: once, and not while the date page is on top.
  const isGone = quitPlan.status === 'ready' && !quitPlan.activeQuitDate && hasShownPlan.current
  useEffect(() => {
    if (!isGone) return undefined
    // A frame later: an open window closes first (AppModal).
    const frame = requestAnimationFrame(() => leave(closeToSmokeFree))
    return () => cancelAnimationFrame(frame)
  }, [closeToSmokeFree, isGone, leave])

  return (
    <QuitPlanScreen
      onBack={() => closeQuitScreen(router)}
      onChangeDate={() => router.push({ pathname: '/quit-plan/date', params: { mode: 'change' } })}
      onClosed={() => leave(closeToSmokeFree)}
    />
  )
}

// Expo Router requires a default export for route files.
export default QuitPlanRoute

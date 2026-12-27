import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { dateKey } from '../../../checkInAnswers'

// A timer pauses in the background and doesn't follow a clock change, so it never waits longer than this.
const maxWaitMs = 60 * 60 * 1000

// A second after the next local midnight.
const msUntilNextDay = (now: Date): number =>
  Math.min(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime() + 1000, maxWaitMs)

/** The calendar date ("YYYY-MM-DD"), not the 04:00 check-in day: read again at midnight and on every return to the app. */
export const useCalendarDay = (now: () => Date): string => {
  const [day, setDay] = useState(() => dateKey(now()))
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const refresh = () => {
      clearTimeout(timer)
      setDay(dateKey(now()))
      timer = setTimeout(refresh, msUntilNextDay(now()))
    }
    refresh()
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState === 'active') refresh()
    })
    return () => {
      clearTimeout(timer)
      subscription.remove()
    }
  }, [now])
  return day
}

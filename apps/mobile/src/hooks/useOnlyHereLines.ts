import { useEffect, useState } from 'react'
import { onlyHereLines, type OnlyHereLine } from '../signOutOnlyHere'

const readLimitMs = 1000

// Null while they are read. A read that takes too long shows every line: none is hidden because the app can't tell.
// `signal` stops it then, and when the screen goes: "Sign out" can only be tapped once there are lines, so no read starts
// after the tap, when it could open the new, empty database.
export const useOnlyHereLines = (read: ((signal: AbortSignal) => Promise<readonly OnlyHereLine[]>) | undefined): readonly OnlyHereLine[] | null => {
  const [lines, setLines] = useState<readonly OnlyHereLine[] | null>(read ? null : [])

  useEffect(() => {
    if (!read) return undefined
    let isActive = true
    const reading = new AbortController()
    const show = (shown: readonly OnlyHereLine[]) => {
      if (isActive) setLines((current) => current ?? shown)
    }
    const limit = setTimeout(() => {
      reading.abort()
      show(onlyHereLines)
    }, readLimitMs)
    read(reading.signal)
      .then(show, () => show(onlyHereLines))
      .finally(() => clearTimeout(limit))
    return () => {
      isActive = false
      reading.abort()
      clearTimeout(limit)
    }
  }, [read])

  return lines
}

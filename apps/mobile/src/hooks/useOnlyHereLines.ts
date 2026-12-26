import { useEffect, useState } from 'react'
import { onlyHereLines, type OnlyHereLine } from '../signOutOnlyHere'

const readLimitMs = 1000

// Null while they are read. A read that takes too long shows every line: none is hidden because the app can't tell.
export const useOnlyHereLines = (read: (() => Promise<readonly OnlyHereLine[]>) | undefined): readonly OnlyHereLine[] | null => {
  const [lines, setLines] = useState<readonly OnlyHereLine[] | null>(read ? null : [])

  useEffect(() => {
    if (!read) return undefined
    let isActive = true
    const show = (shown: readonly OnlyHereLine[]) => {
      if (isActive) setLines((current) => current ?? shown)
    }
    const limit = setTimeout(() => show(onlyHereLines), readLimitMs)
    read()
      .then(show, () => show(onlyHereLines))
      .finally(() => clearTimeout(limit))
    return () => {
      isActive = false
      clearTimeout(limit)
    }
  }, [read])

  return lines
}

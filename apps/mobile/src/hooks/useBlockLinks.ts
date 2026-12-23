import { useCallback, useEffect, useRef } from 'react'
import { appScreenLinks } from '../screenLinks'

/**
 * Runs a confirmed deletion or sign-out with links and reminder taps blocked (RF-140). The block ends with the work,
 * however it ends, and when the screen goes; a wipe that began keeps it until the app has reset.
 */
export const useBlockLinks = (): ((work: () => Promise<void>) => Promise<void>) => {
  const releases = useRef(new Set<() => void>())
  useEffect(() => {
    const open = releases.current
    return () => {
      open.forEach((release) => release())
      open.clear()
    }
  }, [])
  return useCallback(async (work) => {
    const release = appScreenLinks.block()
    releases.current.add(release)
    try {
      await work()
    } finally {
      release()
      releases.current.delete(release)
    }
  }, [])
}

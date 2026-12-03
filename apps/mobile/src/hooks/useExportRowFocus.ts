import { useCallback, useRef, useState, type RefObject } from 'react'
import type { ScrollViewInstance } from 'react-native'
import { spacing } from '../consts'
import { takeExportRowFocusRequest } from '../exportRowFocus'
import { useReducedMotion } from './useReducedMotion'

export type ExportRowFocus = {
  // Me's scroll view.
  scrollRef: RefObject<ScrollViewInstance | null>
  // Goes up by one for each request; PrivacySection's Export row scrolls into view and takes focus on a change.
  focusExportRequest: number
  // Call each time Me comes back into view: takes the request the delete screens' export link left.
  onScreenFocus: () => void
  // Scrolls Me so that this y (within its content) is in view, a little below the top.
  scrollTo: (y: number) => void
}

/**
 * Me's side of the delete screens' export link (other-screens "Export my data"): Me lands with the Export my data row
 * in view and focused. No animation under reduced motion.
 */
export const useExportRowFocus = (): ExportRowFocus => {
  const scrollRef = useRef<ScrollViewInstance>(null)
  const [focusExportRequest, setFocusExportRequest] = useState(0)
  const isReducedMotion = useReducedMotion()
  const onScreenFocus = useCallback(() => {
    if (takeExportRowFocusRequest()) setFocusExportRequest((value) => value + 1)
  }, [])
  const scrollTo = useCallback(
    (y: number) => scrollRef.current?.scrollTo({ y: Math.max(0, y - spacing.section), animated: !isReducedMotion }),
    [isReducedMotion],
  )
  return { scrollRef, focusExportRequest, onScreenFocus, scrollTo }
}

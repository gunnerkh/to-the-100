import { useCallback, useRef } from 'react'
import type { ScrollViewInstance, ViewInstance } from 'react-native'
import { measureSpan } from '../measureSpan'
import { fieldOffset } from './useFieldInView'
import { useReducedMotion } from './useReducedMotion'

/**
 * Brings a message at the end of a page into view when it appears, just far enough; one in view already moves nothing.
 * `scrollRef` is for the page. `place` is for the view around the message, which must be there only with the message.
 */
export const useMessageInView = () => {
  const isReducedMotion = useReducedMotion()
  const scrollRef = useRef<ScrollViewInstance | null>(null)
  const messageRef = useRef<ViewInstance | null>(null)
  const onLayout = useCallback(async () => {
    const [view, content, message] = await Promise.all([scrollRef.current, scrollRef.current?.getInnerViewRef() ?? null, messageRef.current].map(measureSpan))
    if (!view || !content || !message) return
    const y = fieldOffset({ view, content, field: message }, 0)
    if (y !== null) scrollRef.current?.scrollTo({ y, animated: !isReducedMotion })
  }, [isReducedMotion])
  return { scrollRef, place: { ref: messageRef, onLayout: () => void onLayout() } }
}

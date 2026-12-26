import type { RefObject } from 'react'
import type { ScrollViewInstance, ViewInstance } from 'react-native'
import { measureSpan } from '../measureSpan'
import { useReducedMotion } from './useReducedMotion'
import { questionOffset } from './useSecondQuestion'

// Scrolls a row to the top of the view, or as near to it as the page can scroll. Call it once the page has its new height.
export const useScrollRowToTop = (scrollRef: RefObject<ScrollViewInstance | null>) => {
  const isReducedMotion = useReducedMotion()
  return async (row: ViewInstance | null) => {
    const [view, content, question] = await Promise.all([
      measureSpan(scrollRef.current),
      measureSpan(scrollRef.current?.getInnerViewRef() ?? null),
      measureSpan(row),
    ])
    if (view && content && question) scrollRef.current?.scrollTo({ y: questionOffset({ view, content, question }), animated: !isReducedMotion })
  }
}

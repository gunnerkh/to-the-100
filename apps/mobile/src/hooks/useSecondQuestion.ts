import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from 'react'
import { TextInput, useWindowDimensions, type ScrollViewInstance, type Text } from 'react-native'
import { focusNow } from '../accessibilityFocus'
import { maxFontSizeMultiplier, spacing, typography } from '../consts'
import { measureSpan, type Span } from '../measureSpan'
import { useReducedMotion } from './useReducedMotion'

// All measured in the window. `content` starts where the scroll starts.
export type QuestionPlace = { view: Span; content: Span; question: Span }

export const isLastLineInView = ({ view, question }: QuestionPlace, lineHeight: number): boolean =>
  question.bottom <= view.bottom && question.bottom - lineHeight >= view.top

// Where the question stands at the top of the view, or as near to it as the page can scroll.
export const questionOffset = ({ view, content, question }: QuestionPlace): number => {
  const furthest = content.bottom - content.top - (view.bottom - view.top)
  return Math.max(0, Math.min(question.top - content.top - spacing.screenPadding, furthest))
}

/**
 * The second question of a weekly review screen (section 15, RF-175): Continue stops once for it when it has not been in
 * view. Seen means that the last line of the question has been in view.
 */
export const useSecondQuestion = (scrollRef: RefObject<ScrollViewInstance | null>) => {
  const isReducedMotion = useReducedMotion()
  const { fontScale } = useWindowDimensions()
  const questionRef = useRef<ComponentRef<typeof Text> | null>(null)
  const isSeen = useRef(false)
  const hasStopped = useRef(false)
  // Continue has stopped, and the question has not been brought to the top yet.
  const isAwaited = useRef(false)
  // Continue has just put the question at the top, and the person has not touched the page since.
  const isHeldAtTop = useRef(false)
  const [stopCount, setStopCount] = useState(0)

  const measure = async (): Promise<QuestionPlace | null> => {
    const measured = questionRef.current
    if (!measured) return null
    const [view, content, question] = await Promise.all([
      measureSpan(scrollRef.current),
      measureSpan(scrollRef.current?.getInnerViewRef() ?? null),
      measureSpan(measured),
    ])
    return view && content && question && questionRef.current === measured ? { view, content, question } : null
  }

  const checkSeen = async () => {
    if (isSeen.current) return
    const place = await measure()
    const lineHeight = typography.sectionTitle * 1.3 * Math.min(fontScale, maxFontSizeMultiplier)
    if (place && isLastLineInView(place, lineHeight)) isSeen.current = true
  }

  const scrollToTop = async () => {
    const place = await measure()
    if (place) scrollRef.current?.scrollTo({ y: questionOffset(place), animated: !isReducedMotion })
  }

  const show = () => {
    isAwaited.current = false
    hasStopped.current = true
    isHeldAtTop.current = true
    void scrollToTop()
    focusNow(questionRef)
  }

  const latest = useRef({ checkSeen, scrollToTop, show })
  latest.current = { checkSeen, scrollToTop, show }

  // For a question on the page already: only after the typed number's field has closed.
  useEffect(() => {
    if (isAwaited.current) latest.current.show()
  }, [stopCount])

  const onMove = useCallback(() => void latest.current.checkSeen(), [])

  return {
    questionRef,
    onQuestionLayout: useCallback(() => {
      if (isAwaited.current) latest.current.show()
      void latest.current.checkSeen()
    }, []),
    // For the scroll view around it.
    page: useMemo(
      () => ({
        onMove,
        // Continue also closes the number pad, and the page gets taller after the scroll. A field that is typed in has
        // its own rule (RF-176).
        onLayout: () => {
          onMove()
          if (TextInput.State.currentlyFocusedInput()) isHeldAtTop.current = false
          if (isHeldAtTop.current) void latest.current.scrollToTop()
        },
        onTouchStart: () => {
          isHeldAtTop.current = false
        },
      }),
      [onMove],
    ),
    canStop: useCallback(() => !isSeen.current && !hasStopped.current && !(isAwaited.current && questionRef.current), []),
    // A question that isn't on the page yet has no place: `onQuestionLayout` goes on then.
    stop: useCallback(() => {
      isAwaited.current = true
      if (questionRef.current) setStopCount((count) => count + 1)
    }, []),
    // An answer tapped after a stop: the page must not move under the finger.
    letGo: useCallback(() => {
      isAwaited.current = false
      isHeldAtTop.current = false
    }, []),
    startVisit: useCallback(() => {
      isSeen.current = false
      hasStopped.current = false
      isAwaited.current = false
      isHeldAtTop.current = false
    }, []),
  }
}

export type SecondQuestionPage = ReturnType<typeof useSecondQuestion>['page']

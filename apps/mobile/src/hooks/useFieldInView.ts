import { useCallback, useEffect, useRef, type RefObject } from 'react'
import { Keyboard, TextInput, useWindowDimensions, type GestureResponderEvent, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native'
import { spacing, typography } from '../consts'
import { measureSpan, type Span } from '../measureSpan'
import { useReducedMotion } from './useReducedMotion'

// All measured in the window. `content` starts where the scroll starts.
export type FieldPlace = { view: Span; content: Span; field: Span }

const heightOf = (span: Span) => span.bottom - span.top

/**
 * Where to scroll so that the whole field is in view, just far enough; null when nothing has to move. A field taller
 * than the view shows its end. `labelReach`: how far above the field its label can start.
 */
export const fieldOffset = ({ view, content, field }: FieldPlace, labelReach: number): number | null => {
  const spare = heightOf(view) - heightOf(field)
  const isEndInView = field.bottom > view.top && field.bottom <= view.bottom
  if (heightOf(view) <= 0 || (isEndInView && (field.top >= view.top || spare < 0))) return null
  const isTopHidden = spare >= 0 && field.top < view.top
  const distance = isTopHidden
    ? field.top - Math.min(labelReach, spare) - view.top
    : field.bottom + Math.min(spacing.item, Math.max(0, spare)) - view.bottom
  return Math.max(0, view.top - content.top + distance)
}

const lineHeightAt = (fontScale: number) => typography.body * 1.3 * fontScale

// Two lines of body text: labels stand above their field, and long ones wrap.
const labelReachAt = (fontScale: number) => 2 * lineHeightAt(fontScale) + spacing.item

// A line around the tapped place. Near the end it reaches the end of the field.
const tappedLine = (field: Span, tappedAt: number, fontScale: number): Span => ({
  top: Math.max(field.top, field.top + tappedAt - lineHeightAt(fontScale)),
  bottom: Math.min(field.bottom, field.top + tappedAt + lineHeightAt(fontScale)),
})

/**
 * Keeps the field being typed in in view (RF-176): on focus, again when the keyboard has opened, and while the field
 * grows at its end. After that the person can scroll away. For the scroll view of a screen that ends above the keyboard.
 */
export const useFieldInView = (scrollRef: RefObject<ScrollViewInstance | null>) => {
  const isReducedMotion = useReducedMotion()
  const { fontScale } = useWindowDimensions()
  const focused = useRef<ReturnType<typeof TextInput.State.currentlyFocusedInput>>(null)
  // Infinity: not measured yet, so nothing counts as grown.
  const fieldHeight = useRef(Infinity)
  const hasScrolledAway = useRef(false)
  // The last touch, and where in the focused field it was: null when the field opened without a tap.
  const lastTouch = useRef<{ target: unknown; y: number } | null>(null)
  const tappedAt = useRef<number | null>(null)
  const tappedBefore = useRef<number | null>(null)
  const viewHeight = useRef(Infinity)

  const bringIntoView = async (reason: 'opened' | 'grew') => {
    const field = focused.current
    if (!field || TextInput.State.currentlyFocusedInput() !== field) return
    const [viewSpan, contentSpan, fieldSpan] = await Promise.all([
      measureSpan(scrollRef.current),
      measureSpan(scrollRef.current?.getInnerViewRef() ?? null),
      measureSpan(field),
    ])
    if (!viewSpan || !contentSpan || !fieldSpan) return
    const endBefore = fieldSpan.top + fieldHeight.current
    const hasGrown = heightOf(fieldSpan) > fieldHeight.current
    fieldHeight.current = heightOf(fieldSpan)
    // An end that was out of view: the person is correcting the middle of a long text.
    if (reason === 'grew' && !(hasGrown && endBefore > viewSpan.top && endBefore <= viewSpan.bottom)) return
    if (reason === 'grew') tappedAt.current = null
    const isTall = heightOf(fieldSpan) > heightOf(viewSpan)
    const y =
      isTall && tappedAt.current !== null
        ? fieldOffset({ view: viewSpan, content: contentSpan, field: tappedLine(fieldSpan, tappedAt.current, fontScale) }, 0)
        : fieldOffset({ view: viewSpan, content: contentSpan, field: fieldSpan }, labelReachAt(fontScale))
    if (y !== null) scrollRef.current?.scrollTo({ y, animated: !isReducedMotion })
  }
  const latest = useRef(bringIntoView)
  latest.current = bringIntoView

  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidShow', () => {
      hasScrolledAway.current = false
      void latest.current('opened')
    })
    return () => subscription.remove()
  }, [])

  return {
    // Comes up from any field inside.
    onFocus: useCallback(() => {
      focused.current = TextInput.State.currentlyFocusedInput()
      tappedAt.current = lastTouch.current?.target === focused.current ? (lastTouch.current?.y ?? null) : null
      tappedBefore.current = tappedAt.current
      lastTouch.current = null
      fieldHeight.current = Infinity
      hasScrolledAway.current = false
      void latest.current('opened')
    }, []),
    onScrollBeginDrag: useCallback(() => {
      hasScrolledAway.current = true
      // The finger came to scroll, not to tap.
      tappedAt.current = tappedBefore.current
      lastTouch.current = null
    }, []),
    onTouchStart: useCallback((event: GestureResponderEvent) => {
      const touch = { target: event.target, y: event.nativeEvent.locationY }
      lastTouch.current = touch
      tappedBefore.current = tappedAt.current
      // Another place in the field that is open already.
      if (focused.current && touch.target === TextInput.State.currentlyFocusedInput()) tappedAt.current = touch.y
    }, []),
    // On Android the screen makes room only after `keyboardDidShow`. More room moves nothing.
    onLayout: useCallback((event: LayoutChangeEvent) => {
      const { height } = event.nativeEvent.layout
      const isSmaller = height < viewHeight.current
      viewHeight.current = height
      if (isSmaller && !hasScrolledAway.current) void latest.current('opened')
    }, []),
    onContentSizeChange: useCallback(() => void latest.current('grew'), []),
  }
}

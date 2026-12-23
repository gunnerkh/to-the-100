import { useRef, type RefObject } from 'react'
import type { LayoutChangeEvent, ScrollViewInstance, ViewInstance } from 'react-native'
import { spacing } from '../consts'
import { useReducedMotion } from './useReducedMotion'

export type Span = { top: number; bottom: number }

type OffsetInput = {
  viewHeight: number
  // Measured in the same space as the others; its top is the start of the scroll.
  content: Span
  square: Span
  message: Span
  // Null when the button doesn't scroll: it is always in view then.
  button: Span | null
}

// Where to scroll so that the square, the message and, when all three fit, the button are in view. The last of them
// stands at the bottom, so as much of the box's text as possible stays in view above the square.
export const tickMessageOffset = ({ viewHeight, content, square, message, button }: OffsetInput): number => {
  const start = square.top - spacing.item
  const fits = (span: Span) => span.bottom + spacing.item - start <= viewHeight
  const last = button && fits(button) ? button : message
  return Math.max(0, Math.min(start, last.bottom + spacing.item - viewHeight) - content.top)
}

const measure = (ref: RefObject<ViewInstance | null>): Promise<Span | null> =>
  new Promise((resolve) => {
    if (!ref.current) resolve(null)
    else ref.current.measureInWindow((_x, top, _width, height) => resolve({ top, bottom: top + height }))
  })

export type ShowTickMessageInput = {
  // From the top of the square's line to the bottom of the box.
  squareReach: number
  doesButtonScroll: boolean
}

/**
 * Setup's health agreement (RF-177): a tap on the button without a tick brings the square and "Tick the box" into view.
 * The button can be fixed while the box is far below or above, so the tap would otherwise seem to do nothing.
 */
export const useShowTickMessage = ({ squareReach, doesButtonScroll }: ShowTickMessageInput) => {
  const isReducedMotion = useReducedMotion()
  const scrollRef = useRef<ScrollViewInstance | null>(null)
  const contentRef = useRef<ViewInstance | null>(null)
  const boxRef = useRef<ViewInstance | null>(null)
  const messageRef = useRef<ViewInstance | null>(null)
  const buttonRef = useRef<ViewInstance | null>(null)
  const viewHeight = useRef(0)
  const isWaiting = useRef(false)

  const scroll = async () => {
    const [content, box, message, button] = await Promise.all([contentRef, boxRef, messageRef, buttonRef].map(measure))
    if (!content || !box || !message) return
    const square = { top: box.bottom - squareReach, bottom: box.bottom }
    const y = tickMessageOffset({ viewHeight: viewHeight.current, content, square, message, button: doesButtonScroll ? (button ?? null) : null })
    scrollRef.current?.scrollTo({ y, animated: !isReducedMotion })
  }

  return {
    boxRef,
    messageRef,
    buttonRef,
    frame: {
      scrollRef,
      contentRef,
      onScrollLayout: (event: LayoutChangeEvent) => {
        viewHeight.current = event.nativeEvent.layout.height
      },
    },
    // On each tap without a tick. A message that isn't on the screen yet has no place: `onMessageLayout` goes on then.
    show: () => {
      if (messageRef.current) void scroll()
      else isWaiting.current = true
    },
    onMessageLayout: () => {
      if (!isWaiting.current) return
      isWaiting.current = false
      void scroll()
    },
  }
}

import { useRef, type RefObject } from 'react'
import type { LayoutChangeEvent, ScrollViewInstance, ViewInstance } from 'react-native'
import { spacing } from '../consts'
import { useReducedMotion } from './useReducedMotion'

export type Span = { top: number; bottom: number }

type OffsetInput = {
  viewHeight: number
  // Measured in the same space as the others; its top is the start of the scroll.
  content: Span
  // What must be seen first: the square with "Tick the box", or the message itself.
  first: Span
  message: Span
  // Null when the button doesn't scroll: it is always in view then.
  button: Span | null
}

// Where to scroll so that `first`, the message and, when all of it fits, the button are in view. The last of them stands
// at the bottom, so as much of the agreement as possible stays in view above.
export const agreementMessageOffset = ({ viewHeight, content, first, message, button }: OffsetInput): number => {
  const start = first.top - spacing.item
  const fits = (span: Span) => span.bottom + spacing.item - start <= viewHeight
  const last = button && fits(button) ? button : message
  return Math.max(0, Math.min(start, last.bottom + spacing.item - viewHeight) - content.top)
}

const measure = (ref: RefObject<ViewInstance | null>): Promise<Span | null> =>
  new Promise((resolve) => {
    if (!ref.current) resolve(null)
    else ref.current.measureInWindow((_x, top, _width, height) => resolve({ top, bottom: top + height }))
  })

// "Tick the box" and "Your choice wasn't saved": only one of them shows at a time.
export type AgreementMessage = 'tickBox' | 'saveError'

export type ShowAgreementMessageInput = {
  // From the top of the square's line to the bottom of the box.
  squareReach: number
  doesButtonScroll: boolean
}

/**
 * Setup's health agreement (RF-177): brings its messages into view, "Tick the box" together with the square. The button
 * can be fixed while the box is far below or above, so a tap would otherwise seem to do nothing.
 */
export const useShowAgreementMessage = ({ squareReach, doesButtonScroll }: ShowAgreementMessageInput) => {
  const isReducedMotion = useReducedMotion()
  const scrollRef = useRef<ScrollViewInstance | null>(null)
  const contentRef = useRef<ViewInstance | null>(null)
  const boxRef = useRef<ViewInstance | null>(null)
  const tickBoxRef = useRef<ViewInstance | null>(null)
  const saveErrorRef = useRef<ViewInstance | null>(null)
  const buttonRef = useRef<ViewInstance | null>(null)
  const viewHeight = useRef(0)
  const waitingFor = useRef<AgreementMessage | null>(null)
  const messageRefs = { tickBox: tickBoxRef, saveError: saveErrorRef }

  const scroll = async (kind: AgreementMessage) => {
    const [content, box, message, button] = await Promise.all([contentRef, boxRef, messageRefs[kind], buttonRef].map(measure))
    if (!content || !box || !message) return
    const first = kind === 'tickBox' ? { top: box.bottom - squareReach, bottom: box.bottom } : message
    const y = agreementMessageOffset({ viewHeight: viewHeight.current, content, first, message, button: doesButtonScroll ? (button ?? null) : null })
    scrollRef.current?.scrollTo({ y, animated: !isReducedMotion })
  }

  return {
    boxRef,
    buttonRef,
    frame: {
      scrollRef,
      contentRef,
      onScrollLayout: (event: LayoutChangeEvent) => {
        viewHeight.current = event.nativeEvent.layout.height
      },
    },
    // For the view around each message.
    place: (kind: AgreementMessage) => ({
      ref: messageRefs[kind],
      onLayout: () => {
        if (waitingFor.current !== kind) return
        waitingFor.current = null
        void scroll(kind)
      },
    }),
    // Each time the message is given. One that isn't on the screen yet has no place: `onLayout` above goes on then.
    show: (kind: AgreementMessage) => {
      const isShown = messageRefs[kind].current !== null
      waitingFor.current = isShown ? null : kind
      if (isShown) void scroll(kind)
    },
  }
}

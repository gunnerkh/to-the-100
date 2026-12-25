import { useRef } from 'react'
import type { LayoutChangeEvent, ScrollViewInstance, ViewInstance } from 'react-native'
import { spacing } from '../consts'
import { measureSpan, type Span } from '../measureSpan'
import { useReducedMotion } from './useReducedMotion'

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

// "Tick the box" and "Your choice wasn't saved": only one of them shows at a time.
export type AgreementMessage = 'tickBox' | 'saveError'

// A message can move the buttons, and a quick second tap must not land on another one (RF-179).
const connectPauseMs = 1000

export type ShowAgreementMessageInput = {
  // The tick box's square, in the middle of the box.
  squareSize: number
  doesButtonScroll: boolean
}

/**
 * Setup's health agreement (RF-177): brings its messages into view, "Tick the box" together with the square. The button
 * can be fixed while the box is far below or above, so a tap would otherwise seem to do nothing. What is in view already
 * doesn't move.
 */
export const useShowAgreementMessage = ({ squareSize, doesButtonScroll }: ShowAgreementMessageInput) => {
  const isReducedMotion = useReducedMotion()
  const scrollRef = useRef<ScrollViewInstance | null>(null)
  const contentRef = useRef<ViewInstance | null>(null)
  const boxRef = useRef<ViewInstance | null>(null)
  const tickBoxRef = useRef<ViewInstance | null>(null)
  const saveErrorRef = useRef<ViewInstance | null>(null)
  const buttonRef = useRef<ViewInstance | null>(null)
  const viewHeight = useRef(0)
  const waitingFor = useRef<AgreementMessage | null>(null)
  const appearedAt = useRef(-Infinity)
  const messageRefs = { tickBox: tickBoxRef, saveError: saveErrorRef }

  const scroll = async (kind: AgreementMessage) => {
    const [view, content, box, message, button] = await Promise.all([scrollRef, contentRef, boxRef, messageRefs[kind], buttonRef].map((ref) => measureSpan(ref.current)))
    if (!content || !box || !message) return
    const boxMiddle = (box.top + box.bottom) / 2
    const square = { top: boxMiddle - squareSize / 2, bottom: boxMiddle + squareSize / 2 }
    // With very large text the square and the message may not fit together: the message matters more.
    const fitsWithSquare = message.bottom - square.top + 2 * spacing.item <= viewHeight.current
    const first = kind === 'tickBox' && fitsWithSquare ? square : message
    // Already in view: a page that moves brings one button to where the other was (RF-179).
    if (view && first.top >= view.top && message.bottom <= view.bottom) return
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
    // For "Connect" only: a "no" always works at once (Dr. Fatima, 24 Dec).
    isConnectPaused: () => performance.now() - appearedAt.current < connectPauseMs,
    // For the view around each message.
    place: (kind: AgreementMessage) => ({
      ref: messageRefs[kind],
      onLayout: () => {
        if (waitingFor.current !== kind) return
        waitingFor.current = null
        appearedAt.current = performance.now()
        void scroll(kind)
      },
    }),
    // Each time the message is given. One that isn't on the screen yet has no place: `onLayout` above goes on then.
    show: (kind: AgreementMessage) => {
      const isShown = messageRefs[kind].current !== null
      waitingFor.current = isShown ? null : kind
      appearedAt.current = performance.now()
      if (isShown) void scroll(kind)
    },
  }
}

import { useRef } from 'react'
import type { LayoutChangeEvent, ScrollViewInstance } from 'react-native'
import { spacing } from '../../../consts'

/** Scrolls once, as far as needed to see the chosen day's week: with large text it can be below the window. */
export const useScrollToWeek = (isWanted: boolean) => {
  const scrollRef = useRef<ScrollViewInstance | null>(null)
  const isDone = useRef(false)
  const measured = useRef<{ windowHeight?: number; weeksTop?: number; weekEnd?: number }>({})
  // The three layouts come in any order.
  const measure = (part: typeof measured.current) => {
    Object.assign(measured.current, part)
    const { windowHeight, weeksTop, weekEnd } = measured.current
    if (!isWanted || isDone.current || windowHeight === undefined || weeksTop === undefined || weekEnd === undefined) return
    isDone.current = true
    const y = weeksTop + weekEnd + spacing.item - windowHeight
    if (y > 0) scrollRef.current?.scrollTo({ y, animated: false })
  }
  return {
    scrollRef,
    onWindowLayout: ({ nativeEvent: { layout } }: LayoutChangeEvent) => measure({ windowHeight: layout.height }),
    onWeeksLayout: ({ nativeEvent: { layout } }: LayoutChangeEvent) => measure({ weeksTop: layout.y }),
    onWeekLayout: ({ nativeEvent: { layout } }: LayoutChangeEvent) => measure({ weekEnd: layout.y + layout.height }),
  }
}

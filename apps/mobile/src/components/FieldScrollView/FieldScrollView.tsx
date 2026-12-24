import { useRef, type RefObject } from 'react'
import { ScrollView, type ScrollViewInstance, type ScrollViewProps } from 'react-native'
import { useFieldInView } from '../../hooks'

export type FieldScrollViewProps = Omit<ScrollViewProps, 'ref' | 'onFocus' | 'onScrollBeginDrag' | 'onTouchStart'> & {
  scrollRef?: RefObject<ScrollViewInstance | null>
}

// The scroll view of every screen with typing: the field being typed in stays in view (RF-176). A tap on a button works
// while the keyboard is open.
export const FieldScrollView = ({ scrollRef, onLayout, onContentSizeChange, ...props }: FieldScrollViewProps) => {
  const ownRef = useRef<ScrollViewInstance | null>(null)
  const ref = scrollRef ?? ownRef
  const fieldInView = useFieldInView(ref)
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      {...props}
      ref={ref}
      onFocus={fieldInView.onFocus}
      onTouchStart={fieldInView.onTouchStart}
      onScrollBeginDrag={fieldInView.onScrollBeginDrag}
      onLayout={(event) => {
        onLayout?.(event)
        fieldInView.onLayout(event)
      }}
      onContentSizeChange={(width, height) => {
        onContentSizeChange?.(width, height)
        fieldInView.onContentSizeChange()
      }}
    />
  )
}

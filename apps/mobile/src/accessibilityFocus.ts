import { AccessibilityInfo, findNodeHandle } from 'react-native'

// Anything screen-reader focus can go to: a view, a text, a text field or a button.
export type FocusTarget = Parameters<typeof findNodeHandle>[0]
export type FocusRef = { readonly current: FocusTarget | undefined }

const nodeOf = (ref: FocusRef | undefined) => (ref?.current ? findNodeHandle(ref.current) : null)

// Moves screen-reader focus to `ref` straight away, or to `fallbackRef` when `ref` is not on the screen. Does nothing
// when neither is.
export const focusNow = (ref: FocusRef, fallbackRef?: FocusRef): void => {
  const node = nodeOf(ref) ?? nodeOf(fallbackRef)
  if (node) AccessibilityInfo.setAccessibilityFocus(node)
}

// The same one frame later: after an announcement (so VoiceOver doesn't cut it off) or after the view has just
// appeared or been un-hidden (iOS can drop focus set in the same commit, RF-88). Returns the frame, for
// cancelAnimationFrame in an effect's clean-up.
export const focusOn = (ref: FocusRef, fallbackRef?: FocusRef): number =>
  requestAnimationFrame(() => focusNow(ref, fallbackRef))

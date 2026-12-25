import { useLayoutEffect, useRef } from 'react'
import { focusNow } from './accessibilityFocus'
import type * as AppModalModule from './components/AppModal'
import type { AppModalProps } from './components/AppModal'

let removedWhileOpen = 0

// AppModal, counting each one that is removed while it is open: the test renderer has no iOS accessibility tree to
// lose, so this is what a test can see. Use it as `jest.mock('./components/AppModal', () => …createWatchedAppModal())`.
export const createWatchedAppModal = (): Pick<typeof AppModalModule, 'AppModal'> => {
  const { AppModal } = jest.requireActual<typeof AppModalModule>('./components/AppModal')
  const WatchedAppModal = (props: AppModalProps) => {
    const isOpen = useRef(false)
    useLayoutEffect(() => {
      isOpen.current = props.visible
    }, [props.visible])
    useLayoutEffect(
      () => () => {
        if (isOpen.current) removedWhileOpen += 1
      },
      [],
    )
    return <AppModal {...props} />
  }
  return { AppModal: WatchedAppModal }
}

// Starts at zero: the clean-up after an earlier test can remove an open window.
export const watchWindows = () => {
  removedWhileOpen = 0
  return { expectNoneRemovedOpen: () => expect(removedWhileOpen).toBe(0) }
}

// AppModal that tells of its closing a frame later, as iOS does (`onDismiss`): the test renderer never does. Nothing comes
// from a window that is gone by then.
export const createDismissingAppModal = (): Pick<typeof AppModalModule, 'AppModal'> => {
  const { AppModal } = jest.requireActual<typeof AppModalModule>('./components/AppModal')
  const DismissingAppModal = (props: AppModalProps) => {
    const wasOpen = useRef(false)
    const latest = useRef(props)
    latest.current = props
    useLayoutEffect(() => {
      const isClosing = wasOpen.current && !props.visible
      wasOpen.current = props.visible
      if (!isClosing) return undefined
      const frame = requestAnimationFrame(() => {
        if (latest.current.returnFocusRef) focusNow(latest.current.returnFocusRef)
      })
      return () => cancelAnimationFrame(frame)
    }, [props.visible])
    return <AppModal {...props} />
  }
  return { AppModal: DismissingAppModal }
}

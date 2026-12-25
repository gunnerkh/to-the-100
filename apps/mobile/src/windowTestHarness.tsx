import { useLayoutEffect, useRef } from 'react'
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

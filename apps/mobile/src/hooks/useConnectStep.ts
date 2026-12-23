import { useCallback, useEffect, useState } from 'react'
import { noteConnectStepShown, type ConnectStepOpener } from '../connectStepReturn'
import { useLeaveOnce } from './useLeaveOnce'
import { useOnboarding } from './useOnboarding'

export type ConnectStepOptions = {
  onClose: () => void
  // From the row and the links, without the agreement.
  opensAtOnce?: boolean
}

/**
 * The step that connects Apple Health or Health Connect takes the place of the health agreement after a "yes" that
 * counts, if this phone isn't connected (permissions 7.1). Only for the agreement opened from Me, Home or an area page,
 * never in Snap or say.
 */
export const useConnectStep = ({ onClose, opensAtOnce = false }: ConnectStepOptions) => {
  const { checkHealthLink } = useOnboarding()
  // Set once: a "yes" given here decides by the check below, also when the app hears of it first.
  const [openedFrom] = useState<ConnectStepOpener>(opensAtOnce ? 'link' : 'agreement')
  const [isOpen, setIsOpen] = useState(opensAtOnce)
  const leave = useLeaveOnce()

  useEffect(() => {
    if (isOpen) noteConnectStepShown(openedFrom)
  }, [isOpen, openedFrom])

  const onAgreed = useCallback(() => {
    void checkHealthLink().then((link) => {
      if (link === 'notConnected') setIsOpen(true)
      else leave(onClose)
    })
  }, [checkHealthLink, leave, onClose])

  return { isOpen, onAgreed }
}

import type { HealthSaveRefusal } from '@tothe100/platform-storage'
import { useRef, useState } from 'react'
import { useBloodSugarChoice, type Notice, type SaveBloodSugarChoice } from '../../../hooks'

export type LeaveOutChoice = {
  isOn: boolean
  saveError: Notice | null
  change: (isOn: boolean) => void
}

/**
 * The state of the switch "Leave blood sugar out of my score" (health-numbers 5.2). For the whole entry, not for its first
 * step: a save can fail while the second step shows. `unreadIsLeftOut` is used until the saved readings are read.
 */
export const useLeaveOutSwitch = (save: SaveBloodSugarChoice, onRefused: (refusedAs: HealthSaveRefusal) => void, unreadIsLeftOut: boolean): LeaveOutChoice => {
  const { isLeftOut, saveError, choose } = useBloodSugarChoice(save, onRefused, unreadIsLeftOut)
  // Shown while it is saved: a switch that waits jumps back under the finger.
  const [pending, setPending] = useState<boolean | null>(null)
  const changes = useRef(0)
  const change = async (isOn: boolean) => {
    changes.current += 1
    const own = changes.current
    setPending(isOn)
    await choose(isOn)
    // An earlier change must not clear a later one: after on, off, on it would show "off" for a moment.
    if (own === changes.current) setPending(null)
  }
  return { isOn: pending ?? isLeftOut, saveError, change: (isOn) => void change(isOn) }
}

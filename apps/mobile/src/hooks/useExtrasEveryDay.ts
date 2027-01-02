import { useRef, useState, useSyncExternalStore } from 'react'
import type { ExtrasEveryDaySetting } from '../extrasEveryDay'
import { newNotice, type Notice } from './useReadOnShow'

/** Whether Extras show every day. Follows a change at once. */
export const useExtrasEveryDay = (setting: Pick<ExtrasEveryDaySetting, 'isOn' | 'onChange'>): boolean => useSyncExternalStore(setting.onChange, setting.isOn)

export type ExtrasEveryDaySwitch = {
  isOn: boolean
  // Set while the last tap couldn't be saved.
  failed: Notice | null
  turn: (isOn: boolean) => void
}

/** The switch: it shows the tap while it is being saved, and goes back when that fails. */
export const useExtrasEveryDaySwitch = (setting: Pick<ExtrasEveryDaySetting, 'isOn' | 'onChange' | 'turn'>): ExtrasEveryDaySwitch => {
  const saved = useExtrasEveryDay(setting)
  const [tapped, setTapped] = useState<boolean | null>(null)
  const [failed, setFailed] = useState<Notice | null>(null)
  // Only the answer to the last tap counts.
  const lastTap = useRef(0)
  const turn = (isOn: boolean) => {
    lastTap.current += 1
    const tap = lastTap.current
    const finish = (notice: Notice | null) => {
      if (lastTap.current !== tap) return
      setTapped(null)
      setFailed(notice)
    }
    setTapped(isOn)
    setting.turn(isOn).then(
      () => finish(null),
      () => finish(newNotice()),
    )
  }
  return { isOn: tapped ?? saved, failed, turn }
}

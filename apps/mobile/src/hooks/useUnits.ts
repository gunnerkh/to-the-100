import { useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { unitsForRegion, type LengthUnit, type Units, type WeightUnit } from '../measureUnits'
import type { UnitSetting } from '../unitChoice'
import { useOnboarding } from './useOnboarding'
import { newNotice, type Notice } from './useReadOnShow'

export type UnitChoiceSetting = Pick<UnitSetting, 'units' | 'chooseWeight' | 'chooseLength' | 'onChange'>

const subscribeToNothing = () => () => undefined

const useUnitsOf = (setting: UnitChoiceSetting | undefined, region: string | null): Units => {
  const regionUnits = useMemo(() => unitsForRegion(region), [region])
  return useSyncExternalStore(setting?.onChange ?? subscribeToNothing, setting?.units ?? (() => regionUnits))
}

/** The units in use: every screen with a height, weight or waist follows a change at once. */
export const useUnits = (): Units => {
  const { services } = useOnboarding()
  return useUnitsOf(services.units, services.region)
}

export type UnitChoiceControl = {
  units: Units
  // Set while the last tap couldn't be saved.
  failed: Notice | null
  chooseWeight: (unit: WeightUnit) => void
  chooseLength: (unit: LengthUnit) => void
}

/** One tap saves, then changes; when it can't be saved, the unit stays. One of these for each group of answers. */
export const useUnitChoice = (setting: UnitChoiceSetting): UnitChoiceControl => {
  const units = useUnitsOf(setting, null)
  const [failed, setFailed] = useState<Notice | null>(null)
  // Only the answer to the last tap counts.
  const lastTap = useRef(0)
  const save = (work: Promise<void>) => {
    lastTap.current += 1
    const tap = lastTap.current
    const finish = (notice: Notice | null) => {
      if (lastTap.current === tap) setFailed(notice)
    }
    work.then(
      () => finish(null),
      () => finish(newNotice()),
    )
  }
  return {
    units,
    failed,
    chooseWeight: (unit) => save(setting.chooseWeight(unit)),
    chooseLength: (unit) => save(setting.chooseLength(unit)),
  }
}

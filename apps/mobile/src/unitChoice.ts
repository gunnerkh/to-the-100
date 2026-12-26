import type { LengthUnit, Units, WeightUnit } from './measureUnits'
import { lengthUnitKey, weightUnitKey, type WipeMarkerStore } from './sync/localDataWipe'

/** `null`: no choice was made, so that unit follows the phone's region. It is stored as no key. */
export type UnitChoices = { weight: WeightUnit | null; length: LengthUnit | null }

const noChoices: UnitChoices = { weight: null, length: null }

// A value this build doesn't know reads as no choice.
const choicesOf = (weight: string | null, length: string | null): UnitChoices => ({
  weight: weight === 'kg' || weight === 'lb' ? weight : null,
  length: length === 'cm' || length === 'ftIn' ? length : null,
})

/** The stored choices, for the export. */
export const readUnitChoices = async (store: Pick<WipeMarkerStore, 'getItem'>): Promise<UnitChoices> => {
  const [weight, length] = await Promise.all([store.getItem(weightUnitKey), store.getItem(lengthUnitKey)])
  return choicesOf(weight, length)
}

export type UnitSetting = {
  /** The units in use now: the same object until one changes. */
  units: () => Units
  /** Save first, then change. They reject when the choice could not be saved: nothing changes then. */
  chooseWeight: (unit: WeightUnit) => Promise<void>
  chooseLength: (unit: LengthUnit) => Promise<void>
  /** For every return to the app: reads choices that could not be read, and follows a change of the region. */
  refresh: () => Promise<void>
  /** A wipe removed the keys: the units follow the region again. */
  forget: () => void
  onChange: (listener: () => void) => () => void
}

export type UnitSettingDependencies = {
  store: Pick<WipeMarkerStore, 'getItem' | 'setItem'>
  /** Reads without waiting, so the first screen already has the right units. May throw. */
  readNow: (key: string) => string | null
  regionUnits: () => Units
}

/** The units on this phone (language-and-units.md 3), kept like the language: never sent to the account, gone after a wipe. */
export const createUnitSetting = ({ store, readNow, regionUnits }: UnitSettingDependencies): UnitSetting => {
  const listeners = new Set<() => void>()
  let choices = noChoices
  // False while secure storage could not be read.
  let isKnown = false
  try {
    choices = choicesOf(readNow(weightUnitKey), readNow(lengthUnitKey))
    isKnown = true
  } catch {
    // The region's units meanwhile; `refresh` reads them again.
  }
  const unitsNow = (): Units => {
    const region = regionUnits()
    return { weight: choices.weight ?? region.weight, length: choices.length ?? region.length }
  }
  let units = unitsNow()
  // One write at a time, so the last choice is the one that stays.
  let lastWrite: Promise<void> = Promise.resolve()

  const apply = () => {
    const next = unitsNow()
    if (next.weight === units.weight && next.length === units.length) return
    units = next
    listeners.forEach((listener) => listener())
  }

  const choose = (key: string, change: Partial<UnitChoices>, value: string): Promise<void> => {
    const work = lastWrite.then(async () => {
      await store.setItem(key, value)
      choices = { ...choices, ...change }
      apply()
    })
    lastWrite = work.catch(() => undefined)
    return work
  }

  return {
    units: () => units,
    chooseWeight: (weight) => choose(weightUnitKey, { weight }, weight),
    chooseLength: (length) => choose(lengthUnitKey, { length }, length),
    refresh: async () => {
      if (!isKnown) {
        try {
          const stored = await readUnitChoices(store)
          // A choice made meanwhile wins.
          if (!isKnown) choices = { weight: choices.weight ?? stored.weight, length: choices.length ?? stored.length }
          isKnown = true
        } catch {
          // Still not readable: the next return to the app tries again.
        }
      }
      apply()
    },
    forget: () => {
      choices = noChoices
      isKnown = true
      apply()
    },
    onChange: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

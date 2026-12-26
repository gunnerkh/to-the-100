import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'

export type TypedNumber = {
  save: () => void
  // Saves what is typed and leaves the field as it is. Without it, `save` is used.
  saveAndStay?: () => void
  drop: () => void
}

export type TypedNumbers = {
  add: (field: Required<TypedNumber>) => () => void
  saveAll: () => void
  saveAllAndStay: () => void
  dropAll: () => void
}

// Null outside a screen that saves on leaving: the field then saves only by itself.
export const TypedNumbersContext = createContext<TypedNumbers | null>(null)

const createTypedNumbers = (): TypedNumbers => {
  const fields = new Set<Required<TypedNumber>>()
  return {
    add: (field) => {
      fields.add(field)
      return () => {
        fields.delete(field)
      }
    },
    saveAll: () => fields.forEach((field) => field.save()),
    saveAllAndStay: () => fields.forEach((field) => field.saveAndStay()),
    dropAll: () => fields.forEach((field) => field.drop()),
  }
}

/**
 * The number fields on a screen. A button outside the list doesn't take focus from a field, so the field's own save on
 * `onBlur` can come too late or never: the screen saves or drops what is typed before it leaves (RF-168).
 */
export const useTypedNumbers = (): TypedNumbers => {
  const [typedNumbers] = useState(createTypedNumbers)
  return typedNumbers
}

export const useTypedNumber = (field: TypedNumber): void => {
  const typedNumbers = useContext(TypedNumbersContext)
  const latest = useRef(field)
  latest.current = field
  useEffect(
    () =>
      typedNumbers?.add({
        save: () => latest.current.save(),
        saveAndStay: () => (latest.current.saveAndStay ?? latest.current.save)(),
        drop: () => latest.current.drop(),
      }),
    [typedNumbers],
  )
}

// For a screen that saves as the person goes: the phone can close the app in the background, without an `onBlur`. A
// screen where only "Save" saves must not use it.
export const useSaveOnAppLeave = ({ saveAllAndStay }: TypedNumbers): void => {
  useEffect(() => {
    let wasActive = true
    const subscription = AppState.addEventListener('change', (state) => {
      const isActive = state === 'active'
      if (wasActive && !isActive) saveAllAndStay()
      wasActive = isActive
    })
    return () => subscription.remove()
  }, [saveAllAndStay])
}

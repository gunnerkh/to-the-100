import { createContext, useContext, useEffect, useRef, useState } from 'react'

export type TypedNumber = {
  save: () => void
  drop: () => void
}

export type TypedNumbers = {
  add: (field: TypedNumber) => () => void
  saveAll: () => void
  dropAll: () => void
}

// Null outside a screen that saves on leaving: the field then saves only by itself.
export const TypedNumbersContext = createContext<TypedNumbers | null>(null)

const createTypedNumbers = (): TypedNumbers => {
  const fields = new Set<TypedNumber>()
  return {
    add: (field) => {
      fields.add(field)
      return () => {
        fields.delete(field)
      }
    },
    saveAll: () => fields.forEach((field) => field.save()),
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
  useEffect(() => typedNumbers?.add({ save: () => latest.current.save(), drop: () => latest.current.drop() }), [typedNumbers])
}

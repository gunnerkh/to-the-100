export type ChangeSignal = {
  notify: () => void
  // Returns an unsubscribe function.
  subscribe: (listener: () => void) => () => void
}

export const createChangeSignal = (): ChangeSignal => {
  const listeners = new Set<() => void>()
  return {
    notify: () => [...listeners].forEach((listener) => listener()),
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

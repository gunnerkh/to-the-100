// Tells the app that the health-data decision in the consents table changed outside onboarding: a grant or a
// withdrawal from Me, Snap or say, or the consent screens (bug A4). The table stays the one source of truth;
// listeners read it again rather than receive a copy of the decision.
export type HealthConsentChanges = {
  notify: () => void
  // Returns an unsubscribe function.
  subscribe: (listener: () => void) => () => void
}

export const createHealthConsentChanges = (): HealthConsentChanges => {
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

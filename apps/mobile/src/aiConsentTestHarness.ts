// Test helper only: nothing in the app imports this file.
import type { AiConsentGate, AiConsentStatus } from './aiConsent'

export type MemoryAiConsentGate = AiConsentGate & {
  decisions: { granted: boolean; language: string }[]
  beforeReadCalls: number
  current: AiConsentStatus
  // The next decide() rejects once (a storage error).
  failNextDecide: () => void
}

// An AI consent gate in memory: `decide(true)` makes the status 'granted', `decide(false)` makes it 'needed'.
export const createMemoryAiConsentGate = (initial: AiConsentStatus = 'granted'): MemoryAiConsentGate => {
  let shouldFail = false
  const gate: MemoryAiConsentGate = {
    decisions: [],
    beforeReadCalls: 0,
    current: initial,
    failNextDecide: () => {
      shouldFail = true
    },
    status: async () => gate.current,
    hasHealthConsent: async () => true,
    decide: async (granted, language) => {
      if (shouldFail) {
        shouldFail = false
        throw new Error('storage failed')
      }
      gate.decisions.push({ granted, language })
      gate.current = granted ? 'granted' : 'needed'
    },
    beforeRead: async () => {
      gate.beforeReadCalls += 1
    },
  }
  return gate
}

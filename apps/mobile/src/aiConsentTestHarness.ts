// Test helper only: nothing in the app imports this file.
import { StorageError } from '@tothe100/platform-storage'
import type { AiConsentGate, AiConsentStatus } from './aiConsent'
import type { ConsentMarket } from './consts'

export type MemoryAiConsentGate = AiConsentGate & {
  decisions: { granted: boolean; language: string }[]
  // Health-data decisions in order (true = grant).
  healthDecisions: boolean[]
  beforeReadCalls: number
  current: AiConsentStatus
  hasHealth: boolean
  // The next decide(), grantHealth() or withdrawHealth() rejects once (a storage error).
  failNextDecide: () => void
}

export type MemoryAiConsentGateOptions = {
  hasHealth?: boolean
  market?: ConsentMarket
}

// An AI consent gate in memory with the data layer's rules (decision 44, consent ruling 3): `decide(true)` makes
// the status 'granted' and needs the health-data consent; `withdrawHealth` turns AI reading off too; `grantHealth`
// never turns it back on. The status is 'needed' while health is off.
export const createMemoryAiConsentGate = (
  initial: AiConsentStatus = 'granted',
  { hasHealth = true, market = 'default' }: MemoryAiConsentGateOptions = {},
): MemoryAiConsentGate => {
  let shouldFail = false
  const failOnce = () => {
    if (!shouldFail) return
    shouldFail = false
    throw new Error('storage failed')
  }
  const gate: MemoryAiConsentGate = {
    market,
    decisions: [],
    healthDecisions: [],
    beforeReadCalls: 0,
    current: hasHealth ? initial : 'needed',
    hasHealth,
    failNextDecide: () => {
      shouldFail = true
    },
    status: async () => (gate.hasHealth ? gate.current : 'needed'),
    hasHealthConsent: async () => gate.hasHealth,
    decide: async (granted, language) => {
      failOnce()
      if (granted && !gate.hasHealth) throw new StorageError('healthConsentRequired', 'decision 44')
      gate.decisions.push({ granted, language })
      gate.current = granted ? 'granted' : 'needed'
    },
    beforeRead: async () => {
      gate.beforeReadCalls += 1
    },
    grantHealth: async () => {
      failOnce()
      gate.healthDecisions.push(true)
      gate.hasHealth = true
    },
    withdrawHealth: async () => {
      failOnce()
      const aiWithdrawn = gate.current !== 'needed' && gate.hasHealth
      gate.healthDecisions.push(false)
      gate.hasHealth = false
      if (aiWithdrawn) gate.decisions.push({ granted: false, language: 'cascade' })
      gate.current = 'needed'
      return { aiWithdrawn }
    },
  }
  return gate
}

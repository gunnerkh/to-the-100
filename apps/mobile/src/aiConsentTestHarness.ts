// Test helper only: nothing in the app imports this file.
import { StorageError } from '@tothe100/platform-storage'
import type { AiConsentGate, AiConsentStatus, HealthSetting, HealthText } from './aiConsent'
import type { ConsentMarket } from './consts'

export type MemoryAiConsentGate = AiConsentGate & {
  decisions: { granted: boolean; language: string }[]
  // Health-data decisions in order (true = grant).
  healthDecisions: boolean[]
  // The market and language of every answer to the health-data text.
  healthAnswers: { market: ConsentMarket; language: string }[]
  beforeReadCalls: number
  current: AiConsentStatus
  hasHealth: boolean
  // Set: the health row's state while health doesn't count ('askAgain', 'updateApp'). An answer clears it.
  paused: HealthSetting['state']
  needsAppUpdate: HealthText['needsAppUpdate']
  isCountryChanged: HealthText['isCountryChanged']
  isTextChanged: HealthText['isTextChanged']
  // The next decide(), answerHealth() or withdrawHealth() rejects once (a storage error).
  failNextDecide: () => void
}

export type MemoryAiConsentGateOptions = {
  hasHealth?: boolean
  market?: ConsentMarket
}

// An AI consent gate in memory with the data layer's rules (decision 44, consent ruling 3): `decide(true)` makes
// the status 'granted' and needs the health-data consent; a health "no" turns AI reading off too; a health
// "yes" never turns it back on. The status is 'needed' while health is off.
export const createMemoryAiConsentGate = (
  initial: AiConsentStatus = 'granted',
  { hasHealth = true, market = 'ww' }: MemoryAiConsentGateOptions = {},
): MemoryAiConsentGate => {
  let shouldFail = false
  const failOnce = () => {
    if (!shouldFail) return
    shouldFail = false
    throw new Error('storage failed')
  }
  const gate: MemoryAiConsentGate = {
    healthText: async () => ({ market, needsAppUpdate: gate.needsAppUpdate, isCountryChanged: gate.isCountryChanged, isTextChanged: gate.isTextChanged }),
    healthSetting: async () => ({ state: gate.hasHealth ? 'granted' : gate.paused, hasAiGrant: gate.current !== 'needed', country: market }),
    paused: null,
    needsAppUpdate: false,
    isCountryChanged: false,
    isTextChanged: false,
    decisions: [],
    healthDecisions: [],
    healthAnswers: [],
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
    answerHealth: async ({ granted, market: shown, language }) => {
      if (!granted) await gate.withdrawHealth(language)
      else failOnce()
      gate.healthAnswers.push({ market: shown, language })
      if (!granted) return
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
    // The country's own rules are tested with the real gate (country.test.tsx).
    changeCountry: async () => {
      throw new Error('not in this fake')
    },
  }
  return gate
}

// Test helper only: nothing in the app imports this file.
import { StorageError } from '@tothe100/platform-storage'
import type { AiConsentGate, AiConsentStatus, HealthSetting, HealthText } from './aiConsent'
import type { ConsentMarket } from './consts'

export type MemoryAiConsentGate = AiConsentGate & {
  decisions: { granted: boolean; language: string }[]
  // The country of the text each decision was made on; null when none was shown.
  decisionMarkets: (ConsentMarket | null)[]
  // Set: another phone changed this; the sync after a refused read brings it.
  statusAfterSync: AiConsentStatus | null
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
  reason: HealthText['reason']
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
    healthText: async () => ({ market, needsAppUpdate: gate.needsAppUpdate, reason: gate.reason }),
    healthSetting: async () => ({ state: gate.hasHealth ? 'granted' : gate.paused, country: market }),
    paused: null,
    needsAppUpdate: false,
    reason: null,
    decisions: [],
    decisionMarkets: [],
    statusAfterSync: null,
    healthDecisions: [],
    healthAnswers: [],
    beforeReadCalls: 0,
    current: hasHealth ? initial : 'needed',
    hasHealth,
    failNextDecide: () => {
      shouldFail = true
    },
    status: async () => (gate.hasHealth ? gate.current : 'needed'),
    readingState: async () => {
      if (gate.current !== 'granted') return 'off'
      if (gate.hasHealth) return 'on'
      return gate.paused === 'updateApp' ? 'pausedUpdate' : gate.paused === 'askAgain' ? 'paused' : 'off'
    },
    statusAfterRefusal: async () => {
      if (gate.statusAfterSync) gate.current = gate.statusAfterSync
      return gate.status()
    },
    hasHealthConsent: async () => gate.hasHealth,
    decide: async (granted, language, shown) => {
      failOnce()
      if (granted && !gate.hasHealth) throw new StorageError('healthConsentRequired', 'decision 44')
      gate.decisions.push({ granted, language })
      gate.decisionMarkets.push(shown)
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
      if (aiWithdrawn) gate.decisionMarkets.push(null)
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

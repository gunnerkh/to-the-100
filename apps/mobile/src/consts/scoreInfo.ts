import type { TranslationKey } from '@tothe100/core-i18n'
import type { PillarId } from '@tothe100/core-scoring'

// Content for area detail and How your score works (pillar-detail 12, 14). TODO(Hirao, Halimat): move to the
// versioned content file with the scoring config (build note 20.4), with each source's DOI.

export type EvidenceLevel = 'strong' | 'moderate' | 'early'

// Pillar-detail 14.2, accepted by Dr. Fatima on 1 Dec 2026 (F1).
export const evidenceByPillar: Record<PillarId, EvidenceLevel> = {
  activity: 'strong',
  fitness: 'strong',
  smokeFree: 'strong',
  healthNumbers: 'strong',
  food: 'moderate',
  sleep: 'moderate',
  body: 'moderate',
  alcohol: 'moderate',
  mood: 'moderate',
  familyFriends: 'moderate',
  purpose: 'early',
}

export const evidenceWordKeys = {
  strong: 'scoreInfo.evidence.strong',
  moderate: 'scoreInfo.evidence.moderate',
  early: 'scoreInfo.evidence.early',
} as const satisfies Record<EvidenceLevel, TranslationKey>

export const evidenceMeaningKeys = {
  strong: 'scoreInfo.evidenceMeaning.strong',
  moderate: 'scoreInfo.evidenceMeaning.moderate',
  early: 'scoreInfo.evidenceMeaning.early',
} as const satisfies Record<EvidenceLevel, TranslationKey>

// Authors, year and journal are never translated (pillar-detail 12). No links yet: the DOIs come with the content
// file, so nothing on these screens needs the internet in this build.
export const researchSources: Record<PillarId, readonly string[]> = {
  activity: ['Ekelund et al., BMJ 2019', 'Paluch et al., Lancet Public Health 2022'],
  fitness: ['Mandsager et al., JAMA Netw Open 2018', 'Momma et al., Br J Sports Med 2022'],
  sleep: ['Cappuccio et al., Sleep 2010'],
  body: ['Global BMI Mortality Collaboration, Lancet 2016'],
  food: ['Shan et al., JAMA Intern Med 2023'],
  smokeFree: ['Jha et al., NEJM 2013', 'Lloyd-Jones et al., Circulation 2022'],
  alcohol: ['Zhao et al., JAMA Netw Open 2023'],
  mood: ['Cuijpers et al., Am J Psychiatry 2014'],
  familyFriends: ['Wang et al., Nat Hum Behav 2023', 'Holt-Lunstad et al., PLoS Med 2010'],
  purpose: ['Alimujiang et al., JAMA Netw Open 2019'],
  healthNumbers: ['Lloyd-Jones et al., Circulation 2022'],
}

export const pillarIds: readonly PillarId[] = [
  'activity',
  'fitness',
  'sleep',
  'body',
  'food',
  'smokeFree',
  'alcohol',
  'mood',
  'familyFriends',
  'purpose',
  'healthNumbers',
]

export const isPillarId = (value: string | undefined): value is PillarId => pillarIds.includes(value as PillarId)

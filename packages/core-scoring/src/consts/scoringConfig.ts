import type { PillarId } from '../types'

export type CountryAlcoholConfig = {
  standardDrinkGrams: number
  weeklyLimitDrinks: { male: number; female: number }
  heavyDayDrinks: { male: number; female: number }
}

export type BmiBand = { from: number; to: number; under65: number; age65Plus: number }

export type ScoringConfig = {
  version: string
  minPillarsForScore: number
  levels: { good: number; great: number }
  weights: Record<PillarId, number>
  components: {
    activity: { steps: number; activeMinutes: number; sitting: number; tv: number }
    food: { goodGroups: number; limitFoods: number }
    fitness: { cardio: number; cardioEstimateCap: number; strength: number; functional: number }
    healthNumbers: { bloodPressure: number; bloodSugar: number; cholesterol: number; measuredPoint: number; validDays: number }
    sleep: { duration: number; regularity: number; rested: number }
    familyFriends: { socialDays: number; closePeople: number; groups: number }
    body: { bmi: number; waistToHeight: number }
    mood: { trend: number; who5: number; practice: number }
  }
  minimumData: {
    stepDays: number
    foodLoggedDays: number
    alcoholDaysAnswered: number
    sleepNights: number
    restedAnswers: number
    moodTaps: number
    familyWeeksAnswered: number
  }
  steps: { zeroAt: number; fullAtUnder60: number; fullAt60Plus: number; pushesZeroAt: number; pushesFullAt: number }
  activeMinutesFullAt: number
  smokeFree: {
    never: number
    quit15Plus: number
    quit5To15: number
    quit1To5: number
    quitUnder1: number
    vapeOnly: number
    current: number
    smokingAtHomePenalty: number
    quitModeSmokingDaysForCurrent: number
  }
  sleepDuration: Array<{ upTo: number; inclusive: boolean; points: number }>
  sleepDurationAbove: number
  bmiBands: BmiBand[]
  countries: Record<string, CountryAlcoholConfig>
}

const defaultAlcohol: CountryAlcoholConfig = {
  standardDrinkGrams: 10,
  weeklyLimitDrinks: { male: 14, female: 7 },
  heavyDayDrinks: { male: 6, female: 4 },
}

/** Scoring config v1. Values marked provisional in the scoring spec need advisor sign-off. */
export const scoringConfigV1: ScoringConfig = {
  version: 'v1',
  minPillarsForScore: 6,
  levels: { good: 0.45, great: 0.8 },
  weights: {
    activity: 15,
    food: 15,
    smokeFree: 13,
    fitness: 10,
    healthNumbers: 10,
    sleep: 8,
    familyFriends: 8,
    alcohol: 6,
    body: 6,
    mood: 6,
    purpose: 3,
  },
  components: {
    activity: { steps: 8, activeMinutes: 5, sitting: 1, tv: 1 },
    food: { goodGroups: 10, limitFoods: 5 },
    fitness: { cardio: 5, cardioEstimateCap: 2, strength: 3, functional: 2 },
    healthNumbers: { bloodPressure: 4, bloodSugar: 3, cholesterol: 3, measuredPoint: 1, validDays: 365 },
    sleep: { duration: 4, regularity: 3, rested: 1 },
    familyFriends: { socialDays: 4, closePeople: 2, groups: 2 },
    body: { bmi: 3, waistToHeight: 3 },
    mood: { trend: 3, who5: 2, practice: 1 },
  },
  minimumData: {
    stepDays: 4,
    foodLoggedDays: 3,
    alcoholDaysAnswered: 4,
    sleepNights: 4,
    restedAnswers: 3,
    moodTaps: 8,
    familyWeeksAnswered: 2,
  },
  steps: { zeroAt: 4000, fullAtUnder60: 10000, fullAt60Plus: 8000, pushesZeroAt: 1000, pushesFullAt: 3000 },
  activeMinutesFullAt: 150,
  smokeFree: {
    never: 13,
    quit15Plus: 13,
    quit5To15: 11,
    quit1To5: 9,
    quitUnder1: 6,
    vapeOnly: 3,
    current: 0,
    smokingAtHomePenalty: 2,
    quitModeSmokingDaysForCurrent: 3,
  },
  sleepDuration: [
    { upTo: 5, inclusive: false, points: 0 },
    { upTo: 6, inclusive: false, points: 1 },
    { upTo: 7, inclusive: false, points: 2.5 },
    { upTo: 8, inclusive: true, points: 4 },
    { upTo: 9, inclusive: true, points: 3 },
  ],
  sleepDurationAbove: 2,
  bmiBands: [
    { from: 0, to: 18.5, under65: 1, age65Plus: 0.5 },
    { from: 18.5, to: 22, under65: 3, age65Plus: 2 },
    { from: 22, to: 25, under65: 3, age65Plus: 3 },
    { from: 25, to: 30, under65: 1.5, age65Plus: 3 },
    { from: 30, to: 35, under65: 0.5, age65Plus: 1.5 },
    { from: 35, to: Number.POSITIVE_INFINITY, under65: 0, age65Plus: 0.5 },
  ],
  countries: {
    default: defaultAlcohol,
    AZ: defaultAlcohol,
    JP: defaultAlcohol,
  },
}

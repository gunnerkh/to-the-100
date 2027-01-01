import type { ClosePeopleAnswer, ComponentId, PillarId, WorkoutKind } from '../types'

/** Linear range for `lerp`: 0 at or below `from`, 1 at or above `to`. */
export type LerpRange = { from: number; to: number }

/** Valid range of an input; values outside it are clamped. */
export type InputRange = { min: number; max: number }

/** Points for values up to `upTo` (strictly below it unless `inclusive`). Bands are in ascending order. */
export type UpperBand = { upTo: number; inclusive: boolean; points: number }

export type UpperBandTable = { bands: UpperBand[]; pointsAbove: number }

/** Points for values at or above `atLeast`. Bands are in descending order; values below the last band score 0. */
export type LowerBand = { atLeast: number; points: number }

/** Points at given values, linear in between; `pointsAbove` applies beyond the last point. */
export type PiecewisePoint = { at: number; points: number }

export type PiecewiseTable = { points: PiecewisePoint[]; pointsAbove: number }

export type CountryAlcoholConfig = {
  standardDrinkGrams: number
  weeklyLimitDrinks: { male: number; female: number }
  heavyDayDrinks: { male: number; female: number }
}

/** A local clock time, 24-hour. */
export type ClockTime = { hour: number; minute: number }

export type BmiBand = { from: number; to: number; younger: number; older: number }

export type ComponentMaxima = { [P in PillarId]: Record<ComponentId<P>, number> }

export type ScoringConfig = {
  version: string
  /**
   * The day this config version was locked, "YYYY-MM-DD". Set once and never changed after; the app shows it as
   * "Method version {version} · {date}", formatted per locale (architecture 6.1).
   */
  releasedOn: string
  /**
   * What changed in how scores are calculated in this version, one plain line per change, for the team and the
   * method page. The user-facing "Scoring updated" lines are written from these and translated in the content file
   * (`scoreChanges.<version>`, pillar detail), not read from here.
   */
  releaseNotes: readonly string[]
  minPillarsForScore: number
  /**
   * The check-in day (scoring spec 5): it runs from `dayStartsAt` to just before `dayStartsAt` on the next calendar
   * day, local time, so 00:30 still belongs to the evening before. `morningUntil` ends the morning window, in which the
   * check-in may still ask about yesterday. Read through `checkInDayFor` and `isMorningWindow`; never copied.
   */
  checkIn: { dayStartsAt: ClockTime; morningUntil: ClockTime }
  levels: { good: number; great: number }
  weights: Record<PillarId, number>
  /** Maximum points per component. Each pillar's maxima add up to its weight. */
  components: ComponentMaxima
  /** Rolling windows (scoring spec section 5). Check-in windows end with today, so a check-in counts the same day. */
  windows: {
    activityDays: number
    sleepNights: number
    foodDays: number
    /** How long the last measured Food value counts in a break, from the newest logged day in it (scoring spec 5; provisional). */
    foodCarryDays: number
    drinkDays: number
    moodDays: number
    restedNights: number
    smokingDays: number
  }
  /**
   * How long weekly-review and periodic answers stay valid (scoring spec 5), in days. An answer older than its
   * validity is unmeasured, never zero. Weekly averages use the last `weeklyAverageWeeks` review weeks.
   */
  freshness: {
    sittingTvDays: number
    weeklyAverageWeeks: number
    who5Days: number
    purposeDays: number
    closePeopleDays: number
    groupsDays: number
    weightDays: number
    waistDays: number
    /** "Never" and "I used to"; "Yes" keeps counting (`isTobaccoAnswerCurrent`). */
    tobaccoMonths: number
  }
  minimumData: {
    stepDays: number
    foodLoggedDays: number
    alcoholDaysAnswered: number
    sleepNights: number
    restedAnswers: number
    moodTaps: number
    familyWeeksAnswered: number
    strengthWeeksAnswered: number
  }
  inputRanges: {
    daysPerWeek: InputRange
    hoursPerDay: InputRange
    vo2maxPercentile: InputRange
    moodTap: InputRange
    restedFace: InputRange
    who5Raw: InputRange
    purposeAnswer: InputRange
  }
  /** A longer workout recording was forgotten and is left out completely, before recordings are joined (6.1, 6.4). */
  workoutMaxMinutes: number
  activity: {
    steps: { zeroAt: number; fullAtYounger: number; fullAtOlder: number; olderFromAge: number }
    activeMinutes: LerpRange
    /**
     * Active minutes from recorded workouts (scoring spec 6.1). `timesCounted`: how often each minute counts, 0 = not
     * here.
     */
    workouts: { timesCounted: Record<WorkoutKind, 0 | 1 | 2> }
    sitting: UpperBandTable
    tv: UpperBandTable
  }
  food: { goodGroups: LerpRange; limitGroups: LerpRange }
  smokeFree: {
    never: number
    vapeOnly: number
    current: number
    quitYearBands: LowerBand[]
    smokingAtHomePenalty: number
    quitModeYears: number
    quitModeSmokingDaysForCurrent: number
  }
  /** `strengthDayMinMinutes`: recorded strength minutes, added together, that make a strength day (6.4). */
  fitness: { vo2maxPercentile: LerpRange; cardioEstimateMax: number; strengthDays: LerpRange; strengthDayMinMinutes: number }
  healthNumbers: { validDays: number }
  sleep: { duration: UpperBandTable; regularity: PiecewiseTable }
  familyFriends: {
    socialDays: LowerBand[]
    closePeople: Record<ClosePeopleAnswer, number>
    groups: { member: number; notMember: number }
    /** Calls count as half a day (scoring spec 6.7): effective days = days × (1 − callWeight × call share). */
    callWeight: number
    /** A skipped "in person or by phone?" follow-up scores as this share; storage keeps null (architecture 5.3.4, H1). */
    callShareWhenUnanswered: number
  }
  alcohol: {
    points: { none: number; lowAverage: number; withinLimit: number; overLimit: number }
    lowAverageWeeklyDrinks: number
  }
  body: { bmiBands: BmiBand[]; bmiOlderFromAge: number; waistToHeight: LerpRange }
  mood: { practiceDays: LowerBand[] }
  countries: Record<string, CountryAlcoholConfig>
}

const defaultAlcohol: CountryAlcoholConfig = {
  standardDrinkGrams: 10,
  weeklyLimitDrinks: { male: 14, female: 7 },
  heavyDayDrinks: { male: 6, female: 4 },
}

/**
 * The longest focus week in days (architecture 5.3.4, decision 8, H8): a review-day change makes one 4 to 10 days
 * long. Not part of the versioned `ScoringConfig`: the server's `public.focus_week_max_days()` and the phone's SQLite
 * checks (platform-storage migration 13) are built on it, so it cannot differ between method versions. The one phone
 * copy (RF-71); `focusWeekMaxDays.test.ts` fails if the server's value drifts from it.
 *
 * Changing it needs a new server migration and a new phone migration. Freeze phone migration 13 to a literal 10
 * first: it reads this constant, and a shipped migration's SQL must never change.
 */
export const focusWeekMaxDays = 10

/** Scoring config v1. Values marked provisional in the scoring spec need advisor sign-off. */
export const scoringConfigV1: ScoringConfig = {
  version: 'v1',
  releasedOn: '2027-01-01',
  releaseNotes: [
    'Smoke-free, quit mode (decision 54): the quit date still scores as smoking (0, level quitPlan); from the next check-in day (04:00) the user counts as quit less than 1 year, with the 1, 5 and 15-year steps on the anniversaries of the quit date. Smoking on 3 or more of the last 7 days within the first year counts as current again; the quit date itself is not counted.',
    'Smoke-free, quit mode for vape-only users (decision 59, Dr. Fatima 2 Dec 2026): up to and including the quit date the vape-only points stay (level quitPlan), so starting a plan never lowers the score. From the next check-in day the same steps as for smokers apply. Slips on 3 or more of the last 7 days within the first year count as vape-only again, never as current.',
    'Alcohol after "No or rarely" (Dr. Fatima, 26 Dec 2026): while any of the last 7 days has drinks in its check-in answer, the points come from the answered days as for anyone who drinks, and with fewer than 4 answered days Alcohol is not measured. Full points come once 7 days have passed since the last check-in with drinks.',
    'Weight and close people from setup (Dr. Fatima, 26 Dec 2026): they count from the day setup finished, for as long as the same answers in the weekly review (weight 90 days, close people 6 months), instead of forever. After that they are not measured, never 0. No points or limits change.',
    'Health numbers (RF-193, Dr. Fatima, 26 Dec 2026; provisional until a physician signs): a reading counts only when the answer about the doctor\'s target is "Yes", and then gives full points. With "No" or "Not sure" it is not measured, never 0. The latest reading still decides, so a newer "No" can take away the points of an earlier "Yes".',
    'Food in a break (SCO-003, founder and Dr. Fatima, 31 Dec 2026; provisional until a physician signs): with fewer than 3 logged days in the last 7, the last measured value counts until 14 days after the newest logged day in it, that day included. It changes once 3 logged days fall within 7. After that Food is not measured, never 0. No points or limits change.',
    'Activity and the wheelchair question (PRD-002, RF-249, founder and Dr. Fatima, 31 Dec 2026; provisional until a physician signs): steps are scored only after "No" to "Do you use a wheelchair?". After "Yes", and without an answer, Activity is not measured, never 0. Wheelchair pushes are never scored.',
    'Smoke-free, the age of the answer (RF-285, Dr. Fatima, 1 Jan 2027; for team builds until a physician signs): "Never" and "I used to" count for 13 months from the day they were given. After that Smoke-free is not measured, never 0, until the question is answered again. "Yes" keeps counting, and a running quit plan is not touched. A range ("1 to 5 years ago") moves to the next step only with a new answer; an exact quit date keeps its steps while the answer counts. No points change.',
  ],
  minPillarsForScore: 6,
  checkIn: { dayStartsAt: { hour: 4, minute: 0 }, morningUntil: { hour: 12, minute: 0 } },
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
    smokeFree: { tobaccoStatus: 13 },
    fitness: { cardio: 5, strength: 3, functional: 2 },
    healthNumbers: { bloodPressure: 4, bloodSugar: 3, cholesterol: 3 },
    sleep: { duration: 4, regularity: 3, rested: 1 },
    familyFriends: { socialDays: 4, closePeople: 2, groups: 2 },
    alcohol: { pattern: 6 },
    body: { bmi: 3, waistToHeight: 3 },
    mood: { trend: 3, who5: 2, practice: 1 },
    purpose: { purpose: 3 },
  },
  windows: { activityDays: 7, sleepNights: 7, foodDays: 7, foodCarryDays: 14, drinkDays: 7, moodDays: 30, restedNights: 7, smokingDays: 7 },
  // 4 months = 122 days, 6 months = 183 days (scoring spec 5).
  freshness: {
    sittingTvDays: 21,
    weeklyAverageWeeks: 4,
    who5Days: 60,
    purposeDays: 122,
    closePeopleDays: 183,
    groupsDays: 183,
    weightDays: 90,
    waistDays: 180,
    tobaccoMonths: 13,
  },
  minimumData: {
    stepDays: 4,
    foodLoggedDays: 3,
    alcoholDaysAnswered: 4,
    sleepNights: 4,
    restedAnswers: 3,
    moodTaps: 8,
    familyWeeksAnswered: 2,
    strengthWeeksAnswered: 2,
  },
  inputRanges: {
    daysPerWeek: { min: 0, max: 7 },
    hoursPerDay: { min: 0, max: 24 },
    vo2maxPercentile: { min: 0, max: 100 },
    moodTap: { min: 1, max: 5 },
    restedFace: { min: 1, max: 5 },
    who5Raw: { min: 0, max: 25 },
    purposeAnswer: { min: 1, max: 4 },
  },
  // The values for recorded workouts are provisional until a physician signs (spec 13, item 15).
  workoutMaxMinutes: 480,
  activity: {
    steps: { zeroAt: 4000, fullAtYounger: 10000, fullAtOlder: 8000, olderFromAge: 60 },
    activeMinutes: { from: 0, to: 150 },
    workouts: {
      timesCounted: {
        running: 2,
        interval: 2,
        walking: 1,
        hiking: 1,
        cycling: 1,
        swimming: 1,
        rowing: 1,
        elliptical: 1,
        stairs: 1,
        dance: 1,
        sport: 1,
        wheelchair: 1,
        strength: 0,
        gentle: 0,
        other: 0,
      },
    },
    sitting: {
      bands: [
        { upTo: 6, inclusive: false, points: 1 },
        { upTo: 8, inclusive: true, points: 0.5 },
      ],
      pointsAbove: 0,
    },
    tv: {
      bands: [
        { upTo: 3, inclusive: false, points: 1 },
        { upTo: 4, inclusive: true, points: 0.5 },
      ],
      pointsAbove: 0,
    },
  },
  food: {
    goodGroups: { from: 1, to: 4 },
    limitGroups: { from: 0, to: 2 },
  },
  smokeFree: {
    never: 13,
    vapeOnly: 3,
    current: 0,
    quitYearBands: [
      { atLeast: 15, points: 13 },
      { atLeast: 5, points: 11 },
      { atLeast: 1, points: 9 },
      { atLeast: 0, points: 6 },
    ],
    smokingAtHomePenalty: 2,
    quitModeYears: 1,
    quitModeSmokingDaysForCurrent: 3,
  },
  fitness: {
    vo2maxPercentile: { from: 10, to: 75 },
    cardioEstimateMax: 2,
    strengthDays: { from: 0, to: 2 },
    strengthDayMinMinutes: 10,
  },
  healthNumbers: { validDays: 365 },
  sleep: {
    duration: {
      bands: [
        { upTo: 5, inclusive: false, points: 0 },
        { upTo: 6, inclusive: false, points: 1 },
        { upTo: 7, inclusive: false, points: 2.5 },
        { upTo: 8, inclusive: true, points: 4 },
        { upTo: 9, inclusive: true, points: 3 },
      ],
      pointsAbove: 2,
    },
    regularity: {
      points: [
        { at: 30, points: 3 },
        { at: 60, points: 2 },
        { at: 90, points: 1 },
      ],
      pointsAbove: 0,
    },
  },
  familyFriends: {
    socialDays: [
      { atLeast: 5, points: 4 },
      { atLeast: 3, points: 3 },
      { atLeast: 1, points: 1.5 },
      { atLeast: 0, points: 0 },
    ],
    closePeople: { '0': 0, '1-2': 1, '3-5': 1.5, '6+': 2 },
    groups: { member: 2, notMember: 0 },
    callWeight: 0.5,
    callShareWhenUnanswered: 0.5,
  },
  alcohol: {
    points: { none: 6, lowAverage: 4, withinLimit: 2, overLimit: 0 },
    lowAverageWeeklyDrinks: 7,
  },
  body: {
    bmiBands: [
      { from: 0, to: 18.5, younger: 1, older: 0.5 },
      { from: 18.5, to: 22, younger: 3, older: 2 },
      { from: 22, to: 25, younger: 3, older: 3 },
      { from: 25, to: 30, younger: 1.5, older: 3 },
      { from: 30, to: 35, younger: 0.5, older: 1.5 },
      { from: 35, to: Number.POSITIVE_INFINITY, younger: 0, older: 0.5 },
    ],
    bmiOlderFromAge: 65,
    waistToHeight: { from: 0.5, to: 0.6 },
  },
  mood: {
    practiceDays: [
      { atLeast: 3, points: 1 },
      { atLeast: 1, points: 0.5 },
      { atLeast: 0, points: 0 },
    ],
  },
  countries: {
    default: defaultAlcohol,
    AZ: defaultAlcohol,
    JP: defaultAlcohol,
  },
}

/**
 * The config the app scores with today. Callers that mean "whatever is current" use this, never a numbered config, so
 * shipping v2 is one line here. Only code that must read an old version on purpose (an old snapshot's own config,
 * tests pinning v1's values) names `scoringConfigV1`. `currentScoringConfig.test.ts` keeps it that way.
 */
export const currentScoringConfig: ScoringConfig = scoringConfigV1

/**
 * Every scoring config version that has shipped, oldest first; the last one is `currentScoringConfig`. Shipping v2
 * adds it here as well. Home's "Scoring updated" line (score display rules row 6) compares today's score under the
 * current config with the one before it (Hirao, #423 review, answer 1), so a version is never removed from this list.
 */
export const scoringConfigHistory: readonly ScoringConfig[] = [scoringConfigV1]

/** The config version shipped just before `config` in `history`; null for the first one or a config not in it. */
export const previousScoringConfigOf = (config: ScoringConfig, history: readonly ScoringConfig[] = scoringConfigHistory): ScoringConfig | null => {
  const index = history.findIndex((entry) => entry.version === config.version)
  return index > 0 ? (history[index - 1] ?? null) : null
}

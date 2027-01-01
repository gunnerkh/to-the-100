export type PillarId =
  | 'activity'
  | 'food'
  | 'smokeFree'
  | 'fitness'
  | 'healthNumbers'
  | 'sleep'
  | 'familyFriends'
  | 'alcohol'
  | 'body'
  | 'mood'
  | 'purpose'

/** Component IDs per pillar. A typo in a component ID fails to compile. */
export type ComponentIdByPillar = {
  activity: 'steps' | 'activeMinutes' | 'sitting' | 'tv'
  food: 'goodGroups' | 'limitFoods'
  smokeFree: 'tobaccoStatus'
  fitness: 'cardio' | 'strength' | 'functional'
  healthNumbers: 'bloodPressure' | 'bloodSugar' | 'cholesterol'
  sleep: 'duration' | 'regularity' | 'rested'
  familyFriends: 'socialDays' | 'closePeople' | 'groups'
  alcohol: 'pattern'
  body: 'bmi' | 'waistToHeight'
  mood: 'trend' | 'who5' | 'practice'
  purpose: 'purpose'
}

export type ComponentId<P extends PillarId = PillarId> = ComponentIdByPillar[P]

export type Sex = 'female' | 'male' | 'unspecified'

export type Level = 'gettingStarted' | 'good' | 'great' | 'quitPlan' | 'notMeasured'

export type TargetRangeAnswer = 'yes' | 'no' | 'notSure'

export type HealthNumberInput = {
  // From the date entered to the check-in day; -1 for a reading saved between midnight and 04:00 with the new date.
  measuredDaysAgo: number
  inTargetRange: TargetRangeAnswer
}

export type ClosePeopleAnswer = '0' | '1-2' | '3-5' | '6+'

/** The kinds of recorded workout. The health readers map every type of Apple Health and Health Connect to one. */
export type WorkoutKind =
  | 'strength'
  | 'walking'
  | 'running'
  | 'hiking'
  | 'cycling'
  | 'swimming'
  | 'rowing'
  | 'elliptical'
  | 'stairs'
  | 'interval'
  | 'dance'
  | 'sport'
  | 'wheelchair'
  // Yoga, Pilates, stretching, tai chi, breathing, warming up and cooling down.
  | 'gentle'
  | 'other'

export type TobaccoStatus = 'never' | 'formerSmoker' | 'vapeOnly' | 'current'

/**
 * Pre-aggregated inputs for one day. The input builder (outside this package)
 * reads the local database, applies the rolling windows and drops values past
 * their validity period (scoring spec section 5). Counts are passed so the
 * engine can apply the minimum-data rules itself.
 */
export type ScoringInput = {
  /** Null when the birth year was skipped: age-banded rules then use the general adult range (spec section 10). */
  ageYears: number | null
  sex: Sex
  country: string
  /** "Do you use a wheelchair?": null when not answered. Only "No" scores steps (scoring spec 6.1, `countsSteps`). */
  wheelchair: boolean | null
  activity?: {
    stepDays: number
    avgDailySteps?: number | null
    activeMinutesWeek?: number | null
    sittingHoursPerDay?: number | null
    tvHoursPerDay?: number | null
  }
  food?: {
    loggedDays: number
    /** Null without a logged day. */
    avgGoodGroups: number | null
    avgLimitGroups: number | null
    /** Set while the last measured value counts in a break (scoring spec 5): the days after today it still does, 0 on the last. */
    carriedDaysLeft?: number
    /** Food was logged before, but no logged day counts now. */
    hasEarlierAnswers?: boolean
  }
  tobacco?: {
    status: TobaccoStatus
    yearsSinceQuit?: number | null
    smokingAtHome: boolean
    smokingDaysLast7?: number | null
    /**
     * Set by `tobaccoInputForQuitPlan` for a vape-only user in quit mode who still counts as vape-only (up to the
     * quit date, or back after 3-of-7 slips). Shows level `quitPlan`; the points stay the vape-only points.
     */
    inQuitPlan?: boolean
  }
  fitness?: {
    vo2maxPercentile?: number | null
    vo2maxSource?: 'measured' | 'estimate'
    strengthDaysPerWeek?: number | null
    /** Weeks with a strength answer or a recorded strength day in the last 4. Strength needs `minimumData.strengthWeeksAnswered`. */
    weeksAnswered: number
  }
  healthNumbers?: {
    bloodPressure?: HealthNumberInput | null
    bloodSugar?: HealthNumberInput | null
    cholesterol?: HealthNumberInput | null
    /**
     * "Leave blood sugar out of my score" (HN8, Dr. Fatima's health numbers ruling 9): the component is unmeasured, never
     * zero. Anyone may choose it, for any reason; no diagnosis is stored or asked. Replaces the old diabetes flag.
     */
    bloodSugarLeftOut?: boolean
  }
  sleep?: {
    nights: number
    avgHours: number
    midpointSdMinutes?: number | null
    regularityTrusted?: boolean
    restedAnswers?: number
    avgRested?: number | null
  }
  familyFriends?: {
    weeksAnswered: number
    socialDaysAvg?: number | null
    closePeople?: ClosePeopleAnswer | null
    inGroup?: boolean | null
  }
  alcohol?: {
    /** "No or rarely", and no drinks in the drinks window: full points without a minimum of answered days. */
    nonDrinker: boolean
    daysAnswered: number
    totalDrinks7d: number
    maxDrinksOneDay: number
  }
  body?: {
    bmi?: number | null
    waistToHeight?: number | null
  }
  mood?: {
    taps30d: number
    avgMood?: number | null
    who5Raw?: number | null
    practiceDaysPerWeek?: number | null
  }
  purpose?: {
    avgAnswer?: number | null
  }
}

export type ComponentResult<P extends PillarId = PillarId> = {
  id: ComponentId<P>
  max: number
  earned: number | null
}

/** What a Building count is counted in (pillar detail 4.3). */
export type ProgressUnit = 'days' | 'nights' | 'taps' | 'weeks'

/**
 * Progress toward the minimum data of the pillar's count-gated required part (scoring spec 5).
 * `have` counts only entries the engine can score, so `have >= need` exactly when that part is measured.
 */
export type PillarProgress = {
  have: number
  need: number
  unit: ProgressUnit
  /** Food only: `have` is 0 now, but it was logged before, so it is Building and never Not added. */
  hasEarlierAnswers?: boolean
}

export type PillarResult = {
  id: PillarId
  weight: number
  measured: boolean
  earned: number
  available: number
  fraction: number | null
  level: Level
  components: ComponentResult[]
  /**
   * Null when one answer measures the pillar for this user, so it can never be Building:
   * Smoke-free (quit mode included), Body, Purpose, Health numbers, non-drinkers, a close-people answer,
   * a VO2 max value, a WHO-5 answer.
   */
  progress: PillarProgress | null
}

export type ScoreResult = {
  score: number | null
  measuredCount: number
  totalPillars: number
  pillars: PillarResult[]
  configVersion: string
}

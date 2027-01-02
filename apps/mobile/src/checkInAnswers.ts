import { checkInDayFor, isMorningWindow, currentScoringConfig, type ClockTime, type ScoringConfig } from '@tothe100/core-scoring'
import type { CheckInAnswers, CheckInRecord } from '@tothe100/platform-storage'
import { clockTimeFormat } from './locale'
import { toggleChange } from './onboardingFlow'

// The daily check-in (docs/design/daily-check-in.md, 1.0 for build). Answers are saved on every tap, each
// with the local day it is for, in the backend wire format. Chip IDs follow tools/ai-eval/src/taxonomy.ts.
//
// **A question nobody answered is null, never "no".** Every helper below keeps that rule:
// - goodGroups: null = question 1 not answered, [] = "None of these"
// - limitAnswer: null = question 2 not answered, false = "No"; true with no chip is not an answer yet
// - drinks: null = not answered, 0 = "None"; smokeFree: null = not answered, false = "I slipped"
// - sleepStart/sleepEnd: null until the user confirms; the usual times are only a suggestion
// - moodTags, extras: null unless a chip is on

export type GoodGroup = 'vegetables' | 'fruit' | 'wholeGrains' | 'beansLentilsSoy' | 'nutsSeeds' | 'fishSeafood' | 'healthyOils'

export type LimitGroup = 'processedMeat' | 'sugaryDrinks' | 'friedOrFastFood' | 'sweetsPastries' | 'verySalty'

export type MoodTag = 'work' | 'sleep' | 'family' | 'health' | 'money' | 'other'

export type ExtraType = 'waterGoal' | 'sunscreen' | 'timeOutdoors' | 'sauna' | 'mindfulMinutes' | 'hobby' | 'adventure'

// Minutes after local midnight.
export type SleepTimes = { fellAsleep: number; wokeUp: number }

export type CheckInCardId = 'sleep' | 'mood' | 'drinks' | 'food' | 'smokeFree'

export type AnswersPatch = Partial<CheckInAnswers>

/** A day's answers, and whether a confirmed log filled in the number of drinks (RF-212). */
export type DayAnswers = CheckInAnswers & Pick<CheckInRecord, 'drinksFromLog'>

// What a tap changes, worked out from the day's answers. After a health erase it runs again on the answers read after it
// (RF-165), so a tap on a list passes this on, never the finished list.
export type AnswersChange = (answers: DayAnswers) => AnswersPatch

export const emptyAnswers: CheckInAnswers = {
  mood: null,
  moodTags: null,
  rested: null,
  drinks: null,
  smokeFree: null,
  goodGroups: null,
  limitAnswer: null,
  limitGroups: null,
  extras: null,
  sleepStart: null,
  sleepEnd: null,
}

// Question 2 is answered by "No", or by "Yes" plus at least one chip.
export const isLimitAnswered = ({ limitAnswer, limitGroups }: CheckInAnswers): boolean =>
  limitAnswer === false || (limitAnswer === true && (limitGroups?.length ?? 0) > 0)

/** Both food questions answered: only such a day counts for Food (scoring spec 5). */
export const isFoodComplete = (answers: CheckInAnswers): boolean => answers.goodGroups !== null && isLimitAnswered(answers)

/** Food was started on this day, but one question is still open. "Yes" without a chosen food is open too. */
export const isFoodHalfAnswered = (answers: CheckInAnswers): boolean => !isFoodComplete(answers) && (answers.goodGroups !== null || answers.limitAnswer !== null)

// One answered question makes a card answered (footer line and Home's count).
export const isCardAnswered = (card: CheckInCardId, answers: CheckInAnswers | null): boolean => {
  if (!answers) return false
  switch (card) {
    case 'sleep':
      // A rested face alone does not confirm the times, but it does answer the card.
      return answers.sleepStart !== null || answers.rested !== null
    case 'mood':
      return answers.mood !== null
    case 'drinks':
      return answers.drinks !== null
    case 'food':
      return answers.goodGroups !== null || isLimitAnswered(answers)
    case 'smokeFree':
      return answers.smokeFree !== null
  }
}

// "Clear" sets every question in the card back to "not answered".
export const clearPatch: Record<CheckInCardId, AnswersPatch> = {
  sleep: { sleepStart: null, sleepEnd: null, rested: null },
  mood: { mood: null, moodTags: null },
  drinks: { drinks: null },
  food: { goodGroups: null, limitAnswer: null, limitGroups: null },
  smokeFree: { smokeFree: null },
}

const nullIfEmpty = <Item>(items: readonly Item[]): Item[] | null => (items.length === 0 ? null : [...items])

// The four toggles below decide on their first run whether the tap chose or removed the chip (toggleChange).
export const toggleMoodTag = (tag: MoodTag): AnswersChange => {
  const toggle = toggleChange<string>(tag)
  // Shown only under a mood: without one (deleted meanwhile) the tag is not saved, and no mood is filled in (RF-165).
  return ({ mood, moodTags }) => (mood === null ? {} : { moodTags: nullIfEmpty(toggle(moodTags ?? [])) })
}

export const toggleExtra = (extra: ExtraType): AnswersChange => {
  const toggle = toggleChange<string>(extra)
  return ({ extras }) => ({ extras: nullIfEmpty(toggle(extras ?? [])) })
}

// "None of these" turns the other chips off and the other way round. Turning every chip off leaves question 1
// unanswered again, not "None of these".
export const toggleGoodGroup = (chip: GoodGroup | 'none'): AnswersChange => {
  if (chip === 'none') {
    let isChosen: boolean | undefined
    return ({ goodGroups }) => {
      const isOn = goodGroups?.length === 0
      isChosen ??= !isOn
      return { goodGroups: isChosen ? [] : isOn ? null : goodGroups }
    }
  }
  const toggle = toggleChange<string>(chip)
  return ({ goodGroups }) => {
    const next = toggle(goodGroups ?? [])
    return { goodGroups: next.length === (goodGroups?.length ?? 0) ? goodGroups : nullIfEmpty(next) }
  }
}

// "No" hides the chips and clears any that were on. "Yes" keeps chips already chosen.
export const answerLimit =
  (isYes: boolean): AnswersChange =>
  ({ limitGroups }) =>
    isYes ? { limitAnswer: true, limitGroups: limitGroups ?? [] } : { limitAnswer: false, limitGroups: null }

// After "Yes", [] is stored as "Yes, no chip yet" (wire format), which is still not an answer. A chosen chip says "Yes" by
// itself: after a health erase the "Yes" before it is gone, and the server takes no chip without it.
export const toggleLimitGroup = (chip: LimitGroup): AnswersChange => {
  const toggle = toggleChange<string>(chip)
  return ({ limitAnswer, limitGroups }) => {
    const next = toggle(limitGroups ?? [])
    return next.length > 0 ? { limitAnswer: true, limitGroups: next } : { limitGroups: limitAnswer === true ? [] : limitGroups }
  }
}

// Only the time that was changed: the other one is the day's own, or the usual one when the day has none.
export const changeSleepTime =
  (day: string, key: keyof SleepTimes, minutes: number, usual: SleepTimes): AnswersChange =>
  (answers) =>
    sleepWindowFor(day, { ...(sleepTimesOf(answers) ?? usual), [key]: minutes })

// ---- Days ----------------------------------------------------------------------------------------------

const pad = (value: number) => String(value).padStart(2, '0')

export const dateKey = (date: Date): string => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

const dayParts = (day: string) => {
  const [year = 1970, month = 1, date = 1] = day.split('-').map(Number)
  return { year, month, date }
}

export const dateOf = (day: string): Date => {
  const { year, month, date } = dayParts(day)
  return new Date(year, month - 1, date, 12)
}

export const addDays = (day: string, days: number): string => {
  const date = dateOf(day)
  date.setDate(date.getDate() + days)
  return dateKey(date)
}

// MF-18: the app can stay open across the check-in day start (04:00) and the end of the morning window (12:00). The
// check-in reads the day again at the next of these, local time (the phone's time zone, like checkInDayFor), a second
// after it. Never more than an hour ahead, so a timer paused in the background or a clock change catches up soon.
export const checkInClockMaxWaitMs = 60 * 60 * 1000

export const msUntilCheckInChange = (now: Date, config: ScoringConfig = currentScoringConfig): number => {
  const boundaries = [config.checkIn.dayStartsAt, config.checkIn.morningUntil].flatMap(({ hour, minute }) =>
    [0, 1].map((daysAhead) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysAhead, hour, minute).getTime()),
  )
  const next = Math.min(...boundaries.filter((time) => time > now.getTime()))
  return Math.min(next - now.getTime() + 1000, checkInClockMaxWaitMs)
}

// The quit plan's "Today" (scoring spec 6.3, decision 54): the current check-in day, not the calendar date, so "Today"
// at 02:00 is the day before. Day 1 then scores 0 and points start at 04:00 the next morning.
export const quitDateForToday = (now: Date, config: ScoringConfig = currentScoringConfig): string => checkInDayFor(now, config)

// The start of the check-in day as a clock time for the locale from localeFor (language plus the phone's region, RF-108):
// "04:00" on a GB phone, "4:00 AM" on a US one, 「4:00」 in Japanese. For the day-1 quit-plan lines' {time} (Dr. Fatima,
// 2 Dec 2026): it comes from the scoring config, never typed into a string.
export const dayStartTimeLabel = (locale: string, config: ScoringConfig = currentScoringConfig): string =>
  clockTimeLabel(locale, config.checkIn.dayStartsAt)

// A config clock time (`checkIn.dayStartsAt`, `checkIn.morningUntil`) for the locale from localeFor.
export const clockTimeLabel = (locale: string, { hour, minute }: ClockTime): string =>
  clockTimeFormat(locale).format(new Date(2000, 0, 1, hour, minute))

// ---- Which cards, for which day ---------------------------------------------------------------------------

export type PlannedCard = { card: CheckInCardId; day: string; isYesterday: boolean }

export type CheckInPlan = {
  // Today's check-in day: mood, sleep and Extras record here, and Done marks it.
  checkInDay: string
  isMorning: boolean
  // The check-in day onboarding finished on: no morning window, every card asks about today (4.3, MF-15).
  isOnboardingDay: boolean
  cards: PlannedCard[]
  showsExtras: boolean
}

export type CheckInPlanInput = {
  now: Date
  answersFor: (day: string) => DayAnswers | null
  // No sleep arrived from Apple Health or Health Connect for last night (or it was confirmed in the check-in).
  asksSleep: boolean
  // Whether the drinks card applies on a day (`asksDrinksFor`).
  asksDrinksOn: (day: string) => boolean
  // Score consent (compliance 3.3). Without it Alcohol and Smoke-free are hidden.
  hasScoreConsent: boolean
  // Quit mode's quit date, "YYYY-MM-DD", or null when quit mode is off.
  quitDate: string | null
  extrasTurnedOn: boolean
  // The check-in day onboarding finished on ("YYYY-MM-DD"), or null when not known. Default: null.
  onboardingDay?: string | null
  // The check-in day start and morning window (scoring spec 5, RF-26). Default: currentScoringConfig.
  config?: ScoringConfig
}

// Daily check-in 4.3. Now cards (sleep, mood) always record today. Day cards (food, alcohol, smoke-free) record
// today from 12:00; in the morning they ask about yesterday if yesterday's card is unanswered, and are left out
// if it is answered. A number of drinks that a log filled in isn't the person's answer yet, so that card stays
// (RF-212). The plan is made when the sheet opens and stays the same while it is open.
// Onboarding day (4.3, Kataoka 11 Dec, MF-15): on the day onboarding finished there is no morning window, so no card
// records a day before it. From the next day the morning rule applies, and its "yesterday" is the onboarding day.
export const planCheckIn = ({
  now,
  answersFor,
  asksSleep,
  asksDrinksOn,
  hasScoreConsent,
  quitDate,
  extrasTurnedOn,
  onboardingDay = null,
  config = currentScoringConfig,
}: CheckInPlanInput): CheckInPlan => {
  const checkInDay = checkInDayFor(now, config)
  const yesterday = addDays(checkInDay, -1)
  const isOnboardingDay = checkInDay === onboardingDay
  const isMorning = isMorningWindow(now, config) && !isOnboardingDay

  const isAnsweredByPerson = (card: CheckInCardId, answers: DayAnswers | null) =>
    isCardAnswered(card, answers) && !(card === 'drinks' && answers?.drinksFromLog)

  const dayCard = (card: CheckInCardId, appliesOn: (day: string) => boolean): PlannedCard[] => {
    if (!isMorning) return appliesOn(checkInDay) ? [{ card, day: checkInDay, isYesterday: false }] : []
    if (!appliesOn(yesterday) || isAnsweredByPerson(card, answersFor(yesterday))) return []
    return [{ card, day: yesterday, isYesterday: true }]
  }

  const always = () => true
  const inQuitMode = (day: string) => hasScoreConsent && quitDate !== null && day >= quitDate

  return {
    checkInDay,
    isMorning,
    isOnboardingDay,
    cards: [
      ...(asksSleep ? [{ card: 'sleep' as const, day: checkInDay, isYesterday: false }] : []),
      { card: 'mood', day: checkInDay, isYesterday: false },
      ...(hasScoreConsent ? dayCard('drinks', asksDrinksOn) : []),
      ...dayCard('food', always),
      ...dayCard('smokeFree', inQuitMode),
    ],
    showsExtras: extrasTurnedOn || dateOf(checkInDay).getDay() === 0,
  }
}

// The cards that count as questions. Not yesterday's drinks while the number comes from a log: nobody has to answer it, and
// nobody has (RF-212). Otherwise "Done" would close today's check-in without a single tap.
export const askedCards = (plan: CheckInPlan, answersFor: (day: string) => DayAnswers | null): PlannedCard[] =>
  plan.cards.filter(({ card, day, isYesterday }) => !(card === 'drinks' && isYesterday && answersFor(day)?.drinksFromLog))

export const answeredCount = (plan: CheckInPlan, answersFor: (day: string) => DayAnswers | null): number =>
  askedCards(plan, answersFor).filter(({ card, day }) => isCardAnswered(card, answersFor(day))).length

// Daily check-in 4.2: done when Done was tapped with an answer, or when every card that counts is answered.
export const isCheckInDone = (
  plan: CheckInPlan,
  answersFor: (day: string) => DayAnswers | null,
  doneAt: string | null,
): boolean => {
  const asked = askedCards(plan, answersFor).length
  return doneAt !== null || (asked > 0 && answeredCount(plan, answersFor) === asked)
}

// ---- Sleep -------------------------------------------------------------------------------------------------

// The night ends on `day`. A bedtime later on the clock than the wake-up time was the evening before.
export const sleepWindowFor = (day: string, { fellAsleep, wokeUp }: SleepTimes): { sleepStart: string; sleepEnd: string } => {
  const { year, month, date } = dayParts(day)
  const end = new Date(year, month - 1, date, Math.floor(wokeUp / 60), wokeUp % 60)
  const start = new Date(year, month - 1, fellAsleep > wokeUp ? date - 1 : date, Math.floor(fellAsleep / 60), fellAsleep % 60)
  return { sleepStart: start.toISOString(), sleepEnd: end.toISOString() }
}

const minutesOf = (date: Date) => date.getHours() * 60 + date.getMinutes()

export const sleepTimesOf = ({ sleepStart, sleepEnd }: CheckInAnswers): SleepTimes | null =>
  sleepStart && sleepEnd ? { fellAsleep: minutesOf(new Date(sleepStart)), wokeUp: minutesOf(new Date(sleepEnd)) } : null

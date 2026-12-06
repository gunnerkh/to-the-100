import { checkInDayFor, isMorningWindow } from '@tothe100/core-scoring'
import { addDays, answeredCount, clearPatch, emptyAnswers, isCardAnswered, isCheckInDone, isLimitAnswered, limitAnswerPatch, planCheckIn, sleepTimesOf, sleepWindowFor, toggleGoodGroup, toggleItem, toggleLimitGroup, type CheckInPlanInput } from './checkInAnswers'

const answers = (change = {}) => ({ ...emptyAnswers, ...change })

describe('unanswered is never "no"', () => {
  it('starts with every answer null', () => {
    expect(Object.values(emptyAnswers).every((value) => value === null)).toBe(true)
  })

  it('treats a blank card as not answered', () => {
    for (const card of ['sleep', 'mood', 'drinks', 'food', 'smokeFree'] as const) {
      expect(isCardAnswered(card, emptyAnswers)).toBe(false)
      expect(isCardAnswered(card, null)).toBe(false)
    }
  })

  it('counts 0 drinks, "None of these", "No" and "I slipped" as answers', () => {
    expect(isCardAnswered('drinks', answers({ drinks: 0 }))).toBe(true)
    expect(isCardAnswered('food', answers({ goodGroups: [] }))).toBe(true)
    expect(isCardAnswered('food', answers({ limitAnswer: false }))).toBe(true)
    expect(isCardAnswered('smokeFree', answers({ smokeFree: false }))).toBe(true)
  })

  it('does not count "Yes" on question 2 until a chip says which foods', () => {
    expect(isLimitAnswered(answers({ limitAnswer: true, limitGroups: [] }))).toBe(false)
    expect(isCardAnswered('food', answers({ limitAnswer: true, limitGroups: [] }))).toBe(false)
    expect(isLimitAnswered(answers({ limitAnswer: true, limitGroups: ['sweetsPastries'] }))).toBe(true)
  })

  it('makes un-ticking the last chip "not answered", not "None of these"', () => {
    expect(toggleGoodGroup(['fruit'], 'fruit')).toBeNull()
    expect(toggleGoodGroup(null, 'fruit')).toEqual(['fruit'])
  })

  it('makes "None of these" exclusive', () => {
    expect(toggleGoodGroup(['fruit', 'vegetables'], 'none')).toEqual([])
    expect(toggleGoodGroup([], 'fruit')).toEqual(['fruit'])
    expect(toggleGoodGroup([], 'none')).toBeNull()
  })

  it('clears the chips on "No" and keeps them on "Yes"', () => {
    const withChips = answers({ limitAnswer: true, limitGroups: ['verySalty'] })
    expect(limitAnswerPatch(withChips, false)).toEqual({ limitAnswer: false, limitGroups: null })
    expect(limitAnswerPatch(answers({ limitAnswer: false }), true)).toEqual({ limitAnswer: true, limitGroups: [] })
    expect(toggleLimitGroup(withChips, 'verySalty')).toEqual({ limitGroups: [] })
  })

  it('stores no empty lists for mood tags or Extras', () => {
    expect(toggleItem(['work'], 'work')).toBeNull()
    expect(toggleItem(null, 'work')).toEqual(['work'])
  })

  it('clears every question of a card back to null', () => {
    expect(clearPatch.food).toEqual({ goodGroups: null, limitAnswer: null, limitGroups: null })
    expect(clearPatch.sleep).toEqual({ sleepStart: null, sleepEnd: null, rested: null })
    expect(clearPatch.mood).toEqual({ mood: null, moodTags: null })
  })

  it('counts a rested face alone as an answer, without confirming the times', () => {
    const restedOnly = answers({ rested: 4 })
    expect(isCardAnswered('sleep', restedOnly)).toBe(true)
    expect(sleepTimesOf(restedOnly)).toBeNull()
  })
})

describe('check-in day', () => {
  it('starts at 04:00, so 00:30 is still the evening before', () => {
    expect(checkInDayFor(new Date(2026, 10, 30, 0, 30))).toBe('2026-11-29')
    expect(checkInDayFor(new Date(2026, 10, 30, 4, 0))).toBe('2026-11-30')
  })

  it('has a morning window from 04:00 to 11:59', () => {
    expect(isMorningWindow(new Date(2026, 10, 30, 3, 59))).toBe(false)
    expect(isMorningWindow(new Date(2026, 10, 30, 4, 0))).toBe(true)
    expect(isMorningWindow(new Date(2026, 10, 30, 11, 59))).toBe(true)
    expect(isMorningWindow(new Date(2026, 10, 30, 12, 0))).toBe(false)
  })

  it('adds days across month ends', () => {
    expect(addDays('2026-12-01', -1)).toBe('2026-11-30')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })

  it('puts a bedtime after the wake-up time on the evening before', () => {
    const window = sleepWindowFor('2026-11-30', { fellAsleep: 23 * 60 + 30, wokeUp: 7 * 60 })
    expect(new Date(window.sleepStart)).toEqual(new Date(2026, 10, 29, 23, 30))
    expect(new Date(window.sleepEnd)).toEqual(new Date(2026, 10, 30, 7, 0))
    expect(sleepTimesOf(answers(window))).toEqual({ fellAsleep: 23 * 60 + 30, wokeUp: 7 * 60 })
  })
})

describe('planCheckIn', () => {
  const base: CheckInPlanInput = {
    now: new Date(2026, 10, 30, 15, 0),
    answersFor: () => null,
    asksSleep: false,
    isDrinker: true,
    hasScoreConsent: true,
    quitDate: null,
    extrasTurnedOn: false,
  }
  const cards = (input: Partial<CheckInPlanInput>) => planCheckIn({ ...base, ...input }).cards

  it('asks every card about today from 12:00', () => {
    expect(cards({})).toEqual([
      { card: 'mood', day: '2026-11-30', isYesterday: false },
      { card: 'drinks', day: '2026-11-30', isYesterday: false },
      { card: 'food', day: '2026-11-30', isYesterday: false },
    ])
  })

  it('asks the day cards about yesterday in the morning when yesterday is unanswered', () => {
    expect(cards({ now: new Date(2026, 10, 30, 8, 0) })).toEqual([
      { card: 'mood', day: '2026-11-30', isYesterday: false },
      { card: 'drinks', day: '2026-11-29', isYesterday: true },
      { card: 'food', day: '2026-11-29', isYesterday: true },
    ])
  })

  it('leaves out a day card in the morning when yesterday is answered', () => {
    const answersFor = (day: string) => (day === '2026-11-29' ? answers({ goodGroups: ['fruit'] }) : null)
    expect(cards({ now: new Date(2026, 10, 30, 8, 0), answersFor }).map((card) => card.card)).toEqual(['mood', 'drinks'])
  })

  it('always records mood and sleep for today', () => {
    expect(cards({ now: new Date(2026, 10, 30, 8, 0), asksSleep: true }).slice(0, 2)).toEqual([
      { card: 'sleep', day: '2026-11-30', isYesterday: false },
      { card: 'mood', day: '2026-11-30', isYesterday: false },
    ])
  })

  it('hides alcohol and smoke-free without score consent', () => {
    expect(cards({ hasScoreConsent: false, quitDate: '2026-11-01' }).map((card) => card.card)).toEqual(['mood', 'food'])
  })

  it('hides alcohol for non-drinkers', () => {
    expect(cards({ isDrinker: false }).map((card) => card.card)).toEqual(['mood', 'food'])
  })

  it('shows smoke-free only from the quit date', () => {
    expect(cards({ quitDate: '2026-12-01' }).map((card) => card.card)).not.toContain('smokeFree')
    expect(cards({ quitDate: '2026-11-30' }).map((card) => card.card)).toContain('smokeFree')
    // In the morning, yesterday's card only if yesterday was on or after the quit date.
    expect(cards({ now: new Date(2026, 10, 30, 8, 0), quitDate: '2026-11-30' }).map((card) => card.card)).not.toContain('smokeFree')
  })

  it('shows Extras on Sundays and when turned on', () => {
    expect(planCheckIn({ ...base, now: new Date(2026, 10, 29, 15, 0) }).showsExtras).toBe(true)
    expect(planCheckIn(base).showsExtras).toBe(false)
    expect(planCheckIn({ ...base, extrasTurnedOn: true }).showsExtras).toBe(true)
  })

  it('counts answered cards across the days they record', () => {
    const plan = planCheckIn({ ...base, now: new Date(2026, 10, 30, 8, 0) })
    const byDay: Record<string, ReturnType<typeof answers>> = {
      '2026-11-30': answers({ mood: 3 }),
      '2026-11-29': answers({ drinks: 0 }),
    }
    const answersFor = (day: string) => byDay[day] ?? null
    expect(answeredCount(plan, answersFor)).toBe(2)
    expect(isCheckInDone(plan, answersFor, null)).toBe(false)
    expect(isCheckInDone(plan, answersFor, 'done-at')).toBe(true)
    byDay['2026-11-29'] = answers({ drinks: 0, goodGroups: [] })
    expect(isCheckInDone(plan, answersFor, null)).toBe(true)
  })
})

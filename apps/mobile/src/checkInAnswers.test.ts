import { checkInDayFor, isMorningWindow } from '@tothe100/core-scoring'
import { addDays, answeredCount, answerLimit, askedCards, changeSleepTime, clearPatch, emptyAnswers, isCardAnswered, isCheckInDone, isLimitAnswered, planCheckIn, sleepTimesOf, sleepWindowFor, toggleExtra, toggleGoodGroup, toggleLimitGroup, toggleMoodTag, type CheckInPlanInput } from './checkInAnswers'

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
    expect(toggleGoodGroup('fruit')(answers({ goodGroups: ['fruit'] }))).toEqual({ goodGroups: null })
    expect(toggleGoodGroup('fruit')(emptyAnswers)).toEqual({ goodGroups: ['fruit'] })
  })

  it('makes "None of these" exclusive', () => {
    expect(toggleGoodGroup('none')(answers({ goodGroups: ['fruit', 'vegetables'] }))).toEqual({ goodGroups: [] })
    expect(toggleGoodGroup('fruit')(answers({ goodGroups: [] }))).toEqual({ goodGroups: ['fruit'] })
    expect(toggleGoodGroup('none')(answers({ goodGroups: [] }))).toEqual({ goodGroups: null })
  })

  it('clears the chips on "No" and keeps them on "Yes"', () => {
    const withChips = answers({ limitAnswer: true, limitGroups: ['verySalty'] })
    expect(answerLimit(false)(withChips)).toEqual({ limitAnswer: false, limitGroups: null })
    expect(answerLimit(true)(withChips)).toEqual({ limitAnswer: true, limitGroups: ['verySalty'] })
    expect(answerLimit(true)(answers({ limitAnswer: false }))).toEqual({ limitAnswer: true, limitGroups: [] })
    expect(toggleLimitGroup('verySalty')(withChips)).toEqual({ limitGroups: [] })
  })

  it('stores no empty lists for mood tags or Extras', () => {
    expect(toggleMoodTag('work')(answers({ mood: 2, moodTags: ['work'] }))).toEqual({ moodTags: null })
    expect(toggleMoodTag('work')(answers({ mood: 2 }))).toEqual({ moodTags: ['work'] })
    expect(toggleExtra('sauna')(answers({ extras: ['sauna'] }))).toEqual({ extras: null })
    expect(toggleExtra('sauna')(emptyAnswers)).toEqual({ extras: ['sauna'] })
  })

  describe('a tap made again on the answers read after a health erase (RF-165)', () => {
    const old = answers({ mood: 2, moodTags: ['work'], extras: ['sauna'], goodGroups: ['fruit'], limitAnswer: true, limitGroups: ['verySalty'] })

    it('adds only the chosen chip; a limit food says "Yes" by itself, a mood tag needs a mood', () => {
      const changes = [toggleMoodTag('money'), toggleExtra('hobby'), toggleGoodGroup('vegetables'), toggleLimitGroup('sugaryDrinks')]
      changes.forEach((change) => change(old))
      expect(changes.map((change) => change(emptyAnswers))).toEqual([
        {},
        { extras: ['hobby'] },
        { goodGroups: ['vegetables'] },
        { limitAnswer: true, limitGroups: ['sugaryDrinks'] },
      ])
    })

    it('a mood tag is made again on a new mood, without the old tags', () => {
      const change = toggleMoodTag('money')
      change(old)
      expect(change(answers({ mood: 5 }))).toEqual({ moodTags: ['money'] })
    })

    it('does not add a removed chip back, and changes nothing else', () => {
      const changes = [toggleMoodTag('work'), toggleExtra('sauna'), toggleGoodGroup('fruit'), toggleLimitGroup('verySalty')]
      changes.forEach((change) => change(old))
      expect(changes.map((change) => change(emptyAnswers))).toEqual([{}, { extras: null }, { goodGroups: null }, { limitGroups: null }])
      const removeFruit = toggleGoodGroup('fruit')
      removeFruit(old)
      expect(removeFruit(answers({ goodGroups: [] }))).toEqual({ goodGroups: [] })
      const removeNone = toggleGoodGroup('none')
      removeNone(answers({ goodGroups: [] }))
      expect(removeNone(emptyAnswers)).toEqual({ goodGroups: null })
      expect(removeNone(answers({ goodGroups: ['fruit'] }))).toEqual({ goodGroups: ['fruit'] })
    })

    it('a changed sleep time keeps the day\'s own other time, or takes the usual one', () => {
      const usual = { fellAsleep: 23 * 60, wokeUp: 7 * 60 }
      const change = changeSleepTime('2026-11-28', 'fellAsleep', 22 * 60, usual)
      expect(change(answers(sleepWindowFor('2026-11-28', { fellAsleep: 60, wokeUp: 5 * 60 })))).toEqual(sleepWindowFor('2026-11-28', { fellAsleep: 22 * 60, wokeUp: 5 * 60 }))
      expect(change(emptyAnswers)).toEqual(sleepWindowFor('2026-11-28', { fellAsleep: 22 * 60, wokeUp: 7 * 60 }))
    })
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
    asksDrinksOn: () => true,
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

  it('asks about drinks only on the days that ask for it (a logged drink after "No or rarely")', () => {
    const asksDrinksOn = (day: string) => day === '2026-11-29'
    expect(cards({ asksDrinksOn }).map(({ card }) => card)).toEqual(['mood', 'food'])
    expect(cards({ asksDrinksOn, now: new Date(2026, 10, 30, 8, 0) })).toContainEqual({ card: 'drinks', day: '2026-11-29', isYesterday: true })
    expect(cards({ hasScoreConsent: false }).map(({ card }) => card)).not.toContain('drinks')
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

  it('shows yesterday\'s drinks in the morning while only a log gave the number, and not from 12:00 (RF-212)', () => {
    const answersFor = (day: string) => (day === '2026-11-29' ? { ...answers({ drinks: 2, goodGroups: ['fruit'] }), drinksFromLog: true as const } : null)
    expect(cards({ now: new Date(2026, 10, 30, 8, 0), answersFor })).toEqual([
      { card: 'mood', day: '2026-11-30', isYesterday: false },
      { card: 'drinks', day: '2026-11-29', isYesterday: true },
    ])
    expect(cards({ now: new Date(2026, 10, 30, 12, 0), answersFor })).toContainEqual({ card: 'drinks', day: '2026-11-30', isYesterday: false })
    expect(cards({ now: new Date(2026, 10, 30, 12, 0), answersFor }).some(({ isYesterday }) => isYesterday)).toBe(false)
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
    expect(cards({ asksDrinksOn: () => false }).map((card) => card.card)).toEqual(['mood', 'food'])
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

  it("leaves yesterday's drinks from a log out of the count and the total, until the person taps", () => {
    const plan = planCheckIn({ ...base, now: new Date(2026, 10, 30, 8, 0), answersFor: () => ({ ...answers({ drinks: 1, goodGroups: [] }), drinksFromLog: true }) })
    expect(plan.cards.map(({ card }) => card)).toEqual(['mood', 'drinks'])
    const count = (mood: number | null, drinksFromLog?: true) => {
      const answersFor = (day: string) => (day === '2026-11-30' ? answers({ mood }) : { ...answers({ drinks: 1 }), drinksFromLog })
      return { asked: askedCards(plan, answersFor).length, answered: answeredCount(plan, answersFor), isDone: isCheckInDone(plan, answersFor, null) }
    }
    expect(count(null, true)).toEqual({ asked: 1, answered: 0, isDone: false })
    expect(count(4, true)).toEqual({ asked: 1, answered: 1, isDone: true })
    expect(count(null)).toEqual({ asked: 2, answered: 1, isDone: false })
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

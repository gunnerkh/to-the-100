import { calculateScore, type ScoringInput } from '@tothe100/core-scoring'
import { areasToAdd, suggestedItem, withItemPutOff, type AreaItem, type AreasToAddContext } from './areasToAdd'
import { addDays } from './checkInAnswers'
import { emptyLocalState, parseLocalState } from './weeklyReview'

const nothing: ScoringInput = { ageYears: 60, sex: 'female', country: 'GB', wheelchair: false }
const today = '2026-12-26'

const groupsFor = (input: Partial<ScoringInput> = {}, context: Partial<AreasToAddContext> = {}) => {
  const result = calculateScore({ ...nothing, ...input })
  return { result, ...areasToAdd({ result, mainFocus: null, hasHeight: false, hasWeight: false, isAlcoholAnswered: false, isStrengthAnswered: false, ...context }) }
}
const idsOf = (items: readonly AreaItem[]) => items.map((item) => item.id)
const questionsOf = (items: readonly AreaItem[], id: AreaItem['id']) => items.find((item) => item.id === id)?.questions

describe('areasToAdd (home-and-pillars A1)', () => {
  it('nothing answered: 8 items by area points; Food, Sleep and Mood fill in', () => {
    const { items, fillingIn } = groupsFor()
    expect(idsOf(items)).toEqual(['activity', 'tobacco', 'strength', 'healthNumbers', 'closePeople', 'alcohol', 'body', 'purpose'])
    expect(fillingIn).toEqual(['food', 'sleep', 'mood'])
  })

  it('the area of the main focus comes first; one that is no item changes nothing', () => {
    expect(idsOf(groupsFor({}, { mainFocus: 'fitness' }).items).slice(0, 3)).toEqual(['strength', 'activity', 'tobacco'])
    expect(idsOf(groupsFor({}, { mainFocus: 'sleep' }).items)[0]).toBe('activity')
  })

  it('which questions each item asks', () => {
    const { items } = groupsFor()
    expect(questionsOf(items, 'activity')).toEqual([])
    expect(questionsOf(items, 'tobacco')).toEqual(['tobacco'])
    expect(questionsOf(items, 'strength')).toEqual(['strengthDays'])
    expect(questionsOf(items, 'healthNumbers')).toEqual(['reading'])
    expect(questionsOf(items, 'closePeople')).toEqual(['closePeople'])
    expect(questionsOf(items, 'alcohol')).toEqual(['alcohol'])
    expect(questionsOf(items, 'purpose')).toEqual(['purpose.0', 'purpose.1'])
  })

  it.each([
    [false, false, ['height', 'weight']],
    [false, true, ['height']],
    [true, false, ['weight']],
  ])('body, height known %s and weight known %s: asks %j', (hasHeight, hasWeight, questions) => {
    expect(questionsOf(groupsFor({}, { hasHeight, hasWeight }).items, 'body')).toEqual(questions)
  })

  it('health numbers is one item, gone after one reading of any kind (A9 case 11)', () => {
    expect(idsOf(groupsFor().items).filter((id) => id === 'healthNumbers')).toHaveLength(1)
    const reading = { measuredDaysAgo: 3, inTargetRange: 'yes' as const }
    expect(idsOf(groupsFor({ healthNumbers: { cholesterol: reading } }).items)).not.toContain('healthNumbers')
    expect(idsOf(groupsFor({ healthNumbers: { cholesterol: { ...reading, measuredDaysAgo: 366 } } }).items)).toContain('healthNumbers')
  })

  it('alcohol: "Yes" fills in from the check-in, "No or rarely" is measured (A9 case 13)', () => {
    const drinker = groupsFor({ alcohol: { nonDrinker: false, daysAnswered: 0, totalDrinks7d: 0, maxDrinksOneDay: 0 } }, { isAlcoholAnswered: true })
    expect(idsOf(drinker.items)).not.toContain('alcohol')
    expect(drinker.fillingIn).toContain('alcohol')
    const nonDrinker = groupsFor({ alcohol: { nonDrinker: true, daysAnswered: 0, totalDrinks7d: 0, maxDrinksOneDay: 0 } }, { isAlcoholAnswered: true })
    expect(idsOf(nonDrinker.items)).not.toContain('alcohol')
    expect(nonDrinker.fillingIn).not.toContain('alcohol')
  })

  it('an area still building is no item, and nor is strength once this week is answered', () => {
    const building = groupsFor({ activity: { stepDays: 2, avgDailySteps: 5000 }, fitness: { strengthDaysPerWeek: 2, weeksAnswered: 1 } })
    expect(idsOf(building.items)).not.toEqual(expect.arrayContaining(['activity']))
    expect(idsOf(building.items)).not.toEqual(expect.arrayContaining(['strength']))
    expect(building.fillingIn).toEqual(expect.arrayContaining(['activity', 'fitness']))
    const answered = groupsFor({}, { isStrengthAnswered: true })
    expect(idsOf(answered.items)).not.toContain('strength')
    expect(answered.fillingIn).toContain('fitness')
  })

  it('measured, to add and filling in always add up to the 11 areas, each once', () => {
    const inputs: Partial<ScoringInput>[] = [
      {},
      { activity: { stepDays: 7, avgDailySteps: 9000 } },
      { sleep: { nights: 2, avgHours: 7 } },
      { tobacco: { status: 'never', yearsSinceQuit: null, smokingAtHome: false } },
      { body: { bmi: 24 } },
      { purpose: { avgAnswer: 4 } },
      { mood: { taps30d: 3, avgMood: 4 } },
      { familyFriends: { weeksAnswered: 1, socialDaysAvg: 2 } },
      { healthNumbers: { bloodPressure: { measuredDaysAgo: 1, inTargetRange: 'no' } } },
    ]
    // Every combination of the inputs, with the answered flags on and off.
    for (let mask = 0; mask < 2 ** inputs.length; mask += 1) {
      const input = Object.assign({}, ...inputs.filter((_entry, index) => mask & (2 ** index))) as Partial<ScoringInput>
      const isAnswered = mask % 2 === 0
      const { result, items, fillingIn } = groupsFor(input, { isAlcoholAnswered: isAnswered, isStrengthAnswered: isAnswered })
      const measured = result.pillars.filter((pillar) => pillar.measured).map((pillar) => pillar.id)
      const all = [...measured, ...items.map((item) => item.pillar), ...fillingIn]
      expect(all).toHaveLength(11)
      expect(new Set(all).size).toBe(11)
    }
  })
})

describe('"Not now" on the Home card (A2)', () => {
  const { items } = groupsFor({}, { hasHeight: true })
  const suggest = (putOff: Record<string, string>, day = today, hideWeight = false) => suggestedItem(items, { putOff, today: day, hideWeight })?.id ?? null

  it('shows the next item at once, and the item again after 14 days', () => {
    const { areasPutOff } = withItemPutOff(emptyLocalState, 'activity', today)
    expect(suggest({})).toBe('activity')
    expect(suggest(areasPutOff)).toBe('tobacco')
    expect(suggest(areasPutOff, addDays(today, 13))).toBe('tobacco')
    expect(suggest(areasPutOff, addDays(today, 14))).toBe('activity')
  })

  it('with every item put off there is nothing to suggest', () => {
    expect(suggest(Object.fromEntries(items.map((item) => [item.id, today])))).toBeNull()
  })

  it('a day in the future, from a wrong phone clock, does not hide an item', () => {
    expect(suggest({ activity: addDays(today, 30) })).toBe('activity')
  })

  it('with weight numbers hidden it never suggests Body, also when it is the only one left (A9 case 12)', () => {
    const body = items.filter((item) => item.id === 'body')
    expect(suggestedItem(body, { putOff: {}, today, hideWeight: false })?.id).toBe('body')
    expect(suggestedItem(body, { putOff: {}, today, hideWeight: true })).toBeNull()
  })

  it('is kept in the review state, and state saved before it existed reads as nothing put off', () => {
    const state = withItemPutOff(emptyLocalState, 'purpose', today)
    expect(parseLocalState(JSON.stringify(state)).areasPutOff).toEqual({ purpose: today })
    expect(parseLocalState('{"onboardingStrengthWritten":true}').areasPutOff).toEqual({})
  })
})

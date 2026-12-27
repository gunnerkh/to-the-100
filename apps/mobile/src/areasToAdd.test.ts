import { calculateScore, type ScoringInput } from '@tothe100/core-scoring'
import { areasToAdd, itemLineFor, itemLinkFor, savedLineFor, suggestedItem, withItemPutOff, type AreaAnswers, type AreaItem, type AreasToAddContext } from './areasToAdd'
import { noAreaAnswers } from './areasToAddTestHarness'
import { addDays } from './checkInAnswers'
import { promisedAreasFor } from './firstScore'
import { emptyLocalState, parseLocalState } from './weeklyReview'

const nothing: ScoringInput = { ageYears: 60, sex: 'female', country: 'GB', wheelchair: false }
const today = '2026-12-26'

const groupsFor = (input: Partial<ScoringInput> = {}, context: Partial<AreasToAddContext> = {}) => {
  const result = calculateScore({ ...nothing, ...input })
  return { result, ...areasToAdd({ result, mainFocus: null, ...noAreaAnswers, healthLink: null, ...context }) }
}
const idsOf = (items: readonly AreaItem[]) => items.map((item) => item.id)
const questionsOf = (items: readonly AreaItem[], id: AreaItem['id']) => items.find((item) => item.id === id)?.questions

describe('areasToAdd (home-and-pillars A1)', () => {
  it('nothing answered: 8 items, the ones that count at once first, then by area points; Food, Sleep and Mood fill in', () => {
    const { items, fillingIn } = groupsFor()
    expect(idsOf(items)).toEqual(['tobacco', 'closePeople', 'body', 'purpose', 'activity', 'strength', 'healthNumbers', 'alcohol'])
    expect(fillingIn).toEqual(['food', 'sleep', 'mood'])
  })

  it('the area of the main focus comes first in its half; one that is no item changes nothing', () => {
    expect(idsOf(groupsFor({}, { mainFocus: 'fitness' }).items).slice(3, 6)).toEqual(['purpose', 'strength', 'activity'])
    expect(idsOf(groupsFor({}, { mainFocus: 'sleep' }).items)[0]).toBe('tobacco')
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
    const drinker = groupsFor({ alcohol: { nonDrinker: false, daysAnswered: 0, totalDrinks7d: 0, maxDrinksOneDay: 0 } }, { alcohol: 'yes' })
    expect(idsOf(drinker.items)).not.toContain('alcohol')
    expect(drinker.fillingIn).toContain('alcohol')
    const nonDrinker = groupsFor({ alcohol: { nonDrinker: true, daysAnswered: 0, totalDrinks7d: 0, maxDrinksOneDay: 0 } }, { alcohol: 'noOrRarely' })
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
      const { result, items, fillingIn } = groupsFor(input, { alcohol: isAnswered ? 'yes' : null, isStrengthAnswered: isAnswered, hasSavedReading: isAnswered })
      const measured = result.pillars.filter((pillar) => pillar.measured).map((pillar) => pillar.id)
      const all = [...measured, ...items.map((item) => item.pillar), ...fillingIn]
      expect(all).toHaveLength(11)
      expect(new Set(all).size).toBe(11)
    }
  })
})

// Areas that are measured by one entry each, to reach a number of measured areas.
const measuredBy = {
  smokeFree: { tobacco: { status: 'never', yearsSinceQuit: null, smokingAtHome: false } },
  body: { body: { bmi: 24 } },
  familyFriends: { familyFriends: { weeksAnswered: 0, closePeople: '3-5' } },
  activity: { activity: { stepDays: 7, avgDailySteps: 9000 } },
  sleep: { sleep: { nights: 7, avgHours: 7 } },
  mood: { mood: { taps30d: 20, avgMood: 4 } },
  alcohol: { alcohol: { nonDrinker: true, daysAnswered: 0, totalDrinks7d: 0, maxDrinksOneDay: 0 } },
} as const satisfies Record<string, Partial<ScoringInput>>
const measured = (...areas: (keyof typeof measuredBy)[]) => Object.assign({}, ...areas.map((area) => measuredBy[area])) as Partial<ScoringInput>

describe('order until there is a score, and Health numbers, whose reading may not count (A9 cases 11a-11f)', () => {
  it('11a: with a score Health numbers comes before Purpose, by points', () => {
    const { result, items } = groupsFor(measured('smokeFree', 'body', 'familyFriends', 'activity', 'alcohol', 'sleep'), { isStrengthAnswered: true })
    expect(result.measuredCount).toBe(6)
    expect(idsOf(items)).toEqual(['healthNumbers', 'purpose'])
  })

  it('11a: the only item left: it leads once there is a score, never before it', () => {
    const five = { ...measured('smokeFree', 'body', 'familyFriends', 'activity'), purpose: { avgAnswer: 4 } }
    const without = groupsFor(five, { isStrengthAnswered: true, alcohol: 'yes' })
    expect(without.items).toMatchObject([{ id: 'healthNumbers', canLead: false }])
    expect(suggestedItem(without.items, { putOff: {}, today, hideWeight: false })).toBeNull()
    expect(promisedAreasFor(without.result)).toBeNull()
    const withScore = groupsFor({ ...five, ...measured('sleep') }, { isStrengthAnswered: true, alcohol: 'yes' })
    expect(withScore.items).toMatchObject([{ id: 'healthNumbers', canLead: true }])
    expect(suggestedItem(withScore.items, { putOff: {}, today, hideWeight: false })?.id).toBe('healthNumbers')
  })

  it('11c: 5 measured, Strength the main focus: Purpose, Strength, Health numbers', () => {
    const { result, items } = groupsFor(measured('smokeFree', 'body', 'familyFriends', 'activity', 'alcohol'), { mainFocus: 'fitness' })
    expect(result.measuredCount).toBe(5)
    expect(idsOf(items)).toEqual(['purpose', 'strength', 'healthNumbers'])
    expect(promisedAreasFor(result)).toBe(1)
  })

  it('11d: 5 measured, only Strength and Health numbers left: nothing promised', () => {
    const { result, items } = groupsFor({ ...measured('smokeFree', 'body', 'familyFriends', 'activity'), purpose: { avgAnswer: 4 } }, { alcohol: 'yes' })
    expect(result.measuredCount).toBe(5)
    expect(idsOf(items)).toEqual(['strength', 'healthNumbers'])
    expect(promisedAreasFor(result)).toBeNull()
  })

  it('11e: 4 measured: 2 promised only when 2 left count at once', () => {
    expect(promisedAreasFor(groupsFor(measured('smokeFree', 'body', 'familyFriends', 'activity')).result)).toBeNull()
    expect(promisedAreasFor(groupsFor(measured('smokeFree', 'familyFriends', 'activity', 'alcohol')).result)).toBe(2)
  })

  it('11f: 6 measured: by points again', () => {
    const { result, items } = groupsFor(measured('smokeFree', 'body', 'familyFriends', 'activity', 'alcohol', 'sleep'))
    expect(result.measuredCount).toBe(6)
    expect(idsOf(items)).toEqual(['strength', 'healthNumbers', 'purpose'])
  })

  it('Activity leads with "Connect" or "Check settings"; without a button it does not', () => {
    const all = measured('smokeFree', 'body', 'familyFriends', 'alcohol', 'sleep', 'mood')
    expect(idsOf(groupsFor(all, { healthLink: 'notConnected' }).items)[0]).toBe('activity')
    expect(idsOf(groupsFor(all, { healthLink: 'connected' }).items)[0]).toBe('activity')
    expect(idsOf(groupsFor(all, { healthLink: 'unsupported' }).items).slice(0, 2)).toEqual(['strength', 'activity'])
  })
})

describe('answered, but not measured right now (A1)', () => {
  it('a saved reading moves Health numbers to filling in: one less to add, the same measured, still 11', () => {
    const before = groupsFor()
    const after = groupsFor({}, { hasSavedReading: true })
    expect(after.items).toHaveLength(before.items.length - 1)
    expect(after.fillingIn).toContain('healthNumbers')
    expect(after.result.measuredCount).toBe(before.result.measuredCount)
  })

  it('the saved line of each area, and none for a measured one', () => {
    const { result } = groupsFor()
    const lineFor = (id: string, change: Partial<AreaAnswers>) => savedLineFor(result.pillars.find((pillar) => pillar.id === id)!, { ...noAreaAnswers, ...change })
    expect(lineFor('healthNumbers', { hasSavedReading: true })).toBe('pillar.healthNumbers.savedNotCounted')
    expect(lineFor('fitness', { isStrengthAnswered: true })).toBe('pillar.fitness.countsFromReview')
    // On the review day the answer counts, so the "so far" line is true again.
    expect(lineFor('fitness', { isStrengthAnswered: true, isReviewDay: true })).toBeNull()
    expect(lineFor('alcohol', { alcohol: 'noOrRarely' })).toBe('pillar.alcohol.updatesItself')
    expect(lineFor('alcohol', { alcohol: 'yes' })).toBeNull()
    expect(lineFor('food', { hasSavedReading: true, isStrengthAnswered: true, alcohol: 'noOrRarely' })).toBeNull()
    const nonDrinker = groupsFor(measured('alcohol')).result.pillars.find((pillar) => pillar.id === 'alcohol')!
    expect(savedLineFor(nonDrinker, { ...noAreaAnswers, alcohol: 'noOrRarely' })).toBeNull()
  })
})

describe('the line and link of an item', () => {
  const lineOf = (id: AreaItem['id'], change: Partial<AreaAnswers> = {}, leftOut = false) => itemLineFor(groupsFor().items.find((item) => item.id === id)!, { ...noAreaAnswers, ...change }, leftOut)

  it('an expired answer says when it was added; without a height Body asks for both instead', () => {
    const expiredOn = { purpose: '2026-06-01', close_people: '2026-05-01', weight: '2026-04-01' }
    expect(lineOf('purpose', { expiredOn })).toEqual({ expiredOn: '2026-06-01' })
    expect(lineOf('closePeople', { expiredOn })).toEqual({ expiredOn: '2026-05-01' })
    expect(lineOf('body', { expiredOn, hasHeight: true })).toEqual({ expiredOn: '2026-04-01' })
    expect(lineOf('body', { expiredOn })).toEqual({ key: 'pillar.body.addWithHeight' })
  })

  it('Health numbers leaves blood sugar out of its line when it is left out of the score', () => {
    expect(lineOf('healthNumbers')).toEqual({ key: 'areasToAdd.line.healthNumbers' })
    expect(lineOf('healthNumbers', {}, true)).toEqual({ key: 'areasToAdd.line.healthNumbersNoSugar' })
  })

  it.each([
    ['tobacco', { to: 'addQuestion', question: 'tobacco' }],
    ['strength', { to: 'addQuestion', question: 'strength' }],
    ['closePeople', { to: 'addQuestion', question: 'closePeople' }],
    ['purpose', { to: 'addQuestion', question: 'purpose' }],
    ['alcohol', { to: 'addQuestion', question: 'alcohol' }],
    ['body', { to: 'addQuestion', question: 'weight' }],
    ['healthNumbers', { to: 'healthNumberEntry', number: null }],
    ['activity', { to: 'connectHealth' }],
  ] as const)('%s opens %j', (id, link) => {
    expect(itemLinkFor(groupsFor().items.find((item) => item.id === id)!, noAreaAnswers, 'notConnected')).toEqual(link)
  })

  it('Activity: "Check settings" on a connected phone; nothing on a phone that cannot share health data, or before that is known', () => {
    const linkOn = (healthLink: AreasToAddContext['healthLink']) => itemLinkFor(groupsFor().items.find((item) => item.id === 'activity')!, noAreaAnswers, healthLink)
    expect(linkOn('connected')).toEqual({ to: 'connectedData' })
    expect(linkOn('unsupported')).toBeNull()
    expect(linkOn(null)).toBeNull()
  })
})

describe('"Not now" on the Home card (A2)', () => {
  const { items } = groupsFor({}, { hasHeight: true })
  const suggest = (putOff: Record<string, string>, day = today, hideWeight = false) => suggestedItem(items, { putOff, today: day, hideWeight })?.id ?? null

  it('shows the next item at once, and the item again after 14 days', () => {
    const { areasPutOff } = withItemPutOff(emptyLocalState, 'tobacco', today)
    expect(suggest({})).toBe('tobacco')
    expect(suggest(areasPutOff)).toBe('closePeople')
    expect(suggest(areasPutOff, addDays(today, 13))).toBe('closePeople')
    expect(suggest(areasPutOff, addDays(today, 14))).toBe('tobacco')
  })

  it('with every item put off there is nothing to suggest', () => {
    expect(suggest(Object.fromEntries(items.map((item) => [item.id, today])))).toBeNull()
  })

  it('a day in the future, from a wrong phone clock, does not hide an item', () => {
    expect(suggest({ tobacco: addDays(today, 30) })).toBe('tobacco')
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

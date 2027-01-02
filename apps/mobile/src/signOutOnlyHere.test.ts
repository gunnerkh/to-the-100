import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { onlyHereLines, readOnlyHereLines, type OnlyHereSources } from './signOutOnlyHere'
import { emptyLocalState } from './weeklyReview'

const failing = async () => Promise.reject(new Error('disk'))
const linesFor = (sources: Partial<OnlyHereSources> = {}) =>
  readOnlyHereLines({
    answers: emptyAnswers,
    readStoredAnswers: async () => serializeAnswers(emptyAnswers),
    readReviewState: async () => null,
    isReviewCompleted: async () => false,
    hasUnsentSleepTimes: async () => false,
    hasLogDetails: async () => false,
    ...sources,
  })
const withAnswers = (answers: Partial<OnboardingAnswers>) => linesFor({ answers: { ...emptyAnswers, ...answers } })
const review = (answers: (number | null)[], kind: 'who5Draft' | 'purposeDraft' = 'who5Draft') =>
  JSON.stringify({ ...emptyLocalState, [kind]: { weekStart: '2026-12-14', answers } })

describe('what a sign-out deletes for good', () => {
  it('nothing: no lines', async () => {
    expect(await linesFor()).toEqual([])
  })

  it.each<[string, Partial<OnboardingAnswers>]>([
    ['alcohol', { alcohol: 'noOrRarely' }],
    ['weight', { profile: { ...emptyProfile, weightKg: 70 } }],
    ['close people', { baseline: { ...emptyBaseline, closePeople: '3-5' } }],
    ['main focus', { mainFocus: 'sleep' }],
  ])('no line for %s: it is in the account, or the held line names it (RF-210 part A)', async (_name, answers) => {
    expect(await withAnswers(answers)).toEqual([])
  })

  it.each<[string, Partial<OnboardingAnswers>]>([
    ['a reason', { reasons: ['travel'] }],
    ['own words', { reasonOther: 'x' }],
    ['cigarettes a day', { tobacco: { ...emptyTobacco, perDay: 5 } }],
  ])('the setup line for %s', async (_name, answers) => {
    expect(await withAnswers(answers)).toEqual(['setupAnswers'])
  })

  it('answers that are in the account show nothing', async () => {
    const answers = { profile: { ...emptyProfile, birthYear: 1970, heightCm: 170 }, tobacco: { ...emptyTobacco, status: 'never' as const } }
    expect(await withAnswers(answers)).toEqual([])
  })

  it.each([
    ['a half-answered question', review([3, null, null, null, null]), false, ['unfinishedReview']],
    ['a half-answered purpose question', review([3, null], 'purposeDraft'), false, ['unfinishedReview']],
    ['a complete one', review([3, 3, 3, 3, 3]), false, []],
    ['an untouched one', review([null, null, null, null, null]), false, []],
    ['a half-answered question in a finished review', review([3, null, null, null, null]), true, []],
    ['a state that is not JSON', '{', false, ['unfinishedReview']],
  ])('the review line: %s', async (_name, stored, isCompleted, lines) => {
    expect(await linesFor({ readReviewState: async () => stored, isReviewCompleted: async () => isCompleted })).toEqual(lines)
  })

  it('all of them, in the order of the design', async () => {
    const lines = await linesFor({
      answers: { ...emptyAnswers, alcohol: 'yes', reasons: ['travel'] },
      readReviewState: async () => review([3, null, null, null, null]),
      hasUnsentSleepTimes: async () => true,
      hasLogDetails: async () => true,
    })
    expect(lines).toEqual([...onlyHereLines])
  })

  it.each([
    ['damaged answers, which the app reads as none', '{not json', ['setupAnswers']],
    ['no saved answers', null, []],
  ])('the setup line: %s', async (_name, stored, lines) => {
    expect(await linesFor({ readStoredAnswers: async () => stored })).toEqual(lines)
  })

  it('a failed read shows its line and no other', async () => {
    expect(await linesFor({ readReviewState: failing })).toEqual(['unfinishedReview'])
    expect(await linesFor({ hasUnsentSleepTimes: failing })).toEqual(['sleepTimes'])
    expect(await linesFor({ hasLogDetails: failing })).toEqual(['logDetails'])
    expect(await linesFor({ answers: null })).toEqual(['setupAnswers'])
    expect(await linesFor({ readStoredAnswers: failing })).toEqual(['setupAnswers'])
  })
})

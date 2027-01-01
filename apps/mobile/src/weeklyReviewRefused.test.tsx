import { act, renderHook, waitFor } from '@testing-library/react-native'
import { eraseHealthData, healthSaveRefusalOf } from '@tothe100/platform-storage'
import { storeHealthDecision } from './healthConsentTestHarness'
import { useWeeklyReview } from './hooks'
import { reviewSunday, setUpWeeklyReview } from './weeklyReviewTestHarness'

// RF-250, the hook behind the weekly review, Areas to add and the focus pages: the health agreement stops counting between the
// tap and the save. Only the database knows of it.

const today = '2026-11-29'
const weight = { answerType: 'weight', answeredOn: today, value: 74, itemAnswers: null } as const
const statement = (index: number) => ({ kind: 'purpose', weekStart: '2026-11-23', index, value: 4, today }) as const

const setUp = async () => {
  const { db, repositories, Providers } = await setUpWeeklyReview()
  const { result } = await renderHook(() => useWeeklyReview(), { wrapper: Providers })
  await waitFor(() => expect(result.current.status).toBe('ready'))
  const answered = () => repositories.periodicAnswers.listAnswers('2020-01-01')
  // Also waits for the stored answers to be read again after a save.
  const save = async (task: () => Promise<unknown>) => {
    let refusedAs: ReturnType<typeof healthSaveRefusalOf> | 'saved' | 'false' = 'saved'
    await act(async () => {
      await task().then(
        (isSaved) => void (isSaved === false && (refusedAs = 'false')),
        (error: unknown) => void (refusedAs = healthSaveRefusalOf(error)),
      )
      await result.current.reload()
    })
    return refusedAs
  }
  return { db, repositories, result, answered, save, sayNo: () => storeHealthDecision(db, { granted: false, recordedAt: reviewSunday.toISOString() }) }
}

it('a refused weight rejects with the reason: what is stored shows again, and there is no "Try again" notice', async () => {
  const { result, answered, save, sayNo } = await setUp()
  expect(await save(() => result.current.savePeriodic(weight))).toBe('saved')
  await sayNo()
  expect(await save(() => result.current.savePeriodic({ ...weight, value: 80 }))).toBe('healthOff')
  expect(result.current.data.periodic).toMatchObject([{ answerType: 'weight', value: 74 }])
  expect(result.current.saveErrorNotice).toBeNull()
  expect(await answered()).toMatchObject([{ value: 74 }])
})

it('the weight can still be deleted', async () => {
  const { result, answered, save, sayNo } = await setUp()
  await save(() => result.current.savePeriodic(weight))
  await sayNo()
  let isDeleted = false
  await act(async () => void (isDeleted = await result.current.deletePeriodic(result.current.data.periodic[0]!)))
  expect(isDeleted).toBe(true)
  expect(await answered()).toEqual([])
})

it('another failure stays false, with the notice', async () => {
  const { db, result } = await setUp()
  await db.run('DROP TABLE periodic_answers')
  let isSaved: boolean | null = null
  await act(async () => void (isSaved = await result.current.savePeriodic(weight)))
  expect(isSaved).toBe(false)
  await waitFor(() => expect(result.current.saveErrorNotice).not.toBeNull())
})

it('a refused last purpose statement rejects with the reason, and the first one stays as a draft', async () => {
  const { result, answered, save, sayNo } = await setUp()
  expect(await save(() => result.current.answerItem(statement(0)))).toBe('saved')
  const draft = result.current.data.state.purposeDraft
  expect(draft).not.toBeNull()
  await sayNo()
  expect(await save(() => result.current.answerItem(statement(1)))).toBe('healthOff')
  expect(result.current.data.state.purposeDraft).toEqual(draft)
  expect(result.current.saveErrorNotice).toBeNull()
  expect(await answered()).toEqual([])
})

const week = '2026-11-23'
const focus = { weekStart: '2026-11-30', pillar: 'sleep', action: 'sleep.sameBedtime', progressDays: 0, dismissedPillars: [] }

it("a week's answer rejects with the reason; taking one away is saved", async () => {
  const { result, repositories, save, sayNo } = await setUp()
  await save(() => result.current.answerWeek(week, { strengthDays: 2 }))
  await sayNo()
  expect(await save(() => result.current.answerWeek(week, { strengthDays: 4 }))).toBe('healthOff')
  expect(result.current.data.weeks).toMatchObject([{ strengthDays: 2 }])
  expect(result.current.saveErrorNotice).toBeNull()
  expect(await save(() => result.current.answerWeek(week, { strengthDays: null }))).toBe('saved')
  expect(await repositories.weeklyAnswers.loadWeek(week)).toMatchObject({ strengthDays: null })
})

// Typed, or from a review that was open, before "Delete my health information" ran on another phone.
it.each(['with', 'without'])('dropped after a health erase, %s a valid agreement', async (agreement) => {
  const { db, result, save, sayNo } = await setUp()
  const before = result.current.eraseCountNow()
  await eraseHealthData(db, { at: reviewSunday.toISOString(), serverErasePending: false })
  if (agreement === 'without') await sayNo()
  const expected = agreement === 'with' ? 'false' : 'healthOff'
  // No failed save (RF-168).
  expect(await save(() => result.current.answerWeek(week, { sittingHours: 6 }, before))).toBe(agreement === 'with' ? 'saved' : 'healthOff')
  expect(await save(() => result.current.savePeriodic(weight, before))).toBe(expected)
  expect(await save(() => result.current.saveWeek(week, focus, before))).toBe(expected)
  // Nothing new in it, so nothing to refuse.
  expect(await save(() => result.current.answerWeek(week, { sittingHours: null }, before))).toBe('saved')
  expect(result.current.data).toMatchObject({ weeks: [], periodic: [], focus: [] })
})

it('the focus, "Save my week" and the typical day reject with the reason, and nothing of them is stored', async () => {
  const { result, repositories, save, sayNo } = await setUp()
  await sayNo()
  expect(await save(() => result.current.saveFocus(focus))).toBe('healthOff')
  expect(await save(() => result.current.saveWeek(week, focus, result.current.eraseCountNow()))).toBe('healthOff')
  expect(await save(() => result.current.setTypicalDay('onFeet'))).toBe('healthOff')
  expect(result.current.data).toMatchObject({ weeks: [], focus: [], typicalDay: null })
  expect(result.current.saveErrorNotice).toBeNull()
  expect(await repositories.focus.listFocus('2026-01-01', '2026-12-31')).toEqual([])
})

it('what is no answer, like the page reached, is refused without a word', async () => {
  const { result, repositories, save, sayNo } = await setUp()
  await sayNo()
  expect(await save(async () => result.current.updateState((state) => ({ ...state, quitOfferShownOn: today })))).toBe('saved')
  expect(result.current.data.state.quitOfferShownOn).toBeNull()
  expect(result.current.saveErrorNotice).toBeNull()
  expect(await repositories.state.get('review')).toBeNull()
})

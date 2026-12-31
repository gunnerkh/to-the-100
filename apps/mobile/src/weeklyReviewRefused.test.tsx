import { act, renderHook, waitFor } from '@testing-library/react-native'
import { healthSaveRefusalOf } from '@tothe100/platform-storage'
import { storeHealthDecision } from './healthConsentTestHarness'
import { useWeeklyReview } from './hooks'
import { reviewSunday, setUpWeeklyReview } from './weeklyReviewTestHarness'

// RF-250, the hook that saves weight, waist, close people, groups and purpose: the health agreement stops counting between the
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
    let refusedAs: ReturnType<typeof healthSaveRefusalOf> | 'saved' = 'saved'
    await act(async () => {
      await task().catch((error: unknown) => (refusedAs = healthSaveRefusalOf(error)))
      await result.current.reload()
    })
    return refusedAs
  }
  return { db, result, answered, save, sayNo: () => storeHealthDecision(db, { granted: false, recordedAt: reviewSunday.toISOString() }) }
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

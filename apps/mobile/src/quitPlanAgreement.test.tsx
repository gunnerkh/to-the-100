import { act, render } from '@testing-library/react-native'
import { healthSaveRefusalOf, type TobaccoInput } from '@tothe100/platform-storage'
import { setUpAreasToAdd, type AreasToAddSetup } from './areasToAddTestHarness'
import { storeHealthDecision } from './healthConsentTestHarness'
import { settle } from './healthPhoneTestHarness'
import { useQuitPlan, type QuitPlanContextValue } from './hooks'
import { emptyTobacco } from './onboardingAnswers'
import { tobaccoAnswersFrom } from './tobaccoEdit'

// RF-250: the health agreement stops counting between the tap and the save. The app's providers don't know it yet: only the
// database does, as when another phone's "no" has just been downloaded.

jest.mock('expo-secure-store', () => ({}))

const now = new Date(2026, 11, 10, 12, 0)
const smoker: TobaccoInput = { status: 'current', quitDate: null, products: ['cigarettes'], smokingAtHome: false, answeredOn: '2026-11-20', stoppedAgo: null }
const running: TobaccoInput = { ...smoker, status: 'quitting', quitDate: '2026-12-01' }
// More than a year ago, with no slips: the plan ends by itself as "former".
const overdue: TobaccoInput = { ...smoker, status: 'quitting', quitDate: '2025-12-01' }

const start = async (row: TobaccoInput | null, { sayNoFirst = false, ...setup }: AreasToAddSetup & { sayNoFirst?: boolean } = {}) => {
  const app = await setUpAreasToAdd({ now, ...setup })
  if (row) await app.tobacco.save(row, { updatedAt: now.toISOString(), newId: () => 'tobacco-1' })
  const sayNo = () => storeHealthDecision(app.db, { granted: false, recordedAt: '2026-12-09T10:00:00.000Z' })
  if (sayNoFirst) await sayNo()
  const seen = { plan: null as unknown as QuitPlanContextValue }
  const Probe = () => {
    seen.plan = useQuitPlan()
    return null
  }
  await render(
    <app.Providers>
      <Probe />
    </app.Providers>,
  )
  await settle()
  const attempt = async (save: (plan: QuitPlanContextValue) => Promise<unknown>) => {
    let outcome: unknown
    await act(async () => {
      outcome = await save(seen.plan).catch((error: unknown) => ({ refusedAs: healthSaveRefusalOf(error) }))
    })
    await settle()
    return outcome
  }
  return { ...app, seen, attempt, sayNo }
}

const edit = (row: TobaccoInput) => {
  const shown = tobaccoAnswersFrom(row, emptyTobacco, '2026-12-10')
  return { row, shown, answers: { ...shown, products: ['vape' as const] } }
}

it.each<[string, TobaccoInput | null, (plan: QuitPlanContextValue) => Promise<unknown>]>([
  ['a new quit date', smoker, (plan) => plan.setQuitDate('2026-12-11')],
  ['another quit date', running, (plan) => plan.setQuitDate('2026-12-11')],
  ['"Yes, keep my quit date"', running, (plan) => plan.stop('keepQuitDate')],
  ['the answer changed in Profile', smoker, (plan) => plan.editAnswer(edit(smoker))],
  ['the first answer', null, (plan) => plan.saveFirstAnswer({ ...emptyTobacco, status: 'never', smokeAtHome: false })],
])('%s is refused with the reason, and the plan stays as it was', async (_name, row, save) => {
  const app = await start(row)
  const before = await app.tobacco.load()
  await app.sayNo()
  expect(await app.attempt(save)).toEqual({ refusedAs: 'healthOff' })
  expect(await app.tobacco.load()).toEqual(before)
  expect((await app.storedAnswers()).tobacco.status).toBeNull()
  expect(app.seen.plan).toMatchObject({ status: 'ready', isRead: true, row: before, toast: null })
})

it.each([
  ['"Stop"', 'stop', running],
  ['"No, not right now"', 'removeQuitDate', running],
  ['"No, not right now", more than a year after the quit date', 'removeQuitDate', overdue],
] as const)('%s works without the agreement', async (_name, answer, row) => {
  const app = await start(row, { sayNoFirst: row === overdue })
  await app.sayNo()
  expect(await app.attempt((plan) => plan.stop(answer))).toBe('saved')
  expect(await app.tobacco.load()).toMatchObject({ ...row, status: 'current', quitDate: null })
  expect(app.seen.plan).toMatchObject({ activeQuitDate: null, toast: 'stopped' })
})

it('a plan whose year has passed waits without the agreement, and ends on the anniversary after a "yes"', async () => {
  const app = await start(overdue, { sayNoFirst: true })
  expect(app.seen.plan).toMatchObject({ status: 'ready', activeQuitDate: '2025-12-01' })
  expect(await app.tobacco.load()).toMatchObject(overdue)

  await storeHealthDecision(app.db, { recordedAt: '2026-12-10T10:00:00.000Z' })
  await act(async () => app.seen.plan.retry())
  await settle()
  expect(await app.tobacco.load()).toMatchObject({ status: 'former', quitDate: '2025-12-01', answeredOn: '2026-12-01' })
  expect(app.seen.plan).toMatchObject({ status: 'ready', activeQuitDate: null, toast: null })
})

it('a plan another phone has ended is not stopped again', async () => {
  const app = await start(running)
  const stopPlan = jest.spyOn(app.tobacco, 'stopPlan').mockImplementation(async () => {
    await app.tobacco.save({ ...running, status: 'former' }, { updatedAt: now.toISOString(), newId: () => 'x' })
    return false
  })
  expect(await app.attempt((plan) => plan.stop('stop'))).toBe('planEnded')
  expect(stopPlan).toHaveBeenCalledTimes(1)
  expect(app.seen.plan).toMatchObject({ activeQuitDate: null, toast: null })
})

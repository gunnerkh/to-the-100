import { act, render, screen } from '@testing-library/react-native'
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

// The "no" arrives while the app is saving: `before` runs just before the store writes.
const during = (app: Awaited<ReturnType<typeof start>>, method: 'load' | 'edit' | 'saveOnboardingCopy' | 'stopPlan', change: () => Promise<unknown>, when: 'before' | 'after') => {
  const original = app.tobacco[method] as (...values: unknown[]) => Promise<unknown>
  jest.spyOn(app.tobacco, method).mockImplementationOnce((async (...values: unknown[]) => {
    if (when === 'before') await change()
    const result = await original(...values)
    if (when === 'after') await change()
    return result
  }) as never)
}

describe('a "no" at different moments of the save', () => {
  it('after the plan was read again and before the write: refused', async () => {
    const app = await start(running)
    during(app, 'load', app.sayNo, 'after')
    expect(await app.attempt((plan) => plan.setQuitDate('2026-12-11'))).toEqual({ refusedAs: 'healthOff' })
    expect(await app.tobacco.load()).toMatchObject(running)
  })

  it('right after the write: what was saved stays, and the app says so', async () => {
    const app = await start(running)
    expect(await app.attempt((plan) => plan.setQuitDate('2026-12-11'))).toBe('saved')
    await app.sayNo()
    await act(async () => app.seen.plan.retry())
    await settle()
    expect(app.seen.plan).toMatchObject({ status: 'ready', activeQuitDate: '2026-12-11', toast: 'changed' })
  })

  it('between the first answer and its copy: the answer stays, and the copy is made after a "yes"', async () => {
    const app = await start(null)
    during(app, 'saveOnboardingCopy', app.sayNo, 'before')
    expect(await app.attempt((plan) => plan.saveFirstAnswer({ ...emptyTobacco, status: 'never', smokeAtHome: false }))).toBe(true)
    expect((await app.storedAnswers()).tobacco.status).toBe('never')
    expect(await app.tobacco.load()).toBeNull()
    await storeHealthDecision(app.db, { recordedAt: '2026-12-10T10:00:00.000Z' })
    await act(async () => app.seen.plan.retry())
    await settle()
    expect(await app.tobacco.load()).toMatchObject({ status: 'never', answeredOn: '2026-12-10' })
  })

  it('while the plan is being stopped: it is stopped', async () => {
    const app = await start(running)
    during(app, 'stopPlan', app.sayNo, 'before')
    expect(await app.attempt((plan) => plan.stop('stop'))).toBe('saved')
    expect(await app.tobacco.load()).toMatchObject({ status: 'current', quitDate: null })
    expect(app.seen.plan).toMatchObject({ activeQuitDate: null, toast: 'stopped' })
  })
})

it('never answered, on the screens\' own path: the reason is "answer first", and stopping works', async () => {
  const app = await start(running)
  await app.db.run('DELETE FROM consents')
  expect(await app.attempt((plan) => plan.setQuitDate('2026-12-11'))).toEqual({ refusedAs: 'agreementNeeded' })
  expect(await app.attempt((plan) => plan.stop('keepQuitDate'))).toEqual({ refusedAs: 'agreementNeeded' })
  expect(await app.attempt((plan) => plan.stop('removeQuitDate'))).toBe('saved')
})

it.each([
  ['"Yes, keep my quit date"', (plan: QuitPlanContextValue) => plan.stop('keepQuitDate')],
  ['a new date', (plan: QuitPlanContextValue) => plan.setQuitDate('2026-12-11')],
])('%s on a plan whose year has passed: refused, and it still ends on the anniversary after a "yes"', async (_name, save) => {
  const app = await start(overdue, { sayNoFirst: true })
  expect(await app.attempt(save)).toEqual({ refusedAs: 'healthOff' })
  expect(await app.tobacco.load()).toMatchObject(overdue)
  await storeHealthDecision(app.db, { recordedAt: '2026-12-10T10:00:00.000Z' })
  await act(async () => app.seen.plan.retry())
  await settle()
  expect(await app.tobacco.load()).toMatchObject({ status: 'former', quitDate: '2025-12-01', answeredOn: '2026-12-01' })
})

it('a refused date is never saved later by itself: not after a restart, not after a "yes"', async () => {
  const app = await start(running)
  await app.sayNo()
  expect(await app.attempt((plan) => plan.setQuitDate('2026-12-11'))).toEqual({ refusedAs: 'healthOff' })
  await screen.unmount()
  await storeHealthDecision(app.db, { recordedAt: '2026-12-10T10:00:00.000Z' })
  const again = await start(null, { restartOn: app.db })
  expect(again.seen.plan).toMatchObject({ status: 'ready', activeQuitDate: '2026-12-01', toast: null })
  expect(await again.tobacco.load()).toMatchObject(running)
})

it('stopped while the answer is "no", then a restart and a "yes": it stays stopped, and waits to be sent', async () => {
  const app = await start(overdue, { sayNoFirst: true })
  await app.db.run('DELETE FROM sync_outbox')
  expect(await app.attempt((plan) => plan.stop('removeQuitDate'))).toBe('saved')
  expect(await app.queued()).toEqual(['tobacco'])
  await screen.unmount()
  await storeHealthDecision(app.db, { recordedAt: '2026-12-10T10:00:00.000Z' })
  const again = await start(null, { restartOn: app.db })
  expect(again.seen.plan).toMatchObject({ status: 'ready', activeQuitDate: null })
  expect(await again.tobacco.load()).toMatchObject({ status: 'current', quitDate: null })
})

it('another phone has stopped the plan, and its "no" is here too: a new date starts no plan again', async () => {
  const app = await start(running)
  await app.tobacco.save({ ...running, status: 'current', quitDate: null }, { updatedAt: now.toISOString(), newId: () => 'x' })
  await app.sayNo()
  expect(await app.attempt((plan) => plan.setQuitDate('2026-12-11'))).toBe('planEnded')
  expect(await app.tobacco.load()).toMatchObject({ status: 'current', quitDate: null })
})

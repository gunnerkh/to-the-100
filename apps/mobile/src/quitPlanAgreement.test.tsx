import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { healthSaveRefusalOf, type TobaccoInput } from '@tothe100/platform-storage'
import type { ReactElement } from 'react'
import { setUpAreasToAdd, type AreasToAddSetup } from './areasToAddTestHarness'
import { QuitDateScreen, QuitPlanScreen } from './components'
import { storeHealthDecision } from './healthConsentTestHarness'
import { settle } from './healthPhoneTestHarness'
import { useOnboarding, useQuitPlan, type QuitPlanContextValue } from './hooks'
import { notSavedToast } from './notSavedToast'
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

const start = async (row: TobaccoInput | null, { sayNoFirst = false, page = null, ...setup }: AreasToAddSetup & { sayNoFirst?: boolean; page?: ReactElement | null } = {}) => {
  const app = await setUpAreasToAdd({ now, ...setup })
  if (row) await app.tobacco.save(row, { updatedAt: now.toISOString(), newId: () => 'tobacco-1' })
  const sayNo = () => storeHealthDecision(app.db, { granted: false, recordedAt: '2026-12-09T10:00:00.000Z' })
  if (sayNoFirst) await sayNo()
  const found: { plan: QuitPlanContextValue | null; onboarding: ReturnType<typeof useOnboarding> | null } = { plan: null, onboarding: null }
  const given = <Value,>(value: Value | null): Value => {
    if (value === null) throw new Error('Not rendered yet')
    return value
  }
  const seen = {
    get plan() {
      return given(found.plan)
    },
    get onboarding() {
      return given(found.onboarding)
    },
  }
  const Probe = () => {
    found.plan = useQuitPlan()
    found.onboarding = useOnboarding()
    return null
  }
  await render(
    <app.Providers>
      <Probe />
      {page}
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
  const shown = tobaccoAnswersFrom(row, emptyTobacco, '2026-12-10', null)
  return { row, shown, answers: { ...shown, products: ['vape' as const] }, setupDay: null }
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

// RF-326: another phone's change is downloaded between the app's own read and its write (`edit` alone), or is found by that
// read (`load`).
describe('another phone changes the plan just before the write', () => {
  const at = { updatedAt: now.toISOString() }
  type App = Awaited<ReturnType<typeof start>>
  const stopElsewhere = (app: App) => () => app.tobacco.stopPlan(at)
  const changeElsewhere = (app: App, fields: Partial<TobaccoInput>) => () => app.tobacco.edit((row) => ({ ...row, ...fields }), at)

  it.each(['load', 'edit'] as const)('"Yes, keep my quit date" doesn\'t bring back a stopped plan (%s)', async (method) => {
    const app = await start(running)
    during(app, method, stopElsewhere(app), 'before')
    expect(await app.attempt((plan) => plan.stop('keepQuitDate'))).toBe('planEnded')
    expect(await app.tobacco.load()).toMatchObject(smoker)
    expect(app.seen.plan).toMatchObject({ activeQuitDate: null, toast: null })
  })

  it.each(['load', 'edit'] as const)('"Yes, keep my quit date" is not about a date moved meanwhile (%s)', async (method) => {
    const app = await start(running)
    during(app, method, changeElsewhere(app, { quitDate: '2026-12-15' }), 'before')
    expect(await app.attempt((plan) => plan.stop('keepQuitDate'))).toBe('unchanged')
    expect(await app.tobacco.load()).toMatchObject({ ...running, quitDate: '2026-12-15' })
    expect(app.seen.plan).toMatchObject({ activeQuitDate: '2026-12-15', toast: null })
  })

  it('"Yes, keep my quit date" keeps a product and home answer that came meanwhile', async () => {
    const app = await start(running)
    during(app, 'edit', changeElsewhere(app, { products: ['vape'], smokingAtHome: true }), 'before')
    expect(await app.attempt((plan) => plan.stop('keepQuitDate'))).toBe('saved')
    expect(await app.tobacco.load()).toMatchObject({ ...running, status: 'former', products: ['vape'], smokingAtHome: true, answeredOn: '2026-12-10' })
  })

  it('a moved date doesn\'t start a stopped plan again', async () => {
    const app = await start(running)
    during(app, 'edit', stopElsewhere(app), 'before')
    expect(await app.attempt((plan) => plan.setQuitDate('2026-12-11'))).toBe('planEnded')
    expect(await app.tobacco.load()).toMatchObject(smoker)
    expect(app.seen.plan).toMatchObject({ activeQuitDate: null, toast: null })
  })

  it('a new plan keeps a product and home answer that came meanwhile', async () => {
    const app = await start(smoker)
    during(app, 'edit', changeElsewhere(app, { products: ['vape'], smokingAtHome: true }), 'before')
    expect(await app.attempt((plan) => plan.setQuitDate('2026-12-11'))).toBe('saved')
    expect(await app.tobacco.load()).toMatchObject({ ...smoker, status: 'quitting', quitDate: '2026-12-11', products: ['vape'], smokingAtHome: true })
  })

  it('a new plan doesn\'t replace "I used to"', async () => {
    const app = await start(smoker)
    const usedTo = { status: 'former', products: [], stoppedAgo: 'under1' } as const
    during(app, 'edit', changeElsewhere(app, usedTo), 'before')
    expect(await app.attempt((plan) => plan.setQuitDate('2026-12-11'))).toBe('planEnded')
    expect(await app.tobacco.load()).toMatchObject({ ...smoker, ...usedTo })
  })

  it.each<[string, Partial<TobaccoInput>]>([
    ['stopped', { status: 'current', quitDate: null }],
    ['moved', { quitDate: '2026-12-15' }],
  ])('the end after a year leaves a plan that was %s', async (_name, fields) => {
    const app = await start(overdue, { sayNoFirst: true })
    await storeHealthDecision(app.db, { recordedAt: '2026-12-10T10:00:00.000Z' })
    during(app, 'edit', changeElsewhere(app, fields), 'before')
    await act(async () => app.seen.plan.retry())
    await settle()
    expect(await app.tobacco.load()).toMatchObject({ ...overdue, ...fields })
    expect(app.seen.plan).toMatchObject({ status: 'ready', activeQuitDate: fields.quitDate ?? null, toast: null })
  })
})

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

  it('right before the first answer is stored: refused, and neither the answer nor its copy is there', async () => {
    const app = await start(null)
    during(app, 'saveOnboardingCopy', app.sayNo, 'before')
    expect(await app.attempt((plan) => plan.saveFirstAnswer({ ...emptyTobacco, status: 'never', smokeAtHome: false }))).toEqual({ refusedAs: 'healthOff' })
    expect((await app.storedAnswers()).tobacco.status).toBeNull()
    expect(await app.tobacco.load()).toBeNull()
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

const stopOnAnotherPhone = (app: Awaited<ReturnType<typeof start>>) =>
  app.tobacco.save({ ...running, status: 'current', quitDate: null }, { updatedAt: now.toISOString(), newId: () => 'x' })

describe.each<[string, (plan: QuitPlanContextValue) => Promise<unknown>]>([
  ['a new date', (plan) => plan.setQuitDate('2026-12-11')],
  ['"Yes, keep my quit date"', (plan) => plan.stop('keepQuitDate')],
])('another phone has stopped the plan: %s starts no plan again', (_name, save) => {
  it.each([
    ['with its "no" here too, the reason is given', true, { refusedAs: 'healthOff' }],
    ['without a "no", the plan ended', false, 'planEnded'],
  ])('%s', async (_state, saysNo, outcome) => {
    const app = await start(running)
    await stopOnAnotherPhone(app)
    if (saysNo) await app.sayNo()
    expect(await app.attempt(save)).toEqual(outcome)
    expect(await app.tobacco.load()).toMatchObject({ status: 'current', quitDate: null })
  })
})

// The refusal reaches the page while it is still open, also when the plan it shows is gone.
describe('on the pages, with the plan stopped and a "no" on another phone', () => {
  const healthOff = /That wasn't saved, because health information is off\./
  afterEach(() => notSavedToast.dismiss())
  const show = async (page: ReactElement) => {
    const app = await start(running, { page })
    await stopOnAnotherPhone(app)
    await app.sayNo()
  }

  it('the date page stays, with the line in place', async () => {
    const onDone = jest.fn()
    await show(<QuitDateScreen mode="change" onBack={jest.fn()} onDone={onDone} />)
    await fireEvent.press(screen.getByTestId('quit.setup.option.tomorrow'))
    await fireEvent.press(screen.getByTestId('quit.setup.confirm'))
    await settle()
    expect(screen.getByText(healthOff)).toBeOnTheScreen()
    expect([onDone.mock.calls, notSavedToast.current()]).toEqual([[], null])
  })

  it('"Yes, keep my quit date": the window stays, with the line in place', async () => {
    await show(<QuitPlanScreen onBack={jest.fn()} onChangeDate={jest.fn()} onClosed={jest.fn()} />)
    await fireEvent.press(screen.getByTestId('quit.screen.stop'))
    await fireEvent.press(screen.getByTestId('quit.stop.answer.yes'))
    await settle()
    expect(screen.getByTestId('quit.stop')).toBeOnTheScreen()
    expect(screen.getByText(healthOff)).toBeOnTheScreen()
    expect(notSavedToast.current()).toBeNull()
  })
})

// Malik's cases, 1 January 2027.
it.each(['database only', 'the app knows'])('all health information deleted on another phone while the date page is open: the reason is given (%s)', async (how) => {
  const app = await start(smoker)
  await app.db.run('DELETE FROM tobacco')
  await app.sayNo()
  if (how === 'the app knows') {
    await act(async () => void (await app.seen.onboarding.recordHealthConsent(false, 'en')))
    await settle()
  }
  expect(await app.attempt((plan) => plan.setQuitDate('2026-12-11'))).toEqual({ refusedAs: 'healthOff' })
  expect(await app.tobacco.load()).toBeNull()
})

it.each<[string, (plan: QuitPlanContextValue) => Promise<unknown>]>([
  ['another quit date', (plan) => plan.setQuitDate('2026-12-11')],
  ['"Yes, keep my quit date"', (plan) => plan.stop('keepQuitDate')],
])('the same with a running plan: %s gives the reason, not "the plan ended"', async (_name, save) => {
  const app = await start(running)
  await app.db.run('DELETE FROM tobacco')
  await app.sayNo()
  expect(await app.attempt(save)).toEqual({ refusedAs: 'healthOff' })
})

it('another phone answered "never" and then "no": a plan that cannot start gives the reason', async () => {
  const app = await start(smoker)
  await app.tobacco.save({ ...smoker, status: 'never', products: [] }, { updatedAt: now.toISOString(), newId: () => 'x' })
  await app.sayNo()
  expect(await app.attempt((plan) => plan.setQuitDate('2026-12-11'))).toEqual({ refusedAs: 'healthOff' })
})

it.each([
  ['with its "no" here too, the reason is given', true, { refusedAs: 'healthOff' }],
  ['without a "no", that answer stays', false, false],
] as const)('another phone gave the first tobacco answer: %s', async (_name, saysNo, outcome) => {
  const app = await start(null)
  await app.tobacco.save(smoker, { updatedAt: now.toISOString(), newId: () => 'x' })
  if (saysNo) await app.sayNo()
  expect(await app.attempt((plan) => plan.saveFirstAnswer({ ...emptyTobacco, status: 'never', smokeAtHome: false }))).toEqual(outcome)
  expect(await app.tobacco.load()).toMatchObject(smoker)
})

describe('the first answer, given after setup, and its copy are one save (RF-213)', () => {
  const answer = { ...emptyTobacco, status: 'yes' as const, products: ['cigarettes' as const], perDay: 12, smokeAtHome: false }

  it('the app closes right after the save: both are there, with the day of the answer', async () => {
    const app = await start(null)
    const transaction = app.db.transaction
    let isClosed = false
    app.db.transaction = async (work) => {
      if (isClosed) return new Promise<never>(() => undefined)
      const result = await transaction(work)
      isClosed = (await app.storedAnswers()).tobacco.status !== null
      return result
    }
    await act(async () => void app.seen.plan.saveFirstAnswer(answer))
    await settle()
    expect(isClosed).toBe(true)
    expect((await app.storedAnswers()).tobacco).toMatchObject({ status: 'yes', perDay: 12 })
    expect(await app.tobacco.load()).toMatchObject({ status: 'current', answeredOn: '2026-12-10' })
  })

  it('the save fails: neither is there, also after the next start, and it can be tried again', async () => {
    const app = await start(null)
    await app.db.execute("CREATE TRIGGER no_copy BEFORE INSERT ON tobacco BEGIN SELECT RAISE(ABORT, 'disk full'); END")
    expect(await app.attempt((plan) => plan.saveFirstAnswer(answer))).toBe(false)
    expect((await app.storedAnswers()).tobacco.status).toBeNull()
    await app.db.execute('DROP TRIGGER no_copy')
    await act(async () => app.seen.plan.retry())
    await settle()
    expect(await app.tobacco.load()).toBeNull()
    expect(await app.attempt((plan) => plan.saveFirstAnswer(answer))).toBe(true)
    expect(app.seen.plan.row).toMatchObject({ status: 'current', answeredOn: '2026-12-10' })
    expect(app.seen.onboarding.answers.tobacco).toMatchObject({ status: 'yes', perDay: 12 })
  })

  it('stored, but it cannot be read back at once: it still counts as saved', async () => {
    const app = await start(null)
    const failNextLoad = async () => void jest.spyOn(app.tobacco, 'load').mockRejectedValueOnce(new Error('busy'))
    during(app, 'saveOnboardingCopy', failNextLoad, 'after')
    expect(await app.attempt((plan) => plan.saveFirstAnswer(answer))).toBe(true)
    expect(app.seen.plan.row).toMatchObject({ status: 'current', answeredOn: '2026-12-10' })
  })

  it("another phone's answer arrives just before: it stays, and this phone stores none", async () => {
    const app = await start(null)
    during(app, 'saveOnboardingCopy', () => app.tobacco.save(smoker, { updatedAt: now.toISOString(), newId: () => 'x' }), 'before')
    expect(await app.attempt((plan) => plan.saveFirstAnswer({ ...answer, status: 'never' }))).toBe(false)
    expect((await app.storedAnswers()).tobacco.status).toBeNull()
    expect(app.seen.plan.row).toMatchObject(smoker)
  })
})

const productAndNumber = () => {
  const { row, shown } = edit(smoker)
  return { row, shown, answers: { ...shown, products: ['cigarettes' as const, 'vape' as const], perDay: 7 }, setupDay: null }
}

it('product and number a day are saved together: a "no" right after it changes neither', async () => {
  const app = await start(smoker)
  const save = app.tobacco.edit
  jest.spyOn(app.tobacco, 'edit').mockImplementation(async (...values) => {
    const isWritten = await save(...values)
    await app.sayNo()
    return isWritten
  })
  expect(await app.attempt((plan) => plan.editAnswer(productAndNumber()))).toBe(true)
  expect(await app.tobacco.load()).toMatchObject({ products: ['cigarettes', 'vape'] })
  expect((await app.storedAnswers()).tobacco).toMatchObject({ products: ['cigarettes', 'vape'], perDay: 7 })
  expect(app.seen.onboarding.answers.tobacco).toMatchObject({ products: ['cigarettes', 'vape'], perDay: 7 })
})

it('product and number a day are refused together', async () => {
  const app = await start(smoker)
  const before = [await app.tobacco.load(), await app.storedAnswers()]
  await app.sayNo()
  expect(await app.attempt((plan) => plan.editAnswer(productAndNumber()))).toEqual({ refusedAs: 'healthOff' })
  expect([await app.tobacco.load(), await app.storedAnswers()]).toEqual(before)
})

it('only the number a day changed: the row stays, nothing is queued', async () => {
  const app = await start(smoker)
  await app.db.run('DELETE FROM sync_outbox')
  const before = await app.tobacco.load()
  const { row, shown } = edit(smoker)
  expect(await app.attempt((plan) => plan.editAnswer({ row, shown, answers: { ...shown, perDay: 9 }, setupDay: null }))).toBe(true)
  expect((await app.storedAnswers()).tobacco.perDay).toBe(9)
  expect([await app.tobacco.load(), await app.queued()]).toEqual([before, []])
})

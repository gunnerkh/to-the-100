import { createTobaccoRepository, type TobaccoInput } from '@tothe100/platform-storage'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { router, Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { AccessibilityInfo, Text } from 'react-native'
import ProfileEntryRoute from './app/profile/[field]'
import ProfileRoute from './app/profile/index'
import { newTestId, setUpAreasToAdd } from './areasToAddTestHarness'
import { NotSavedToastHost } from './components'
import { storeHealthDecision } from './healthConsentTestHarness'
import { useCheckIn, useQuitPlan } from './hooks'
import { notSavedToast } from './notSavedToast'
import { emptyAnswers, emptyTobacco, type TobaccoAnswers } from './onboardingAnswers'
import { openTestDatabase } from './sync/testDatabase'

// Me → Profile → Tobacco or nicotine (docs/design/profile.md 7), with the app's own routes, stores and database. Today is
// Wednesday 2 December 2026.

// The test renderer has no native views, so here findNodeHandle answers with the view's test ID.
jest.mock('react-native', () =>
  Object.setPrototypeOf({ findNodeHandle: (view: { props?: { testID?: string } } | null) => view?.props?.testID ?? null }, jest.requireActual('react-native')),
)

// RF-120: sql.js compiles its WebAssembly on the first open.
beforeAll(async () => {
  await (await openTestDatabase()).close()
})
// A failed read or write is written to the console in a development build.
beforeEach(() => void jest.spyOn(console, 'warn').mockImplementation(() => undefined))
afterEach(async () => {
  await act(async () => notSavedToast.dismiss())
  jest.restoreAllMocks()
})

// renderRouter turns fake timers on.
const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(100)))
const press = async (testID: string) => {
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}
const pressAll = async (...parts: string[]) => {
  for (const part of parts) await press(`me.tobacco.${part}`)
}

const smoker: TobaccoInput = { status: 'current', quitDate: null, products: ['cigarettes'], smokingAtHome: false, answeredOn: '2026-11-20', stoppedAgo: null }
const never: TobaccoInput = { ...smoker, status: 'never', products: [] }
const former: TobaccoInput = { ...smoker, status: 'former', products: [], stoppedAgo: '1to5' }
// Finished with "Yes, keep my quit date": the exact date, 3 months ago.
const finished: TobaccoInput = { ...smoker, status: 'former', quitDate: '2026-09-02', stoppedAgo: null }
// Today is day 12.
const plan: TobaccoInput = { ...smoker, status: 'quitting', quitDate: '2026-11-21', products: ['vape'] }

const start = async (row: TobaccoInput | null, { onPhone = {}, url = '/profile', consent, now }: { onPhone?: Partial<TobaccoAnswers>; url?: string; consent?: boolean; now?: Date } = {}) => {
  const app = await setUpAreasToAdd({
    onboarding: { tobacco: { ...emptyTobacco, ...onPhone }, profile: { ...emptyAnswers.profile, birthYear: 1965 } },
    consent,
    now,
  })
  // Saved while the agreement still counted.
  if (row) await createTobaccoRepository(app.db, { checkHealthAgreement: async () => null }).save(row, { updatedAt: '2026-11-20T10:00:00.000Z', newId: newTestId })
  await app.db.run('DELETE FROM sync_outbox')
  const seen: { plan?: ReturnType<typeof useQuitPlan>; points?: number | null } = {}
  const Probe = () => {
    const { score } = useCheckIn()
    seen.plan = useQuitPlan()
    const smokeFree = score.status === 'ready' ? score.result.pillars.find(({ id }) => id === 'smokeFree') : undefined
    seen.points = smokeFree ? Math.round((smokeFree.fraction ?? 0) * smokeFree.weight) : null
    return null
  }
  const Layout = () => (
    <app.Providers>
      <Probe />
      <Stack screenOptions={{ headerShown: false }} />
      <NotSavedToastHost />
    </app.Providers>
  )
  const router = await renderRouter(
    { _layout: Layout, me: () => <Text>Me</Text>, 'profile/index': ProfileRoute, 'profile/[field]': ProfileEntryRoute, 'quit-plan/index': () => <Text>Plan</Text> },
    { initialUrl: url },
  )
  await settle()
  const stored = async () => {
    const live = await app.tobacco.load()
    if (!live) return null
    const { id: _id, updatedAt: _updatedAt, ...values } = live
    return values
  }
  return { ...app, seen, stored, path: () => router.getPathname() }
}
type App = Awaited<ReturnType<typeof start>>

const row = () => screen.getByTestId('me.profile.tobacco').props.accessibilityLabel as string
const isTicked = (part: string) => {
  const { accessibilityState } = screen.getByTestId(`me.tobacco.${part}`).props as { accessibilityState?: { checked?: boolean; selected?: boolean } }
  return accessibilityState?.checked ?? accessibilityState?.selected ?? false
}
const isShown = (part: string) => screen.queryByTestId(`me.tobacco.${part}`) !== null
const open = () => press('me.profile.tobacco')
// Back on Profile, with no line about the change.
const expectSaved = (app: App) => {
  expect(app.path()).toBe('/profile')
  expect(isShown('error')).toBe(false)
}

describe('the row (7.1)', () => {
  it.each([
    ['never', never, 'Never'],
    ['used to', former, 'I used to'],
    ['yes', smoker, 'Yes'],
    ['a plan is running: not the day', plan, 'Quit plan'],
    ['a finished plan', finished, 'I used to'],
  ])('%s', async (_name, stored, value) => {
    await start(stored)
    expect(row()).toBe(`Tobacco or nicotine, ${value}`)
  })

  it('not answered: "—", read in words', async () => {
    await start(null)
    expect(screen.getByTestId('me.profile.tobacco')).toHaveTextContent(/—/)
    expect(row()).toBe('Tobacco or nicotine, not added yet')
  })

  it('without the health agreement there is no row, and the page closes', async () => {
    const app = await start(smoker, { consent: false })
    expect(screen.queryByTestId('me.profile.tobacco')).toBeNull()
    expect(screen.getByTestId('me.profile.birthYear')).toBeOnTheScreen()
    expect(await app.stored()).toEqual(smoker)
  })

  it('without the health agreement a link to the page shows nothing of the answer and goes to Profile', async () => {
    const app = await start(smoker, { consent: false, url: '/profile/tobacco' })
    expect(app.path()).toBe('/profile')
  })
})

describe('no quit plan running (7.2)', () => {
  it('starts with the saved answers and has no quit plan offer; Back changes nothing', async () => {
    const app = await start(smoker, { onPhone: { status: 'yes', products: ['cigarettes'], perDay: 12 } })
    await open()
    expect(app.path()).toBe('/profile/tobacco')
    expect([isTicked('answer.yes'), isTicked('type.cigarettes'), isTicked('type.vape'), isTicked('smokeAtHome.no')]).toEqual([true, true, false, true])
    expect(screen.getByText('12')).toBeOnTheScreen()
    expect([isShown('whyWeAsk'), isShown('quitPlan.no'), isShown('openPlan')]).toEqual([true, false, false])
    await pressAll('answer.never', 'back')
    expect(app.path()).toBe('/profile')
    expect(await app.stored()).toEqual(smoker)
    expect(await app.queued()).toEqual([])
  })

  it.each<[string, TobaccoInput, string[], Partial<TobaccoInput>, string, boolean]>([
    ['never → yes', never, ['answer.yes', 'type.vape'], { status: 'current', products: ['vape'] }, 'Yes', true],
    ['used to → yes', former, ['answer.yes', 'type.cigarettes'], { status: 'current', products: ['cigarettes'], stoppedAgo: null }, 'Yes', true],
    ['a finished plan → yes: the quit date goes', finished, ['answer.yes', 'type.cigarettes'], { status: 'current', products: ['cigarettes'], quitDate: null }, 'Yes', true],
    ['yes → used to', smoker, ['answer.usedTo', 'stopped.1to5y'], { status: 'former', products: [], stoppedAgo: '1to5' }, 'I used to', false],
    ['yes → never', smoker, ['answer.never'], { status: 'never', products: [] }, 'Never', false],
    ['a finished plan → never', finished, ['answer.never'], { status: 'never', products: [], quitDate: null }, 'Never', false],
    ['yes → yes with another product', smoker, ['type.vape'], { products: ['cigarettes', 'vape'] }, 'Yes', true],
    ['a finished plan → another time wins over the quit date', finished, ['stopped.1to5y'], { products: [], quitDate: null, stoppedAgo: '1to5' }, 'I used to', false],
  ])('%s', async (_name, before, taps, changed, value, canStart) => {
    const app = await start(before)
    await open()
    await pressAll(...taps, 'save')
    expectSaved(app)
    expect(await app.stored()).toEqual({ ...before, ...changed, answeredOn: '2026-12-02' })
    expect(await app.queued()).toEqual(['tobacco'])
    expect(row()).toBe(`Tobacco or nicotine, ${value}`)
    // "Start a quit plan" on Smoke-free.
    expect(app.seen.plan?.canStart).toBe(canStart)
  })

  it('the score follows at once', async () => {
    const app = await start(smoker)
    expect(app.seen.points).toBe(0)
    await open()
    await pressAll('answer.never', 'save')
    expect(app.seen.points).toBe(13)
  })

  it.each([
    ['yes', smoker],
    ['used to', former],
    ['never', never],
    ['a finished plan: the exact quit date stays', finished],
  ])('the same answer again changes nothing, dates included: %s', async (_name, before) => {
    const app = await start(before)
    await open()
    await pressAll('save')
    expectSaved(app)
    expect(await app.stored()).toEqual(before)
    expect(await app.queued()).toEqual([])
    expect(app.requestSync).not.toHaveBeenCalled()
  })

  it('an answer chosen again after another one is still the same answer', async () => {
    const app = await start(finished)
    await open()
    expect([isTicked('answer.usedTo'), isTicked('stopped.under1y')]).toEqual([true, true])
    await pressAll('answer.yes', 'answer.usedTo', 'stopped.under1y', 'save')
    expectSaved(app)
    expect(await app.stored()).toEqual(finished)
  })

  it.each([
    ['yes', smoker],
    ['a finished plan keeps its quit date', finished],
  ])('the same answer, 13 months old, counts as answered today: %s', async (_name, before) => {
    const app = await start({ ...before, answeredOn: '2025-11-02' })
    await open()
    await pressAll('save')
    expect(await app.stored()).toEqual({ ...before, answeredOn: '2026-12-02' })
  })

  it('one day younger than 13 months: nothing changes', async () => {
    const app = await start({ ...smoker, answeredOn: '2025-11-03' })
    await open()
    await pressAll('save')
    expect((await app.stored())?.answeredOn).toBe('2025-11-03')
  })

  it('only the home answer changed: only that is saved, and the quit date stays', async () => {
    const app = await start(finished)
    await open()
    await pressAll('smokeAtHome.yes', 'save')
    expectSaved(app)
    expect(await app.stored()).toEqual({ ...finished, smokingAtHome: true })
  })

  it('left open into the day the quit date turns 1 year: a changed home answer keeps the exact date', async () => {
    // The phone's own noon, so the day is the same in every time zone (the check-in day starts at 04:00 local time).
    const now = new Date(2026, 11, 2, 12)
    const yearAgoTomorrow: TobaccoInput = { ...finished, quitDate: '2025-12-03' }
    const app = await start(yearAgoTomorrow, { now })
    await open()
    await pressAll('smokeAtHome.yes')
    now.setTime(new Date(2026, 11, 3, 12).getTime())
    await act(async () => app.tobaccoChanges.notify())
    await settle()
    expect(app.seen.plan?.today).toBe('2026-12-03')
    await pressAll('save')
    expectSaved(app)
    expect(await app.stored()).toEqual({ ...yearAgoTomorrow, smokingAtHome: true })
  })

  it('only the number a day changed: it stays on this phone', async () => {
    const app = await start(smoker, { onPhone: { status: 'yes', products: ['cigarettes'], perDay: 12 } })
    await open()
    await pressAll('perDay.increase', 'save')
    expectSaved(app)
    expect((await app.storedAnswers()).tobacco.perDay).toBe(13)
    expect(await app.stored()).toEqual(smoker)
    expect(await app.queued()).toEqual([])
  })

  it.each([
    ['yes without a product', former, ['answer.yes']],
    ['used to without a time', smoker, ['answer.usedTo']],
    ['nothing ticked', null, []],
  ])('%s: the line, and nothing is saved', async (_name, before, taps) => {
    const app = await start(before)
    await open()
    await pressAll(...taps, 'save')
    expect(app.path()).toBe('/profile/tobacco')
    expect(screen.getByTestId('me.tobacco.error')).toHaveTextContent(/Choose an answer for each question first\.$/)
    expect(await app.stored()).toEqual(before)
    expect(await app.queued()).toEqual([])
  })

  it('no answer yet: nothing is ticked, and the first answer is saved', async () => {
    const app = await start(null)
    await open()
    expect([isTicked('answer.never'), isTicked('answer.usedTo'), isTicked('answer.yes')]).toEqual([false, false, false])
    await pressAll('answer.never', 'smokeAtHome.no', 'save')
    expectSaved(app)
    expect(row()).toMatch(/, Never$/)
    expect(await app.stored()).toMatchObject({ status: 'never', smokingAtHome: false, answeredOn: '2026-12-02' })
  })

  it('after the save the screen reader is on the row', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
    await start(smoker)
    await open()
    await pressAll('answer.never', 'save')
    expect(focus.mock.calls.at(-1)?.[0]).toBe('me.profile.tobacco')
  })
})

describe('a quit plan is running (7.3)', () => {
  it('test 8, day 12: other questions, the new-date line from the start, no status question, no number a day', async () => {
    const app = await start(plan)
    await open()
    expect(screen.getByText("Your quit plan is running. Changes here don't stop it.")).toBeOnTheScreen()
    expect(screen.getByText('What are you quitting?')).toBeOnTheScreen()
    expect([isShown('newDate'), isShown('perDay.increase'), isShown('answer.yes'), isShown('whyWeAsk')]).toEqual([true, false, false, false])
    expect([isTicked('type.vape'), isTicked('type.cigarettes'), isTicked('smokeAtHome.no')]).toEqual([true, false, true])
    await pressAll('openPlan')
    expect(app.path()).toBe('/quit-plan')
  })

  it.each([
    ['on the quit date', '2026-12-02', false, true],
    ['before it', '2026-12-05', false, true],
    ['the day after', '2026-12-01', true, false],
  ])('%s: the line and the number a day', async (_name, quitDate, hasLine, hasPerDay) => {
    await start({ ...plan, quitDate })
    await open()
    expect([isShown('newDate'), isShown('perDay.increase')]).toEqual([hasLine, hasPerDay])
  })

  it.each<[string, TobaccoInput, string[], string[], string, string]>([
    ['test 8: vape only → cigarettes too', plan, ['type.cigarettes'], ['vape', 'cigarettes'], 'vape', 'smoke'],
    ['cigarettes → vape only', { ...plan, products: ['cigarettes'] }, ['type.vape', 'type.cigarettes'], ['vape'], 'smoke', 'vape'],
  ])('%s: the plan carries on with the other words; nothing else changes', async (_name, before, taps, products, productBefore, productAfter) => {
    const app = await start(before)
    await app.checkIns.saveAnswers('2026-11-25', { smokeFree: false }, { updatedAt: '2026-11-25T18:00:00.000Z', newId: newTestId })
    await app.db.run('DELETE FROM sync_outbox')
    const days = await app.db.getAll('SELECT * FROM checkins')
    const phase = app.seen.plan?.phase
    expect(phase).toEqual({ kind: 'dayN', day: 12 })
    expect(app.seen.plan?.product).toBe(productBefore)
    await open()
    await pressAll(...taps, 'save')
    expectSaved(app)
    expect(await app.stored()).toEqual({ ...before, products })
    expect(app.seen.plan?.product).toBe(productAfter)
    expect(app.seen.plan?.phase).toEqual(phase)
    expect(app.seen.plan?.toast).toBeNull()
    expect(row()).toBe('Tobacco or nicotine, Quit plan')
    expect(await app.db.getAll('SELECT * FROM checkins')).toEqual(days)
    expect(await app.queued()).toEqual(['tobacco'])
  })

  it.each<[string, string[], string[], number, number]>([
    ['vape only → cigarettes: the points fall', ['vape'], ['type.cigarettes'], 3, 0],
    ['cigarettes → vape only: the points rise', ['cigarettes'], ['type.vape', 'type.cigarettes'], 0, 3],
  ])('on the quit date, %s the same day', async (_name, products, taps, before, after) => {
    const app = await start({ ...plan, quitDate: '2026-12-02', products })
    expect(app.seen.points).toBe(before)
    await open()
    await pressAll(...taps, 'save')
    expect(app.seen.points).toBe(after)
  })

  it('at least one product stays chosen', async () => {
    const app = await start(plan)
    await open()
    await pressAll('type.vape', 'save')
    expect(screen.getByTestId('me.tobacco.error')).toHaveTextContent(/Choose an answer/)
    expect(await app.stored()).toEqual(plan)
  })

  it('after the quit date the saved number a day stays; before it, it can change', async () => {
    const app = await start(plan, { onPhone: { status: 'yes', products: ['vape'], perDay: 12 } })
    await open()
    await pressAll('type.cigarettes', 'save')
    expect((await app.storedAnswers()).tobacco.perDay).toBe(12)
  })

  it('before the quit date a changed number a day is saved, and the plan stays as it is', async () => {
    const ahead = { ...plan, quitDate: '2026-12-05' }
    const app = await start(ahead, { onPhone: { status: 'yes', products: ['vape'], perDay: 12 } })
    await open()
    await pressAll('perDay.decrease', 'save')
    expectSaved(app)
    expect((await app.storedAnswers()).tobacco.perDay).toBe(11)
    expect(await app.stored()).toEqual(ahead)
  })

  it('an answer 13 months old waits until the plan has ended', async () => {
    const app = await start({ ...plan, answeredOn: '2025-10-01' })
    await open()
    await pressAll('smokeAtHome.yes', 'save')
    expect(await app.stored()).toEqual({ ...plan, answeredOn: '2025-10-01', smokingAtHome: true })
  })
})

describe('another phone, while the page is open (7.5; architecture 6.3)', () => {
  const pulled = (app: App, values: TobaccoInput) => app.tobacco.save(values, { updatedAt: '2026-12-02T14:59:00.000Z', newId: newTestId })

  it.each<[string, TobaccoInput, string[], TobaccoInput, string, boolean]>([
    ['a plan started there is not replaced by an answer', smoker, ['answer.never'], { ...smoker, status: 'quitting', quitDate: '2026-12-04' }, 'type.cigarettes', true],
    ['a stopped plan does not come back', plan, ['type.cigarettes'], { ...plan, status: 'current', quitDate: null }, 'type.cigarettes', false],
    ['a newer answer is not replaced', smoker, ['type.vape'], { ...never, answeredOn: '2026-12-02' }, 'answer.never', true],
  ])('%s: nothing is saved, the line says so, and the page shows what came', async (_name, before, taps, there, part, ticked) => {
    const app = await start(before)
    await open()
    await pressAll(...taps)
    // Written by a pull a moment before the tap: the screen hasn't heard of it.
    await pulled(app, there)
    await app.db.run('DELETE FROM sync_outbox')
    await pressAll('save')
    expect(app.path()).toBe('/profile/tobacco')
    expect(screen.getByTestId('me.tobacco.error')).toHaveTextContent(/That wasn't saved\. Try again\.$/)
    expect(await app.stored()).toEqual(there)
    expect(await app.queued()).toEqual([])
    expect([isShown('openPlan'), isShown('answer.never')]).toEqual([there.status === 'quitting', there.status !== 'quitting'])
    expect(isTicked(part)).toBe(ticked)
  })

  it('a quit date moved there stays moved, and the product is saved', async () => {
    const app = await start(plan)
    await open()
    await pressAll('type.cigarettes')
    await pulled(app, { ...plan, quitDate: '2026-12-06', smokingAtHome: true })
    await pressAll('save')
    expectSaved(app)
    expect(await app.stored()).toEqual({ ...plan, quitDate: '2026-12-06', smokingAtHome: true, products: ['vape', 'cigarettes'] })
  })

  it('a pull the page hears of shows the new answer at once', async () => {
    const app = await start(smoker)
    await open()
    await pulled(app, plan)
    await act(async () => app.tobaccoChanges.notify())
    await settle()
    expect([isShown('openPlan'), isShown('answer.never')]).toEqual([true, false])
  })

  it('the same answer given again there: "When did you stop?" is filled in again, also after a change here', async () => {
    const app = await start({ ...former, answeredOn: '2025-10-01' })
    await open()
    await pressAll('smokeAtHome.yes')
    expect(isTicked('stopped.1to5y')).toBe(false)
    const renewed = { ...former, answeredOn: '2026-12-02' }
    await pulled(app, renewed)
    await act(async () => app.tobaccoChanges.notify())
    await settle()
    expect(isTicked('stopped.1to5y')).toBe(true)
    await pressAll('smokeAtHome.yes', 'save')
    expectSaved(app)
    expect(await app.stored()).toEqual({ ...renewed, smokingAtHome: true })
  })
})

// The agreement stops counting between the tap and the save (RF-250, design README 7.1).
describe('a save the health agreement refuses', () => {
  const toast = () => screen.queryByTestId('notSaved.toast')
  const sayNo = (app: App) => storeHealthDecision(app.db, { granted: false, recordedAt: '2026-12-02T14:59:00.000Z' })

  it.each([
    ['a changed answer', smoker, ['answer.never']],
    ['a product with a plan running', plan, ['type.cigarettes']],
    ['the number a day alone', smoker, ['perDay.increase']],
    ['the first answer', null, ['answer.never', 'smokeAtHome.no']],
  ])('%s: the page closes, the toast says why, and nothing is stored', async (_name, stored, taps) => {
    const app = await start(stored, { onPhone: stored === smoker ? { status: 'yes', products: ['cigarettes'], perDay: 12, smokeAtHome: false } : {} })
    const before = [await app.stored(), (await app.storedAnswers()).tobacco]
    const shown = row()
    await open()
    await pressAll(...taps)
    await sayNo(app)
    await pressAll('save')
    expectSaved(app)
    expect(toast()).toHaveTextContent(/That wasn't saved, because health information is off\.$/)
    expect(row()).toBe(shown)
    expect([await app.stored(), (await app.storedAnswers()).tobacco]).toEqual(before)
  })

  it('must be asked again: its own words', async () => {
    const app = await start(smoker)
    await open()
    await pressAll('answer.never')
    await app.db.run('DELETE FROM consents')
    await pressAll('save')
    expect(app.path()).toBe('/profile')
    expect(toast()).toHaveTextContent(/That wasn't saved\. Answer the health agreement first\.$/)
    expect(await app.stored()).toEqual(smoker)
  })

  it.each([
    ['Save tapped twice', 'save'],
    ['Back tapped while it is saved', 'back'],
  ])('%s: closed once, and one toast', async (_name, second) => {
    const app = await start(smoker, { url: '/me' })
    await act(async () => router.push('/profile'))
    await settle()
    await open()
    await pressAll('answer.never')
    await sayNo(app)
    let write: () => void = () => undefined
    const held = new Promise<void>((resolve) => (write = resolve))
    const edit = app.tobacco.edit
    jest.spyOn(app.tobacco, 'edit').mockImplementation(async (...values) => (await held, edit(...values)))
    const count = notSavedToast.count()
    await pressAll('save')
    await press(`me.tobacco.${second}`)
    await act(async () => write())
    await settle()
    expect(app.path()).toBe('/profile')
    expect(toast()).toHaveTextContent(/That wasn't saved, because health information is off\.$/)
    expect(notSavedToast.count()).toBe(count + 1)
    expect(await app.stored()).toEqual(smoker)
  })

  it('the quit plan opened on top while it is saved: the toast waits until this page has closed', async () => {
    const app = await start(plan)
    await open()
    await pressAll('type.cigarettes')
    await sayNo(app)
    let write: () => void = () => undefined
    const held = new Promise<void>((resolve) => (write = resolve))
    const edit = app.tobacco.edit
    jest.spyOn(app.tobacco, 'edit').mockImplementation(async (...values) => (await held, edit(...values)))
    await pressAll('save', 'openPlan')
    await act(async () => write())
    await settle()
    expect(app.path()).toBe('/quit-plan')
    expect(toast()).toBeNull()
    await act(async () => router.back())
    await settle()
    expect(app.path()).toBe('/profile')
    expect(toast()).toHaveTextContent(/That wasn't saved, because health information is off\.$/)
  })
})

describe('storage', () => {
  it('a save that fails: the page stays, says so, and the old answer is kept', async () => {
    const app = await start(smoker)
    await open()
    await pressAll('answer.never')
    const run = jest.spyOn(app.db, 'transaction').mockRejectedValue(new Error('disk'))
    await pressAll('save')
    expect(screen.getByTestId('me.tobacco.error')).toHaveTextContent(/That wasn't saved\. Try again\.$/)
    expect(isTicked('answer.never')).toBe(true)
    run.mockRestore()
    expect(await app.stored()).toEqual(smoker)
    await pressAll('back')
    expect(row()).toMatch(/, Yes$/)
  })

  it('an answer that can not be read is never shown as "not added yet"; "Try again" reads it', async () => {
    const broken = await setUpAreasToAdd({ onboarding: { profile: { ...emptyAnswers.profile, birthYear: 1965 } } })
    await broken.tobacco.save(smoker, { updatedAt: '2026-11-20T10:00:00.000Z', newId: newTestId })
    const read = jest.spyOn(broken.tobacco, 'load').mockRejectedValue(new Error('disk'))
    const Layout = () => (
      <broken.Providers>
        <Stack screenOptions={{ headerShown: false }} />
      </broken.Providers>
    )
    await renderRouter({ _layout: Layout, 'profile/index': ProfileRoute, 'profile/[field]': ProfileEntryRoute }, { initialUrl: '/profile' })
    await settle()
    expect(screen.queryByTestId('me.profile.tobacco')).toBeNull()
    read.mockRestore()
    await press('onboarding.storageError.tryAgain')
    expect(row()).toMatch(/, Yes$/)
  })
})

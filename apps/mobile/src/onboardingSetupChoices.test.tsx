import type { OnboardingState, SetupChoices } from '@tothe100/platform-storage'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import { useOnboardingState } from './hooks'
import { defaultRhythm, emptyAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { skipStep } from './onboardingFlow'
import { changedSetupChoices, createOnboardingStore } from './onboardingStore'
import { createFakeServices, createMemoryRepository } from './onboardingTestHarness'
import type { ReviewDayEntry } from './reviewDays'

// RF-210 part A: the alcohol answer and the main focus on the screens. The account's rows are what they show once setup is
// done, and only what the person changes goes back.

type SetUp = { answers?: Partial<OnboardingAnswers>; completed?: boolean; rows?: SetupChoices }

const setUp = async ({ answers = {}, completed = true, rows = {} }: SetUp = {}) => {
  let current = rows
  let failing = false
  const sent: SetupChoices[] = []
  const listeners = new Set<() => void>()
  const onSetupFinished = jest.fn()
  const reviewDayChanges: ReviewDayEntry[] = []
  const repository = createMemoryRepository({
    currentStep: completed ? 'save' : 'alcohol',
    answers: JSON.stringify({ ...emptyAnswers, ...answers }),
    completedAt: completed ? '2026-12-01T10:00:00.000Z' : null,
    updatedAt: 't',
  })
  const { saveState } = repository
  repository.saveState = async (state: OnboardingState, options) => {
    if (failing) throw new Error('disk')
    if (options?.setupChoices) sent.push(options.setupChoices.choices)
    await saveState(state)
  }
  const store = createOnboardingStore(repository, {
    now: () => new Date('2026-12-26T10:00:00Z'),
    newId: () => 'id',
    region: 'GB',
    language: () => 'en',
    setupAnswers: { load: async () => current },
    onSetupAnswersChanged: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    onSetupFinished,
    reviewDays: {
      load: async () => [{ fromDay: '2026-12-01', day: 'sat' }],
      change: async (entry) => void reviewDayChanges.push(entry),
    },
  })
  const openStore = async () => store
  const services = createFakeServices()
  const hook = await renderHook(() => useOnboardingState(openStore, services))
  await waitFor(() => expect(hook.result.current.status).toBe('ready'))
  return {
    hook,
    sent,
    onSetupFinished,
    reviewDayChanges: () => reviewDayChanges,
    shown: () => {
      const { alcohol, mainFocus } = hook.result.current.answers
      return { alcohol, mainFocus }
    },
    pull: async (next: SetupChoices) => {
      current = next
      await act(async () => listeners.forEach((listener) => listener()))
    },
    change: (next: Partial<OnboardingAnswers>) => act(async () => hook.result.current.update((stored) => ({ ...stored, ...next }))),
    fail: (isFailing: boolean) => {
      failing = isFailing
    },
  }
}

describe('what the screens show', () => {
  it('after setup the account answers win, and a pull reaches the screens without a restart', async () => {
    const app = await setUp({ answers: { alcohol: 'yes', mainFocus: 'sleep' }, rows: { alcohol: 'noOrRarely' } })
    expect(app.shown()).toEqual({ alcohol: 'noOrRarely', mainFocus: 'sleep' })
    await app.pull({ alcohol: 'noOrRarely', main_focus: 'stress' })
    await waitFor(() => expect(app.shown()).toEqual({ alcohol: 'noOrRarely', mainFocus: 'stress' }))
    expect(app.sent).toEqual([])
  })

  it('during setup the account answers only fill what is unanswered, and are not sent back', async () => {
    const app = await setUp({ completed: false, answers: { mainFocus: 'sleep' }, rows: { alcohol: 'yes', main_focus: 'stress' } })
    expect(app.shown()).toEqual({ alcohol: 'yes', mainFocus: 'sleep' })
    await app.change({ reasons: ['travel'] })
    expect(app.sent).toEqual([])
  })

  it('finishing setup shows the account answers and asks for a pass, once', async () => {
    const app = await setUp({ completed: false, answers: { mainFocus: 'sleep' }, rows: { main_focus: 'stress' } })
    await act(async () => app.hook.result.current.complete())
    expect(app.shown().mainFocus).toBe('stress')
    await app.change({ reasons: ['travel'] })
    expect(app.onSetupFinished).toHaveBeenCalledTimes(1)
    expect(app.sent).toEqual([])
  })
})

describe('what goes to the account', () => {
  it('the changed answer, once, and not the other one', async () => {
    const app = await setUp({ rows: { alcohol: 'yes', main_focus: 'sleep' } })
    await app.change({ alcohol: 'noOrRarely' })
    await app.change({ reasons: ['travel'] })
    expect(app.sent).toEqual([{ alcohol: 'noOrRarely' }])
  })

  it('an answer whose save failed goes with the next save', async () => {
    const app = await setUp()
    app.fail(true)
    await app.change({ alcohol: 'yes' })
    app.fail(false)
    await app.change({ reasons: ['travel'] })
    expect(app.sent).toEqual([{ alcohol: 'yes' }])
  })

  it('an answer emptied again never goes, and emptying one never deletes the account answer', async () => {
    const app = await setUp({ rows: { main_focus: 'sleep' } })
    app.fail(true)
    await app.change({ alcohol: 'yes' })
    app.fail(false)
    await app.change({ alcohol: null, mainFocus: null })
    expect(app.sent).toEqual([])
  })
})

describe('the review day in setup', () => {
  const pick = (reviewDay: 'sat' | 'sun' | 'mon'): OnboardingAnswers => ({ ...emptyAnswers, rhythm: { ...defaultRhythm, reviewDay } })

  it('a day the person picks counts as a choice, also Sunday; Skip does not', () => {
    expect(changedSetupChoices(emptyAnswers, pick('sat'))).toEqual({ reviewDay: 'sat' })
    expect(changedSetupChoices(pick('mon'), pick('sun'))).toEqual({ reviewDay: 'sun' })
    expect(changedSetupChoices(pick('mon'), skipStep(pick('mon'), 'rhythm'))).toEqual({})
  })

  it('goes with the save, and a failed save keeps it for the next one', async () => {
    const app = await setUp({ completed: false })
    app.fail(true)
    await app.change({ rhythm: { ...defaultRhythm, reviewDay: 'mon' } })
    app.fail(false)
    await app.change({ reasons: ['travel'] })
    expect(app.reviewDayChanges()).toEqual([expect.objectContaining({ day: 'mon' })])
  })
})

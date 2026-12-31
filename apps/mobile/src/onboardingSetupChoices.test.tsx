import type { OnboardingState, SetupChoiceChanges, SetupChoices } from '@tothe100/platform-storage'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import { useOnboardingState } from './hooks'
import { defaultRhythm, emptyAnswers, emptyDrinking, type DrinkingAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { setAlcohol, setDrinking, skipStep, withoutHealthAnswers } from './onboardingFlow'
import { changedSetupChoices, createOnboardingStore } from './onboardingStore'
import { createFakeServices, createMemoryRepository, storeMemoryHealthDecision } from './onboardingTestHarness'
import type { ReviewDayEntry } from './reviewDays'

// RF-210 part A: the alcohol answer and the main focus on the screens. The account's rows are what they show once setup is
// done, and only what the person changes goes back.

type SetUp = { answers?: Partial<OnboardingAnswers>; completed?: boolean; rows?: SetupChoices; isCopied?: boolean }

const setUp = async ({ answers = {}, completed = true, rows = {}, isCopied = false }: SetUp = {}) => {
  let current = rows
  let failing = false
  const sent: SetupChoiceChanges[] = []
  const listeners = new Set<() => void>()
  const onSetupFinished = jest.fn()
  const reviewDayChanges: ReviewDayEntry[] = []
  const repository = createMemoryRepository({
    currentStep: completed ? 'save' : 'alcohol',
    answers: JSON.stringify({ ...emptyAnswers, ...answers }),
    completedAt: completed ? '2026-12-01T10:00:00.000Z' : null,
    updatedAt: 't',
  })
  storeMemoryHealthDecision(repository)
  const { saveState } = repository
  repository.saveState = async (state: OnboardingState, options) => {
    if (failing) throw new Error('disk')
    if (options?.setupChoices) sent.push(options.setupChoices.choices)
    if (options?.reviewDay) reviewDayChanges.push(options.reviewDay.entry)
    await saveState(state)
  }
  const store = createOnboardingStore(repository, {
    now: () => new Date('2026-12-26T10:00:00Z'),
    newId: () => 'id',
    region: 'GB',
    language: () => 'en',
    setupAnswers: { load: async () => current, isCopied: async () => isCopied },
    onSetupAnswersChanged: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    onSetupFinished,
    reviewDays: {
      load: async () => [{ fromDay: '2026-12-01', day: 'sat' }],
      change: async () => {
        throw new Error('In setup the review day goes with the save')
      },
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
    drinking: () => hook.result.current.answers.drinking,
    // Every change is made before the first save has run, like quick taps.
    tap: (...changes: ((answers: OnboardingAnswers) => OnboardingAnswers)[]) => act(async () => changes.forEach((change) => hook.result.current.update(change))),
    change: (next: Partial<OnboardingAnswers>) => act(async () => hook.result.current.update((stored) => ({ ...stored, ...next }))),
    declineOnAnotherPhone: () => storeMemoryHealthDecision(repository, false),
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
    await app.change({ mainFocus: 'stress' })
    await app.change({ reasons: ['travel'] })
    expect(app.sent).toEqual([{ main_focus: 'stress' }])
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
    expect(changedSetupChoices(emptyAnswers, pick('sat'), false)).toEqual({ reviewDay: 'sat' })
    expect(changedSetupChoices(pick('mon'), pick('sun'), false)).toEqual({ reviewDay: 'sun' })
    expect(changedSetupChoices(pick('mon'), skipStep(pick('mon'), 'rhythm'), false)).toEqual({})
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

describe('the three alcohol questions', () => {
  const three: DrinkingAnswers = { days: '3', usual: '2', most: '4to5' }
  const threeRows: SetupChoices = { alcohol_days: '3', alcohol_usual: '2', alcohol_most: '4to5' }
  const allDeleted: SetupChoiceChanges = { alcohol_days: null, alcohol_usual: null, alcohol_most: null }
  const sayNo = (answers: OnboardingAnswers) => setAlcohol(answers, 'noOrRarely')
  const sayYes = (answers: OnboardingAnswers) => setAlcohol(answers, 'yes')
  const clearDays = (answers: OnboardingAnswers) => setDrinking(answers, 'days', null)
  const drinker = { rows: { alcohol: 'yes', ...threeRows } }
  // What the account's rows get from all saves together.
  const sentInAll = (sent: readonly SetupChoiceChanges[]) => Object.assign({}, ...sent) as SetupChoiceChanges

  describe('a question without a row', () => {
    it("isn't answered once the copy was made, whatever is still in memory or in the setup state", async () => {
      const app = await setUp({ answers: { alcohol: 'yes', drinking: three, mainFocus: 'sleep' }, rows: { alcohol: 'yes', alcohol_days: '6' }, isCopied: true })
      expect(app.drinking()).toEqual({ days: '6', usual: null, most: null })
      expect(app.shown()).toEqual({ alcohol: 'yes', mainFocus: null })
      await app.pull({ alcohol: 'yes' })
      await waitFor(() => expect(app.drinking()).toEqual(emptyDrinking))
    })

    it('keeps the answer on this phone until the copy', async () => {
      const app = await setUp({ answers: { alcohol: 'yes', drinking: three }, rows: { alcohol_days: '6' } })
      expect(app.drinking()).toEqual({ ...three, days: '6' })
    })
  })

  it('none are shown without "Yes"', async () => {
    const app = await setUp({ rows: { alcohol: 'noOrRarely', ...threeRows }, isCopied: true })
    expect(app.drinking()).toEqual(emptyDrinking)
  })

  it('a new answer goes, and only that one', async () => {
    const app = await setUp(drinker)
    await app.tap((answers) => setDrinking(answers, 'usual', '6plus'))
    expect(app.sent).toEqual([{ alcohol_usual: '6plus' }])
  })

  it('"Clear" deletes the answer in the account', async () => {
    const app = await setUp(drinker)
    await app.tap(clearDays)
    expect(app.sent).toEqual([{ alcohol_days: null }])
  })

  describe('"No or rarely" deletes the three', () => {
    it('in the same save', async () => {
      const app = await setUp(drinker)
      await app.tap(sayNo)
      expect(app.sent).toEqual([{ alcohol: 'noOrRarely', ...allDeleted }])
    })

    it('also with a quick "Yes" after it, and an answer given then stays', async () => {
      const app = await setUp(drinker)
      await app.tap(sayNo, sayYes)
      expect(sentInAll(app.sent)).toEqual({ alcohol: 'yes', ...allDeleted })
      await app.tap(sayNo, sayYes, (answers) => setDrinking(answers, 'days', '2'))
      expect(sentInAll(app.sent)).toEqual({ alcohol: 'yes', ...allDeleted, alcohol_days: '2' })
    })

    it.each([true, false])('after a failed save, with the next one that works (setup done: %s)', async (completed) => {
      const app = await setUp({ ...drinker, completed })
      app.fail(true)
      await app.tap(sayNo, sayYes)
      app.fail(false)
      expect(app.sent).toEqual([])
      await app.change({ reasons: ['travel'] })
      expect(app.sent).toEqual([{ alcohol: 'yes', ...allDeleted }])
    })

    it('after a failed save, when setup finishes: the account answers do not come back over it', async () => {
      const app = await setUp({ ...drinker, completed: false })
      app.fail(true)
      await app.tap(sayNo, sayYes)
      app.fail(false)
      await act(async () => app.hook.result.current.complete())
      expect(sentInAll(app.sent)).toEqual({ alcohol: 'yes', ...allDeleted })
      expect(app.drinking()).toEqual(emptyDrinking)
    })

    it('after a failed save and a "no" on another phone, when setup finishes: only the main focus goes to the account (RF-248)', async () => {
      const app = await setUp({ completed: false })
      app.fail(true)
      await app.tap(sayYes, (answers) => setDrinking(answers, 'days', '2'), (answers) => ({ ...answers, mainFocus: 'stress' }))
      app.fail(false)
      app.declineOnAnotherPhone()
      await act(async () => app.hook.result.current.complete())
      expect(sentInAll(app.sent)).toEqual({ main_focus: 'stress' })
      expect(app.shown()).toEqual({ alcohol: null, mainFocus: 'stress' })
    })
  })

  // Another phone's late answers can be saved here under "No or rarely", where no page shows them.
  it.each<[boolean, SetupChoiceChanges]>([
    [true, { alcohol: 'yes', ...allDeleted }],
    [false, { alcohol: 'yes' }],
  ])('"Yes" after a saved "No or rarely" deletes what is left of the three, only once setup is done (%s)', async (completed, expected) => {
    const app = await setUp({ answers: { alcohol: 'noOrRarely' }, rows: { alcohol: 'noOrRarely', ...threeRows }, completed })
    await app.tap(sayYes)
    expect(app.sent).toEqual([expected])
  })

  describe('Skip in setup never deletes the account answer', () => {
    it.each(['alcohol', 'alcoholDays', 'alcoholUsual', 'alcoholMost'] as const)('on %s', async (step) => {
      const app = await setUp({ ...drinker, completed: false })
      await app.tap((answers) => skipStep(answers, step))
      expect(app.sent).toEqual([])
    })

    it('also after a "No or rarely" that was lost with a failed save, once the saved answers are back', async () => {
      const app = await setUp({ ...drinker, completed: false })
      app.fail(true)
      await app.tap(sayNo)
      app.fail(false)
      await app.pull({ alcohol: 'yes', ...threeRows })
      await waitFor(() => expect(app.drinking()).toEqual(three))
      await app.tap((answers) => skipStep(answers, 'alcoholDays'))
      expect(app.sent).toEqual([])
    })
  })

  describe.each<[string, (answers: OnboardingAnswers) => OnboardingAnswers]>([
    ['Skip', (answers) => skipStep(answers, 'alcohol')],
    ['declining health information', withoutHealthAnswers],
  ])('"No or rarely" that failed to save, then %s', (_name, leaveEmpty) => {
    it('the next save that works deletes nothing', async () => {
      const app = await setUp({ ...drinker, completed: false })
      app.fail(true)
      await app.tap(sayNo)
      app.fail(false)
      await app.tap(leaveEmpty)
      await app.change({ reasons: ['travel'] })
      expect(app.sent).toEqual([])
    })

    it('a "Yes" after it deletes nothing either', async () => {
      const app = await setUp({ ...drinker, completed: false })
      app.fail(true)
      await app.tap(sayNo)
      await app.tap(leaveEmpty)
      await app.tap(sayYes)
      app.fail(false)
      await app.change({ reasons: ['travel'] })
      expect(app.sent).toEqual([{ alcohol: 'yes' }])
    })
  })

  it('declining health information deletes nothing in the account', async () => {
    const app = await setUp(drinker)
    await app.tap(withoutHealthAnswers)
    expect(app.sent).toEqual([])
  })
})

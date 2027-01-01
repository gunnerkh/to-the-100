import { act, render, waitFor } from '@testing-library/react-native'
import type { PillarId } from '@tothe100/core-scoring'
import { createHealthWeightRepository, eraseHealthData, exportLocalData, readHealthEraseCount } from '@tothe100/platform-storage'
import { areasNow, newTestId, setUpAreasToAdd, type AreasToAddSetup } from './areasToAddTestHarness'
import { useAreasToAdd, useCheckIn, useOnboarding, type AreasToAdd } from './hooks'
import { emptyAnswers, emptyTobacco, type OnboardingAnswers, type TobaccoAnswers } from './onboardingAnswers'
import { openTestDatabase } from './sync/testDatabase'

// Areas to add on the app's own stores and database: what one answer changes on the phone, in the score and in the
// queue for sync. Wednesday 2 December 2026; setup finished on 20 November with every question skipped.
const now = areasNow
const today = '2026-12-02'

const writeOptions = { updatedAt: now.toISOString(), newId: newTestId }

let areas: AreasToAdd
let scoring: ReturnType<typeof useCheckIn>['score']
let answers: OnboardingAnswers
const Probe = () => {
  areas = useAreasToAdd()
  scoring = useCheckIn().score
  answers = useOnboarding().answers
  return null
}

const start = async (setup: AreasToAddSetup = {}) => {
  const app = await setUpAreasToAdd(setup)
  const { Providers, requestSync } = app
  await render(<Providers><Probe /></Providers>)
  await waitFor(() => ((setup.consent ?? true) ? expect(areas.groups).not.toBeNull() : expect(scoring.status).toBe('noConsent')))
  requestSync.mockClear()
  return app
}

const save = async <T,>(run: () => Promise<T>): Promise<T> => {
  let result: T | undefined
  await act(async () => {
    result = await run()
  })
  return result as T
}
const pillar = (id: PillarId) => (scoring.status === 'ready' ? scoring.result.pillars.find((entry) => entry.id === id) : undefined)
const itemIds = () => areas.groups?.items.map((item) => item.id)
const failOnce = <Store, Name extends keyof Store>(store: Store, name: Name) => {
  const real = store[name]
  store[name] = (async () => {
    store[name] = real
    throw new Error('disk full')
  }) as Store[Name]
}

const profileWith = (change: Partial<OnboardingAnswers['profile']>) => ({ profile: { ...emptyAnswers.profile, ...change } })
const neverSmoked: TobaccoAnswers = { ...emptyTobacco, status: 'never', smokeAtHome: false }

// RF-120: sql.js compiles its WebAssembly on the first open, so the first test would pay for it.
beforeAll(async () => {
  await (await openTestDatabase()).close()
})

describe('saving one answer: the phone, the score and the queue for sync', () => {
  it('purpose: both statements at once, no draft; the area is measured and leaves the list', async () => {
    const app = await start()
    expect(itemIds()).toContain('purpose')
    expect(await save(() => areas.save.purpose([4, 3]))).toBe(true)
    expect(await app.periodic()).toEqual([{ answer_type: 'purpose', answered_on: today, value: 3.5, item_answers: '[4,3]' }])
    expect(pillar('purpose')?.measured).toBe(true)
    expect(itemIds()).not.toContain('purpose')
    expect(await app.queued()).toEqual(['periodic_answers'])
    expect(app.requestSync).toHaveBeenCalled()
  })

  it('close people: measured at once; groups adds to the same area', async () => {
    const app = await start()
    expect(await save(() => areas.save.closePeople('3-5'))).toBe(true)
    expect(pillar('familyFriends')?.measured).toBe(true)
    expect(itemIds()).not.toContain('closePeople')
    const before = pillar('familyFriends')?.fraction ?? 0
    expect(await save(() => areas.save.groups(true))).toBe(true)
    expect(pillar('familyFriends')?.components.find((part) => part.id === 'groups')?.earned).toBeGreaterThan(0)
    expect(pillar('familyFriends')?.fraction ?? 0).toBeGreaterThanOrEqual(before)
    expect(await app.queued()).toEqual(['periodic_answers', 'periodic_answers'])
  })

  it('strength: saved for the current review week, 0 too; the item leaves the list, and the score counts it from the review day', async () => {
    const app = await start()
    expect(await save(() => areas.save.strengthDays('2026-11-30', 0))).toBe(true)
    expect(await app.db.getAll('SELECT week_start, strength_days FROM weekly_answers')).toEqual([{ week_start: '2026-11-30', strength_days: 0 }])
    expect(itemIds()).not.toContain('strength')
    expect(areas.groups?.fillingIn).toContain('fitness')
    expect(pillar('fitness')?.progress?.have).toBe(0)
    expect(await app.queued()).toEqual(['weekly_answers'])
  })

  it('body: height to the synced profile, then the weight of today; the area is measured', async () => {
    const app = await start()
    expect(areas.groups?.items.find((item) => item.id === 'body')?.questions).toEqual(['height', 'weight'])
    expect(await save(() => areas.save.measure('height', 165))).toBe('saved')
    expect((await app.profile.load())?.heightCm).toBe(165)
    expect(await app.queued()).toEqual(['profile'])
    expect(app.requestSync).toHaveBeenCalled()
    expect(areas.groups?.items.find((item) => item.id === 'body')?.questions).toEqual(['weight'])
    expect(await save(() => areas.save.measure('weight', 70.04))).toBe('saved')
    expect(await app.periodic()).toEqual([{ answer_type: 'weight', answered_on: today, value: 70, item_answers: null }])
    expect(pillar('body')?.measured).toBe(true)
    expect(await app.queued()).toEqual(['periodic_answers', 'profile'])
  })

  it('only the height missing: that is all it asks, and it measures the area', async () => {
    await start({ onboarding: profileWith({ weightKg: 70 }) })
    expect(areas.groups?.items.find((item) => item.id === 'body')?.questions).toEqual(['height'])
    expect(await save(() => areas.save.measure('height', 165))).toBe('saved')
    expect(pillar('body')?.measured).toBe(true)
  })

  it('a waist is saved as a waist', async () => {
    const app = await start({ onboarding: profileWith({ heightCm: 165 }) })
    expect(await save(() => areas.save.measure('waist', 88))).toBe('saved')
    expect(await app.periodic()).toEqual([{ answer_type: 'waist', answered_on: today, value: 88, item_answers: null }])
  })

  it('alcohol: "Yes" moves it to filling in, "No or rarely" measures it', async () => {
    const app = await start()
    expect(itemIds()).toContain('alcohol')
    expect(await save(() => areas.save.alcohol('yes'))).toBe(true)
    expect(itemIds()).not.toContain('alcohol')
    expect(areas.groups?.fillingIn).toContain('alcohol')
    expect(await save(() => areas.save.alcohol('noOrRarely'))).toBe(true)
    expect(pillar('alcohol')?.measured).toBe(true)
    expect((await app.storedAnswers()).alcohol).toBe('noOrRarely')
  })

  it('tobacco: the answer and its row dated today, which goes up once a pull shows the account has none', async () => {
    const app = await start()
    expect(itemIds()).toContain('tobacco')
    const smoker: TobaccoAnswers = { ...emptyTobacco, status: 'yes', products: ['cigarettes'], perDay: 12, smokeAtHome: true }
    expect(await save(() => areas.save.tobacco(smoker))).toBe(true)
    expect(await app.tobacco.load()).toMatchObject({ status: 'current', products: ['cigarettes'], smokingAtHome: true, answeredOn: today, quitDate: null })
    expect((await app.storedAnswers()).tobacco).toEqual(smoker)
    expect(pillar('smokeFree')?.measured).toBe(true)
    expect(itemIds()).not.toContain('tobacco')
    expect(app.requestSync).toHaveBeenCalled()
    expect(await app.queued()).toEqual([])
    expect(await app.tobacco.settleOnboardingCopy()).toBe('queued')
    expect(await app.queued()).toEqual(['tobacco'])
  })
})

describe('"Is this right?" (Dr. Fatima, step 1 ruling 3.1)', () => {
  it('nothing is saved until the person confirms, and never for a number that is refused', async () => {
    const app = await start({ onboarding: profileWith({ heightCm: 165 }) })
    expect(await save(() => areas.save.measure('weight', 19))).toBe('refused')
    expect(await save(() => areas.save.measure('weight', 19, { isConfirmed: true }))).toBe('refused')
    expect(await save(() => areas.save.measure('weight', 210))).toBe('ask')
    expect(await app.periodic()).toEqual([])
    expect(await save(() => areas.save.measure('weight', 210, { isConfirmed: true }))).toBe('saved')
    expect(await app.periodic()).toHaveLength(1)
  })

  it('compares with the weight from the health app too, until it is deleted, and saves nothing about the check', async () => {
    const app = await start({
      onboarding: profileWith({ heightCm: 165 }),
      seed: async (db) => {
        await createHealthWeightRepository(db).settleReading(
          { weights: [{ day: '2026-12-01', kg: 72.4 }], fromDay: '2026-11-03', toDay: today, isAllowed: true },
          { today, arePastDaysSaved: false, ...writeOptions },
        )
      },
    })
    expect(await save(() => areas.save.measure('weight', 159))).toBe('ask')
    expect(await app.periodic()).toEqual([])
    expect(await app.queued()).toEqual([])
    expect(await save(() => app.healthWeight.deleteWeight('2026-12-01'))).toBe(true)
    await waitFor(() => expect(pillar('body')?.measured).toBe(false))
    expect(await save(() => areas.save.measure('weight', 159))).toBe('saved')
  })

  it('compares with the weight from setup, and then with the last one added', async () => {
    await start({ onboarding: profileWith({ heightCm: 165, weightKg: 72 }) })
    expect(await save(() => areas.save.measure('weight', 159))).toBe('ask')
    expect(await save(() => areas.save.measure('weight', 88))).toBe('saved')
    expect(await save(() => areas.save.measure('weight', 105))).toBe('saved')
  })
})

describe('when it cannot be saved', () => {
  it('a full disk: false, and the item stays in the list', async () => {
    const app = await start()
    failOnce(app.weekly, 'savePeriodic')
    expect(await save(() => areas.save.purpose([4, 3]))).toBe(false)
    expect(itemIds()).toContain('purpose')
    failOnce(app.weekly, 'saveWeeklyAnswers')
    expect(await save(() => areas.save.strengthDays('2026-11-30', 2))).toBe(false)
    expect(itemIds()).toContain('strength')
    failOnce(app.profile, 'save')
    expect(await save(() => areas.save.measure('height', 165))).toBe('failed')
    expect(answers.profile.heightCm).toBeNull()
    expect((await app.storedAnswers()).profile.heightCm).toBeNull()
    expect((await app.profile.load())?.heightCm).toBeNull()
    failOnce(app.onboardingRepository, 'saveState')
    expect(await save(() => areas.save.alcohol('noOrRarely'))).toBe(false)
    expect(itemIds()).toContain('alcohol')
    failOnce(app.tobacco, 'saveOnboardingCopy')
    expect(await save(() => areas.save.tobacco(neverSmoked))).toBe(false)
    expect(itemIds()).toContain('tobacco')
    expect(await app.tobacco.load()).toBeNull()
    // The next try works.
    expect(await save(() => areas.save.tobacco(neverSmoked))).toBe(true)
    expect(itemIds()).not.toContain('tobacco')
  })

  it('tobacco: stored, but the answers in memory are not written along: the item still goes', async () => {
    const app = await start()
    failOnce(app.onboardingRepository, 'saveState')
    expect(await save(() => areas.save.tobacco(neverSmoked))).toBe(true)
    await waitFor(() => expect(itemIds()).not.toContain('tobacco'))
    expect(answers.tobacco.status).toBe('never')
    expect((await app.storedAnswers()).tobacco.status).toBe('never')
    expect(await app.tobacco.load()).toMatchObject({ status: 'never' })
  })

  it('tobacco: a quit plan another phone sent meanwhile is never replaced', async () => {
    const app = await start()
    const plan = { status: 'quitting' as const, quitDate: '2026-12-10', products: ['cigarettes'], smokingAtHome: false, answeredOn: '2026-11-25', stoppedAgo: null }
    await app.tobacco.save(plan, writeOptions)
    expect(await save(() => areas.save.tobacco(neverSmoked))).toBe(false)
    expect(await app.tobacco.load()).toMatchObject(plan)
    expect((await app.storedAnswers()).tobacco.status).toBeNull()
  })

  it('a weight typed before "Delete my health information" is dropped', async () => {
    const app = await start({ onboarding: profileWith({ heightCm: 165 }) })
    const typedAtEraseCount = await readHealthEraseCount(app.db)
    await eraseHealthData(app.db, { at: now.toISOString(), serverErasePending: false })
    expect(await save(() => areas.save.measure('weight', 70, { typedAtEraseCount }))).toBe('failed')
    expect(await app.periodic()).toEqual([])
  })
})

describe('the Home card and the score off', () => {
  it('"Not now" is kept on this phone only, is in the export, and the item stays in the list', async () => {
    const app = await start()
    expect(areas.suggestion?.id).toBe('tobacco')
    await act(async () => areas.putOff('tobacco'))
    expect(areas.suggestion?.id).toBe('closePeople')
    expect(itemIds()).toContain('tobacco')
    await waitFor(async () => expect((await app.weekly.load(today)).state.areasPutOff).toEqual({ tobacco: today }))
    expect(await app.queued()).toEqual([])
    expect(JSON.stringify((await exportLocalData(app.db)).weekly_review_state)).toContain('areasPutOff')
  })

  it('with the score off there is nothing to add', async () => {
    const app = await start({ consent: false })
    expect(areas.groups).toBeNull()
    expect(areas.suggestion).toBeNull()
    await expect(save(() => areas.save.tobacco(neverSmoked))).rejects.toMatchObject({ refusedAs: 'healthOff' })
    expect(await app.tobacco.load()).toBeNull()
  })
})

import { createHealthConsentChanges } from './healthConsentChanges'
import { emptyAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { createOnboardingStore, localProfileId, withSyncedProfile, type SyncedProfile } from './onboardingStore'
import { createMemoryRepository, storeMemoryHealthDecision } from './onboardingTestHarness'

const createStore = (repository = createMemoryRepository(), times: string[] = []) => {
  let tick = 0
  const store = createOnboardingStore(repository, {
    now: () => new Date(times[tick++] ?? '2026-11-29T12:00:00Z'),
    newId: () => `id-${tick}`,
    region: 'AZ',
    language: () => 'az',
  })
  return { store, repository }
}

describe('createOnboardingStore', () => {
  it('reads the health-data decision from the latest consent row', async () => {
    const { store, repository } = createStore()
    await store.recordHealthDecision({ granted: true, market: 'az', language: 'az' })
    await store.recordHealthDecision({ granted: false, market: 'az', language: 'az' })

    expect((await store.load()).healthConsent).toBe('declined')
    expect(repository.consents).toHaveLength(2)
  })

  it('saves the profile in the language of that moment, not the one the app started in', async () => {
    const repository = createMemoryRepository()
    let language = 'en'
    const saveProfile = jest.spyOn(repository, 'saveProfile')
    const store = createOnboardingStore(repository, { now: () => new Date(), newId: () => 'id', region: 'AZ', language: () => language })
    language = 'az'
    await store.saveProfile(emptyAnswers)
    expect(saveProfile.mock.calls[0]?.[0]).toMatchObject({ language: 'az', region: 'AZ' })
  })

  it('has no decision before the user is asked', async () => {
    expect((await createStore().store.load()).healthConsent).toBeNull()
  })

  it('reads the health-data decision alone, for a reload after a change outside onboarding (bug A4)', async () => {
    const { store, repository } = createStore()
    expect((await store.loadHealthAgreement()).healthConsent).toBeNull()
    repository.consents.push({ id: 'me', purpose: 'healthProcessing', version: 'v1', granted: false, recordedAt: 't' })
    expect((await store.loadHealthAgreement()).healthConsent).toBe('declined')
  })

  it('passes on changes to the health-data decision made outside onboarding; none without a source', () => {
    const changes = createHealthConsentChanges()
    const store = createOnboardingStore(createMemoryRepository(), {
      now: () => new Date(),
      newId: () => 'id',
      region: null,
      language: () => 'en',
      onHealthConsentChanged: changes.subscribe,
    })
    const listener = jest.fn()
    const unsubscribe = store.onExternalChange?.(listener)
    changes.notify()
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe?.()
    changes.notify()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(createStore().store.onExternalChange).toBeUndefined()
  })

  it('RF-131: tells the app about a stored "no", not about a "yes" or a "no" that could not be stored', async () => {
    const repository = createMemoryRepository()
    const onConsentDeclined = jest.fn()
    const store = createOnboardingStore(repository, { now: () => new Date(), newId: () => 'id', region: null, language: () => 'en', onConsentDeclined })
    await store.recordHealthDecision({ granted: true, market: 'az', language: 'az' })
    expect(onConsentDeclined).not.toHaveBeenCalled()
    await store.recordHealthDecision({ granted: false, market: 'az', language: 'az' })
    expect(onConsentDeclined).toHaveBeenCalledTimes(1)
    jest.spyOn(repository, 'recordHealthDecision').mockRejectedValueOnce(new Error('disk full'))
    await expect(store.recordHealthDecision({ granted: false, market: 'az', language: 'az' })).rejects.toThrow('disk full')
    expect(onConsentDeclined).toHaveBeenCalledTimes(1)
  })

  it('keeps the first completion time on later saves', async () => {
    const { store, repository } = createStore(createMemoryRepository(), ['2026-11-29T10:00:00Z', '2026-11-30T10:00:00Z'])
    const snapshot = { answers: emptyAnswers, currentStep: 'save' as const, completed: true }

    await store.save(snapshot)
    await store.save(snapshot)

    expect(repository.state).toMatchObject({ completedAt: '2026-11-29T10:00:00.000Z', updatedAt: '2026-11-30T10:00:00.000Z' })
  })

  it('keeps a completion time read back after a restart', async () => {
    const repository = createMemoryRepository({ currentStep: 'save', answers: '', completedAt: 'first', updatedAt: 't0' })
    const { store } = createStore(repository)
    await store.load()

    await store.save({ answers: emptyAnswers, currentStep: 'save', completed: true })

    expect(repository.state?.completedAt).toBe('first')
  })

  it('passes a failed consent write on to the caller', async () => {
    const repository = createMemoryRepository()
    repository.recordHealthDecision = jest.fn(async () => {
      throw new Error('disk full')
    })

    await expect(createStore(repository).store.recordHealthDecision({ granted: true, market: 'az', language: 'az' })).rejects.toThrow(
      'disk full',
    )
  })
})

// RF-89: every screen reads the profile through `answers.profile`, so the store lays the synced profile row over it.
describe('the synced profile in the answers (RF-89)', () => {
  const synced: SyncedProfile = { birthYear: 1961, sex: 'female', heightCm: 158, wheelchair: false, hideWeight: true }
  const typed: OnboardingAnswers = {
    ...emptyAnswers,
    profile: { birthYear: 1990, sex: null, heightCm: 180, weightKg: 80, wheelchair: null, hideWeight: false },
  }

  const storeWith = (row: SyncedProfile | null, repository = createMemoryRepository()) => {
    const listeners = new Set<() => void>()
    const store = createOnboardingStore(repository, {
      now: () => new Date('2026-12-10T10:00:00Z'),
      newId: () => 'id',
      region: 'AZ',
      language: () => 'az',
      profile: { load: async () => row },
      onProfileChanged: (listener) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
    })
    return { store, repository, notify: () => listeners.forEach((listener) => listener()) }
  }

  it('after onboarding, the row is the answer; weight stays from the answers', () => {
    expect(withSyncedProfile(typed, synced, true).profile).toEqual({ ...synced, weightKg: 80 })
  })

  it('before onboarding is done, the row only fills what is unanswered', () => {
    expect(withSyncedProfile(typed, synced, false).profile).toEqual({ birthYear: 1990, sex: 'female', heightCm: 180, weightKg: 80, wheelchair: false, hideWeight: true })
  })

  it('without a row, or when nothing changes, returns the same answers', () => {
    expect(withSyncedProfile(typed, null, true)).toBe(typed)
    const same = withSyncedProfile(typed, synced, true)
    expect(withSyncedProfile(same, synced, true)).toBe(same)
  })

  it('load lays the row over the stored answers once onboarding is done', async () => {
    const repository = createMemoryRepository({ currentStep: 'save', answers: JSON.stringify(typed), completedAt: 't', updatedAt: 't' })
    const { store } = storeWith(synced, repository)
    expect((await store.load()).answers.profile).toEqual({ ...synced, weightKg: 80 })
  })

  it('load reads the answers alone with no row (the phone before onboarding saved the profile)', async () => {
    const repository = createMemoryRepository({ currentStep: 'profile', answers: JSON.stringify(typed), completedAt: null, updatedAt: 't' })
    expect((await storeWith(null, repository).store.load()).answers).toEqual(typed)
    expect(await storeWith(null).store.loadProfile?.()).toBeNull()
  })

  it('saving the profile keeps a row value for what was left unanswered', async () => {
    const { store, repository } = storeWith(synced)
    storeMemoryHealthDecision(repository)
    await store.saveProfile(typed)
    expect(repository.profile).toEqual({
      id: localProfileId,
      birthYear: 1990,
      sex: 'female',
      heightCm: 180,
      wheelchair: false,
      region: 'AZ',
      language: 'az',
      hideWeight: true,
    })
  })

  it('tells its listener about a profile change as an external change', () => {
    const { store, notify } = storeWith(synced)
    const listener = jest.fn()
    const unsubscribe = store.onExternalChange?.(listener)
    notify()
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe?.()
    notify()
    expect(listener).toHaveBeenCalledTimes(1)
  })
})

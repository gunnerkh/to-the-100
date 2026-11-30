import { createHealthConsentChanges } from './healthConsentChanges'
import { emptyAnswers } from './onboardingAnswers'
import { createOnboardingStore } from './onboardingStore'
import { createMemoryRepository } from './onboardingTestHarness'

const createStore = (repository = createMemoryRepository(), times: string[] = []) => {
  let tick = 0
  const store = createOnboardingStore(repository, {
    consentPurpose: 'healthProcessing',
    now: () => new Date(times[tick++] ?? '2026-11-29T12:00:00Z'),
    newId: () => `id-${tick}`,
    region: 'AZ',
    language: 'az',
  })
  return { store, repository }
}

describe('createOnboardingStore', () => {
  it('reads the health-data decision from the latest consent row', async () => {
    const { store, repository } = createStore()
    await store.recordConsent({ purpose: 'healthProcessing', version: 'v1', granted: true })
    await store.recordConsent({ purpose: 'healthProcessing', version: 'v1', granted: false })

    expect((await store.load()).healthConsent).toBe('declined')
    expect(repository.consents).toHaveLength(2)
  })

  it('has no decision before the user is asked', async () => {
    expect((await createStore().store.load()).healthConsent).toBeNull()
  })

  it('reads the health-data decision alone, for a reload after a change outside onboarding (bug A4)', async () => {
    const { store, repository } = createStore()
    expect(await store.loadHealthConsent()).toBeNull()
    repository.consents.push({ id: 'me', purpose: 'healthProcessing', version: 'v1', granted: false, recordedAt: 't' })
    expect(await store.loadHealthConsent()).toBe('declined')
  })

  it('passes on changes to the health-data decision made outside onboarding; none without a source', () => {
    const changes = createHealthConsentChanges()
    const store = createOnboardingStore(createMemoryRepository(), {
      consentPurpose: 'healthProcessing',
      now: () => new Date(),
      newId: () => 'id',
      region: null,
      language: 'en',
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
    repository.recordConsent = jest.fn(async () => {
      throw new Error('disk full')
    })

    await expect(createStore(repository).store.recordConsent({ purpose: 'healthProcessing', version: 'v1', granted: true })).rejects.toThrow(
      'disk full',
    )
  })
})

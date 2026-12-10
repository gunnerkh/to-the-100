import { act, renderHook, waitFor } from '@testing-library/react-native'
import { useOnboardingState } from './hooks'
import { emptyAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { createOnboardingStore, type SyncedProfile } from './onboardingStore'
import { createFakeServices, createMemoryRepository } from './onboardingTestHarness'

// RF-89: the screens (Home, the area detail, the first score, the weekly review) read the profile from the onboarding
// context's `answers.profile`. A pull of the profile, or a merge after the first pull, must reach them without a restart.

const answers: OnboardingAnswers = {
  ...emptyAnswers,
  profile: { birthYear: 1990, sex: null, heightCm: 180, weightKg: 80, wheelchair: null, hideWeight: false },
}

const setUp = async ({ completed, row }: { completed: boolean; row: SyncedProfile | null }) => {
  let current = row
  const listeners = new Set<() => void>()
  const repository = createMemoryRepository({
    currentStep: completed ? 'save' : 'profile',
    answers: JSON.stringify(answers),
    completedAt: completed ? '2026-12-01T10:00:00.000Z' : null,
    updatedAt: 't',
  })
  const store = createOnboardingStore(repository, {
    consentPurpose: 'healthProcessing',
    now: () => new Date('2026-12-10T10:00:00Z'),
    newId: () => 'id',
    region: 'GB',
    language: 'en',
    profile: { load: async () => current },
    onProfileChanged: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  })
  const openStore = async () => store
  const services = createFakeServices()
  const hook = await renderHook(() => useOnboardingState(openStore, services))
  await waitFor(() => expect(hook.result.current.status).toBe('ready'))
  const pull = async (next: SyncedProfile) => {
    current = next
    await act(async () => listeners.forEach((listener) => listener()))
  }
  return { hook, pull, repository }
}

const pulled: SyncedProfile = { birthYear: 1961, sex: 'female', heightCm: 158, wheelchair: false, hideWeight: true }

describe('the onboarding context follows the synced profile (RF-89)', () => {
  it('after onboarding, a pulled profile replaces what the screens read', async () => {
    const { hook, pull } = await setUp({ completed: true, row: null })
    expect(hook.result.current.answers.profile).toEqual(answers.profile)

    await pull(pulled)

    await waitFor(() => expect(hook.result.current.answers.profile).toEqual({ ...pulled, weightKg: 80 }))
  })

  it('during onboarding, a pulled profile only fills what is unanswered', async () => {
    const { hook, pull } = await setUp({ completed: false, row: null })

    await pull(pulled)

    await waitFor(() =>
      expect(hook.result.current.answers.profile).toEqual({ birthYear: 1990, sex: 'female', heightCm: 180, weightKg: 80, wheelchair: false, hideWeight: true }),
    )
  })

  it('finishing onboarding shows the stored row, which kept the account values for what was unanswered', async () => {
    const { hook, repository } = await setUp({ completed: false, row: pulled })

    await act(async () => hook.result.current.complete())

    expect(repository.profile).toMatchObject({ birthYear: 1990, sex: 'female', heightCm: 180, wheelchair: false, hideWeight: true })
    // The memory repository does not write the row back, so the context shows the row the store reads.
    expect(hook.result.current.answers.profile).toEqual({ ...pulled, weightKg: 80 })
    expect(hook.result.current.completed).toBe(true)
  })
})

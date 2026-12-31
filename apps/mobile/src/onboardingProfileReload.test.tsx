import { act, renderHook, waitFor } from '@testing-library/react-native'
import { useOnboardingState } from './hooks'
import { emptyAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { createOnboardingStore, type SyncedProfile } from './onboardingStore'
import { createFakeServices, createMemoryRepository, storeMemoryHealthDecision } from './onboardingTestHarness'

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
  storeMemoryHealthDecision(repository)
  const store = createOnboardingStore(repository, {
    now: () => new Date('2026-12-10T10:00:00Z'),
    newId: () => 'id',
    region: 'GB',
    language: () => 'en',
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
    // The same answers as in the row that was stored.
    expect(hook.result.current.answers.profile).toEqual({ birthYear: 1990, sex: 'female', heightCm: 180, weightKg: 80, wheelchair: false, hideWeight: true })
    expect(hook.result.current.completed).toBe(true)
  })
})

describe('a health erase during the first load (RF-131)', () => {
  // The erase commits, then the listeners hear it, as in the app.
  const open = async (eraseWhen: 'after the count is read' | 'between the load and the first render') => {
    const repository = createMemoryRepository({
      currentStep: 'save',
      answers: JSON.stringify({ ...answers, mainFocus: 'sleep' }),
      completedAt: '2026-12-01T10:00:00.000Z',
      updatedAt: 't',
    })
    const listeners = new Set<() => void>()
    let eraseCount = 0
    const erase = async () => {
      if (eraseCount > 0) return
      eraseCount = 1
      await repository.saveState({ currentStep: 'save', answers: JSON.stringify(answers), completedAt: '2026-12-01T10:00:00.000Z', updatedAt: 't' })
      listeners.forEach((listener) => listener())
    }
    const base = createOnboardingStore(repository, {
      now: () => new Date('2026-12-10T10:00:00Z'),
      newId: () => 'id',
      region: 'GB',
      language: () => 'en',
      onHealthConsentChanged: (listener) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      readHealthEraseCount: async () => {
        const count = eraseCount
        if (eraseWhen === 'after the count is read') await erase()
        return count
      },
    })
    const store = {
      ...base,
      load: async () => {
        const loaded = await base.load()
        if (eraseWhen === 'between the load and the first render') {
          void (async () => {
            for (let turn = 0; turn < 10; turn += 1) await Promise.resolve()
            await erase()
          })()
        }
        return loaded
      },
    }
    const openStore = async () => store
    const services = createFakeServices()
    const hook = await renderHook(() => useOnboardingState(openStore, services))
    return { hook, listeners }
  }

  it.each(['after the count is read', 'between the load and the first render'] as const)('%s: the answers and the erase count are read again', async (eraseWhen) => {
    const { hook, listeners } = await open(eraseWhen)
    await waitFor(() => expect(hook.result.current.status).toBe('ready'))
    await waitFor(() => expect(hook.result.current.answersHealthEraseCount).toBe(1))
    expect(hook.result.current.answers.mainFocus).toBeNull()
    await hook.unmount()
    expect(listeners.size).toBe(0)
  })
})

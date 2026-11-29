import type { HealthAdapter } from '@tothe100/platform-health'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { consentMarketFor, consentVersionFor, healthConsentPurpose } from '../consts'
import { emptyAnswers, type OnboardingAnswers } from '../onboardingAnswers'
import type { OnboardingStep } from '../onboardingFlow'
import { firstStep, type OnboardingSnapshot, type OnboardingStore } from '../onboardingStore'

export type SignInProvider = 'apple' | 'google' | 'email'

// "unavailable": sign-in is not built yet, so the data stays on the phone (onboarding rules).
export type SignInResult = 'signedIn' | 'cancelled' | 'unavailable'

// Platform services the onboarding screens use, injected so tests can pass fakes.
export type OnboardingServices = {
  healthAdapter: HealthAdapter
  timeZone: string
  region: string | null
  now: () => Date
  openUrl: (url: string) => Promise<void>
  requestNotificationPermission: () => Promise<void>
  signIn: (provider: SignInProvider) => Promise<SignInResult>
}

export type OnboardingStatus = 'loading' | 'error' | 'ready'

export type OnboardingContextValue = {
  status: OnboardingStatus
  answers: OnboardingAnswers
  currentStep: OnboardingStep
  completed: boolean
  // True when the last write to the encrypted database failed; the next successful write clears it.
  saveError: boolean
  services: OnboardingServices
  update: (change: (answers: OnboardingAnswers) => OnboardingAnswers) => void
  goToStep: (step: OnboardingStep) => void
  recordHealthConsent: (granted: boolean) => Promise<void>
  complete: () => Promise<void>
  retry: () => void
}

export const OnboardingContext = createContext<OnboardingContextValue | null>(null)

export const useOnboarding = (): OnboardingContextValue => {
  const value = useContext(OnboardingContext)
  if (!value) throw new Error('useOnboarding must be used inside OnboardingProvider')
  return value
}

const initialSnapshot: OnboardingSnapshot = { answers: emptyAnswers, currentStep: firstStep, completed: false }

// Loads the saved answers once, keeps them in memory, and writes every change to the store in order.
export const useOnboardingState = (
  openStore: () => Promise<OnboardingStore>,
  services: OnboardingServices,
): OnboardingContextValue => {
  const [status, setStatus] = useState<OnboardingStatus>('loading')
  const [snapshot, setSnapshot] = useState<OnboardingSnapshot>(initialSnapshot)
  const [saveError, setSaveError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const storeRef = useRef<OnboardingStore | null>(null)
  const snapshotRef = useRef<OnboardingSnapshot>(initialSnapshot)
  const writeQueue = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    let isActive = true
    setStatus('loading')
    const load = async () => {
      try {
        const store = await openStore()
        const loaded = await store.load()
        if (!isActive) return
        storeRef.current = store
        snapshotRef.current = loaded
        setSnapshot(loaded)
        setStatus('ready')
      } catch {
        // Storage errors are not logged: they can carry details of the stored answers.
        if (isActive) setStatus('error')
      }
    }
    void load()
    return () => {
      isActive = false
    }
  }, [openStore, attempt])

  const enqueue = useCallback((write: (store: OnboardingStore) => Promise<void>): Promise<void> => {
    const store = storeRef.current
    if (!store) return Promise.resolve()
    const next = writeQueue.current.then(async () => {
      try {
        await write(store)
        setSaveError(false)
      } catch {
        setSaveError(true)
      }
    })
    writeQueue.current = next
    return next
  }, [])

  const commit = useCallback(
    (change: (current: OnboardingSnapshot) => OnboardingSnapshot): Promise<void> => {
      const next = change(snapshotRef.current)
      snapshotRef.current = next
      setSnapshot(next)
      return enqueue((store) => store.save(next))
    },
    [enqueue],
  )

  const update = useCallback(
    (change: (answers: OnboardingAnswers) => OnboardingAnswers) => {
      void commit((current) => ({ ...current, answers: change(current.answers) }))
    },
    [commit],
  )

  const goToStep = useCallback(
    (step: OnboardingStep) => {
      void commit((current) => ({ ...current, currentStep: step }))
    },
    [commit],
  )

  const recordHealthConsent = useCallback(
    async (granted: boolean) => {
      const version = consentVersionFor(consentMarketFor(services.region))
      await enqueue((store) => store.recordConsent({ purpose: healthConsentPurpose, version, granted }))
      await commit((current) => ({
        ...current,
        answers: { ...current.answers, healthConsent: granted ? 'granted' : 'declined' },
      }))
    },
    [commit, enqueue, services.region],
  )

  const complete = useCallback(async () => {
    await enqueue((store) => store.saveProfile(snapshotRef.current.answers))
    await commit((current) => ({ ...current, completed: true }))
  }, [commit, enqueue])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  return useMemo(
    () => ({
      status,
      answers: snapshot.answers,
      currentStep: snapshot.currentStep,
      completed: snapshot.completed,
      saveError,
      services,
      update,
      goToStep,
      recordHealthConsent,
      complete,
      retry,
    }),
    [status, snapshot, saveError, services, update, goToStep, recordHealthConsent, complete, retry],
  )
}

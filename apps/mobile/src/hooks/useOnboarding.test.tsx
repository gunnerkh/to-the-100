import type { HealthPermissionStatus } from '@tothe100/platform-health'
import { healthSaveRefusalOf, StorageError } from '@tothe100/platform-storage'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import { emptyAnswers, type OnboardingAnswers } from '../onboardingAnswers'
import { withoutSetupHealthAnswers } from '../onboardingFlow'
import type { LoadedOnboarding, OnboardingStore } from '../onboardingStore'
import { createFakeHealthAdapter, createFakeServices } from '../onboardingTestHarness'
import { useOnboardingState } from './useOnboarding'

const healthErased = () => new StorageError('healthErased', 'erased')

// A store with an erase count, as platform-storage does it: a save from answers of an earlier count is refused (RF-160).
const createErasableStore = (answers: OnboardingAnswers) => {
  const stored: LoadedOnboarding = {
    answers,
    currentStep: 'tobacco',
    completed: false,
    healthConsent: 'granted',
    consentMarket: 'uk',
    needsAppUpdate: false,
    pauseReason: null,
    completedAt: null,
    healthEraseCount: 0,
  }
  const refuse = (guard?: { unlessHealthErasedSince?: number; needsHealthConsent?: boolean }) => {
    if (guard?.unlessHealthErasedSince !== stored.healthEraseCount) throw healthErased()
    if (guard?.needsHealthConsent && stored.healthConsent !== 'granted') throw new StorageError('healthConsentRequired', 'off', { refusedAs: stored.healthConsent === 'declined' ? 'healthOff' : 'agreementNeeded' })
  }
  let onChange: () => void = () => undefined
  const store: OnboardingStore = {
    onExternalChange: (listener) => {
      onChange = listener
      return () => undefined
    },
    load: async () => ({ ...stored }),
    loadHealthAgreement: async () => ({ healthConsent: stored.healthConsent, consentMarket: 'uk', needsAppUpdate: false, pauseReason: null }),
    save: jest.fn(async (snapshot, guard) => {
      refuse(guard)
      Object.assign(stored, snapshot)
    }),
    recordHealthDecision: async () => undefined,
    clearRefusedAnswers: async () => false,
    keepsHealthAnswers: async () => stored.healthConsent === 'granted',
  }
  return {
    store,
    stored,
    reload: () => onChange(),
    erase: () => {
      stored.answers = emptyAnswers
      stored.healthEraseCount = (stored.healthEraseCount ?? 0) + 1
    },
  }
}

const openHook = async (answers: OnboardingAnswers, services = createFakeServices()) => {
  const phone = createErasableStore(answers)
  const openStore = async () => phone.store
  const { result } = await renderHook(() => useOnboardingState(openStore, services))
  await waitFor(() => expect(result.current.status).toBe('ready'))
  return { ...phone, result }
}

const old: OnboardingAnswers = { ...emptyAnswers, mainFocus: 'eating', alcohol: 'yes' }

describe('saves after a health erase (RF-160)', () => {
  it('a tap is stored on the answers read after the erase, with no save error, and memory holds the same', async () => {
    const { erase, stored, result } = await openHook(old)
    erase()
    await act(async () => result.current.update((current) => ({ ...current, alcohol: 'noOrRarely' })))
    expect(stored.answers).toEqual({ ...emptyAnswers, alcohol: 'noOrRarely' })
    expect(result.current).toMatchObject({ answers: stored.answers, answersHealthEraseCount: 1, saveError: false })
  })

  it('a tap after the answers were read again is stored in one save', async () => {
    const { erase, reload, stored, store, result } = await openHook(old)
    erase()
    await act(async () => reload())
    await waitFor(() => expect(result.current.answers).toEqual(emptyAnswers))
    await act(async () => result.current.update((current) => ({ ...current, alcohol: 'noOrRarely' })))
    expect(store.save).toHaveBeenCalledTimes(1)
    expect(stored.answers).toEqual({ ...emptyAnswers, alcohol: 'noOrRarely' })
  })

  it('a change the person did not make is dropped, also from memory, so the next tap does not store it', async () => {
    const { erase, stored, store, result } = await openHook(old)
    erase()
    await act(async () => result.current.update((current) => ({ ...current, reasonOther: 'moved' }), { unlessHealthErasedSince: 0 }))
    expect(store.save).toHaveBeenCalledTimes(1)
    expect(result.current).toMatchObject({ answers: emptyAnswers, saveError: false })
    await act(async () => result.current.update((current) => ({ ...current, alcohol: 'noOrRarely' })))
    expect(stored.answers).toEqual({ ...emptyAnswers, alcohol: 'noOrRarely' })
  })

  it('a change made while an earlier one is read again stays on screen', async () => {
    const { erase, stored, store, result } = await openHook(old)
    erase()
    const { load } = store
    let release: () => void = () => undefined
    const held = new Promise<void>((resolve) => (release = resolve))
    store.load = async () => {
      await held
      return load()
    }
    await act(async () => result.current.goToStep('alcohol'))
    const seen: (string | null)[] = []
    store.save = jest.fn(async (snapshot, guard) => {
      seen.push(result.current.answers.alcohol)
      if (guard?.unlessHealthErasedSince !== stored.healthEraseCount) throw healthErased()
      Object.assign(stored, snapshot)
    })
    await act(async () => result.current.update((current) => ({ ...current, alcohol: 'noOrRarely' })))
    await act(async () => release())
    expect(seen.every((alcohol) => alcohol === 'noOrRarely')).toBe(true)
    expect(stored).toMatchObject({ currentStep: 'alcohol', answers: { ...emptyAnswers, alcohol: 'noOrRarely' } })
  })

  it('refused twice: a save error, and nothing old is stored or shown', async () => {
    const { erase, stored, store, result } = await openHook(old)
    erase()
    const { load } = store
    store.load = async () => {
      const read = await load()
      erase()
      store.load = load
      return read
    }
    await act(async () => result.current.update((current) => ({ ...current, alcohol: 'noOrRarely' })))
    expect(result.current).toMatchObject({ saveError: true, answers: { mainFocus: null, alcohol: 'noOrRarely' } })
    expect(stored.answers).toEqual(emptyAnswers)
  })
})

describe('an answer given while "finish" runs (Hirao, RF-160 review)', () => {
  const answerDuringFinish = async (when: 'atTheStart' | 'whileTheFinishedStateIsWritten') => {
    const { stored, store, result } = await openHook(old)
    const answer = () => result.current.update((current) => ({ ...current, alcohol: 'noOrRarely' }))
    const { save } = store
    let isAnswered = false
    store.save = async (snapshot, guard) => {
      if (snapshot.completed && when === 'whileTheFinishedStateIsWritten' && !isAnswered) {
        isAnswered = true
        answer()
      }
      await save(snapshot, guard)
    }
    await act(async () => {
      const finished = result.current.complete()
      if (when === 'atTheStart') answer()
      await finished
    })
    await waitFor(() => expect(stored.answers.alcohol).toBe('noOrRarely'))
    return { stored, result }
  }

  it.each(['atTheStart', 'whileTheFinishedStateIsWritten'] as const)('%s: setup stays finished and the new answer is kept', async (when) => {
    const { stored, result } = await answerDuringFinish(when)
    const expected = { completed: true, answers: { ...old, alcohol: 'noOrRarely' } }
    expect(stored).toMatchObject(expected)
    expect(result.current).toMatchObject(expected)
  })
})

describe('Health Connect answers after a delete, when a tap was refused first (RF-155 and RF-160)', () => {
  it('the answer to a question from before the delete is ignored; a new question counts', async () => {
    const answerPhone: ((status: HealthPermissionStatus) => void)[] = []
    const healthAdapter = {
      ...createFakeHealthAdapter('android', { state: 'deniedOrUnknown', canRequest: true, grantedDataTypes: [] }),
      requestPermissions: () => new Promise<HealthPermissionStatus>((resolve) => answerPhone.push(resolve)),
    }
    const allowed: HealthPermissionStatus = { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] }
    const { erase, reload, stored, result } = await openHook(old, createFakeServices({ healthAdapter }))
    let first: Promise<string> = Promise.resolve('')
    await act(async () => void (first = result.current.connectHealth()))
    erase()
    // The refused save reads the new count, so the reload after it no longer sees a delete.
    await act(async () => result.current.update((current) => ({ ...current, alcohol: 'noOrRarely' })))
    await act(async () => reload())
    expect(result.current.answersHealthEraseCount).toBe(1)

    await act(async () => answerPhone[0]?.(allowed))
    expect(await first).toBe('ignored')
    expect(stored.answers).toEqual({ ...emptyAnswers, alcohol: 'noOrRarely' })
    expect(result.current.answers.healthConnection).toBeNull()

    let second: Promise<string> = Promise.resolve('')
    await act(async () => void (second = result.current.connectHealth()))
    await act(async () => answerPhone[1]?.(allowed))
    expect(await second).toBe('connected')
    expect(stored.answers.healthConnection).toBe('connected')
  })
})

describe('health answers of setup after the agreement stopped (RF-248)', () => {
  const setAlcohol = (alcohol: OnboardingAnswers['alcohol']) => (current: OnboardingAnswers) => ({ ...current, alcohol })

  it('with the agreement on, each answer is saved', async () => {
    const { stored, result } = await openHook(old)
    await act(async () => result.current.updateHealthAnswer(setAlcohol('noOrRarely')))
    expect(stored.answers).toEqual({ ...old, alcohol: 'noOrRarely' })
  })

  it('nothing is saved, also not with a page change or another answer that waited behind it', async () => {
    const { stored, result } = await openHook(old)
    stored.healthConsent = 'askAgain'
    await act(async () => {
      result.current.updateHealthAnswer(setAlcohol('noOrRarely'))
      result.current.goToStep('baseline')
      result.current.updateHealthAnswer((current) => ({ ...current, baseline: { ...current.baseline, closePeople: '3-5' } }))
      result.current.update((current) => ({ ...current, mainFocus: 'sleep' }))
    })
    const kept = { ...old, mainFocus: 'sleep' }
    expect(stored).toMatchObject({ answers: kept, currentStep: 'baseline' })
    expect(result.current).toMatchObject({ answers: kept, healthConsent: 'askAgain', saveError: false })
  })

  it('erased and stopped at once: the answer is not saved on the emptied answers either', async () => {
    const { erase, stored, result } = await openHook(old)
    erase()
    stored.healthConsent = 'declined'
    await act(async () => result.current.updateHealthAnswer(setAlcohol('noOrRarely')))
    expect(stored.answers).toEqual(emptyAnswers)
    expect(result.current).toMatchObject({ answers: emptyAnswers, healthConsent: 'declined', saveError: false })
  })

  describe('after setup (Areas to add, Profile)', () => {
    const stop = async () => {
      const phone = await openHook(old)
      phone.stored.healthConsent = 'declined'
      return phone
    }

    const outcomeOf = (save: Promise<boolean>) => save.catch((error: unknown) => healthSaveRefusalOf(error) ?? 'no reason')

    it('saveAnswer rejects with the reason, and the page sees the agreement', async () => {
      const { stored, result } = await stop()
      let outcome: unknown
      await act(async () => void (outcome = await outcomeOf(result.current.saveAnswer(setAlcohol('noOrRarely')))))
      expect(outcome).toBe('healthOff')
      expect(stored.answers).toEqual(old)
      expect(result.current).toMatchObject({ answers: old, healthConsent: 'declined', saveError: false })
    })

    it('two answers at once: both get the reason', async () => {
      const { stored, result } = await stop()
      let outcomes: unknown
      await act(async () => {
        outcomes = await Promise.all([setAlcohol('noOrRarely'), setAlcohol('yes')].map((change) => outcomeOf(result.current.saveAnswer(change))))
      })
      expect(outcomes).toEqual(['healthOff', 'healthOff'])
      expect(stored.answers).toEqual(old)
    })

    it('another failure is false, with the notice', async () => {
      const { store, result } = await openHook(old)
      store.save = async () => Promise.reject(new Error('disk'))
      let outcome: unknown
      await act(async () => void (outcome = await outcomeOf(result.current.saveAnswer(setAlcohol('noOrRarely')))))
      expect(outcome).toBe(false)
      expect(result.current.saveError).toBe(true)
    })

    it('an answer that is only taken away is saved', async () => {
      const { stored, result } = await stop()
      let outcome: unknown
      await act(async () => void (outcome = await outcomeOf(result.current.saveAnswer((current) => ({ ...current, alcohol: null }), { isClearing: true }))))
      expect(outcome).toBe(true)
      expect(stored.answers).toEqual({ ...old, alcohol: null })
    })

    it('wheelchair use is refused the same way; the height, and no answer about the wheelchair, are saved', async () => {
      const { stored, result } = await stop()
      const outcomes: unknown[] = []
      for (const change of [{ wheelchair: true }, { heightCm: 170 }, { wheelchair: null }]) await act(async () => void outcomes.push(await outcomeOf(result.current.editProfile(change))))
      expect(outcomes).toEqual(['healthOff', true, true])
      expect(stored.answers).toEqual({ ...old, profile: { ...old.profile, heightCm: 170, wheelchair: null } })
    })

    it('the synced profile took the wheelchair answer, and the agreement stops before this phone keeps its copy: saved', async () => {
      const phone = await openHook(old)
      phone.store.editProfile = async () => void (phone.stored.healthConsent = 'declined')
      let outcome: unknown
      await act(async () => void (outcome = await outcomeOf(phone.result.current.editProfile({ wheelchair: true }))))
      expect(outcome).toBe(true)
    })
  })

  // The store's next read waits until `release`.
  const holdLoad = (store: OnboardingStore) => {
    const { load } = store
    let release: () => void = () => undefined
    const held = new Promise<void>((resolve) => (release = resolve))
    store.load = jest.fn(async () => {
      await held
      return load()
    })
    return () => release()
  }

  it('a page change while the refused answer is still being dropped: the page is saved without it', async () => {
    const { stored, store, result } = await openHook(old)
    stored.healthConsent = 'askAgain'
    const release = holdLoad(store)
    await act(async () => result.current.updateHealthAnswer(setAlcohol('noOrRarely')))
    expect(store.load).toHaveBeenCalledTimes(1)
    await act(async () => result.current.goToStep('baseline'))
    await act(async () => release())
    expect(stored).toMatchObject({ answers: old, currentStep: 'baseline' })
    expect(result.current).toMatchObject({ answers: old, currentStep: 'baseline', healthConsent: 'askAgain', saveError: false })
  })

  it('another health tap during the drop, with a page change waiting: only the page is saved', async () => {
    const { stored, store, result } = await openHook(old)
    stored.healthConsent = 'askAgain'
    const release = holdLoad(store)
    await act(async () => {
      result.current.updateHealthAnswer(setAlcohol('noOrRarely'))
      result.current.goToStep('baseline')
    })
    expect(store.load).toHaveBeenCalledTimes(1)
    await act(async () => result.current.updateHealthAnswer((current) => ({ ...current, baseline: { ...current.baseline, closePeople: '3-5' } })))
    // What each save stores, not only the last one.
    const saved: OnboardingAnswers[] = []
    const { save } = store
    store.save = async (snapshot, options) => {
      await save(snapshot, options)
      saved.push(snapshot.answers)
    }
    await act(async () => release())
    expect(saved.length).toBeGreaterThan(0)
    for (const answers of saved) expect(answers).toEqual(old)
    expect(stored).toMatchObject({ answers: old, currentStep: 'baseline' })
    expect(result.current).toMatchObject({ answers: old, currentStep: 'baseline', saveError: false })
  })

  it('the stored answers cannot be read during the drop: the next save is refused for the answer too', async () => {
    const { stored, store, result } = await openHook(old)
    stored.healthConsent = 'askAgain'
    const { load } = store
    store.load = async () => Promise.reject(new Error('disk'))
    await act(async () => result.current.updateHealthAnswer(setAlcohol('noOrRarely')))
    expect(result.current.saveError).toBe(true)
    await act(async () => result.current.goToStep('baseline'))
    expect(stored).toMatchObject({ answers: old, currentStep: 'tobacco' })
    store.load = load
    await act(async () => result.current.goToStep('checkIn'))
    expect(stored).toMatchObject({ answers: old, currentStep: 'checkIn' })
    expect(result.current).toMatchObject({ answers: old, currentStep: 'checkIn', healthConsent: 'askAgain', saveError: false })
  })

  // A health answer that a full disk kept in memory only.
  const openWithFailedAnswer = async () => {
    const phone = await openHook(old)
    const { save } = phone.store
    phone.store.save = async () => Promise.reject(new Error('disk'))
    await act(async () => phone.result.current.updateHealthAnswer(setAlcohol('noOrRarely')))
    expect(phone.result.current).toMatchObject({ saveError: true, answers: { alcohol: 'noOrRarely' } })
    phone.store.save = save
    return phone
  }

  type Onboarding = ReturnType<typeof useOnboardingState>
  it.each<{ name: string; act: (onboarding: Onboarding) => unknown; stores: Partial<LoadedOnboarding> }>([
    { name: 'goToStep', act: (onboarding) => onboarding.goToStep('baseline'), stores: { answers: old, currentStep: 'baseline' } },
    { name: 'update', act: (onboarding) => onboarding.update((current) => ({ ...current, mainFocus: 'sleep' })), stores: { answers: { ...old, mainFocus: 'sleep' } } },
    { name: 'editProfile', act: (onboarding) => onboarding.editProfile({ sex: 'female' }), stores: { answers: { ...old, profile: { ...old.profile, sex: 'female' } } } },
    { name: 'complete', act: (onboarding) => onboarding.complete(), stores: { answers: withoutSetupHealthAnswers(old, null), completed: true } },
  ])('not saved because of the disk, then a "no": $name saves its own change without the answer', async ({ act: change, stores }) => {
    const { stored, store, result } = await openWithFailedAnswer()
    stored.healthConsent = 'declined'
    await act(async () => void (await change(result.current)))
    expect(stored).toMatchObject(stores)
    expect(result.current).toMatchObject({ ...stores, healthConsent: 'declined', saveError: false })
    // The save that went through carries no alcohol row for the account.
    expect(jest.mocked(store.save).mock.calls.at(-1)?.[1]?.setupChoices ?? {}).not.toHaveProperty('alcohol')
  })

  it('not saved because of the disk, with the agreement on: the next save stores it, and later ones ask no more', async () => {
    const { stored, store, result } = await openWithFailedAnswer()
    await act(async () => result.current.goToStep('baseline'))
    expect(stored).toMatchObject({ answers: { ...old, alcohol: 'noOrRarely' }, currentStep: 'baseline' })
    stored.healthConsent = 'declined'
    await act(async () => result.current.goToStep('firstScore'))
    expect(stored).toMatchObject({ answers: { ...old, alcohol: 'noOrRarely' }, currentStep: 'firstScore' })
    expect(jest.mocked(store.save).mock.calls.map(([, options]) => options?.needsHealthConsent)).toEqual([true, undefined])
  })
})

import { eraseHealthData, readHealthEraseCount } from '@tothe100/platform-storage'
import { act, fireEvent, screen } from 'expo-router/testing-library'
import { eventually, now, openPhone, press, restartApp, settle, startApp, type Phone } from './deleteHealthTestHarness'
import { openOnboardingRepository } from './healthConsent'
import { storeHealthDecision } from './healthConsentTestHarness'
import { createAccountServer, createSwitchableAuth } from './healthEraseTakeOverTestHarness'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, parseAnswers, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import type { OnboardingStep } from './onboardingFlow'
import type { OnboardingStore } from './onboardingStore'

// RF-160: a phone that belongs to the account is still in setup when another phone's delete arrives. What the person taps
// after the delete, but before the answers are read again, must not save the deleted answers back from memory. The real
// screens over the app's sync, with the read after the delete held until the test lets it go.

jest.mock('expo-secure-store', () => ({}))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

const at = (hour: number) => new Date(2026, 11, 12, hour, 0).toISOString()

const answers: OnboardingAnswers = {
  ...emptyAnswers,
  reasons: ['grandchildren', 'other'],
  reasonOther: 'old words',
  mainFocus: 'eating',
  alcohol: 'yes',
  profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74, wheelchair: true },
  tobacco: { ...emptyTobacco, status: 'yes', products: ['cigarettes'], perDay: 10 },
  baseline: { ...emptyBaseline, closePeople: '3-5' },
}
const cleared = {
  reasons: [],
  reasonOther: '',
  mainFocus: null,
  alcohol: null,
  tobacco: emptyTobacco,
  baseline: emptyBaseline,
  profile: { birthYear: 1965, heightCm: 175, weightKg: null, wheelchair: null },
}

const paths: Partial<Record<OnboardingStep, string>> = { welcome: '/onboarding/welcome', consent: '/onboarding/consent', tobacco: '/onboarding/tobacco', save: '/onboarding/save' }

const stored = async ({ db }: Phone) => {
  const state = await openOnboardingRepository(db).loadState()
  return { answers: parseAnswers(state?.answers), step: state?.currentStep, isDone: (state?.completedAt ?? null) !== null }
}

/** The app in setup at `step`, after a complete sync. `eraseHere` brings the delete; `readAgain` lets the reads after it go. */
const openAt = async (step: OnboardingStep, { wrap = (store: OnboardingStore) => store, isNewPhone = false } = {}) => {
  const server = createAccountServer({ erasedAt: isNewPhone ? at(5) : null })
  const auth = createSwitchableAuth(isNewPhone ? null : 'user-1')
  const phone = await openPhone({ backend: { auth, rpc: server.rpc } })
  await storeHealthDecision(phone.db, { recordedAt: at(6) })
  if (!isNewPhone) await phone.sync.syncNow()
  await openOnboardingRepository(phone.db).saveState({ currentStep: step, answers: serializeAnswers(answers), completedAt: null, updatedAt: now.toISOString() })
  let isHolding = false
  let release: () => void = () => undefined
  let released = Promise.resolve()
  await startApp(phone, paths[step] ?? '/', {
    wrapOnboardingStore: (store) =>
      wrap({
        ...store,
        load: async () => {
          if (isHolding) await released
          return store.load()
        },
      }),
  })
  await settle()
  return {
    phone,
    server,
    eraseHere: async () => {
      isHolding = true
      released = new Promise<void>((resolve) => (release = resolve))
      if (isNewPhone) auth.signIn('user-1')
      else server.eraseFromAnotherPhone(at(9))
      await act(async () => {
        await phone.sync.syncNow()
      })
      await settle()
    },
    readAgain: async () => {
      isHolding = false
      release()
      await settle()
      await settle()
    },
  }
}

const restart = async () => {
  await act(async () => restartApp())
  await settle()
}

describe('a delete on another phone arrives during setup (RF-160)', () => {
  it('a tap before the answers are read again: the old answers stay gone, the new tap is kept', async () => {
    const { phone, eraseHere, readAgain } = await openAt('tobacco')
    await eraseHere()
    expect((await stored(phone)).answers).toMatchObject(cleared)
    await press('onboarding.tobacco.smokeAtHome.no')
    await settle()
    await readAgain()
    const expected = { ...cleared, tobacco: { ...emptyTobacco, smokeAtHome: false } }
    expect((await stored(phone)).answers).toMatchObject(expected)
    // And from memory: the next tap saves the same answers.
    await press('onboarding.tobacco.answer.never')
    await settle()
    expect((await stored(phone)).answers).toMatchObject({ ...cleared, tobacco: { status: 'never', products: [], perDay: null, smokeAtHome: false } })
  })

  it('a step change: the old answers stay gone, and a restart opens the new step', async () => {
    const { phone, eraseHere, readAgain } = await openAt('tobacco')
    await eraseHere()
    await press('onboarding.tobacco.continue')
    await settle()
    await readAgain()
    expect(await stored(phone)).toMatchObject({ answers: cleared, step: 'alcohol', isDone: false })
    await restart()
    expect(await stored(phone)).toMatchObject({ answers: cleared, step: 'alcohol' })
  })

  it('"finish": setup is finished without the old answers, and the profile doesn\'t get the deleted wheelchair answer', async () => {
    const { phone, eraseHere, readAgain } = await openAt('save')
    await eraseHere()
    await press('onboarding.save.signIn.email')
    await settle()
    await readAgain()
    await eventually(() => screen.getByTestId('home.today'))
    expect(await stored(phone)).toMatchObject({ answers: cleared, isDone: true })
    expect(await phone.sync.profile.load()).toMatchObject({ birthYear: 1965, wheelchair: null })
  })

  it('several taps in a row: all new ones are kept, nothing else', async () => {
    const { phone, eraseHere, readAgain } = await openAt('tobacco')
    await eraseHere()
    await press('onboarding.tobacco.smokeAtHome.no')
    await press('onboarding.tobacco.answer.usedTo')
    await press('onboarding.tobacco.continue')
    await settle()
    await readAgain()
    expect(await stored(phone)).toMatchObject({
      answers: { ...cleared, tobacco: { ...emptyTobacco, status: 'usedTo', smokeAtHome: false } },
      step: 'alcohol',
    })
  })

  it('taps that remove an old choice, or add to the old text, don\'t bring it back', async () => {
    const { phone, eraseHere, readAgain } = await openAt('welcome')
    await eraseHere()
    await fireEvent.changeText(screen.getByTestId('onboarding.welcome.why.otherText'), 'old words and more')
    await press('onboarding.welcome.why.grandchildren')
    await settle()
    await readAgain()
    expect((await stored(phone)).answers).toMatchObject(cleared)
  })

  it('removing an old tobacco product leaves none', async () => {
    const { phone, eraseHere, readAgain } = await openAt('tobacco')
    await eraseHere()
    await press('onboarding.tobacco.type.cigarettes')
    await settle()
    await readAgain()
    expect((await stored(phone)).answers).toMatchObject(cleared)
  })

  it('a "no" to the agreement: the old answers it doesn\'t clear itself stay gone too', async () => {
    const { phone, eraseHere, readAgain } = await openAt('consent')
    await eraseHere()
    await press('onboarding.consent.notNow')
    await settle()
    await readAgain()
    expect((await stored(phone)).answers).toMatchObject(cleared)
    expect(await openOnboardingRepository(phone.db).hasHealthConsent()).toBe(false)
  })

  it('a new phone that signs in after an earlier delete (RF-134): every answer stays, and so does the new tap', async () => {
    const { phone, eraseHere, readAgain } = await openAt('tobacco', { isNewPhone: true })
    await eraseHere()
    expect(await readHealthEraseCount(phone.db)).toBe(1)
    await press('onboarding.tobacco.smokeAtHome.no')
    await press('onboarding.tobacco.continue')
    await settle()
    await readAgain()
    expect(await stored(phone)).toEqual({ answers: { ...answers, tobacco: { ...answers.tobacco, smokeAtHome: false } }, step: 'alcohol', isDone: false })
  })

  it('"finish" refused twice: setup isn\'t finished, the screen says so, and trying again finishes it', async () => {
    let erases = 2
    let db: Phone['db'] | null = null
    const { phone, readAgain } = await openAt('save', {
      wrap: (store) => ({
        ...store,
        // A delete between the profile and the finished state.
        save: async (snapshot, guard) => {
          if (snapshot.completed && db && erases > 0) {
            erases -= 1
            await eraseHealthData(db, { at: at(9), serverErasePending: false })
          }
          await store.save(snapshot, guard)
        },
      }),
    })
    db = phone.db
    await press('onboarding.save.signIn.email')
    await eventually(() => screen.getByTestId('onboarding.save.finishError'))
    expect(erases).toBe(0)
    expect(await stored(phone)).toMatchObject({ answers: cleared, isDone: false })

    await readAgain()
    await press('onboarding.save.signIn.email')
    await eventually(() => screen.getByTestId('home.today'))
    expect(await stored(phone)).toMatchObject({ answers: cleared, isDone: true })
    expect(await phone.sync.profile.load()).toMatchObject({ wheelchair: null })
  })
})

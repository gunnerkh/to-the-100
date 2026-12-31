import { eraseHealthData, storeConsentFloors } from '@tothe100/platform-storage'
import { act, fireEvent, screen } from 'expo-router/testing-library'
import { healthConsentPurpose } from './consts'
import { eventually, now, openPhone, press, restartApp, settle, startApp, type Phone } from './deleteHealthTestHarness'
import { openOnboardingRepository } from './healthConsent'
import { storeHealthDecision } from './healthConsentTestHarness'
import { createAccountServer, createSwitchableAuth } from './healthEraseTakeOverTestHarness'
import { useOnboarding, type OnboardingContextValue } from './hooks'
import { emptyAnswers, emptyBaseline, emptyCheckIn, emptyDrinking, emptyProfile, emptyTobacco, parseAnswers, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { stepPaths, type OnboardingStep } from './onboardingFlow'
import type { OnboardingStore } from './onboardingStore'

// Health answers of a setup whose agreement stopped counting (docs/compliance/rulings-2026-12-31-setup-profile.md, last
// section): after a "no" they are cleared and never reach the account; while the agreement must be asked again they wait.
// The real screens, database and sync.

jest.mock('expo-secure-store', () => ({}))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

const at = (hour: number) => new Date(2026, 11, 12, hour, 0).toISOString()

const answers: OnboardingAnswers = {
  ...emptyAnswers,
  mainFocus: 'eating',
  alcohol: 'yes',
  drinking: { days: '3', usual: '2', most: '4to5' },
  profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74, wheelchair: true, hideWeight: true },
  tobacco: { ...emptyTobacco, status: 'yes', products: ['cigarettes'], perDay: 10 },
  baseline: { ...emptyBaseline, closePeople: '3-5', vegDays: '3-5' },
  checkIn: { mood: 4, drinksToday: 1 },
}
const health = { alcohol: 'yes', drinking: answers.drinking, profile: answers.profile, tobacco: answers.tobacco, baseline: answers.baseline, checkIn: answers.checkIn }
const cleared = {
  mainFocus: 'eating',
  alcohol: null,
  drinking: emptyDrinking,
  profile: { ...answers.profile, weightKg: null, wheelchair: null },
  tobacco: emptyTobacco,
  baseline: emptyBaseline,
  checkIn: emptyCheckIn,
}

let onboarding: OnboardingContextValue
const Probe = () => {
  onboarding = useOnboarding()
  return null
}

const stored = async ({ db }: Phone) => {
  const state = await openOnboardingRepository(db).loadState()
  return { answers: parseAnswers(state?.answers), isDone: (state?.completedAt ?? null) !== null }
}

type Options = { step?: OnboardingStep; own?: OnboardingAnswers; account?: Record<string, Record<string, unknown>[]>; wrap?: (store: OnboardingStore) => OnboardingStore }

/** The app in setup, with every answer given and a valid "yes", after a complete sync. */
const openInSetup = async ({ step = 'save', own = answers, account = {}, wrap }: Options = {}) => {
  const server = createAccountServer()
  for (const [table, rows] of Object.entries(account)) {
    await server.rpc('sync_push', { p_table: table, p_records: rows.map((record) => ({ record: { deleted: false, device_id: 'phone-a', ...record } })), p_health_epoch: 0 } as never)
  }
  const phone = await openPhone({ backend: { auth: createSwitchableAuth('user-1'), rpc: server.rpc } })
  await storeHealthDecision(phone.db, { recordedAt: at(6) })
  await phone.sync.syncNow()
  await openOnboardingRepository(phone.db).saveState({ currentStep: step, answers: serializeAnswers(own), completedAt: null, updatedAt: now.toISOString() })
  await startApp(phone, stepPaths[step], { Probe, wrapOnboardingStore: wrap })
  await settle()
  const sync = async () => {
    await act(async () => void (await phone.sync.syncNow()))
    await settle()
  }
  return {
    phone,
    server,
    sync,
    finish: async () => {
      await act(async () => onboarding.complete())
      await settle()
    },
    // "Yes" to today's text, then two passes: one makes the copies, the next sends them.
    sayYesLater: async (market: 'uk' | 'eu' = 'uk') => {
      await storeHealthDecision(phone.db, { recordedAt: at(9), market })
      await sync()
      await act(async () => restartApp())
      await settle()
      await sync()
      await sync()
    },
  }
}
type App = Awaited<ReturnType<typeof openInSetup>>

const restart = async () => {
  await act(async () => restartApp())
  await settle()
}

const healthTables = ['setup_answers', 'periodic_answers', 'tobacco', 'checkins'] as const
const inAccount = ({ server }: App) => ({
  health: healthTables.flatMap((table) => server.rows(table).filter((row) => !row.deleted && row.question !== 'main_focus').map((row) => [table, row.question ?? row.answer_type ?? row.status ?? row.day])),
  profile: server.rows('profile').map(({ birth_year, height_cm, wheelchair, hide_weight }) => ({ birth_year, height_cm, wheelchair, hide_weight })),
  mainFocus: server.rows('setup_answers').find((row) => row.question === 'main_focus')?.answer,
})
const withoutHealth = { health: [], profile: [{ birth_year: 1965, height_cm: 175, wheelchair: null, hide_weight: true }], mainFocus: 'eating' }

const sayHere = async (granted: boolean) => {
  await act(async () => void (await onboarding.recordHealthConsent(granted, 'en')))
  await settle()
}

const failingClear = () => {
  const disk = { isFull: false }
  const wrap = (store: OnboardingStore): OnboardingStore => ({
    ...store,
    clearRefusedAnswers: async () => {
      if (disk.isFull) throw new Error('disk full')
      return store.clearRefusedAnswers()
    },
  })
  return { disk, wrap }
}

// The disk is full for the finished state, the last thing written when setup finishes.
const failFinishedState = ({ db }: Phone) =>
  db.execute("CREATE TRIGGER disk_full BEFORE UPDATE ON onboarding_state WHEN NEW.completed_at IS NOT NULL BEGIN SELECT RAISE(ABORT, 'disk full'); END")
const makeRoom = ({ db }: Phone) => db.execute('DROP TRIGGER disk_full')
const failToFinish = async (app: App) => {
  await failFinishedState(app.phone)
  await act(async () => void (await onboarding.complete().catch(() => undefined)))
  await settle()
  expect((await stored(app.phone)).isDone).toBe(false)
  await makeRoom(app.phone)
}

// Another phone changed the country, or the server asks for a newer text than this app has.
const askAgain = async (app: App, how: 'askAgain' | 'updateApp') => {
  if (how === 'askAgain') {
    app.server.moveOnAnotherPhone('eu')
    await app.sync()
  } else {
    // Asked of the server once per app start.
    await storeConsentFloors(app.phone.db, { uk: 1 })
    await restart()
  }
  expect(onboarding.healthConsent).toBe(how)
}

describe('a "no" while setup is not finished: nothing about health reaches the account, also after a later "yes"', () => {
  it('on another phone, then setup is finished here', async () => {
    const app = await openInSetup()
    app.server.answerOnAnotherPhone(false, at(7))
    await app.sync()
    expect(onboarding.healthConsent).toBe('declined')
    await app.finish()
    expect(await stored(app.phone)).toMatchObject({ answers: cleared, isDone: true })
    expect(onboarding.answers).toMatchObject(cleared)
    // From memory too: a later save doesn't bring them back.
    await act(async () => onboarding.update((current) => ({ ...current, reasons: ['travel'] })))
    await settle()
    expect((await stored(app.phone)).answers).toMatchObject({ ...cleared, reasons: ['travel'] })

    await app.sayYesLater()
    expect(onboarding.healthConsent).toBe('granted')
    expect(inAccount(app)).toEqual(withoutHealth)
  })

  it('on another phone, then the app starts again: cleared before setup is finished', async () => {
    const app = await openInSetup()
    app.server.answerOnAnotherPhone(false, at(7))
    await app.sync()
    await restart()
    expect(await stored(app.phone)).toMatchObject({ answers: cleared, isDone: false })
    expect(onboarding.answers).toMatchObject(cleared)
  })

  it('on another phone while setup is open here: cleared at once, and a "yes" here does not bring them back', async () => {
    const app = await openInSetup()
    app.server.answerOnAnotherPhone(false, at(7))
    await app.sync()
    expect(onboarding.healthConsent).toBe('declined')
    expect((await stored(app.phone)).answers).toMatchObject(cleared)
    expect(onboarding.answers).toMatchObject(cleared)
    await sayHere(true)
    expect(onboarding.healthConsent).toBe('granted')
    await app.finish()
    await app.sync()
    await app.sync()
    expect(inAccount(app)).toEqual(withoutHealth)
  })

  it('on another phone, and they could not be cleared: a "yes" is stored only once they are', async () => {
    const { disk, wrap } = failingClear()
    const app = await openInSetup({ wrap })
    disk.isFull = true
    app.server.answerOnAnotherPhone(false, at(7))
    await app.sync()
    expect(onboarding.healthConsent).toBe('declined')
    expect((await stored(app.phone)).answers).toMatchObject(health)
    await act(async () => void (await onboarding.recordHealthConsent(true, 'en').catch(() => undefined)))
    await settle()
    expect(onboarding.healthConsent).toBe('declined')

    disk.isFull = false
    await sayHere(true)
    expect(onboarding.healthConsent).toBe('granted')
    expect(onboarding.answers).toMatchObject(cleared)
    await app.finish()
    await app.sync()
    await app.sync()
    expect(inAccount(app)).toEqual(withoutHealth)
  })

  it('here, after setup could not finish: nothing of the profile was stored, and a later "yes" sends nothing', async () => {
    const app = await openInSetup()
    await failToFinish(app)
    expect(await app.phone.sync.profile.load()).toBeNull()
    await sayHere(false)
    await restart()
    await sayHere(true)
    await app.finish()
    await app.sync()
    await app.sync()
    expect(inAccount(app)).toEqual(withoutHealth)
  })

  it('here, and the app closes before anything else is saved', async () => {
    let isClosing = false
    const app = await openInSetup({ step: 'consent', wrap: (store) => ({ ...store, save: (...saved) => (isClosing ? new Promise(() => undefined) : store.save(...saved)) }) })
    isClosing = true
    await press('onboarding.consent.notNow')
    await settle()
    expect((await stored(app.phone)).answers).toMatchObject(cleared)
    isClosing = false
    await restart()
    await app.finish()
    await app.sayYesLater()
    expect(inAccount(app)).toEqual(withoutHealth)
  })

  it('arrives while setup is finishing', async () => {
    let isSent = false
    const phones: Phone[] = []
    const app = await openInSetup({
      wrap: (store) => ({
        ...store,
        save: async (snapshot, options) => {
          const [phone] = phones
          if (snapshot.completed && phone && !isSent) {
            isSent = true
            await storeHealthDecision(phone.db, { granted: false, recordedAt: at(7) })
          }
          await store.save(snapshot, options)
        },
      }),
    })
    phones.push(app.phone)
    await app.finish()
    expect(isSent).toBe(true)
    expect(await stored(app.phone)).toMatchObject({ answers: cleared, isDone: true })
    expect((await app.phone.sync.profile.load())?.wheelchair).toBeNull()
  })

  it('on another phone, with a "yes" there after it, both learned in one sync: cleared, and the person can answer again', async () => {
    const app = await openInSetup()
    app.server.answerOnAnotherPhone(false, at(7))
    app.server.answerOnAnotherPhone(true, at(8))
    await app.sync()
    expect(onboarding.healthConsent).toBe('granted')
    expect((await stored(app.phone)).answers).toMatchObject(cleared)
    expect(onboarding.answers).toMatchObject(cleared)
    await act(async () => onboarding.updateHealthAnswer((current) => ({ ...current, alcohol: 'noOrRarely' })))
    await settle()
    await app.sync()
    await restart()
    expect((await stored(app.phone)).answers).toMatchObject({ ...cleared, alcohol: 'noOrRarely' })
    await app.finish()
    await app.sync()
    await app.sync()
    expect(inAccount(app)).toEqual({ ...withoutHealth, health: [['setup_answers', 'alcohol']] })
  })

  it.each(['finished', 'closed first'] as const)('clearing failed, then a "yes" from another phone: not handled, so not used or sent, and cleared later (%s)', async (way) => {
    const { disk, wrap } = failingClear()
    const app = await openInSetup({ wrap })
    disk.isFull = true
    app.server.answerOnAnotherPhone(false, at(7))
    await app.sync()
    app.server.answerOnAnotherPhone(true, at(8))
    await app.sync()
    expect(onboarding.healthConsent).toBe('granted')
    expect((await stored(app.phone)).answers).toMatchObject(health)
    expect(onboarding.answers).toMatchObject(cleared)
    if (way === 'closed first') {
      disk.isFull = false
      await restart()
      expect((await stored(app.phone)).answers).toMatchObject(cleared)
    }
    await app.finish()
    await app.sync()
    await app.sync()
    expect(inAccount(app)).toEqual(withoutHealth)
  })

  it('with the same time as the "yes" the answers were given under: the order is not known, so cleared', async () => {
    const app = await openInSetup()
    app.server.answerOnAnotherPhone(false, at(6))
    app.server.answerOnAnotherPhone(true, at(8))
    await app.sync()
    expect(onboarding.healthConsent).toBe('granted')
    expect((await stored(app.phone)).answers).toMatchObject(cleared)
  })

  it('an old "no" in the account the person signs in to, from before the "yes" here: nothing is cleared', async () => {
    const app = await openInSetup()
    app.server.answerOnAnotherPhone(false, new Date(2025, 11, 12).toISOString())
    await app.sync()
    await restart()
    expect(onboarding.healthConsent).toBe('granted')
    expect((await stored(app.phone)).answers).toMatchObject(health)
    await app.finish()
    await app.sync()
    await app.sync()
    expect(inAccount(app).profile).toEqual([{ birth_year: 1965, height_cm: 175, wheelchair: true, hide_weight: true }])
    expect(inAccount(app).health).toEqual(expect.arrayContaining([['setup_answers', 'alcohol'], ['tobacco', 'current']]))
  })

  it('here, after the review day could not be stored: setup did not finish, and a later "yes" sends nothing', async () => {
    const app = await openInSetup({ account: { review_days: [{ id: '11111111-1111-4111-8111-000000000009', from_day: '2026-11-01', day: 'sat' }] } })
    const fails = ['INSERT', 'UPDATE'].map((write) => `CREATE TRIGGER full_${write} BEFORE ${write} ON review_days BEGIN SELECT RAISE(ABORT, 'disk full'); END;`)
    await app.phone.db.execute(fails.join(' '))
    await act(async () => onboarding.update((current) => ({ ...current, rhythm: { ...current.rhythm, reviewDay: 'mon' } })))
    await settle()
    await act(async () => void (await onboarding.complete().catch(() => undefined)))
    await settle()
    expect(onboarding.completed).toBe(false)
    expect((await stored(app.phone)).isDone).toBe(false)
    expect(await app.phone.sync.profile.load()).toBeNull()
    await app.phone.db.execute('DROP TRIGGER full_INSERT; DROP TRIGGER full_UPDATE;')

    await sayHere(false)
    await sayHere(true)
    await app.finish()
    await app.sync()
    await app.sync()
    expect(inAccount(app)).toEqual(withoutHealth)
    // The chosen day waited for the next save.
    expect(app.server.rows('review_days').filter((row) => !row.deleted).at(-1)).toMatchObject({ day: 'mon' })
  })

  it('no answer at all counts as "no"', async () => {
    const app = await openInSetup()
    await app.phone.db.run('DELETE FROM consents WHERE purpose = ?', [healthConsentPurpose])
    await restart()
    expect((await stored(app.phone)).answers).toMatchObject(cleared)
  })
})

describe.each(['askAgain', 'updateApp'] as const)('the agreement must be answered again (%s)', (how) => {
  it('the answers wait, unsent, and arrive after a "yes" with the day setup was finished', async () => {
    const app = await openInSetup()
    await askAgain(app, how)
    await restart()
    expect((await stored(app.phone)).answers).toMatchObject(health)
    await app.finish()
    await app.phone.db.run('UPDATE onboarding_state SET completed_at = ?', [new Date(2026, 11, 10, 10, 0).toISOString()])
    await restart()
    await app.sync()
    expect((await stored(app.phone)).answers).toMatchObject(health)
    expect((await app.phone.sync.profile.load())?.wheelchair).toBe(true)
    expect(inAccount(app)).toEqual({ health: [], profile: [], mainFocus: undefined })

    if (how === 'updateApp') await storeConsentFloors(app.phone.db, { uk: 0 })
    await app.sayYesLater(how === 'askAgain' ? 'eu' : 'uk')
    expect(app.server.rows('periodic_answers').map(({ answer_type, value, answered_on }) => [answer_type, value, answered_on])).toEqual([
      ['weight', 74, '2026-12-10'],
      ['close_people', 3, '2026-12-10'],
    ])
    expect(app.server.rows('setup_answers').map(({ question, answer }) => [question, answer])).toEqual(
      expect.arrayContaining([['alcohol', 'yes'], ['alcohol_days', '3'], ['alcohol_usual', '2'], ['alcohol_most', '4to5'], ['main_focus', 'eating']]),
    )
    expect(app.server.rows('tobacco')).toEqual([expect.objectContaining({ status: 'current', answered_on: '2026-12-10' })])
    expect(app.server.rows('profile')).toEqual([expect.objectContaining({ wheelchair: true })])
  })

  it('"no" before setup is finished: cleared', async () => {
    const app = await openInSetup()
    await askAgain(app, how)
    await act(async () => void (await onboarding.recordHealthConsent(false, 'en')))
    await settle()
    expect((await stored(app.phone)).answers).toMatchObject(cleared)
    await app.finish()
    expect((await app.phone.sync.profile.load())?.wheelchair).toBeNull()
  })

  it('"no" after setup is finished: what is saved stays (decision 51), and nothing is sent', async () => {
    const app = await openInSetup()
    await askAgain(app, how)
    await app.finish()
    await storeHealthDecision(app.phone.db, { granted: false, recordedAt: at(8) })
    await app.sync()
    await restart()
    expect((await stored(app.phone)).answers).toMatchObject(health)
    expect((await app.phone.sync.profile.load())?.wheelchair).toBe(true)
    expect(inAccount(app)).toEqual({ health: [], profile: [], mainFocus: undefined })
  })
})

describe('a "no" and then a "yes" from another phone that this screen has not heard of: cleared, and never saved again from memory', () => {
  const learnUnheard = async ({ phone }: App) => {
    await storeHealthDecision(phone.db, { recordedAt: at(7), granted: false })
    await storeHealthDecision(phone.db, { recordedAt: at(8) })
  }
  const failing = (method: 'load' | 'recordHealthDecision') => {
    const disk = { fails: false }
    const wrap = (store: OnboardingStore): OnboardingStore => {
      const orFail = <Args extends unknown[], Result>(run: (...args: Args) => Promise<Result>) => async (...args: Args) => {
        if (disk.fails) throw new Error('disk error')
        return run(...args)
      }
      return method === 'load' ? { ...store, load: orFail(store.load) } : { ...store, recordHealthDecision: orFail(store.recordHealthDecision) }
    }
    return { disk, wrap }
  }
  // The save is refused and clears the answers; the read after it fails.
  const answerWhileReadingFails = async () => {
    const { disk, wrap } = failing('load')
    const app = await openInSetup({ wrap })
    await learnUnheard(app)
    disk.fails = true
    await act(async () => onboarding.updateHealthAnswer((current) => ({ ...current, baseline: { ...current.baseline, vegDays: '3-5' } })))
    await settle()
    disk.fails = false
    expect((await stored(app.phone)).answers).toMatchObject(cleared)
    return app
  }

  it('the read after clearing fails: the next answer is saved alone', async () => {
    const app = await answerWhileReadingFails()
    await act(async () => onboarding.updateHealthAnswer((current) => ({ ...current, checkIn: { ...current.checkIn, mood: 5 } })))
    await settle()
    expect((await stored(app.phone)).answers).toMatchObject({ ...cleared, checkIn: { ...emptyCheckIn, mood: 5 } })
  })

  it('the read after clearing fails: the next page brings nothing back', async () => {
    const app = await answerWhileReadingFails()
    await act(async () => onboarding.goToStep('save'))
    await settle()
    expect((await stored(app.phone)).answers).toMatchObject(cleared)
  })

  it('a "yes" here that can not be stored after clearing: the next page brings nothing back', async () => {
    const { disk, wrap } = failing('recordHealthDecision')
    const app = await openInSetup({ wrap })
    await learnUnheard(app)
    disk.fails = true
    await act(async () => void (await onboarding.recordHealthConsent(true, 'en').catch(() => undefined)))
    await settle()
    expect((await stored(app.phone)).answers).toMatchObject(cleared)
    await act(async () => onboarding.goToStep('save'))
    await settle()
    expect((await stored(app.phone)).answers).toMatchObject(cleared)
  })
})

it('an answer that waits behind the clearing, then a health deletion and a "yes" before its save: not stored, and said so', async () => {
  let release: () => void = () => undefined
  const hold = new Promise<void>((resolve) => (release = resolve))
  let phone: Phone | null = null
  const wrap = (store: OnboardingStore): OnboardingStore => ({
    ...store,
    clearRefusedAnswers: async () => {
      if (!phone) return store.clearRefusedAnswers()
      await hold
      const isCleared = await store.clearRefusedAnswers()
      if (isCleared) {
        await eraseHealthData(phone.db, { at: at(8), serverErasePending: false })
        await storeHealthDecision(phone.db, { recordedAt: at(9) })
      }
      return isCleared
    },
  })
  const app = await openInSetup({ wrap })
  phone = app.phone
  app.server.answerOnAnotherPhone(false, at(7))
  await app.sync()
  let isSaved: boolean | undefined
  await act(async () => void onboarding.saveAnswer((current) => ({ ...current, checkIn: { ...current.checkIn, mood: 5 } })).then((saved) => (isSaved = saved)))
  expect(isSaved).toBeUndefined()
  await act(async () => release())
  await settle()
  expect(isSaved).toBe(false)
  expect(onboarding.healthConsent).toBe('granted')
  expect((await stored(app.phone)).answers.checkIn).toEqual(emptyCheckIn)
  expect(onboarding.answers.checkIn).toEqual(emptyCheckIn)
})

it('a weight still being typed when a "no" and a "yes" arrive together goes; the birth year and height stay', async () => {
  const app = await openInSetup({ step: 'profile', own: { ...answers, profile: { ...emptyProfile, sex: 'male' } } })
  const type = (field: string, text: string) => fireEvent.changeText(screen.getByTestId(`onboarding.profile.${field}.field`), text)
  await type('birthYear', '1965')
  await type('height', '175')
  await type('weight', '72')
  app.server.answerOnAnotherPhone(false, at(7))
  app.server.answerOnAnotherPhone(true, at(8))
  await app.sync()
  expect(onboarding.healthConsent).toBe('granted')
  expect(screen.getByTestId('onboarding.profile.weight.field').props.value).toBe('')
  // Another answer, like leaving the app, saves what is still typed.
  await press('onboarding.profile.sex.female')
  await settle()
  expect((await stored(app.phone)).answers.profile).toEqual({ ...emptyProfile, birthYear: 1965, sex: 'female', heightCm: 175 })
})

describe('the agreement can not be read', () => {
  const hide = ({ db }: Phone) => db.run('ALTER TABLE consents RENAME TO consents_unreadable')
  const bringBack = ({ db }: Phone) => db.run('ALTER TABLE consents_unreadable RENAME TO consents')

  it('at the start: nothing is cleared, and the next try clears', async () => {
    const app = await openInSetup()
    await storeHealthDecision(app.phone.db, { granted: false, recordedAt: at(7) })
    await hide(app.phone)
    await restart()
    expect((await stored(app.phone)).answers).toMatchObject(health)
    expect(onboarding.healthConsent).not.toBe('granted')
    await bringBack(app.phone)
    await restart()
    expect((await stored(app.phone)).answers).toMatchObject(cleared)
  })

  it('at the start, when only the clearing fails: the app opens, and finishing setup clears', async () => {
    const { disk, wrap } = failingClear()
    const app = await openInSetup({ wrap })
    await storeHealthDecision(app.phone.db, { granted: false, recordedAt: at(7) })
    disk.isFull = true
    await restart()
    expect(onboarding).toMatchObject({ status: 'ready', healthConsent: 'declined' })
    expect((await stored(app.phone)).answers).toMatchObject(health)
    await app.finish()
    expect((await stored(app.phone)).answers).toMatchObject(cleared)
  })

  it('when setup finishes: it does not finish, nothing is cleared or copied, and the next try clears', async () => {
    const app = await openInSetup()
    await storeHealthDecision(app.phone.db, { granted: false, recordedAt: at(7) })
    await hide(app.phone)
    await press('onboarding.save.notNow')
    await eventually(() => screen.getByTestId('onboarding.save.finishError'))
    expect(await stored(app.phone)).toMatchObject({ answers: health, isDone: false })
    expect(await app.phone.sync.profile.load()).toBeNull()
    await bringBack(app.phone)
    await app.finish()
    expect(await stored(app.phone)).toMatchObject({ answers: cleared, isDone: true })
  })
})

describe("the account's answers", () => {
  const row = (last: number) => `11111111-1111-4111-8111-${String(last).padStart(12, '0')}`
  const account = {
    profile: [{ id: row(1), birth_year: 1965, sex: 'male', height_cm: 175, wheelchair: false, typical_day: null, region: 'GB', language: 'en', hide_weight: false }],
    setup_answers: [
      { id: row(2), question: 'alcohol', answer: 'yes' },
      { id: row(3), question: 'alcohol_days', answer: '5' },
    ],
    periodic_answers: [{ id: row(4), answer_type: 'weight', answered_on: '2026-11-01', value: 80, item_answers: null }],
  }
  const own = { ...answers, profile: { ...emptyProfile, birthYear: 1965, weightKg: 74, wheelchair: true } }
  const expectUntouched = async (app: App) => {
    expect(app.server.rows('profile')).toEqual([expect.objectContaining({ id: row(1), wheelchair: false, height_cm: 175 })])
    expect(app.server.rows('setup_answers').filter(({ question }) => question !== 'main_focus').map(({ question, answer, deleted }) => [question, answer, deleted])).toEqual([
      ['alcohol', 'yes', false],
      ['alcohol_days', '5', false],
    ])
    expect(app.server.rows('periodic_answers').map(({ value, deleted }) => [value, deleted])).toEqual([[80, false]])
    expect(onboarding.answers).toMatchObject({ alcohol: 'yes', drinking: { ...emptyDrinking, days: '5' }, profile: { weightKg: null, wheelchair: false } })
  }

  it.each([
    { name: '"no" on another phone, then finished', leave: async (app: App) => (app.server.answerOnAnotherPhone(false, at(7)), app.sync()) },
    { name: '"no" on another phone, then a restart', leave: async (app: App) => (app.server.answerOnAnotherPhone(false, at(7)), await app.sync(), restart()) },
    { name: '"no" here', leave: async () => void (await act(async () => void (await onboarding.recordHealthConsent(false, 'en')))) },
    { name: 'asked again, then "no" here', leave: async (app: App) => (await askAgain(app, 'askAgain'), void (await act(async () => void (await onboarding.recordHealthConsent(false, 'en'))))) },
  ])('$name: they stay, here and in the account', async ({ leave }) => {
    const app = await openInSetup({ own, account })
    await leave(app)
    await app.finish()
    await app.sayYesLater(onboarding.consentMarket === 'eu' ? 'eu' : 'uk')
    await expectUntouched(app)
  })

  it('asked again: they stay in the account until the "yes"', async () => {
    const app = await openInSetup({ own, account })
    await askAgain(app, 'askAgain')
    await app.finish()
    await app.sync()
    expect(app.server.rows('profile')).toEqual([expect.objectContaining({ wheelchair: false })])
    expect(app.server.rows('periodic_answers').map(({ value }) => value)).toEqual([80])
  })
  const wheelchairInAccount = (app: App) => app.server.rows('profile').map(({ wheelchair }) => wheelchair)

  it('a "yes": the wheelchair answer of this setup replaces the one in the account', async () => {
    const app = await openInSetup({ own, account })
    await app.finish()
    await app.sync()
    expect(wheelchairInAccount(app)).toEqual([true])
  })

  it('"Hide my weight numbers" turned on in the account while setup is finishing stays on', async () => {
    const phones: Phone[] = []
    const app = await openInSetup({
      own,
      account,
      wrap: (store) => ({
        ...store,
        save: async (snapshot, options) => {
          const phone = snapshot.completed ? phones.pop() : undefined
          if (phone) await phone.db.run('UPDATE profile SET hide_weight = 1')
          await store.save(snapshot, options)
        },
      }),
    })
    phones.push(app.phone)
    await app.finish()
    expect(phones).toEqual([])
    expect((await app.phone.sync.profile.load())?.hideWeight).toBe(true)
  })

  it('a skipped wheelchair question never replaces or clears the answer in the account', async () => {
    const app = await openInSetup({ own: { ...own, profile: { ...own.profile, wheelchair: null } }, account })
    await app.finish()
    await app.sync()
    expect(wheelchairInAccount(app)).toEqual([false])
    expect(onboarding.answers.profile.wheelchair).toBe(false)
  })

  it('setup could not finish: the account keeps its wheelchair answer, and nothing waits to be sent', async () => {
    const app = await openInSetup({ own, account })
    await failToFinish(app)
    await app.sync()
    expect(wheelchairInAccount(app)).toEqual([false])
    expect((await app.phone.sync.profile.load())?.wheelchair).toBe(false)
  })

  it('a "no" that arrives while setup is finishing: the account keeps its wheelchair answer, also after a later "yes"', async () => {
    const phones: Phone[] = []
    const app = await openInSetup({
      own,
      account,
      wrap: (store) => ({
        ...store,
        save: async (snapshot, options) => {
          const phone = snapshot.completed ? phones.pop() : undefined
          if (phone) await storeHealthDecision(phone.db, { granted: false, recordedAt: at(7) })
          await store.save(snapshot, options)
        },
      }),
    })
    phones.push(app.phone)
    await app.finish()
    expect(phones).toEqual([])
    await app.sayYesLater()
    expect(wheelchairInAccount(app)).toEqual([false])
  })
})

describe('mood and drinks, when the "yes" comes after setup is finished', () => {
  const emptyWireAnswers = { moodTags: null, rested: null, drinks: null, smokeFree: null, goodGroups: null, limitAnswer: null, limitGroups: null, extras: null }
  const checkIns = ({ phone }: App) => phone.db.getAll('SELECT day, mood, drinks FROM checkins WHERE deleted = 0')

  it('on the same day with the app open, without Apple Health: they become the check-in of that day', async () => {
    const app = await openInSetup()
    await askAgain(app, 'askAgain')
    await app.finish()
    expect(await checkIns(app)).toEqual([])
    await sayHere(true)
    expect(onboarding.healthConsent).toBe('granted')
    await eventually(() => expect(onboarding.answers.checkIn).toEqual(emptyCheckIn))
    expect(await checkIns(app)).toEqual([{ day: '2026-12-12', mood: 4, drinks: 1 }])
    expect((await stored(app.phone)).answers.checkIn).toEqual(emptyCheckIn)
  })

  it("another phone's check-in of that day arrives just before the write: it stays, nothing is sent, and the copy is cleared", async () => {
    const app = await openInSetup()
    await askAgain(app, 'askAgain')
    await app.finish()
    const { checkIns: repository } = app.phone.sync
    const { saveAnswers } = repository
    const save = jest.spyOn(repository, 'saveAnswers').mockImplementation(async (...values) => {
      await repository.putSyncRecords([
        { ...emptyWireAnswers, id: '00000000-0000-4000-8000-0000000000cc', updatedAt: at(9), deleted: false, deviceId: 'phone-b', day: '2026-12-12', mood: 2, doneAt: null },
      ])
      return saveAnswers(...values)
    })
    await sayHere(true)
    await eventually(() => expect(onboarding.answers.checkIn).toEqual(emptyCheckIn))
    expect(save).toHaveBeenCalledTimes(1)
    expect(await checkIns(app)).toEqual([{ day: '2026-12-12', mood: 2, drinks: null }])
    expect(await app.phone.db.getAll("SELECT record_id FROM sync_outbox WHERE table_name = 'checkins'")).toEqual([])
    expect((await stored(app.phone)).answers.checkIn).toEqual(emptyCheckIn)
  })

  it('on a later day: saved for no day, and cleared', async () => {
    const app = await openInSetup()
    await askAgain(app, 'askAgain')
    await app.finish()
    await app.phone.db.run('UPDATE onboarding_state SET completed_at = ?', [new Date(2026, 11, 10, 10, 0).toISOString()])
    await restart()
    expect((await stored(app.phone)).answers.checkIn).toEqual(answers.checkIn)
    await sayHere(true)
    await eventually(() => expect(onboarding.answers.checkIn).toEqual(emptyCheckIn))
    expect(await checkIns(app)).toEqual([])
    expect((await stored(app.phone)).answers.checkIn).toEqual(emptyCheckIn)
  })
})

import { createOnboardingRepository } from '@tothe100/platform-storage'
import { act, screen } from 'expo-router/testing-library'
import {
  deleteHealthInformation,
  eventually,
  openPhone,
  press,
  restartApp,
  settle,
  startApp,
  type Phone,
} from './deleteHealthTestHarness'
import { parseAnswers } from './onboardingAnswers'

// MF-15 with MF-20/21 (Hirao's required test): after onboarding writes screen 8's mood and drinks as day 1's check-in,
// "Delete my health information" on day 1 must not bring them back, straight away or after a restart. The app comes
// from deleteHealthTestHarness.tsx (the real screens over the app's sync and the expo-sqlite adapter).

jest.mock('expo-secure-store', () => ({}))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

// A drinker who never used tobacco and doesn't use a wheelchair, so steps give a first step to choose: mood Happy and "None" for drinks on screen 8.
const onboardAsDrinker = async () => {
  await press('onboarding.welcome.continue')
  await press('onboarding.focus.continue')
  await press('onboarding.consent.healthDataCheckbox')
  await press('onboarding.consent.connectHealth')
  await press('onboarding.profile.wheelchair.no')
  await press('onboarding.profile.continue')
  await press('onboarding.tobacco.answer.never')
  await press('onboarding.tobacco.smokeAtHome.no')
  await press('onboarding.tobacco.continue')
  await press('onboarding.alcohol.answer.yes')
  await press('onboarding.alcohol.continue')
  await press('onboarding.alcohol.days.answer.6')
  await press('onboarding.alcohol.days.continue')
  await press('onboarding.alcohol.usual.continue')
  await press('onboarding.alcohol.most.continue')
  await press('onboarding.baseline.continue')
  await press('onboarding.checkIn.mood.4')
  await press('onboarding.checkIn.drinks.none')
  await press('onboarding.checkIn.continue')
  await press('onboarding.firstScore.chooseLater')
  await press('onboarding.rhythm.continue')
  await press('onboarding.save.notNow')
  await eventually(() => screen.getByTestId('home.today'))
}

const today = '2026-12-12'

// What the phone stores: day 1's check-in answers and the onboarding copy of screen 8.
const stored = async ({ db, sync }: Phone) => {
  const [record] = await sync.checkIns.listDays(today, today)
  return {
    checkIn: record ? { mood: record.mood, drinks: record.drinks } : null,
    copy: parseAnswers((await createOnboardingRepository(db).loadState())?.answers).checkIn,
  }
}

const emptyCopy = { mood: null, drinksToday: null }
const nothingBack = (state: Awaited<ReturnType<typeof stored>>) => {
  expect(state.checkIn?.mood ?? null).toBeNull()
  expect(state.checkIn?.drinks ?? null).toBeNull()
  expect(state.copy).toEqual(emptyCopy)
}

// Onboarding finished, Home settled: screen 8's answers are day 1's check-in and the onboarding copy is cleared.
const startDrinker = async (): Promise<Phone> => {
  const phone = await openPhone()
  await startApp(phone, '/onboarding/welcome')
  await onboardAsDrinker()
  await eventually(async () => expect(await stored(phone)).toEqual({ checkIn: { mood: 4, drinks: 0 }, copy: emptyCopy }))
  await eventually(() => screen.getByText('2 questions left'))
  return phone
}

const deleteAndRestart = async (phone: Phone) => {
  await deleteHealthInformation()
  await settle()
  nothingBack(await stored(phone))
  expect(screen.queryByText('2 questions left')).toBeNull()

  await act(async () => restartApp())
  await eventually(() => screen.getByTestId('home.today'))
  await settle()
  nothingBack(await stored(phone))
  expect(screen.queryByText('2 questions left')).toBeNull()
}

describe('"Delete my health information" and Health Connect (RF-155, Dr. Fatima)', () => {
  it('stays connected, and the steps from before the delete never come back, also after a restart', async () => {
    const phone = await startDrinker()
    const connection = async () => parseAnswers((await createOnboardingRepository(phone.db).loadState())?.answers).healthConnection
    await eventually(() => expect(screen.getByTestId('home.today.stepsRow')).toHaveTextContent(/9,000/))
    expect(await connection()).toBe('connected')

    await deleteHealthInformation()
    await settle()
    await act(async () => restartApp())
    await eventually(() => screen.getByTestId('home.today'))
    await settle()

    expect(await connection()).toBe('connected')
    expect(screen.getByTestId('home.today')).not.toHaveTextContent(/9,000/)
  })
})

describe('"Delete my health information" and our three alcohol questions (alcohol-questions.md 3)', () => {
  it('takes them away with the alcohol answer, also after a restart', async () => {
    const phone = await startDrinker()
    const saved = async (): Promise<unknown> => JSON.parse((await createOnboardingRepository(phone.db).loadState())?.answers ?? '{}')
    expect(await saved()).toMatchObject({ alcohol: 'yes', drinking: { days: '6', usual: null, most: null } })

    await deleteHealthInformation()
    await settle()
    expect(await saved()).toMatchObject({ alcohol: null, drinking: { days: null, usual: null, most: null } })

    await act(async () => restartApp())
    await eventually(() => screen.getByTestId('home.today'))
    await settle()
    expect(await saved()).toMatchObject({ alcohol: null, drinking: { days: null, usual: null, most: null } })
  })
})

describe('MF-15: "Delete my health information" on day 1 does not bring screen 8\'s answers back', () => {
  it('straight after the delete and after a restart', async () => {
    const phone = await startDrinker()
    await deleteAndRestart(phone)
  })

  // The onboarding copy is cleared when the check-in is written. If that write failed, the copy is still stored: the
  // erase must clear it too, or the next load (day 1, no record after the erase) would write it back.
  it('also when clearing the onboarding copy had failed after the check-in write', async () => {
    const phone = await startDrinker()
    const repository = createOnboardingRepository(phone.db)
    const state = await repository.loadState()
    if (!state) throw new Error('onboarding state missing')
    const answers = JSON.parse(state.answers) as Record<string, unknown>
    await repository.saveState({ ...state, answers: JSON.stringify({ ...answers, checkIn: { mood: 4, drinksToday: 0 } }) })
    expect((await stored(phone)).copy).toEqual({ mood: 4, drinksToday: 0 })

    await deleteAndRestart(phone)
  })
})

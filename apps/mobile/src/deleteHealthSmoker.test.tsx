import { createOnboardingRepository } from '@tothe100/platform-storage'
import { router } from 'expo-router'
import { act, screen } from 'expo-router/testing-library'
import {
  deleteHealthInformation,
  eventually,
  openPhone,
  press,
  restartApp,
  settle,
  startApp,
  type AppOptions,
  type Phone,
} from './deleteHealthTestHarness'
import { parseAnswers } from './onboardingAnswers'
import type { WeeklyReviewStore } from './weeklyReviewStore'

// MF-23 (emulator run, 12 Dec): a smoker from the real onboarding ("Yes", cigarettes) deletes their health
// information. Home must drop every onboarding area at once, and after a restart nothing may count Smoke-free again.
// The app comes from deleteHealthTestHarness.tsx (the real screens over the app's sync and the expo-sqlite adapter).

jest.mock('expo-secure-store', () => ({}))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

// The steps from the MF-23 report: goal "Quit smoking", consent on, Health connected, no wheelchair, tobacco "Yes" with cigarettes, no one smokes at
// home, alcohol "No or rarely", the four quick questions, mood Happy, "Make it my focus", "Continue with email".
const onboardAsSmoker = async () => {
  await press('onboarding.welcome.continue')
  await press('onboarding.focus.option.quitSmoking')
  await press('onboarding.focus.continue')
  await press('onboarding.consent.healthDataCheckbox')
  await press('onboarding.consent.connectHealth')
  await press('onboarding.profile.wheelchair.no')
  await press('onboarding.profile.continue')
  await press('onboarding.tobacco.answer.yes')
  await press('onboarding.tobacco.type.cigarettes')
  await press('onboarding.tobacco.smokeAtHome.no')
  await press('onboarding.tobacco.continue')
  await press('onboarding.alcohol.answer.noOrRarely')
  await press('onboarding.alcohol.continue')
  await press('onboarding.baseline.vegetables.3to5')
  await press('onboarding.baseline.crisisContacts.1to2')
  await press('onboarding.baseline.strength.1')
  await press('onboarding.baseline.bloodPressure.no')
  await press('onboarding.baseline.continue')
  await press('onboarding.checkIn.mood.4')
  await press('onboarding.checkIn.continue')
  await press('onboarding.firstScore.makeFocus')
  await press('onboarding.rhythm.continue')
  await press('onboarding.save.notNow')
  await eventually(() => screen.getByTestId('home.today'))
}

// Each Home area row reads its name and level ("Alcohol, Great") or "not added yet".
const areaLabel = (pillar: string) => String(screen.getByTestId(`home.area.${pillar}`).props.accessibilityLabel)
const isCounted = (pillar: string) => !areaLabel(pillar).includes('not added yet')
const onboardingAreas = ['smokeFree', 'alcohol', 'familyFriends'] as const

const storedTobacco = async ({ db, sync }: Phone) => ({
  answer: parseAnswers((await createOnboardingRepository(db).loadState())?.answers).tobacco.status,
  row: (await sync.tobacco.load())?.status ?? null,
})

// A smoker straight after onboarding, Home settled: the tobacco row is copied and the three onboarding areas count.
const startSmoker = async (options: AppOptions = {}): Promise<Phone> => {
  const phone = await openPhone()
  await startApp(phone, '/onboarding/welcome', options)
  await onboardAsSmoker()
  await eventually(async () => expect(await storedTobacco(phone)).toEqual({ answer: 'yes', row: 'current' }))
  await eventually(() => onboardingAreas.forEach((pillar) => expect(isCounted(pillar)).toBe(true)))
  expect(areaLabel('alcohol')).toBe('Alcohol, Great')
  expect(areaLabel('familyFriends')).toBe('Family and friends, Good')
  return phone
}

describe('MF-23: "Delete my health information" after the real onboarding as a smoker', () => {
  it('Home drops the onboarding areas straight after the delete, with no restart', async () => {
    await startSmoker()
    await eventually(() => expect(areaLabel('activity')).toMatch(/^Activity, (Getting started|Good|Great)$/))

    await deleteHealthInformation()

    await settle()
    onboardingAreas.forEach((pillar) => expect(isCounted(pillar)).toBe(false))
    // Nothing counts. The wheelchair answer is deleted too, so Activity reads "not measured" until it is answered again
    // (decision 103, home-and-pillars 4.1), never "not added yet".
    expect(areaLabel('activity')).toBe('Activity, not measured')
    const counted = screen.queryAllByTestId(/^home\.area\.[a-zA-Z]+$/).map((row) => String(row.props.accessibilityLabel)).filter((label) => !label.includes('not added yet') && label !== 'Activity, not measured')
    expect(counted).toEqual([])
  })

  it('after the delete and a restart: no tobacco answer or row, Smoke-free not counted, no "Currently smoking"', async () => {
    const phone = await startSmoker()
    // Before: the area page reads the tobacco status.
    await act(async () => router.push('/area/smokeFree'))
    await eventually(() => screen.getByText(/Currently smoking/))
    await act(async () => router.back())
    await eventually(() => expect(screen.queryByTestId('area.detail.pillar.smokeFree')).toBeNull())

    await deleteHealthInformation()
    await settle()
    expect(isCounted('smokeFree')).toBe(false)
    expect(await storedTobacco(phone)).toEqual({ answer: null, row: null })

    await act(async () => restartApp())
    await eventually(() => screen.getByTestId('home.today'))
    await settle()
    expect(areaLabel('smokeFree')).toBe('Smoke-free, not added yet')
    onboardingAreas.forEach((pillar) => expect(isCounted(pillar)).toBe(false))
    expect(await storedTobacco(phone)).toEqual({ answer: null, row: null })

    await act(async () => router.push('/area/smokeFree'))
    await eventually(() => screen.getByTestId('area.detail.pillar.smokeFree'))
    expect(screen.queryByText(/Currently smoking/)).toBeNull()
  })
})

// What the phone stores of the onboarding focus ("Make it my focus", RF-33): the focus rows and the onboarding answer.
const storedFocus = async ({ db, sync }: Phone) => ({
  rows: (await sync.focus.listFocus('2026-01-01', '2027-12-31')).map(({ pillar, action }) => ({ pillar, action })),
  answer: parseAnswers((await createOnboardingRepository(db).loadState())?.answers).focusAction,
})

const noFocusStored = { rows: [], answer: null }

// Home's focus card offers "Choose a focus" and focus detail has nothing to show: the onboarding focus is gone.
const expectNoFocusShown = async () => {
  await eventually(() => screen.getByTestId('home.focus.choose'))
  expect(screen.queryByTestId('home.focus.action')).toBeNull()
  await act(async () => router.push('/focus'))
  await eventually(() => screen.getByTestId('focus.detail.state.noFocus'))
  expect(screen.queryByTestId('focus.detail.action')).toBeNull()
  await act(async () => router.back())
  await eventually(() => expect(screen.queryByTestId('focus.detail')).toBeNull())
}

const restartAndSettle = async () => {
  await act(async () => restartApp())
  await eventually(() => screen.getByTestId('home.today'))
  await settle()
}

// Holds the weekly review's first load after it read the database, until `release`: the first load is "in flight".
const holdFirstWeeklyReviewLoad = () => {
  let release: () => void = () => undefined
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  let isHeld = false
  const wrapWeeklyReviewStore = (store: WeeklyReviewStore): WeeklyReviewStore => ({
    ...store,
    load: async (today) => {
      const snapshot = await store.load(today)
      if (!isHeld) {
        isHeld = true
        await released
      }
      return snapshot
    },
  })
  return { wrapWeeklyReviewStore, isHeld: () => isHeld, release: () => release() }
}

describe('MF-20: the onboarding focus after "Delete my health information"', () => {
  it('does not come back on Home or in focus detail, straight away or after a restart', async () => {
    const phone = await startSmoker()
    await eventually(() => screen.getByTestId('home.focus.action'))
    const before = await storedFocus(phone)
    expect(before.rows).toHaveLength(1)
    expect(before.answer).not.toBeNull()

    await deleteHealthInformation()
    await settle()
    expect(await storedFocus(phone)).toEqual(noFocusStored)
    await expectNoFocusShown()

    await restartAndSettle()
    expect(await storedFocus(phone)).toEqual(noFocusStored)
    await expectNoFocusShown()
  })

  // The weekly review's first load writes the onboarding focus. A delete while that load is in flight must win: the
  // stale load neither writes the focus back nor shows it.
  it('a delete during the weekly review\'s first load: the load finishes after the onboarding answers were cleared', async () => {
    const hold = holdFirstWeeklyReviewLoad()
    const phone = await startSmoker({ wrapWeeklyReviewStore: hold.wrapWeeklyReviewStore })
    await eventually(() => expect(hold.isHeld()).toBe(true))
    expect((await storedFocus(phone)).rows).toEqual([])

    await deleteHealthInformation()
    await settle()
    hold.release()
    await settle()

    expect(await storedFocus(phone)).toEqual(noFocusStored)
    await expectNoFocusShown()
    await restartAndSettle()
    expect(await storedFocus(phone)).toEqual(noFocusStored)
    await expectNoFocusShown()
  })

  it('a delete during the weekly review\'s first load: the load finishes the moment the erase commits', async () => {
    const hold = holdFirstWeeklyReviewLoad()
    const phone = await startSmoker({ wrapWeeklyReviewStore: hold.wrapWeeklyReviewStore })
    await eventually(() => expect(hold.isHeld()).toBe(true))
    // Before the onboarding answers are read again, so the load still holds the old "Make it my focus" answer.
    phone.sync.onHealthErased(hold.release)

    await deleteHealthInformation()
    await settle()

    expect(await storedFocus(phone)).toEqual(noFocusStored)
    await expectNoFocusShown()
    await restartAndSettle()
    expect(await storedFocus(phone)).toEqual(noFocusStored)
    await expectNoFocusShown()
  })
})

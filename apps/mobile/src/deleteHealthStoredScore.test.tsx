import { checkInDayFor, currentScoringConfig } from '@tothe100/core-scoring'
import { act, screen } from 'expo-router/testing-library'
import { deleteHealthInformation, eventually, newId, now, openPhone, press, restartApp, settle, startApp } from './deleteHealthTestHarness'
import type * as Timers from 'timers'
import type { CheckInStore } from './checkInStore'
import { createAppDeleteHealthData } from './privacyDeletionServices'
import type { ScoreCardView } from './homeState'
import type * as HomeViewModule from './hooks/useHomeView'

// RF-119 follow-up (Hirao's #480 review): Home shows the last stored score at once on a cold start. "Delete my health
// information" removes the stored rows, so no Home frame after the erase may show a number from before it, not even for
// the moment before the check-in has reloaded. The app comes from deleteHealthTestHarness.tsx.

jest.mock('expo-secure-store', () => ({}))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

// Every score card Home renders, in order.
const mockCards: ScoreCardView[] = []
jest.mock('./hooks/useHomeView', () => {
  const actual = jest.requireActual<typeof HomeViewModule>('./hooks/useHomeView')
  return {
    ...actual,
    useHomeView: () => {
      const view = actual.useHomeView()
      if (mockCards.at(-1) !== view.scoreCard) mockCards.push(view.scoreCard)
      return view
    },
  }
})

// The harness's database answers within one timer step, so React would draw the whole load at once. On a phone the
// check-ins and Health take a moment: each check-in read here takes 50 ms of real time, a few of the harness's steps.
const { setTimeout: realTimeout } = jest.requireActual<typeof Timers>('timers')
const slowReads = (store: CheckInStore): CheckInStore => ({
  ...store,
  loadDays: async (dateKeys) => {
    await new Promise((resolve) => realTimeout(resolve, 50))
    return store.loadDays(dateKeys)
  },
})

// Holds the next check-in read until released: a load stopped between the stored score and "ready".
let mockHold: Promise<void> | null = null
const heldReads = (store: CheckInStore): CheckInStore => ({
  ...store,
  loadDays: async (dateKeys) => {
    const hold = mockHold
    mockHold = null
    if (hold) await hold
    return slowReads(store).loadDays(dateKeys)
  },
})

const numbersIn = (cards: readonly ScoreCardView[]) => cards.flatMap((card) => (card.kind === 'number' ? [card.score] : []))

const onboard = async () => {
  await press('onboarding.welcome.continue')
  await press('onboarding.focus.option.quitSmoking')
  await press('onboarding.focus.continue')
  await press('onboarding.consent.healthDataCheckbox')
  await press('onboarding.consent.connectHealth')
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
  await press('onboarding.save.signIn.email')
  await eventually(() => screen.getByTestId('home.today'))
}

describe('RF-119: the stored score and "Delete my health information"', () => {
  it('after the erase no Home frame shows a number from before it', async () => {
    const phone = await openPhone()
    await startApp(phone, '/onboarding/welcome', { wrapCheckInStore: slowReads })
    await onboard()
    await settle()

    // A stored score no recalculation gives, so a frame that shows it can only come from the stored row.
    const storedScore = 97
    const day = checkInDayFor(now)
    await phone.sync.scoreSnapshots.saveScoreSnapshot(
      day,
      { score: storedScore, measuredCount: 8, configVersion: currentScoringConfig.version, pillarFractions: {} },
      { updatedAt: now.toISOString(), newId, deviceId: phone.sync.deviceId },
    )

    // A cold start opens with the stored score, then today's score replaces it.
    mockCards.length = 0
    await act(async () => restartApp())
    await eventually(() => expect(mockCards.length).toBeGreaterThan(1))
    await settle()
    expect(numbersIn(mockCards)[0]).toBe(storedScore)
    expect(mockCards.at(-1)).not.toMatchObject({ kind: 'number', score: storedScore })
    const before = new Set(numbersIn(mockCards))

    // From the moment the erase has run (the check-in reloads on this signal), Home's frames are checked.
    let erasedAt: number | null = null
    const unsubscribe = phone.sync.onHealthErased(() => {
      erasedAt ??= mockCards.length
    })
    await deleteHealthInformation()
    await settle()
    unsubscribe()
    expect(erasedAt).not.toBeNull()
    const after = mockCards.slice(erasedAt!)
    expect(after.length).toBeGreaterThan(0)
    expect(numbersIn(after).filter((score) => before.has(score))).toEqual([])
    expect(await phone.sync.scoreSnapshots.listScoreSnapshots('2000-01-01', day)).toEqual([])
  }, 30_000)
})

describe('RF-121: an erase during the cold-start load (Hirao, #480 review)', () => {
  it('is heard before the check-in is ready, so the stored score from before it goes at once', async () => {
    const phone = await openPhone()
    await startApp(phone, '/onboarding/welcome', { wrapCheckInStore: heldReads })
    await onboard()
    await settle()

    const storedScore = 97
    const day = checkInDayFor(now)
    await phone.sync.scoreSnapshots.saveScoreSnapshot(
      day,
      { score: storedScore, measuredCount: 8, configVersion: currentScoringConfig.version, pillarFractions: {} },
      { updatedAt: now.toISOString(), newId, deviceId: phone.sync.deviceId },
    )

    // A cold start whose check-in read waits: Home shows the stored score, and the check-in is not ready yet.
    let release: () => void = () => undefined
    mockHold = new Promise((resolve) => {
      release = resolve
    })
    mockCards.length = 0
    await act(async () => restartApp())
    await eventually(() => expect(numbersIn(mockCards)).toContain(storedScore))
    expect(mockCards.at(-1)).toMatchObject({ kind: 'number', score: storedScore })

    // The erase lands now (as one pulled from another phone at start would), then the held read goes on.
    let erasedAt: number | null = null
    const unsubscribe = phone.sync.onHealthErased(() => {
      erasedAt ??= mockCards.length
    })
    await act(async () => {
      await createAppDeleteHealthData(async () => phone.sync)()
    })
    await settle()
    release()
    await settle()
    unsubscribe()

    expect(erasedAt).not.toBeNull()
    const after = mockCards.slice(erasedAt!)
    expect(after.length).toBeGreaterThan(0)
    expect(numbersIn(after)).not.toContain(storedScore)
    expect(await phone.sync.scoreSnapshots.listScoreSnapshots('2000-01-01', day)).toEqual([])
  }, 30_000)
})

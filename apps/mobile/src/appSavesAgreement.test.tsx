import { act, render } from '@testing-library/react-native'
import { setUpAreasToAdd, type AreasToAddSetup } from './areasToAddTestHarness'
import { storeHealthDecision } from './healthConsentTestHarness'
import { settle } from './healthPhoneTestHarness'
import { useCheckIn, useWeeklyReview, type CheckInContextValue, type WeeklyReviewContextValue } from './hooks'
import { emptyBaseline } from './onboardingAnswers'

// RF-250: what the app saves by itself from setup, when the health agreement stops counting just before. Only the database
// knows it, as when another phone's "no" has just been downloaded. Nothing is stored, no page fails, and after a "yes" it is
// saved once.

jest.mock('expo-secure-store', () => ({}))

const now = new Date(2026, 10, 20, 15, 0)
const today = '2026-11-20'

const start = async (onboarding: AreasToAddSetup['onboarding'], readBeforeTheSave: 'weekly' | 'checkIns', { saysYesBeforeMark = false } = {}) => {
  const app = await setUpAreasToAdd({ now, onboarding })
  const say = (granted: boolean, hour: number) => storeHealthDecision(app.db, { granted, recordedAt: new Date(2026, 10, 20, hour).toISOString() })
  // Setup's save follows this read.
  if (readBeforeTheSave === 'weekly') {
    const { load } = app.weekly
    jest.spyOn(app.weekly, 'load').mockImplementationOnce(async (day) => (await say(false, 13), load(day)))
  } else {
    const { listDays } = app.checkIns
    jest.spyOn(app.checkIns, 'listDays').mockImplementationOnce(async (from, to) => (await say(false, 13), listDays(from, to)))
  }
  if (saysYesBeforeMark) {
    const { saveState } = app.weekly
    jest.spyOn(app.weekly, 'saveState').mockImplementation(async (...state) => (await say(true, 14), saveState(...state)))
  }
  const seen = {} as { weekly: WeeklyReviewContextValue; checkIn: CheckInContextValue }
  const Probe = () => {
    seen.weekly = useWeeklyReview()
    seen.checkIn = useCheckIn()
    return null
  }
  await render(
    <app.Providers>
      <Probe />
    </app.Providers>,
  )
  await settle()
  const again = async () => {
    await act(async () => {
      seen.weekly.retry()
      seen.checkIn.retry()
    })
    await settle()
  }
  return { ...app, seen, sayYes: () => say(true, 14), again }
}

it("setup's strength answer and focus: the review still loads, and both are saved once after a \"yes\"", async () => {
  const app = await start({ baseline: { ...emptyBaseline, strengthDays: '2+' }, focusAction: 'activity.walkAfterDinner' }, 'weekly')
  const stored = async () => {
    const { weeks, focus, state } = await app.weekly.load(today)
    return [weeks.length, focus.map(({ action }) => action), state.onboardingStrengthWritten ?? false, state.onboardingFocusWritten ?? false]
  }
  expect(app.seen.weekly.status).toBe('ready')
  expect(await stored()).toEqual([0, [], false, false])

  await app.sayYes()
  await app.again()
  const after = [1, ['activity.walkAfterDinner'], true, true]
  expect(await stored()).toEqual(after)
  await app.again()
  expect(await stored()).toEqual(after)
})

it('"written" is only marked for what was really stored, also when a "yes" comes between the two', async () => {
  const app = await start({ baseline: { ...emptyBaseline, strengthDays: '2+' }, focusAction: 'activity.walkAfterDinner' }, 'weekly', { saysYesBeforeMark: true })
  const { weeks, focus, state } = await app.weekly.load(today)
  expect([weeks, focus, state.onboardingStrengthWritten, state.onboardingFocusWritten]).toEqual([[], [], false, false])
})

it('setup\'s mood and drinks wait in the setup answers, and become the check-in after a "yes" on the same day', async () => {
  const app = await start({ alcohol: 'yes', checkIn: { mood: 4, drinksToday: 0 } }, 'checkIns')
  expect(app.seen.checkIn.status).toBe('ready')
  expect(await app.checkIns.loadDay(today)).toBeNull()
  expect((await app.storedAnswers()).checkIn).toEqual({ mood: 4, drinksToday: 0 })

  await app.sayYes()
  await app.again()
  expect(await app.checkIns.loadDay(today)).toMatchObject({ mood: 4, drinks: 0 })
  expect((await app.storedAnswers()).checkIn).toEqual({ mood: null, drinksToday: null })
})

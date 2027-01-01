import { act, fireEvent, screen } from '@testing-library/react-native'
import { createFocusRepository } from '@tothe100/platform-storage'
import { router, Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { Text } from 'react-native'
import FocusRoute from './app/focus'
import FocusPickerRoute from './app/focus-picker'
import { NotSavedToastHost } from './components'
import { storeHealthDecision } from './healthConsentTestHarness'
import { useOnboarding } from './hooks'
import { notSavedToast } from './notSavedToast'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { openTestDatabase } from './sync/testDatabase'
import { setUpWeeklyReview } from './weeklyReviewTestHarness'

// RF-250: two pages that both close when the health agreement stops, one on top of the other, on the app's own routes.

const onboarding = {
  tobacco: { ...emptyTobacco, status: 'never' as const, smokeAtHome: false },
  alcohol: 'yes' as const,
  profile: { birthYear: 1965, sex: 'male' as const, heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' as const },
}

beforeAll(async () => {
  await (await openTestDatabase()).close()
})
afterEach(async () => {
  await act(async () => notSavedToast.dismiss())
})

const settle = async () => {
  for (let round = 0; round < 3; round += 1) await act(async () => void (await jest.advanceTimersByTimeAsync(200)))
}
const press = async (...testIDs: string[]) => {
  for (const testID of testIDs) {
    await fireEvent.press(await screen.findByTestId(testID))
    await settle()
  }
}

it('the focus page with the picker on top: the agreement goes off at "Save", both close, and there is one toast', async () => {
  const harness = await setUpWeeklyReview({
    onboarding,
    now: new Date(2026, 11, 2, 14, 0),
    seed: async (db) => {
      await createFocusRepository(db).saveFocus({ weekStart: '2026-11-30', pillar: 'activity', action: 'activity.walkAfterLunch', progressDays: 0, dismissedPillars: [] }, { updatedAt: '2026-11-30T10:00:00.000Z', newId: () => 'seed' })
    },
  })
  let turnOff: () => Promise<unknown> = async () => undefined
  const Probe = () => {
    const { recordHealthConsent } = useOnboarding()
    turnOff = () => recordHealthConsent(false, 'en')
    return null
  }
  const view = await renderRouter(
    {
      _layout: () => (
        <harness.Providers>
          <Stack screenOptions={{ headerShown: false }} />
          <Probe />
          <NotSavedToastHost />
        </harness.Providers>
      ),
      index: () => <Text>Home</Text>,
      focus: FocusRoute,
      'focus-picker': FocusPickerRoute,
    },
    { initialUrl: '/' },
  )
  await settle()
  await act(async () => router.push('/focus'))
  await settle()
  await press('focus.detail.changeFocus', 'weeklyReview.focus.otherArea', 'weeklyReview.areaPicker.area.familyFriends', 'weeklyReview.focus.idea0')
  expect(view.getPathname()).toBe('/focus-picker')
  const count = notSavedToast.count()
  await storeHealthDecision(harness.db, { granted: false, recordedAt: '2026-12-02T13:00:00.000Z' })
  await press('weeklyReview.focus.save')
  await act(async () => void (await turnOff()))
  await settle()
  expect(view.getPathname()).toBe('/')
  expect([notSavedToast.current(), notSavedToast.count() - count]).toEqual(['healthOff', 1])
})

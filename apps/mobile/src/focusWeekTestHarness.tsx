// Test helper only: nothing in the app imports this file.
import { router } from 'expo-router'
import { act, screen, within } from 'expo-router/testing-library'
import { eventually, openPhone, press, restartApp, setNow, settle, startApp, type Phone } from './deleteHealthTestHarness'
import { openOnboardingRepository } from './healthConsent'
import { storeHealthDecision } from './healthConsentTestHarness'
import { createSwitchableAuth, type createAccountServer } from './healthEraseTakeOverTestHarness'
import { emptyAnswers, emptyProfile, emptyTobacco, serializeAnswers } from './onboardingAnswers'

// The focus week through the real screens on the real stores (RF-294, RF-295): setup, Home, the focus picker, focus detail
// and the weekly review. Each later day is a restart on the same database.

// December 2026 at 15:00, when only today can be marked. Sundays: 13, 20 and 27. Reviews are on Sunday unless a test changes it.
export const at = (date: number, hour = 15) => new Date(2026, 11, date, hour)
export const dayKey = (date: number) => `2026-12-${date}`

export const setUpOn = async (date: number, { takesFocus }: { takesFocus: boolean }): Promise<Phone> => {
  setNow(at(date))
  const phone = await openPhone()
  await startApp(phone, '/onboarding/welcome')
  await press('onboarding.welcome.continue')
  await press('onboarding.focus.continue')
  await press('onboarding.consent.healthDataCheckbox')
  await press('onboarding.consent.connectHealth')
  await press('onboarding.profile.wheelchair.no')
  await press('onboarding.profile.continue')
  await press('onboarding.tobacco.answer.never')
  await press('onboarding.tobacco.smokeAtHome.no')
  await press('onboarding.tobacco.continue')
  await press('onboarding.alcohol.answer.noOrRarely')
  await press('onboarding.alcohol.continue')
  await press('onboarding.baseline.continue')
  await press('onboarding.checkIn.mood.4')
  await press('onboarding.checkIn.continue')
  await press(takesFocus ? 'onboarding.firstScore.makeFocus' : 'onboarding.firstScore.chooseLater')
  await press('onboarding.rhythm.continue')
  await press('onboarding.save.notNow')
  await eventually(() => screen.getByTestId('home.today'))
  // The setup focus is saved after Home opens.
  await settle()
  return phone
}

export const openHomeOn = async (date: number, hour?: number) => {
  setNow(at(date, hour))
  await act(async () => restartApp())
  await eventually(() => screen.getByTestId('home.today'))
  await settle()
}

export const openDetail = async () => {
  await act(async () => router.push('/focus'))
  await eventually(() => screen.getByTestId('focus.detail.action'))
  await settle()
}

export const goBack = async () => {
  await act(async () => router.back())
  await settle()
}

export const pickIdea = async (index: number) => {
  await press(`weeklyReview.focus.idea${index}`)
  await saveIdea()
}

// The order of the ideas depends on the focus that runs.
export const pickIdeaNamed = async (idea: string) => {
  const ideas = await eventually(() => screen.getAllByTestId(/^weeklyReview\.focus\.idea\d+$/))
  const index = ideas.findIndex((row) => within(row).queryByText(idea, { exact: false }) !== null)
  await press(`weeklyReview.focus.idea${index}`)
  await saveIdea()
}

const saveIdea = async () => {
  await press('weeklyReview.focus.save')
  await settle()
}

// From Home: the focus shows there and on focus detail, "Done today" is there, and the tap counts on both.
export const expectMarkable = async (idea: string, before: string, after: string) => {
  expect(screen.getByTestId('home.focus.action')).toHaveTextContent(idea, { exact: false })
  expect(screen.getByTestId('home.focus.progress')).toHaveTextContent(before)
  await openDetail()
  expect(screen.getByTestId('focus.detail.action')).toHaveTextContent(idea)
  expect(screen.getByTestId('focus.detail.doneToday')).toBeOnTheScreen()
  await press('focus.detail.doneToday')
  await eventually(() => expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent(after))
  await goBack()
  expect(screen.getByTestId('home.focus.progress')).toHaveTextContent(after)
}

export const expectNoFocus = async () => {
  expect(screen.queryByTestId('home.focus.action')).toBeNull()
  expect(screen.getByText('Pick one small step for this week.')).toBeOnTheScreen()
  expect(screen.getByTestId('home.focus.choose')).toBeOnTheScreen()
  await act(async () => router.push('/focus'))
  await settle()
  expect(screen.queryByTestId('focus.detail.action')).toBeNull()
  await goBack()
}

/** A phone of the account with setup finished on Sunday 13 December. */
export const addPhone = async (server: ReturnType<typeof createAccountServer>, focusAction: string | null) => {
  setNow(at(13))
  const phone = await openPhone({ backend: { auth: createSwitchableAuth('user-1'), rpc: server.rpc } })
  await storeHealthDecision(phone.db, { recordedAt: at(13).toISOString() })
  await openOnboardingRepository(phone.db).saveState({
    currentStep: 'save',
    answers: serializeAnswers({
      ...emptyAnswers,
      focusAction,
      alcohol: 'noOrRarely',
      profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74, wheelchair: false },
      tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
      rhythm: { ...emptyAnswers.rhythm, reviewDay: 'sun' },
    }),
    completedAt: at(13).toISOString(),
    updatedAt: at(13).toISOString(),
  })
  return phone
}

export const openOn = async (phone: Phone, date: number) => {
  setNow(at(date))
  await startApp(phone, '/')
  await eventually(() => screen.getByTestId('home.today'))
  await settle()
}

export const syncBoth = async (from: Phone, to: Phone) => {
  await act(async () => {
    await from.sync.syncNow()
    await to.sync.syncNow()
  })
}

// Skips every question, up to the focus step.
export const openReviewFocus = async () => {
  await act(async () => router.push('/weekly-review'))
  for (let steps = 0; steps < 20 && screen.queryByTestId('weeklyReview.focus.save') === null; steps += 1) {
    await eventually(() => screen.getAllByTestId(/^weeklyReview\.(skip|continue|focus\.save)$/))
    if (screen.queryByTestId('weeklyReview.skip')) await press('weeklyReview.skip')
    else if (screen.queryByTestId('weeklyReview.continue')) await press('weeklyReview.continue')
    await settle()
  }
}

// Takes the first idea for next week, and returns its words.
export const saveReview = async () => {
  await openReviewFocus()
  const idea = String(within(await eventually(() => screen.getByTestId('weeklyReview.focus.idea0'))).getAllByText(/[a-z]/)[0]?.props.children)
  await pickIdea(0)
  return idea
}

export const walk = 'A 10-minute walk after dinner'
export const lunchWalk = 'Walk 20 minutes after lunch'

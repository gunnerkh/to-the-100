import { router } from 'expo-router'
import { act, screen, within } from 'expo-router/testing-library'
import { eventually, newId, openPhone, press, restartApp, setNow, settle, startApp, type Phone } from './deleteHealthTestHarness'
import { openOnboardingRepository } from './healthConsent'
import { storeHealthDecision } from './healthConsentTestHarness'
import { createAccountServer, createSwitchableAuth } from './healthEraseTakeOverTestHarness'
import { emptyAnswers, emptyProfile, emptyTobacco, serializeAnswers, type ReviewDay } from './onboardingAnswers'
import { reviewDayEntryFor, usableHistory } from './reviewDays'

// RF-294: the focus week ends on the first review day on or after its start, but the focus shows for up to 10 days. While
// it shows as this week's focus, the person must be able to mark it. The app is the one from deleteHealthTestHarness.tsx:
// setup, the focus picker, Home and focus detail are the real screens on the real stores, and no focus row is made by hand.
// Each later day is a restart on the same database.

jest.mock('expo-secure-store', () => ({}))
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

// Each test walks through setup and restarts the app.
jest.setTimeout(60_000)

// December 2026 at 15:00, when only today can be marked. Sundays: 13 and 20. Reviews are on Sunday unless a test changes it.
const at = (date: number) => new Date(2026, 11, date, 15)
const dayKey = (date: number) => `2026-12-${date}`

const setUpOn = async (date: number, { takesFocus }: { takesFocus: boolean }): Promise<Phone> => {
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

const openHomeOn = async (date: number) => {
  setNow(at(date))
  await act(async () => restartApp())
  await eventually(() => screen.getByTestId('home.today'))
  await settle()
}

const openDetail = async () => {
  await act(async () => router.push('/focus'))
  await eventually(() => screen.getByTestId('focus.detail.action'))
  await settle()
}

const goBack = async () => {
  await act(async () => router.back())
  await settle()
}

const pickIdea = async (index: number) => {
  await press(`weeklyReview.focus.idea${index}`)
  await saveIdea()
}

// The order of the ideas depends on the focus that runs.
const pickIdeaNamed = async (idea: string) => {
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
const expectMarkable = async (idea: string, before: string, after: string) => {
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

const expectNoFocus = async () => {
  expect(screen.queryByTestId('home.focus.action')).toBeNull()
  expect(screen.getByText('Pick one small step for this week.')).toBeOnTheScreen()
  expect(screen.getByTestId('home.focus.choose')).toBeOnTheScreen()
  await act(async () => router.push('/focus'))
  await settle()
  expect(screen.queryByTestId('focus.detail.action')).toBeNull()
  await goBack()
}

/** A phone of the account with setup finished on Sunday 13 December. */
const addPhone = async (server: ReturnType<typeof createAccountServer>, focusAction: string | null) => {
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

const openOn = async (phone: Phone, date: number) => {
  setNow(at(date))
  await startApp(phone, '/')
  await eventually(() => screen.getByTestId('home.today'))
  await settle()
}

const syncBoth = async (from: Phone, to: Phone) => {
  await act(async () => {
    await from.sync.syncNow()
    await to.sync.syncNow()
  })
}

// Skips every question, takes the first idea for next week, and returns its words.
const saveReview = async () => {
  await act(async () => router.push('/weekly-review'))
  for (let steps = 0; steps < 20 && screen.queryByTestId('weeklyReview.focus.save') === null; steps += 1) {
    await eventually(() => screen.getAllByTestId(/^weeklyReview\.(skip|continue|focus\.save)$/))
    if (screen.queryByTestId('weeklyReview.skip')) await press('weeklyReview.skip')
    else if (screen.queryByTestId('weeklyReview.continue')) await press('weeklyReview.continue')
    await settle()
  }
  const idea = String(within(await eventually(() => screen.getByTestId('weeklyReview.focus.idea0'))).getAllByText(/[a-z]/)[0]?.props.children)
  await pickIdea(0)
  return idea
}

const walk = 'A 10-minute walk after dinner'
const lunchWalk = 'Walk 20 minutes after lunch'

describe('RF-294: a focus that shows can be marked', () => {
  describe('1. setup finished with a focus just before or on the review day', () => {
    it.each([
      ['Saturday', 12],
      ['Sunday', 13],
    ])('finished on %s: "Done today" is there on Monday and counts', async (_name, date) => {
      await setUpOn(date, { takesFocus: true })
      await openHomeOn(14)
      await expectMarkable(walk, '0 of 5 days', '1 of 5 days')
    })

    it('finished on Saturday, changed to the steps focus that day: Monday\'s 9,000 steps count too', async () => {
      await setUpOn(12, { takesFocus: true })
      await openDetail()
      await press('focus.detail.changeFocus')
      await pickIdea(0)
      await goBack()
      await openHomeOn(13)
      // Saturday and Sunday count by themselves, so the steps are read.
      expect(screen.getByTestId('home.focus.progress')).toHaveTextContent('2 of 5 days')
      await openHomeOn(14)
      expect(screen.getByTestId('home.focus.progress')).toHaveTextContent('3 of 5 days')
    })
  })

  it('2. the first focus picked on the review day, and that review skipped: "Done today" is there the next day', async () => {
    await setUpOn(14, { takesFocus: false })
    await openHomeOn(20)
    await press('home.focus.choose')
    await pickIdea(0)
    await openHomeOn(21)
    await expectMarkable(walk, '0 of 5 days', '1 of 5 days')
  })

  it.each([
    ['Monday', 21],
    ['Tuesday', 22],
    ['Wednesday', 23],
  ])('3. the review skipped, then "Choose a focus" on %s: the new focus can be marked that day', async (_name, date) => {
    await setUpOn(14, { takesFocus: true })
    await openHomeOn(date)
    // The old focus ended on the review day, so there is nothing to change.
    await press('home.focus.choose')
    await pickIdeaNamed(lunchWalk)
    await expectMarkable(lunchWalk, '0 of 5 days · starts today', '1 of 5 days')
    // Its own week, not the one that is over.
    await openDetail()
    expect(screen.getByTestId('focus.detail.until')).toHaveTextContent('Until Sunday 27 December')
  })

  it('4. a Monday start with the review skipped: marked through Sunday, and from Monday the line to pick a new one', async () => {
    await setUpOn(14, { takesFocus: true })
    await expectMarkable(walk, '0 of 5 days · starts today', '1 of 5 days')
    await openHomeOn(20)
    await expectMarkable(walk, '1 of 5 days', '2 of 5 days')
    await openHomeOn(21)
    await expectNoFocus()
    // The area page offers a new focus in place of the old one.
    await act(async () => router.push('/area/activity'))
    await eventually(() => screen.getByTestId('area.detail.header'))
    await settle()
    expect(screen.queryByTestId('area.detail.nextStep.isFocus')).toBeNull()
  })

  it('5. changed on the review day, and that review skipped: the new focus can be marked the next day', async () => {
    await setUpOn(14, { takesFocus: true })
    await openHomeOn(20)
    await openDetail()
    await press('focus.detail.changeFocus')
    await pickIdea(1)
    await goBack()
    await openHomeOn(21)
    await expectMarkable(lunchWalk, '0 of 5 days', '1 of 5 days')
  })

  it('6. two phones: B shows the day A marked, and after the next review on A only the new focus', async () => {
    const server = createAccountServer()
    const phoneA = await addPhone(server, 'activity.walkAfterDinner')
    const phoneB = await addPhone(server, null)
    await openOn(phoneA, 13)
    await openHomeOn(14)
    await expectMarkable(walk, '0 of 5 days', '1 of 5 days')
    await screen.unmount()
    await syncBoth(phoneA, phoneB)
    await openOn(phoneB, 14)
    expect(screen.getByTestId('home.focus.action')).toHaveTextContent(walk, { exact: false })
    expect(screen.getByTestId('home.focus.progress')).toHaveTextContent('1 of 5 days')
    await screen.unmount()

    await openOn(phoneA, 20)
    const newIdea = await saveReview()
    expect(newIdea).not.toContain(walk)
    await screen.unmount()
    await syncBoth(phoneA, phoneB)
    await openOn(phoneB, 21)
    expect(screen.getByTestId('home.focus.action')).toHaveTextContent(newIdea, { exact: false })
    expect(screen.queryByText(walk, { exact: false })).toBeNull()
    expect(screen.getByTestId('home.focus.progress')).toHaveTextContent(/^0 of \d days · starts today$/)
  })

  // These pass today and must stay so.
  describe('controls', () => {
    it('a Monday start with Sunday reviews: marked on Monday, Wednesday and the review day', async () => {
      await setUpOn(14, { takesFocus: true })
      await expectMarkable(walk, '0 of 5 days · starts today', '1 of 5 days')
      await openHomeOn(16)
      await expectMarkable(walk, '1 of 5 days', '2 of 5 days')
      await openHomeOn(20)
      await expectMarkable(walk, '2 of 5 days', '3 of 5 days')
      await openDetail()
      expect(screen.getByTestId('focus.detail.until')).toHaveTextContent('Until Sunday 20 December')
    })

    // Chosen on Tuesday 15 December. Saturday: the next review is on the 19th. Monday: on the 21st.
    it.each<[string, ReviewDay, number]>([
      ['Until Saturday 19 December', 'sat', 19],
      ['Until Monday 21 December', 'mon', 21],
    ])('a changed review day: marked up to the new one (%s)', async (until, day, reviewDate) => {
      const phone = await setUpOn(14, { takesFocus: true })
      setNow(at(15))
      // As Me → Notifications saves it.
      const history = usableHistory(await phone.sync.reviewDays.load(), dayKey(15), 'sun')
      await phone.sync.reviewDays.change(reviewDayEntryFor(history, dayKey(15), day), { updatedAt: at(15).toISOString(), newId })
      await openHomeOn(reviewDate)
      await expectMarkable(walk, '0 of 5 days', '1 of 5 days')
      await openDetail()
      expect(screen.getByTestId('focus.detail.until')).toHaveTextContent(until)
    })
  })
})

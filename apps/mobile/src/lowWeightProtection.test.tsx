import { act, render, screen, waitFor } from '@testing-library/react-native'
import { AreaDetailScreen } from './components'
import { useCheckIn, useFocusOffer, useOptionalWeeklyReview } from './hooks'
import { emptyProfile } from './onboardingAnswers'
import type { WeeklyReviewStore } from './weeklyReviewStore'
import { setUpWeeklyReview, type WeeklyReviewSetup } from './weeklyReviewTestHarness'

// Compliance 6.3 item 1 (Dr. Fatima, 26 Dec 2026): while health information isn't on, or the saved weights can't be read
// yet, no weight is used and the low-weight protection counts as on. The setup weight here (BMI 28)
// is not low, and Body gets an idea for it.

type Seen = { offer?: ReturnType<typeof useFocusOffer>; checkInStatus?: string; weeklyStatus?: string }

const typedWeight = (kg: number) =>
  `INSERT INTO periodic_answers (id, answer_type, answered_on, value, updated_at) VALUES ('w1', 'weight', '2026-11-27', ${kg}, 't')`

const open = async ({ laterWeightKg, ...setup }: Omit<WeeklyReviewSetup, 'seed'> & { laterWeightKg?: number }) => {
  const { Providers } = await setUpWeeklyReview({
    onboarding: { profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 86 } },
    seed: async (db) => {
      if (laterWeightKg !== undefined) await db.run(typedWeight(laterWeightKg))
    },
    ...setup,
  })
  const seen: Seen = {}
  const Probe = () => {
    seen.offer = useFocusOffer()
    seen.checkInStatus = useCheckIn().status
    seen.weeklyStatus = useOptionalWeeklyReview()?.status
    return null
  }
  await render(
    <Providers>
      <Probe />
      <AreaDetailScreen pillar="body" onOpen={jest.fn()} onBack={jest.fn()} />
    </Providers>,
  )
  await waitFor(() => expect(seen.checkInStatus).toBe('ready'))
  return seen
}

const makeFocus = 'area.detail.nextStep.makeFocus'

const expectProtected = (seen: Seen) => {
  expect(seen.offer?.lowBmi).toBe(true)
  expect(screen.queryByTestId(makeFocus)).toBeNull()
}

afterEach(() => jest.restoreAllMocks())

describe('the low-weight protection when no weight may be read', () => {
  it.each([
    ['off', false],
    ['paused', 'paused'],
    ['not answered', 'neverAnswered'],
  ] as const)('health information %s: on, with a low weight typed later and with none', async (_name, consent) => {
    const later = await open({ consent, laterWeightKg: 52 })
    await waitFor(() => expect(later.weeklyStatus).toBe('ready'))
    expectProtected(later)
    await screen.unmount()
    expectProtected(await open({ consent }))
  })

  it('health information on and the weekly answers failed: on', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    const seen = await open({
      laterWeightKg: 52,
      openWeeklyReview: async () => {
        throw new Error('the weekly review store failed to open')
      },
    })
    await waitFor(() => expect(seen.weeklyStatus).toBe('error'))
    // The page shows its error and no next step card (RF-216).
    expect(await screen.findByTestId('area.detail.partsError')).toBeOnTheScreen()
    expect(screen.queryByText('Nothing to change here right now.')).toBeNull()
    expectProtected(seen)
  })

  it('health information on and the weekly answers still loading: on', async () => {
    const seen = await open({ laterWeightKg: 52, openWeeklyReview: () => new Promise<WeeklyReviewStore>(() => undefined) })
    expect(seen.weeklyStatus).toBe('loading')
    expectProtected(seen)
  })

  it('Body waits for the weekly answers, then shows its idea: never "Nothing to change" first', async () => {
    const harness = await setUpWeeklyReview()
    let finish = () => {}
    const openWeeklyReview = () =>
      new Promise<WeeklyReviewStore>((resolve) => {
        finish = () => resolve(harness.weeklyReviewStore)
      })
    await open({ openWeeklyReview })
    await act(async () => undefined)
    expect(screen.getByTestId('area.detail.state.loading')).toBeOnTheScreen()
    expect(screen.queryByText('Nothing to change here right now.')).toBeNull()
    await act(async () => finish())
    expect(await screen.findByTestId(makeFocus)).toBeOnTheScreen()
    expect(screen.queryByTestId('area.detail.state.loading')).toBeNull()
  })
})

describe('once everything has been read, with health information on', () => {
  it('a low weight typed later: on', async () => {
    const seen = await open({ laterWeightKg: 52 })
    await waitFor(() => expect(seen.weeklyStatus).toBe('ready'))
    expectProtected(seen)
  })

  it('the setup weight alone: off, and Body gets its idea', async () => {
    const seen = await open({})
    await waitFor(() => expect(seen.offer?.lowBmi).toBe(false))
    expect(await screen.findByTestId(makeFocus)).toBeOnTheScreen()
  })

  it('no height or weight known: off', async () => {
    const seen = await open({ onboarding: { profile: { ...emptyProfile, birthYear: 1965, sex: 'male' } } })
    await waitFor(() => expect(seen.weeklyStatus).toBe('ready'))
    await act(async () => undefined)
    expect(seen.offer?.lowBmi).toBe(false)
  })
})

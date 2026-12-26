import { render, waitFor } from '@testing-library/react-native'
import { checkInRecord, setUpCheckIn } from './checkInTestHarness'
import { useCheckIn, type CheckInContextValue } from './hooks'
import { emptyProfile } from './onboardingAnswers'

// The setup weight's date when the time setup finished can't be read: the first check-in day, never today (Dr. Fatima's
// step 1 rulings, 5.7 item 3).

const open = async (completedAt: string, firstDay: string | null) => {
  const { Providers, store } = setUpCheckIn({
    completedAt,
    records: [checkInRecord('2026-11-29', { mood: 3 })],
    onboarding: { profile: { ...emptyProfile, birthYear: 1970, sex: 'male', heightCm: 175, weightKg: 75 } },
  })
  store.firstDay = jest.fn(async () => firstDay)
  const seen: { value: CheckInContextValue | null } = { value: null }
  const Probe = () => {
    seen.value = useCheckIn()
    return null
  }
  await render(
    <Providers>
      <Probe />
    </Providers>,
  )
  await waitFor(() => expect(seen.value?.score.status).toBe('ready'))
  const { setupDay, score } = seen.value!
  const isBodyMeasured = score.status === 'ready' && score.result.pillars.some(({ id, measured }) => id === 'body' && measured)
  return { setupDay, isBodyMeasured, firstDay: store.firstDay }
}

describe('the day of the setup answers on Home', () => {
  it('is the day setup finished, without another read', async () => {
    const { setupDay, isBodyMeasured, firstDay } = await open('2026-11-20T10:00:00.000Z', '2026-01-01')
    expect(setupDay).toBe('2026-11-20')
    expect(isBodyMeasured).toBe(true)
    expect(firstDay).not.toHaveBeenCalled()
  })

  it.each([
    ['recent', '2026-10-01', true],
    ['older than 90 days', '2026-08-01', false],
  ])('is the first check-in day when that time cannot be read: %s', async (_name, first, isMeasured) => {
    expect(await open('not a date', first)).toMatchObject({ setupDay: first, isBodyMeasured: isMeasured })
  })
})

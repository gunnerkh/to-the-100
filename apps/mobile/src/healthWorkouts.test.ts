import type { HealthPlatform, Workout } from '@tothe100/platform-health'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { addDays } from './checkInAnswers'
import { activeMinutesAt, agreementDaysOf, createWorkoutsReader, recordedStrengthAt, strengthWeeksFrom, unlessLate, workoutsWaitMs } from './healthWorkouts'
import { createFakeHealthAdapter } from './onboardingTestHarness'
import { historyFromSetup } from './reviewDays'
import { recordedWorkout, workoutsReadOn } from './workoutsTestHarness'

const now = new Date(2026, 11, 16, 15)
const today = '2026-12-16'
const run = recordedWorkout('2026-12-15', 'running', 30)

const setUp = (platform: HealthPlatform, { isAllowed, workouts = [], floor = { canReadHealth: true, healthImportSince: null } }: { isAllowed?: boolean; workouts?: Workout[]; floor?: HealthImportFloor } = {}) => {
  const phone = { agrees: true }
  // At 02:00 the day before is still going.
  const decisions = [{ decidedAt: new Date(2026, 10, 21, 2).toISOString(), isOn: true }]
  const readWorkouts = jest.fn(async () => workouts)
  const adapter = { ...createFakeHealthAdapter(platform), canReadWorkouts: async () => (platform === 'ios' ? null : (isAllowed ?? true)), readWorkouts }
  const read = createWorkoutsReader({ adapter, gate: (inner) => inner, readFloor: async () => floor, hasHealthConsent: async () => phone.agrees, readHealthDecisions: async () => decisions })
  return { phone, adapter, readWorkouts, read: () => read(now) }
}

describe('reading the workouts: what is known, and what is not (ruling of 2 January 2027, section 1)', () => {
  it.each(['ios', 'android'] as const)('%s, at least one workout: known', async (platform) => {
    const { read, readWorkouts } = setUp(platform, { workouts: [run] })
    expect(await read()).toEqual({ workouts: [run], firstFullDay: '2026-11-17', lastDay: today, agreement: { firstYes: '2026-11-20', pauses: [] } })
    expect(readWorkouts).toHaveBeenCalledWith(expect.anything(), { maxMinutes: 480, since: null })
  })

  it('no workout at all: known on Android with the permission, not on an iPhone', async () => {
    expect(await setUp('android').read()).toMatchObject({ workouts: [] })
    expect(await setUp('ios').read()).toBeNull()
  })

  it('Android without the permission: not known, and the health app is neither read nor is the person asked', async () => {
    const { read, readWorkouts, adapter } = setUp('android', { isAllowed: false, workouts: [run] })
    expect(await read()).toBeNull()
    expect(readWorkouts).not.toHaveBeenCalled()
    expect(adapter.requestPermissions).not.toHaveBeenCalled()
  })

  it('a failed reading, one without the agreement, or one before the delete date is known rejects: never "none"', async () => {
    const failed = setUp('android')
    failed.readWorkouts.mockRejectedValueOnce(new Error('read failed'))
    await expect(failed.read()).rejects.toThrow('read failed')
    const noAgreement = setUp('android')
    noAgreement.phone.agrees = false
    await expect(noAgreement.read()).rejects.toThrow('Health is held back')
    expect(noAgreement.readWorkouts).not.toHaveBeenCalled()
    await expect(setUp('android', { floor: { canReadHealth: false, reason: 'offline' } }).read()).rejects.toThrow('Health is held back')
  })

  it('after "Delete my health information" only the days after it are full, so a week has to pass first', async () => {
    const at = (day: string) => setUp('android', { workouts: [run], floor: { canReadHealth: true, healthImportSince: new Date(`${day}T12:00:00`).toISOString() } }).read()
    const seven = await at('2026-12-08')
    expect(seven).toMatchObject({ firstFullDay: '2026-12-09' })
    expect(activeMinutesAt({ read: seven }, now)).toBe(60)
    expect(activeMinutesAt({ read: await at('2026-12-09') }, now)).toBeNull()
  })
})

describe('calendar days', () => {
  const of = (...workouts: Workout[]) => ({ read: workoutsReadOn(today, workouts) })

  it('at 02:00 the day before is over for workouts, as for steps', () => {
    const at2 = new Date(2026, 11, 16, 2)
    // 15 December is still the check-in day, and its workout counts; the one of 16 December waits.
    expect(activeMinutesAt(of(run, recordedWorkout(today, 'walking', 10)), at2)).toBe(60)
    // The review week of 9 to 15 December, all of it, and nothing of 8 December.
    const strength = [8, 9, 15, 16].map((day) => recordedWorkout(`2026-12-${String(day).padStart(2, '0')}`, 'strength', 30))
    expect(recordedStrengthAt(of(...strength), at2)('2026-12-15')).toBe(2)
    expect(recordedStrengthAt(of(...strength), at2)('2026-12-08')).toBe(1)
  })

  it('on the review day, today counts as far as it has gone', () => {
    expect(recordedStrengthAt(of(recordedWorkout(today, 'strength', 30)), now)(today)).toBe(1)
  })

  it('midnight passes before the next reading: the day of the reading is still the one that waits', () => {
    const afterMidnight = new Date(2026, 11, 17, 0, 10)
    expect(activeMinutesAt(of(run, recordedWorkout(today, 'walking', 10)), afterMidnight)).toBe(60)
  })

  it('a week that was not read to its first day is not known, and neither is any without a reading', () => {
    const strength = recordedWorkout('2026-11-20', 'strength', 30)
    expect(recordedStrengthAt(of(strength), now)('2026-11-23')).toBe(1)
    expect(recordedStrengthAt(of(strength), now)('2026-11-22')).toBeNull()
    expect(recordedStrengthAt({ read: null }, now)(addDays(today, -3))).toBeNull()
    expect(activeMinutesAt({ read: null }, now)).toBeNull()
  })
})

it('a slow reading is late, not lost', async () => {
  jest.useFakeTimers()
  try {
    let finish = (_value: string) => undefined as void
    const slow = new Promise<string>((resolve) => void (finish = resolve))
    const result = unlessLate(slow)
    jest.advanceTimersByTime(workoutsWaitMs)
    expect(await result).toBe('late')
    finish('workouts')
    expect(await slow).toBe('workouts')
    expect(await unlessLate(Promise.resolve('workouts'))).toBe('workouts')
    expect(jest.getTimerCount()).toBe(0)
  } finally {
    jest.useRealTimers()
  }
})

describe('the days health information was on', () => {
  const at = (month: number, day: number, isOn: boolean) => ({ decidedAt: new Date(2027, month - 1, day, 8).toISOString(), isOn })

  it('a pause goes from a "no" to the next "yes"; a second "no" or "yes" changes nothing', () => {
    expect(agreementDaysOf([at(1, 2, false), at(1, 6, true), at(1, 8, true), at(2, 1, false), at(2, 3, false), at(2, 24, true), at(3, 1, true), at(3, 10, false)])).toEqual({
      firstYes: '2027-01-06',
      pauses: [
        { from: '2027-02-01', until: '2027-02-24' },
        { from: '2027-03-10', until: null },
      ],
    })
  })

  it.each([
    ['"no", then "yes"', [at(2, 7, false), { decidedAt: new Date(2027, 1, 7, 20).toISOString(), isOn: true }], true],
    ['"yes", then "no"', [at(2, 1, false), at(2, 7, true), { decidedAt: new Date(2027, 1, 7, 20).toISOString(), isOn: false }], false],
    ['"no" at 03:00 that night, still the same check-in day', [{ decidedAt: new Date(2027, 1, 8, 3).toISOString(), isOn: false }], false],
    ['"no" at 05:00, the next check-in day', [{ decidedAt: new Date(2027, 1, 8, 5).toISOString(), isOn: false }], true],
  ])('on a review day the later answer counts: %s', (_, decisions, counts) => {
    const agreement = agreementDaysOf([at(1, 6, true), ...decisions])
    expect(strengthWeeksFrom({ setupDay: '2027-01-06', agreement, reviewDays: historyFromSetup('sun') })!('2027-02-07')).toBe(counts)
  })

  it('without a "yes" nothing is known', () => {
    expect(agreementDaysOf([])).toBeNull()
    expect(agreementDaysOf([at(1, 2, false)])).toBeNull()
  })
})

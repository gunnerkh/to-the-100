import { act, renderHook } from '@testing-library/react-native'
import { useState } from 'react'
import type { HealthAgreementDays, WorkoutsRead } from './healthWorkouts'
import { useCurrentAgreement } from './hooks/useCurrentAgreement'
import { recordedWorkout, workoutsReadOn } from './workoutsTestHarness'

// The agreement days of the workouts in memory stay current (scoring spec 6.4). Each read of them answers when the test says.

const day = '2027-02-28'
const before: HealthAgreementDays = { firstYes: '2026-12-01', pauses: [] }
const after: HealthAgreementDays = { firstYes: '2026-12-01', pauses: [{ from: '2027-02-01', until: '2027-02-24' }] }
const readingWith = (minutes: number): WorkoutsRead => ({ ...workoutsReadOn(day, [recordedWorkout(day, 'strength', minutes)]), agreement: before })

const setUp = async (first: WorkoutsRead) => {
  const answers: ((agreement: HealthAgreementDays) => void)[] = []
  const source = { read: () => new Promise<HealthAgreementDays>((resolve) => answers.push(resolve)), onChange: () => () => undefined }
  const { result } = await renderHook(() => {
    const [read, setRead] = useState<WorkoutsRead | null>(first)
    useCurrentAgreement(source, read, setRead)
    return { read, setRead }
  })
  return { result, answers }
}

it('a late answer changes only the agreement days', async () => {
  const first = readingWith(30)
  const { result, answers } = await setUp(first)
  await act(async () => answers[0]!(after))
  expect(result.current.read).toEqual({ ...first, agreement: after })
})

it('a newer reading that is not on the screen yet is not replaced by the older one, and gets its own answer', async () => {
  const { result, answers } = await setUp(readingWith(30))
  const newer = readingWith(45)
  await act(async () => {
    // Both before the next render.
    result.current.setRead(newer)
    answers[0]!(after)
    await Promise.resolve()
  })
  expect(result.current.read).toEqual(newer)
  await act(async () => answers.at(-1)!(after))
  expect(answers).toHaveLength(3)
  expect(result.current.read).toEqual({ ...newer, agreement: after })
})

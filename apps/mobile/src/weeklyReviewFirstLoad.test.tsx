import { act, renderHook } from '@testing-library/react-native'
import { eraseHealthData } from '@tothe100/platform-storage'
import { areasNow, setUpAreasToAdd, type AreasToAddSetup } from './areasToAddTestHarness'
import { useOnboarding, useWeeklyReview } from './hooks'
import { emptyBaseline } from './onboardingAnswers'

// A change from another phone during the weekly review's first load, before `useExternalReload` listens. On the app's own
// store and tables.

const day = '2026-12-01'

type App = Awaited<ReturnType<typeof setUpAreasToAdd>>

const settle = async () => {
  for (let tick = 0; tick < 10; tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
}

// `holdsFirstLoad`: the first load waits after it read everything, until `release`.
const start = async ({ onboarding, holdsFirstLoad = false }: Pick<AreasToAddSetup, 'onboarding'> & { holdsFirstLoad?: boolean } = {}, prepare: (app: App) => void = () => undefined) => {
  const app = await setUpAreasToAdd({ onboarding })
  await app.healthWeights.settleReading(
    { weights: [{ day, kg: 71 }], fromDay: '2026-11-20', toDay: '2026-12-02', isAllowed: true },
    { today: '2026-12-02', arePastDaysSaved: true, updatedAt: areasNow.toISOString(), newId: () => 'weight' },
  )
  let release = () => undefined as void
  const gate = holdsFirstLoad ? new Promise<void>((resolve) => void (release = resolve)) : null
  const { load } = app.weekly
  const loads = jest.spyOn(app.weekly, 'load').mockImplementation(async (today) => {
    const isFirst = loads.mock.calls.length === 1
    const snapshot = await load(today)
    if (isFirst) await gate
    return snapshot
  })
  prepare(app)
  // The health-app weights at every render.
  const shown: number[] = []
  const { result, unmount } = await renderHook(
    () => {
      const review = useWeeklyReview()
      const { recordHealthConsent } = useOnboarding()
      shown.push(review.data.healthWeights.length)
      return { ...review, recordHealthConsent }
    },
    { wrapper: app.Providers },
  )
  await settle()
  return { app, loads, result, shown, unmount, release: () => release() }
}

it('a weight deleted after the first load read it, and before that load ends: it is never shown', async () => {
  const { app, result, shown, release } = await start({ holdsFirstLoad: true })
  expect(result.current.status).toBe('loading')
  await act(async () => void (await app.healthWeight.deleteWeight(day)))
  release()
  await settle()
  expect(result.current).toMatchObject({ status: 'ready', data: { healthWeights: [], deletedHealthWeightDays: [day] } })
  expect(Math.max(...shown)).toBe(0)
})

it('all health information deleted after the first load read it: nothing of it is shown', async () => {
  let tellErased = () => undefined as void
  const { app, result, shown, release } = await start({ holdsFirstLoad: true }, ({ weekly }) => {
    weekly.onHealthErased = (listener) => {
      tellErased = listener
      return () => undefined
    }
  })
  await act(async () => {
    await eraseHealthData(app.db, { at: areasNow.toISOString(), serverErasePending: false })
    tellErased()
  })
  release()
  await settle()
  expect(result.current).toMatchObject({ status: 'ready', data: { healthWeights: [] } })
  expect(Math.max(...shown)).toBe(0)
})

it('a weight deleted when the first load has just ended, before React shows it: it is gone', async () => {
  const { app, result, release } = await start({ holdsFirstLoad: true })
  await act(async () => {
    release()
    await new Promise((resolve) => setTimeout(resolve, 20))
    await app.healthWeight.deleteWeight(day)
  })
  await settle()
  expect(result.current).toMatchObject({ status: 'ready', data: { healthWeights: [] } })
})

it('its own first writes, heard as a change too, do not make it read without end', async () => {
  const listeners = new Set<() => void>()
  const { result, loads, unmount } = await start({ onboarding: { focusPillar: 'activity', focusAction: 'activity.walkAfterDinner', baseline: { ...emptyBaseline, strengthDays: '0' } } }, ({ weekly }) => {
    const { saveState, saveWeeklyAnswers } = weekly
    const notify = () => listeners.forEach((listener) => listener())
    weekly.onExternalChange = (listener) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    }
    weekly.saveState = async (...values) => saveState(...values).then(notify)
    weekly.saveWeeklyAnswers = async (...values) => saveWeeklyAnswers(...values).then(notify)
  })
  expect(result.current.status).toBe('ready')
  expect(result.current.data).toMatchObject({ weeks: [{ strengthDays: 0 }], state: { onboardingStrengthWritten: true, onboardingFocusWritten: true } })
  expect(loads.mock.calls.length).toBeLessThanOrEqual(4)
  await unmount()
  expect(listeners.size).toBe(0)
})

// Both loads share the note that a change was heard: an old load that read again would clear it before the new one looks.
it.each([
  { write: 'strength answer', onboarding: { baseline: { ...emptyBaseline, strengthDays: '0' } }, isWritten: { onboardingStrengthWritten: true, onboardingFocusWritten: false } },
  { write: 'focus', onboarding: { focusPillar: 'activity', focusAction: 'activity.walkAfterDinner' }, isWritten: { onboardingStrengthWritten: false, onboardingFocusWritten: true } },
] as const)('an old load that goes on after its first $write write does not hide a change the new load heard', async ({ onboarding, isWritten }) => {
  let releaseOldWrite = () => undefined as void
  let releaseNewRead = () => undefined as void
  const oldWrite = new Promise<void>((resolve) => void (releaseOldWrite = resolve))
  const newRead = new Promise<void>((resolve) => void (releaseNewRead = resolve))
  let reads = 0
  const { app, loads, result, shown } = await start({ onboarding }, ({ weekly }) => {
    const { load, saveState } = weekly
    // Stored, so the new load has nothing to write and reads once.
    weekly.saveState = async (...values) => {
      await saveState(...values)
      await oldWrite
    }
    weekly.load = async (today) => {
      reads += 1
      const isNewLoad = reads === 2
      const snapshot = await load(today)
      if (isNewLoad) await newRead
      return snapshot
    }
  })
  expect(loads).toHaveBeenCalledTimes(1)
  // The health agreement changed: the answers load again.
  await act(async () => void (await result.current.recordHealthConsent(false, 'en')))
  await settle()
  expect(loads).toHaveBeenCalledTimes(2)
  await act(async () => void (await app.healthWeight.deleteWeight(day)))
  releaseOldWrite()
  await settle()
  expect(result.current.status).toBe('loading')
  releaseNewRead()
  await settle()
  expect(result.current).toMatchObject({ status: 'ready', data: { healthWeights: [], deletedHealthWeightDays: [day], state: isWritten } })
  expect(Math.max(...shown)).toBe(0)
})

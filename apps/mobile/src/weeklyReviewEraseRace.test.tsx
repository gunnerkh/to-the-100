import {
  createFocusRepository,
  createHealthWeightRepository,
  createPeriodicAnswersRepository,
  createWeeklyAnswersRepository,
  createWeeklyReviewStateRepository,
  eraseHealthData,
  readHealthEraseCount,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import { renderHook, waitFor } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { WeeklyReviewProvider } from './components'
import { useWeeklyReview } from './hooks'
import { noWeeklyReviewSafeguards } from './noSafeguardsTestHarness'
import { emptyAnswers, serializeAnswers } from './onboardingAnswers'
import { createFakeServices, createMemoryRepository, OnboardingTestProviders, storeMemoryHealthDecision } from './onboardingTestHarness'
import { openAgreedDatabase } from './healthConsentTestHarness'
import { createWeeklyReviewStore, type WeeklyReviewStore } from './weeklyReviewStore'

// RF-101: the two windows left after #292 in which the weekly review's first load could write the onboarding focus
// ("Make it my focus", RF-33) back after "Delete my health information". Real repositories and the real erase on an
// in-memory SQLite. The onboarding answers stay as they were before the erase: the load still holds them, as it does
// until the onboarding provider has read them again.

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

// Sunday 29 November 2026, onboarding finished that morning with "Make it my focus": the first load writes the focus.
const now = new Date(2026, 10, 29, 15, 0)
const erasedAt = now.toISOString()

type Erase = {
  // The erase's transaction (and VACUUM), as eraseHealthData runs it.
  commit: () => Promise<void>
  // Then sync's onHealthErased listeners (appSync.ts runs them after the erase returned).
  tellListeners: () => void
}

type Race = {
  // Called by `openStore` before the store reads its erase count (in the app, `openAppSync()` and opening the database).
  beforeOpen?: (erase: Erase) => Promise<void>
  // Called by `openStore` with the store the app would return; returns the store the hook gets.
  open: (store: WeeklyReviewStore, erase: Erase) => Promise<WeeklyReviewStore>
}

const setUp = async ({ beforeOpen, open }: Race) => {
  const db = await openAgreedDatabase()
  const onboarding = createMemoryRepository({
    currentStep: 'save',
    answers: serializeAnswers({ ...emptyAnswers, alcohol: 'yes', focusPillar: 'activity', focusAction: 'activity.walkAfterDinner' }),
    completedAt: new Date(2026, 10, 29, 10, 0).toISOString(),
    updatedAt: 't',
  })
  storeMemoryHealthDecision(onboarding, true)
  const services = createFakeServices({ now: () => now })
  // Stands in for sync's onHealthErased: the listeners run after the erase committed, as in appSync.ts.
  const erasedListeners = new Set<() => void>()
  const onHealthErased = (listener: () => void) => {
    erasedListeners.add(listener)
    return () => {
      erasedListeners.delete(listener)
    }
  }
  const erase: Erase = {
    commit: () => eraseHealthData(db, { at: erasedAt, serverErasePending: false }),
    tellListeners: () => erasedListeners.forEach((listener) => listener()),
  }
  let ids = 0
  // As openAppWeeklyReviewStore: the erase count is read before the store is returned.
  const openStore = async () => {
    await beforeOpen?.(erase)
    return open(
      createWeeklyReviewStore(
        {
          weeklyAnswers: createWeeklyAnswersRepository(db),
          periodicAnswers: createPeriodicAnswersRepository(db),
          healthWeights: createHealthWeightRepository(db),
          focus: createFocusRepository(db),
          state: createWeeklyReviewStateRepository(db),
        },
        { ...noWeeklyReviewSafeguards, now: () => now, newId: () => `w-${(ids += 1)}`, onHealthErased, healthEraseCount: await readHealthEraseCount(db) },
      ),
      erase,
    )
  }
  // As openAppOnboardingStore: the onboarding store reads the erase count before the answers.
  const wrapper = ({ children }: { children: ReactNode }) => (
    <OnboardingTestProviders repository={onboarding} services={services} readHealthEraseCount={() => readHealthEraseCount(db)}>
      <WeeklyReviewProvider openStore={openStore}>{children}</WeeklyReviewProvider>
    </OnboardingTestProviders>
  )
  const hook = await renderHook(() => useWeeklyReview(), { wrapper })
  return { db, hook }
}

const storedFocus = (db: SqlDatabase) => createFocusRepository(db).listFocus('2026-01-01', '2027-12-31')
const storedReviewState = async (db: SqlDatabase) =>
  (await db.getFirst<{ value: string }>("SELECT value FROM weekly_review_state WHERE key = 'review'"))?.value ?? null

describe('RF-101: the weekly review\'s first load and "Delete my health information"', () => {
  it('the control: with no erase, the first load writes the onboarding focus', async () => {
    const { db, hook } = await setUp({ open: async (store) => store })
    await waitFor(() => expect(hook.result.current.status).toBe('ready'))
    expect(await storedFocus(db)).toMatchObject([{ pillar: 'activity', action: 'activity.walkAfterDinner' }])
  })

  // Window (a): the write passed mayWrite(), then an erase committed before the write ran, and the erase's listeners
  // fire only after the write. The write must see the erase in its own transaction and do nothing.
  it('(a) a write that passed the check lands after an erase that committed in the same moment: nothing is written', async () => {
    let focusWrites = 0
    const { db, hook } = await setUp({
      open: async (store, erase) => ({
        ...store,
        saveFocus: async (focus, guard) => {
          focusWrites += 1
          await erase.commit()
          await store.saveFocus(focus, guard)
          erase.tellListeners()
        },
      }),
    })
    await waitFor(() => expect(hook.result.current.status).toBe('ready'))
    expect(focusWrites).toBe(1)
    expect(await storedFocus(db)).toEqual([])
    expect(await storedReviewState(db)).toBeNull()
    expect(hook.result.current.data.focus).toEqual([])
  })

  // Window (b): the erase finished, listeners and all, while the store was still opening, before the load listened.
  it('(b) an erase that finishes while the store is opening: the load writes nothing back', async () => {
    const { db, hook } = await setUp({
      open: async (store, erase) => {
        await erase.commit()
        erase.tellListeners()
        return store
      },
    })
    await waitFor(() => expect(hook.result.current.status).toBe('ready'))
    expect(await storedFocus(db)).toEqual([])
    expect(await storedReviewState(db)).toBeNull()
    expect(hook.result.current.data.focus).toEqual([])
  })

  // Window (c): the onboarding answers were read, then an erase committed (during `openAppSync()`, say) before the
  // weekly review store read its own erase count. The store's count is then current, so it cannot be the guard: the
  // count read with the answers is.
  it('(c) an erase after the onboarding answers load but before the store opens: the load writes nothing back', async () => {
    const { db, hook } = await setUp({
      beforeOpen: async (erase) => {
        await erase.commit()
        erase.tellListeners()
      },
      open: async (store) => store,
    })
    await waitFor(() => expect(hook.result.current.status).toBe('ready'))
    expect(await storedFocus(db)).toEqual([])
    expect(await storedReviewState(db)).toBeNull()
    expect(hook.result.current.data.focus).toEqual([])
  })
})

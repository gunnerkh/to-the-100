import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { en } from '@tothe100/core-i18n'
import { createFocusRepository, createWeeklyAnswersRepository } from '@tothe100/platform-storage'
import type { ReactNode } from 'react'
import { AreaDetailScreen, FocusPickerScreen, HomeScreen } from './components'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { setUpWeeklyReview } from './weeklyReviewTestHarness'

// The review of Sunday 29 November was saved without a focus for next week. A focus picked later that day is for next week.

const goodThing = 'mood.goodThing'
const sunday = new Date(2026, 10, 29, 15, 0)
type Row = readonly [weekStart: string, action: string, countsFrom?: string | null]
const thisWeek: Row = ['2026-11-23', goodThing, null]

const open = async (view: ReactNode, now: Date, focus: readonly Row[], isReviewed = true) => {
  const harness = await setUpWeeklyReview({
    now,
    onboarding: {
      tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
      alcohol: 'noOrRarely',
      profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
      baseline: { ...emptyBaseline, closePeople: '3-5' },
    },
    seed: async (db) => {
      for (const [weekStart, action, countsFrom] of focus) {
        await createFocusRepository(db).saveFocus(
          { weekStart, pillar: action.split('.')[0] ?? '', action, progressDays: 0, dismissedPillars: [], countsFrom: countsFrom ?? null },
          { updatedAt: 't', newId: () => `focus-${weekStart}` },
        )
      }
      if (isReviewed) await createWeeklyAnswersRepository(db).markCompleted('2026-11-23', '2026-11-29T14:00:00.000Z', { updatedAt: 't', newId: () => 'week' })
    },
  })
  await render(<harness.Providers>{view}</harness.Providers>)
  const rows = async (): Promise<Row[]> =>
    (await harness.repositories.focus.listFocus('2026-11-01', '2026-12-31')).map(({ weekStart, action, countsFrom }) => [weekStart, action, countsFrom ?? null] as const).sort()
  return { ...harness, rows }
}

const pickFamilyIdea = async () => {
  await fireEvent.press(await screen.findByTestId('weeklyReview.focus.otherArea'))
  await fireEvent.press(await screen.findByTestId('weeklyReview.areaPicker.area.familyFriends'))
  await fireEvent.press(await screen.findByTestId('weeklyReview.focus.idea0'))
  await fireEvent.press(screen.getByTestId('weeklyReview.focus.save'))
}
const call = 'familyFriends.callSomeone'
const home = <HomeScreen onOpen={jest.fn()} />

describe('a focus picked after the review was saved without one', () => {
  it.each([
    ['choose', en.weeklyReview.focus.title, [thisWeek]],
    ['change', en.weeklyReview.focus.changeTitleNext, [thisWeek]],
    ['choose', en.weeklyReview.focus.title, []],
  ] as const)('"%s" saves it for next week and leaves this week as it is (%s)', async (mode, title, before) => {
    const onClose = jest.fn()
    const { rows } = await open(<FocusPickerScreen mode={mode} onClose={onClose} />, sunday, before)
    expect(await screen.findByText(title)).toBeOnTheScreen()
    expect(screen.queryAllByText(en.weeklyReview.focus.changeHelperTomorrow)).toHaveLength(mode === 'change' ? 1 : 0)
    await pickFamilyIdea()
    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true))
    expect(await rows()).toEqual([...before, ['2026-11-30', call, null]])
  })

  it('"Make it my focus" does the same, without asking about this week\'s focus', async () => {
    const { rows } = await open(<AreaDetailScreen pillar="familyFriends" onBack={jest.fn()} onOpen={jest.fn()} />, sunday, [thisWeek])
    await fireEvent.press(await screen.findByTestId('area.detail.nextStep.makeFocus'))
    expect(await screen.findByTestId('home.toast.focusSaved')).toHaveTextContent(/Next week's focus: /)
    expect(await rows()).toEqual([thisWeek, ['2026-11-30', expect.stringMatching(/^familyFriends\./), null]])
  })

  it('before the review is saved, a pick still changes this week', async () => {
    const onClose = jest.fn()
    const { rows } = await open(<FocusPickerScreen mode="change" onClose={onClose} />, sunday, [thisWeek], false)
    await pickFamilyIdea()
    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true))
    expect(await rows()).toEqual([['2026-11-23', call, '2026-11-29']])
  })

  it('Home says "Starts tomorrow", and the focus runs until the next review day', async () => {
    const saved: Row[] = [thisWeek, ['2026-11-30', call]]
    await open(home, sunday, saved)
    expect(await screen.findByText(en.home.focus.startsTomorrow)).toBeOnTheScreen()
    await screen.unmount()
    // Day 4 after the review, day 5, and the next review day.
    for (const day of [3, 4, 6]) {
      await open(home, new Date(2026, 11, day, 15, 0), saved)
      expect(await screen.findByTestId('home.focus.action')).toHaveTextContent(en.focusIdea.familyFriends.callSomeone)
      await screen.unmount()
    }
  })
})

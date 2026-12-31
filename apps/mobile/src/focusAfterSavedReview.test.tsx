import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { en } from '@tothe100/core-i18n'
import { createFocusDaysRepository, createFocusRepository, createWeeklyAnswersRepository } from '@tothe100/platform-storage'
import type { ReactNode } from 'react'
import { AreaDetailScreen, FocusDetailScreen, FocusPickerScreen, HomeScreen } from './components'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { setUpWeeklyReview } from './weeklyReviewTestHarness'

// The review of Sunday 29 November was saved without a focus for next week. A focus picked later that day is for next week.

const goodThing = 'mood.goodThing'
const sunday = new Date(2026, 10, 29, 15, 0)
type Row = readonly [weekStart: string, action: string, countsFrom?: string | null]
const thisWeek: Row = ['2026-11-23', goodThing, null]

const open = async (view: ReactNode, now: Date, focus: readonly Row[], isReviewed = true, counted: readonly string[] = []) => {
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
      const days = counted.map((day) => ({ weekStart: '2026-11-23', day, action: goodThing, source: 'tap' as const, markedOn: '2026-11-29' }))
      await createFocusDaysRepository(db).insertFocusDays(days, { updatedAt: 't', newId: () => 'day' })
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
    ['change', en.weeklyReview.focus.title, [thisWeek]],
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

  it('"Change focus" keeps the rules of a change: no "Keep", and nothing ticked saves nothing', async () => {
    const onClose = jest.fn()
    const { rows } = await open(<FocusPickerScreen mode="change" onClose={onClose} />, sunday, [thisWeek])
    await fireEvent.press(await screen.findByTestId('weeklyReview.focus.save'))
    await waitFor(() => expect(onClose).toHaveBeenCalledWith(false))
    expect(screen.queryByTestId('weeklyReview.focus.keep')).toBeNull()
    expect(await rows()).toEqual([thisWeek])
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

describe('the focus page on review day, in the morning', () => {
  const buttons = ['doneToday', 'undoToday', 'doneYesterday', 'undoYesterday']
  const morning = new Date(2026, 10, 29, 10, 0)
  const next: Row = ['2026-11-30', call]
  it.each<[string, Row[], boolean, string[], string[]]>([
    ['not saved, nothing counted', [thisWeek], false, [], ['doneToday', 'doneYesterday']],
    ['not saved, today counted', [thisWeek], false, ['2026-11-29'], ['undoToday', 'doneYesterday']],
    ['not saved, yesterday counted', [thisWeek], false, ['2026-11-28'], ['doneToday', 'undoYesterday']],
    ['saved without a next focus, nothing counted', [thisWeek], true, [], []],
    ['saved without a next focus, today counted', [thisWeek], true, ['2026-11-29'], []],
    ['saved without a next focus, yesterday counted', [thisWeek], true, ['2026-11-28'], []],
    ['saved with a next focus', [thisWeek, next], true, [], []],
  ])('review %s: the buttons for a day', async (_name, focus, isReviewed, counted, shown) => {
    await open(<FocusDetailScreen onBack={jest.fn()} onChange={jest.fn()} onChoose={jest.fn()} onClose={jest.fn()} />, morning, focus, isReviewed, counted)
    await screen.findByTestId('focus.detail.changeFocus')
    // The page still shows this week's focus and its count, unless next week's is there.
    expect(screen.getByTestId('focus.detail.progress')).toHaveTextContent(focus.length > 1 ? 'Starts tomorrow' : `${counted.length} of 5 days`)
    expect(buttons.filter((button) => screen.queryByTestId(`focus.detail.${button}`))).toEqual(buttons.filter((button) => shown.includes(button)))
  })
})

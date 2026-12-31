import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { en } from '@tothe100/core-i18n'
import { createFocusRepository, createFoodDayRepository, createWeeklyAnswersRepository, type SqlDatabase } from '@tothe100/platform-storage'
import { NavigationContext } from 'expo-router/react-navigation'
import type { ContextType, ReactNode } from 'react'
import { AccessibilityInfo, Platform } from 'react-native'
import { addDays } from './checkInAnswers'
import { checkInRecord } from './checkInTestHarness'
import { AreaDetailScreen, FocusDetailScreen, FocusPickerScreen, HomeScreen, WeeklyReviewScreen } from './components'
import { alcoholCaution, focusLibrary, type FocusIdea } from './consts'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import type { DrinkDaysAnswer } from './sync'
import { setUpWeeklyReview, type WeeklyReviewSetup } from './weeklyReviewTestHarness'

// RF-267 (Dr. Fatima and Halimat, 31 Dec 2026): "An alcohol-free day" with another phone on the account. Showing and saving
// it follow one rule: a full sync has finished since the app was opened.

// The test renderer has no native views, so here findNodeHandle answers with the view's test ID or its text.
jest.mock('react-native', () =>
  Object.setPrototypeOf(
    { findNodeHandle: (view: { props?: { testID?: string; children?: unknown } } | null) => view?.props?.testID ?? view?.props?.children ?? null },
    jest.requireActual('react-native'),
  ),
)

const freeDay = 'An alcohol-free day'
const smallerGlass = 'Choose a smaller glass'
const freeDayId = alcoholCaution.freeDayIdeaId
const message = "That didn't go through. Check your internet connection, then try again."

const createDrinkDays = (first: DrinkDaysAnswer) => {
  const listeners = new Set<() => void>()
  const state: { answer: DrinkDaysAnswer; hold: Promise<void> | null } = { answer: first, hold: null }
  return {
    read: async () => {
      await state.hold
      return state.answer
    },
    /** The next reads wait until the returned function is called. */
    hold: () => {
      let release: () => void = () => undefined
      state.hold = new Promise((resolve) => {
        release = resolve
      })
      return () =>
        act(async () => {
          state.hold = null
          release()
        })
    },
    onChanged: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    /** What sync says from now on, without telling the screens: they hear it a moment later. */
    becomes: (answer: DrinkDaysAnswer) => {
      state.answer = answer
    },
    tell: () => act(async () => listeners.forEach((listener) => listener())),
  }
}

const wednesday = new Date(2026, 11, 2, 14, 0)
const today = '2026-12-02'
const known: WeeklyReviewSetup['onboarding'] = {
  tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
  alcohol: 'yes',
  drinking: { days: '2', usual: '2', most: '3' },
  profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
  baseline: { ...emptyBaseline, closePeople: '3-5' },
}
// Drinks on five of the seven days.
const fiveDrinkDays = [3, 3, 0, 3, 0, 3, 3]

const focusOf = (action: string, weekStart = '2026-11-30') => async (db: SqlDatabase) => {
  await createFocusRepository(db).saveFocus({ weekStart, pillar: action.split('.')[0] ?? '', action, progressDays: 0, dismissedPillars: [] }, { updatedAt: 't', newId: () => 'focus-1' })
}

const open = async (view: ReactNode, first: DrinkDaysAnswer, { now = wednesday, lastDay = today, ...setup }: WeeklyReviewSetup & { lastDay?: string } = {}) => {
  const drinkDays = createDrinkDays(first)
  const harness = await setUpWeeklyReview({
    now,
    onboarding: known,
    records: fiveDrinkDays.map((drinks, index) => checkInRecord(addDays(lastDay, index - fiveDrinkDays.length + 1), { drinks })),
    drinkDays,
    ...setup,
  })
  await render(<harness.Providers>{view}</harness.Providers>)
  const sync = async (answer: DrinkDaysAnswer) => {
    drinkDays.becomes(answer)
    await drinkDays.tell()
  }
  /** The other phone's beer on a day with "None" is here, so six of the seven days had drinks. */
  const ruleOut = async () => {
    await createFoodDayRepository(harness.db).addLog(addDays(lastDay, -4), { goodGroups: [], limitGroups: [], alcoholGrams: 13, source: 'photo' }, { updatedAt: 't', newId: () => 'beer' })
    await sync('known')
  }
  /** The other phone's review of this week comes in: from now on a new focus is for next week. */
  const reviewFromOtherPhone = async () => {
    await createWeeklyAnswersRepository(harness.db).markCompleted('2026-11-23', '2026-11-29T14:00:00.000Z', { updatedAt: 't', newId: () => 'week-1' })
    await act(async () => harness.pullFromOtherPhone())
  }
  const saved = async () => (await harness.repositories.focus.listFocus('2026-11-01', '2026-12-31')).map(({ action }) => action)
  return { ...harness, drinkDays, sync, ruleOut, reviewFromOtherPhone, saved }
}

const inFront = (isFocused: boolean, view: ReactNode) => (
  <NavigationContext.Provider value={{ isFocused: () => isFocused, addListener: () => () => undefined } as unknown as ContextType<typeof NavigationContext>}>
    {view}
  </NavigationContext.Provider>
)

const area = <AreaDetailScreen pillar="alcohol" onOpen={jest.fn()} onBack={jest.fn()} />
const makeFocus = () => screen.getByTestId('area.detail.nextStep.makeFocus')
const expectIdea = async (idea: string) => {
  await waitFor(() => expect(makeFocus().props.accessibilityLabel).toBe(`Make it my focus: ${idea}`))
}

let clock: jest.SpyInstance
let elapsed = 0
const wait = (milliseconds: number) => {
  elapsed += milliseconds
}
let focus: jest.SpyInstance
let announce: jest.SpyInstance
beforeEach(() => {
  elapsed = 0
  const realNow = Date.now
  clock = jest.spyOn(Date, 'now').mockImplementation(() => realNow() + elapsed)
  focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
})
afterEach(() => {
  clock.mockRestore()
  focus.mockRestore()
  announce.mockRestore()
})

describe('the Alcohol page', () => {
  it('opened before the sync finished: the next idea at once, with nothing about why; the idea comes only when the page opens again', async () => {
    const { sync, Providers } = await open(area, 'notYet')
    await expectIdea(smallerGlass)
    expect(screen.queryByText(message)).toBeNull()
    await sync('known')
    await expectIdea(smallerGlass)
    await screen.rerender(<Providers>{null}</Providers>)
    await screen.rerender(<Providers>{area}</Providers>)
    await expectIdea(freeDay)
    expect(focus).not.toHaveBeenCalled()
  })

  it('back from another app: the idea stays, but it is not saved; the message is read each time, and it works after the sync', async () => {
    const { drinkDays, sync, saved } = await open(area, 'known')
    await expectIdea(freeDay)
    // Also before the page heard of it.
    drinkDays.becomes('notYet')
    await fireEvent.press(makeFocus())
    expect(await screen.findByText(message)).toBeOnTheScreen()
    await drinkDays.tell()
    await expectIdea(freeDay)
    expect(await saved()).toEqual([])
    await fireEvent.press(makeFocus())
    await waitFor(() => expect(screen.getByText(message)).toBeOnTheScreen())
    if (Platform.OS === 'ios') await waitFor(() => expect(announce.mock.calls.filter(([text]) => text === message)).toHaveLength(2))
    // Focus stays on the button.
    expect(focus).not.toHaveBeenCalled()
    await sync('known')
    await fireEvent.press(makeFocus())
    await waitFor(async () => expect(await saved()).toEqual([freeDayId]))
    expect(screen.queryByText(message)).toBeNull()
  })

  it('the same in the "change focus" question', async () => {
    const { sync, saved } = await open(area, 'known', { seed: focusOf('activity.walkAfterLunch') })
    await expectIdea(freeDay)
    await fireEvent.press(makeFocus())
    await screen.findByTestId('area.changeFocus.confirm')
    await sync('notYet')
    await fireEvent.press(screen.getByTestId('area.changeFocus.confirm'))
    expect(await screen.findByText(message)).toBeOnTheScreen()
    expect(screen.queryByTestId('area.changeFocus.confirm')).toBeNull()
    expect(await saved()).toEqual(['activity.walkAfterLunch'])
  })

  it('the sync rules it out: the next idea takes its place and is read once, focus stays, and a tap in that moment saves nothing', async () => {
    const { ruleOut, saved } = await open(area, 'known')
    await expectIdea(freeDay)
    const button = makeFocus()
    await ruleOut()
    await expectIdea(smallerGlass)
    // The same button with new words: a new one would drop the screen reader's focus.
    expect(makeFocus()).toBe(button)
    expect(announce.mock.calls).toEqual([[`Make it my focus: ${smallerGlass}`]])
    await fireEvent.press(makeFocus())
    await act(async () => undefined)
    expect(await saved()).toEqual([])
    expect(screen.queryByTestId('home.toast.focusSaved')).toBeNull()
    expect(screen.queryByText(message)).toBeNull()
    expect(makeFocus()).toBeEnabled()
    wait(1001)
    await fireEvent.press(makeFocus())
    await waitFor(async () => expect(await saved()).toEqual(['alcohol.smallerGlass']))
    expect(await screen.findByText(en.pillar.detail.focusSavedToast.replace('{action}', smallerGlass))).toBeOnTheScreen()
    expect(focus).not.toHaveBeenCalled()
  })

  it('after the week is saved: not saved for next week while it is not known; then it asks, and takes next week\'s place', async () => {
    const { sync, saved } = await open(area, 'known', {
      now: new Date(2026, 10, 29, 15, 0),
      lastDay: '2026-11-29',
      seed: async (db) => {
        await focusOf('activity.walkAfterLunch', '2026-11-30')(db)
        await createWeeklyAnswersRepository(db).markCompleted('2026-11-23', '2026-11-29T14:00:00.000Z', { updatedAt: 't', newId: () => 'week-1' })
      },
    })
    await expectIdea(freeDay)
    await sync('notYet')
    await fireEvent.press(makeFocus())
    expect(await screen.findByText(message)).toBeOnTheScreen()
    expect(screen.queryByTestId('area.changeFocus.confirm')).toBeNull()
    expect(await saved()).toEqual(['activity.walkAfterLunch'])
    await sync('known')
    await fireEvent.press(makeFocus())
    await fireEvent.press(await screen.findByTestId('area.changeFocus.confirm'))
    expect(await screen.findByText(en.focusDetail.nextSavedToast.replace('{action}', freeDay))).toBeOnTheScreen()
    expect(await saved()).toEqual([freeDayId])
  })

  it('ruled out with no idea left: the line that takes its place is read once', async () => {
    const library = focusLibrary as FocusIdea[]
    const all = [...library]
    library.splice(0, library.length, ...all.filter(({ id, pillar }) => pillar !== 'alcohol' || id === freeDayId))
    try {
      const { ruleOut } = await open(area, 'known')
      await expectIdea(freeDay)
      await ruleOut()
      expect(await screen.findByText(en.pillar.detail.nothingToChange)).toBeOnTheScreen()
      expect(announce.mock.calls).toEqual([[en.pillar.detail.nothingToChange]])
      expect(focus).not.toHaveBeenCalled()
    } finally {
      library.splice(0, library.length, ...all)
    }
  })

  it('ruled out while another screen is in front: nothing is read', async () => {
    const { ruleOut } = await open(inFront(false, area), 'known')
    await expectIdea(freeDay)
    await ruleOut()
    await expectIdea(smallerGlass)
    expect(announce).not.toHaveBeenCalled()
  })

  it('ruled out on the screen in front: read', async () => {
    const { ruleOut } = await open(inFront(true, area), 'known')
    await expectIdea(freeDay)
    await ruleOut()
    await waitFor(() => expect(announce.mock.calls).toEqual([[`Make it my focus: ${smallerGlass}`]]))
  })

  it('stored drinks the page has not read yet: nothing is saved, and there is no message', async () => {
    const { checkInStore, saved } = await open(area, 'known')
    await expectIdea(freeDay)
    checkInStore.records = checkInStore.records.map((record) => ({ ...record, drinks: 3 }))
    await fireEvent.press(makeFocus())
    await act(async () => undefined)
    expect(await saved()).toEqual([])
    expect(screen.queryByText(message)).toBeNull()
  })

  it.each([['no focus yet', undefined], ['another focus this week', focusOf('sleep.sameBedtime')]])(
    'the other phone was found, and the page has not heard it yet (%s): nothing is saved or asked, with the message',
    async (_name, seed) => {
      const { drinkDays, saved } = await open(area, 'onePhone', { seed })
      await expectIdea(freeDay)
      const before = await saved()
      drinkDays.becomes('notYet')
      await fireEvent.press(makeFocus())
      expect(await screen.findByText(message)).toBeOnTheScreen()
      expect(screen.queryByText(en.pillar.changeFocus.title)).toBeNull()
      expect(await saved()).toEqual(before)
    },
  )

  it.each([['no focus yet', undefined], ['another focus this week', focusOf('sleep.sameBedtime', '2026-11-23')]])(
    'the other phone\'s review comes in while the tap is still checked (%s): nothing is saved or asked; the next tap is for next week',
    async (_name, seed) => {
      const { drinkDays, reviewFromOtherPhone, saved } = await open(area, 'known', { now: new Date(2026, 10, 29, 15, 0), lastDay: '2026-11-29', seed })
      await expectIdea(freeDay)
      const before = await saved()
      const release = drinkDays.hold()
      await fireEvent.press(makeFocus())
      await reviewFromOtherPhone()
      await release()
      expect(await saved()).toEqual(before)
      expect(screen.queryByText(en.pillar.changeFocus.title)).toBeNull()
      expect(screen.queryByText(en.weeklyReview.focus.changeTitleNext)).toBeNull()
      await fireEvent.press(makeFocus())
      expect(await screen.findByText(en.focusDetail.nextSavedToast.replace('{action}', freeDay))).toBeOnTheScreen()
      expect(await saved()).toEqual([...before, freeDayId])
    },
  )

  it.each([['and the other phone\'s review comes in', true], ['and nothing else happens', false]])(
    'the page is closed while the tap is still checked, %s: nothing is saved',
    async (_name, isReviewed) => {
      const { Providers, drinkDays, reviewFromOtherPhone, saved } = await open(area, 'known', { now: new Date(2026, 10, 29, 15, 0), lastDay: '2026-11-29' })
      await expectIdea(freeDay)
      const release = drinkDays.hold()
      await fireEvent.press(makeFocus())
      await screen.rerender(<Providers>{null}</Providers>)
      if (isReviewed) await reviewFromOtherPhone()
      await release()
      expect(await saved()).toEqual([])
    },
  )

  it('one phone: saved at once, also when the account can\'t be reached', async () => {
    const { saved } = await open(area, 'onePhone')
    await expectIdea(freeDay)
    await fireEvent.press(makeFocus())
    await waitFor(async () => expect(await saved()).toEqual([freeDayId]))
    expect(screen.queryByText(message)).toBeNull()
  })
})

describe('the focus page of the idea', () => {
  const focusPage = <FocusDetailScreen onBack={jest.fn()} onChange={jest.fn()} onChoose={jest.fn()} onClose={jest.fn()} />

  it('shows the note while it is not known, and keeps it until the page is opened again', async () => {
    const { sync } = await open(focusPage, 'known', { seed: focusOf(freeDayId) })
    await screen.findByTestId('focus.detail.doneToday')
    expect(screen.queryByTestId('focus.detail.alcoholCaution')).toBeNull()
    await sync('notYet')
    expect(screen.getByTestId('focus.detail.alcoholCaution')).toBeOnTheScreen()
    await sync('known')
    expect(screen.getByTestId('focus.detail.alcoholCaution')).toBeOnTheScreen()
  })
})

const openAlcoholIdeas = async () => {
  await fireEvent.press(await screen.findByTestId('weeklyReview.focus.otherArea'))
  await fireEvent.press(await screen.findByTestId('weeklyReview.areaPicker.area.alcohol'))
  await screen.findByText(smallerGlass)
}
const tick = (idea: string) => fireEvent.press(screen.getByText(idea))
const save = () => fireEvent.press(screen.getByTestId('weeklyReview.focus.save'))
const ticked = () => screen.getAllByRole('radio').filter((row) => row.props.accessibilityState.selected)

describe('the picker', () => {
  const onClose = jest.fn()
  const picker = <FocusPickerScreen onClose={onClose} />
  beforeEach(() => onClose.mockClear())

  it('opened before the sync finished: without the idea, for as long as it is open', async () => {
    const { sync } = await open(picker, 'notYet')
    await openAlcoholIdeas()
    expect(screen.queryByText(freeDay)).toBeNull()
    await sync('known')
    expect(screen.queryByText(freeDay)).toBeNull()
  })

  it('ticked, and no longer known: nothing is saved and it stays open with the message; another idea can be picked', async () => {
    const { sync, saved } = await open(picker, 'known')
    await openAlcoholIdeas()
    // Also called while the answers load.
    onClose.mockClear()
    await tick(freeDay)
    await sync('notYet')
    expect(ticked()).toHaveLength(1)
    await save()
    expect(await screen.findByText(message)).toBeOnTheScreen()
    expect(await saved()).toEqual([])
    expect(onClose).not.toHaveBeenCalled()
    await tick(smallerGlass)
    expect(screen.queryByText(message)).toBeNull()
    await save()
    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true))
    expect(await saved()).toEqual(['alcohol.smallerGlass'])
  })

  it('the other phone was found, and the picker has not heard it yet: nothing is saved, with the message', async () => {
    const { drinkDays, saved } = await open(picker, 'onePhone')
    await openAlcoholIdeas()
    onClose.mockClear()
    await tick(freeDay)
    drinkDays.becomes('notYet')
    await save()
    expect(await screen.findByText(message)).toBeOnTheScreen()
    expect(onClose).not.toHaveBeenCalled()
    expect(await saved()).toEqual([])
  })

  it.each(['known', 'notYet'] as const)('another idea ticked while "Save" still reads (%s): the first is not saved, and there is no message for it', async (answer) => {
    const { drinkDays, saved } = await open(picker, 'known')
    await openAlcoholIdeas()
    onClose.mockClear()
    await tick(freeDay)
    drinkDays.becomes(answer)
    const release = drinkDays.hold()
    await save()
    await tick(smallerGlass)
    await release()
    expect(await saved()).toEqual([])
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.queryByText(message)).toBeNull()
    await save()
    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true))
    expect(await saved()).toEqual(['alcohol.smallerGlass'])
  })

  it('the other phone\'s review comes in while "Save" still reads: this week\'s focus stays as it is', async () => {
    const { drinkDays, reviewFromOtherPhone, saved } = await open(picker, 'known', { now: new Date(2026, 10, 29, 15, 0), lastDay: '2026-11-29', seed: focusOf('sleep.sameBedtime', '2026-11-23') })
    await openAlcoholIdeas()
    onClose.mockClear()
    await tick(freeDay)
    const release = drinkDays.hold()
    await save()
    await reviewFromOtherPhone()
    await release()
    expect(await saved()).toEqual(['sleep.sameBedtime'])
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closed while "Save" still reads: nothing is saved', async () => {
    const { Providers, drinkDays, saved } = await open(picker, 'known')
    await openAlcoholIdeas()
    onClose.mockClear()
    await tick(freeDay)
    const release = drinkDays.hold()
    await save()
    await screen.rerender(<Providers>{null}</Providers>)
    await release()
    expect(await saved()).toEqual([])
    expect(onClose).not.toHaveBeenCalled()
  })

  it('ticked, and ruled out: nothing is ticked, the question is read once, focus stays, and "Save" in that moment does nothing', async () => {
    const { ruleOut, saved } = await open(picker, 'known')
    await openAlcoholIdeas()
    // Also called while the answers load.
    onClose.mockClear()
    await tick(freeDay)
    await ruleOut()
    expect(screen.queryByText(freeDay)).toBeNull()
    expect(ticked()).toEqual([])
    expect(announce.mock.calls).toEqual([[en.home.focus.pick]])
    expect(focus).not.toHaveBeenCalled()
    await save()
    await act(async () => undefined)
    expect(onClose).not.toHaveBeenCalled()
    expect(await saved()).toEqual([])
    wait(1001)
    await save()
    await waitFor(() => expect(onClose).toHaveBeenCalledWith(false))
    expect(await saved()).toEqual([])
  })

  it('ruled out with another idea ticked: its row goes, and nothing is read', async () => {
    const { ruleOut } = await open(picker, 'known')
    await openAlcoholIdeas()
    await tick(smallerGlass)
    await ruleOut()
    expect(screen.queryByText(freeDay)).toBeNull()
    expect(ticked()).toHaveLength(1)
    expect(announce).not.toHaveBeenCalled()
    expect(focus).not.toHaveBeenCalled()
  })

  it('ticked and ruled out while another screen is in front: nothing is read', async () => {
    const { ruleOut } = await open(inFront(false, picker), 'known')
    await openAlcoholIdeas()
    await tick(freeDay)
    await ruleOut()
    expect(ticked()).toEqual([])
    expect(announce).not.toHaveBeenCalled()
  })
})

describe('after the week was saved without a next focus', () => {
  const onClose = jest.fn()
  const picker = <FocusPickerScreen onClose={onClose} />
  const walk = 'activity.walkAfterLunch'
  const reviewed: Parameters<typeof open>[2] = {
    now: new Date(2026, 10, 29, 15, 0),
    lastDay: '2026-11-29',
    seed: async (db) => {
      await focusOf(walk, '2026-11-23')(db)
      await createWeeklyAnswersRepository(db).markCompleted('2026-11-23', '2026-11-29T14:00:00.000Z', { updatedAt: 't', newId: () => 'week-1' })
    },
  }
  const thisWeek = ['2026-11-23', walk]
  const tomorrow = ['2026-11-30', freeDayId]
  const rowsOf = async ({ repositories }: Awaited<ReturnType<typeof open>>) =>
    (await repositories.focus.listFocus('2026-11-01', '2026-12-31')).map(({ weekStart, action }) => [weekStart, action]).sort()

  it('the Alcohol page does not offer it before a full sync; opened again after one, it is saved from tomorrow', async () => {
    const opened = await open(area, 'notYet', reviewed)
    await expectIdea(smallerGlass)
    expect(await rowsOf(opened)).toEqual([thisWeek])
    await opened.sync('known')
    await screen.rerender(<opened.Providers>{null}</opened.Providers>)
    await screen.rerender(<opened.Providers>{area}</opened.Providers>)
    await expectIdea(freeDay)
    await fireEvent.press(makeFocus())
    await waitFor(async () => expect(await rowsOf(opened)).toEqual([thisWeek, tomorrow]))
  })

  it('the Alcohol page does not save it while it is not known; after a full sync it is saved from tomorrow', async () => {
    const opened = await open(area, 'known', reviewed)
    await expectIdea(freeDay)
    await opened.sync('notYet')
    await fireEvent.press(makeFocus())
    expect(await screen.findByText(message)).toBeOnTheScreen()
    expect(await rowsOf(opened)).toEqual([thisWeek])
    await opened.sync('known')
    await fireEvent.press(makeFocus())
    expect(await screen.findByText(en.focusDetail.nextSavedToast.replace('{action}', freeDay))).toBeOnTheScreen()
    expect(await rowsOf(opened)).toEqual([thisWeek, tomorrow])
  })

  it('the picker does not offer it before a full sync; opened again after one, it does', async () => {
    const opened = await open(picker, 'notYet', reviewed)
    await openAlcoholIdeas()
    expect(screen.queryByText(freeDay)).toBeNull()
    await opened.sync('known')
    await screen.rerender(<opened.Providers>{null}</opened.Providers>)
    await screen.rerender(<opened.Providers>{picker}</opened.Providers>)
    await openAlcoholIdeas()
    expect(screen.getByText(freeDay)).toBeOnTheScreen()
    expect(await rowsOf(opened)).toEqual([thisWeek])
  })

  it('the picker does not save it while it is not known; after a full sync it is saved from tomorrow', async () => {
    const opened = await open(picker, 'known', reviewed)
    await openAlcoholIdeas()
    // Also called while the answers load.
    onClose.mockClear()
    await tick(freeDay)
    await opened.sync('notYet')
    await save()
    expect(await screen.findByText(message)).toBeOnTheScreen()
    expect(onClose).not.toHaveBeenCalled()
    expect(await rowsOf(opened)).toEqual([thisWeek])
    await opened.sync('known')
    await save()
    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true))
    expect(await rowsOf(opened)).toEqual([thisWeek, tomorrow])
  })
})

describe('the weekly review', () => {
  const onClose = jest.fn()
  const review = <WeeklyReviewScreen mode="review" onClose={onClose} onNeedHelp={jest.fn()} onOpenQuitPlan={jest.fn()} onOpenPaywall={jest.fn()} onOpenScoreReason={jest.fn()} />
  beforeEach(() => onClose.mockClear())
  const sunday = { now: new Date(2026, 10, 29, 15, 0), lastDay: '2026-11-29' }

  const reachFocusStep = async (first: DrinkDaysAnswer, atFocusStep: DrinkDaysAnswer, setup: WeeklyReviewSetup = {}) => {
    const opened = await open(review, first, {
      ...sunday,
      ...setup,
      seed: async (db) => {
        // Asked once, before the other questions.
        await db.run("INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('typicalDay', 'mostlySitting', 't')")
        await setup.seed?.(db)
      },
    })
    await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
    await opened.sync(atFocusStep)
    await screen.findByTestId('weeklyReview.social')
    await fireEvent.press(await screen.findByTestId('weeklyReview.social.days.increase'))
    while (!screen.queryByTestId('weeklyReview.focus')) await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
    await screen.findByTestId('weeklyReview.focus.save')
    return opened
  }

  it('the sync finished before the focus step: the idea is there', async () => {
    await reachFocusStep('notYet', 'known')
    await openAlcoholIdeas()
    expect(screen.getByText(freeDay)).toBeOnTheScreen()
  })

  it('ticked, and no longer known: the answers stay, the review stays open with the message, and it can be tried again', async () => {
    const { sync, saved, weeklyReviewStore } = await reachFocusStep('known', 'known')
    await openAlcoholIdeas()
    await tick(freeDay)
    await sync('notYet')
    await save()
    expect(await screen.findByText(message)).toBeOnTheScreen()
    expect(onClose).not.toHaveBeenCalled()
    expect(await saved()).toEqual([])
    expect((await weeklyReviewStore.load('2026-11-29')).weeks).toMatchObject([{ socialDays: expect.any(Number) }])
    await sync('known')
    await save()
    await waitFor(() => expect(onClose).toHaveBeenCalledWith('weekSaved'))
    expect(await saved()).toEqual([freeDayId])
  })

  it('another idea ticked while "Save my week" still reads: the first is not saved, and the review stays open', async () => {
    const { drinkDays, saved } = await reachFocusStep('known', 'known')
    await openAlcoholIdeas()
    await tick(freeDay)
    const release = drinkDays.hold()
    await save()
    await tick(smallerGlass)
    await release()
    expect(await saved()).toEqual([])
    expect(onClose).not.toHaveBeenCalled()
    await save()
    await waitFor(() => expect(onClose).toHaveBeenCalledWith('weekSaved'))
    expect(await saved()).toEqual(['alcohol.smallerGlass'])
  })

  it('"Back" while "Save my week" still reads: nothing is saved, and the review stays open', async () => {
    const { drinkDays, saved } = await reachFocusStep('known', 'known')
    await openAlcoholIdeas()
    await tick(freeDay)
    const release = drinkDays.hold()
    await save()
    await fireEvent.press(screen.getByTestId('weeklyReview.back'))
    expect(screen.queryByTestId('weeklyReview.focus.save')).toBeNull()
    await release()
    expect(await saved()).toEqual([])
    expect(onClose).not.toHaveBeenCalled()
  })

  it('this week\'s focus is the idea, nothing is ticked and it is not known: the week is saved without it', async () => {
    const { saved, sync } = await reachFocusStep('known', 'known', { seed: focusOf(freeDayId, '2026-11-23') })
    await sync('notYet')
    await save()
    await waitFor(() => expect(onClose).toHaveBeenCalledWith('weekSaved'))
    expect(await saved()).toEqual([freeDayId])
    expect(screen.queryByText(message)).toBeNull()
  })

  it('after such a week Home asks for a new focus when the new week starts, and the one picked there is a new row', async () => {
    const reviewed = async (db: SqlDatabase) => {
      await focusOf(freeDayId, '2026-11-23')(db)
      await createWeeklyAnswersRepository(db).markCompleted('2026-11-23', '2026-11-29T15:00:00.000Z', { updatedAt: 't', newId: () => 'week-1' })
    }
    const { repositories, Providers } = await open(<HomeScreen onOpen={jest.fn()} />, 'known', { now: new Date(2026, 10, 30, 9, 0), lastDay: '2026-11-30', seed: reviewed })
    expect(await screen.findByText(en.home.focus.pick)).toBeOnTheScreen()
    expect(screen.getByTestId('home.focus.choose')).toHaveTextContent('Choose a focus')
    await screen.rerender(<Providers><FocusPickerScreen onClose={onClose} /></Providers>)
    await openAlcoholIdeas()
    await tick(smallerGlass)
    await save()
    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true))
    expect(await repositories.focus.listFocus('2026-11-01', '2026-12-31')).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ weekStart: '2026-11-23', action: freeDayId }),
        expect.objectContaining({ weekStart: '2026-11-30', action: 'alcohol.smallerGlass' }),
      ]),
    )
  })

  it('"Keep this week\'s focus" is a choice of the idea: not saved, with the message', async () => {
    const { saved, sync } = await reachFocusStep('known', 'known', { seed: focusOf(freeDayId, '2026-11-23') })
    await fireEvent.press(await screen.findByTestId('weeklyReview.focus.keep'))
    await sync('notYet')
    await save()
    expect(await screen.findByText(message)).toBeOnTheScreen()
    expect(onClose).not.toHaveBeenCalled()
    expect(await saved()).toEqual([freeDayId])
  })
})

it('the text is the shared one', () => {
  expect(en.common.actionError).toBe(message)
  expect(focusLibrary.some(({ id }) => id === freeDayId)).toBe(true)
})

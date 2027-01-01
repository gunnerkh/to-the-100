import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import type { PillarId, PillarResult, ScoreResult } from '@tothe100/core-scoring'
import { en } from '@tothe100/core-i18n'
import { createFocusDaysRepository, createFoodDayRepository, type SqlDatabase } from '@tothe100/platform-storage'
import { AccessibilityInfo, StyleSheet } from 'react-native'
import { addDays } from './checkInAnswers'
import { checkInRecord } from './checkInTestHarness'
import { CheckInSheet, HomeScreen, WeeklyReviewScreen } from './components'
import { OtherDaysQuestion } from './components/WeeklyReviewScreen/OtherDaysQuestion'
import { FocusScreen, type FocusPicker, type FocusPickerInput } from './components/WeeklyReviewScreen/FocusStep'
import { QuitPlanContext, useCheckIn, type QuitPlanContextValue } from './hooks'
import { createMemoryFocusDaysStore, type FocusDaysStore } from './focusDaysStore'
import { createMemoryMealLogStore } from './mealLogTestHarness'
import { storeHealthDecision } from './healthConsentTestHarness'
import { notSavedToast } from './notSavedToast'
import { emptyBaseline, emptyTobacco, type OnboardingAnswers, type ProfileAnswers } from './onboardingAnswers'
import { historyFromSetup, withReviewDay } from './reviewDays'
import { reviewSunday, setUpWeeklyReview, type WeeklyReviewSetup } from './weeklyReviewTestHarness'

// React Native's Jest setup reports a font scale of 2; most tests here check the default text size.
let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))
beforeEach(() => {
  mockFontScale = 1
})

const weekStart = '2026-11-23'

// Tobacco, alcohol, body and family from onboarding (4 areas), like Home's tests. Typical day already known, so a
// normal week is: step 1, social, strength, sitting and TV, fill in other days (no check-ins yet), focus.
// Kept as its own typed values (not only inside WeeklyReviewSetup, where onboarding is optional and partial) so tests
// can spread a full profile and change one field.
const knownProfile: ProfileAnswers = { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false }
const knownOnboarding = {
  tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
  alcohol: 'noOrRarely',
  profile: knownProfile,
  baseline: { ...emptyBaseline, closePeople: '3-5' },
} satisfies Partial<OnboardingAnswers>
const known: WeeklyReviewSetup = {
  onboarding: knownOnboarding,
  seed: async (db) => {
    await db.run("INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('typicalDay', 'mostlySitting', 't')")
  },
}

const renderReview = async (setup: WeeklyReviewSetup = known, mode: 'review' | 'edit' = 'review', hasPaywall = true) => {
  const harness = await setUpWeeklyReview(setup)
  const onClose = jest.fn()
  await render(
    <harness.Providers>
      <WeeklyReviewScreen mode={mode} onClose={onClose} onNeedHelp={jest.fn()} onOpenQuitPlan={jest.fn()} onOpenPaywall={hasPaywall ? jest.fn() : undefined} onOpenScoreReason={jest.fn()} />
    </harness.Providers>,
  )
  return { ...harness, onClose }
}

const loadWeek = (harness: Awaited<ReturnType<typeof setUpWeeklyReview>>) => harness.repositories.weeklyAnswers.loadWeek(weekStart)

describe('weekly review flow', () => {
  it('opens on step 1 with the time on the step line; nothing on it can be answered', async () => {
    await renderReview()
    expect(await screen.findByTestId('weeklyReview.week')).toBeTruthy()
    expect(screen.getByTestId('weeklyReview.stepLine')).toHaveTextContent('About 1 minute')
    expect(screen.queryByTestId('weeklyReview.skip')).toBeNull()
    expect(screen.getByText('Your week')).toBeTruthy()
  })

  it('the bar is not empty on step 1, and the words still count what is done', async () => {
    await renderReview()
    const bar = await screen.findByTestId('weeklyReview.progress')
    const width = String(StyleSheet.flatten((bar.children[0] as typeof bar).props.style).width)
    expect(parseInt(width, 10)).toBeGreaterThan(0)
    expect(parseInt(width, 10)).toBeLessThan(100)
    expect(bar.props.accessibilityLabel).toMatch(/^0 of \d+ screens done$/)
  })

  it('Morning Garden: every bar is 8 high with a round end, and the tick rows are 40 or taller', async () => {
    // Six check-ins this week: "What went well" has lines.
    const records = [-5, -4, -3, -2, -1, 0].map((offset) => checkInRecord(addDays('2026-11-29', offset), { mood: 4, goodGroups: ['vegetables'], limitAnswer: false }))
    await renderReview({ ...known, records })
    const bar = await screen.findByTestId('weeklyReview.progress')
    expect(StyleSheet.flatten(bar.props.style).height).toBe(8)
    expect(StyleSheet.flatten((bar.children[0] as typeof bar).props.style)).toMatchObject({ height: 8, borderRadius: 4 })
    const row = await screen.findByTestId('weeklyReview.week.wentWell.line0')
    expect(StyleSheet.flatten(row.props.style)).toMatchObject({ minHeight: 40, alignItems: 'center' })
    expect(StyleSheet.flatten((row.children[0] as typeof row).props.style).fontSize).toBe(26)
  })

  it.each([
    [true, 'shows it, once a month'],
    [false, 'leaves it out, and does not mark the month as shown'],
  ])('the line about a personal insight opens the paywall. Paywall built: %s, so step 1 %s', async (hasPaywall) => {
    // The second review: the first never has the line.
    const { db } = await renderReview({ ...known, completedAt: new Date(2026, 9, 20, 10, 0).toISOString() }, 'review', hasPaywall)
    await screen.findByTestId('weeklyReview.week')
    expect(screen.queryByTestId('weeklyReview.week.teaser') !== null).toBe(hasPaywall)
    // The review stores what it showed in one document (the plan, and the month of the line).
    let saved = ''
    await waitFor(async () => {
      saved = JSON.stringify(await db.getAll('SELECT value FROM weekly_review_state'))
      expect(saved).toContain('screens')
    })
    expect(/teaserShownMonth\W+2026-11/.test(saved)).toBe(hasPaywall)
  })

  // Jest has no layout: a row that can wrap keeps its text at the top of its 48 points without `alignContent`.
  it.each([1, 2])('text size %s: the text of an "other days" row is in the middle, closed and open', async (fontScale) => {
    mockFontScale = fontScale
    const { Providers } = await setUpWeeklyReview(known)
    await render(
      <Providers>
        <OtherDaysQuestion onAnswer={jest.fn()} days={[{ day: '2026-11-28', asksFood: true }]} scrollRef={{ current: null }} />
      </Providers>,
    )
    const rowStyle = () => StyleSheet.flatten(screen.getByTestId('weeklyReview.otherDays.day0').props.style)
    const centred = { flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', minHeight: 48 }
    expect(rowStyle()).toMatchObject(centred)
    await fireEvent.press(screen.getByTestId('weeklyReview.otherDays.day0'))
    expect(screen.getByTestId('weeklyReview.otherDays.open')).toBeTruthy()
    expect(rowStyle()).toMatchObject(centred)
  })

  // RF-260.
  it.each([
    ['not asked', null],
    ['answered', 1],
  ])('"Fill in other days": a half-answered food day says "Add" until both are answered (drinks: %s)', async (_name, drinks) => {
    const day = '2026-11-28'
    const harness = await setUpWeeklyReview({ ...known, onboarding: { ...knownOnboarding, alcohol: drinks === null ? 'noOrRarely' : 'yes' }, records: [checkInRecord(day, { goodGroups: ['vegetables'], drinks })] })
    const Days = () => {
      const checkIn = useCheckIn()
      return <OtherDaysQuestion onAnswer={(answered, change) => void checkIn.answer(answered.day, change)} days={[{ day, asksFood: true }]} scrollRef={{ current: null }} />
    }
    await render(
      <harness.Providers>
        <Days />
      </harness.Providers>,
    )
    const row = () => screen.getByTestId('weeklyReview.otherDays.day0')
    const isOpenText = drinks === null ? /^Saturday 28 NovemberAdd$/ : /Food · Add.Alcohol · Added$/
    await waitFor(() => expect(row()).toHaveTextContent(isOpenText))
    expect(row().props.accessibilityLabel).toMatch(drinks === null ? /, add food and drinks$/ : /Food, Add\. Alcohol, Added$/)
    await fireEvent.press(row())
    expect(screen.getByTestId('weeklyReview.otherDays.food.option.vegetables')).toBeSelected()
    expect(screen.getByTestId('weeklyReview.otherDays.limit.answer.no')).not.toBeSelected()
    expect(screen.getByTestId('weeklyReview.otherDays.limit.answer.yes')).not.toBeSelected()
    await fireEvent.press(screen.getByTestId('weeklyReview.otherDays.limit.answer.yes'))
    await waitFor(() => expect(screen.getByTestId('weeklyReview.otherDays.limit.answer.yes')).toBeSelected())
    expect(row()).toHaveTextContent(isOpenText)
    await fireEvent.press(screen.getByTestId('weeklyReview.otherDays.limit.answer.no'))
    await waitFor(() => expect(row()).toHaveTextContent(/^Saturday 28 November.Added$/))
    expect(row().props.accessibilityLabel).toMatch(/, added$/)
    expect(harness.checkInStore.records.find((record) => record.day === day)).toMatchObject({ goodGroups: ['vegetables'], limitAnswer: false, drinks })
  })

  describe('"Fill in other days" on the page (RF-203)', () => {
    const food = { goodGroups: ['vegetables'], limitAnswer: false }
    const saturday = 'Saturday 28 November'
    const drinkerSetup = (records: NonNullable<WeeklyReviewSetup['records']>, saved?: object): WeeklyReviewSetup => ({
      ...known,
      onboarding: { ...knownOnboarding, alcohol: 'yes' },
      records,
      seed: async (db) => {
        await known.seed?.(db)
        await db.run("INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('review', ?, 't')", [JSON.stringify(saved ?? openedBefore)])
      },
    })
    // As the version before saved it: nothing about days filled in.
    const openedBefore = { plan: { weekStart, screens: ['week', 'otherDays', 'focus'] }, reached: { weekStart, screen: 'otherDays' } }
    const openAgain = async ({ Providers }: Pick<Awaited<ReturnType<typeof setUpWeeklyReview>>, 'Providers'>, mode: 'review' | 'edit' = 'review') => {
      const view = await render(
        <Providers>
          <WeeklyReviewScreen mode={mode} onClose={jest.fn()} onNeedHelp={jest.fn()} onOpenQuitPlan={jest.fn()} onOpenScoreReason={jest.fn()} />
        </Providers>,
      )
      await waitFor(() => expect(screen.queryByTestId(/^weeklyReview\.(continue|edit\.done|focus)$/)).not.toBeNull())
      return view
    }
    const rows = () => screen.queryAllByTestId(/^weeklyReview\.otherDays\.day\d$/)
    const labels = () => rows().map((row) => String(row.props.accessibilityLabel))
    const press = async (id: string) => fireEvent.press(await screen.findByTestId(`weeklyReview.otherDays.${id}`))
    const moods = (days: readonly string[]) => days.map((day) => checkInRecord(day, { mood: 3, drinks: 0 }))

    it.each([
      ['only food', food, /November.Food · AddedAlcohol · Add$/, `${saturday}. Food, Added. Alcohol, Add`],
      ['only alcohol', { drinks: 1 }, /NovemberFood · Add.Alcohol · Added$/, `${saturday}. Food, Add. Alcohol, Added`],
      ['nothing', { mood: 3 }, /NovemberAdd$/, `${saturday}, add food and drinks`],
      ['one food question', { goodGroups: ['vegetables'] }, /NovemberAdd$/, `${saturday}, add food and drinks`],
    ])('a day with %s answered', async (_name, answers, text, spoken) => {
      await openAgain(await setUpWeeklyReview(drinkerSetup([checkInRecord('2026-11-28', answers)])))
      expect(rows()[0]).toHaveTextContent(text)
      expect(rows()[0]?.props.accessibilityLabel).toBe(spoken)
    })

    it('"Added" alone once food and alcohol are answered, and the day is still there when the review opens again', async () => {
      const harness = await setUpWeeklyReview(drinkerSetup([checkInRecord('2026-11-28', food)]))
      const first = await openAgain(harness)
      await press('day0')
      await press('drinks.answer.1')
      await waitFor(() => expect(rows()[0]).toHaveTextContent(/November.Added$/))
      await first.unmount()
      await openAgain(harness)
      expect(labels()).toHaveLength(6)
      expect(labels()[0]).toBe(`${saturday}, added`)
    })

    it('the day that completed the third food day stays, also after "Change answers", and can be corrected', async () => {
      const complete = (day: string) => checkInRecord(day, { ...food, drinks: 0 })
      const harness = await setUpWeeklyReview(drinkerSetup([checkInRecord('2026-11-28', { goodGroups: ['fruit'], drinks: 0 }), complete('2026-11-24'), complete('2026-11-25'), ...moods(['2026-11-26'])]))
      const first = await openAgain(harness)
      expect(labels()).toEqual([`${saturday}. Food, Add. Alcohol, Added`])
      await press('day0')
      await press('limit.answer.no')
      await waitFor(() => expect(labels()).toEqual([`${saturday}, added`]))
      await first.unmount()
      const second = await openAgain(harness)
      expect(labels()).toEqual([`${saturday}, added`])
      await second.unmount()
      await harness.repositories.weeklyAnswers.markCompleted(weekStart, '2026-11-29T15:00:00.000Z', { updatedAt: 't', newId: () => 'week' })
      await openAgain(harness, 'edit')
      expect(labels()).toEqual([`${saturday}, added`])
      await press('day0')
      await press('limit.answer.yes')
      await waitFor(() => expect(labels()).toEqual([`${saturday}. Food, Add. Alcohol, Added`]))
    })

    // RF-310.
    describe('a day that only misses alcohol, with 4 check-in days', () => {
      const friday = 'Friday 27 November'
      const complete = (day: string) => checkInRecord(day, { ...food, drinks: 0 })
      const threeAnswered = ['2026-11-23', '2026-11-24', '2026-11-25'].map(complete)

      it('asks alcohol alone, with nothing chosen, and says only "Add"', async () => {
        const harness = await setUpWeeklyReview(drinkerSetup([...threeAnswered, checkInRecord('2026-11-28', { mood: 3 })]))
        await openAgain(harness)
        expect(labels()).toEqual([`${saturday}. Alcohol, Add`, `${friday}. Alcohol, Add`, 'Thursday 26 November. Alcohol, Add'])
        expect(rows()[0]).toHaveTextContent(/NovemberAlcohol · Add$/)
        await press('day0')
        expect(screen.queryByTestId('weeklyReview.otherDays.food')).toBeNull()
        for (const answer of ['none', '1', '2', '3plus']) expect(screen.getByTestId(`weeklyReview.otherDays.drinks.answer.${answer}`)).not.toBeSelected()
        await fireEvent.press(screen.getByTestId('weeklyReview.continue'))
        expect(harness.checkInStore.records.find(({ day }) => day === '2026-11-28')).toMatchObject({ drinks: null, goodGroups: null })
      })

      it('stays listed for alcohol alone when the review opens again, and can be corrected', async () => {
        const harness = await setUpWeeklyReview(drinkerSetup([...threeAnswered, checkInRecord('2026-11-28', { mood: 3 })]))
        const first = await openAgain(harness)
        await press('day0')
        await press('drinks.answer.none')
        await waitFor(() => expect(labels()[0]).toBe(`${saturday}, added`))
        expect(rows()[0]).toHaveTextContent(/November.Added$/)
        await first.unmount()
        await openAgain(harness)
        expect(labels()).toEqual([`${saturday}, added`])
        await press('day0')
        expect(screen.queryByTestId('weeklyReview.otherDays.food')).toBeNull()
        await press('drinks.answer.2')
        await waitFor(() => expect(harness.checkInStore.records.find(({ day }) => day === '2026-11-28')).toMatchObject({ drinks: 2 }))
      })

      it('keeps its food questions once its food was completed here', async () => {
        const harness = await setUpWeeklyReview(
          drinkerSetup([...threeAnswered.slice(0, 2), checkInRecord('2026-11-26', { mood: 3 }), checkInRecord('2026-11-28', { goodGroups: ['vegetables'], drinks: 0 })], {
            ...openedBefore,
            otherDaysFilled: { weekStart, days: ['2026-11-28'], onlyAlcohol: ['2026-11-28'] },
          }),
        )
        const first = await openAgain(harness)
        await press('day0')
        await press('limit.answer.no')
        await waitFor(() => expect(labels()[0]).toBe(`${saturday}, added`))
        await first.unmount()
        await openAgain(harness)
        await press('day0')
        expect(screen.getByTestId('weeklyReview.otherDays.limit.answer.no')).toBeSelected()
      })

      it('never opens empty: the answer became "No or rarely" on another phone while the step was open', async () => {
        const { Providers } = await setUpWeeklyReview({ ...known, onboarding: { ...knownOnboarding, alcohol: 'noOrRarely' }, records: [checkInRecord('2026-11-28', { mood: 3 })] })
        await render(
          <Providers>
            <OtherDaysQuestion onAnswer={jest.fn()} days={[{ day: '2026-11-28', asksFood: false }]} scrollRef={{ current: null }} />
          </Providers>,
        )
        await press('day0')
        expect(screen.getByTestId('weeklyReview.otherDays.drinks.answer.none')).toBeOnTheScreen()
      })

      it('a day whose food was filled in first keeps its food questions', async () => {
        const harness = await setUpWeeklyReview(drinkerSetup([...threeAnswered.slice(0, 2), checkInRecord('2026-11-25', { mood: 3 })]))
        const first = await openAgain(harness)
        await press('day0')
        await press('food.option.fruit')
        await press('limit.answer.no')
        await waitFor(() => expect(labels()[0]).toBe(`${saturday}. Food, Added. Alcohol, Add`))
        await first.unmount()
        await openAgain(harness)
        expect(labels()).toEqual([`${saturday}. Food, Added. Alcohol, Add`, `${friday}. Alcohol, Add`, 'Thursday 26 November. Alcohol, Add', 'Wednesday 25 November. Alcohol, Add'])
        await press('day0')
        expect(screen.getByTestId('weeklyReview.otherDays.limit.answer.no')).toBeSelected()
      })

      it.each([
        ['', undefined],
        [', also after a day was filled in before that answer', { ...openedBefore, otherDaysFilled: { weekStart, days: ['2026-11-28'], onlyAlcohol: ['2026-11-28'] } }],
      ])('no step for someone who answered "No or rarely"%s', async (_name, saved) => {
        const setup = drinkerSetup([...threeAnswered, checkInRecord('2026-11-28', { mood: 3, drinks: saved ? 0 : null })], saved)
        await openAgain(await setUpWeeklyReview({ ...setup, onboarding: { ...knownOnboarding, alcohol: 'noOrRarely' } }))
        expect(screen.queryByTestId('weeklyReview.otherDays')).toBeNull()
        expect(rows()).toHaveLength(0)
      })
    })

    it('a day completed in the check-in is hidden, and a step without days is left out', async () => {
      const complete = (day: string) => checkInRecord(day, { ...food, drinks: 0 })
      const others = ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26'].map(complete)
      const harness = await setUpWeeklyReview(drinkerSetup([...others, complete('2026-11-28')]))
      await openAgain(harness)
      expect(screen.queryByTestId('weeklyReview.otherDays')).toBeNull()
      expect(await screen.findByTestId('weeklyReview.focus')).toBeOnTheScreen()
    })

    it('a day filled in during the review of another week is not listed', async () => {
      const complete = (day: string) => checkInRecord(day, { ...food, drinks: 0 })
      const saved = { ...openedBefore, otherDaysFilled: { weekStart: '2026-11-16', days: ['2026-11-20'] } }
      await openAgain(await setUpWeeklyReview(drinkerSetup([complete('2026-11-28')], saved)))
      expect(labels()).toHaveLength(5)
      expect(labels().join()).not.toMatch(/20 November|28 November/)
    })

    it('an answer that could not be saved is not remembered as filled in', async () => {
      const harness = await setUpWeeklyReview(drinkerSetup([checkInRecord('2026-11-28', food)]))
      await openAgain(harness)
      await press('day0')
      harness.checkInStore.failNextWrite = true
      await press('drinks.answer.1')
      await waitFor(() => expect(harness.checkInStore.failNextWrite).toBe(false))
      await act(async () => undefined)
      expect(JSON.stringify(await harness.db.getAll('SELECT value FROM weekly_review_state'))).not.toContain('otherDaysFilled\\":{')
    })
  })

  it('test 5: Close at once stores nothing and creates no weekly_answers row', async () => {
    const harness = await renderReview()
    await fireEvent.press(await screen.findByTestId('weeklyReview.close'))
    expect(harness.onClose).toHaveBeenCalledWith(null)
    expect(await loadWeek(harness)).toBeNull()
  })

  it('test 6: an untouched social stepper is null, not 0; 0 is stored and hides the follow-up', async () => {
    const harness = await renderReview()
    await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
    expect(await screen.findByTestId('weeklyReview.social')).toBeTruthy()
    expect(screen.getByTestId('weeklyReview.stepLine')).toHaveTextContent("This week's questions · 1 of 4")
    await fireEvent.press(screen.getByTestId('weeklyReview.continue'))
    expect(await screen.findByTestId('weeklyReview.strength')).toBeTruthy()
    expect(await loadWeek(harness)).toBeNull()

    await fireEvent.press(screen.getByTestId('weeklyReview.back'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.social.days.decrease'))
    await fireEvent.press(screen.getByTestId('weeklyReview.social.days.decrease'))
    await fireEvent.press(screen.getByTestId('weeklyReview.social.days.decrease'))
    await fireEvent.press(screen.getByTestId('weeklyReview.social.days.decrease'))
    await waitFor(async () => expect(await loadWeek(harness)).toMatchObject({ socialDays: 0, callShare: null }))
    expect(screen.queryByTestId('weeklyReview.social.answer.half')).toBeNull()
  })

  it('test 7: social 4 and "About half and half" store 4 and 0.5', async () => {
    const harness = await renderReview()
    await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
    // The first tap jumps to 3 (5.7), then plus moves by one.
    await fireEvent.press(await screen.findByTestId('weeklyReview.social.days.increase'))
    await fireEvent.press(screen.getByTestId('weeklyReview.social.days.increase'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.social.answer.half'))
    await waitFor(async () => expect(await loadWeek(harness)).toMatchObject({ socialDays: 4, callShare: 0.5 }))
  })

  it('test 8 and 11: sitting answered and TV skipped leaves tv_hours null; Clear sets a value back to null', async () => {
    const harness = await renderReview()
    await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.sitting.sitting.increase'))
    await waitFor(async () => expect(await loadWeek(harness)).toMatchObject({ sittingHours: 4, tvHours: null }))
    // As in the check-in: the word ends at the right edge of its 48 points.
    expect(StyleSheet.flatten(screen.getByTestId('weeklyReview.sitting.sitting.clear').props.style)).toMatchObject({ alignItems: 'flex-end', paddingHorizontal: 0, minHeight: 48 })
    await fireEvent.press(screen.getByTestId('weeklyReview.sitting.sitting.clear'))
    await waitFor(async () => expect(await loadWeek(harness)).toMatchObject({ sittingHours: null }))
  })

  it('test 9: "Same as last week · 6 hours" shows only when last week has a value, and stores it', async () => {
    const harness = await renderReview({
      ...known,
      seed: async (db) => {
        await known.seed?.(db)
        await db.run("INSERT INTO weekly_answers (id, week_start, sitting_hours, updated_at) VALUES ('last', '2026-11-16', 6, 't')")
      },
    })
    await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
    expect(await screen.findByText('Same as last week · 6 hours')).toBeTruthy()
    expect(screen.queryByTestId('weeklyReview.sitting.tv.sameAsLastWeek')).toBeNull()
    await fireEvent.press(screen.getByTestId('weeklyReview.sitting.sitting.sameAsLastWeek'))
    await waitFor(async () => expect(await loadWeek(harness)).toMatchObject({ sittingHours: 6 }))
  })

  it('test 21 and 23: "Save my week" with nothing ticked marks the week done and closes with the toast', async () => {
    const harness = await renderReview()
    await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
    for (let step = 0; step < 4; step += 1) await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
    expect(await screen.findByTestId('weeklyReview.focus')).toBeTruthy()
    expect(screen.getByTestId('weeklyReview.stepLine')).toHaveTextContent('Last step')
    expect(screen.queryByTestId('weeklyReview.skip')).toBeNull()
    expect(screen.getByTestId('weeklyReview.focus.idea0').props.accessibilityState).toMatchObject({ selected: false })
    await fireEvent.press(screen.getByTestId('weeklyReview.focus.save'))
    await waitFor(() => expect(harness.onClose).toHaveBeenCalledWith('weekSaved'))
    expect((await loadWeek(harness))?.completedAt).toBe(reviewSunday.toISOString())
    // No focus this week and nothing ticked: no focus row.
    expect(await harness.repositories.focus.listFocus('2026-11-01', '2026-12-31')).toEqual([])
  })

  it('test 22: a ticked idea becomes next week\'s focus (week_start = review day + 1)', async () => {
    const harness = await renderReview()
    await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
    for (let step = 0; step < 4; step += 1) await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.focus.otherArea'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.areaPicker.area.familyFriends'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.focus.idea0'))
    await fireEvent.press(screen.getByTestId('weeklyReview.focus.save'))
    await waitFor(() => expect(harness.onClose).toHaveBeenCalledWith('weekSaved'))
    expect(await harness.repositories.focus.listFocus('2026-11-01', '2026-12-31')).toMatchObject([
      { weekStart: '2026-11-30', pillar: 'familyFriends', action: 'familyFriends.callSomeone', progressDays: 0 },
    ])
  })

  it.each([
    ['2025-08-01', true],
    [null, false],
  ])('the quarterly review and a waist from %s: asked %s', async (waistDay, isAsked) => {
    await renderReview({
      ...known,
      completedAt: new Date(2025, 6, 20, 10, 0).toISOString(),
      seed: async (db) => {
        await known.seed?.(db)
        // The monthly questions, answered two weeks ago, would come instead: one extra block per review.
        const answered = [['who5', '2026-11-15', 15], ['weight', '2026-11-15', 75], ...(waistDay ? [['waist', waistDay, 90]] : [])]
        for (const [type, day, value] of answered) {
          await db.run('INSERT INTO periodic_answers (id, answer_type, answered_on, value, updated_at) VALUES (?, ?, ?, ?, ?)', [`${type}`, `${type}`, `${day}`, Number(value), 't'])
        }
      },
    })
    await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
    const seen: string[] = []
    while (!screen.queryByTestId('weeklyReview.focus')) {
      for (const id of ['weeklyReview.groups', 'weeklyReview.waist']) if (screen.queryByTestId(id)) seen.push(id)
      await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
    }
    // "Groups" shows that this is a quarterly review.
    expect(seen).toEqual(['weeklyReview.groups', ...(isAsked ? ['weeklyReview.waist'] : [])])
  })

  // RF-250: only the database knows of the "no". The review closes once, and the toast says why.
  it.each([
    ['close people', 'weeklyReview.closePeople', ['weeklyReview.closePeople.answer.3to5']],
    ['groups', 'weeklyReview.groups', ['weeklyReview.groups.answer.no']],
    ['the last purpose statement', 'weeklyReview.purpose', ['weeklyReview.purpose.answer.4', 'weeklyReview.purpose.answer.3']],
  ])('%s, and the health agreement stopped counting: nothing is stored, and the review closes with the toast', async (_name, screenId, taps) => {
    const harness = await renderReview({
      ...known,
      completedAt: new Date(2025, 6, 20, 10, 0).toISOString(),
      seed: async (db) => {
        await known.seed?.(db)
        for (const [type, value] of [['who5', 15], ['weight', 75]] as const) {
          await db.run('INSERT INTO periodic_answers (id, answer_type, answered_on, value, updated_at) VALUES (?, ?, ?, ?, ?)', [type, type, '2026-11-15', value, 't'])
        }
      },
    })
    const periodic = () => harness.repositories.periodicAnswers.listAnswers('2020-01-01')
    const before = await periodic()
    await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
    while (!screen.queryByTestId(screenId)) await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
    await storeHealthDecision(harness.db, { granted: false, recordedAt: reviewSunday.toISOString() })
    for (const [index, tap] of taps.entries()) {
      // The second statement comes by itself, a moment after the first answer.
      if (index > 0) await screen.findByTestId('weeklyReview.purpose.statement2')
      await fireEvent.press(await screen.findByTestId(tap))
    }
    await waitFor(() => expect(harness.onClose).toHaveBeenCalledTimes(1))
    expect(harness.onClose).toHaveBeenCalledWith(null)
    expect(notSavedToast.current()).toBe('healthOff')
    expect(await periodic()).toEqual(before)
    notSavedToast.dismiss()
  })

  // Section 6.2: no weight question for someone whose scale sends it to the health app.
  describe('the monthly weight question and a weight from the health app', () => {
    // Setup's 75 kg is from 1 October, so the question is due.
    const openWith = (healthWeight: string | null) =>
      renderReview({
        ...known,
        completedAt: new Date(2026, 9, 1, 10, 0).toISOString(),
        seed: async (db) => {
          await known.seed?.(db)
          if (healthWeight) await db.run(`INSERT INTO health_daily (id, day, weight_kg, weight_deleted, updated_at) VALUES ('h-1', ${healthWeight}, 't')`)
        },
      })
    const walkToFocus = async () => {
      await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
      let isAsked = false
      while (!screen.queryByTestId('weeklyReview.focus')) {
        isAsked ||= screen.queryByTestId('weeklyReview.weight.field') !== null
        await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
      }
      return isAsked
    }

    it.each([
      ['none', null, true],
      ['one from 36 days ago', "'2026-10-24', 72.4, 0", true],
      ['one from 35 days ago', "'2026-10-25', 72.4, 0", false],
      ['one deleted here', "'2026-11-28', NULL, 1", true],
    ])('%s', async (_name, healthWeight, isAsked) => {
      await openWith(healthWeight)
      expect(await walkToFocus()).toBe(isAsked)
    })

    it('not asked: the week is done as usual, and nothing is saved as an answer', async () => {
      const harness = await openWith("'2026-11-28', 72.4, 0")
      expect(await walkToFocus()).toBe(false)
      await fireEvent.press(screen.getByTestId('weeklyReview.focus.save'))
      await waitFor(() => expect(harness.onClose).toHaveBeenCalledWith('weekSaved'))
      expect((await loadWeek(harness))?.completedAt).toBe(reviewSunday.toISOString())
      expect(await harness.repositories.periodicAnswers.listAnswers('2020-01-01')).toEqual([])
      const [review] = await harness.db.getAll<{ value: string }>("SELECT value FROM weekly_review_state WHERE key = 'review'")
      expect(JSON.parse(review?.value ?? '{}').plan.screens).not.toContain('weight')
    })
  })

  // Reviews on Sunday 29 November and, after a change, on Saturday 5 December. The focus was chosen on Friday 27 November.
  it.each([
    ['saved, and it wrote no focus: the focus has ended', 't', []],
    ['skipped: the focus still runs and is carried on', null, ['activity.walkAfterLunch']],
  ])('a short week after a review that was %s', async (_name, completedAt, saved) => {
    const history = withReviewDay(historyFromSetup('sun'), { fromDay: '2026-12-05', day: 'sat' })
    const harness = await renderReview({
      ...known,
      now: new Date(2026, 11, 5, 15, 0),
      openReviewDays: async () => ({ load: async () => history, change: async () => undefined }),
      seed: async (db) => {
        await known.seed?.(db)
        await db.run("INSERT INTO focus (id, week_start, pillar, action, updated_at) VALUES ('f', '2026-11-27', 'activity', 'activity.walkAfterLunch', 't')")
        await db.run("INSERT INTO weekly_answers (id, week_start, completed_at, updated_at) VALUES ('w', '2026-11-23', ?, 't')", [completedAt])
      },
    })
    await screen.findByTestId('weeklyReview.continue')
    expect(screen.queryAllByTestId('weeklyReview.week.focusResult')).toHaveLength(saved.length)
    await fireEvent.press(screen.getByTestId('weeklyReview.continue'))
    while (!screen.queryByTestId('weeklyReview.focus')) await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.focus.save'))
    await waitFor(() => expect(harness.onClose).toHaveBeenCalledWith('weekSaved'))
    expect((await harness.repositories.focus.listFocus('2026-12-06', '2026-12-31')).map(({ action }) => action)).toEqual(saved)
  })

  // Step 1 names only a focus of this week, never the area from setup (Kataoka, 1 Jan 2027).
  it.each([
    ['a focus that ended with the last review, in a normal week', '2026-11-23'],
    ['no focus yet', null],
  ])('step 1 has no focus card with %s', async (_name, focusStart) => {
    await renderReview({
      ...known,
      now: new Date(2026, 11, 6, 15, 0),
      seed: async (db) => {
        await known.seed?.(db)
        if (focusStart) await db.run("INSERT INTO focus (id, week_start, pillar, action, updated_at) VALUES ('f', ?, 'activity', 'activity.walkAfterLunch', 't')", [focusStart])
        await db.run("INSERT INTO weekly_answers (id, week_start, completed_at, updated_at) VALUES ('w', '2026-11-23', 't', 't')")
      },
    })
    await screen.findByTestId('weeklyReview.continue')
    expect(screen.queryByTestId('weeklyReview.week.focusResult')).toBeNull()
  })

  // Section 8 with an active quit plan (Halimat, #167): a Smoke-free focus finishes its week and is never carried on.
  describe('a Smoke-free focus this week', () => {
    // A former smoker: `cravingPlan` is theirs to keep (8.2).
    const withSmokeFreeFocus: WeeklyReviewSetup = {
      ...known,
      onboarding: { ...known.onboarding, tobacco: { ...emptyTobacco, status: 'usedTo', stoppedAgo: '1to5', smokeAtHome: false } },
      seed: async (db) => {
        await known.seed?.(db)
        await db.run(
          "INSERT INTO focus (id, week_start, pillar, action, updated_at) VALUES ('f', '2026-11-23', 'smokeFree', 'smokeFree.cravingPlan', 't')",
        )
      },
    }
    const activePlan = { activeQuitDate: '2026-11-25', product: 'cigarettes' } as unknown as QuitPlanContextValue

    const reachFocusStep = async (plan: QuitPlanContextValue | null, setup: WeeklyReviewSetup = withSmokeFreeFocus) => {
      const harness = await setUpWeeklyReview(setup)
      const onClose = jest.fn()
      await render(
        <harness.Providers>
          <QuitPlanContext.Provider value={plan}>
            <WeeklyReviewScreen mode="review" onClose={onClose} onNeedHelp={jest.fn()} onOpenQuitPlan={jest.fn()} onOpenPaywall={jest.fn()} onOpenScoreReason={jest.fn()} />
          </QuitPlanContext.Provider>
        </harness.Providers>,
      )
      await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
      while (!screen.queryByTestId('weeklyReview.focus')) await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
      return { ...harness, onClose }
    }

    it('without a plan, "Keep this week\'s focus" is offered and nothing ticked copies it forward', async () => {
      const harness = await reachFocusStep(null)
      expect(screen.getByTestId('weeklyReview.focus.keep')).toBeTruthy()
      await fireEvent.press(screen.getByTestId('weeklyReview.focus.save'))
      await waitFor(() => expect(harness.onClose).toHaveBeenCalledWith('weekSaved'))
      expect(await harness.repositories.focus.listFocus('2026-11-30', '2026-12-31')).toMatchObject([{ pillar: 'smokeFree', action: 'smokeFree.cravingPlan' }])
    })

    it('RF-112: a never-smoker is not offered "Keep" for a stored `cravingPlan` focus, and nothing ticked writes no row', async () => {
      const neverSmoked: WeeklyReviewSetup = { ...withSmokeFreeFocus, onboarding: known.onboarding }
      const harness = await reachFocusStep(null, neverSmoked)
      expect(screen.queryByTestId('weeklyReview.focus.keep')).toBeNull()
      await fireEvent.press(screen.getByTestId('weeklyReview.focus.save'))
      await waitFor(() => expect(harness.onClose).toHaveBeenCalledWith('weekSaved'))
      expect(await harness.repositories.focus.listFocus('2026-11-30', '2026-12-31')).toEqual([])
    })

    it('(a) with an active plan there is no "Keep this week\'s focus"; (b) nothing ticked writes no focus row', async () => {
      const harness = await reachFocusStep(activePlan)
      expect(screen.queryByTestId('weeklyReview.focus.keep')).toBeNull()
      await fireEvent.press(screen.getByTestId('weeklyReview.focus.save'))
      await waitFor(() => expect(harness.onClose).toHaveBeenCalledWith('weekSaved'))
      expect(await harness.repositories.focus.listFocus('2026-11-30', '2026-12-31')).toEqual([])
    })
  })

  // Weekly review 8.1 through the real wiring (RF-112, Hirao): `useFocusOffer(week.focusWeekStart)` and the provider's
  // `recentDays` from `focus_days`. "Try something new together" is a one-off with no person guard.
  describe('a one-off counted in the last focus weeks (8.1)', () => {
    const tryNew = 'familyFriends.trySomething'
    const tryNewLabel = en.focusIdea.familyFriends.trySomething
    const seedFocus = async (db: SqlDatabase, weeks: { weekStart: string; action: string; countedOn?: string }[]) => {
      for (const { weekStart: start, action } of weeks) {
        await db.run(`INSERT INTO focus (id, week_start, pillar, action, updated_at) VALUES ('f-${start}', '${start}', '${action.split('.')[0]}', '${action}', 't')`)
      }
      let id = 0
      const counted = weeks.flatMap(({ weekStart: start, action, countedOn }) =>
        countedOn ? [{ weekStart: start, day: countedOn, action, source: 'tap' as const, markedOn: countedOn }] : [],
      )
      await createFocusDaysRepository(db).insertFocusDays(counted, { updatedAt: 't', newId: () => `seed-${(id += 1)}` })
    }
    const reachFocusStep = async (setup: WeeklyReviewSetup) => {
      const harness = await setUpWeeklyReview(setup)
      const onClose = jest.fn()
      await render(
        <harness.Providers>
          <WeeklyReviewScreen mode="review" onClose={onClose} onNeedHelp={jest.fn()} onOpenQuitPlan={jest.fn()} onOpenPaywall={jest.fn()} onOpenScoreReason={jest.fn()} />
        </harness.Providers>,
      )
      await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
      while (!screen.queryByTestId('weeklyReview.focus')) await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
      return { ...harness, onClose }
    }
    const openFamilyIdeas = async () => {
      await fireEvent.press(await screen.findByTestId('weeklyReview.focus.otherArea'))
      await fireEvent.press(await screen.findByTestId('weeklyReview.areaPicker.area.familyFriends'))
      await screen.findByTestId('weeklyReview.focus.idea0')
    }
    // Five rows back from next week (30 Nov): the 4 before it are 2, 9, 16 and 23 Nov.
    const history = (doneWeek: string) => [
      ...['2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16']
        .filter((start) => start !== doneWeek)
        .map((start) => ({ weekStart: start, action: 'mood.goodThing' })),
      { weekStart: doneWeek, action: tryNew, countedOn: addOneDay(doneWeek) },
      { weekStart: '2026-11-23', action: 'mood.goodThing' },
    ]
    const addOneDay = (day: string) => `${day.slice(0, 8)}${String(Number(day.slice(8)) + 1).padStart(2, '0')}`

    it('done this week: no "Keep", not among the ideas, and nothing ticked writes no row', async () => {
      const harness = await reachFocusStep({
        ...known,
        seed: async (db) => {
          await known.seed?.(db)
          await seedFocus(db, [{ weekStart: '2026-11-23', action: tryNew, countedOn: '2026-11-25' }])
        },
      })
      await screen.findByTestId('weeklyReview.focus.save')
      expect(screen.queryByTestId('weeklyReview.focus.keep')).toBeNull()
      await openFamilyIdeas()
      expect(screen.queryByText(tryNewLabel)).toBeNull()
      expect(screen.queryByTestId('weeklyReview.focus.keep')).toBeNull()
      await fireEvent.press(screen.getByTestId('weeklyReview.focus.save'))
      await waitFor(() => expect(harness.onClose).toHaveBeenCalledWith('weekSaved'))
      expect(await harness.repositories.focus.listFocus('2026-11-30', '2026-12-31')).toEqual([])
    })

    it('done 4 focus rows before next week: still held back; done 5 rows before: offered again', async () => {
      await reachFocusStep({ ...known, seed: async (db) => {
        await known.seed?.(db)
        await seedFocus(db, history('2026-11-02'))
      } })
      await openFamilyIdeas()
      expect(screen.queryByText(tryNewLabel)).toBeNull()
      await screen.unmount()

      await reachFocusStep({ ...known, seed: async (db) => {
        await known.seed?.(db)
        await seedFocus(db, history('2026-10-26'))
      } })
      await openFamilyIdeas()
      expect(screen.getByText(tryNewLabel)).toBeTruthy()
    })

    it('RF-112 note 9: "Loading…" and no "Save my week" until the recent days are read, so the one-off never flashes up', async () => {
      let release: () => void = () => undefined
      const gate = new Promise<void>((resolve) => {
        release = resolve
      })
      // Done last week, so only the older weeks' read knows about it.
      const base = createMemoryFocusDaysStore([{ id: 'd1', weekStart: '2026-11-16', day: '2026-11-17', action: tryNew, source: 'tap', markedOn: '2026-11-17' }])
      // The counting week reads at once; the older weeks wait for the gate.
      const store: FocusDaysStore = {
        ...base,
        listFocusDays: async (start) => {
          if (start !== '2026-11-23') await gate
          return base.listFocusDays(start)
        },
      }
      await reachFocusStep({
        ...known,
        focusDaysStore: store,
        seed: async (db) => {
          await known.seed?.(db)
          await seedFocus(db, [
            { weekStart: '2026-11-16', action: tryNew },
            { weekStart: '2026-11-23', action: 'mood.goodThing' },
          ])
        },
      })
      expect(await screen.findByTestId('weeklyReview.focus.loading')).toBeTruthy()
      expect(screen.queryByTestId('weeklyReview.focus.save')).toBeNull()
      expect(screen.queryByTestId('weeklyReview.focus.keep')).toBeNull()
      expect(screen.queryByTestId('weeklyReview.focus.idea0')).toBeNull()
      await act(async () => release())
      expect(await screen.findByTestId('weeklyReview.focus.save')).toBeTruthy()
      expect(screen.queryByTestId('weeklyReview.focus.loading')).toBeNull()
      await openFamilyIdeas()
      expect(screen.queryByText(tryNewLabel)).toBeNull()
    })
  })

  it('the first review asks "Your typical day" and moves on by itself after an answer', async () => {
    await renderReview({ ...known, seed: undefined })
    await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
    expect(await screen.findByTestId('weeklyReview.typicalDay')).toBeTruthy()
    // Answer-button screens have no footer (no screen reader in tests).
    expect(screen.queryByTestId('weeklyReview.continue')).toBeNull()
    await fireEvent.press(screen.getByTestId('weeklyReview.typicalDay.option.notWorking'))
    expect(await screen.findByTestId('weeklyReview.social')).toBeTruthy()
  })

  // Both only help with Activity, which isn't measured for these people (PRD-002; Dr. Fatima, 31 Dec 2026).
  describe('"Your typical day" and "Sitting and TV" need a "No" to the wheelchair question', () => {
    const savedAt = (screens: readonly string[], reached: string) => JSON.stringify({ plan: { weekStart, screens }, reached: { weekStart, screen: reached } })
    const setupWith = (wheelchair: boolean | null, saved: string | null = null): WeeklyReviewSetup => ({
      onboarding: { ...knownOnboarding, profile: { ...knownProfile, wheelchair } },
      seed: async (db) => {
        if (saved) await db.run(`INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('review', '${saved}', 't')`)
      },
    })
    const fullPlan = ['week', 'typicalDay', 'social', 'strength', 'sitting', 'otherDays', 'focus']

    it.each([
      [true, 'weeklyReview.social'],
      [null, 'weeklyReview.social'],
      [false, 'weeklyReview.typicalDay'],
    ])('the first review after answer %s goes on with %s', async (wheelchair, next) => {
      await renderReview(setupWith(wheelchair))
      await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
      expect(await screen.findByTestId(next)).toBeTruthy()
    })

    it('a saved answer stays when the question isn\'t asked', async () => {
      const setup = setupWith(true)
      const { db } = await renderReview({ ...setup, seed: known.seed })
      await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
      await screen.findByTestId('weeklyReview.social')
      expect(await db.getAll("SELECT value FROM weekly_review_state WHERE key = 'typicalDay'")).toEqual([{ value: 'mostlySitting' }])
    })

    it.each([
      ['typicalDay', true, 'weeklyReview.social'],
      ['typicalDay', null, 'weeklyReview.social'],
      ['typicalDay', false, 'weeklyReview.typicalDay'],
      ['sitting', true, 'weeklyReview.otherDays.group0'],
      ['sitting', null, 'weeklyReview.otherDays.group0'],
      ['sitting', false, 'weeklyReview.sitting.sitting.increase'],
    ])('a review left at %s opens again after answer %s at %s', async (reached, wheelchair, next) => {
      const { db } = await renderReview(setupWith(wheelchair, savedAt(fullPlan, reached)))
      expect(await screen.findByTestId(next)).toBeTruthy()
      expect(screen.queryByTestId('weeklyReview.week')).toBeNull()
      if (wheelchair === false) return
      // The next opening starts there too, and "Change answers" has the same screens.
      await waitFor(async () => {
        const [row] = await db.getAll<{ value: string }>("SELECT value FROM weekly_review_state WHERE key = 'review'")
        const saved = JSON.parse(row!.value)
        expect(saved.reached.screen).toBe(reached === 'sitting' ? 'otherDays' : 'social')
        expect(saved.plan.screens).toEqual(['week', 'social', 'strength', 'otherDays', 'focus'])
      })
    })
  })

  it('test 27: with score consent off there is no review', async () => {
    const harness = await renderReview({ ...known, consent: false })
    await waitFor(() => expect(harness.onClose).toHaveBeenCalledWith(null))
    expect(screen.queryByTestId('weeklyReview.week')).toBeNull()
  })

  it('test 24: "Change answers" opens at the first question with the hint; "Done" closes with "Changes saved."', async () => {
    const harness = await renderReview(
      {
        ...known,
        seed: async (db) => {
          await known.seed?.(db)
          await db.run(`INSERT INTO weekly_answers (id, week_start, social_days, completed_at, updated_at) VALUES ('w', '${weekStart}', 2, 't', 't')`)
        },
      },
      'edit',
    )
    expect(await screen.findByTestId('weeklyReview.social')).toBeTruthy()
    expect(screen.getByTestId('weeklyReview.edit.hint')).toHaveTextContent('You can change these until Sunday.')
    expect(screen.getByTestId('weeklyReview.social.days.value').props.accessibilityValue).toEqual({ text: '2\u00A0days' })
    await fireEvent.press(screen.getByTestId('weeklyReview.skip'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.edit.done'))
    expect(harness.onClose).toHaveBeenCalledWith('changesSaved')
  })

  it.each([
    ['saved', true],
    ['not saved', false],
  ])('an answer changed while "Done" waits for the one before: it closes only once that is saved too (%s)', async (_name, isSaved) => {
    const plan = JSON.stringify({ plan: { weekStart, screens: ['week', 'groups', 'focus'] }, reached: { weekStart, screen: 'focus' } })
    const harness = await renderReview(
      {
        ...known,
        seed: async (db) => {
          await known.seed?.(db)
          await db.run(`INSERT INTO weekly_answers (id, week_start, completed_at, updated_at) VALUES ('w', '${weekStart}', 't', 't')`)
          await db.run(`INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('review', '${plan}', 't')`)
        },
      },
      'edit',
    )
    const ends: ((isOk: boolean) => void)[] = []
    const { savePeriodic } = harness.weeklyReviewStore
    jest.spyOn(harness.weeklyReviewStore, 'savePeriodic').mockImplementation(async (...values) => {
      if (!(await new Promise<boolean>((resolve) => ends.push(resolve)))) throw new Error('disk')
      return savePeriodic(...values)
    })
    const pause = () => act(async () => new Promise((resolve) => setTimeout(resolve, 600)))
    await fireEvent.press(await screen.findByTestId('weeklyReview.groups.answer.yes'))
    // It moves on by itself, which is "Done" on the last page.
    await pause()
    await fireEvent.press(screen.getByTestId('weeklyReview.groups.answer.no'))
    await act(async () => ends[0]?.(true))
    await pause()
    expect(ends).toHaveLength(2)
    expect(harness.onClose).not.toHaveBeenCalled()
    await act(async () => ends[1]?.(isSaved))
    await pause()
    expect(harness.onClose.mock.calls).toEqual(isSaved ? [['changesSaved']] : [])
  })
})

describe('large text (section 15)', () => {
  it('Back is the chevron alone, the block name is dropped, and TV appears after sitting has a value', async () => {
    mockFontScale = 2
    await renderReview()
    expect(screen.queryByText('Back')).toBeNull()
    await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
    expect(await screen.findByTestId('weeklyReview.stepLine')).toHaveTextContent('1 of 4')
    expect(screen.getByTestId('weeklyReview.stepLine').props.accessibilityLabel).toBe("This week's questions · 1 of 4")
    await fireEvent.press(screen.getByTestId('weeklyReview.skip'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
    expect(await screen.findByTestId('weeklyReview.sitting.sitting.increase')).toBeTruthy()
    expect(screen.queryByTestId('weeklyReview.sitting.tv.increase')).toBeNull()
    // Continue with sitting empty shows TV on its own first.
    await fireEvent.press(screen.getByTestId('weeklyReview.continue'))
    expect(await screen.findByTestId('weeklyReview.sitting.tv.increase')).toBeTruthy()
    expect(screen.queryByTestId('weeklyReview.sitting.sitting.increase')).toBeNull()
  })
})

describe('Home review card (K1)', () => {
  const renderHome = async (setup: WeeklyReviewSetup) => {
    const harness = await setUpWeeklyReview(setup)
    await render(
      <harness.Providers>
        <HomeScreen onOpen={jest.fn()} />
      </harness.Providers>,
    )
    await screen.findByTestId('home.today')
    return harness
  }

  it('shows on review day before the review is opened', async () => {
    await renderHome(known)
    expect(await screen.findByText('Your weekly review is ready · about 1 minute')).toBeTruthy()
  })

  it('reads "Finish your weekly review" after the review was opened', async () => {
    await renderHome({
      ...known,
      seed: async (db) => {
        await db.run(
          `INSERT INTO weekly_review_state (key, value, updated_at) VALUES ('review', '{"reached":{"weekStart":"${weekStart}","screen":"social"}}', 't')`,
        )
      },
    })
    expect(await screen.findByText('Finish your weekly review')).toBeTruthy()
  })

  it('is gone after "Save my week"; the new focus shows "Starts tomorrow"', async () => {
    await renderHome({
      ...known,
      seed: async (db) => {
        await db.run(`INSERT INTO weekly_answers (id, week_start, completed_at, updated_at) VALUES ('w', '${weekStart}', 't', 't')`)
        await db.run("INSERT INTO focus (id, week_start, pillar, action, updated_at) VALUES ('f', '2026-11-30', 'sleep', 'sleep.sameBedtime', 't')")
      },
    })
    expect(await screen.findByText('Go to bed at about the same time each night')).toBeTruthy()
    expect(screen.queryByTestId('home.review')).toBeNull()
    expect(screen.getByTestId('home.focus.progress')).toHaveTextContent('Starts tomorrow')
  })

  it('shows a focus chosen on another phone once sync pulls it, without a restart', async () => {
    const harness = await renderHome({
      ...known,
      seed: async (db) => {
        await db.run(`INSERT INTO weekly_answers (id, week_start, completed_at, updated_at) VALUES ('w', '${weekStart}', 't', 't')`)
      },
    })
    expect(screen.queryByText('Go to bed at about the same time each night')).toBeNull()
    // What a pull of the focus table writes, then the change notice.
    await harness.db.run("INSERT INTO focus (id, week_start, pillar, action, updated_at) VALUES ('f', '2026-11-30', 'sleep', 'sleep.sameBedtime', 't')")
    await act(async () => harness.pullFromOtherPhone())
    expect(await screen.findByText('Go to bed at about the same time each night')).toBeTruthy()
    expect(screen.getByTestId('home.focus.progress')).toHaveTextContent('Starts tomorrow')
  })

  it('shows weekly answers given on another phone: the review card goes once that week is saved there', async () => {
    const harness = await renderHome(known)
    expect(await screen.findByText('Your weekly review is ready · about 1 minute')).toBeTruthy()
    await harness.db.run(`INSERT INTO weekly_answers (id, week_start, completed_at, updated_at) VALUES ('w', '${weekStart}', 't', 't')`)
    await act(async () => harness.pullFromOtherPhone())
    await waitFor(() => expect(screen.queryByTestId('home.review')).toBeNull())
  })
})

// RF-53 follow-up (Hirao, #382): onboarding at 02:00 on Saturday 28 Nov belongs to check-in day Friday 27 Nov, so
// Sunday 29 Nov is onboarding day 3. Home's card and the review behind it must count the same day.
describe('onboarding finished between 00:00 and 04:00 (RF-53 follow-up)', () => {
  it('02:00 on Saturday, Sunday review day: Home shows the card and the review screen opens a review', async () => {
    const harness = await setUpWeeklyReview({ ...known, completedAt: new Date(2026, 10, 28, 2, 0).toISOString() })
    const home = await render(
      <harness.Providers>
        <HomeScreen onOpen={jest.fn()} />
      </harness.Providers>,
    )
    expect(await screen.findByText('Your weekly review is ready · about 1 minute')).toBeTruthy()
    await home.unmount()

    const onClose = jest.fn()
    await render(
      <harness.Providers>
        <WeeklyReviewScreen mode="review" onClose={onClose} onNeedHelp={jest.fn()} onOpenQuitPlan={jest.fn()} onOpenPaywall={jest.fn()} onOpenScoreReason={jest.fn()} />
      </harness.Providers>,
    )
    expect(await screen.findByTestId('weeklyReview.week')).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
  })
})

// MF-19: the focus result on step 1 counts the same focus_days rows as Home and focus detail (architecture 5.3.6),
// never the old focus.progress_days counter, which nothing on the phone updates.
describe('step 1 focus result (MF-19)', () => {
  const vegetables = 'body.halfPlateVegetables'
  const tap = (weekStart: string, day: string, action = vegetables) => ({ weekStart, day, action, source: 'tap' as const, markedOn: day })
  const withFocus = (
    focusWeekStart: string,
    action: string,
    days: ReturnType<typeof tap>[],
    extra: Partial<WeeklyReviewSetup> = {},
  ): WeeklyReviewSetup => ({
    ...known,
    ...extra,
    seed: async (db) => {
      await known.seed?.(db)
      await db.run(
        `INSERT INTO focus (id, week_start, pillar, action, updated_at) VALUES ('f', '${focusWeekStart}', '${action.split('.')[0]}', '${action}', 't')`,
      )
      if (days.length > 0) await createFocusDaysRepository(db).insertFocusDays(days, { updatedAt: 't', newId: (() => { let id = 0; return () => `fd-${(id += 1)}` })() })
    },
  })
  // Persona A: onboarding on Friday 27 November with "Fill half your plate with vegetables" (its week starts that day),
  // "Done today" on Friday, the first review on Sunday 29 November (onboarding day 3).
  const personaA = (days: ReturnType<typeof tap>[]) =>
    withFocus('2026-11-27', vegetables, days, { completedAt: new Date(2026, 10, 27, 10, 0).toISOString() })

  it('one day counted on Friday, review on Sunday: the bar and "1 of 5 days"', async () => {
    await renderReview(personaA([tap('2026-11-27', '2026-11-27')]))
    const card = await screen.findByTestId('weeklyReview.week.focusResult')
    expect(card).toHaveTextContent('Fill half your plate with vegetables', { exact: false })
    expect(screen.getByTestId('weeklyReview.week.focusBar')).toBeOnTheScreen()
    expect(screen.getByTestId('weeklyReview.week.focusDays')).toHaveTextContent('1 of 5 days')
  })

  it('Home shows the same count for the same rows on the review day', async () => {
    const harness = await setUpWeeklyReview(personaA([tap('2026-11-27', '2026-11-27')]))
    await render(
      <harness.Providers>
        <HomeScreen onOpen={jest.fn()} />
      </harness.Providers>,
    )
    expect(await screen.findByTestId('home.focus.progress')).toHaveTextContent('1 of 5 days')
  })

  it('with no counted day: the action only, no bar and no count', async () => {
    await renderReview(personaA([]))
    const card = await screen.findByTestId('weeklyReview.week.focusResult')
    expect(card).toHaveTextContent('Fill half your plate with vegetables', { exact: false })
    expect(screen.queryByTestId('weeklyReview.week.focusBar')).toBeNull()
    expect(screen.queryByTestId('weeklyReview.week.focusDays')).toBeNull()
  })

  it('counts only this focus week\'s days of this action: last week\'s days and an earlier action do not count', async () => {
    const walk = 'activity.walkAfterLunch'
    await renderReview(
      withFocus('2026-11-23', walk, [
        tap('2026-11-23', '2026-11-24', walk),
        tap('2026-11-23', '2026-11-25', walk),
        // The same day counted on two phones counts once.
        tap('2026-11-23', '2026-11-25', walk),
        // Last week's focus row, same action, before this week started.
        tap('2026-11-16', '2026-11-22', walk),
        // An action replaced earlier this week: its days stay stored but do not count.
        tap('2026-11-23', '2026-11-23', vegetables),
      ]),
    )
    expect(await screen.findByTestId('weeklyReview.week.focusDays')).toHaveTextContent('2 of 5 days')
  })

  it('the same action re-chosen mid-week counts from counts_from: an earlier day of the week does not count', async () => {
    const walk = 'activity.walkAfterLunch'
    const setup = withFocus('2026-11-23', walk, [
      tap('2026-11-23', '2026-11-24', walk),
      tap('2026-11-23', '2026-11-25', walk),
      tap('2026-11-23', '2026-11-26', walk),
    ])
    await renderReview({
      ...setup,
      seed: async (db) => {
        await setup.seed?.(db)
        // "Make it my focus" on Wednesday 25 November for the action already running: counting starts that day (K2).
        await db.run("UPDATE focus SET counts_from = '2026-11-25' WHERE id = 'f'")
      },
    })
    expect(await screen.findByTestId('weeklyReview.week.focusDays')).toHaveTextContent('2 of 5 days')
  })

  it('the focus days store fails to open: the review still opens, with the action only and no bar', async () => {
    await renderReview({ ...personaA([tap('2026-11-27', '2026-11-27')]), focusDaysOpenFails: true })
    const card = await screen.findByTestId('weeklyReview.week.focusResult')
    expect(card).toHaveTextContent('Fill half your plate with vegetables', { exact: false })
    expect(screen.queryByTestId('weeklyReview.week.focusBar')).toBeNull()
    expect(screen.queryByTestId('weeklyReview.week.focusDays')).toBeNull()
    expect(screen.getByTestId('weeklyReview.continue')).toBeOnTheScreen()
  })
})

describe('skipped week (12.1)', () => {
  it('test 25: the next check-in shows one extra card, saved to the skipped week', async () => {
    const harness = await setUpWeeklyReview({ ...known, now: new Date(2026, 10, 30, 15, 0) })
    await render(
      <harness.Providers>
        <CheckInSheet onClose={jest.fn()} onFinished={jest.fn()} onNeedHelp={jest.fn()} />
      </harness.Providers>,
    )
    expect(await screen.findByTestId('checkIn.catchUp')).toBeTruthy()
    expect(screen.getByTestId('checkIn.catchUp.tag')).toHaveTextContent('From your weekly review · week to 29 November')
    await fireEvent.press(screen.getByTestId('checkIn.catchUp.days.increase'))
    await waitFor(async () => expect(await harness.repositories.weeklyAnswers.loadWeek(weekStart)).toMatchObject({ socialDays: 3 }))
    // Not counted in the check-in's answered line.
    expect(screen.getByText(/^0 of \d+ answered$/)).toBeTruthy()
  })
})

describe('score and storage', () => {
  it('H2: the onboarding strength answer is stored once as the week before the first review week', async () => {
    const harness = await setUpWeeklyReview({
      ...known,
      onboarding: { ...known.onboarding, baseline: { ...emptyBaseline, closePeople: '3-5', strengthDays: '2+' } },
    })
    await render(
      <harness.Providers>
        <HomeScreen onOpen={jest.fn()} />
      </harness.Providers>,
    )
    await screen.findByTestId('home.today')
    // Onboarding on Friday 20 November: its review week is 16-22 November, so the row is for 9 November.
    await waitFor(async () => expect(await harness.repositories.weeklyAnswers.loadWeek('2026-11-09')).toMatchObject({ strengthDays: 2 }))
  })

  // RF-33: "Make it my focus" on screen 8 becomes a real focus row, so Home shows the idea, not only the area.
  describe('the focus chosen in onboarding', () => {
    const renderHomeWith = async (setup: WeeklyReviewSetup) => {
      const harness = await setUpWeeklyReview(setup)
      await render(
        <harness.Providers>
          <HomeScreen onOpen={jest.fn()} />
        </harness.Providers>,
      )
      await screen.findByTestId('home.today')
      return harness
    }
    const reviewState = async (harness: Awaited<ReturnType<typeof setUpWeeklyReview>>) =>
      JSON.parse((await harness.db.getFirst<{ value: string }>("SELECT value FROM weekly_review_state WHERE key = 'review'"))?.value ?? '{}') as {
        onboardingFocusWritten?: boolean
      }
    const chosenToday = {
      ...known,
      onboarding: { ...known.onboarding, focusAction: 'activity.walkAfterDinner' },
      completedAt: new Date(2026, 10, 29, 10, 0).toISOString(),
    }

    it('is saved once as this week\'s focus row, and Home shows the idea', async () => {
      const harness = await renderHomeWith(chosenToday)

      expect(await screen.findByTestId('home.focus.action')).toHaveTextContent(/walk/i)
      expect(screen.getByTestId('home.focus.title')).toHaveTextContent("This week's focus · Activity")
      const rows = await harness.repositories.focus.listFocus('2026-11-01', '2026-12-31')
      expect(rows).toMatchObject([{ pillar: 'activity', action: 'activity.walkAfterDinner', progressDays: 0, dismissedPillars: [] }])

      // Marked as written, so the next start does not save it again.
      await waitFor(async () => expect(await reviewState(harness)).toMatchObject({ onboardingFocusWritten: true }))
    })

    it('is not saved once its first week is over (old answers restored on another phone)', async () => {
      const harness = await renderHomeWith({ ...chosenToday, completedAt: new Date(2026, 10, 20, 10, 0).toISOString() })

      expect(await screen.findByTestId('home.focus.choose')).toBeOnTheScreen()
      expect(await harness.repositories.focus.listFocus('2026-11-01', '2026-12-31')).toEqual([])
    })

    it('does not replace a focus that is already running', async () => {
      const harness = await renderHomeWith({
        ...chosenToday,
        seed: async (db) => {
          await db.run("INSERT INTO focus (id, week_start, pillar, action, updated_at) VALUES ('f', '2026-11-23', 'sleep', 'sleep.sameBedtime', 't')")
        },
      })

      expect(await screen.findByTestId('home.focus.title')).toHaveTextContent("This week's focus · Sleep")
      expect(await harness.repositories.focus.listFocus('2026-11-01', '2026-12-31')).toMatchObject([{ pillar: 'sleep', action: 'sleep.sameBedtime' }])
      await waitFor(async () => expect(await reviewState(harness)).toMatchObject({ onboardingFocusWritten: true }))
    })
  })

  // Dr. Fatima, RF-146.
  describe('the Alcohol ideas in the review', () => {
    // One entry for each check-in day, the oldest first and the review day last.
    const reachFocusStep = async (
      alcohol: 'yes' | 'noOrRarely' | null,
      drinksAnswers: (number | null)[],
      currentAction?: string,
      setup: WeeklyReviewSetup = {},
    ) => {
      const harness = await renderReview({
        ...known,
        // Answers to our three alcohol questions that leave "An alcohol-free day" open.
        onboarding: { ...knownOnboarding, alcohol, drinking: { days: '2', usual: '2', most: '3' } },
        records: drinksAnswers.map((drinks, index) => checkInRecord(addDays('2026-11-29', index - drinksAnswers.length + 1), { drinks })),
        seed: async (db) => {
          await known.seed?.(db)
          await setup.seed?.(db)
          if (currentAction) await db.run(`INSERT INTO focus (id, week_start, pillar, action, updated_at) VALUES ('f', '2026-11-23', 'alcohol', '${currentAction}', 't')`)
        },
        openMealLogs: setup.openMealLogs,
      })
      await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
      while (!screen.queryByTestId('weeklyReview.focus')) await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
      return harness
    }
    const freeDay = 'An alcohol-free day'

    it.each<[string, (number | null)[], boolean]>([
      ['test 2, 7 days answered, drinks on 5', [3, 3, 0, 3, 0, 3, 3], true],
      ['test 3, 7 days answered, drinks on 6', [3, 3, 0, 3, 3, 3, 3], false],
      ['test 4, one day missing', [3, 3, null, 0, 0, 0, 3], false],
    ])('%s: the picker', async (_name, drinksAnswers, isOffered) => {
      await reachFocusStep('yes', drinksAnswers)
      await fireEvent.press(screen.getByTestId('weeklyReview.focus.otherArea'))
      await fireEvent.press(await screen.findByTestId('weeklyReview.areaPicker.area.alcohol'))
      expect(await screen.findByText('Choose a smaller glass')).toBeTruthy()
      expect(screen.getByText('A glass of water between drinks')).toBeTruthy()
      expect(screen.queryByText(freeDay) !== null).toBe(isOffered)
    })

    it.each<[string, (number | null)[], boolean]>([
      ['7 days answered, drinks on 5: "Keep" is there', [3, 3, 0, 3, 0, 3, 3], true],
      ['test 7, answers missing: no "Keep", and nothing ticked copies nothing', [3, 3, null, 0, 0, 0, 3], false],
    ])('already the focus, %s', async (_name, drinksAnswers, isKept) => {
      const harness = await reachFocusStep('yes', drinksAnswers, 'alcohol.oneMoreFreeDay')
      await fireEvent.press(screen.getByTestId('weeklyReview.focus.otherArea'))
      await fireEvent.press(await screen.findByTestId('weeklyReview.areaPicker.area.familyFriends'))
      await screen.findByText('Ideas for Family and friends')
      expect(screen.queryByTestId('weeklyReview.focus.keep') !== null).toBe(isKept)
      await fireEvent.press(screen.getByTestId('weeklyReview.focus.save'))
      await waitFor(() => expect(harness.onClose).toHaveBeenCalledWith('weekSaved'))
      expect(await harness.repositories.focus.listFocus('2026-11-30', '2026-12-31')).toHaveLength(isKept ? 1 : 0)
      // This week's focus is not touched.
      expect(await harness.repositories.focus.listFocus('2026-11-23', '2026-11-29')).toMatchObject([{ action: 'alcohol.oneMoreFreeDay' }])
    })

    // Friday 27 November: the answer is "None", and 4 g were logged with Snap or say.
    const logOnFriday = async (db: SqlDatabase) => {
      const log = { goodGroups: [], limitGroups: [], alcoholGrams: 4, source: 'photo' as const }
      await createFoodDayRepository(db).addLog('2026-11-27', log, { updatedAt: 't', newId: () => 'log-1' })
    }

    it('RF-147: a drink logged on a "None" day makes it the sixth: not in the picker', async () => {
      await reachFocusStep('yes', [3, 3, 0, 3, 0, 3, 3], undefined, { seed: logOnFriday })
      await fireEvent.press(screen.getByTestId('weeklyReview.focus.otherArea'))
      await fireEvent.press(await screen.findByTestId('weeklyReview.areaPicker.area.alcohol'))
      expect(await screen.findByText('Choose a smaller glass')).toBeTruthy()
      expect(screen.queryByText(freeDay)).toBeNull()
    })

    it('RF-147: already the focus, and a logged drink makes six days: no "Keep", and this week stays as it is', async () => {
      const harness = await reachFocusStep('yes', [3, 3, 0, 3, 0, 3, 3], 'alcohol.oneMoreFreeDay', { seed: logOnFriday })
      await fireEvent.press(screen.getByTestId('weeklyReview.focus.otherArea'))
      await fireEvent.press(await screen.findByTestId('weeklyReview.areaPicker.area.familyFriends'))
      await screen.findByText('Ideas for Family and friends')
      expect(screen.queryByTestId('weeklyReview.focus.keep')).toBeNull()
      expect(await harness.repositories.focus.listFocus('2026-11-23', '2026-11-29')).toMatchObject([{ action: 'alcohol.oneMoreFreeDay' }])
    })

    it('RF-147: while the logs load, no ideas and no "Save"; then both', async () => {
      const store = createMemoryMealLogStore()
      let letLogsLoad: () => void = () => undefined
      const held = new Promise<void>((resolve) => (letLogsLoad = resolve))
      const openMealLogs = async () => {
        await held
        return store
      }
      await renderReview({ ...known, openMealLogs })
      await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
      while (!screen.queryByTestId('weeklyReview.focus.loading')) await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
      expect(screen.queryByTestId('weeklyReview.focus.save')).toBeNull()
      await act(async () => letLogsLoad())
      expect(await screen.findByTestId('weeklyReview.focus.save')).toBeTruthy()
      expect(screen.queryByTestId('weeklyReview.focus.loading')).toBeNull()
    })

    it.each(['noOrRarely', null] as const)('test 8, setup answer %s: Alcohol is not suggested and not an area to choose', async (alcohol) => {
      await reachFocusStep(alcohol, [])
      for (const label of [freeDay, 'Choose a smaller glass', 'A glass of water between drinks']) expect(screen.queryByText(label)).toBeNull()
      await fireEvent.press(screen.getByTestId('weeklyReview.focus.otherArea'))
      expect(await screen.findByTestId('weeklyReview.areaPicker.area.familyFriends')).toBeTruthy()
      expect(screen.queryByTestId('weeklyReview.areaPicker.area.alcohol')).toBeNull()
    })
  })

  // Compliance 6.3 and F3 (review finding RF-02): with a low BMI there is no Body focus on any path.
  describe('a Body focus this week', () => {
    const withBodyFocus = (weightKg: number | null, heightCm: number | null = 175): WeeklyReviewSetup => ({
      ...known,
      onboarding: { ...knownOnboarding, profile: { ...knownProfile, heightCm, weightKg } },
      seed: async (db) => {
        await known.seed?.(db)
        await db.run("INSERT INTO focus (id, week_start, pillar, action, updated_at) VALUES ('f', '2026-11-23', 'body', 'body.eatSlowly', 't')")
      },
    })
    const bodyIdeas = ['Fill half your plate with vegetables', 'Eat slowly, away from screens', 'A short walk after your main meal']

    const reachFocusStep = async (weightKg: number | null, heightCm: number | null = 175) => {
      const harness = await renderReview(withBodyFocus(weightKg, heightCm))
      await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
      while (!screen.queryByTestId('weeklyReview.focus')) await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
      return harness
    }

    it('low BMI (17.0): no Body idea or suggestion, no "Keep", Body not offered as an area, nothing ticked writes no row', async () => {
      const harness = await reachFocusStep(52)
      expect(screen.queryByText('Ideas for Body')).toBeNull()
      for (const label of bodyIdeas) expect(screen.queryByText(label)).toBeNull()
      expect(screen.queryByTestId('weeklyReview.focus.keep')).toBeNull()
      await fireEvent.press(screen.getByTestId('weeklyReview.focus.otherArea'))
      expect(await screen.findByTestId('weeklyReview.areaPicker.area.familyFriends')).toBeTruthy()
      expect(screen.queryByTestId('weeklyReview.areaPicker.area.body')).toBeNull()
      await fireEvent.press(screen.getByTestId('weeklyReview.areaPicker.area.familyFriends'))
      await fireEvent.press(await screen.findByTestId('weeklyReview.focus.save'))
      await waitFor(() => expect(harness.onClose).toHaveBeenCalledWith('weekSaved'))
      expect(await harness.repositories.focus.listFocus('2026-11-30', '2026-12-31')).toEqual([])
    })

    // Compliance 6.3 item 1 (26 Dec 2026): the last known weight protects, however old, until a newer one or a deletion.
    const typedWeight = (id: string, day: string, kg: number, deleted = 0) =>
      `INSERT INTO periodic_answers (id, answer_type, answered_on, value, updated_at, deleted) VALUES ('${id}', 'weight', '${day}', ${kg}, 't', ${deleted})`
    const reachFocusStepWith = async (setupWeightKg: number | null, rows: string[], completedAt = new Date(2025, 0, 5, 10, 0).toISOString()) => {
      const setup = withBodyFocus(setupWeightKg)
      await renderReview({ ...setup, completedAt, seed: async (db) => {
        await setup.seed?.(db)
        for (const row of rows) await db.run(row)
      } })
      await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
      while (!screen.queryByTestId('weeklyReview.focus')) await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
    }

    it.each<[string, number | null, string[], boolean]>([
      ['a low setup weight from two years ago', 52, [], false],
      ['a low weight typed 600 days ago, after a normal one from setup', 75, [typedWeight('w1', '2025-04-08', 52)], false],
      ['a newer normal weight', 52, [typedWeight('w1', '2025-04-08', 52), typedWeight('w2', '2026-07-01', 75)], true],
      ['a low weight the person deleted', null, [typedWeight('w1', '2025-04-08', 52, 1)], true],
    ])('%s', async (_name, setupWeightKg, rows, offersBody) => {
      await reachFocusStepWith(setupWeightKg, rows)
      expect(screen.queryByTestId('weeklyReview.focus.keep') !== null).toBe(offersBody)
    })

    it('Dr. Fatima (a): no height or weight is not low on purpose (fail-open), so "Keep" is still offered', async () => {
      await reachFocusStep(null, null)
      expect(screen.getByTestId('weeklyReview.focus.keep')).toBeTruthy()
    })

    it('normal BMI (24.5): "Keep" is offered, Body is an area, and nothing ticked copies the focus forward', async () => {
      const harness = await reachFocusStep(75)
      expect(screen.getByTestId('weeklyReview.focus.keep')).toBeTruthy()
      await fireEvent.press(screen.getByTestId('weeklyReview.focus.otherArea'))
      expect(await screen.findByTestId('weeklyReview.areaPicker.area.body')).toBeTruthy()
      await fireEvent.press(screen.getByTestId('weeklyReview.areaPicker.area.familyFriends'))
      await fireEvent.press(await screen.findByTestId('weeklyReview.focus.save'))
      await waitFor(() => expect(harness.onClose).toHaveBeenCalledWith('weekSaved'))
      expect(await harness.repositories.focus.listFocus('2026-11-30', '2026-12-31')).toMatchObject([{ pillar: 'body', action: 'body.eatSlowly' }])
    })

    // Malik S1: the suggestion follows the offer, so a BMI that turns low while the step is open drops Body at once.
    it('the BMI turning low while the focus step is open drops the Body suggestion and its ideas', async () => {
      const pillar = (id: PillarId, weight: number, fraction: number): PillarResult => ({
        id,
        weight,
        measured: true,
        earned: weight * fraction,
        available: weight,
        fraction,
        level: 'good',
        components: [],
        progress: null,
      })
      const result: ScoreResult = {
        score: 60,
        measuredCount: 3,
        totalPillars: 11,
        configVersion: '1',
        pillars: [pillar('body', 12, 0.2), pillar('sleep', 12, 0.5), pillar('mood', 6, 0.5)],
      }
      const input = (lowBmi: boolean): FocusPickerInput => ({
        result,
        current: null,
        focusWeekStart: '2026-11-30',
        dismissed: [],
        fallbackPillar: null,
        typicalDay: null,
        offer: { wheelchair: false, smokeAtHome: null, hasRecentSteps: true, drinksAlcohol: true, canOfferAlcoholFreeDay: true, lowBmi, tobaccoStatus: null, heldBackIdeas: [] },
        hasActiveQuitPlan: false,
      })
      const harness = await setUpWeeklyReview(known)
      const handle: { current: FocusPicker | null } = { current: null }
      const view = (lowBmi: boolean) => (
        <harness.Providers>
          <FocusScreen input={input(lowBmi)} handle={handle} onModeChange={jest.fn()} />
        </harness.Providers>
      )
      const rendered = await render(view(false))
      expect(await screen.findByText('Ideas for Body')).toBeTruthy()
      await rendered.rerender(view(true))
      expect(await screen.findByText('Ideas for Sleep')).toBeTruthy()
      expect(screen.queryByText('Ideas for Body')).toBeNull()
      for (const label of bodyIdeas) expect(screen.queryByText(label)).toBeNull()
    })
  })

  it('weekly answers reach the score through core-scoring (Family and friends from social days)', async () => {
    await renderReview({
      ...known,
      seed: async (db) => {
        await known.seed?.(db)
        await db.run("INSERT INTO weekly_answers (id, week_start, social_days, call_share, updated_at) VALUES ('a', '2026-11-16', 5, 0, 't')")
        await db.run(`INSERT INTO weekly_answers (id, week_start, social_days, call_share, updated_at) VALUES ('b', '${weekStart}', 5, 0, 't')`)
      },
    })
    await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
    for (let step = 0; step < 4; step += 1) await fireEvent.press(await screen.findByTestId('weeklyReview.skip'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.focus.otherArea'))
    // Family and friends was already measured from onboarding; with two answered weeks it reaches "Great".
    expect(await screen.findByTestId('weeklyReview.areaPicker.area.familyFriends')).toHaveProp('accessibilityLabel', 'Family and friends, Great')
  })
})

describe('screen reader (section 17)', () => {
  it('answer-button screens never move on by themselves; the footer shows Continue', async () => {
    const spy = jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true)
    await renderReview({ ...known, seed: undefined })
    await fireEvent.press(await screen.findByTestId('weeklyReview.continue'))
    await fireEvent.press(await screen.findByTestId('weeklyReview.typicalDay.option.onFeet'))
    await new Promise((resolve) => setTimeout(resolve, 400))
    expect(screen.getByTestId('weeklyReview.typicalDay')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('weeklyReview.continue'))
    expect(await screen.findByTestId('weeklyReview.social')).toBeTruthy()
    spy.mockRestore()
  })
})

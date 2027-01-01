import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import { createScoreSnapshotRepository, type CheckInRecord, type ScoreSnapshotRepository, type SqlDatabase } from '@tothe100/platform-storage'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { AccessibilityInfo, StyleSheet } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { addDays } from './checkInAnswers'
import { checkInRecord, setUpCheckIn } from './checkInTestHarness'
import { HomeScreen, WhyScoreMovedScreen, WhyScoreMovedView } from './components'
import { useCheckIn } from './hooks'
import { ScoreCard } from './components/HomeScreen/ScoreCard'
import { colors, healthConsentPurpose } from './consts'
import { createHealthConsentChanges } from './healthConsentChanges'
import type { ScoreCardView } from './homeState'
import { glyph } from './iconTestHarness'
import type { MemoryRepository } from './onboardingTestHarness'
import { emptyAnswers, emptyBaseline, emptyProfile, emptyTobacco, type OnboardingAnswers } from './onboardingAnswers'
import { createScoreSnapshotStore, scoreForDay, toScoreSnapshotInput, type DayScoringSources } from './scoreSnapshots'
import { openAgreedDatabase } from './healthConsentTestHarness'
import { setUpWeeklyReview, type WeeklyReviewSetup } from './weeklyReviewTestHarness'
import type { WhyView } from './whyScoreMoved'

// The test renderer has no native views, so findNodeHandle answers null there and nothing would be focused: a fixed
// node lets the tests see each setAccessibilityFocus call (as whatChanged.test.tsx).
jest.mock('react-native', () => Object.setPrototypeOf({ findNodeHandle: () => 42 }, jest.requireActual('react-native')))

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockFontScale }),
}))

// Why your score moved (docs/design/why-score-moved.md 11, for Malik).

const safeArea = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }

const Wrap = ({ children, language = 'en' }: { children: ReactNode; language?: string }) => (
  <SafeAreaProvider initialMetrics={safeArea}>
    <I18nextProvider i18n={createI18n({ language })}>{children}</I18nextProvider>
  </SafeAreaProvider>
)

const noChanges = { updated: false, added: [], paused: [] }

const numberView = (change: Partial<Extract<WhyView, { kind: 'number' }>> = {}): WhyView => ({
  kind: 'number',
  now: 66,
  then: { score: 68, day: '2026-12-13' },
  trend: { kind: 'trend', change: -2 },
  expired: {},
  changes: noChanges,
  lines: [],
  small: false,
  ...change,
})

const renderView = async (view: WhyView, language = 'en', locale = language === 'en' ? 'en-GB' : language) => {
  const onOpen = jest.fn()
  await render(
    <Wrap language={language}>
      <WhyScoreMovedView view={view} wheelchair={false} locale={locale} onOpen={onOpen} onBack={jest.fn()} />
    </Wrap>,
  )
  return { onOpen }
}

let focus: jest.SpyInstance
beforeAll(() => {
  focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
})
afterAll(() => focus.mockRestore())
beforeEach(() => {
  focus.mockClear()
  mockFontScale = 1
})

describe('Why your score moved: the number state (section 2)', () => {
  it('summary lines, the trend line word for word as Home, one screen-reader element with now, then and the trend', async () => {
    await renderView(numberView())
    const summary = screen.getByTestId('progress.why.summary')
    // (The arrow's icon glyph sits before the trend line, hence the pattern.)
    // (The default normaliser reads the no-break spaces as spaces; the test below checks them.)
    expect(summary).toHaveTextContent(/^Your score now: 66On your review day, Sunday 13 December: 68.?2 lower than last week$/)
    expect(summary.props.accessibilityLabel).toBe('Your score now, 66. On your review day, Sunday 13 December, 68. 2 lower than last week.')
    expect(screen.getByTestId('progress.why.trend')).toHaveTextContent('2 lower than last week')
    // The grey arrow is hidden from screen readers.
    expect(screen.getByTestId('progress.why.trendIcon', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true)
    expect(screen.getByTestId('progress.why.state.number')).toBeTruthy()
    expect(screen.getByTestId('progress.why.title')).toHaveTextContent('Why your score moved')
    expect(screen.getByTestId('progress.why.howScoreWorks')).toBeTruthy()
    expect(screen.getByTestId('progress.why.footer')).toHaveTextContent('A habits score, not a medical test.')
  })

  it('the same score: Home\'s "Same as last week" with a level arrow, never a minus sign (RF-113 item 10)', async () => {
    await renderView(numberView({ trend: { kind: 'trend', change: 0 } }))
    expect(screen.getByTestId('progress.why.trend')).toHaveTextContent('Same as last week')
    const icon = screen.getByTestId('progress.why.trendIcon', { includeHiddenElements: true })
    expect(icon).toHaveTextContent(glyph('arrow-forward'))
    expect(icon.props.accessibilityElementsHidden).toBe(true)
  })

  it('area lines: "Activity · 2 higher" and "Sleep · 1 lower", labels without the dot, each opens its area; the points note', async () => {
    const { onOpen } = await renderView(numberView({ lines: [{ pillarId: 'activity', points: 2 }, { pillarId: 'sleep', points: -1 }] }))
    expect(screen.getByTestId('progress.why.moved')).toHaveTextContent('Areas that moved')
    const activity = screen.getByTestId('progress.why.area.activity')
    expect(within(activity).getByText('Activity · ')).toBeTruthy()
    expect(within(activity).getByText('2 higher')).toBeTruthy()
    expect(activity.props.accessibilityLabel).toBe('Activity, 2 points higher.')
    expect(screen.getByTestId('progress.why.area.sleep').props.accessibilityLabel).toBe('Sleep, 1 point lower.')
    expect(screen.getByTestId('progress.why.pointsNote')).toHaveTextContent('Score points out of 100, compared with your review day.')
    await fireEvent.press(activity)
    expect(onOpen).toHaveBeenCalledWith({ to: 'area', pillar: 'activity' })
    expect(screen.queryByTestId('progress.why.small')).toBeNull()
  })

  it('never a sign, a total, a colour word or a judging word (rules 2-4)', async () => {
    await renderView(numberView({ lines: [{ pillarId: 'activity', points: 2 }, { pillarId: 'sleep', points: -1 }] }))
    expect(screen.getByTestId('progress.why')).not.toHaveTextContent(/[+−]|-\d|lost|dropped|fell|worse|missed|because you/i)
    // No colour from the direction: a higher and a lower line look the same.
    const colourOf = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style).color
    expect(colourOf('2 higher')).toBe(colourOf('1 lower'))
  })

  it('Morning Garden: one card for the areas, 56 points or taller, a line only between them, arrows in the accent colour', async () => {
    await renderView(numberView({ lines: [{ pillarId: 'activity', points: 2 }, { pillarId: 'sleep', points: -1 }] }))
    const card = screen.getByTestId('progress.why.areas')
    expect(StyleSheet.flatten(card.props.style).backgroundColor).toBe(colors.light.card)
    expect((card.children as (typeof card)[]).map((row) => StyleSheet.flatten(row.props.style)?.borderTopWidth ?? 0)).toEqual([0, 1])
    expect(StyleSheet.flatten(screen.getByTestId('progress.why.area.sleep').props.style).minHeight).toBe(56)
    const [arrow] = within(card).getAllByText(glyph('chevron-forward'), { includeHiddenElements: true })
    expect(StyleSheet.flatten(arrow!.props.style)).toMatchObject({ fontSize: 20, color: colors.light.accent })
    expect(StyleSheet.flatten(screen.getByTestId('progress.why.summary').props.style).backgroundColor).toBe(colors.light.card)
  })

  it('part 6 when nothing explains the change; no area heading', async () => {
    await renderView(numberView({ small: true }))
    expect(screen.getByTestId('progress.why.small')).toHaveTextContent('No one area moved by a whole point. Small changes added up.')
    expect(screen.queryByTestId('progress.why.moved')).toBeNull()
  })

  it("Dr. Fatima's case (only a skipped area moved): summary, link and footer only, no empty heading", async () => {
    await renderView(numberView({ lines: [], small: false }))
    expect(screen.queryByTestId('progress.why.moved')).toBeNull()
    expect(screen.queryByTestId('progress.why.small')).toBeNull()
    expect(screen.queryByTestId('progress.why.whatChanged')).toBeNull()
    expect(screen.getByTestId('progress.why.summary')).toBeTruthy()
  })

  it('part 3 before part 4: the added and paused lines, each a button to its area', async () => {
    const { onOpen } = await renderView(
      numberView({ changes: { updated: false, added: ['healthNumbers'], paused: ['purpose'] }, lines: [{ pillarId: 'activity', points: 1 }] }),
    )
    const state = screen.getByTestId('progress.why.state.number')
    expect(state).toHaveTextContent(/What changed this week.*Now counted in your score: Health numbers\..*Not counted in your score right now: Purpose\..*Areas that moved/)
    // A Health numbers line never names a measure.
    expect(state).not.toHaveTextContent(/blood pressure|cholesterol|blood sugar/i)
    await fireEvent.press(screen.getByTestId('progress.why.change.added.healthNumbers'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'area', pillar: 'healthNumbers' })
  })

  it('scoring updated: "Scoring updated" instead of the trend, no arrow', async () => {
    await renderView(numberView({ trend: { kind: 'updated' }, changes: { ...noChanges, updated: true }, lines: [{ pillarId: 'activity', points: 2 }] }))
    expect(screen.getByTestId('progress.why.trend')).toHaveTextContent('Scoring updated')
    expect(screen.queryByTestId('progress.why.trendIcon', { includeHiddenElements: true })).toBeNull()
    expect(screen.getByTestId('progress.why.area.activity')).toBeTruthy()
  })

  it('focus starts on the title', async () => {
    await renderView(numberView())
    await act(async () => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(focus).toHaveBeenCalledTimes(1)
  })

  it('200% text: lines wrap (never cut), area lines are 48 pt or taller', async () => {
    mockFontScale = 2
    await renderView(numberView({ lines: [{ pillarId: 'healthNumbers', points: 2 }] }))
    const line = screen.getByTestId('progress.why.area.healthNumbers')
    expect(StyleSheet.flatten(line.props.style).minHeight).toBeGreaterThanOrEqual(48)
    expect(within(line).getByText('Health numbers · ').props.numberOfLines).toBeUndefined()
    expect(within(line).getByText('2 higher').props.numberOfLines).toBeUndefined()
    expect(screen.getByTestId('progress.why.trend').props.numberOfLines).toBeUndefined()
  })

  it('AZ at 200%: the area name and the change are two texts in a wrapping row, so "2 bal çox" moves to line 2 whole (section 7)', async () => {
    mockFontScale = 2
    await renderView(numberView({ lines: [{ pillarId: 'healthNumbers', points: 2 }] }), 'az')
    const line = screen.getByTestId('progress.why.area.healthNumbers')
    const texts = within(line).getAllByText(/./).filter((node) => node.props.accessibilityElementsHidden !== true)
    expect(texts.map((node) => node.props.children)).toEqual(['Sağlamlıq göstəriciləri · ', '2\u00A0bal\u00A0çox'])
    for (const node of texts) expect(node.props.numberOfLines).toBeUndefined()
    expect(StyleSheet.flatten(texts[0]!.parent!.props.style)).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap' })
    // The button's label is unchanged: one sentence, no dot.
    expect(line.props.accessibilityLabel).not.toContain('·')
  })

  // Section 7: on the simulator at 200% EN wrapped as "On your review day, / Monday, December 14: / 93". A no-break
  // space before the score, and inside the date on the review-day line, keeps the score with its label. The space
  // after a comma in the date stays plain: an all-no-break "Monday, December 14: 97" is wider than a line at 200%,
  // and iOS broke it by force just before the score (simulator, 20 Dec).
  it.each([
    ['en', 'en-GB', /^Your score now:\u00A066$/, /^On your review day, (.+):\u00A068$/, 'On your review day, Sunday 13 December, 68.'],
    ['en', 'en-US', /^Your score now:\u00A066$/, /^On your review day, (.+):\u00A068$/, 'On your review day, Sunday, December 13, 68.'],
    ['az', 'az', /^Hazırkı balınız:\u00A066$/, /^Həftəlik icmal günü \((.+)\):\u00A068$/, null],
  ])('%s (%s): a no-break space before the score on both lines; the date breaks only after its comma (en-GB: after the weekday)', async (language, locale, now, then, a11y) => {
    await renderView(numberView(), language, locale)
    const summary = screen.getByTestId('progress.why.summary')
    const [nowText = '', thenText = ''] = within(summary)
      .getAllByText(/./, { normalizer: (text) => text })
      .map((node) => String(node.props.children))
    expect(nowText).toMatch(now)
    expect(thenText).toMatch(then)
    const date = then.exec(thenText)![1]!
    expect(date).toMatch(/\u00A0/)
    // Every plain space in the date comes right after a comma; every other space is U+00A0. en-GB has no comma: the
    // next test.
    if (locale !== 'en-GB') {
      expect(date.replace(/, /g, ',')).not.toContain(' ')
      expect(date).toMatch(/, \S/)
    }
    // The screen reader label reads the plain date.
    expect(summary.props.accessibilityLabel).not.toContain('\u00A0')
    if (a11y) expect(summary.props.accessibilityLabel).toContain(a11y)
  })

  // Section 7, en-GB: on the simulator at 200% "On your review day, / Monday 14 December: / 97" left the score alone,
  // because a date with no comma was one no-break piece wider than a line. The date may break after the weekday;
  // "13 December" and ": 68" stay whole.
  it('en (en-GB): a date with no comma breaks after the weekday; the day and month stay together, and so does the score', async () => {
    await renderView(numberView(), 'en', 'en-GB')
    const summary = screen.getByTestId('progress.why.summary')
    const thenText = String(
      within(summary)
        .getAllByText(/./, { normalizer: (text) => text })
        .map((node) => node.props.children)[1],
    )
    expect(thenText).toBe('On your review day, Sunday 13\u00A0December:\u00A068')
    expect(summary.props.accessibilityLabel).toContain('On your review day, Sunday 13 December, 68.')
  })

  // Section 7, JA: on the simulator at 200% the line broke as 「12月14日（月）のふりか / えり：93」. Word joiners keep
  // 「ふりかえり」 whole, 「：」 with the score and the date with 「の」, so the line breaks only after 「の」. The trend line
  // keeps half-width digits, as the scores.
  it('ja: word joiners keep 「ふりかえり」 and 「：」 with the score; the trend has half-width digits', async () => {
    await renderView(numberView(), 'ja')
    const summary = screen.getByTestId('progress.why.summary')
    const [nowText = '', thenText = ''] = within(summary)
      .getAllByText(/./, { normalizer: (text) => text })
      .map((node) => String(node.props.children))
    expect(nowText).toBe('今のスコア：\u206066')
    // The date's characters are joined too, so 「12月13日（日）」 never breaks inside.
    const joinedDate = [...'12月13日（日）'].join('\u2060')
    expect(thenText).toBe(`${joinedDate}\u2060のふ\u2060り\u2060か\u2060え\u2060り\u2060：\u206068`)
    const trend = String(screen.getByTestId('progress.why.trend').props.children)
    expect(trend).toBe('先週より2点ダウン')
    expect(trend).not.toMatch(/[０-９]/)
    // The screen reader label has no joiners: the plain date.
    expect(summary.props.accessibilityLabel).not.toContain('\u2060')
    expect(summary.props.accessibilityLabel).toContain('12月13日（日）')
    expect(summary.props.accessibilityLabel).toContain('先週より2点ダウン。')
  })

  it('JA: 「活動量・」 then 「2点アップ」', async () => {
    await renderView(numberView({ lines: [{ pillarId: 'activity', points: 2 }] }), 'ja')
    const line = screen.getByTestId('progress.why.area.activity')
    expect(within(line).getByText('2点アップ')).toBeTruthy()
  })

  it('JA date: 12月13日（日）', async () => {
    await renderView(numberView(), 'ja')
    expect(screen.getByTestId('progress.why.summary').props.accessibilityLabel).toContain('12月13日（日）')
  })
})

// The shared TopBar (pillar-detail 2.2), here on Why your score moved: Halimat's 200% review (20 Dec) found the 24 pt
// chevron too small beside the text, so it grows with the text up to 150% (36 pt).
describe('TopBar back chevron', () => {
  it.each([
    [1, 24, true],
    [1.3, 31, true],
    [1.5, 36, false],
    [2, 36, false],
  ])('text at %s: chevron %s pt; the word "Back" shown: %s; the screen reader says "Back"', async (fontScale, size, wordShown) => {
    mockFontScale = fontScale
    await renderView(numberView())
    const back = screen.getByTestId('progress.why.back')
    expect(back.props.accessibilityLabel).toBe('Back')
    // The icon font's glyph: the first child, hidden from screen readers, `size` as its font size.
    const [chevron] = back.children
    if (chevron === undefined || typeof chevron === 'string') throw new Error('no chevron')
    expect(chevron.props.accessibilityElementsHidden).toBe(true)
    expect(StyleSheet.flatten(chevron.props.style).fontSize).toBe(size)
    expect(within(back).queryByText('Back') !== null).toBe(wordShown)
  })
})

describe('Why your score moved: the other states (section 5)', () => {
  it('loading: the skeleton and "Loading your score", never a 0', async () => {
    await renderView({ kind: 'loading' })
    expect(screen.getByTestId('progress.why.state.loading').props.accessibilityLabel).toBe('Loading your score')
    expect(screen.queryByText(/\b0\b/)).toBeNull()
  })

  it('score off: "Your score is off · Turn it on" opens the consent; no numbers', async () => {
    const { onOpen } = await renderView({ kind: 'scoreOff' })
    await fireEvent.press(screen.getByTestId('progress.why.turnOn'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'scoreConsent' })
    expect(screen.queryByTestId('progress.why.summary')).toBeNull()
  })

  it('fewer than 6 areas: the building line, the no-number line, and part 3 with a paused area', async () => {
    await renderView({ kind: 'building', measured: 5, total: 11, missing: 1, changes: { updated: false, added: [], paused: ['sleep'] }, expired: {} })
    const state = screen.getByTestId('progress.why.state.building')
    expect(state).toHaveTextContent(/Building your score · add 1 more area.*When your score shows a number, you'll see here what moved it\./)
    expect(screen.getByTestId('progress.why.change.paused.sleep')).toBeTruthy()
    expect(screen.queryByTestId('progress.why.summary')).toBeNull()
    expect(screen.queryByTestId('progress.why.moved')).toBeNull()
  })

  it('the opened line is gone on return (a new wheelchair answer): focus goes to the title', async () => {
    const page = (paused: Extract<WhyView, { kind: 'number' }>['changes']['paused'], returnFocusKey: number) => (
      <Wrap>
        <WhyScoreMovedView view={numberView({ changes: { ...noChanges, paused } })} wheelchair={false} locale="en-GB" onOpen={jest.fn()} onBack={jest.fn()} returnFocusKey={returnFocusKey} />
      </Wrap>
    )
    const nextFrame = () => act(async () => new Promise((resolve) => setTimeout(resolve, 30)))
    const { rerender } = await render(page(['activity'], 0))
    await nextFrame()
    await fireEvent.press(screen.getByTestId('progress.why.change.paused.activity'))
    await rerender(page([], 0))
    await nextFrame()
    focus.mockClear()
    await rerender(page([], 1))
    await nextFrame()
    expect(focus).toHaveBeenCalledTimes(1)
  })

  it('baseline day 4', async () => {
    await renderView({ kind: 'baseline', day: 4, total: 7 })
    expect(screen.getByTestId('progress.why.state.baseline')).toHaveTextContent(
      "Building your baseline · day 4 of 7" + "After your first review day, you'll see here what moved your score.",
    )
  })

  it('day 9 with no weekly row (and a failed read, the same view): the waiting line', async () => {
    await renderView({ kind: 'waiting', reviewDay: 'sun' })
    expect(screen.getByTestId('progress.why.state.waiting')).toHaveTextContent(
      'First comparison after your review on Sunday' + "After your first review day, you'll see here what moved your score.",
    )
    expect(screen.queryByText(/error|unknown|no reason/i)).toBeNull()
  })
})

// ---- Integration: the screen reads Home's card and the check-in's lastWeeklyScore --------------------------------

// Tuesday 1 December 2026, 15:00. Onboarding on 20 November; the review day is Sunday 29 November.
const now = new Date(2026, 11, 1, 15, 0)
const today = '2026-12-01'
const reviewDay = '2026-11-29'

const onboarding: Partial<OnboardingAnswers> = {
  profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74 },
  tobacco: { ...emptyTobacco, status: 'never' },
  baseline: { ...emptyBaseline, closePeople: '3-5', strengthDays: '2+' },
}
const answers: OnboardingAnswers = { ...emptyAnswers, alcohol: 'yes', ...onboarding }
const seeded: CheckInRecord[] = Array.from({ length: 40 }, (_, index) =>
  checkInRecord(addDays(today, index - 39), { mood: 2 + (index % 4), drinks: index % 3, goodGroups: ['vegetables', 'fruit'], limitAnswer: false }),
)
const sources: DayScoringSources = { answers, records: seeded, country: 'GB', health: null, weekly: null, quitPlan: null, tobaccoRow: null, readings: null, setupDay: '2026-11-20' }
const todayScore = scoreForDay(today, sources)
const reviewDayScore = scoreForDay(reviewDay, sources)

let db: SqlDatabase
let repository: ScoreSnapshotRepository
let ids = 0
beforeEach(async () => {
  db = await openAgreedDatabase()
  repository = createScoreSnapshotRepository(db)
  ids = 0
})

const seedReviewDay = (score: number, pillarFractions?: Record<string, number>) =>
  repository.saveScoreSnapshot(
    reviewDay,
    { ...toScoreSnapshotInput(reviewDayScore), score, ...(pillarFractions ? { pillarFractions } : {}) },
    { updatedAt: 't', newId: () => `seed-${(ids += 1)}` },
  )

const settle = async () => {
  for (let tick = 0; tick < 25; tick += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
}

const renderWithData = async (screenNode: ReactNode, setup: Partial<OnboardingAnswers> = onboarding) => {
  const changes = createHealthConsentChanges()
  const { Providers, store, repository: stored } = setUpCheckIn({
    onboarding: setup,
    records: [...seeded],
    now,
    services: { region: 'GB' },
    onHealthConsentChanged: changes.subscribe,
  })
  store.scoreSnapshots = createScoreSnapshotStore(repository, {
    now: () => now,
    newId: () => `s-${(ids += 1)}`,
    readHealthImportFloor: async () => ({ canReadHealth: true, healthImportSince: null }),
  })
  await render(<Providers>{screenNode}</Providers>)
  await settle()
  return { stored, changes }
}

describe('Why your score moved with the real check-in', () => {
  it("row 7 fall: the summary is Home's ring score and the review day's row; the trend line is Home's", async () => {
    const current = todayScore.score!
    await seedReviewDay(current + 2)
    await renderWithData(<WhyScoreMovedScreen onOpen={jest.fn()} onBack={jest.fn()} />)

    expect(screen.getByTestId('progress.why.state.number')).toBeTruthy()
    const summary = screen.getByTestId('progress.why.summary')
    expect(within(summary).getByText(`Your score now: ${current}`)).toBeTruthy()
    expect(within(summary).getByText(`On your review day, Sunday 29 November: ${current + 2}`)).toBeTruthy()
    expect(screen.getByTestId('progress.why.trend')).toHaveTextContent('2 lower than last week')
  })

  // Rule 6's exception (Hirao, RF-156): the numbers stay while the user looks, except when the score may not be shown.
  it.each<[string, (stored: MemoryRepository) => void, string]>([
    ['a newer agreement pauses the score', (stored) => void (stored.floors = { uk: 1 }), 'progress.why.seeWhy'],
    [
      'a "no" comes from another phone',
      (stored) => void stored.consents.push({ id: 'no', purpose: healthConsentPurpose, granted: false, version: '0.1-uk', recordedAt: '2026-12-01T15:01:00.000Z' }),
      'progress.why.turnOn',
    ],
  ])('open with numbers, then %s: the numbers go at once', async (_name, arrive, link) => {
    await seedReviewDay(todayScore.score! + 2)
    const { stored, changes } = await renderWithData(<WhyScoreMovedScreen onOpen={jest.fn()} onBack={jest.fn()} />)
    expect(screen.getByTestId('progress.why.state.number')).toBeTruthy()

    arrive(stored)
    await act(async () => changes.notify())
    await settle()
    expect(screen.getByTestId(link)).toBeTruthy()
    expect(screen.queryByTestId('progress.why.state.number')).toBeNull()
    expect(screen.queryByTestId('progress.why.summary')).toBeNull()
  })

  // Dr. Fatima's step 1 rulings, 5.7 item 3. Setup on 31 August: 90 days old on the review day, 92 today.
  describe('a setup weight that became too old', () => {
    const reason = 'Last added August 2026. You can add a new one.'
    // Opened from Home, which has read the review day's row by then.
    const OpenedFromHome = () =>
      useCheckIn().lastWeeklyScore.status === 'ready' ? <WhyScoreMovedScreen onOpen={jest.fn()} onBack={jest.fn()} /> : null

    const openWithWeekly = async (setup: Pick<WeeklyReviewSetup, 'seed' | 'openWeeklyReview'> = {}) => {
      await seedReviewDay(todayScore.score! + 2)
      const { Providers, checkInStore } = await setUpWeeklyReview({
        onboarding,
        completedAt: new Date(2026, 7, 31, 10, 0).toISOString(),
        records: [...seeded],
        now,
        services: { region: 'GB' },
        ...setup,
      })
      checkInStore.scoreSnapshots = createScoreSnapshotStore(repository, {
        now: () => now,
        newId: () => `s-${(ids += 1)}`,
        readHealthImportFloor: async () => ({ canReadHealth: true, healthImportSince: null }),
      })
      await render(
        <Providers>
          <OpenedFromHome />
        </Providers>,
      )
      await settle()
    }

    it('Body is not counted, with the month it was added as the reason', async () => {
      await openWithWeekly()
      const line = screen.getByTestId('progress.why.change.paused.body')
      expect(within(line).getByText(reason)).toBeTruthy()
      expect(line.props.accessibilityLabel).toBe(`Not counted in your score right now: Body. This area counts again once there's recent data for it. ${reason}`)
    })

    // A newer weight may be among the answers that can't be read, so the month could be wrong (Hirao).
    it('gives no month when the weekly answers cannot be read', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => undefined)
      await openWithWeekly({
        seed: async (weeklyDb) => {
          await weeklyDb.run("INSERT INTO periodic_answers (id, answer_type, answered_on, value, updated_at) VALUES ('w1', 'weight', '2026-11-10', 74, 't')")
        },
        openWeeklyReview: async () => {
          throw new Error('the weekly review store failed to open')
        },
      })
      expect(screen.getByTestId('progress.why.change.paused.body')).toBeTruthy()
      expect(screen.queryByText(/Last added/)).toBeNull()
      jest.restoreAllMocks()
    })
  })

  it('an area that is not counted for another reason gives no month', async () => {
    const fractions = toScoreSnapshotInput(todayScore).pillarFractions as Record<string, number>
    await seedReviewDay(todayScore.score! + 2, { ...fractions, purpose: 0.5 })
    await renderWithData(<WhyScoreMovedScreen onOpen={jest.fn()} onBack={jest.fn()} />)
    expect(screen.getByTestId('progress.why.change.paused.purpose')).toBeTruthy()
    expect(screen.queryByTestId('progress.why.change.paused.purpose.lastAdded')).toBeNull()
  })

  it('a current smoker: Smoke-free gets no line even when it moved most, and part 6 stays hidden (3.3, 4)', async () => {
    const smoker: Partial<OnboardingAnswers> = { ...onboarding, tobacco: { ...emptyTobacco, status: 'yes', products: ['cigarettes'], perDay: 10 } }
    const smokerToday = scoreForDay(today, { ...sources, answers: { ...answers, ...smoker } })
    const fractions = toScoreSnapshotInput(smokerToday).pillarFractions as Record<string, number>
    // Today Smoke-free counts 0; on the review day it was 0.6: a move of several points, the only one.
    expect(fractions.smokeFree).toBe(0)
    await seedReviewDay(smokerToday.score! + 5, { ...fractions, smokeFree: 0.6 })
    await renderWithData(<WhyScoreMovedScreen onOpen={jest.fn()} onBack={jest.fn()} />, smoker)

    expect(screen.getByTestId('progress.why.state.number')).toBeTruthy()
    expect(screen.queryByTestId('progress.why.area.smokeFree')).toBeNull()
    expect(screen.queryByTestId('progress.why.moved')).toBeNull()
    expect(screen.queryByTestId('progress.why.small')).toBeNull()
  })

  it('no row for the review day: the waiting state, never an error', async () => {
    // The review day before the health import floor is never scored again: no row to compare with. An earlier row keeps
    // the baseline start on the onboarding day (with no rows at all the baseline week starts again, RF-113 item 9).
    await repository.saveScoreSnapshot('2026-11-20', toScoreSnapshotInput(reviewDayScore), { updatedAt: 't', newId: () => 'seed-first' })
    const { Providers, store } = setUpCheckIn({ onboarding, records: [...seeded], now })
    store.scoreSnapshots = createScoreSnapshotStore(repository, {
      now: () => now,
      newId: () => `s-${(ids += 1)}`,
      readHealthImportFloor: async () => ({ canReadHealth: true, healthImportSince: new Date(2026, 10, 30, 9, 0).toISOString() }),
    })
    await render(
      <Providers>
        <WhyScoreMovedScreen onOpen={jest.fn()} onBack={jest.fn()} />
      </Providers>,
    )
    await settle()
    expect(within(screen.getByTestId('progress.why.state.waiting')).getByText('First comparison after your review on Sunday')).toBeTruthy()
  })
})

describe('Home "See why" routing (score display rules rows 7 and 8)', () => {
  const card = (areasChanged: boolean, change: number): ScoreCardView => ({
    kind: 'number',
    score: 66,
    measured: 7,
    total: 11,
    status: { kind: 'trend', change, seeWhy: true, areasChanged },
  })

  it('row 7 (a fall, no area added or paused) opens Why your score moved', async () => {
    const onOpen = jest.fn()
    await render(
      <Wrap>
        <ScoreCard card={card(false, -2)} layout="default" failed={false} onOpen={onOpen} />
      </Wrap>,
    )
    await fireEvent.press(screen.getByTestId('home.score.seeWhy'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'whyScoreMoved' })
  })

  it.each([-2, 4])('row 8 (an area added or paused, change %i) opens What changed this week, not this screen', async (change) => {
    const onOpen = jest.fn()
    await render(
      <Wrap>
        <ScoreCard card={card(true, change)} layout="default" failed={false} onOpen={onOpen} />
      </Wrap>,
    )
    await fireEvent.press(screen.getByTestId('home.score.seeWhy'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'whatChanged' })
    expect(onOpen).not.toHaveBeenCalledWith({ to: 'whyScoreMoved' })
  })

  it('row 8 from the real check-in: an area dropped since the review day sends "See why" to What changed', async () => {
    const current = todayScore.score!
    const { food: _missing, ...fewer } = toScoreSnapshotInput(reviewDayScore).pillarFractions as Record<string, number>
    await seedReviewDay(current + 2, fewer)
    const onOpen = jest.fn()
    await renderWithData(<HomeScreen onOpen={onOpen} />)
    await fireEvent.press(await screen.findByTestId('home.score.seeWhy'))
    expect(onOpen).toHaveBeenCalledWith({ to: 'whatChanged' })
  })
})

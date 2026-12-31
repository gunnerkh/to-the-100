import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { createCheckInRepository, createSetupAnswersRepository, type SqlDatabase } from '@tothe100/platform-storage'
import { router, Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { AccessibilityInfo, ScrollView, StyleSheet, Text } from 'react-native'
import { focusOn } from './accessibilityFocus'
import { healthConsentPurpose, longTitleMaxFontSizeMultiplier } from './consts'
import AddEntryRoute from './app/add/[question]'
import AddAlcoholQuestionRoute from './app/add/alcohol/[question]'
import AreaRoute from './app/area/[pillar]/index'
import AlcoholRoute from './app/profile/alcohol'
import AlcoholQuestionRoute from './app/profile/alcohol/[question]'
import ProfileRoute from './app/profile/index'
import { newTestId, setUpAreasToAdd } from './areasToAddTestHarness'
import { addDays } from './checkInAnswers'
import { useCheckIn, useOnboarding } from './hooks'
import { joinCharacters } from './japaneseBreaks'
import { emptyAnswers, emptyDrinking, type DrinkingAnswers, type OnboardingAnswers, type ProfileAnswers } from './onboardingAnswers'
import { setAlcohol } from './onboardingFlow'
import { openTestDatabase } from './sync/testDatabase'

// Our three alcohol questions in Profile and Areas to add (docs/design/alcohol-questions.md 3 and 4), with the app's own
// routes, stores and database. Now is Wednesday 2 December 2026.
jest.mock('./accessibilityFocus', () => ({ ...jest.requireActual<object>('./accessibilityFocus'), focusOn: jest.fn(() => 0) }))

beforeAll(async () => {
  await (await openTestDatabase()).close()
})
afterEach(() => {
  jest.restoreAllMocks()
})

const light: DrinkingAnswers = { days: '2', usual: '2', most: null }
const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(100)))
const press = async (testID: string) => {
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}

type Setup = {
  drinking?: DrinkingAnswers
  alcohol?: OnboardingAnswers['alcohol']
  sex?: ProfileAnswers['sex']
  url?: string
  consent?: boolean
  drinkDays?: number
  seed?: (db: SqlDatabase) => Promise<void>
}

const start = async ({ drinking = light, alcohol = 'yes', sex = 'male', url = '/profile/alcohol', consent, drinkDays = 0, seed }: Setup = {}) => {
  const app = await setUpAreasToAdd({
    onboarding: { alcohol, drinking, profile: { ...emptyAnswers.profile, birthYear: 1965, sex, heightCm: 175 } },
    consent,
    seed: async (db) => {
      for (let back = 0; back < drinkDays; back += 1) {
        await createCheckInRepository(db).saveAnswers(addDays('2026-12-02', -back), { drinks: 2 }, { updatedAt: 't', newId: newTestId })
      }
      await seed?.(db)
    },
  })
  const seen: { onboarding?: ReturnType<typeof useOnboarding>; score?: ReturnType<typeof useCheckIn>['score'] } = {}
  const Probe = () => {
    seen.onboarding = useOnboarding()
    seen.score = useCheckIn().score
    return null
  }
  const view = await renderRouter(
    {
      _layout: () => (
        <app.Providers>
          <Stack screenOptions={{ headerShown: false }} />
          <Probe />
        </app.Providers>
      ),
      index: () => <Text>Home</Text>,
      'profile/index': ProfileRoute,
      'profile/alcohol': AlcoholRoute,
      'profile/alcohol/[question]': AlcoholQuestionRoute,
      'add/[question]': AddEntryRoute,
      'add/alcohol/[question]': AddAlcoholQuestionRoute,
      'area/[pillar]/index': AreaRoute,
    },
    { initialUrl: url },
  )
  await settle()
  return { ...app, seen, path: () => view.getPathname() }
}

// Another phone's "no", stored here and not heard yet.
const withdrawUnheard = (app: Awaited<ReturnType<typeof start>>) =>
  app.onboardingRepository.recordConsent({ id: 'withdrawn', purpose: healthConsentPurpose, version: 'v', granted: false, recordedAt: '2099-01-01T00:00:00.000Z' })

const labelOf = (testID: string) => screen.getByTestId(testID).props.accessibilityLabel as string
const rowLabel = (question: keyof DrinkingAnswers) => labelOf(`me.alcohol.${question}`)
const caution = () => screen.queryByTestId('me.alcohol.caution', { includeHiddenElements: true })

describe('Me → Profile → Alcohol', () => {
  it('"Yes": each question with its saved answer or "—"', async () => {
    await start()
    expect(rowLabel('days')).toBe('In a usual week, on how many days do you drink alcohol?, 2')
    expect(rowLabel('usual')).toBe('On a day with alcohol, about how much do you have?, 2 drinks')
    expect(rowLabel('most')).toBe('In the last 4 weeks, what was the most you had in one day?, not added yet')
    expect(within(screen.getByTestId('me.alcohol.most')).getByText('—')).toBeOnTheScreen()
  })

  it.each(['noOrRarely', null] as const)('after %s: no rows, also when an answer is still saved', async (alcohol) => {
    await start({ alcohol, drinking: { days: '6', usual: '6plus', most: '6plus' } })
    expect(screen.queryByTestId('me.alcohol.days')).toBeNull()
    expect(caution()).toBeNull()
  })

  it('a tap on an answer saves it and closes, and the screen reader goes back to the row', async () => {
    const app = await start()
    await press('me.alcohol.most')
    expect(app.path()).toBe('/profile/alcohol/most')
    expect(screen.queryByTestId('me.alcohol.most.skip')).toBeNull()
    expect(screen.queryByTestId('me.alcohol.most.clear')).toBeNull()
    for (const part of ['intro', 'caution', 'sizes']) expect(screen.getByTestId(`me.alcohol.most.${part}`)).toBeOnTheScreen()
    // As high as in setup.
    expect(screen.getByTestId('me.alcohol.most.answer.3')).toHaveStyle({ minHeight: 52 })
    jest.mocked(focusOn).mockClear()
    await press('me.alcohol.most.answer.3')
    expect(app.path()).toBe('/profile/alcohol')
    expect(rowLabel('most')).toMatch(/, 3 drinks$/)
    expect((await app.storedAnswers()).drinking).toEqual({ ...light, most: '3' })
    expect(jest.mocked(focusOn)).toHaveBeenCalledTimes(1)
  })

  it('the saved answer is ticked; "Clear" takes it away at once and closes', async () => {
    const app = await start()
    await press('me.alcohol.usual')
    expect(screen.getByTestId('me.alcohol.usual.answer.2')).toBeSelected()
    await press('me.alcohol.usual.clear')
    expect(app.path()).toBe('/profile/alcohol')
    expect(rowLabel('usual')).toMatch(/, not added yet$/)
    expect((await app.storedAnswers()).drinking).toEqual({ ...light, usual: null })
  })

  it('Back saves nothing', async () => {
    const app = await start()
    await press('me.alcohol.days')
    await press('me.alcohol.days.back')
    expect(app.path()).toBe('/profile/alcohol')
    expect((await app.storedAnswers()).drinking).toEqual(light)
  })

  it('"No or rarely" saves, closes and deletes the three answers; a later "Yes" starts again with none', async () => {
    const app = await start({ url: '/profile' })
    await press('me.profile.alcohol')
    await press('me.alcohol.answer.noOrRarely')
    expect(app.path()).toBe('/profile')
    expect(await app.storedAnswers()).toMatchObject({ alcohol: 'noOrRarely', drinking: emptyDrinking })
    await press('me.profile.alcohol')
    await press('me.alcohol.answer.yes')
    expect(app.path()).toBe('/profile/alcohol')
    for (const question of ['days', 'usual', 'most'] as const) expect(rowLabel(question)).toMatch(/, not added yet$/)
  })

  // The alcohol answer syncs already: a pull can put "No or rarely" over it while this phone still has the three answers.
  it('"No or rarely" came from another phone: "Yes" here starts again with none', async () => {
    const app = await start({ alcohol: 'noOrRarely', drinking: { days: '6', usual: '6plus', most: '6plus' } })
    await press('me.alcohol.answer.yes')
    for (const question of ['days', 'usual', 'most'] as const) expect(rowLabel(question)).toMatch(/, not added yet$/)
    expect(caution()).toBeNull()
    expect((await app.storedAnswers()).drinking).toEqual(emptyDrinking)
  })

  it('"Yes" saved by an app from before the questions: three times "—", no note, and each can be answered', async () => {
    const app = await start({ seed: async (db) => void (await db.run("UPDATE onboarding_state SET answers = json_remove(answers, '$.drinking')")) })
    for (const question of ['days', 'usual', 'most'] as const) expect(rowLabel(question)).toMatch(/, not added yet$/)
    expect(caution()).toBeNull()
    await press('me.alcohol.days')
    await press('me.alcohol.days.answer.1')
    expect((await app.storedAnswers()).drinking).toEqual({ ...emptyDrinking, days: '1' })
  })

  it('"Yes" tapped again keeps the three answers', async () => {
    const app = await start()
    await press('me.alcohol.answer.yes')
    expect(app.path()).toBe('/profile/alcohol')
    expect((await app.storedAnswers()).drinking).toEqual(light)
  })

  it.each([
    { place: 'Profile', url: '/profile/alcohol', rows: 'me.alcohol.', answer: 'me.alcohol.days.answer.4' },
    { place: 'Areas to add', url: '/add/alcohol', rows: 'area.add.alcohol', answer: 'area.add.alcoholDays.answer.4' },
  ])('two quick taps on questions in $place open the first only, once; its row gets the focus back, and the rows still work', async ({ url, rows, answer }) => {
    const app = await start({ url })
    const row = (question: 'days' | 'usual') => screen.getByTestId(rows.endsWith('.') ? `${rows}${question}` : `${rows}${question === 'days' ? 'Days' : 'Usual'}`)
    for (const other of ['days', 'usual'] as const) {
      const [first, second] = [row('days'), row(other)]
      await fireEvent.press(first)
      await fireEvent.press(second)
      await settle()
      expect(app.path()).toBe(`${url}/days`)
      jest.mocked(focusOn).mockClear()
      await press(answer)
      expect(app.path()).toBe(url)
      expect(jest.mocked(focusOn).mock.calls.map(([ref]) => ref.current)).toEqual([expect.objectContaining({ props: expect.objectContaining({ testID: row('days').props.testID }) })])
    }
    await fireEvent.press(row('usual'))
    await settle()
    expect(app.path()).toBe(`${url}/usual`)
  })

  it('two quick taps on answers save the first and close one page only', async () => {
    const app = await start({ url: '/profile' })
    await press('me.profile.alcohol')
    await press('me.alcohol.days')
    const [first, second] = [screen.getByTestId('me.alcohol.days.answer.4'), screen.getByTestId('me.alcohol.days.answer.5')]
    await fireEvent.press(first)
    await fireEvent.press(second)
    await settle()
    expect(app.path()).toBe('/profile/alcohol')
    expect((await app.storedAnswers()).drinking).toEqual({ ...light, days: '4' })
  })

  it('not saved: the page stays, says so, and the old answer stays ticked', async () => {
    const app = await start()
    await press('me.alcohol.days')
    const write = jest.spyOn(app.db, 'transaction').mockRejectedValue(new Error('disk'))
    await press('me.alcohol.days.answer.7')
    write.mockRestore()
    expect(app.path()).toBe('/profile/alcohol/days')
    expect(within(screen.getByTestId('me.alcohol.days.message')).getByText(app.i18n.t('common.saveError'))).toBeOnTheScreen()
    expect(screen.getByTestId('me.alcohol.days.answer.2')).toBeSelected()
    expect(screen.getByTestId('me.alcohol.days.answer.7')).not.toBeSelected()
    expect((await app.storedAnswers()).drinking).toEqual(light)
  })

  // Jest lays nothing out: the page shows 0 to 500, and only the message and the page have a place.
  it.each([
    { name: 'below the visible part: it scrolls into view', top: 700, scrolledTo: 700 + 60 + 8 - 500 },
    { name: 'in view already: nothing moves', top: 400, scrolledTo: null },
  ])('not saved, the message $name', async ({ top, scrolledTo }) => {
    type Answer = (x: number, y: number, width: number, height: number) => void
    const scrollMock = Object.getPrototypeOf(ScrollView.prototype) as { scrollTo: jest.Mock; measureInWindow: jest.Mock; getInnerViewRef: () => unknown }
    const app = await start()
    await press('me.alcohol.days')
    jest.spyOn(scrollMock, 'measureInWindow').mockImplementation(function measure(this: { props: { testID?: string } }, answer: Answer) {
      if (this.props.testID === 'me.alcohol.days.screen.scroll') answer(0, 0, 390, 500)
      if (this.props.testID === 'me.alcohol.days.messagePlace') answer(0, top, 350, 60)
    })
    jest.spyOn(scrollMock, 'getInnerViewRef').mockReturnValue({ measureInWindow: (answer: Answer) => answer(0, 0, 390, 1200) })
    const write = jest.spyOn(app.db, 'transaction').mockRejectedValue(new Error('disk'))
    // The second try gives the message again.
    for (const answer of ['7', '6']) {
      await press(`me.alcohol.days.answer.${answer}`)
      scrollMock.scrollTo.mockClear()
      await fireEvent(screen.getByTestId('me.alcohol.days.messagePlace'), 'layout', { nativeEvent: { layout: { x: 0, y: top, width: 350, height: 60 } } })
      await settle()
      if (scrolledTo === null) expect(scrollMock.scrollTo).not.toHaveBeenCalled()
      else expect(scrollMock.scrollTo).toHaveBeenCalledWith({ y: scrolledTo, animated: expect.any(Boolean) as boolean })
    }
    write.mockRestore()
  })

  // VoiceOver reads it when it comes (`announceForAccessibility`), TalkBack through the live region.
  it.each([
    ['an answer', '/profile/alcohol/days', 'me.alcohol.days.answer.7', 'me.alcohol.days.message', 'me.alcohol.days.answers'],
    ['"Clear"', '/profile/alcohol/days', 'me.alcohol.days.clear', 'me.alcohol.days.message', 'me.alcohol.days.answers'],
    ['"No or rarely"', '/profile/alcohol', 'me.alcohol.answer.noOrRarely', 'me.alcohol.message', 'me.alcohol.answer.noOrRarely'],
    ['an answer in Areas to add', '/add/alcohol/days', 'area.add.alcoholDays.answer.7', 'area.add.alcoholDays.message', 'area.add.alcoholDays.answers'],
  ])('%s not saved: the message under the answers is read, each time', async (_name, url, tapped, message, answers) => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
    // React Native's Jest setup shares one mock between tests.
    announce.mockClear()
    const app = await start({ url })
    const text = app.i18n.t('common.saveError')
    const write = jest.spyOn(app.db, 'transaction').mockRejectedValue(new Error('disk'))
    for (const count of [1, 2]) {
      await press(tapped)
      expect(within(screen.getByTestId(message)).getByText(text)).toBeOnTheScreen()
      expect(screen.getByTestId(message)).toHaveProp('accessibilityLiveRegion', 'polite')
      expect(announce.mock.calls).toEqual(Array(count).fill([text]))
    }
    const drawn = JSON.stringify(screen.toJSON())
    expect(drawn.indexOf(`"${message}"`)).toBeGreaterThan(drawn.indexOf(`"${answers}"`))
    write.mockRestore()
  })

  it('Japanese: the rows and the page are drawn with whole words, and read without the joiners', async () => {
    const app = await start()
    await act(async () => void (await app.i18n.changeLanguage('ja')))
    const plain = app.i18n.t('alcoholQuestions.days.title')
    const drawn = ['ふだんの', '1週間で、', 'お酒を', '飲む日は', '何日', 'ありますか？'].map(joinCharacters).join('')
    expect(within(screen.getByTestId('me.alcohol.days')).getByText(drawn, { normalizer: (text) => text })).toBeOnTheScreen()
    expect(rowLabel('days')).toBe(`${plain}, 2`)
    await press('me.alcohol.days')
    const title = within(screen.getByTestId('me.alcohol.days.screen')).getByRole('header')
    expect(title).toHaveProp('maxFontSizeMultiplier', longTitleMaxFontSizeMultiplier)
    expect(title.props.children).toBe(drawn)
    expect(title.props.accessibilityLabel).toBe(plain)
  })

  it('"Clear" starts where the answers start', async () => {
    await start()
    await press('me.alcohol.days')
    expect(StyleSheet.flatten(screen.getByTestId('me.alcohol.days.clear').props.style)).toMatchObject({ paddingHorizontal: 0 })
  })

  it('"No or rarely" not saved: "Yes" and the three answers stay', async () => {
    const app = await start()
    const write = jest.spyOn(app.db, 'transaction').mockRejectedValue(new Error('disk'))
    await press('me.alcohol.answer.noOrRarely')
    write.mockRestore()
    expect(screen.getByTestId('me.alcohol.message')).toBeOnTheScreen()
    expect(screen.getByTestId('me.alcohol.answer.yes')).toBeSelected()
    expect(rowLabel('days')).toMatch(/, 2$/)
  })

  it.each([
    { url: '/profile/alcohol', tap: 'me.alcohol.answer.noOrRarely' },
    { url: '/profile/alcohol/days', tap: 'me.alcohol.days.answer.6' },
    { url: '/add/alcohol/most', tap: 'area.add.alcoholMost.answer.6plus' },
  ])('$tap after the health agreement stopped: nothing is saved (RF-248)', async ({ url, tap }) => {
    const app = await start({ url })
    const before = await app.storedAnswers()
    await withdrawUnheard(app)
    await press(tap)
    await settle()
    expect(await app.storedAnswers()).toEqual(before)
    expect(app.seen.onboarding).toMatchObject({ healthConsent: 'declined', answers: { alcohol: 'yes', drinking: light } })
  })

  it('the answer changes to "No or rarely" while a question is open (another phone): the question closes', async () => {
    const app = await start()
    await press('me.alcohol.days')
    await act(async () => void (await app.seen.onboarding?.saveAnswer((answers) => setAlcohol(answers, 'noOrRarely'))))
    await settle()
    expect(app.path()).toBe('/profile/alcohol')
  })

  it.each<[string, Setup, string]>([
    ['without "Yes"', { alcohol: 'noOrRarely', url: '/profile/alcohol/days' }, '/profile/alcohol'],
    ['a question the app does not know', { url: '/profile/alcohol/other' }, '/profile/alcohol'],
    ['health information off', { consent: false, url: '/profile/alcohol/days' }, '/profile'],
  ])('a link to a question, %s: another page', async (_name, setup, path) => {
    const app = await start(setup)
    await settle()
    expect(app.path()).toBe(path)
    expect(screen.queryByTestId('me.alcohol.days.screen')).toBeNull()
  })
})

describe('once the answers are in the account', () => {
  const copied = (db: SqlDatabase) => createSetupAnswersRepository(db).settleSetupAnswers({ updatedAt: 't', newId: newTestId }).then(() => undefined)
  const rowsOf = (db: SqlDatabase) => createSetupAnswersRepository(db).load()
  const deletesWaiting = (db: SqlDatabase) =>
    db.getAll("SELECT json_extract(record, '$.question') AS question FROM sync_outbox WHERE table_name = 'setup_answers' AND json_extract(record, '$.deleted') = 1 ORDER BY sequence")

  it('an answer changed and one cleared: the rows follow, and a restart shows the same', async () => {
    const app = await start({ seed: copied })
    expect(await rowsOf(app.db)).toEqual({ alcohol: 'yes', alcohol_days: '2', alcohol_usual: '2' })
    await press('me.alcohol.most')
    await press('me.alcohol.most.answer.3')
    await press('me.alcohol.usual')
    await press('me.alcohol.usual.clear')
    expect(rowLabel('usual')).toMatch(/not added yet$/)
    expect(await rowsOf(app.db)).toEqual({ alcohol: 'yes', alcohol_days: '2', alcohol_most: '3' })
    expect(await deletesWaiting(app.db)).toEqual([{ question: 'alcohol_usual' }])
    const { Providers } = await setUpAreasToAdd({ restartOn: app.db })
    let shown: DrinkingAnswers | undefined
    const Restarted = () => {
      shown = useOnboarding().answers.drinking
      return null
    }
    await render(<Restarted />, { wrapper: Providers })
    await settle()
    expect(shown).toEqual({ days: '2', usual: null, most: '3' })
  })

  it('"No or rarely" deletes the rows, for the account too', async () => {
    const app = await start({ seed: copied })
    await press('me.alcohol.answer.noOrRarely')
    expect(await rowsOf(app.db)).toEqual({ alcohol: 'noOrRarely' })
    expect(await deletesWaiting(app.db)).toEqual([{ question: 'alcohol_days' }, { question: 'alcohol_usual' }])
  })
})

describe('the safety note, before the first tap', () => {
  it.each<[string, Setup, boolean]>([
    ['light answers', {}, false],
    ['6 days', { drinking: { ...light, days: '6' } }, true],
    ['a heavy day for a woman', { sex: 'female', drinking: { ...light, most: '4to5' } }, true],
    ['"Not sure" everywhere', { drinking: { days: 'notSure', usual: 'notSure', most: 'notSure' } }, false],
    ['drinks on 6 of the last 7 days, as before', { drinkDays: 6 }, true],
  ])('%s: the same on "Do you drink alcohol?" and on the Alcohol page', async (_name, setup, isShown) => {
    await start(setup)
    expect(caution() !== null).toBe(isShown)
    await act(async () => router.push('/area/alcohol'))
    await settle()
    expect(screen.getByTestId('area.detail.points')).toBeTruthy()
    expect(screen.queryByTestId('area.detail.alcoholCaution') !== null).toBe(isShown)
  })
})

describe('the safety note follows the saved answers', () => {
  it('6 days saved: it is there after going back; cleared: it goes', async () => {
    await start()
    expect(caution()).toBeNull()
    await press('me.alcohol.days')
    await press('me.alcohol.days.answer.6')
    expect(caution()).not.toBeNull()
    await press('me.alcohol.days')
    await press('me.alcohol.days.clear')
    expect(caution()).toBeNull()
  })

  it('4 or 5 drinks: no note for a man, and the note once the sex in Profile is corrected', async () => {
    const app = await start({ drinking: { ...light, usual: '4to5' } })
    expect(caution()).toBeNull()
    await act(async () => void (await app.seen.onboarding?.saveAnswer((answers) => ({ ...answers, profile: { ...answers.profile, sex: 'female' } }))))
    await settle()
    expect(caution()).not.toBeNull()
  })
})

it('answering, changing and clearing leaves the score exactly as it is', async () => {
  const { seen } = await start({ drinking: emptyDrinking, drinkDays: 5 })
  const before = JSON.stringify(seen.score)
  expect(before).toContain('"alcohol"')
  for (const [question, answer] of [['days', '7'], ['usual', '6plus'], ['most', 'none']] as const) {
    await press(`me.alcohol.${question}`)
    await press(`me.alcohol.${question}.answer.${answer}`)
    expect(JSON.stringify(seen.score)).toBe(before)
  }
  await press('me.alcohol.days')
  await press('me.alcohol.days.clear')
  expect(JSON.stringify(seen.score)).toBe(before)
})

it('the answers never change the score', async () => {
  const resultWith = async (drinking: DrinkingAnswers) => {
    const { seen } = await start({ drinking, drinkDays: 3 })
    const score = JSON.stringify(seen.score)
    await screen.unmount()
    return score
  }
  const without = await resultWith(emptyDrinking)
  expect(without).toContain('"alcohol"')
  expect(await resultWith({ days: '7', usual: '6plus', most: '6plus' })).toBe(without)
})

it('Areas to add: "Yes" saves and stays, and the rows and pages are the same, under their own test IDs', async () => {
  const app = await start({ alcohol: null, drinking: emptyDrinking, url: '/add/alcohol' })
  await press('area.add.answer.yes')
  expect((await app.storedAnswers()).alcohol).toBe('yes')
  await press('area.add.alcoholDays')
  expect(app.path()).toBe('/add/alcohol/days')
  await press('area.add.alcoholDays.answer.lessThan1')
  expect(app.path()).toBe('/add/alcohol')
  expect(labelOf('area.add.alcoholDays')).toMatch(/, Less than 1$/)
})

// MOB-006: the page under another one stays mounted, so both show the error.
it('answers that can not be read, with a page over the question: the title is said once, and again on the way back', async () => {
  const title = "What is saved on this phone can't be opened right now"
  const app = await setUpAreasToAdd()
  jest.spyOn(app.onboardingRepository, 'loadState').mockRejectedValue(new Error('disk'))
  const Layout = () => <app.Providers><Stack screenOptions={{ headerShown: false }} /></app.Providers>
  await renderRouter({ _layout: Layout, 'add/[question]': AddEntryRoute, 'add/alcohol/[question]': AddAlcoholQuestionRoute }, { initialUrl: '/add/alcohol' })
  await settle()
  await act(async () => router.push('/add/alcohol/days'))
  await settle()
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility')
  announce.mockClear()
  const shown = screen.getAllByTestId('onboarding.storageError.tryAgain', { includeHiddenElements: true })
  expect(shown).toHaveLength(2)
  await fireEvent.press(screen.getByTestId('onboarding.storageError.tryAgain'))
  await settle()
  expect(announce.mock.calls).toEqual([[title]])
  await act(async () => router.back())
  await settle()
  expect(announce.mock.calls).toEqual([[title], [title]])
})

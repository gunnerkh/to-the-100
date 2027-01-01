import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import { renderRouter } from 'expo-router/testing-library'
import { AccessibilityInfo } from 'react-native'
import { joinCharacters } from './japaneseBreaks'
import { longTitleMaxFontSizeMultiplier } from './consts'
import { emptyAnswers, emptyDrinking, parseAnswers, serializeAnswers, type DrinkingAnswers, type OnboardingAnswers } from './onboardingAnswers'
import type { OnboardingStep } from './onboardingFlow'
import { createFakeServices, createMemoryRepository, createRouteMap, storeMemoryHealthDecision } from './onboardingTestHarness'

// Our three alcohol questions in setup (docs/design/alcohol-questions.md 2, tests 1, 2 and 6).
let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockFontScale }),
}))
beforeEach(() => {
  mockFontScale = 1
})

const pages = ['days', 'usual', 'most'] as const
const en = createI18n({ language: 'en' })
const caution = en.t('focusDetail.alcoholCaution')
const intro = en.t('alcoholQuestions.intro')

const start = async (step: OnboardingStep, answers: Partial<OnboardingAnswers> = {}, language = 'en', initialUrl = '/onboarding') => {
  const repository = createMemoryRepository({ currentStep: step, answers: serializeAnswers({ ...emptyAnswers, ...answers }), completedAt: null, updatedAt: 't0' })
  storeMemoryHealthDecision(repository, true, 'uk')
  const view = await renderRouter(createRouteMap(repository, createFakeServices(), language), { initialUrl })
  await screen.findByTestId('onboarding.progress')
  return { repository, view, saved: () => parseAnswers(repository.state?.answers) }
}
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID))
const page = (question: (typeof pages)[number]) => screen.findByTestId(`onboarding.alcohol.${question}`)

// The order of what is on the page, as drawn and as read.
const orderOf = (testID: string, ...parts: string[]): number[] => {
  const text = JSON.stringify(within(screen.getByTestId(testID)).getByTestId(`${testID}.scroll`).children.map((child) => (typeof child === 'string' ? child : child.toJSON())))
  return parts.map((part) => text.indexOf(part))
}

it('"Yes": three pages with the step of screen 6, nothing ticked and the note above the answers; then screen 7', async () => {
  const app = await start('alcohol')
  await press('onboarding.alcohol.answer.yes')
  await press('onboarding.alcohol.continue')
  for (const question of pages) {
    await page(question)
    const testID = `onboarding.alcohol.${question}`
    expect(within(screen.getByTestId(testID)).getByLabelText('Step 6 of 9')).toBeOnTheScreen()
    const options = within(screen.getByTestId(testID)).getAllByRole('radio')
    expect(options).toHaveLength({ days: 9, usual: 6, most: 7 }[question])
    for (const option of options) expect(option).not.toBeSelected()
    const [note = -1, answers = -1] = orderOf(testID, caution, `${testID}.answer.`)
    expect(note).toBeGreaterThan(-1)
    expect(answers).toBeGreaterThan(note)
    await press(`${testID}.continue`)
  }
  expect(await screen.findByTestId('onboarding.baseline')).toBeOnTheScreen()
  // Continue without an answer saves none.
  expect(app.saved()).toMatchObject({ alcohol: 'yes', drinking: emptyDrinking })
})

it('the answers are saved, Back keeps them, and Skip leaves this one out and goes to the next', async () => {
  const app = await start('alcohol', { alcohol: 'yes' })
  await press('onboarding.alcohol.continue')
  await page('days')
  await press('onboarding.alcohol.days.answer.3')
  await press('onboarding.alcohol.days.continue')
  await page('usual')
  await press('onboarding.alcohol.usual.answer.2')
  await press('onboarding.alcohol.usual.skip')
  await page('most')
  await press('onboarding.alcohol.most.answer.4to5')
  await waitFor(() => expect(app.saved().drinking).toEqual({ days: '3', usual: null, most: '4to5' }))
  await press('onboarding.back')
  await waitFor(() => expect(app.view.getPathname()).toBe('/onboarding/alcohol-usual'))
  await press('onboarding.back')
  await waitFor(() => expect(app.view.getPathname()).toBe('/onboarding/alcohol-days'))
  expect(screen.getByTestId('onboarding.alcohol.days.answer.3')).toBeSelected()
})

it.each(['onboarding.alcohol.skip', 'onboarding.alcohol.continue'])('"No or rarely" or Skip on "Do you drink alcohol?": no questions, and none of their answers stay (%s)', async (way) => {
  const drinking: DrinkingAnswers = { days: '6', usual: '3', most: '6plus' }
  const app = await start('alcohol', { alcohol: 'yes', drinking })
  if (way.endsWith('continue')) await press('onboarding.alcohol.answer.noOrRarely')
  await press(way)
  expect(await screen.findByTestId('onboarding.baseline')).toBeOnTheScreen()
  await waitFor(() => expect(app.saved().drinking).toEqual(emptyDrinking))
  await press('onboarding.back')
  await waitFor(() => expect(app.view.getPathname()).toBe('/onboarding/alcohol'))
})

it('the "These answers…" line: on the first page only, in one visit', async () => {
  await start('alcohol', { alcohol: 'yes' })
  await press('onboarding.alcohol.continue')
  await page('days')
  expect(screen.getByText(intro)).toBeOnTheScreen()
  await press('onboarding.alcohol.days.continue')
  await page('usual')
  expect(screen.queryByTestId('onboarding.alcohol.usual.intro')).toBeNull()
  await press('onboarding.alcohol.usual.continue')
  await page('most')
  expect(screen.queryByTestId('onboarding.alcohol.most.intro')).toBeNull()
})

it.each([
  ['alcoholUsual', 'usual'],
  ['alcoholMost', 'most'],
] as const)('closed on %s: setup reopens there, with the line', async (step, question) => {
  await start(step, { alcohol: 'yes' })
  await page(question)
  expect(screen.getByTestId(`onboarding.alcohol.${question}.intro`)).toHaveTextContent(intro)
})

it('closed on the second page: its answer and the first one are still there, and Back goes through the pages', async () => {
  const app = await start('alcoholUsual', { alcohol: 'yes', drinking: { days: '3', usual: '2', most: null } })
  await page('usual')
  expect(screen.getByTestId('onboarding.alcohol.usual.answer.2')).toBeSelected()
  await press('onboarding.back')
  await waitFor(() => expect(app.view.getPathname()).toBe('/onboarding/alcohol-days'))
  expect(screen.getByTestId('onboarding.alcohol.days.answer.3')).toBeSelected()
  await press('onboarding.back')
  await waitFor(() => expect(app.view.getPathname()).toBe('/onboarding/alcohol'))
  expect(app.saved().drinking).toEqual({ days: '3', usual: '2', most: null })
})

it('closed on the third page: Back opens the second one, with the note above the answers and the saved answer', async () => {
  const app = await start('alcoholMost', { alcohol: 'yes', drinking: { days: '3', usual: '2', most: null } })
  await page('most')
  await press('onboarding.back')
  await waitFor(() => expect(app.view.getPathname()).toBe('/onboarding/alcohol-usual'))
  await page('usual')
  const [note = -1, answers = -1] = orderOf('onboarding.alcohol.usual', caution, 'onboarding.alcohol.usual.answer.')
  expect(note).toBeGreaterThan(-1)
  expect(answers).toBeGreaterThan(note)
  expect(screen.getByTestId('onboarding.alcohol.usual.answer.2')).toBeSelected()
})

it('closed on the second page: the third page then has no "These answers…" line', async () => {
  await start('alcoholUsual', { alcohol: 'yes' })
  await page('usual')
  await press('onboarding.alcohol.usual.continue')
  await page('most')
  expect(screen.queryByTestId('onboarding.alcohol.most.intro')).toBeNull()
})

it.each(['noOrRarely', null] as const)('a link to a question after %s: "Do you drink alcohol?" instead', async (alcohol) => {
  const app = await start('alcohol', { alcohol }, 'en', '/onboarding/alcohol-usual')
  await waitFor(() => expect(app.view.getPathname()).toBe('/onboarding/alcohol'))
  expect(screen.queryByTestId('onboarding.alcohol.usual')).toBeNull()
})

// A "Yes" to another text, or none at all. As where setup reopens: screen 3 first. The saved answers stay only after a "Yes".
it.each(['askAgain', 'neverAsked'] as const)('a link to a question without an agreement that counts (%s): the agreement instead', async (agreement) => {
  const drinking: DrinkingAnswers = { days: '3', usual: '2', most: null }
  const repository = createMemoryRepository({ currentStep: 'alcoholUsual', answers: serializeAnswers({ ...emptyAnswers, alcohol: 'yes', drinking }), completedAt: null, updatedAt: 't0' })
  if (agreement === 'askAgain') {
    storeMemoryHealthDecision(repository, true, 'uk')
    repository.market = 'eu'
  }
  const view = await renderRouter(createRouteMap(repository, createFakeServices()), { initialUrl: '/onboarding/alcohol-usual' })
  await screen.findByTestId('onboarding.progress')
  await waitFor(() => expect(view.getPathname()).toBe('/onboarding/consent'))
  expect(screen.queryByTestId('onboarding.alcohol.usual')).toBeNull()
  expect(parseAnswers(repository.state?.answers)).toMatchObject(agreement === 'askAgain' ? { alcohol: 'yes', drinking } : { alcohol: null, drinking: emptyDrinking })
})

it('Skip on all three: screen 7, and three times no answer', async () => {
  const app = await start('alcoholDays', { alcohol: 'yes', drinking: { days: '6', usual: '3', most: '6plus' } })
  for (const question of pages) {
    await page(question)
    await press(`onboarding.alcohol.${question}.skip`)
  }
  expect(await screen.findByTestId('onboarding.baseline')).toBeOnTheScreen()
  await waitFor(() => expect(app.saved()).toMatchObject({ alcohol: 'yes', drinking: emptyDrinking }))
})

it('"Do you drink alcohol?" in setup never has the note, whatever is saved; "No or rarely" and then "Yes" starts again with none', async () => {
  const app = await start('alcohol', { alcohol: 'yes', drinking: { days: '7', usual: '6plus', most: '6plus' } })
  expect(screen.queryByText(caution)).toBeNull()
  await press('onboarding.alcohol.answer.noOrRarely')
  await press('onboarding.alcohol.answer.yes')
  await press('onboarding.alcohol.continue')
  await page('days')
  for (const option of within(screen.getByTestId('onboarding.alcohol.days')).getAllByRole('radio')) expect(option).not.toBeSelected()
  await waitFor(() => expect(app.saved()).toMatchObject({ alcohol: 'yes', drinking: emptyDrinking }))
})

it.each(['en', 'az', 'ja'])('%s at 200%%: the note stands above the first answer on every page', async (language) => {
  mockFontScale = 2
  const note = createI18n({ language }).t('focusDetail.alcoholCaution')
  await start('alcoholDays', { alcohol: 'yes' }, language)
  for (const question of pages) {
    await page(question)
    const testID = `onboarding.alcohol.${question}`
    const [noteAt = -1, answersAt = -1] = orderOf(testID, note, `${testID}.answer.`)
    expect(noteAt).toBeGreaterThan(-1)
    expect(answersAt).toBeGreaterThan(noteAt)
    await press(`${testID}.continue`)
  }
})

it('questions 2 and 3 say how much a drink is, and to choose the higher answer; question 1 does not', async () => {
  await start('alcoholDays', { alcohol: 'yes' })
  await page('days')
  expect(screen.queryByTestId('onboarding.alcohol.days.sizes')).toBeNull()
  await press('onboarding.alcohol.days.continue')
  await page('usual')
  expect(screen.getByText(en.t('alcoholQuestions.chooseHigher'))).toBeOnTheScreen()
  await press('onboarding.alcohol.usual.sizes')
  expect(screen.getByLabelText('Beer (5%), 250\u00A0ml')).toBeOnTheScreen()
})

describe('the answers side by side', () => {
  const layout = (testID: string, width: number) => fireEvent(screen.getByTestId(testID, { includeHiddenElements: true }), 'layout', { nativeEvent: { layout: { x: 0, y: 0, height: 52, width } } })
  // The rows as they are drawn: the values in each.
  const rows = (question: (typeof pages)[number]): string[][] =>
    screen.getByTestId(`onboarding.alcohol.${question}.answers.options`).children.map((row) =>
      typeof row === 'string' ? [] : within(row).getAllByRole('radio').map(({ props }) => String(props.testID).split('.').at(-1) ?? ''),
    )

  it('question 1: "Less than 1" and "Not sure" over the full width, the numbers in columns of four', async () => {
    await start('alcoholDays', { alcohol: 'yes' })
    await page('days')
    expect(rows('days')).toEqual([['lessThan1'], ['1', '2', '3', '4'], ['5', '6', '7'], ['notSure']])
    expect(screen.getByLabelText(en.t('alcoholQuestions.days.title'))).toBeOnTheScreen()
  })

  it('question 3 in two columns, and in one as soon as one word does not fit', async () => {
    await start('alcoholMost', { alcohol: 'yes' })
    await page('most')
    const answers = 'onboarding.alcohol.most.answers'
    await layout(answers, 328)
    // Only measured: a keyboard on Android can't reach it.
    expect(within(screen.getByTestId(`${answers}.measured.0`, { includeHiddenElements: true })).getByRole('radio', { includeHiddenElements: true })).toHaveProp('focusable', false)
    await layout(`${answers}.measured.0`, 160)
    expect(rows('most')).toEqual([['none', 'upTo1'], ['2', '3'], ['4to5', '6plus'], ['notSure']])
    await layout(`${answers}.measured.1`, 161)
    expect(rows('most')).toEqual([['none'], ['upTo1'], ['2'], ['3'], ['4to5'], ['6plus'], ['notSure']])
  })

  it.each(pages)('question "%s" in one column from 150%% text, in the same order', async (question) => {
    mockFontScale = 1.5
    await start(({ days: 'alcoholDays', usual: 'alcoholUsual', most: 'alcoholMost' } as const)[question], { alcohol: 'yes' })
    await page(question)
    for (const row of rows(question)) expect(row).toHaveLength(1)
  })

  it('Japanese breaks only between words, and is read without the joiners', async () => {
    await start('alcoholMost', { alcohol: 'yes' }, 'ja')
    await page('most')
    const answer = screen.getByTestId('onboarding.alcohol.most.answer.4to5')
    expect(answer.props.accessibilityLabel).toBe('4〜5ドリンク')
    const drawn = within(answer).getByText(/ド/, { normalizer: (text) => text }).props.children as string
    expect(drawn.split(/(?<!\u2060)(?!\u2060|$)/)).toEqual(['4\u2060〜\u20605', 'ド\u2060リ\u2060ン\u2060ク'])
    expect(screen.getByTestId('onboarding.alcohol.most.answer.upTo1').props.accessibilityLabel).toBe('1ドリンク以下')
  })
})

it.each([
  ['alcoholDays', 'days', '何日'],
  ['alcoholUsual', 'usual', 'だいたい'],
  ['alcoholMost', 'most', 'どのくらい'],
] as const)('Japanese, %s: the title is drawn with whole words, and read without the joiners', async (step, question, word) => {
  await start(step, { alcohol: 'yes' }, 'ja')
  const title = within(await page(question)).getByRole('header')
  expect(title).toHaveProp('maxFontSizeMultiplier', longTitleMaxFontSizeMultiplier)
  const plain = createI18n({ language: 'ja' }).t(`alcoholQuestions.${question}.title`)
  expect(title.props.children).toContain(joinCharacters(word))
  expect(String(title.props.children).replaceAll('\u2060', '')).toBe(plain)
  expect(title.props.accessibilityLabel).toBe(plain)
})

// The line of every page in setup: above Continue, read by VoiceOver when it comes and by TalkBack through the live region.
it('not saved: each page says so above Continue and reads it, each time; the next saved answer takes it away', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
  // React Native's Jest setup shares one mock between tests.
  announce.mockClear()
  const app = await start('alcoholDays', { alcohol: 'yes' })
  const text = en.t('onboarding.saveError')
  const saveState = app.repository.saveState
  let failures = 0
  for (const question of pages) {
    await page(question)
    const testID = `onboarding.alcohol.${question}`
    expect(within(screen.getByTestId(testID)).queryByText(text)).toBeNull()
    app.repository.saveState = async () => Promise.reject(new Error('disk'))
    await press(`${testID}.answer.2`)
    const line = await within(screen.getByTestId(testID)).findByText(text)
    failures += 1
    await waitFor(() => expect(announce.mock.calls).toEqual(Array(failures).fill([text])))
    expect(line.parent).toHaveProp('accessibilityLiveRegion', 'polite')
    const drawn = JSON.stringify(screen.toJSON())
    expect(drawn.indexOf(String(line.props.children))).toBeLessThan(drawn.indexOf(`"${testID}.continue"`))
    expect(screen.getByTestId(`${testID}.answer.2`)).toBeSelected()
    app.repository.saveState = saveState
    await press(`${testID}.answer.3`)
    await waitFor(() => expect(within(screen.getByTestId(testID)).queryByText(text)).toBeNull())
    await press(`${testID}.continue`)
  }
  expect(app.saved().drinking).toEqual({ days: '3', usual: '3', most: '3' })
})

it('a change elsewhere in setup does not touch them', async () => {
  const drinking: DrinkingAnswers = { days: '3', usual: '2', most: '3' }
  const app = await start('baseline', { alcohol: 'yes', drinking })
  await press('onboarding.baseline.crisisContacts.3to5')
  await act(async () => undefined)
  expect(app.saved().drinking).toEqual(drinking)
})

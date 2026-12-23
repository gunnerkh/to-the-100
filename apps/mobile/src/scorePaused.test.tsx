import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { createAiConsentGate } from './aiConsent'
import { setUpCheckIn } from './checkInTestHarness'
import { AreaDetailScreen, HealthConsentScreen, HomeScreen, ScoreInfoScreen, WhyScoreMovedScreen } from './components'
import { scoreCardRowsFor } from './components/HomeScreen/scoreText'
import { ScoreStatusLine } from './components/HomeScreen/ScoreStatusLine'
import { colors, healthConsentPurpose, healthConsentText, type ConsentMarket } from './consts'
import { createHealthConsentChanges } from './healthConsentChanges'
import { useOnboarding } from './hooks'
import type { MemoryRepository } from './onboardingTestHarness'

// RF-156: a stored "yes" that no longer counts pauses the score. Home, area pages, "How your score works" and "Why your
// score moved" say so, and "See why" opens the health agreement screen, which gives the reason. Each test starts from
// what is stored, as after a restart. The real store, provider and gate run here.

type Phone = { answer?: { version: string; granted?: boolean }; market?: ConsentMarket | null; floors?: MemoryRepository['floors']; language?: string; hasNewText?: boolean }

afterEach(() => jest.restoreAllMocks())

const places = ['home', 'area', 'info', 'moved'] as const
type Place = (typeof places)[number]

// "Continue without agreeing" on onboarding screen 3, which answers through the provider and not through the gate.
const OnboardingNo = () => {
  const { recordHealthConsent } = useOnboarding()
  return <Pressable testID="onboarding.no" onPress={() => void recordHealthConsent(false, 'en')} />
}

const openPhone = async ({ answer, market = 'uk', floors = {}, language = 'en', hasNewText = false }: Phone) => {
  if (hasNewText) jest.replaceProperty(healthConsentText, 'uk', { major: 1, minor: 0 })
  const changes = createHealthConsentChanges()
  const { Providers, repository } = setUpCheckIn({ services: { region: 'GB' }, language, onHealthConsentChanged: changes.subscribe })
  repository.market = market
  repository.floors = floors
  repository.consents.length = 0
  if (answer) repository.consents.push({ id: 'earlier', purpose: healthConsentPurpose, granted: true, recordedAt: 't0', ...answer })
  let ids = 0
  const gate = createAiConsentGate({
    openConsents: async () => repository,
    openSync: async () => null,
    newId: () => `new-${(ids += 1)}`,
    now: () => new Date('2026-12-23T10:00:00.000Z'),
    region: 'GB',
    onHealthConsentChanged: changes.notify,
  })
  // All four at once, each with its own links; "See why" and "Turn it on" open the agreement over them.
  const Places = () => {
    const [isAsking, setIsAsking] = useState(false)
    const onOpen = ({ to }: { to: string }) => setIsAsking(to === 'scoreConsent')
    const back = jest.fn()
    return (
      <>
        <View testID="place.home">
          <HomeScreen onOpen={onOpen} />
        </View>
        <View testID="place.area">
          <AreaDetailScreen pillar="sleep" onOpen={onOpen} onBack={back} />
        </View>
        <View testID="place.info">
          <ScoreInfoScreen onOpen={onOpen} onBack={back} />
        </View>
        <View testID="place.moved">
          <WhyScoreMovedScreen onOpen={onOpen} onBack={back} />
        </View>
        <OnboardingNo />
        {isAsking ? <HealthConsentScreen gate={gate} onAgreed={() => setIsAsking(false)} onDone={() => setIsAsking(false)} /> : null}
      </>
    )
  }
  await render(
    <Providers>
      <Places />
    </Providers>,
  )
  await screen.findByTestId('home.today')
  return { repository, changes }
}

const pausedLinks: Record<Place, string> = {
  home: 'home.score.state.paused',
  area: 'area.detail.nextStep.seeWhy',
  info: 'scoreInfo.seeWhy',
  moved: 'progress.why.seeWhy',
}
const offLinks: Record<Place, string> = {
  home: 'home.score.state.off',
  area: 'area.detail.nextStep.turnOn',
  info: 'scoreInfo.turnOn',
  moved: 'progress.why.turnOn',
}
const shownOf = (links: Record<Place, string>) => places.filter((place) => screen.queryByTestId(links[place]) !== null)
const expectPaused = async () => {
  await waitFor(() => expect(shownOf(pausedLinks)).toEqual([...places]))
  expect(shownOf(offLinks)).toEqual([])
}
const expectOff = async () => {
  await waitFor(() => expect(shownOf(offLinks)).toEqual([...places]))
  expect(shownOf(pausedLinks)).toEqual([])
}
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID))

const reasonLines = ['snap.healthConsent.countryChanged', 'snap.healthConsent.changed', 'snap.healthConsent.updateApp']
const reasons: [string, Phone, string][] = [
  ['the country changed', { answer: { version: '0.1-eu' } }, 'snap.healthConsent.countryChanged'],
  ['the agreement changed', { answer: { version: '0.1-uk' }, hasNewText: true }, 'snap.healthConsent.changed'],
  ['this app is too old', { answer: { version: '0.1-uk' }, floors: { uk: 1 } }, 'snap.healthConsent.updateApp'],
  ['an old "yes" without a saved country', { answer: { version: '2026-11-29-eu' }, market: null }, 'snap.healthConsent.changed'],
]

describe.each(reasons)('paused: %s', (_name, phone, reason) => {
  it.each(places)('all four places say "paused"; "See why" in %s opens the reason, and closing keeps "paused"', async (place) => {
    const { repository } = await openPhone(phone)
    await expectPaused()
    await press(pausedLinks[place])
    expect(await screen.findByTestId(reason)).toBeOnTheScreen()
    expect(reasonLines.filter((testID) => screen.queryByTestId(testID) !== null)).toEqual([reason])
    await press(reason === 'snap.healthConsent.updateApp' ? 'snap.healthConsent.updateApp.close' : 'snap.healthConsent.close')
    await expectPaused()
    expect(repository.consents).toHaveLength(1)
  })
})

it.each<[string, Phone]>([
  ['no answer', { market: null }],
  ['no answer, and this app is too old', { floors: { uk: 1 } }],
  ['a "no"', { answer: { version: '0.1-uk', granted: false } }],
  ['a "no", and this app is too old', { answer: { version: '0.1-uk', granted: false }, floors: { uk: 1 } }],
  ['a "no" for another country', { answer: { version: '0.1-eu', granted: false } }],
])('%s: "off", as before', async (_name, phone) => {
  await openPhone(phone)
  await expectOff()
  await press(offLinks.home)
  await waitFor(() => expect(screen.queryByTestId('snap.healthConsent') ?? screen.queryByTestId('snap.healthConsent.updateApp')).not.toBeNull())
  expect(screen.queryByTestId('snap.healthConsent.changed')).toBeNull()
  expect(screen.queryByTestId('snap.healthConsent.countryChanged')).toBeNull()
})

it('the signed texts, and what a screen reader says', async () => {
  await openPhone({ answer: { version: '0.1-eu' } })
  await expectPaused()
  expect(screen.getByTestId('home.score.status')).toHaveTextContent('Your score is paused · See why')
  expect(screen.getByTestId('home.score.state.paused').props.accessibilityLabel).toBe('To-the-100 score is paused. See why')
  expect(screen.getByTestId('home.score.howItWorks')).toBeOnTheScreen()
  expect(screen.getByTestId('area.detail.nextStep')).toHaveTextContent(
    "Your score is pausedYou'll see your level, points and next step for this area when your score is on again.See why",
  )
  expect(screen.getByTestId('scoreInfo.seeWhy')).toHaveTextContent('Your score is paused · See why')
  expect(screen.getByTestId('progress.why.seeWhy')).toHaveTextContent('Your score is paused · See why')
  // No number or area on Home, and nothing about "off" anywhere.
  for (const testID of ['home.areas', 'home.focus', 'home.review']) expect(screen.queryByTestId(testID)).toBeNull()
  expect(screen.queryByText(/score is off|Turn it on/)).toBeNull()

  await press('home.score.state.paused')
  await press('snap.healthConsent.close')
})

it('the line for a changed agreement', async () => {
  await openPhone({ answer: { version: '0.1-uk' }, hasNewText: true })
  await press('home.score.state.paused')
  expect(await screen.findByTestId('snap.healthConsent.changed')).toHaveTextContent(
    "This agreement has changed, so we're asking you again. Until you agree, your score is paused.",
  )
})

it('the reason arrives while the screens are open: they change without a restart', async () => {
  const { repository, changes } = await openPhone({ answer: { version: '0.1-uk' } })
  await waitFor(() => expect(screen.queryByTestId('home.score.state.building') ?? screen.queryByTestId('home.score.state.number')).not.toBeNull())
  repository.floors = { uk: 1 }
  await act(async () => changes.notify())
  await waitFor(() => expect(screen.getByTestId('home.score.state.paused')).toBeOnTheScreen())
  expect(screen.getByTestId('area.detail.nextStep.seeWhy')).toBeOnTheScreen()
  expect(screen.getByTestId('scoreInfo.seeWhy')).toBeOnTheScreen()
  expect(screen.getByTestId('progress.why.seeWhy')).toBeOnTheScreen()
})

it('"Agree and continue" brings the score back everywhere', async () => {
  await openPhone({ answer: { version: '0.1-eu' } })
  await expectPaused()
  await press('home.score.state.paused')
  await press('snap.healthConsent.checkbox')
  await press('snap.healthConsent.agree')
  await waitFor(() => expect(shownOf(pausedLinks)).toEqual([]))
  expect(shownOf(offLinks)).toEqual([])
  await waitFor(() => expect(screen.queryByTestId('home.score.state.building') ?? screen.queryByTestId('home.score.state.number')).not.toBeNull())
})

it('"Continue without agreeing" says "off" everywhere', async () => {
  await openPhone({ answer: { version: '0.1-eu' } })
  await expectPaused()
  await press('home.score.state.paused')
  await press('snap.healthConsent.decline')
  await expectOff()
})

it('a "no" on onboarding screen 3 says "off" too', async () => {
  await openPhone({ answer: { version: '0.1-eu' } })
  await expectPaused()
  await press('onboarding.no')
  await expectOff()
})

// The end of Home's line looks like the app's other links, but the card stays the one button (Halimat, RF-156).
const homeLines = [
  ['en', 'paused', 'Your score is paused · ', 'See why', 'To-the-100 score is paused. See why'],
  ['en', 'off', 'Your score is off · ', 'Turn it on', 'To-the-100 score is off. Turn it on'],
  ['az', 'paused', 'Balınız müvəqqəti dayandırılıb · ', 'Səbəbinə baxın', 'To-the-100 balı müvəqqəti dayandırılıb. Səbəbinə baxın'],
  ['az', 'off', 'Balınız söndürülüb · ', 'Açın', 'To-the-100 balı söndürülüb. Açın'],
  ['ja', 'paused', 'スコアは一時停止しています・', '理由を見る', 'To-the-100スコアは一時停止しています。理由を見る'],
  ['ja', 'off', 'スコアはオフです・', 'オンにする', 'To-the-100スコアはオフです。オンにする'],
] as const

it.each(homeLines)('%s, %s: the last words on Home look like a link, inside the one button', async (language, kind, start, link, label) => {
  await openPhone(kind === 'paused' ? { answer: { version: '0.1-eu' }, language } : { market: null, language })
  const card = await screen.findByTestId(`home.score.state.${kind}`)
  const line = screen.getByTestId('home.score.status')
  expect(line).toHaveTextContent(start + link, { normalizer: (text) => text })
  const words = within(line).getByText(link)
  expect(StyleSheet.flatten(words.props.style)).toEqual({ color: colors.light.accent, fontWeight: '600', textDecorationLine: 'underline' })
  expect(StyleSheet.flatten(line.props.style)).toMatchObject({ color: colors.light.text })
  expect(StyleSheet.flatten(line.props.style).textDecorationLine).toBeUndefined()
  expect(words.props.onPress ?? words.props.onClick).toBeUndefined()
  expect(words.props.accessibilityRole).toBeUndefined()
  expect(card.props.accessibilityRole).toBe('button')
  expect(card.props.accessibilityLabel).toBe(label)
})

it.each(homeLines)('%s, %s: "How your score works" and "Why your score moved" read it as a link, without the dot', async (language, kind, start, link, label) => {
  await openPhone(kind === 'paused' ? { answer: { version: '0.1-eu' }, language } : { market: null, language })
  const links = kind === 'paused' ? pausedLinks : offLinks
  for (const place of ['info', 'moved'] as const) {
    const element = await screen.findByTestId(links[place])
    expect(element).toHaveTextContent(start + link, { normalizer: (text) => text })
    expect(element.props.accessibilityRole).toBe('link')
    expect(element.props.accessibilityLabel).toBe(label)
  }
})

it('a line that does not end with the link words is shown plain', async () => {
  await render(<ScoreStatusLine text="Your score is paused" linkPart="See why" icon={null} testID="line" iconTestID="icon" />)
  expect(screen.getByTestId('line').props.children).toBe('Your score is paused')
})

it('the card keeps the same rows as when the score is off, so Home does not jump', () => {
  expect(scoreCardRowsFor({ kind: 'paused' })).toEqual(scoreCardRowsFor({ kind: 'off' }))
})

it.each([
  ['az', 'Balınız müvəqqəti dayandırılıb · Səbəbinə baxın'],
  ['ja', 'スコアは一時停止しています・理由を見る'],
])('%s: the line on Home', async (language, line) => {
  await openPhone({ answer: { version: '0.1-eu' }, language })
  await waitFor(() => expect(screen.getByTestId('home.score.status')).toHaveTextContent(line))
})

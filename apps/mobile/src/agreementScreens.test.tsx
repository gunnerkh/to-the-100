import { cleanup, fireEvent, render, screen } from '@testing-library/react-native'
import { createI18n, supportedLanguages, type SupportedLanguage } from '@tothe100/core-i18n'
import type { HealthPlatform } from '@tothe100/platform-health'
import { renderRouter } from 'expo-router/testing-library'
import type { ReactElement } from 'react'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { aiAgreementContent, healthAgreementContent } from '../release/agreementTexts'
import { AiConsentView, HealthConsentView, type AiConsentDecline } from './components'
import { aiConsentUsesCheckbox, consentMarkets, healthConsentText, type ConsentMarket } from './consts'
import type { PauseReason } from './healthConsent'
import { emptyAnswers, serializeAnswers } from './onboardingAnswers'
import { createFakeHealthAdapter, createFakeServices, createMemoryRepository, createRouteMap } from './onboardingTestHarness'

// RF-149: the frozen copies hold exactly what the agreement screens show. A line added to a screen and not to
// release/agreementTexts.ts, or the other way round, fails here.

type TreeNode = string | { type: string; children: TreeNode[] | null }

const textIn = (node: TreeNode): string => (typeof node === 'string' ? node : (node.children ?? []).map(textIn).join(''))
const isWords = (text: string): boolean => /\p{L}/u.test(text) && !/^\p{Co}+$/u.test(text)

// Each text on the screen once; words inside a text (the bold lead) belong to it.
const linesIn = (node: TreeNode): string[] => {
  if (typeof node === 'string') return []
  return node.type === 'Text' ? [textIn(node)].filter(isWords) : (node.children ?? []).flatMap(linesIn)
}
const linesOnScreen = (): string[] => [screen.toJSON() as TreeNode | TreeNode[] | null].flat().flatMap((node) => (node ? linesIn(node) : []))

const linesOf = (content: unknown): string[] => (typeof content === 'string' ? [content] : Object.values(content as object).flatMap(linesOf))
const sorted = (lines: Iterable<string>): string[] => [...new Set(lines)].sort()

const press = async (testID: string) => {
  await fireEvent.press(screen.getByTestId(testID))
}

const show = async (language: SupportedLanguage, element: ReactElement) => {
  await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <I18nextProvider i18n={createI18n({ language })}>{element}</I18nextProvider>
    </SafeAreaProvider>,
  )
}

const doNothing = () => undefined

// `reason` null: the first time, with no earlier answer.
const onboardingLines = async (market: ConsentMarket, language: SupportedLanguage, platform: HealthPlatform, reason: PauseReason | null) => {
  const repository = createMemoryRepository({ currentStep: 'consent', answers: serializeAnswers(emptyAnswers), completedAt: null, updatedAt: 't0' })
  const answeredIn = reason === 'countryChanged' ? (consentMarkets.find((other) => other !== market) ?? market) : market
  const { major, minor } = healthConsentText[answeredIn]
  repository.market = market
  if (reason) repository.consents.push({ id: 'earlier', purpose: 'healthProcessing', version: `${major}.${minor}-${answeredIn}`, granted: true, recordedAt: 't0' })
  // The text changed since: a new major asks again.
  const text = reason === 'textChanged' ? { ...healthConsentText, [market]: { major: major + 1, minor: 0 } } : healthConsentText
  const property = jest.replaceProperty(healthConsentText, market, text[market])
  await renderRouter(createRouteMap(repository, createFakeServices({ healthAdapter: createFakeHealthAdapter(platform) }), language), { initialUrl: '/onboarding' })
  await screen.findByTestId('onboarding.consent')
  await press('onboarding.consent.readMore')
  await press('onboarding.consent.connectHealth')
  const lines = linesOnScreen()
  await cleanup()
  property.restore()
  const t = createI18n({ language }).t
  // The frame around every onboarding screen, not part of the agreement.
  return lines.filter((line) => line !== t('common.back') && line !== t('common.skip'))
}

const laterLines = async (market: ConsentMarket, language: SupportedLanguage, reason: PauseReason | null) => {
  await show(
    language,
    <HealthConsentView market={market} needsAppUpdate={false} reason={reason} isSaving={false} failedAnswer={null} onAgree={doNothing} onDecline={doNothing} onClose={doNothing} />,
  )
  await press('snap.healthConsent.readMore')
  await press('snap.healthConsent.agree')
  const lines = linesOnScreen()
  await cleanup()
  return lines
}

const aiLines = async (market: ConsentMarket, language: SupportedLanguage, reason: PauseReason | null, decline: AiConsentDecline) => {
  const usesCheckbox = aiConsentUsesCheckbox(market)
  await show(
    language,
    <AiConsentView reason={reason} usesCheckbox={usesCheckbox} decline={decline} isSaving={false} hasSaveError={false} onAgree={doNothing} onDecline={doNothing} onClose={doNothing} />,
  )
  if (usesCheckbox) await press('snap.aiConsent.agree')
  const lines = linesOnScreen()
  await press('snap.aiConsent.readMore')
  lines.push(...linesOnScreen())
  await cleanup()
  return lines
}

describe('the frozen copies hold what the screens show (RF-149)', () => {
  it.each(supportedLanguages.flatMap((language) => consentMarkets.map((market) => [market, language] as const)))('health agreement, %s in %s', async (market, language) => {
    const { onboarding, later, askedAgain, ...shared } = healthAgreementContent(market, language)
    const inOnboarding = [
      ...(await onboardingLines(market, language, 'ios', null)),
      ...(await onboardingLines(market, language, 'ios', 'textChanged')),
      ...(await onboardingLines(market, language, 'android', 'countryChanged')),
    ]
    // Onboarding has no note about "Continue without agreeing": it can't be closed to answer later.
    expect(sorted(inOnboarding)).toEqual(sorted(linesOf([shared, onboarding, askedAgain.textChanged, askedAgain.countryChanged])))

    const inApp = [
      ...(await laterLines(market, language, null)),
      ...(await laterLines(market, language, 'textChanged')),
      ...(await laterLines(market, language, 'countryChanged')),
    ]
    expect(sorted(inApp)).toEqual(sorted(linesOf([shared, later, askedAgain])))
  })

  it.each(supportedLanguages.flatMap((language) => consentMarkets.map((market) => [market, language] as const)))('AI reading agreement, %s in %s', async (market, language) => {
    const lines = [
      ...(await aiLines(market, language, null, 'chooseFoods')),
      ...(await aiLines(market, language, 'textChanged', 'notNow')),
      ...(await aiLines(market, language, 'countryChanged', 'notNow')),
    ]
    expect(sorted(lines)).toEqual(sorted(linesOf(aiAgreementContent(market, language))))
  })
})

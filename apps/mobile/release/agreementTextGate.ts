import type { SupportedLanguage, TranslationTree } from '@tothe100/core-i18n'
import { consentMajor, consentMarket } from '@tothe100/platform-sync'
import { aiConsentPlaceholders, consentCheckboxKeys, healthConsentText, healthConsentVersionFor, type HealthConsentText } from '../src/consts'
import type { AppVariant } from './appIdentity'

type AiPlaceholders = Readonly<Record<keyof typeof aiConsentPlaceholders, string>>

const stringAt = (tree: TranslationTree, key: string): string => {
  const value = key.split('.').reduce<string | TranslationTree | undefined>((node, part) => (typeof node === 'object' ? node[part] : undefined), tree)
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * The health agreement per country (RF-149; architecture 13.4, phone item 7): the app and the server know the same
 * countries, each has a version both can read and an agreement line in every language, and once one country has a
 * reviewed text (major 1 or more) none is left on a test text. A country at 0 could never agree: the server's floor is 1.
 * One line per problem.
 */
export const healthAgreementProblems = ({
  serverMarkets,
  translations,
  text = healthConsentText,
  checkboxKeys = consentCheckboxKeys,
}: {
  serverMarkets: readonly string[]
  translations: Readonly<Record<SupportedLanguage, TranslationTree>>
  text?: HealthConsentText
  checkboxKeys?: Readonly<Record<string, string>>
}): string[] => {
  const markets = Object.keys(text) as (keyof HealthConsentText)[]
  const listProblems = [
    ...serverMarkets.filter((market) => !(markets as string[]).includes(market)).map((market) => `${market}: on the server's list, but the app has no agreement for it`),
    ...markets.filter((market) => !serverMarkets.includes(market)).map((market) => `${market}: not on the server's list`),
  ]
  const isReviewed = markets.some((market) => text[market].major >= 1)
  const marketProblems = markets.flatMap((market) => {
    const version = healthConsentVersionFor(market, text)
    const missing = Object.entries(translations)
      .filter(([, tree]) => stringAt(tree, checkboxKeys[market] ?? '') === '')
      .map(([language]) => `${market}: no agreement line in ${language}`)
    const isReadable = consentMajor(version) === text[market].major && consentMarket(version) === market
    return [
      ...missing,
      ...(isReadable ? [] : [`${market}: the server can't read version ${version}`]),
      ...(isReviewed && text[market].major < 1 ? [`${market}: still a test text (${version}) in a build with reviewed texts`] : []),
    ]
  })
  return [...listProblems, ...marketProblems]
}

// Lines that may stay empty: not every vendor or country needs one.
const optionalPlaceholders: readonly string[] = ['TRANSFER_LINE_IF_NEEDED', 'MARKET_LEGAL_LINE']

/**
 * The AI vendor gate (Dr. Fatima, 23 Dec 2026; compliance 3.3): real users never see the AI agreement with a
 * placeholder in it. AI reading is on in every build with a backend (`isAiReadingAvailable`), so a preview or production
 * build with one refuses while the vendor's name or another value is missing. A build without a backend never shows the
 * agreement, and local and development builds stay with the team. Null: no problem.
 */
export const aiVendorReleaseProblem = (variant: AppVariant, isHosted: boolean, placeholders: AiPlaceholders = aiConsentPlaceholders): string | null => {
  if (!isHosted || variant === 'local' || variant === 'development') return null
  const unfilled = Object.entries(placeholders)
    .filter(([name, value]) => value.includes(`{${name}}`) || (value.trim() === '' && !optionalPlaceholders.includes(name)))
    .map(([name]) => name)
  if (unfilled.length === 0) return null
  return `A ${variant} build with a backend has AI reading on, but its agreement still has no value for ${unfilled.join(', ')} (aiConsentPlaceholders in apps/mobile/src/consts/aiConsent.ts). Fill them in from the signed vendor contract, or build without EXPO_PUBLIC_SUPABASE_URL.`
}

import { createHash } from 'node:crypto'
import { createI18n, supportedLanguages, type SupportedLanguage } from '@tothe100/core-i18n'
import {
  aiConsentPlaceholders,
  aiConsentText,
  aiConsentUsesCheckbox,
  consentCheckboxKeys,
  consentMarkets,
  healthConsentText,
  healthConsentVersionFor,
  type ConsentMarket,
  type HealthConsentText,
} from '../src/consts'

// The frozen copies of the two agreements (RF-149; architecture 13.4, phone item 6): what a person saw when they agreed
// to a version. One JSON file per version, country and language, under src/consents/texts (AI reading up to 0.2: per version
// and language). Only tests and the refresh command read them; the app never does.
//
// A draft (major 0) is rewritten by `pnpm --filter @tothe100/mobile agreements:refresh`. A published copy (major 1 or
// more) never changes, and its checksum in publishedAgreements.json shows it. Changing its text needs a new version.

/** Path under src/consents/texts to file content. */
export type AgreementFiles = Readonly<Record<string, string>>
/** Path of a published copy to its SHA-256. */
export type AgreementChecksums = Readonly<Record<string, string>>
export type AgreementRefresh = { writes: Record<string, string>; checksums: Record<string, string>; problems: string[] }

const translatorFor = (language: SupportedLanguage) => {
  const i18n = createI18n({ language })
  return i18n.t.bind(i18n)
}

/** Everything on the health agreement when someone answers it, in onboarding and later. Save errors are left out. */
export const healthAgreementContent = (market: ConsentMarket, language: SupportedLanguage) => {
  const t = translatorFor(language)
  return {
    title: t('onboarding.consent.title'),
    askedAgain: {
      textChanged: t('healthConsent.changed'),
      countryChanged: t('healthConsent.countryChanged'),
      countryDeclineNote: t('healthConsent.countryDeclineNote'),
    },
    points: [t('onboarding.consent.pointUse'), t('onboarding.consent.pointAds'), t('onboarding.consent.pointDelete')],
    readMore: {
      button: t('common.readMore'),
      paragraphs: [
        t('onboarding.consent.details.what'),
        t('onboarding.consent.details.where'),
        t('onboarding.consent.details.howLong'),
        t('onboarding.consent.details.rights'),
      ],
    },
    checkbox: t(consentCheckboxKeys[market]),
    onboarding: {
      tickBox: t('onboarding.consent.tickBoxError'),
      agreeIos: t('onboarding.consent.connectAppleHealth'),
      agreeAndroid: t('onboarding.consent.connectHealthConnect'),
      decline: t('onboarding.consent.notNow'),
    },
    later: {
      tickBox: t('healthConsent.tickBoxError'),
      agree: t('healthConsent.agree'),
      decline: t('onboarding.consent.notNow'),
    },
  }
}

const aiParagraphs = ['who', 'what', 'kept', 'lab', 'choice'] as const
const aiMoreParagraphs = ['why', 'sent', 'whoWhere', 'howLong', 'rights', 'legal'] as const

/**
 * Everything on the AI reading agreement, as shown in this country: with the vendor's details filled in, and the tick box
 * or the statement (RF-172). Save errors are left out.
 */
export const aiAgreementContent = (market: ConsentMarket, language: SupportedLanguage) => {
  const t = translatorFor(language)
  const paragraph = (key: (typeof aiParagraphs)[number] | `more.${(typeof aiMoreParagraphs)[number]}`): string => {
    const lead = t(`aiConsent.${key}.lead`)
    return `${lead}${lead.endsWith('：') ? '' : ' '}${t(`aiConsent.${key}.body`, aiConsentPlaceholders)}`
  }
  return {
    title: t('aiConsent.title'),
    askedAgain: { textChanged: t('aiConsent.changed'), countryChanged: t('aiConsent.countryChanged') },
    intro: t('aiConsent.intro'),
    paragraphs: aiParagraphs.map(paragraph),
    readMore: {
      button: t('aiConsent.readMore'),
      title: t('aiConsent.more.title'),
      paragraphs: aiMoreParagraphs.map((name) => paragraph(`more.${name}`)),
    },
    ...(aiConsentUsesCheckbox(market)
      ? { checkbox: t('aiConsent.statementCheckbox', aiConsentPlaceholders), tickBox: t('aiConsent.tickBoxError') }
      : { statement: t('aiConsent.statement', aiConsentPlaceholders) }),
    agree: t('aiConsent.agree'),
    decline: { chooseFoods: t('snap.chooseFoodsInstead'), notNow: t('common.notNow') },
  }
}

const asFile = (content: object): string => `${JSON.stringify(content, null, 2)}\n`

/** The copies this build's texts and versions should have. */
export const currentAgreementFiles = (
  healthText: HealthConsentText = healthConsentText,
  aiText: { major: number; minor: number } = aiConsentText,
): AgreementFiles =>
  Object.fromEntries(
    supportedLanguages.flatMap((language) =>
      consentMarkets.flatMap((market) => {
        const { major, minor } = healthText[market]
        const ai = `${aiText.major}.${aiText.minor}`
        return [
          [
            `health/${major}.${minor}/${market}.${language}.json`,
            asFile({ version: healthConsentVersionFor(market, healthText), language, ...healthAgreementContent(market, language) }),
          ],
          [`ai/${ai}/${market}.${language}.json`, asFile({ version: `${ai}-${market}`, language, ...aiAgreementContent(market, language) })],
        ]
      }),
    ),
  )

export const checksumOf = (content: string): string => createHash('sha256').update(content, 'utf8').digest('hex')

const pathPattern = /^(?:health\/(\d+)\.\d+\/[a-z]{2}\.[a-z]{2}|ai\/(\d+)\.\d+\/[a-z]{2}(?:\.[a-z]{2})?)\.json$/

const majorOf = (path: string): number | null => {
  const match = pathPattern.exec(path)
  return match ? Number(match[1] ?? match[2]) : null
}
const isPublished = (path: string): boolean => (majorOf(path) ?? 0) >= 1

const needsNewVersion = (path: string): string => `${path}: the text of a published version changed. Undo it, or raise the version`

/** One line per problem. Empty: every current text has its copy, and no published copy was touched. */
export const agreementCopyProblems = (files: AgreementFiles, checksums: AgreementChecksums, current: AgreementFiles): string[] => [
  ...Object.entries(current).flatMap(([path, content]) => {
    if (files[path] === content) return []
    if (files[path] === undefined) return [`${path}: no copy of this version. Run agreements:refresh`]
    return [isPublished(path) ? needsNewVersion(path) : `${path}: the draft text changed. Run agreements:refresh`]
  }),
  ...Object.keys(files).flatMap((path) => {
    if (majorOf(path) === null) return [`${path}: not a name for a copy`]
    return isPublished(path) && checksums[path] === undefined ? [`${path}: a published copy without a checksum. Run agreements:refresh`] : []
  }),
  ...Object.entries(checksums).flatMap(([path, checksum]) => {
    const content = files[path]
    if (content === undefined) return [`${path}: a published copy is gone. Restore it from git`]
    return checksumOf(content) === checksum ? [] : [`${path}: a published copy was edited. Restore it from git`]
  }),
]

/** What the refresh command writes: drafts, and new published copies with their checksum. Never an existing published copy
 * or checksum; those come back as problems. */
export const planAgreementRefresh = (files: AgreementFiles, checksums: AgreementChecksums, current: AgreementFiles): AgreementRefresh => {
  const plan: AgreementRefresh = { writes: {}, checksums: { ...checksums }, problems: [] }
  for (const [path, content] of Object.entries(current)) {
    const checksum = checksumOf(content)
    if (isPublished(path) && ((files[path] ?? content) !== content || (checksums[path] ?? checksum) !== checksum)) {
      plan.problems.push(needsNewVersion(path))
      continue
    }
    if (files[path] !== content) plan.writes[path] = content
    if (isPublished(path)) plan.checksums[path] = checksum
  }
  return plan
}

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createI18n, en, flattenKeys, type SupportedLanguage, type TranslationKey } from '@tothe100/core-i18n'
import { describe, expect, it } from 'vitest'
import { appHasTestId, readAppTestIds } from './appTestIds'
import {
  extractSubflowFiles,
  extractTestIds,
  flowMatchesText,
  isRunnableByDefault,
  listFlows,
  needsAirplaneMode,
  needsSeedLink,
  type FlowFile,
} from './flows'

// Snap or say flows (docs/qa/e2e.md, "Snap or say flows"). These run in `pnpm test`, without Maestro: every ID a
// flow selects exists in the app, every text it asserts is the real core-i18n string, what the flows type is what
// the fake AI client recognises (or, for "not understood", what it doesn't), and the offline flows always switch
// airplane mode off again.
const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const flowsDirectory = join(packageRoot, 'flows')
const mobileSource = join(packageRoot, '..', 'mobile', 'src')
const flows = listFlows(flowsDirectory)
const snapFlows = flows.filter((flow) => flow.tags.includes('snap'))
const flowNamed = (name: string): FlowFile => {
  const flow = flows.find((candidate) => candidate.name === name)
  if (!flow) throw new Error(`No flow ${name}`)
  return flow
}

const withSubflows = (path: string, text: string): string[] => [
  text,
  ...extractSubflowFiles(text).flatMap((file) => {
    const subflowPath = join(dirname(path), file)
    return withSubflows(subflowPath, readFileSync(subflowPath, 'utf8'))
  }),
]
const fullText = (flow: FlowFile): string => withSubflows(flow.path, flow.text).join('\n')
const idsUsedBy = (flow: FlowFile): string[] => [...new Set(withSubflows(flow.path, flow.text).flatMap(extractTestIds))]

const appIds = readAppTestIds(mobileSource, new Set(flattenKeys(en)))
const fakeClient = readFileSync(join(mobileSource, 'fakeAiExtractClient.ts'), 'utf8')
const snapFakeLink = readFileSync(join(mobileSource, 'snapFakeLink.ts'), 'utf8')
const snapConsts = readFileSync(join(mobileSource, 'consts', 'snap.ts'), 'utf8')

// The flows that open the development-only snap-fake link (apps/mobile/src/app/debug/snap-fake.tsx).
const linkFlows = ['snap-fair-use.yaml', 'snap-fake-scenarios.yaml', 'snap-paid-ceiling-24h.yaml', 'snap-upgrade-same-day.yaml']

describe('Snap or say flows', () => {
  it('cover photo, voice, edits, discard, limits, failures, offline and 200% text', () => {
    expect(snapFlows.map((flow) => flow.name)).toEqual([
      'snap-ai-consent.yaml',
      'snap-discard.yaml',
      'snap-fair-use.yaml',
      'snap-fake-scenarios.yaml',
      'snap-free-limit.yaml',
      'snap-large-text.yaml',
      'snap-offline.yaml',
      'snap-paid-ceiling-24h.yaml',
      'snap-photo-gallery.yaml',
      'snap-upgrade-same-day.yaml',
      'snap-voice-confirm-edits.yaml',
      'snap-voice-drinks.yaml',
      'snap-voice-not-understood.yaml',
    ])
  })

  // The flows that switch the fake client need a development build with the seed flag (tag `seed`, --dev-server).
  it('all run by default; only the snap-fake link flows need the development build', () => {
    expect(snapFlows.filter((flow) => !isRunnableByDefault(flow)).map((flow) => flow.name)).toEqual([])
    expect(snapFlows.filter(needsSeedLink).map((flow) => flow.name)).toEqual(linkFlows)
  })

  // Tests 6d and 6e: the server enforces these limits (`ai_log_reserve`); against a development build the flows check
  // the fake client's copy of them. The `backend` tag marks that the release check against a local Supabase with a
  // Plus test account is still owed (docs/qa/e2e.md, "Weekly review flows", ask 3).
  it('mark the server-enforced limits (tests 6d and 6e) as owing the backend check, and run them on the fake', () => {
    const backendFlows = snapFlows.filter((flow) => flow.tags.includes('backend'))
    expect(backendFlows.map((flow) => flow.name)).toEqual(['snap-paid-ceiling-24h.yaml', 'snap-upgrade-same-day.yaml'])
    for (const flow of backendFlows) {
      expect(needsSeedLink(flow), flow.name).toBe(true)
      expect(flow.text, flow.name).toMatch(/RELEASE CHECK/)
    }
  })

  it.each(snapFlows.map((flow) => [flow.name, flow] as const))('%s selects only test IDs the app sets (apps/mobile/src)', (_name, flow) => {
    expect(idsUsedBy(flow).filter((testId) => !appHasTestId(appIds, testId))).toEqual([])
  })

  // On iOS a button with a label is one element and hides what is inside it (docs/qa/e2e.md, "How the Home and Need
  // help flows use these IDs"). "Not sure" and "Needs internet" sit inside buttons, so the flows assert the button's
  // label instead and may only check these IDs are absent.
  it('never wait for or assert IDs that sit inside a labelled button', () => {
    const insideButtons = /^snap\.(confirm\.item\.\d+\.notSure|screen\.(takePhoto|sayIt)\.offline)$/
    for (const flow of snapFlows) {
      const lines = fullText(flow).split('\n')
      const positive = lines.flatMap((line, index) => {
        const testId = /^\s*id:\s*(\S+)\s*$/.exec(line)?.[1]
        if (!testId || !insideButtons.test(testId)) return []
        const above = lines.slice(Math.max(0, index - 2), index).join('\n')
        return /\b(assertNotVisible|notVisible):/.test(above) ? [] : [testId]
      })
      expect(positive, flow.name).toEqual([])
    }
  })

  // "Open settings" leaves the app for the system Settings screen, where the flow would be stuck.
  it('never tap "Open settings" on the camera-off view', () => {
    for (const flow of snapFlows) {
      const taps = [...fullText(flow).matchAll(/tapOn:\s*\n\s+id:\s*(\S+)/g)].map((match) => match[1] ?? '')
      expect(taps, flow.name).not.toContain('snap.cameraOff.openSettings')
    }
  })

  it('have a 200% text flow in Azerbaijani', () => {
    expect(snapFlows.filter((flow) => flow.tags.includes('largeText')).map((flow) => flow.env.LANGUAGE)).toEqual(['az'])
  })
})

describe('Offline Snap or say flows', () => {
  const usesAirplaneMode = (flow: FlowFile) => /setAirplaneMode:/.test(fullText(flow))

  it('switch airplane mode only in flows tagged offline (the runner skips them on iOS)', () => {
    for (const flow of flows) expect(usesAirplaneMode(flow), flow.name).toBe(needsAirplaneMode(flow))
    // The delete receipt plan's offline case (DA59-DA63) is the second one.
    expect(flows.filter(needsAirplaneMode).map((flow) => flow.name)).toEqual(['privacy-delete-account-offline-start.yaml', 'snap-offline.yaml'])
  })

  // A failed flow must never leave the emulator offline for the next one.
  it.each(flows.filter(needsAirplaneMode).map((flow) => [flow.name, flow] as const))(
    '%s switches airplane mode off when it ends, also on failure',
    (_name, flow) => {
      expect(flow.text).toMatch(/^onFlowComplete:\s*\n\s+- setAirplaneMode: disabled\s*$/m)
    },
  )
})

// The development-only link that switches the fake client (docs/qa/e2e.md, "Snap or say flows", ask 1).
describe('The Snap or say scenario link', () => {
  const links = snapFlows.flatMap((flow) =>
    [...flow.text.matchAll(/openLink:\s*tothe100:\/\/debug\/snap-fake\?(\S+)/g)].map((match) => ({ flow, query: match[1] ?? '' })),
  )
  const scenarioType = /export type FakeScenario = ([^\n]+)/.exec(fakeClient)?.[1] ?? ''
  const fakeScenarios = [...scenarioType.matchAll(/'([a-zA-Z]+)'/g)].map((match) => match[1] ?? '')

  it('exists in the app, and its scenarios are exactly the fake client ones', () => {
    expect(links.length).toBeGreaterThan(0)
    expect(existsSync(join(mobileSource, 'app', 'debug', 'snap-fake.tsx'))).toBe(true)
    const linkScenarios = /export const snapFakeScenarios = \[([^\]]+)\]/.exec(snapFakeLink)?.[1] ?? ''
    expect([...linkScenarios.matchAll(/'([a-zA-Z]+)'/g)].map((match) => match[1] ?? '')).toEqual(fakeScenarios)
    for (const parameter of ["'scenario'", "'plan'", "'counted'", "'countedYesterday'"]) expect(snapFakeLink).toContain(parameter)
  })

  // countedYesterday=N (test 6d): N counted reads within the last 24 hours that fall on the previous local day, the
  // state a time zone change leaves behind.
  it('asks only for scenarios the fake client has, the Plus plan and read counts', () => {
    expect(fakeScenarios).toEqual(['auto', 'notFound', 'couldNotRead', 'connectionLost', 'hang'])
    for (const { query } of links) {
      for (const [name, value] of new URLSearchParams(query)) {
        if (name === 'scenario') expect(fakeScenarios).toContain(value)
        else if (name === 'plan') expect(value).toBe('plus')
        else if (name === 'counted' || name === 'countedYesterday') expect(value).toMatch(/^\d+$/)
        else throw new Error(`Unknown snap-fake parameter ${name}`)
      }
    }
    // Every failure scenario is exercised.
    const used = links.flatMap(({ query }) => new URLSearchParams(query).getAll('scenario'))
    expect(fakeScenarios.filter((scenario) => !used.includes(scenario))).toEqual([])
  })
})

// The flows type into "Say it" what a user would dictate. The fake client recognises words from fixed lists
// (`has(text, [...])` in fakeAiExtractClient.ts); a change there must not silently turn a result into "not found".
describe('What the flows say to the fake client', () => {
  const keywords = [...fakeClient.matchAll(/has\(text, \[([^\]]+)\]\)/g)].flatMap((match) =>
    [...(match[1] ?? '').matchAll(/'([^']+)'/g)].map((word) => word[1] ?? ''),
  )
  const recognises = (transcript: string) => {
    const text = ` ${transcript.toLocaleLowerCase()}`
    return keywords.some((word) => text.includes(word))
  }
  const transcripts = [
    ...new Set(
      flows.flatMap((flow) => [...flow.text.matchAll(/TRANSCRIPT:\s*(.+?)\s*$/gm)].map((match) => match[1] ?? '')),
    ),
  ].filter((value) => !value.includes('${'))
  const notUnderstood = ['Hello there', 'Hello again']

  it('read the keyword lists', () => {
    expect(keywords).toEqual(expect.arrayContaining(['beer', 'two', 'friend', 'walk', 'soup', 'bread', 'salad', 'salat', 'dost']))
  })

  it('use ASCII only (Maestro cannot type ə, ş or ç on Android)', () => {
    for (const transcript of transcripts) expect(transcript, transcript).toMatch(/^[\x20-\x7e]+$/)
  })

  it.each(transcripts.map((transcript) => [transcript] as const))('"%s" is recognised, or meant not to be', (transcript) => {
    expect(recognises(transcript)).toBe(!notUnderstood.includes(transcript))
  })

  // The drink counts in the flows come from these: 2 x 330 ml at 5% = 26 g, "about 2.6"; 2 x 500 ml = 39.5 g,
  // "about 4"; 1 x 500 ml (Azerbaijani default) = 19.7 g, "about 2". Free has 3 reads a day, paid plans 30: the fake
  // client counts with aiLogLimits, and the limit sheet's text fills in the same numbers.
  it('rely on the default sizes, beer strength and the Free limit the flows were written for', () => {
    expect(snapConsts).toMatch(/en: \{ beer: 330,/)
    expect(snapConsts).toMatch(/az: \{ beer: 500,/)
    expect(snapConsts).toMatch(/^\s+beer: 5,$/m)
    expect(snapConsts).toMatch(/aiLogLimits = \{ freeDaily: 3, freeRolling24h: 6, paidDaily: 30,/)
    expect(fakeClient).toMatch(/const limits = aiLogLimits$/m)
    expect(fakeClient).toMatch(/volumeMl: null, count: countIn\(text\)/)
  })
})

type T = (key: TranslationKey, values?: Record<string, string | number>) => string

// A chip's screen-reader label (apps/mobile/src/components/SnapScreen/snapText.ts): title, "Not sure", line 2.
const chip = (t: T, title: string, notSure: boolean, detail: string | null): string =>
  [title, notSure ? t('snap.item.unsureA11y') : null, detail].filter((part): part is string => part !== null).join('. ')
const countsAs = (t: T, ...groups: TranslationKey[]) =>
  t('snap.item.countsAs', { groups: groups.map((group) => t(group)).join(t('snap.item.groupSeparator')) })
const beers = (t: T, count: number, ml: number, drinks: number) =>
  t('snap.drink.line', { size: t(count > 1 ? 'snap.drink.sizeEach' : 'snap.drink.size', { ml }), count: drinks })

// The strings each flow asserts, rendered by core-i18n. A copy change fails here first, not on a simulator.
const expectedTexts: Record<string, { language: SupportedLanguage; texts: (t: T) => string[] }> = {
  'snap-photo-gallery.yaml': {
    language: 'en',
    texts: (t) => [
      t('snap.screen.title'),
      t('snap.title.meal'),
      t('snap.aiLabel'),
      t('snap.checkLine', { count: 1 }),
      t('snap.photoDeleted'),
      chip(t, 'Bread', true, t('snap.item.noGroup')),
      chip(t, 'Lentil soup', false, countsAs(t, 'checkIn.food.beansSoy', 'checkIn.food.vegetables')),
      chip(t, 'Salad with olive oil', false, countsAs(t, 'checkIn.food.vegetables', 'checkIn.food.healthyOils')),
      chip(t, 'Cola', false, countsAs(t, 'checkIn.food.sugaryDrinks')),
      t('snap.retake'),
      t('common.looksRight'),
      t('snap.saved'),
      t('checkIn.food.fromPhotos'),
    ],
  },
  'snap-voice-confirm-edits.yaml': {
    language: 'en',
    texts: (t) => [
      t('snap.title.voice'),
      t('snap.transcript', { text: 'Lentil soup, bread and a salad' }),
      t('snap.audioDeleted'),
      t('snap.checkLine', { count: 1 }),
      chip(t, 'Bread', true, t('snap.item.noGroup')),
      t('snap.sayAgain'),
      t('snap.item.removed', { name: 'Bread' }),
      t('snap.item.undoA11yLabel', { name: 'Bread' }),
      t('snap.edit.title'),
      chip(t, 'Bread', false, countsAs(t, 'checkIn.food.wholeGrains')),
      `Porridge. ${countsAs(t, 'checkIn.food.wholeGrains')}`,
      t('snap.empty'),
      t('snap.saved'),
    ],
  },
  'snap-discard.yaml': {
    language: 'en',
    texts: (t) => [
      chip(t, 'Lentil soup', false, countsAs(t, 'checkIn.food.beansSoy', 'checkIn.food.vegetables')),
      t('snap.discard.title'),
      t('snap.discard.bodyVoice'),
      t('snap.discard.no'),
      t('snap.discard.yes'),
    ],
  },
  'snap-voice-drinks.yaml': {
    language: 'en',
    texts: (t) => [
      t('snap.title.voice'),
      t('snap.transcript', { text: 'Two beers with friends' }),
      t('snap.checkLine', { count: 1 }),
      chip(t, t('snap.drink.times', { kind: t('snap.drinkKind.beer'), count: 2 }), true, beers(t, 2, 330, 2.6)),
      t('snap.people.friends'),
      t('snap.edit.drinkTitle'),
      t('snap.edit.total', { count: 4 }),
      chip(t, t('snap.drink.times', { kind: t('snap.drinkKind.beer'), count: 2 }), false, beers(t, 2, 500, 4)),
      t('checkIn.drinks.fromLogs', { count: 4 }),
    ],
  },
  'snap-free-limit.yaml': {
    language: 'en',
    texts: (t) => [
      t('snap.error.notCounted'),
      chip(t, t('snap.activityKind.walk'), false, t('snap.item.minutes', { count: 40 })),
      // The numbers come from aiLogLimits in apps/mobile/src/consts/snap.ts (decisions 36 and 37).
      t('ai.limit.freeReached', { count: 3, paidCount: 30 }),
      t('snap.chooseFoods'),
      t('snap.limit.seePlus'),
    ],
  },
  'snap-voice-not-understood.yaml': {
    language: 'en',
    texts: (t) => [
      t('snap.aiLabel'),
      t('snap.error.voice'),
      t('snap.error.notCounted'),
      t('common.tryAgain'),
      t('snap.error.typeIt'),
      'Hello there',
      `Salad. ${countsAs(t, 'checkIn.food.vegetables')}`,
      t('snap.saved'),
    ],
  },
  'snap-offline.yaml': {
    language: 'en',
    texts: (t) => [
      t('snap.saved'),
      t('snap.offline.a11yLabel', { label: t('snap.takePhoto') }),
      t('snap.offline.a11yLabel', { label: t('snap.sayIt') }),
      t('snap.chooseFoodsInstead'),
      t('snap.offline.line'),
    ],
  },
  'snap-large-text.yaml': {
    language: 'az',
    texts: (t) => [
      t('snap.title.voice'),
      t('snap.aiLabel'),
      t('snap.checkLine', { count: 1 }),
      chip(t, 'Çörək', true, t('snap.item.noGroup')),
      t('snap.people.friends'),
      chip(t, t('snap.drink.times', { kind: t('snap.drinkKind.beer'), count: 1 }), false, beers(t, 1, 500, 2)),
      t('snap.discard.title'),
    ],
  },
  'snap-fake-scenarios.yaml': {
    language: 'en',
    texts: (t) => [
      t('ai.read.nothingFound'),
      t('snap.retake'),
      t('snap.chooseFoods'),
      t('snap.error.notCounted'),
      t('ai.read.couldNotRead'),
      t('common.tryAgain'),
      t('snap.error.dropped'),
      t('snap.reading.voice'),
      t('snap.reading.slow'),
    ],
  },
  'snap-fair-use.yaml': {
    language: 'en',
    texts: (t) => [t('ai.limit.fairUseReached'), t('snap.chooseFoods')],
  },
  'snap-paid-ceiling-24h.yaml': {
    language: 'en',
    texts: (t) => [t('ai.limit.fairUseReached')],
  },
  'snap-upgrade-same-day.yaml': {
    language: 'en',
    texts: (t) => [t('ai.limit.fairUseReached')],
  },
  'snap-ai-consent.yaml': {
    language: 'en',
    texts: (t) => [
      t('aiConsent.title'),
      t('aiConsent.agree'),
      t('snap.chooseFoodsInstead'),
      t('aiConsent.more.title'),
      t('common.notNow'),
      t('me.privacy.on'),
      t('me.privacy.off'),
      t('me.privacy.aiOff.title'),
      t('aiConsent.tickBoxError'),
      t('me.privacy.healthOff.title'),
      t('me.privacy.healthOff.aiLine'),
    ],
  },
}

describe('Texts in the Snap or say flows', () => {
  it('are listed for every Snap or say flow', () => {
    expect(Object.keys(expectedTexts).sort()).toEqual(snapFlows.map((flow) => flow.name).sort())
  })

  it.each(Object.entries(expectedTexts))('%s asserts the strings from core-i18n', (name, { language, texts }) => {
    const { t } = createI18n({ language })
    const render: T = (key, values) => t(key, { ...values })
    const missing = texts(render).filter((text) => !flowMatchesText(flowNamed(name).text, text))
    expect(missing).toEqual([])
  })

  // The fair-use sheet never upsells (founder decision 36): the flow checks no "Plus" is on screen, so the text
  // itself must not contain it either.
  it('the fair-use text has no "Plus" in it', () => {
    for (const language of ['en', 'az', 'ja'] as const) {
      expect(createI18n({ language }).t('ai.limit.fairUseReached')).not.toMatch(/Plus/)
    }
  })
})

import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { expandIdSelector } from './testIds'

export const appId = 'com.tothe100.app'

/**
 * Tags a top-level flow may carry. `pending` flows are written ahead of the screens and skipped by default.
 * `largeText` flows run at 200% text: the runner sets the size before the flow and restores it after.
 * `needHelp` flows depend on the phone's region (the crisis list is chosen by it), so on Android the runner sets
 * the app locale from the flow's LOCALE, as for `language` flows.
 * `seed` flows open the development-only seed link (tothe100://debug/seed-home), which works only in a development
 * build bundled with EXPO_PUBLIC_E2E_SEED=1, so the runner runs them only with --dev-server. The Snap or say
 * scenario link (tothe100://debug/snap-fake) is gated the same way and uses the same tag.
 * `offline` flows switch airplane mode, which Maestro can do only on Android: the runner skips them on iOS and
 * switches airplane mode off again after them on Android.
 * `backend` flows check a rule the server enforces (for example the AI read limits in `ai_log_reserve`); against a
 * development build they check the fake client's copy of it (through the snap-fake link, so they are also `seed`),
 * and the same steps are still owed against a local backend as the release check (each flow says how).
 * `area` flows cover area detail and How your score works (F8, docs/design/pillar-detail.md; areaFlows.test.ts).
 * `privacy` flows cover Me → Privacy and data in F15 (delete my health information, delete my account; Hirao's F15
 * plan; privacyFlows.test.ts).
 * `lock` flows cover app lock (F15, decision 52; docs/qa/app-lock-test-plan.md; appLockFlows.test.ts).
 * `quitPlan` flows cover the quit-plan screen for smokers and vapers (decisions 59, 61, 62; docs/qa/quit-plan-test-plan.md);
 * `export` flows cover Export my data (story PD4; docs/qa/export-test-plan.md) (quitPlanFlows.test.ts, exportFlows.test.ts).
 * Team decision T-RS4: a flow whose screen is on main is not `pending`. Only the flows in `stillPendingFlows` (below)
 * keep the tag, each for a named reason that `pnpm test` checks is still true.
 * `journey` flows follow one person across several features with nothing reset in between (RF-42); `focus` flows
 * cover the focus detail screen (docs/design/focus-detail.md). Both are checked in journeyFlows.test.ts.
 * `ai` flows need AI reading (they agree to it in Me, subflows/ai-consent-agree.yaml). A development build has it
 * through the fake client; a release build has it only when it was built with a backend. The take-home release APK
 * (decision 80) has none: Me hides the AI reading row and Snap or say shows "unavailable"
 * (`isAiReadingAvailable` in apps/mobile/src/supabaseAiExtractClient.ts). So without --dev-server the runner skips
 * them with that reason, unless --ai-backend says the release build has a backend. flows.test.ts checks that every
 * flow reaching ai-consent-agree.yaml carries the tag.
 */
export const knownTags = [
  'smoke',
  'language',
  'onboarding',
  'checkIn',
  'home',
  'needHelp',
  'snap',
  'weeklyReview',
  'area',
  'privacy',
  'lock',
  'quitPlan',
  'export',
  'journey',
  'focus',
  'reminders',
  'profile',
  'help-contact',
  'connected-data',
  'largeText',
  'seed',
  'offline',
  'backend',
  'ai',
  'pending',
] as const

/**
 * The only flows that may carry `pending` (team decision T-RS4, RF-41), with what they wait for. Each one waits for a
 * development-only debug link that is not in apps/mobile/src/app/debug yet; the feature tests (exportFlows.test.ts,
 * privacyFlows.test.ts) check that the link is still missing and that the flow opens it, so when Sulaman adds the
 * link the tests fail until the flow loses `pending` and leaves this list. flows.test.ts checks this list against the
 * tags in both directions.
 */
const waitsForAccountServerFake =
  'needs the development-only `account-server-fake` link (DR-F4, delete-account-receipt-test-plan.md): the receipt states it drives cannot be reached without a server'
export const stillPendingFlows: Readonly<Record<string, string>> = {
  'export-failure.yaml': 'needs the development-only `export-fake` link (EF6, export-test-plan.md) to make the file build fail',
  'privacy-delete-account-cap.yaml': waitsForAccountServerFake,
  'privacy-delete-account-keep.yaml': waitsForAccountServerFake,
  'privacy-delete-account-offline-start.yaml': waitsForAccountServerFake,
  'privacy-delete-account-reminder.yaml': waitsForAccountServerFake,
  'privacy-delete-account-sign-in.yaml': waitsForAccountServerFake,
  'privacy-delete-account-start-check.yaml': waitsForAccountServerFake,
  'profile-weights-health-app.yaml': 'needs the weights from the health app in Profile (2i, docs/design/profile.md 6): the list, its text and the delete are not built',
}

/** Tags whose flows get the app locale set with adb on Android (iOS uses launch arguments for every flow). */
export const androidLocaleTags: readonly string[] = ['language', 'largeText', 'needHelp']

export type FlowFile = {
  /** File name, for example `language-az.yaml`. */
  name: string
  path: string
  text: string
  tags: string[]
  /** Values from the flow's own `env:` block (header part only). */
  env: Record<string, string>
}

const splitHeader = (text: string): string => text.split(/^---\s*$/m)[0] ?? ''

const stripQuotes = (value: string): string => value.trim().replace(/^(["'])(.*)\1$/, '$2')

const readTags = (header: string): string[] => {
  const block = /^tags:\s*\n((?:[ \t]+-[^\n]*\n?)+)/m.exec(header)?.[1] ?? ''
  return block
    .split('\n')
    .map((line) => line.replace(/^\s*-\s*/, '').trim())
    .filter((tag) => tag.length > 0)
}

const readEnv = (header: string): Record<string, string> => {
  const block = /^env:\s*\n((?:[ \t]+[^\n]*\n?)+)/m.exec(header)?.[1] ?? ''
  const entries = block
    .split('\n')
    .map((line) => /^\s+([A-Z_][A-Z0-9_]*):\s*(.*)$/.exec(line))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => [match[1] ?? '', stripQuotes(match[2] ?? '')] as const)
  return Object.fromEntries(entries)
}

const readFlow = (directory: string, name: string): FlowFile => {
  const path = join(directory, name)
  const text = readFileSync(path, 'utf8')
  const header = splitHeader(text)
  return { name, path, text, tags: readTags(header), env: readEnv(header) }
}

const isYaml = (name: string): boolean => name.endsWith('.yaml')

/** Top-level flows in `directory` (not subflows), sorted by name. */
export const listFlows = (directory: string): FlowFile[] =>
  readdirSync(directory)
    .filter(isYaml)
    .sort()
    .map((name) => readFlow(directory, name))

/** Subflows in `directory/subflows`, sorted by name. */
export const listSubflows = (directory: string): FlowFile[] => listFlows(join(directory, 'subflows'))

/** Every literal test ID a flow selects by `id:` (also inside `childOf`), with regex alternation expanded. */
export const extractTestIds = (text: string): string[] => {
  const matches = text.matchAll(/(?<![A-Za-z])id:[ \t]*("([^"\n]*)"|'([^'\n]*)'|([^\s,}#]+))/g)
  return [...matches].flatMap((match) => expandIdSelector(match[2] ?? match[3] ?? match[4] ?? ''))
}

/** Files named in `runFlow: file:` or `- runFlow: some.yaml`, relative to the flow. */
export const extractSubflowFiles = (text: string): string[] => {
  const nested = [...text.matchAll(/^\s+file:\s*(\S+\.yaml)\s*$/gm)].map((match) => match[1] ?? '')
  const inline = [...text.matchAll(/runFlow:\s*(\S+\.yaml)\s*$/gm)].map((match) => match[1] ?? '')
  return [...nested, ...inline]
}

/** The flow's text followed by the text of every subflow it calls, recursively (paths relative to each file). */
export const textWithSubflows = (path: string, text: string): string[] => [
  text,
  ...extractSubflowFiles(text).flatMap((file) => {
    const subflowPath = join(dirname(path), file)
    return textWithSubflows(subflowPath, readFileSync(subflowPath, 'utf8'))
  }),
]

/**
 * What a flow does that matters for the order rules, in order, with subflows inlined where they are called: each
 * `tapOn` by `id` (`{ kind: 'tap', value: <id> }`) and each `openLink` (`{ kind: 'link', value: <url> }`).
 */
export type FlowStep = { kind: 'tap' | 'link'; value: string }

export const flowSteps = (path: string, text: string): FlowStep[] =>
  text.split('\n').flatMap((line, index, lines): FlowStep[] => {
    const subflow = /runFlow:\s*(\S+\.yaml)\s*$/.exec(line)?.[1] ?? /^\s+file:\s*(\S+\.yaml)\s*$/.exec(line)?.[1]
    if (subflow) {
      const subflowPath = join(dirname(path), subflow)
      return flowSteps(subflowPath, readFileSync(subflowPath, 'utf8'))
    }
    const link = /^\s*-\s*openLink:\s*(\S+)\s*$/.exec(line)?.[1]
    if (link) return [{ kind: 'link', value: link }]
    if (!/^\s*- tapOn:\s*$/.test(line)) return []
    const id = /^\s+id:\s*(\S+)\s*$/.exec(lines[index + 1] ?? '')?.[1]
    return id ? [{ kind: 'tap', value: id }] : []
  })

/** Tap commands in order, as `id` strings, in the flow and its subflows (inlined where they are called). */
export const tapSequence = (path: string, text: string): string[] =>
  flowSteps(path, text).flatMap((step) => (step.kind === 'tap' ? [step.value] : []))

/** The flow should run with Maestro by default (not tagged `pending`). */
export const isRunnableByDefault = (flow: FlowFile): boolean => !flow.tags.includes('pending')

/** The flow opens the seed link, so it needs a development build (the runner's --dev-server). */
export const needsSeedLink = (flow: Pick<FlowFile, 'tags'>): boolean => flow.tags.includes('seed')

/** The flow switches airplane mode (`setAirplaneMode`), which Maestro supports on Android only. */
export const needsAirplaneMode = (flow: Pick<FlowFile, 'tags'>): boolean => flow.tags.includes('offline')

/** The flow needs AI reading, which a release build without a backend does not have (decision 80). */
export const needsAiReading = (flow: Pick<FlowFile, 'tags'>): boolean => flow.tags.includes('ai')

export type RunTarget = {
  platform: 'ios' | 'android'
  /** The runner got --dev-server: a development build with Metro (seed links and the fake AI client work). */
  hasDevServer: boolean
  /** The runner got --ai-backend: a release build made with a backend, so AI reading is there. */
  hasAiBackend: boolean
}

/** Why the runner skips this flow on this target (printed as SKIPPED, never counted as passed), or undefined. */
export const skipReasonFor = (flow: Pick<FlowFile, 'tags'>, target: RunTarget): string | undefined => {
  // The seed link does nothing in a release build, so those flows need a development build (--dev-server).
  if (!target.hasDevServer && needsSeedLink(flow)) return 'needs a development build bundled with EXPO_PUBLIC_E2E_SEED=1 and --dev-server'
  if (!target.hasDevServer && !target.hasAiBackend && needsAiReading(flow)) {
    return 'needs AI reading, which a release build without a backend does not have (decision 80: Snap or say shows "unavailable"); use --dev-server, or --ai-backend for a release build made with a backend'
  }
  // Maestro can switch airplane mode only on Android.
  if (target.platform === 'ios' && needsAirplaneMode(flow)) return 'switches airplane mode, Android only'
  return undefined
}

/** On Android, the runner sets the per-app locale (language and region) before this flow and resets it after. */
export const setsAndroidAppLocale = (flow: Pick<FlowFile, 'tags'>): boolean => flow.tags.some((tag) => androidLocaleTags.includes(tag))

const unquoteYaml = (raw: string): string => {
  const value = raw.trim()
  if (value.startsWith("'") && value.endsWith("'")) return value.slice(1, -1).replaceAll("''", "'")
  if (value.startsWith('"') && value.endsWith('"')) return value.slice(1, -1).replace(/\\(.)/g, '$1')
  return value
}

/**
 * Every `text:` value in a flow, as Maestro reads it: a regular expression that must match the whole text or
 * accessibility label. Values that use `${...}` are left out (they come from env and are checked elsewhere).
 */
export const extractTextPatterns = (text: string): string[] =>
  [...text.matchAll(/^\s+(?:-\s+)?text:[ \t]*(.+?)\s*$/gm)]
    .map((match) => unquoteYaml(match[1] ?? ''))
    .filter((value) => value.length > 0 && !value.includes('${'))

/**
 * The flow without its wide `assertNotVisible` patterns: '.*AI logs.*' must not count as the flow expecting every text
 * about AI logs. An absence check on one exact string stays, so a copy change still fails there.
 */
const withoutWideAbsenceChecks = (text: string): string =>
  text.replace(/^( *)- assertNotVisible:[^\n]*\n(?:\1 +[^\n]*(?:\n|$))*/gm, (step) => (step.includes('.*') ? '' : step))

/** True when one of the flow's `text:` patterns (wide absence checks left out) matches `expected` in full, as Maestro does. */
export const flowMatchesText = (text: string, expected: string): boolean =>
  extractTextPatterns(withoutWideAbsenceChecks(text)).some((pattern) => new RegExp(`^(?:${pattern})$`, 's').test(expected))

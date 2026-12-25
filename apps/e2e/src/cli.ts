// Runs or syntax-checks the Maestro flows in apps/e2e/flows. How to use it: docs/qa/e2e.md.
//   pnpm e2e --platform ios|android [--device <id>] [--dev-server <url>] [--ai-backend] [--flow <part of name>] [--include-pending]
//   pnpm e2e:check
// Without Maestro installed it prints "skipped" and exits 0, unless E2E_REQUIRE_MAESTRO=1 is set.
// Flows tagged `language`, `needHelp` or `largeText` get the app locale (Android) and `largeText` the 200% text size
// set around them. Flows tagged `offline` run on Android only and get airplane mode switched off after them.
// Without --dev-server, flows tagged `seed` are skipped, and so are flows tagged `ai` unless --ai-backend says the
// release build was made with a backend (decision 80: the take-home APK has no AI reading).
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { appId, isRunnableByDefault, listFlows, listSubflows, needsAirplaneMode, setsAndroidAppLocale, skipReasonFor } from './flows'
import type { FlowFile, RunTarget } from './flows'
import {
  airplaneModeAdbArgs,
  androidFontScaleArgs,
  appLocaleAdbArgs,
  findAdb,
  findMaestro,
  iosContentSizeArgs,
  largeTextAndroidFontScale,
  largeTextIosContentSize,
  maestroTestArgs,
  textSizeToRestore,
} from './maestro'

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const flowsDirectory = join(packageRoot, 'flows')
const outputRoot = join(packageRoot, 'output')

const usage = `Usage:
  pnpm e2e --platform ios|android [--device <id>] [--dev-server <url>] [--ai-backend] [--flow <name>] [--include-pending]
  pnpm e2e:check`

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    platform: { type: 'string' },
    device: { type: 'string' },
    'dev-server': { type: 'string' },
    'ai-backend': { type: 'boolean', default: false },
    flow: { type: 'string' },
    'include-pending': { type: 'boolean', default: false },
  },
})

const mode = positionals[0]
const lookup = { env: process.env, home: homedir() }

const run = (command: string, args: string[], cwd?: string): number => {
  const result = spawnSync(command, args, { stdio: 'inherit', cwd })
  if (result.error) {
    console.error(`Could not run ${command}: ${result.error.message}`)
    return 1
  }
  return result.status ?? 1
}

const checkSyntax = (maestro: string): number => {
  const files = [...listFlows(flowsDirectory), ...listSubflows(flowsDirectory)]
  const failed = files.filter((flow) => {
    console.log(`check-syntax ${relative(packageRoot, flow.path)}`)
    return run(maestro, ['--no-ansi', 'check-syntax', flow.path]) !== 0
  })
  console.log(`${files.length - failed.length} of ${files.length} flow files have valid syntax.`)
  return failed.length === 0 ? 0 : 1
}

/** On Android the app's language is set with adb before a language flow; iOS uses launch arguments instead. */
const setAndroidAppLocale = (locale: string | undefined): number => {
  const adb = findAdb(lookup)
  if (!adb) {
    console.error('adb not found. Set ANDROID_HOME or add platform-tools to PATH.')
    return 1
  }
  return run(adb, appLocaleAdbArgs(appId, locale, values.device))
}

const capture = (command: string, args: string[]): string | undefined => {
  const result = spawnSync(command, args, { encoding: 'utf8' })
  return result.status === 0 ? result.stdout : undefined
}

type TextSizeTool = { command: string; read: string[]; set: (size: string) => string[]; large: string }

const textSizeTool = (platform: 'ios' | 'android'): TextSizeTool | undefined => {
  if (platform === 'ios') {
    return {
      command: 'xcrun',
      read: iosContentSizeArgs(values.device),
      set: (size) => iosContentSizeArgs(values.device, size),
      large: largeTextIosContentSize,
    }
  }
  const adb = findAdb(lookup)
  if (!adb) return undefined
  return {
    command: adb,
    read: androidFontScaleArgs(values.device),
    set: (scale) => androidFontScaleArgs(values.device, scale),
    large: largeTextAndroidFontScale,
  }
}

/** Sets 200% text and returns a function that puts the device's own size back, or undefined if it failed. */
const setLargeText = (platform: 'ios' | 'android'): (() => void) | undefined => {
  const tool = textSizeTool(platform)
  if (!tool) {
    console.error('adb not found. Set ANDROID_HOME or add platform-tools to PATH.')
    return undefined
  }
  const previous = textSizeToRestore(platform, capture(tool.command, tool.read))
  if (run(tool.command, tool.set(tool.large)) !== 0) return undefined
  return () => {
    run(tool.command, tool.set(previous))
  }
}

const runFlow = (maestro: string, flow: FlowFile): number => {
  const platform = values.platform === 'android' ? 'android' : 'ios'
  const isLargeTextFlow = flow.tags.includes('largeText')
  const isAndroidLanguageFlow = platform === 'android' && setsAndroidAppLocale(flow)
  if (isAndroidLanguageFlow && setAndroidAppLocale(flow.env.LOCALE) !== 0) return 1
  const restoreTextSize = isLargeTextFlow ? setLargeText(platform) : () => undefined
  if (!restoreTextSize) {
    if (isAndroidLanguageFlow) setAndroidAppLocale(undefined)
    return 1
  }

  const outputDir = join(outputRoot, flow.name.replace(/\.yaml$/, ''))
  // Metro watches the whole repo: a screenshot written into it during a flow makes the app take in a changed file, and the
  // next tap is lost (25 Dec, iPhone simulator). So the flow writes outside the repo, and its files are moved in afterwards.
  const flowDir = mkdtempSync(join(tmpdir(), 'hale-e2e-'))
  const status = run(
    maestro,
    maestroTestArgs({
      flowPath: flow.path,
      platform: values.platform,
      device: values.device,
      devServerUrl: values['dev-server'],
      outputDir: flowDir,
    }),
    flowDir,
  )

  restoreTextSize()
  if (isAndroidLanguageFlow) setAndroidAppLocale(undefined)
  // The flow switches airplane mode off in onFlowComplete; this is a second guard for the next flow.
  if (platform === 'android' && needsAirplaneMode(flow)) {
    const adb = findAdb(lookup)
    if (adb) run(adb, airplaneModeAdbArgs(values.device, false))
  }
  // Last, so that a failed copy never leaves the phone with large text, another language or offline.
  mkdirSync(outputDir, { recursive: true })
  cpSync(flowDir, outputDir, { recursive: true })
  rmSync(flowDir, { recursive: true, force: true })
  return status
}

const runFlows = (maestro: string): number => {
  const platform = values.platform
  if (platform !== 'ios' && platform !== 'android') {
    console.error(`--platform ios or --platform android is required.\n${usage}`)
    return 2
  }
  const nameFilter = values.flow
  const matching = listFlows(flowsDirectory)
    .filter((flow) => values['include-pending'] || isRunnableByDefault(flow))
    .filter((flow) => !nameFilter || flow.name.includes(nameFilter))
  const target: RunTarget = { platform, hasDevServer: Boolean(values['dev-server']), hasAiBackend: values['ai-backend'] === true }
  const skipReason = (flow: FlowFile): string | undefined => skipReasonFor(flow, target)
  const skipped = matching.filter((flow) => skipReason(flow) !== undefined)
  const flows = matching.filter((flow) => !skipped.includes(flow))
  for (const flow of skipped) console.warn(`SKIPPED (not passed) ${flow.name}: ${skipReason(flow)}.`)
  if (flows.length === 0) {
    console.error('No flows match.')
    return 1
  }

  const results = flows.map((flow) => ({ flow, status: runFlow(maestro, flow) }))
  console.log('\nResults:')
  for (const { flow, status } of results) console.log(`  ${status === 0 ? 'PASS' : 'FAIL'}  ${flow.name}`)
  for (const flow of skipped) console.log(`  SKIP  ${flow.name} (${skipReason(flow)})`)
  console.log(`Screenshots and logs: ${relative(process.cwd(), outputRoot)}`)
  return results.every(({ status }) => status === 0) ? 0 : 1
}

const main = (): number => {
  if (mode !== 'test' && mode !== 'check') {
    console.error(usage)
    return 2
  }
  const maestro = findMaestro(lookup)
  if (!maestro) {
    const message =
      'Maestro is not installed, so the end-to-end flows were SKIPPED (not passed). Install it: docs/qa/e2e.md, section 2.'
    if (process.env.E2E_REQUIRE_MAESTRO === '1') {
      console.error(message)
      return 1
    }
    console.warn(message)
    return 0
  }
  return mode === 'check' ? checkSyntax(maestro) : runFlows(maestro)
}

process.exitCode = main()

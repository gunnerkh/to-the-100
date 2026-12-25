import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { promisify } from 'node:util'

// RF-197: what `expo prebuild` writes, not what app.config.ts says. Prebuild applies the expo-notifications plugin by
// itself, and that adds the push entitlement, so only the evaluated result shows it. `expo config --type introspect`
// loads the same plugins as prebuild and works the files out in memory: nothing is written and no native build runs.

const appRoot = join(__dirname, '..')
const run = promisify(execFile)

type Introspected = {
  ios: { entitlements: Record<string, unknown>; infoPlist: { UIBackgroundModes?: string[] } }
  _internal: { pluginHistory: Record<string, unknown> }
}

const introspect = async (env: Record<string, string>): Promise<Introspected> => {
  const { APP_VARIANT: _variant, APP_BUNDLE_ID: _bundleId, ...inherited } = process.env
  const { stdout } = await run(process.execPath, [require.resolve('expo/bin/cli'), 'config', '--type', 'introspect', '--json'], {
    cwd: appRoot,
    env: { ...inherited, NODE_ENV: 'production', CI: '1', EXPO_OFFLINE: '1', EXPO_NO_TELEMETRY: '1', ...env },
    maxBuffer: 32 * 1024 * 1024,
  })
  return JSON.parse(stdout.slice(stdout.indexOf('{'))) as Introspected
}

describe('the iOS entitlements prebuild makes (RF-197)', () => {
  it.each([
    ['a local build', {}],
    ['a store build', { APP_VARIANT: 'production', APP_BUNDLE_ID: 'com.acme.longevity' }],
  ])('have no push entitlement in %s, and keep HealthKit', async (_name, env) => {
    const { ios, _internal } = await introspect(env)
    // Prebuild still applies the plugin that adds it; without this the check below would prove nothing.
    expect(Object.keys(_internal.pluginHistory)).toContain('expo-notifications')
    expect(ios.entitlements).not.toHaveProperty('aps-environment')
    expect(ios.entitlements).toHaveProperty(['com.apple.developer.healthkit'], true)
    expect(ios.infoPlist.UIBackgroundModes ?? []).not.toContain('remote-notification')
  }, 60_000)
})

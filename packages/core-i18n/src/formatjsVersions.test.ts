import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

type PackageJson = { version: string; dependencies?: Record<string, string> }

const readPackageJson = (relativePath: string): PackageJson =>
  JSON.parse(readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)), 'utf8')) as PackageJson

// intlPolyfills.ts installs Intl.getCanonicalLocales from our own pin, and intl-locale looks it up through a provider
// only the matching major registers. A different pin ships two copies, and intl-locale ignores ours (Dependabot #438).
describe('@formatjs pins', () => {
  it('pins intl-getcanonicallocales to the version intl-locale depends on', () => {
    const coreI18n = readPackageJson('../package.json')
    const intlLocale = readPackageJson('../node_modules/@formatjs/intl-locale/package.json')
    expect(coreI18n.dependencies?.['@formatjs/intl-getcanonicallocales']).toBe(
      intlLocale.dependencies?.['@formatjs/intl-getcanonicallocales'],
    )
  })
})

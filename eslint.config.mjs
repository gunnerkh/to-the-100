// Root ESLint flat config for the whole monorepo. Each package runs `eslint .` through `turbo run lint`;
// ESLint finds this file by walking up from the linted files, and paths below are resolved from the repo root.
import js from '@eslint/js'
import boundaries from 'eslint-plugin-boundaries'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

const rootPath = import.meta.dirname

/** Layers, top to bottom. A layer may import only from layers to its right (and itself for `core`). */
const layers = {
  app: ['feature', 'platform', 'core'],
  tool: ['feature', 'platform', 'core'],
  feature: ['platform', 'core'],
  platform: ['core'],
  core: ['core'],
}

/** Another package may be imported only through its public entry point. */
const entryPoint = 'index.ts'

const dependencyPolicies = Object.entries(layers).map(([from, allowed]) => ({
  from: { element: { type: from } },
  allow: { to: { element: { types: allowed, fileInternalPath: entryPoint } } },
}))

/**
 * RF-28 (T-RS3, architecture 3.2): features stay as folders in `apps/mobile/src/features/<name>` for Version 1.
 * A feature folder may use the shared app code (components, hooks, consts, i18n) and the packages its `app` layer may
 * use. The rest of the app reaches a feature folder only through its `index.ts`. One feature folder never imports
 * another: anything two features share moves to the shared app code or to a package.
 */
const appFeaturePolicies = [
  // Only the mobile app's own shared code: a feature folder never reaches into apps/backend or apps/e2e.
  { from: { element: { type: 'app-feature' } }, allow: { to: { element: { type: 'app', captured: { name: 'mobile' } } } } },
  {
    from: { element: { type: 'app-feature' } },
    allow: { to: { element: { types: layers.app, fileInternalPath: entryPoint } } },
  },
  {
    from: { element: { type: 'app' } },
    allow: { to: { element: { type: 'app-feature', fileInternalPath: entryPoint } } },
  },
]

const deepPackageImports = {
  group: ['@tothe100/*/*'],
  message: 'Import packages only through their index.ts: use "@tothe100/<name>", not a deep path.',
}

/** Architecture 11.2: one package decides what a crash report may hold. */
const sentryImports = {
  group: ['@sentry/*'],
  message: 'Only packages/platform-crash-reports may use Sentry (architecture 11.2).',
}

/** Test helpers hold fakes and "none" for the safeguards (noSafeguardsTestHarness.ts): never in the app itself. */
const testHarnessImports = {
  group: ['**/*TestHarness', '**/*TestHarness.ts', '**/*TestHarness.tsx'],
  message: 'Only tests and test harnesses may import a test harness.',
}

/** Architecture 3.2: logic never depends on a screen. A type that both need lives beside the logic (areaLink.ts). */
const componentImports = {
  group: ['**/components', '**/components/**'],
  message: 'Logic never imports from components (architecture 3.2). Put the type in a small file beside the logic.',
}

/** The one exception: the health number screens still hold this type. Move it out the next time they change. */
const healthNumberComponentImports = { ...componentImports, allowImportNames: ['HealthNumberEntryServices'] }

const noDefaultExport = [
  { selector: 'ExportDefaultDeclaration', message: 'Use named exports only (see docs/architecture/architecture.md).' },
  {
    selector: "ExportNamedDeclaration > ExportSpecifier[exported.name='default']",
    message: 'Use named exports only (see docs/architecture/architecture.md).',
  },
]

/** A phone's region can bring its own calendar (Thailand: 2569 for 2026). A fixed locale in quotes is for reading a clock, not for people. */
const calendarOfTheRegion = [
  {
    selector: "NewExpression[callee.object.name='Intl'][callee.property.name='DateTimeFormat'][arguments.0.type!='Literal']",
    message: 'Use dateFormat() from apps/mobile/src/locale.ts: it names the calendar.',
  },
  {
    // Without arguments it only reads the time zone.
    selector: "CallExpression[callee.object.name='Intl'][callee.property.name='DateTimeFormat'][arguments.length>0][arguments.0.type!='Literal']",
    message: 'Use dateFormat() from apps/mobile/src/locale.ts: it names the calendar.',
  },
  {
    selector: 'CallExpression[callee.property.name=/^toLocale(Date|Time)?String$/]',
    message: 'Use dateFormat() from apps/mobile/src/locale.ts: it names the calendar. For a number, use Intl.NumberFormat.',
  },
]

/** RF-297: the same answers and the same day always give the same score. The caller passes the time in. */
const noClockMessage = 'Scoring never reads the clock: take the day or the time as an argument.'
const noRandomMessage = 'Scoring is never random.'
const noClockOrRandomness = [
  { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: noClockMessage },
  { selector: "CallExpression[callee.name='Date']", message: noClockMessage },
  { selector: "MemberExpression[object.name='Date'][property.name='now']", message: noClockMessage },
  { selector: "MemberExpression[object.name='Math'][property.name='random']", message: noRandomMessage },
]
const noClockOrRandomGlobals = [
  { name: 'performance', message: noClockMessage },
  { name: 'process', message: noClockMessage },
  { name: 'Intl', message: `${noClockMessage} Intl also follows the phone's language and region.` },
  { name: 'globalThis', message: 'Scoring uses no globals: through globalThis the clock and randomness would pass unseen.' },
  { name: 'crypto', message: noRandomMessage },
]
const clockOrRandomImports = {
  group: ['crypto', 'node:crypto', 'expo-crypto', 'perf_hooks', 'node:perf_hooks'],
  message: 'Scoring never reads the clock and is never random.',
}

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      '**/.expo/**',
      '**/.turbo/**',
      '**/reports/**',
      'apps/mobile/ios/**',
      'apps/mobile/android/**',
      '**/expo-env.d.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.node },
    },
    rules: {
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'func-style': ['error', 'expression'],
      'no-restricted-syntax': ['error', ...noDefaultExport],
      'no-restricted-imports': ['error', { patterns: [deepPackageImports, sentryImports] }],
    },
  },
  {
    files: ['apps/mobile/src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}', '**/*TestHarness.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', { patterns: [deepPackageImports, sentryImports, testHarnessImports] }] },
  },
  {
    // This rule replaces the one above for these files, so the list repeats its patterns.
    files: ['apps/mobile/src/*.{ts,tsx}', 'apps/mobile/src/{hooks,sync,consts,consents}/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}', '**/*TestHarness.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [deepPackageImports, sentryImports, testHarnessImports, componentImports] }],
    },
  },
  {
    files: ['apps/mobile/src/healthNumberServices.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [deepPackageImports, sentryImports, testHarnessImports, healthNumberComponentImports] },
      ],
    },
  },
  {
    // RF-300: a forgotten `await` loses the error of a save, and a test without it can pass too early. These two rules need
    // the types, so they run only where a tsconfig covers the files. Where nobody waits on purpose, write `void` in front.
    files: ['{apps,packages,tools}/*/src/**/*.{ts,tsx}', 'packages/*/index.ts', 'packages/platform-storage/testing/**/*.ts', 'apps/mobile/release/**/*.ts'],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: rootPath } },
    rules: { '@typescript-eslint/no-floating-promises': 'error', '@typescript-eslint/no-misused-promises': 'error' },
  },
  {
    // RF-300: a skipped hook or a forgotten dependency lets a screen show old data. Left out on purpose: add a reason to the
    // `eslint-disable-next-line`. Not in tests: there `use` is also the name of a database helper.
    files: ['apps/mobile/src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}', '**/*TestHarness.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'error' },
  },
  {
    files: ['packages/platform-crash-reports/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [deepPackageImports] }] },
  },
  {
    files: ['apps/**/*.{ts,tsx}', 'packages/**/*.{ts,tsx}', 'tools/**/*.ts'],
    plugins: { boundaries },
    settings: {
      'boundaries/root-path': rootPath,
      'boundaries/elements': [
        // RF-28 (T-RS3): a feature folder inside the app. Listed before `app` so its files match it first.
        { type: 'app-feature', pattern: 'apps/mobile/src/features/*', capture: ['name'] },
        { type: 'app', pattern: 'apps/*', capture: ['name'] },
        { type: 'tool', pattern: 'tools/*', capture: ['name'] },
        { type: 'feature', pattern: 'packages/feature-*', capture: ['name'] },
        { type: 'platform', pattern: 'packages/platform-*', capture: ['name'] },
        { type: 'core', pattern: 'packages/core-*', capture: ['name'] },
      ],
      'import/resolver': {
        typescript: {
          alwaysTryTypes: true,
          noWarnOnMultipleProjects: true,
          project: [`${rootPath}/apps/*/tsconfig.json`, `${rootPath}/packages/*/tsconfig.json`, `${rootPath}/tools/*/tsconfig.json`],
        },
      },
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          policies: [
            // Files inside one package import each other freely.
            { allow: { dependency: { relationship: { to: 'internal' } } } },
            // npm packages and Node built-ins are not governed here.
            { allow: { to: { origin: ['external', 'core'] } } },
            ...dependencyPolicies,
            ...appFeaturePolicies,
          ],
        },
      ],
    },
  },
  {
    files: ['apps/mobile/src/**/*.{ts,tsx}'],
    ignores: ['apps/mobile/src/locale.ts', '**/*.test.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', ...noDefaultExport, ...calendarOfTheRegion] },
  },
  {
    // These rules replace the general ones for these files, so the lists repeat them.
    files: ['packages/core-scoring/index.ts', 'packages/core-scoring/src/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...noDefaultExport, ...noClockOrRandomness],
      'no-restricted-globals': ['error', ...noClockOrRandomGlobals],
      'no-restricted-imports': ['error', { patterns: [deepPackageImports, sentryImports, clockOrRandomImports] }],
    },
  },
  {
    // Expo Router requires a default export per route file; tool config files require one too.
    files: ['apps/mobile/src/app/**/*.tsx', '**/*.config.{js,mjs,cjs,ts}', 'eslint.config.mjs'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    files: ['apps/mobile/src/app/**/*.tsx'],
    rules: { 'no-restricted-syntax': ['error', ...calendarOfTheRegion] },
  },
  {
    files: ['**/*.{js,cjs}'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
)

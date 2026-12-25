module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/jest.setup.js'],
  // RF-120: turbo runs jest next to every package's lint and typecheck, and whole-app render tests use real timers, so leave half the cores free.
  maxWorkers: '50%',
  // RF-120: whole-app render tests use real timers and slow down under turbo's load, so every test gets 30 s, not jest's 5 s.
  testTimeout: 30_000,
  // pnpm keeps packages under node_modules/.pnpm, so React Native packages must be matched inside it.
  transformIgnorePatterns: [
    'node_modules/(?!(?:\\.pnpm/[^/]+/node_modules/)?((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|react-i18next|i18next|i18next-icu|intl-messageformat|@formatjs/.*|@sentry/.*|@tothe100/.*|standard-navigation))',
  ],
}

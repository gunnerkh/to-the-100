module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/jest.setup.js'],
  // pnpm keeps packages under node_modules/.pnpm, so React Native packages must be matched inside it.
  transformIgnorePatterns: [
    'node_modules/(?!(?:\\.pnpm/[^/]+/node_modules/)?((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|react-i18next|i18next|i18next-icu|intl-messageformat|@formatjs/.*|@tothe100/.*|standard-navigation))',
  ],
}

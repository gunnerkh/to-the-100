// Crash reports are JavaScript only (architecture 11.2): Sentry's native part is not built into the app, so it can't
// read memory, threads or an install ID, whatever the settings say.
module.exports = { dependencies: { '@sentry/react-native': { platforms: { ios: null, android: null } } } }

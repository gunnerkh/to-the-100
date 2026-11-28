/* global jest */
// Native health modules have no JavaScript fallback in Jest. Tests pass a fake HealthAdapter instead,
// so these mocks only stop the modules from loading when @tothe100/platform-health is imported.
jest.mock('@kingstinct/react-native-healthkit', () => ({}))
jest.mock('react-native-health-connect', () => ({}))

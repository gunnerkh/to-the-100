// The end-to-end test ID convention (docs/qa/e2e.md, section 3).
//   <feature>.<screen>             the screen's root view
//   <feature>.<screen>.<element>   anything on it, optionally with more segments: onboarding.focus.option.sleep
// Segments are camelCase ASCII, may contain digits (onboarding.checkIn.mood.4), and are separated by dots.

/** First segment of every test ID. Add a feature here and in docs/qa/e2e.md together. */
export const testIdFeatures = [
  'tabs',
  'onboarding',
  'home',
  'area',
  'scoreInfo',
  'checkIn',
  'snap',
  'progress',
  'weeklyReview',
  'focus',
  // F7 health numbers screens (Hirao, F7Q2 on PR #299; docs/design/health-numbers.md 12)
  'healthNumbers',
  'family',
  'me',
  // Me → Connected data and its help page (docs/design/connected-data.md)
  'connectedData',
  // The language answers and their window, the same on onboarding screen 1 and in Me (docs/design/language-and-units.md 9)
  'language',
  // "Is this right?", the same window wherever a height, weight or waist is typed (docs/design/profile.md)
  'valueCheck',
  // "Are you 18 or older?", the same window in setup and in Profile (docs/design/profile.md)
  'ageCheck',
  // Why the health agreement refused a save, the same on every page (docs/design/README.md 7.1)
  'notSaved',
  // The entry pages of Me → Profile, `profile.edit.<field>` (docs/design/profile.md 8)
  'profile',
  'paywall',
  'quit',
  'needHelp',
  'lock',
  'permission',
  'debug',
  'common',
] as const

/** A save the health agreement refused (RF-250): the toast after a page closed, the line on one that stays. */
export const notSavedTestIds: readonly string[] = ['notSaved.toast', 'notSaved.line']

// Starts with a lowercase letter or a digit, so translated text such as "Davam" cannot pass as a segment.
const segment = '[a-z0-9][a-zA-Z0-9]*'
const testIdPattern = new RegExp(`^[a-z][a-zA-Z0-9]*(\\.${segment}){1,4}$`)

export const isValidTestId = (testId: string): boolean => {
  if (!testIdPattern.test(testId)) return false
  const feature = testId.split('.')[0] ?? ''
  return (testIdFeatures as readonly string[]).includes(feature)
}

/**
 * A Maestro `id:` value is a regular expression. Flows may use simple alternation
 * (`tabs\.home|onboarding\.welcome`) or a group (`onboarding\.firstScore\.(score|building)`);
 * this expands those back to the plain test IDs so each one can be checked.
 */
export const expandIdSelector = (selector: string): string[] => {
  const unescaped = selector.replaceAll('\\.', '.')
  const group = /^(.*)\(([^()]+)\)(.*)$/.exec(unescaped)
  if (group) {
    const [, before = '', options = '', after = ''] = group
    return options.split('|').flatMap((option) => expandIdSelector(`${before}${option}${after}`))
  }
  return unescaped.split('|')
}

// Test IDs of Me → Profile, its entry pages and the units in Me (docs/design/profile.md 8, language-and-units.md 9). Weight,
// waist, hide weight and alcohol come with the rest of 1e-2.

export const profileTestIds: readonly string[] = [
  'tabs.me.profile',
  'me.profile',
  'me.profile.back',
  'me.profile.loading',
  'me.profile.birthYear',
  'me.profile.sex',
  'me.profile.height',
  'me.profile.wheelchair',
  'me.profile.tobacco',
  ...['birthYear', 'height'].flatMap((field) => ['', '.back', '.field', '.save', '.clear', '.error'].map((part) => `profile.edit.${field}${part}`)),
  'profile.edit.height.field.inches',
  ...['sex', 'wheelchair'].flatMap((field) => ['', '.back', '.error'].map((part) => `profile.edit.${field}${part}`)),
  'profile.edit.sex.answer.female',
  'profile.edit.sex.answer.male',
  'profile.edit.sex.answer.preferNotToSay',
  'profile.edit.wheelchair.answer.yes',
  'profile.edit.wheelchair.answer.no',
]

// Profile 7: the setup question (e2e.md 4, "5 Tobacco") under its own prefix.
export const profileTobaccoTestIds: readonly string[] = [
  'me.tobacco',
  'me.tobacco.back',
  'me.tobacco.save',
  'me.tobacco.error',
  'me.tobacco.whyWeAsk',
  ...['never', 'usedTo', 'yes'].map((answer) => `me.tobacco.answer.${answer}`),
  ...['under1y', '1to5y', '5to15y', 'over15y'].map((time) => `me.tobacco.stopped.${time}`),
  ...['cigarettes', 'vape', 'hookah', 'heatedTobacco', 'cigarsOrPipe'].map((product) => `me.tobacco.type.${product}`),
  ...['increase', 'decrease', 'value'].map((part) => `me.tobacco.perDay.${part}`),
  'me.tobacco.smokeAtHome.yes',
  'me.tobacco.smokeAtHome.no',
  // Only with a quit plan running.
  'me.tobacco.openPlan',
  'me.tobacco.newDate',
]

export const unitTestIds: readonly string[] = [
  'me.language.weight.kg',
  'me.language.weight.lb',
  'me.language.weight.saveError',
  'me.language.length.cm',
  'me.language.length.ftIn',
  'me.language.length.saveError',
]

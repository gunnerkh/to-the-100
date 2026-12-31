// Test IDs of Me → Profile, its entry pages and the units in Me (docs/design/profile.md 8, language-and-units.md 9).

export const profileTestIds: readonly string[] = [
  'tabs.me.profile',
  'me.profile',
  'me.profile.back',
  'me.profile.loading',
  'me.profile.birthYear',
  'me.profile.sex',
  'me.profile.height',
  'me.profile.wheelchair',
  'me.profile.weight',
  'me.profile.waist',
  'me.profile.hideWeight',
  'me.profile.hideWeight.error',
  'me.profile.tobacco',
  'me.profile.alcohol',
  ...['me.weights', 'me.waists'].flatMap((list) =>
    ['', '.back', '.empty', '.add', '.row0', '.row0.delete', '.row1', '.delete', '.delete.detail', '.delete.error', '.keep', '.confirm'].map((part) => `${list}${part}`),
  ),
  'me.weights.row0.fromHealthApp',
  ...['', '.title', '.back', '.whyWeAsk', '.answer.yes', '.answer.noOrRarely', '.caution', '.message'].map((part) => `me.alcohol${part}`),
  // Our three questions under "Yes" (docs/design/alcohol-questions.md 3): the row, then its page.
  ...['days', 'usual', 'most'].flatMap((question) => ['', '.screen', '.back', '.intro', '.caution', '.clear', '.message'].map((part) => `me.alcohol.${question}${part}`)),
  'me.alcohol.days.answer.3',
  'me.alcohol.days.answer.lessThan1',
  'me.alcohol.usual.answer.upTo1',
  'me.alcohol.most.answer.2',
  'me.alcohol.most.answer.4to5',
  'me.alcohol.usual.sizes',
  'me.alcohol.most.sizes',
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

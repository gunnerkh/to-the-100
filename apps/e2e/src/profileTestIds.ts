// Test IDs of Me → Profile, its entry pages and the units in Me (docs/design/profile.md 8, language-and-units.md 9). The
// second and third card of Profile (weight, waist, hide weight, tobacco, alcohol) come with 1e-2.

export const profileTestIds: readonly string[] = [
  'tabs.me.profile',
  'me.profile',
  'me.profile.back',
  'me.profile.loading',
  'me.profile.birthYear',
  'me.profile.sex',
  'me.profile.height',
  'me.profile.wheelchair',
  ...['birthYear', 'height'].flatMap((field) => ['', '.back', '.field', '.save', '.clear', '.error'].map((part) => `profile.edit.${field}${part}`)),
  'profile.edit.height.field.inches',
  ...['sex', 'wheelchair'].flatMap((field) => ['', '.back', '.error'].map((part) => `profile.edit.${field}${part}`)),
  'profile.edit.sex.answer.female',
  'profile.edit.sex.answer.male',
  'profile.edit.sex.answer.preferNotToSay',
  'profile.edit.wheelchair.answer.yes',
  'profile.edit.wheelchair.answer.no',
]

export const unitTestIds: readonly string[] = [
  'me.language.weight.kg',
  'me.language.weight.lb',
  'me.language.weight.saveError',
  'me.language.length.cm',
  'me.language.length.ftIn',
  'me.language.length.saveError',
]

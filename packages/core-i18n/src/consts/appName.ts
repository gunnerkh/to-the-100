// The app's name: every text takes it from here (founder, 25 Dec 2026: "Hale" is a working name; glossary G01).
// To change it: change it here, run `pnpm --filter @tothe100/mobile agreements:refresh`, and then the tests. They name
// the few files that can't read this one: the app config, the permission questions, the sign-in email and the flows.
// Nothing stored on a phone uses the name.

/** The name in the app's own texts, per language. Texts write `{app}`. */
export const appNames = { en: 'Hale', az: 'Hale', ja: 'ハレ' } as const

/** The name under the phone's icon and in the phone's own settings, the same in every language. Texts that send people
 * there write `{appIcon}`. */
export const appIconName = 'Hale'

export const withAppName = (text: string, language: keyof typeof appNames): string =>
  text.replaceAll('{app}', appNames[language]).replaceAll('{appIcon}', appIconName)

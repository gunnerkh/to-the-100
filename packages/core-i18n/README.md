# @tothe100/core-i18n

Translations and the i18next setup for To-the-100. Pure TypeScript (i18next + ICU message format), no React or platform code, so the app, tests and the backend can all use it. The React binding (`react-i18next`) and device-language detection (`expo-localization`) live in `apps/mobile`.

## Usage

```ts
import { createI18n, resolveLanguage } from '@tothe100/core-i18n'

const i18n = createI18n({ language: resolveLanguage(['az-AZ', 'en-GB']) })
i18n.t('tabs.home') // "Ana səhifə"
```

## Languages

| Code | Language | File | Status |
|---|---|---|---|
| `en` | English | `src/consts/en.ts` | Source of truth |
| `az` | Azerbaijani | `src/consts/az.ts` | Seima's proposals, **needs native review** |
| `ja` | Japanese | `src/consts/ja.ts` | Seima's proposals, **needs native review** |
| `en-XA` | Pseudo-locale | generated from English | Development only |

The review status is also in code (`localeInfo`), so the app or a script can list what still needs review. Change it to `reviewed` only after a native speaker signs off: until then preview and production builds refuse (`apps/mobile/release/nativeReviewGate.ts`).

`az.ts` and `ja.ts` are typed against `en.ts`: a missing or extra key fails `pnpm typecheck`, and the tests check that every language has every key with a non-empty value.

## Key naming

- Dot-separated path: `area.screen.element`, with each segment in lowerCamelCase. Example: `checkIn.mood.title`, `home.focus.doneButton`.
- The first segment is the feature or area (`app`, `tabs`, `home`, `checkIn`, `weeklyReview`, `settings`, `notifications`, `common`).
- Name keys by meaning, not by the English text: `home.startCheckIn`, not `home.startCheckInButtonText` or `home.start`.
- Suffixes for common roles: `title`, `body`, `button`, `label`, `hint` (screen-reader hint), `a11yLabel` (screen-reader label when it differs from the visible text), `error`, `empty`.
- Shared words go under `common` (`common.notNow`, `common.save`). Do not reuse a key from another screen just because the English matches; the other languages may need different words.
- Notification text goes under `notifications` and must stay neutral (no health details).
- Never build sentences by joining keys. Use one key with ICU placeholders instead.

## Plurals and placeholders (ICU)

Messages use ICU MessageFormat through `i18next-icu`, so each language gets its own plural categories:

```ts
// en
days: '{count, plural, one {# day} other {# days}}'
// ja (no plural forms)
days: '{count, plural, other {#日}}'
// az
days: '{count, plural, other {# gün}}'

i18n.t('days', { count: 3 })
```

Use `{name}` for simple placeholders. Do not use i18next's `{{name}}` or `_one`/`_other` key suffixes; they do not work with the ICU plugin.

Ordinals use `selectordinal`, for example Azerbaijani `{n, selectordinal, one {#-ci} few {#-cü} many {#-cı} other {#-cu}}`.

### Intl polyfills

Plurals and ordinals need `Intl.PluralRules`, and Hermes (React Native's engine) has neither it nor `Intl.Locale`. Without them `i18next-icu` shows the raw message, for example `add {missing, plural, ...}` (bug A2). `createI18n` calls `installIntlPolyfills()` first: it loads the `@formatjs` polyfills with en, az and ja rules, and replaces `Intl.PluralRules` only when it is missing or lacks one of our languages. Node has full ICU, so `src/hermesIntl.test.ts` removes both APIs before importing, to test the way the app runs.

## Pseudo-locale

`createI18n({ language: 'en-XA', includePseudoLocale: true })` serves English with accented letters, brackets and about 40% extra length (the design rule for Azerbaijani). Use it in development builds to catch hard-coded strings (they stay plain) and text that truncates or overflows. Placeholders and plural syntax keep working.

## String checks (run in `pnpm test`)

`src/checks/strings.test.ts` runs over every string in `en`, `az` and `ja`, so it is part of the local checks before each merge (PR checklist E and F):

| Check | Fails when |
|---|---|
| Missing translations | A key in `en.ts` is missing in `az.ts` or `ja.ts`, or a key there no longer exists in English |
| Empty strings | A value, or a plural or select branch, is empty |
| Placeholders | A language uses other argument names or kinds than English (`{count}` vs `{count, plural, ...}` counts as different) |
| Banned health words | A string contains a word from `src/checks/healthWords.ts`: per language, from the glossary "Do not use" column and section 15, compliance 2.3 and the quit mode wording rule (diagnose, treat, cure, risk, normal ranges, disease names, lifespan claims; AZ "norma", "müalicə", "diaqnoz"; JA 「診断」「治療」「正常」…). Only the text a user reads is checked, not placeholder names |
| AZ endings | An Azerbaijani ending is glued straight onto a `{placeholder}`, a plural `#` or a brand name: "{count}-dən", "Health Connect-i", "Plusa" (glossary, placeholder rule) |

A failure prints `language key: "match" (rule)`. Fix the string. For a reviewed exception, add an entry to `src/checks/allowList.ts` with the key, the match and a reason (who decided and why); strings that still need fixing start the reason with `TODO: fix (Seima/Sulaman)`. An entry that no longer matches fails the test, so remove it when the string is fixed. `src/checks/checks.test.ts` tests the checkers themselves with known good and bad examples; add a case there when you add a word.

## Scripts

- `pnpm typecheck`
- `pnpm test` (Vitest)

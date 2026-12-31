// Keys whose Azerbaijani or Japanese value is still the English placeholder. This list is the only marker: az.ts and
// ja.ts no longer carry per-line TODO comments for them (RF-63, 17 Dec 2026).
// checks/f7Strings.test.ts fails when an AZ or JA value equals the English and is not listed here, and when a listed key
// has been translated (take it off the list). apps/mobile/release/untranslatedGate.ts refuses a preview or production
// build while either list is not empty. Local and development builds may show the English.
//
// Empty since Seima's batch 13 (F7 part 1, 49 keys: `healthNumbers.*` apart from the HbA1c label, which reads the same
// in every language, and `settings.notifications.detailsHelper`). Those AZ/JA lines are DRAFTS: Dr. Fatima checked the
// health wording on 14 Dec (#331), but the confirm-sheet and safety lines stay `HW-UNCHECKED (F7)` in az.ts and ja.ts
// until the physician signs the English (health-numbers ruling 11, open item 1), and none is native-approved yet
// (docs/localisation/native-review-batch-13.md). This list only tracks English placeholders, not review state: no AZ/JA
// preview build goes outside the team until the HW-UNCHECKED release gate exists (Dr. Fatima, 14 Dec; Hirao).
//
// Empty again since Seima's RF-102 drafts (17 Dec): `onboarding.consent.noConsent` and `onboarding.consent.notNow` are
// AZ/JA drafts, checked by Dr. Fatima 17 Dec (#362), awaiting native review (docs/localisation/native-review-batch-14.md).
//
// Empty again since Seima's RF-55 translations (17 Dec): `help.noCalls.copy` and `help.noCalls.copied` (English signed
// by Dr. Fatima 17 Dec) are AZ/JA drafts awaiting native review.
//
// Empty again since Seima's #424 drafts (19 Dec): `progress.moved.newArea` and `scoreInfo.change.paused` are AZ/JA drafts
// awaiting native review; Dr. Fatima checked the health wording 19 Dec (back-translation).
//
// Empty again since Seima's #425 drafts (20 Dec): the 13 Why your score moved keys (`progress.moved.*` apart from
// `newArea`) are AZ/JA drafts awaiting native review. `small` carries health wording and is listed in
// healthWordingUnchecked.ts until Dr. Fatima checks it by back-translation.
//
// Empty again since Seima's step 1 texts (26 Dec 2026, docs/localisation/step1-strings.md rows 91 to 93): the save screen,
// meaning checked by Dr. Fatima the same day, awaiting native review.
//
// Empty again since Seima's RF-248 text (31 Dec 2026): `onboarding.profile.noteWithoutAgreement`, meaning checked by
// Dr. Fatima the same day, awaiting native review.
export const untranslatedKeys: Record<'az' | 'ja', readonly string[]> = {
  az: [],
  ja: [],
}

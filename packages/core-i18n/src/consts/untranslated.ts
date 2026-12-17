// Keys whose Azerbaijani or Japanese value is still the English placeholder (TODO(Seima) in az.ts and ja.ts).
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
// RF-102 (17 Dec): the screen 3 decline wording, English signed by Dr. Fatima on 13 Dec, waits for Seima's AZ and JA.
export const untranslatedKeys: Record<'az' | 'ja', readonly string[]> = {
  az: ['onboarding.consent.noConsent', 'onboarding.consent.notNow'],
  ja: ['onboarding.consent.noConsent', 'onboarding.consent.notNow'],
}

# Language and units

| | |
|---|---|
| Status | **1.0 for build**, 26 Dec 2026 (Halimat). All new English is signed by Dr. Fatima, 26 Dec: [texts.md](step1-2026-12-26/texts.md) |
| Drawings | [screens-1.html](step1-2026-12-26/screens-1.html) 4 and 5; the unit choice on the weight screen: [screens-2.html](step1-2026-12-26/screens-2.html) 9 |
| Builds on | [Onboarding, screen 1 and T7](onboarding.md#screen-1-welcome-and-your-why), [Me row 9](other-screens.md#me-tab) |

## 1. Where each choice appears

| Choice | Places | One setting? |
|---|---|---|
| Language | First screen (button at the top, end side); Me → Language and units | Yes. A change in one shows in the other |
| Weight: kg or lb | Me → Language and units; under the field on every weight screen (setup, `/add/weight`, weekly review) | Yes |
| Height and waist: cm, or ft and in | Me → Language and units; under the field on every height and waist screen | Yes. Waist uses cm or in; feet are only for height |

Blood sugar and cholesterol units stay on their own entry screens, as today.

**What comes when (Hirao, 26 Dec 2026):**

| Part of step 1 | Language | Units |
|---|---|---|
| 1a, first number fields | — | `/add/weight` and `/add/height` in kg and cm only, the unit written beside the field, no choice. `/add/waist` in cm. The weekly review stays as it is |
| 1c, language | First screen and Me | None. The Me row and the screen title both say **"Language"** (`settings.language.heading`); the helper is only "English". The screen has the three answers straight under the title, with no headings |
| 1e, profile | — | All of section 3. The Me row and title become "Language and units", the helper "English · kg · cm", and the screen gets its three headings, as drawn |

There is never an empty or grey "units" part, and no "coming soon". Route and test IDs stay the same, so 1e only adds to the screen.

## 2. Language rules

1. **Until the person chooses, the app follows the phone.** Phone in English, Azerbaijani or Japanese: that language. Any other: English. If the phone's language changes, the app follows the next time it starts or returns to the front.
2. **From the first choice on, the app keeps it**, whatever the phone does. The choice is stored even when the person taps the language already ticked.
3. **What is ticked before a choice:** the language the app is showing now. So one row is always ticked.
4. There is no "Same as phone" row. It would need explaining, and iPhones have no Azerbaijani to follow (T7).
5. Closing the list without a tap stores nothing, so rule 1 still holds.
6. A tap changes the whole app at once, without a restart, a question or a message. Dates, times and reminders change with it: reminders already planned are planned again in the new language, never twice.
7. Language names are always in their own language: English, Azərbaycanca, 日本語. They are never translated.
8. Answers the person typed stay as they are.
9. **The choice belongs to this phone.** It isn't sent to the account and never comes from it. A second phone, or a new one after signing in, follows its own phone until the person chooses there.
10. **Signing out removes the choice.** The welcome screen then follows the phone again, with the language button at the top. The sign-out question says so before ([other screens](other-screens.md), `account.signOut.settingsLine`).
11. **If the choice can't be saved, the language doesn't change.** Save first, then switch.

## 3. Unit rules (from 1e)

1. Before a choice, units follow the phone's region ([README 6](README.md#6-localisation)), and that unit is ticked.
2. The first choice is kept, whatever the region or the language does.
3. A change is a change of display only. Weights stay stored in kg and heights and waists in cm, so nothing is converted twice and the score doesn't move.
4. **What can be typed is what is shown** (changed 26 Dec 2026, so that a typed number comes back exactly):

   | Unit | Typed and shown | Keypad |
   |---|---|---|
   | kg, cm, waist in inches | At most one decimal: "72.5 kg", "165.5 cm", "33.5 in" | Numbers with a decimal key |
   | lb | Whole pounds: "160 lb". Pasted decimals are left out: "159.5" becomes 159 | Numbers only |
   | Height in ft and in | Whole feet and whole inches: "5 ft 5 in" | Numbers only |

   - **Never ".0"**: "72 kg", not "72.0 kg". The decimal sign follows the language ("72,5" in Azerbaijani).
   - Why whole pounds: weights are saved in kg with one decimal, which is coarser than a tenth of a pound. Every whole pound comes back as typed.
   - **After a change of unit the saved number is converted, not tidied up:** 5 ft 5 in shows as "165.1 cm". That is right, and no "about" is added. Changing back shows 5 ft 5 in again.
   - **Accepted exception:** with 72.5 typed in kg and then lb tapped, the field keeps "72.5" (rule 5), so that tapping kg again loses nothing. Once saved, it shows in whole pounds, "73 lb".
5. On an entry screen, changing the unit with a number typed **keeps the typed number** and changes only the unit beside it. The usual reason is "I typed pounds". A saved number the person hasn't touched is shown converted instead. The check in [Profile 5](profile.md#5-entry-screens) runs on Save.
   - **Height is the exception (26 Dec 2026, to build):** nobody types 164 and means feet, and "164 ft" looks like a mistake by the app. A typed height that is possible in the old unit is **shown converted**: 164 cm becomes 5 ft 5 in. Until the person types again, the number itself stays 164 cm: that is what is saved, and tapping cm shows 164 again. A height that would be refused in the old unit keeps its digits: "5" typed as cm becomes 5 ft. Weight and waist keep the typed number, as above.
   - **Weekly review, where a number is saved on leaving the field:** 80 kg is saved, then the person taps lb. The field says 80 lb. If 80 lb needs no question, it replaces the 80 kg at once. **If it needs "Is this right?" or is refused, 80 kg stays saved until the person answers**, as in setup ([Profile 5.1](profile.md#51-setup-several-fields-on-one-page-1e)). The question or the line comes on Continue, not at the tap on lb. "Yes, save it" replaces the 80 kg. After "Change it", Back or closing, 80 kg stays and 80 lb is dropped without a message. With weights hidden, "Saved" goes away at the tap on lb and comes back only when the new number is saved. The same holds for waist, cm and in.
6. Height in feet has two fields, "ft" and "in". Inches 0 to 11.

## 4. First screen

- The button has its own 48 pt row above the progress bar: globe, language name, small arrow. The step bar and the picture move down; the page scrolls on small phones.
- A tap opens a window in the `ConfirmDialog` frame: title "Language", three answer rows, outline button "Close". A tap on a row applies it and closes the window. Focus returns to the button.
- The button shows only on this screen in setup. Later it is in Me.

## 5. Me → Language and units (as from 1e; in 1c language only, see 1)

- Row in the second card on Me, after Notifications: label "Language and units", helper "English · kg · cm" (language in its own name, then the two units; "lb", "ft").
- Route `/language`, deep link `tothe100://language`. Pushed screen, Back, no tab bar, no Save button: each tap saves at once.
- Three headings with answer rows: Language (one per line), Weight (kg, lb), Height and waist (cm, ft and in).

## 6. States

| State | What shows |
|---|---|
| Nothing chosen yet | The language and units in use are ticked |
| Chosen | The chosen ones are ticked |
| Not saved | The old choice stays ticked and in use; "That wasn't saved. Try again." (`common.saveError`) under that group, read aloud in the old language. On the first screen the window stays open and the line stands above "Close" |
| Offline, signed out, score off or paused | Works the same |

No loading state: the values are on the phone.

## 7. Large text (from 150%, checked at 195%)

- **Two unit buttons, every language and text size:** side by side only when both labels fit on one line, each with its circle. Otherwise both stack, full width. From 150% they always stack. Japanese 「フィートとインチ」 doesn't fit half the row, so cm and 「フィートとインチ」 stand under each other at 100%; kg and ポンド stay side by side. This is the same rule as the [review-day buttons](notifications.md#4-large-text-azerbaijani-and-japanese).
- **The feet and inches boxes** stand side by side below 150%. From 150% they stack, each full width with its unit beside it: with 「フィート」 or "düym" at 200%, half a row leaves no room for two digits.
- Nothing is cut; rows grow.
- First screen: the language button keeps its place and may take two lines. The window scrolls inside itself, "Close" last.
- Me: the helper wraps between its parts, never inside "ft and in".

## 8. Screen reader

| Element | Reads |
|---|---|
| Button on the first screen | "Language: English, button" (`settings.language.buttonA11y`) |
| Answer row | "English, selected, radio button, 1 of 3"; the native selected state, not the word in our label |
| Language names | Spoken with that language's own voice (`accessibilityLanguage`) |
| kg, lb, cm, ft and in | "kilograms", "pounds", "centimetres", "feet and inches" |
| Height in feet, the two boxes | "Height, feet, text field" (`settings.units.ftA11y`, signed 26 Dec 2026) and "Height, inches, text field" (`settings.units.inA11y`). Never the visible "ft": a screen reader may spell it out. The visible "ft" and "in" beside the boxes are then hidden from the screen reader, as for the other units |
| After a language change | The screen title is read in the new language; focus stays on the chosen row |

Reading order: Back, title, then each heading with its rows.

## 9. Test IDs

`onboarding.welcome.language`; window `language.window`, `language.window.close`; answers `language.answer.en`, `.az`, `.ja` in both places. Me row `tabs.me.language`; screen `me.language`, `me.language.back`, `me.language.weight.kg`, `.weight.lb`, `me.language.length.cm`, `.length.ftIn`; not saved: `me.language.saveError`, `me.language.weight.saveError`, `me.language.length.saveError`. On entry screens: `area.add.unit.<unit>`.

## 10. For the build (Gunduz)

- The language (1c) and both units (1e) go into the export and are cleared by "Delete my account" and a wipe.
- The language choice is stored on the phone only (Hirao, 26 Dec 2026). A language in the account's `profile` never changes the app's language.

## 11. Tests (Malik)

1. Fresh install, phone in Turkish: English shown and ticked. Phone in Japanese: Japanese.
2. No choice, phone changed from English to Japanese: the app follows. After choosing English: it stays English.
3. Open the list, "Close", change the phone's language: the app still follows.
4. Tap the ticked "English", then change the phone: the app stays English.
5. Change to Azerbaijani in Me: Home, tabs, dates and the next reminder are Azerbaijani; one reminder, not two.
5a. Saving fails, on the first screen and in Me: the old language stays on the whole screen and stays ticked, and the line shows. Restart: still the old one.
5b. Azerbaijani chosen on phone A, sign in on phone B in Japanese: B stays Japanese. A sync never changes either.
5c. (1e) The Me row and the screen title say "Language and units". The helper is "English · kg · cm", or "English · lb · ft" after both units are changed. The screen has three headings, Language, Weight, Height and waist, each with one answer ticked, also before any choice.
6. (1e) Change kg to lb in Me: Profile, the weight screen, the review and Body show lb. The score is the same. Back to kg: the first number again, no drift.
7. (1e) Type 159, change kg to lb: the field still says 159, saved as 72.1 kg.
7c. (1e) Save and reopen: 160 lb, 72.5 kg, 165.5 cm, 33.5 in and 5 ft 5 in each come back exactly. 72 kg never shows as "72.0". 5 ft 5 in shows as 165.1 cm after a change to cm, and as 5 ft 5 in after changing back. The lb keypad has no decimal key.
7a. (1e) Weekly review, last weight 78 kg: type 80 in kg, leave the field, tap lb, close the review: 80 kg is saved. The same with Continue and "Yes, save it": 36.3 kg is saved, once. With Continue, "Change it", then close: 80 kg.
7b. (1e) Height in feet with a screen reader: "Height, feet" and "Height, inches", never "ft" or "in" spelled out.
7d. (1e) Height, in setup, Profile and `/add/height`: type 164 in cm, tap ft and in: 5 ft 5 in. Tap cm: 164. Tap ft and in, then save: 164 cm is saved. Type 5 in cm, tap ft and in: 5 ft.
7e. (1e) 195% text, Japanese and Azerbaijani, height 5 ft 11 in: the boxes stack and "11" is whole.
8. 195% text, 390 x 844 and 360 x 800, all three languages, light and dark: nothing cut.

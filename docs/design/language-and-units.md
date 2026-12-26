# Language and units

| | |
|---|---|
| Status | **1.0 for build**, 26 Dec 2026 (Halimat). New English is a draft until Dr. Fatima signs it: [texts.md](step1-2026-12-26/texts.md) |
| Drawings | [screens-1.html](step1-2026-12-26/screens-1.html) 4 and 5; the unit choice on the weight screen: [screens-2.html](step1-2026-12-26/screens-2.html) 9 |
| Builds on | [Onboarding, screen 1 and T7](onboarding.md#screen-1-welcome-and-your-why), [Me row 9](other-screens.md#me-tab) |

## 1. Where each choice appears

| Choice | Places | One setting? |
|---|---|---|
| Language | First screen (button at the top, end side); Me → Language and units | Yes. A change in one shows in the other |
| Weight: kg or lb | Me → Language and units; under the field on every weight screen (setup, `/add/weight`, weekly review) | Yes |
| Height and waist: cm, or ft and in | Me → Language and units; under the field on every height and waist screen | Yes. Waist uses cm or in; feet are only for height |

Blood sugar and cholesterol units stay on their own entry screens, as today.

## 2. Language rules

1. **Until the person chooses, the app follows the phone.** Phone in English, Azerbaijani or Japanese: that language. Any other: English. If the phone's language changes, the app follows the next time it starts or returns to the front.
2. **From the first choice on, the app keeps it**, whatever the phone does. The choice is stored even when the person taps the language already ticked.
3. **What is ticked before a choice:** the language the app is showing now. So one row is always ticked.
4. There is no "Same as phone" row. It would need explaining, and iPhones have no Azerbaijani to follow (T7).
5. Closing the list without a tap stores nothing, so rule 1 still holds.
6. A tap changes the whole app at once, without a restart, a question or a message. Dates, times and reminders change with it: reminders already planned are planned again in the new language, never twice.
7. Language names are always in their own language: English, Azərbaycanca, 日本語. They are never translated.
8. Answers the person typed stay as they are.

## 3. Unit rules

1. Before a choice, units follow the phone's region ([README 6](README.md#6-localisation)), and that unit is ticked.
2. The first choice is kept, whatever the region or the language does.
3. A change is a change of display only. Weights stay stored in kg and heights and waists in cm, so nothing is converted twice and the score doesn't move.
4. Shown values: kg and lb with at most one decimal; cm whole; feet and inches whole ("5 ft 5 in").
5. On an entry screen, changing the unit with a number typed **keeps the typed number** and changes only the unit beside it. The usual reason is "I typed pounds". The check in [Profile 5](profile.md#5-entry-screens) runs on Save.
6. Height in feet has two fields, "ft" and "in". Inches 0 to 11.

## 4. First screen

- The button has its own 48 pt row above the progress bar: globe, language name, small arrow. The step bar and the picture move down; the page scrolls on small phones.
- A tap opens a window in the `ConfirmDialog` frame: title "Language", three answer rows, outline button "Close". A tap on a row applies it and closes the window. Focus returns to the button.
- The button shows only on this screen in setup. Later it is in Me.

## 5. Me → Language and units

- Row in the second card on Me, after Notifications: label "Language and units", helper "English · kg · cm" (language in its own name, then the two units; "lb", "ft").
- Route `/language`, deep link `tothe100://language`. Pushed screen, Back, no tab bar, no Save button: each tap saves at once.
- Three headings with answer rows: Language (one per line), Weight (kg, lb), Height and waist (cm, ft and in).

## 6. States

| State | What shows |
|---|---|
| Nothing chosen yet | The language and units in use are ticked |
| Chosen | The chosen ones are ticked |
| Not saved | The old choice stays ticked and in use; "That wasn't saved. Try again." (`common.saveError`) under that group, read aloud |
| Offline, signed out, score off or paused | Works the same |

No loading state: the values are on the phone.

## 7. Large text (from 150%, checked at 195%)

- kg / lb and cm / ft and in stack, full width. Nothing is cut; rows grow.
- First screen: the language button keeps its place and may take two lines. The window scrolls inside itself, "Close" last.
- Me: the helper wraps between its parts, never inside "ft and in".

## 8. Screen reader

| Element | Reads |
|---|---|
| Button on the first screen | "Language: English, button" (`settings.language.buttonA11y`) |
| Answer row | "English, selected, radio button, 1 of 3"; the native selected state, not the word in our label |
| Language names | Spoken with that language's own voice (`accessibilityLanguage`) |
| kg, lb, cm, ft and in | "kilograms", "pounds", "centimetres", "feet and inches" |
| After a language change | The screen title is read in the new language; focus stays on the chosen row |

Reading order: Back, title, then each heading with its rows.

## 9. Test IDs

`onboarding.welcome.language`; window `language.window`, `language.window.close`; answers `language.answer.en`, `.az`, `.ja` in both places. Me row `tabs.me.language`; screen `me.language`, `me.language.back`, `me.language.weight.kg`, `.weight.lb`, `me.language.length.cm`, `.length.ftIn`. On entry screens: `area.add.unit.<unit>`.

## 10. For the build (Gunduz)

- Language and both units go into the export and are cleared by "Delete my account" and a wipe.
- `profile` already has a language column (architecture 5). **Hirao decides** whether a choice moves to the person's second phone. My wish: a choice made on this phone always wins here; a new phone without a choice may take the account's.

## 11. Tests (Malik)

1. Fresh install, phone in Turkish: English shown and ticked. Phone in Japanese: Japanese.
2. No choice, phone changed from English to Japanese: the app follows. After choosing English: it stays English.
3. Open the list, "Close", change the phone's language: the app still follows.
4. Tap the ticked "English", then change the phone: the app stays English.
5. Change to Azerbaijani in Me: Home, tabs, dates and the next reminder are Azerbaijani; one reminder, not two.
6. Change kg to lb in Me: Profile, the weight screen, the review and Body show lb. The score is the same. Back to kg: the first number again, no drift.
7. Type 159, change kg to lb: the field still says 159, saved as 72.1 kg.
8. 195% text, 390 x 844 and 360 x 800, all three languages, light and dark: nothing cut.

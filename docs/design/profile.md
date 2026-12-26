# Profile

| | |
|---|---|
| Status | **1.0 for build, except section 7**, 26 Dec 2026 (Halimat). Section 7 (tobacco and alcohol) is a **proposal** until Dr. Fatima rules on it. New English: [texts.md](step1-2026-12-26/texts.md) |
| Drawings | [screens-2.html](step1-2026-12-26/screens-2.html) 6, 8, 9 and 10 |
| Rules | [Dr. Fatima's step 1 rulings, 3](../compliance/step1-rulings-2026-12-26.md#3-profile). The limits and signed words are there and are not repeated here |
| Not in step 1 | Name, main focus, your why, typical day |

## 1. The row and the screen

- Me: first row of the second card, "Profile", no helper line. No health information shows on Me.
- Route `/profile`, deep link `tothe100://profile`. Pushed screen, Back, no tab bar, no primary button, no Save button.
- Under the title: "We use these to set fair targets for your age." (`onboarding.profile.note`).

| Card | Row | Value | Opens |
|---|---|---|---|
| 1 | Birth year | "1962" | Number field |
| | Sex | "Female", "Male", "Prefer not to say" | Three answers; a tap saves and closes |
| | Height | "164 cm", "5 ft 5 in" | Number field |
| | Wheelchair | "Yes", "No" | "Do you use a wheelchair?", Yes · No; a tap saves and closes |
| 2 | Weight | The latest weight that still counts | The list of weights (6) |
| | Waist | The latest waist that still counts | The list of waists (6) |
| | Hide my weight numbers | Switch, with the signed helper | Works at once, both ways, no question |
| 3 | Tobacco or nicotine | 7.1 | 7.2 |
| | Alcohol | 7.1 | 7.4 |

**Hide my weight numbers lives here only**, beside the numbers it hides, not in Privacy and data as well.

## 2. States

| State | What shows |
|---|---|
| Nothing added | "—" at the end of the row. Never 0, never a guess, no "add this" |
| Weights hidden | Weight and Waist show "Added {date}" (`pillar.body.bmi.statusHidden`), or "—" |
| Last weight too old to count | "—"; the old one is still in the list |
| Health information off, paused or never answered | Cards 2 and 3 and Wheelchair are left out. Birth year, sex and height stay. No line about it: Privacy and data on Me is the place to turn it on |
| Not saved | The old value stays; "That wasn't saved. Try again." (`common.saveError`) on the screen where it happened, read aloud |
| Offline | Works the same |
| A value from the phone's health app (step 2) | Out of step 1 |

After each change the score and the low-BMI rule for Body ideas are worked out again at once (ruling 3.2). Nothing on Profile says that the score moved.

## 3. Large text (from 150%, checked at 195%)

- The value goes under its label, start-aligned; the arrow stays at the end. The switch stays beside the first line of its label.
- Field and unit stay on one line; the kg / lb choice stacks. The Save button scrolls with the page.
- Windows scroll inside themselves. Both buttons stay reachable, stacked.

## 4. Screen reader

| Element | Reads |
|---|---|
| Row | "Birth year, 1962, button" |
| Row with "—" | "Weight, not added yet, button" (`profile.rowEmptyA11y`) |
| Row, weights hidden | "Weight, added 15 November, button". Never the number |
| Switch | "Hide my weight numbers, off, switch", with the helper as its hint |
| Field | "Your weight, in kilograms, text field"; with weights hidden the typed digits are not spoken |
| Window | Title, text, buttons. Focus starts on the title and returns to the row or the Save button that opened it |
| Delete in a list | "Delete 172 kg, Monday 14 December, button"; hidden: "Delete weight from Monday 14 December, button" |
| After a delete | "Weight deleted." and focus goes to the title |

Order: Back, title, note, cards from the top.

## 5. Entry screens

One question, one field, primary "Save", Back saves nothing.

- **Number field, not a stepper**, for birth year, height and weight: from 1965 to 1940 a stepper needs 25 taps. **Setup changes to the same fields and limits** (ruling 3.1).
- The field shows the saved value. A weight field starts empty: it is always a new weight, dated today.
- "Clear" (`common.clear`), a text link under the field, only for birth year and height and only when one is saved. It clears at once and closes; the row shows "—".
- Save with an empty field: nothing is saved; "Enter a number first." (`profile.needValue`), read aloud.
- **Order of the check on Save:** refused (line under the field, field keeps the number) → "Are you 18 or older?" → "Is this right?" → saved, and the screen closes.
- **"Is this right?"**: primary "Yes, save it", outline "Change it". "Change it", the system back and a tap outside all go back to the field with the number still there. Saving the same number again asks again.
- With weights hidden: dots while typing, the signed text without the number, then "Saved".
- **"Are you 18 or older?"**: "Yes" and "No" have the same outline style, so neither is suggested. "No" shows the signed line under the field and saves nothing.

One check in the code serves setup, Profile, `/add/weight`, `/add/height`, `/add/waist` and the weekly review. The limits for a waist are not in the ruling (question 6 in texts.md).

## 6. Weights and waists

Weight opens a list, newest first, with primary **"Add weight"** (`/add/weight`). With nothing in it: "Not added yet" (`pillar.detail.notAddedYet`) and the same button.

- Row: number, date under it, text link "Delete". The one from setup says "From setup". Weights hidden: the date only.
- No change since last time, no arrow, no chart, no colour (ruling 3.5).
- **Delete window:** title "Delete this weight?"; the weight and its date on one line, so the person sees which one goes (hidden: the date only); the signed text; **primary "Keep it", then outline "Delete"**, as in Health numbers. Ruling 3.5 lists the buttons the other way round, so this order is question 5 in texts.md.
- After: "Weight deleted." (signed). If it fails: the signed line in the window, and the window stays open.
- Waist: the same screen with "waist measurement" and "Add waist measurement".

## 7. Tobacco and alcohol (proposal for Dr. Fatima)

### 7.1 Values on the rows

| Answer | Row shows |
|---|---|
| Not answered | "—" |
| Tobacco: never / used to / yes | "Never" / "I used to" / "Yes" |
| A quit plan is running | "Quit plan" (`home.areas.quitPlan`). Not the day: Profile is not a place to count |
| Alcohol | "Yes" / "No or rarely" |

### 7.2 Tobacco, no quit plan running

- The setup question with its follow-ups, "Why we ask" and "Does anyone smoke inside your home?", as in `/add/tobacco`. No quit plan offer: Smoke-free has "Start a quit plan".
- The saved answers are filled in. Primary "Save". Back changes nothing.
- "Yes" needs at least one product, "I used to" needs a time. Otherwise: "Choose an answer for each question first." (`profile.tobacco.needAnswer`) and nothing is saved. Without a product the app would guess between smoking and vaping.
- After Save: back to Profile. No message about the change, no praise, no "are you sure", in either direction.

| From → to | What happens |
|---|---|
| Anything → Yes | Smoke-free shows "Start a quit plan". An older, finished quit date is removed. Smoke-free days already answered stay in the history |
| Yes → I used to | Counts as quit, with the time the person chose |
| Anything → Never | Counts as never |
| Same answer saved again | A fresh answer: the 13-month question starts again from today |

This week's focus stays until the week ends, with no message, as for alcohol (ruling of 23 Dec, 2).

### 7.3 Tobacco while a quit plan is running

**A change here never stops, moves or restarts the plan.** Only the plan's own "Stop the quit plan" ends it.

- "Do you use tobacco or nicotine?" is **not shown**. In its place: "Your quit plan is running. Changes here don't stop it." (`profile.tobacco.planRunning`) and the link "Open your quit plan" (`pillar.smokeFree.openQuit`).
- Below: "What do you use?", "About how many a day?" and "Does anyone smoke inside your home?", filled in. At least one product stays chosen. Primary "Save".
- Kept: the quit date, the day number, all smoke-free days and slips, the reminders.
- **Vape only → any tobacco:** the plan carries on with the smoker words and the smoker points (vape ruling 2.3).
- **Any tobacco → vape only:** the plan carries on with the vaper words and points.
- Someone who wants "I used to" or "Never" opens the plan and stops it there; its question "Are you smoke-free now?" already covers this.

**This differs from architecture 6.3**, where a change in Me removes the quit date, and from the note there that the question in Me replaces the plan too. If Dr. Fatima agrees, Hirao changes both: with status `quitting`, only products, amount and home change, and `answered_on` moves.

### 7.4 Alcohol

- "Do you drink alcohol?" with "Why we ask". Yes · No or rarely, the saved one ticked. A tap saves and closes. No follow-up, never why.
- **To Yes:** the Alcohol card is in the check-in from the next time it opens. The area fills in from the answers; until then it is "—", in "Filling in over time".
- **To No or rarely:** no Alcohol card from the next time the check-in opens. Drinks already answered stay saved. The alcohol ideas stop at once.
- The safety note follows ruling 2 of 23 Dec: it looks at logged drinks, so changing the answer never removes it. The answer screen itself shows no note.
- An alcohol focus already chosen finishes its week.

### 7.5 Both

- An answer can be changed but not cleared on its own. "Delete my health information" removes them.
- With no answer yet, the row opens the same screen with nothing ticked.

## 8. Test IDs

Me row `tabs.me.profile`. Screen `me.profile`, `me.profile.back`, rows `me.profile.birthYear`, `.sex`, `.height`, `.wheelchair`, `.weight`, `.waist`, `.hideWeight`, `.tobacco`, `.alcohol`. Entry `profile.edit.<field>`, `.field`, `.save`, `.clear`, `.error`. Check `valueCheck.window`, `.confirm`, `.change`; age `ageCheck.window`, `.yes`, `.no`. List `me.weights`, `me.weights.add`, `me.weights.row<n>.delete`; window `me.weights.delete`, `.keep`, `.confirm`. Tobacco `me.tobacco`, `.save`, `.openPlan`; alcohol `me.alcohol.answer.yes`, `.noOrRarely`.

## 9. Tests (Malik)

1. Each limit in ruling 3.1, one value on each side of it, in kg, lb, cm and ft and in, in setup and in Profile: same result.
2. Last weight 72 kg today: 172 asks, 85 doesn't. A last weight from 100 days ago: 172 doesn't ask.
3. "Change it": the field still has 172. Change to 72: saved, no question.
4. Turning 18 this year: the age question; "No": the line, nothing stored, not in the export.
5. Hide on: no weight or waist number in Profile, the lists, both windows, `/add/*`, the review, Body, or anything VoiceOver says.
6. Delete the newest weight: the score uses the one before. Delete the last one: Body is "—", never 0. Gone from the second phone and a new export.
7. Clear the height: the row is "—" and Body asks for a height.
8. Quit plan on day 12, vape only, add cigarettes: still day 12, same quit date, smoker words. No status question on the screen.
9. No plan, "I used to" → "Yes" → Save: Smoke-free shows "Start a quit plan".
10. Alcohol Yes → No or rarely with drinks on 6 of the last 7 days: no card, no ideas, the note still on the Alcohol page.
11. Health information off: only birth year, sex and height show.
12. 195% text, 390 x 844 and 360 x 800, three languages, light and dark: nothing cut, both window buttons reachable.

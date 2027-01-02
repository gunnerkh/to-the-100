# Profile

| | |
|---|---|
| Status | **1.0 for build**, 26 Dec 2026 (Halimat), with Hirao's review and Dr. Fatima's second round. Texts: [texts.md](step1-2026-12-26/texts.md), signed except one line (7.4). The score rule for the Alcohol row is in the app (RF-211, 7.4). **Built (1e-2, 27 Dec 2026):** weights and waists, "Hide my weight numbers", Alcohol and Tobacco; walked through on the iPhone simulator, not on a real phone |
| Drawings | [screens-2.html](step1-2026-12-26/screens-2.html) 6, 8, 9 and 10 |
| Rules | [Dr. Fatima's step 1 rulings, 3 and 5](../compliance/step1-rulings-2026-12-26.md#3-profile). The limits and signed words are there and are not repeated here |
| Not in step 1 | Name, main focus, your why, typical day |

## 1. The row and the screen

- Me: first row of the second card, "Profile", no helper line. **In Azerbaijani the row and the title say "Şəxsi məlumatlar"** ("Personal details"), because the Me tab is already "Profil". No health information shows on Me.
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

**Hide my weight numbers lives here only**, beside the numbers it hides, not in Privacy and data as well. It doesn't turn meal photos off (ruling 5.2).

## 2. States

| State | What shows |
|---|---|
| Answers not read yet | A small spinner, no rows. If they can't be read: setup's own page with "Try again" (`onboarding.storageError.title`) |
| Nothing added | "—" at the end of the row. Never 0, never a guess, no "add this" |
| Weights shown | The number with its unit, no date: "72 kg" |
| Weights hidden | Weight and Waist show **"Added {date}"** (`pillar.body.bmi.statusHidden`, one key for both, signed), for example "Added 15 November", with the year when it isn't this year. The latest weight is the one from setup and it isn't copied to the account yet (6): **"From setup"** (`profile.weights.fromSetup`). From the phone's health app (step 2): the date alone. None: "—" |
| Last weight too old to count | "—"; the old one is still in the list |
| Health information off, paused or never answered | Cards 2 and 3 and Wheelchair are left out. Birth year, sex and height stay. No line about it: Privacy and data on Me is the place to turn it on |
| Not saved | The old value stays; "That wasn't saved. Try again." (`common.saveError`) on the screen where it happened, read aloud |
| Offline | Works the same |
| The latest weight is from the phone's health app (2i) | The number; hidden: the date alone (6.1) |

After each change the score and the low-BMI rule for Body ideas are worked out again at once (ruling 3.2). Nothing on Profile says that the score moved.

## 3. Large text (from 150%, checked at 195%)

- **At every text size:** when label and value don't fit on one line with 12 pt between them, the value goes under its label, start-aligned, and may wrap there. Only that row changes. Label and value are never cut or squeezed into two narrow columns. The Azerbaijani Alcohol row ("Spirtli içkilər", "Xeyr və ya nadirən") does this at 100% on narrow phones; on an iPhone 17 it fits (picture, 27 Dec).
- From 150% the value goes under its label in every row; the arrow stays at the end, in the middle of the row's height. The switch stays beside the first line of its label.
- Field and unit stay on one line; the kg / lb choice stacks. The Save button scrolls with the page.
- Windows scroll inside themselves. Both buttons stay reachable, stacked.

## 4. Screen reader

| Element | Reads |
|---|---|
| Row | "Birth year, 1962, button" |
| Row with "—" | "Weight, not added yet, button" (`profile.rowEmptyA11y`) |
| Row, weights hidden | "Weight, added 15 November, button". Never the number |
| Switch | "Hide my weight numbers, off, switch", with the helper as its hint |
| Field | "Your weight, kilograms, text field"; with weights hidden the typed digits are not spoken |
| Window | Title, text, buttons. Focus starts on the title and returns to the row or the Save button that opened it |
| Delete in a list | "Delete 172 kg, Monday 14 December, button"; hidden: "Delete weight from Monday 14 December, button". From setup: "Delete 73 kg, from setup"; hidden: "Delete weight from setup" |
| After a delete | "Weight deleted." and focus goes to the title |

Order: Back, title, note, cards from the top.

## 5. Entry screens

One question, one field, primary "Save", Back saves nothing.

**Leaving the app with a number typed:** only "Save" saves, here and in Areas to add. Coming back, the number is still in the field. If the phone closed the app in between, it is gone and the earlier saved number stays, without a message. The screens that save as the person goes (setup, weekly review, check-in) save it when the app is left, if it needs no question.

- **Number field, not a stepper**, for birth year, height and weight: from 1965 to 1940 a stepper needs 25 taps. **Setup changes to the same fields and limits** (ruling 3.1).
- The field shows the saved value. A weight field starts empty: it is always a new weight, dated today.
- "Clear" (`common.clear`), a text link under the field, only for birth year and height and only when one is saved. It clears at once and closes; the row shows "—".
- Save with an empty field: nothing is saved; "Enter a number first." (`profile.needValue`), read aloud.
- **Order of the check on Save:** refused (line under the field, field keeps the number) → "Are you 18 or older?" → "Is this right?" → saved, and the screen closes.
- **"Is this right?"**: primary "Yes, save it", outline "Change it". "Change it" and the system back go back to the field with the number still there. A tap outside does nothing, as in our other windows. Saving the same number again asks again.
- With weights hidden: dots while typing, the signed text without the number, then "Saved".
- **"Are you 18 or older?"**: "Yes" and "No" have the same outline style, so neither is suggested. "No" shows the signed line under the field and saves nothing.

One check in the code serves setup, Profile, `/add/weight`, `/add/height`, `/add/waist` and the weekly review. A waist asks "Is this right?" under 50 and over 180 cm, and is refused under 30 and over 250 cm (ruling 3.1).

**Units:** the first number fields (1a) are in kg and cm only, with no unit choice. lb and ft come with Profile (1e): [Language and units 1](language-and-units.md#1-where-each-choice-appears).

### 5.1 Setup: several fields on one page (1e)

**Order on the page, as today:** birth year, sex, height, weight, "Hide my weight numbers", wheelchair, then "Looks right". Every field may stay empty.

**Saving**

| What | When it is checked and saved |
|---|---|
| Sex, hide weight, wheelchair | At each tap, as today |
| Birth year, height, weight | Not at each digit ("1" and "19" are not years). **When the person leaves the field**, a number that needs no question is saved at once. An emptied field is saved as empty |
| A number that is refused or needs a question | Not saved on leaving the field, and nothing appears yet: no line or window interrupts someone on the way to the next field. An earlier saved number stays saved until then |
| "Looks right" | Checks what is still open, in the order below. The next page opens only when nothing is open |

**Order after "Looks right"**

1. **Refused numbers first, all together:** each line under its own field. Focus goes to the first one. No window opens while a number is refused.
2. **"Are you 18 or older?"**, if the birth year needs it. "Yes" saves the year. "No" shows the signed line under the birth year, saves no year, and stops there.
3. **"Is this right?"**, one window at a time, from the top: birth year, height, weight. "Yes, save it" saves that number and goes on to the next. "Change it" closes the window, stops there and puts the focus in that field.
4. The next page.

- A number confirmed with "Yes" isn't asked about again on this page unless it changes.
- After "No", the year stays in the field. "Looks right" asks again; with the field emptied the person can go on, as with every empty field (how adults are checked is still open, ruling 3.2).
- **Back, or leaving the app:** both count as leaving the field, so a number that needs no question is saved. One that is refused or needs a question isn't. It is still there if the person comes back to the open app, and gone without a message after Back or when the phone has closed the app.
- **Skip** clears the page, as today.
- Setup has no earlier weight, so the "more than a quarter" case can't happen there.
- **Not saved:** setup's own line, "Your last answer wasn't saved. Try again.", as today.

## 6. Weights and waists

Weight opens a list, newest first, with primary **"Add weight"** (`/add/weight`). With nothing in it: "Not added yet" (`pillar.detail.notAddedYet`) and the same button.

- Row: number, date under it, text link "Delete". One from setup that isn't copied to the account yet says "From setup" (below). Weights hidden: the date only.
- No change since last time, no arrow, no chart, no colour (ruling 3.5).
- **Delete window:** title "Delete this weight?"; the weight and its date on one line, so the person sees which one goes (hidden: the date only; not copied yet: "From setup" in place of the date); the signed text; **primary "Keep it", then outline "Delete"**, as in Health numbers (ruling 3.5).
- After: "Weight deleted." (signed), above "Add weight" and never over it; from 150% text, where the button scrolls, above the phone's own bar (Halimat, 27 Dec 2026). If it fails: the signed line in the window, and the window stays open.
- **A weight from the phone's health app** (step 2, built 28 Dec 2026; [ruling 5 of 27 Dec](../compliance/rulings-2026-12-27.md#5-a-weight-from-the-health-app-that-counts-for-90-days), which replaces "You can delete it there"): only the latest one is kept, so usually one row is like this. For a short time an older one can stand next to it (ruling 5, condition 2): then both rows show the text, each with its own "Delete". [Pictures 9 and 10](step2-2026-12-27/connected-2.html). Both texts are signed, for both phones. They never name the health app, because after a change of phone the name could be wrong.
  - **Row:** number, date and "Delete" as in the others (hidden: the date only). Under them, **inside the same row** and over its full width, secondary text: **"This weight comes from another health app. If you delete it there, it may stay here. You can delete it here too."** (`profile.weights.fromHealthApp`). In the row and not under the list, because "this weight" would be unclear with several weights. No icon or colour. It also shows with weights hidden.
  - **Window:** the title and the line with weight and date as above, then one text in place of the usual one: **"This deletes the weight in this app, on all your phones. It isn't deleted from the health app it came from. The app won't copy a weight from that day again, but you can type one. Your score will be worked out again without the deleted weight."** (`profile.weights.deleteBodyHealthApp`). The score sentence isn't there twice.
  - **Screen reader:** number, date and this text are one element, read before "Delete".
  - **Deleted here:** no weight from the health app for that day is copied again, a corrected one included. A typed one for that day stays possible, and other days still arrive.
  - **Deleted in the health app:** when the app can tell (ruling 5, condition 4), the row goes by itself, without a message. Otherwise it stays, as the text says.
  - The rest is in 6.1.
- Waist: the same screen with "waist measurement" and "Add waist measurement".
- **The weight from setup** (27 Dec 2026, corrects the first version: it is no longer only on the phone where it was typed). With the health agreement it is copied to the account once, as a weight dated the day setup was finished ([setup answers, 6](../architecture/rf210-answers-sync.md#6-texts)).
  - **Copied:** it is a weight like the others. It shows its date, the same on every phone. Nothing in the data says it came from setup, and nothing has to.
  - **Not copied yet** (for example no sync since setup): "From setup", in the place its date gives it in the list. This is the case the label in [ruling 3.5](../compliance/step1-rulings-2026-12-26.md#3-profile) is for.
  - The same weight never shows twice, also not in the moment of the copy.
  - **Deleted before the copy, it is never copied afterwards**, also when the copy is running at that moment or the agreement is given again. Deleted after it, it goes from the account, also from a screen that still said "From setup".
  - Deleting another weight leaves it alone.
- **Two phones:** every weight and waist in the account, the one from setup too, is deleted on the person's other phones. The app says nothing about other phones.

### 6.1 A weight from the health app: order, other places, large text (2i, 28 Dec 2026)

Pictures: [weights.html](step2-2026-12-27/weights.html). No new component and no new text.

| What | Rule |
|---|---|
| Order | By date with all the others, newest first. **Same day: the typed one first** (or the one from setup), then the one from the health app, because the typed one counts in the score. Both rows stay |
| Number | As the others: in the person's unit, at most one decimal |
| Profile, row "Weight" | The first in this order that still counts, whatever its source: "72.4 kg". Where it came from is said in the list only |
| The same row, weights hidden | From the health app: **the date alone**, "27 December", with the year when it isn't this one. Not "Added": the person didn't add it. Typed: "Added {date}", as before |
| Older than 90 days | The Profile row shows "—" if no other weight counts. The weight stays in the list with its text and "Delete" (ruling 5, condition 7) |
| Body page | "Weight and height" is measured, as with a typed weight. Its status line ([area detail 9.8](pillar-detail.md#98-body-body-6), built 1 Jan 2027, RF-296) shows the same weight as the Profile row with its date: "73.1 kg · 27 December". Never "added" for this weight. Weights hidden: the date alone |
| Body page, "From your answers" | **Left out when the weight that counts is from the health app:** it isn't an answer, and the app doesn't know which app it came from. So no "From Apple Health" either |
| The older one goes by itself | When its number is emptied (ruling 5, condition 2) its row disappears, without a message |
| Focus when any row goes without a window (also a typed one, after a sync) | **The app doesn't move the screen reader's focus:** if it was on that row, the phone itself puts it on something nearby. A jump to the title would interrupt someone who is reading another row (Halimat, 28 Dec 2026) |
| Its window is open at that moment | The window stays. "Delete" then ends as usual, with "Weight deleted.", never with an error |
| Two of them, the newer deleted | The older one is the latest now, in Profile and in the score, if it still counts |
| The last weight deleted | "Weight deleted.", the focus on the title, "Not added yet" and "Add weight". Profile: "—". Body: without a waist "—", never 0; with one, it counts from the waist alone. A weight from another day can still arrive from the health app and then shows here, without a message |

**Screen reader**

| Element | Reads |
|---|---|
| Row | "72.4 kg, Sunday 27 December. This weight comes from another health app. If you delete it there, it may stay here. You can delete it here too." Hidden: from the date on |
| Delete | The labels of section 4, unchanged: "Delete 72.4 kg, Sunday 27 December, button"; hidden: "Delete weight from Sunday 27 December, button" |
| Profile row, hidden | "Weight, 27 December, button" |

On the screen the text stands under "Delete", but it is heard before it, so the person knows about the health app before the button.

**Very large text (from 150%):** one column in each row: number, date, the text, then "Delete" at the start of the line, so here too it comes after what it is about. The window scrolls inside itself, with "Keep it" and "Delete" stacked below the text; nothing is shortened.

**Small touches** (Halimat, 28 Dec 2026, after the simulator pictures; built the same day, not yet seen on a simulator): in Japanese the weekday stays in one piece (「土曜日」, not 「土 / 曜日」), in the row and in the window, for drawing only. From 150% text there are 4 pt between the date and the text, as at the normal size.

## 7. Tobacco and alcohol (approved by Dr. Fatima, ruling 5)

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
- With no answer yet the same screen opens with nothing ticked.
- After Save: back to Profile. No message about the change, no praise, no "are you sure", in either direction.

| From → to | What happens |
|---|---|
| Anything → Yes, or other products | Smoke-free shows "Start a quit plan". An older, finished quit date is removed. Smoke-free days already answered stay in the history |
| Yes → I used to | Counts as quit, with the time the person chose |
| Anything → Never | Counts as never |
| Same answer saved again | **Nothing changes**, dates included. Two exceptions: an answer given 13 months ago or longer counts as answered today, also when the same time is chosen again, and so does one with a date in the future (the phone's clock was ahead). A new number a day or a new home answer is saved, and the dates stay |

**An answer that is too old to count (Halimat, 1 Jan 2027; RF-285).** "Never" and "I used to" count for 13 months ([scoring spec 5](../scoring/scoring-spec.md)).

- "Add" on Home, on the list and on the Smoke-free page opens this same page, at `/add/tobacco`. Save and Back return to where the person came from.
- "I used to" and the home answer stay ticked. **"When did you stop?" starts empty** for "Less than 1 year ago", "1 to 5 years ago" and "5 to 15 years ago", also when the page is opened from Profile: the next one may be right by now. Save without a time says "Choose an answer for each question first."
- "More than 15 years ago", and the answer worked out from an exact quit date, stay filled in.
- "Yes" doesn't get too old. The Smoke-free page always has "Change answer" under the tobacco line, whatever the answer; it opens this page.

**After a finished quit plan the exact quit date is kept.** "I used to" is ticked, and "When did you stop?" shows the answer that fits the quit date, for example "Less than 1 year ago".

- Saved with the same answers: the quit date stays, never replaced by the rough answer. This is also true in the exception above.
- Only "Does anyone smoke inside your home?" changed: only that is saved.
- Another time chosen: that is a new answer, and it wins (ruling 5.1). It replaces the quit date.

This week's focus stays until the week ends, with no message, as for alcohol (ruling of 23 Dec, 2).

### 7.3 Tobacco while a quit plan is running

**A change here never stops, moves or restarts the plan.** Only the plan's own "Stop the quit plan" ends it.

- Title: "Tobacco or nicotine" (`profile.tobacco.row`), the name of the row that was tapped.
- "Do you use tobacco or nicotine?" is **not shown**. In its place: "Your quit plan is running. Changes here don't stop it." (`profile.tobacco.planRunning`) and the link "Open your quit plan" (`pillar.smokeFree.openQuit`).
- Below it, in this order, filled in:
  1. **"What are you quitting?"** (`profile.tobacco.quitting`), the products, before and after the quit date. At least one stays chosen.
  2. **From the day after the quit date**, always, not as a reaction to an answer: "If you've started using something new since your quit date, you can choose a new date in your quit plan." (`profile.tobacco.newDate`), secondary text.
  3. "About how many a day?", **only up to and including the quit date**. Later the saved number stays as it is.
  4. "Does anyone smoke inside your home?"
- Primary "Save".
- Kept: the quit date, the day number, all smoke-free days and slips, past scores (yesterday's too: the change counts from today, [scoring spec 8](../scoring/scoring-spec.md#8-updates-trends-and-history), RF-219), the reminders.
- **Vape only → any tobacco:** the plan carries on with the smoker words and points. The points can fall the same day.
- **Any tobacco → vape only:** the plan carries on with the vaper words and points. The points can rise. No comment, no praise, nothing that suggests vaping.
- Someone who wants "I used to" or "Never" opens the plan and stops it there; its question "Are you smoke-free now?" already covers this.
- If the 13-month question falls due while a plan runs, it waits until the plan has ended.

**This changes architecture 6.3 (Hirao):** with status `quitting`, only products, amount and home change.

### 7.4 Alcohol

**Changed with step 2 (2f):** "Yes" saves and stays, and three rows stand under it with [our three alcohol questions](alcohol-questions.md#3-changing-and-removing).

- "Do you drink alcohol?" with "Why we ask". Yes · No or rarely, the saved one ticked. "No or rarely" saves and closes. "Yes" saves and stays, with the three rows. Never why.
- **To Yes:** the Alcohol card is in the check-in from the next time it opens. The area fills in from the answers; until then it is "—", in "Filling in over time".
- **To No or rarely:** no Alcohol card from the next time the check-in opens. Drinks already answered stay saved. The alcohol ideas stop at once.
- **The safety note on this screen, and on `/add/alcohol`** (ruling 5.3): with drinks on 6 or 7 of today and the 6 days before, or when the saved answers to our three questions say 6 or 7 days or a heavy day ([when it shows](../compliance/alcohol-questions-2026-12-27.md#2-the-safety-note-wording-unchanged)), the signed note (`focusDetail.alcoholCaution`) stands under the two answers, as plain text. It is there when the screen opens, before any tap, and doesn't change with the answer. Same check as the Alcohol page. Screen reader: after the question and before the answers, so it is heard before the tap.
- The note on the Alcohol page has the same two reasons. "No or rarely" takes away the one from the three answers, because it deletes them. It never takes away the one from logged drinks.
- An alcohol focus already chosen finishes its week.

**Points after "No or rarely" (ruling 5.3; Hirao builds this before the row is merged).** While any of the last 7 days has a drinks answer above 0, Alcohol is worked out from those answers. With fewer than 4 answered days it is not measured, never 0. Full points come once 7 days have passed since the last check-in with drinks.

What the person sees in that time:

| Alcohol is | Shows |
|---|---|
| Measured from the saved answers | The usual level. Next step: "Nothing to change here right now." |
| Not measured | "—" on Home. On the Alcohol page and in "Filling in over time": "This area updates by itself 7 days after your last check-in with drinks." (`pillar.alcohol.updatesItself`, signed). No button and no "of 4 days": there is no drinks question any more, so the page must not ask for one |

### 7.5 Both

- An answer can be changed but not cleared on its own. "Delete my health information" removes them.
- With no answer yet, the row opens the same screen with nothing ticked.
- **Two phones** (27 Dec 2026, corrects the first version): with the health agreement the alcohol answer is in the account, and the newest one shows on every phone ([setup answers](../architecture/rf210-answers-sync.md)). The number a day stays on the phone where it was given: a second phone keeps its own, or shows "—", and nothing in the app may say that it follows the person. The other tobacco answers and the quit plan do sync.

**As built, tobacco (27 Dec 2026, Gunduz).** `ProfileTobaccoEntry.tsx`, with the questions of setup and `/add/tobacco`; what a Save writes is in `tobaccoEdit.ts`.

- The title with a plan running is the row's name, "Tobacco or nicotine" (`profile.tobacco.row`): the page needs a heading for screen readers, and the texts have none for it. **Halimat: please confirm.**
- "At least one stays chosen": the last product can be unticked, so someone can swap one for another, but Save then says "Choose an answer for each question first." and saves nothing.
- Another phone's plan or answer that arrives while the page is open is never replaced: the page shows it. If it arrives in the moment of the tap, nothing is saved and "That wasn't saved. Try again." stands above Save ([architecture 6.3](../architecture/architecture.md#63-quit-plan-storage-finished-plans-and-the-anniversary-end-2-dec-2026-hirao)).
- **1 Jan 2027 (RF-285):** the 13-month limit is in the score (`tobaccoAge.ts`; the rule is `isTobaccoAnswerCurrent` in `core-scoring`).

## 8. Test IDs

**Setup page (1e):** page `onboarding.profile`, `onboarding.profile.continue` ("Looks right"), `onboarding.profile.skip`. For `<field>` = `birthYear`, `height`, `weight`:

| Part | Test ID |
|---|---|
| Label, field, line and unit choice together | `onboarding.profile.<field>.group` |
| Number box; with feet and inches, the feet box | `onboarding.profile.<field>.field` |
| Inches box | `onboarding.profile.height.field.inches` |
| The line under the field | `onboarding.profile.<field>.error` |
| "Saved", weights hidden | `onboarding.profile.weight.saved` |
| Unit choice | `area.add.unit.kg`, `.lb`, `.cm`, `.ftIn` |
| Sex | `onboarding.profile.sex.<answer>` |
| Hide my weight numbers | `onboarding.profile.hideWeight.switch` |
| Wheelchair | `onboarding.profile.wheelchair.yes`, `.no` |

`onboarding.profile.birthYear`, `.height`, `.weight` and `.hideWeight` on their own are text keys, so they can't be test IDs: hence `.group` and `.switch`.

**Profile.** Me row `tabs.me.profile`. Screen `me.profile`, `me.profile.back`, `me.profile.loading` while the answers are read, rows `me.profile.birthYear`, `.sex`, `.height`, `.wheelchair`, `.weight`, `.waist`, `.hideWeight`, `.tobacco`, `.alcohol`. Entry screen `profile.edit.<field>` with `.back` and `.error`; birth year and height also `.field`, `.save`, `.clear`, and `profile.edit.height.field.inches`; sex `profile.edit.sex.answer.female`, `.male`, `.preferNotToSay`; wheelchair `profile.edit.wheelchair.answer.yes`, `.no`. Check `valueCheck.window`, `valueCheck.window.confirm`, `valueCheck.window.change`; age `ageCheck.window`, `ageCheck.window.yes`, `ageCheck.window.no` (`valueCheck.confirm` and `.change` are text keys, and a test ID may never equal one). Switch line `me.profile.hideWeight.error`. List `me.weights`, `.back`, `.empty`, `.add`, `.row<n>`, `.row<n>.delete`, `.row<n>.fromHealthApp` (the text of 6), `.footer`; window `me.weights.delete`, its line `me.weights.delete.detail` and `.delete.error`, buttons `me.weights.keep`, `me.weights.confirm`; waists the same with `me.waists`. Alcohol `me.alcohol`, `.title`, `.back`, `.whyWeAsk`, `.answer.yes`, `.answer.noOrRarely`, `.caution`, `.message`. Tobacco `me.tobacco` with `.back`, `.save`, `.error`, and the IDs of setup's question under it (`.answer.<answer>`, `.stopped.<time>`, `.type.<product>`, `.perDay.increase`, `.smokeAtHome.yes`); with a plan running also `.openPlan` and `.newDate`.

## 9. Tests (Malik)

1. Each limit in ruling 3.1, one value on each side of it, in kg, lb, cm and ft and in, in setup and in Profile: same result.
2. Last weight 72 kg today: 172 asks, 85 doesn't. A last weight from 100 days ago: 172 doesn't ask.
3. "Change it": the field still has 172. Change to 72: saved, no question.
4. Turning 18 this year: the age question; "No": the line, nothing stored, not in the export.
5. Hide on: no weight or waist number in Profile, the lists, both windows, `/add/*`, the review, Body, or anything VoiceOver says.
6. Delete the newest weight: the score uses the one before. Delete the last one: Body is "—", never 0. Gone from a new export, and from the second phone too, the one from setup included. A setup weight deleted before the first sync never appears on a second phone.
7. Clear the height: the row is "—" and Body asks for a height.
8. Quit plan on day 12, vape only, add cigarettes: still day 12, same quit date, smoker words. The screen says "What are you quitting?" and shows the new-date line; no status question and no "how many a day". On the quit date itself: "how many a day" shows, the new-date line doesn't.
9. No plan, "I used to" → "Yes" → Save: Smoke-free shows "Start a quit plan".
10. Alcohol Yes → No or rarely with drinks on 6 of the last 7 days: the note is on the answer screen before the tap; then no card, no ideas, the note still on the Alcohol page, and the points don't jump to 6. Drinks on 5 days: no note on the answer screen. Seven days after the last drink: full points. In between, with fewer than 4 answered days: "—", no button.
11. Health information off: only birth year, sex and height show.
11a. Setup, height 400 cm and a birth year that turns 18 this year, "Looks right": only the height line. Height corrected to 240, "Looks right": the age question, "Yes", then "Is this right?" for the height, then the next page.
11b. Setup, weight 72 typed, then a tap on wheelchair, then the app is closed: 72 is there on reopening. With 250 instead: the field is empty.
11c. Setup, weight 250, "Change it", 72, "Looks right": the next page, no question.
11d. Quit plan finished with an exact date 3 months ago: open Tobacco, "Save": the same date and points. Change only the home answer: the same date. Choose "1 to 5 years ago": the date is gone.
11e. Hide on: meal photos still work.
11h. Health app 72.4 kg yesterday and 72.8 kg four days ago, 73 kg typed in November: three rows in this order, the text in the first two only, Profile "72.4 kg". Delete the first: Profile "72.8 kg", and a new reading of the health app doesn't bring yesterday back.
11i. A typed and a health app weight on the same day: the typed one first, and Profile shows its number.
11j. Hide on, newest weight from the health app: Profile shows the date without "Added"; the list and the window show dates and texts but no number, also for VoiceOver.
11k. Only a health app weight, deleted: "Not added yet", Profile "—", Body "—" without a waist. With the weight still there: no "From your answers" on the Body page.
12. 195% text, 390 x 844 and 360 x 800, three languages, light and dark: nothing cut, both window buttons reachable.

## 10. Details found in the health app (2a)

Halimat, 2 Jan 2027. **Not built yet. The founder approved the pictures on 2 Jan 2027 (decision 105):** [profile-from-health.html](wireframes/profile-from-health.html). The app reads height, and on iPhone also birth year, sex and wheelchair use. It asks before it saves each one ([ruling 3 of 27 Dec](../compliance/rulings-2026-12-27.md#3-workouts-weight-and-height-2a)). Weight isn't here: it has its own rules (6).

**Where and when (recommended):** a card in Profile, above the first card, each time the person opens Profile while a found detail has no answer yet. Nowhere else: no page that opens by itself, no notification, no mark on Me, nothing in the check-in. Profile is where these details stand, and nobody has to answer.

**The card**

- Title, then one secondary line: where it was found, and that no answer is needed.
- One part for each detail, in the order of the rows: birth year, sex, height, wheelchair. Name, value, and two equal outline buttons, "Save" and "Don't save". Nothing is picked, and there is no "Save all".
- "Don't save" and not "No": beside "Wheelchair, Yes" a "No" could be read as the answer.

| Case | What shows |
|---|---|
| One or several found, nothing in the profile | One part for each |
| Different from the profile | The part also says what is in the profile now. Only "Save" replaces it |
| The same as the profile, compared as shown ("164 cm") | Nothing |
| Sex is "Prefer not to say" in the profile | Nothing: that is an answer, and it stays |
| Wheelchair, not answered in the app | Found "Yes": the signed text about Activity (`pillar.activity.wheelchair.notMeasured`) stands above the buttons. Found "No": `profile.fromHealth.wheelchairNo`, not `pillar.activity.wheelchair.line` (Dr. Fatima, below) |
| Wheelchair, answered in the app | Nothing, also when the health app says something else. The person's own answer isn't questioned |
| Nothing found, not allowed, or the reading failed | No card and no message |
| A height outside our limits, or a birth year we would refuse | Nothing |
| Health information off, paused, or the agreement has to be asked again | No card. Nothing is read |

**After a tap**

- **"Save"** saves the detail as if the person had typed it, with the same checks (5): "Are you 18 or older?" and "Is this right?" can follow. The row below and the score change at once; past days stay. After wheelchair "Yes", Activity shows [area detail 4.5](pillar-detail.md#45-activity-and-the-wheelchair-question). Profile doesn't say that the score moved.
- "Saved" or "Not saved" takes the place of the two buttons until the page is closed, so nothing moves under the finger. It stands in the middle of their space, at every text size, also when the note above it goes. Then the part is gone. If saving fails: "That wasn't saved. Try again." (`common.saveError`), and the buttons stay.
- **Each detail is asked about once on a phone** (changed by Dr. Fatima). After "Save" or "Don't save" it never comes back, also not with a new value in the health app or when the person changes the row later. The row itself can always be changed.
- The card never appears or grows while Profile is open. What is found later shows the next time.
- **What the phone remembers** (changed by Dr. Fatima): one mark for each detail, "answered". **No value, and not whether it was "Save" or "Don't save".** On this phone only, never in the account. "Delete my health information" removes all four marks. Birth year, sex and height may then be asked about once more if health information is on; wheelchair use is never read again after that. A new phone may ask once more. Approved by Hirao, with decision 7 below.

**Setup** isn't changed by this. **Wheelchair found but not answered:** the Activity page keeps its own question and never shows what the health app says.

**Large text and screen reader**

- From 150% the two buttons stand under each other at full width. Everything wraps and the page scrolls.
- Order: Back, title, note, the card, then the rows. The card's title is a heading. Each part is one element: "Height, 168 cm. In your profile now: 164 cm. Saving replaces it." For wheelchair, the text about Activity is part of the element, so it is heard before the buttons. Then its buttons: "Save: Height, 168 cm, button" and "Don't save: Height, 168 cm, button".
- "Saved" or "Not saved" is announced, and focus goes to that word. The card isn't announced by itself when Profile opens.

**Texts**

| Key | English | State |
|---|---|---|
| `connectedData.found` | Found in {healthApp}. | Signed, in the app |
| `common.save`, `common.saved` | Save / Saved | In the app |
| `profile.fromHealth.title` | Save in your profile? | Signed, 2 Jan 2027 |
| `profile.fromHealth.optional` | You don't have to answer. | Signed, 2 Jan 2027 |
| `profile.fromHealth.replaces` | In your profile now: {value}. Saving replaces it. | Signed, 2 Jan 2027 |
| `profile.fromHealth.dontSave` | Don't save | Signed, 2 Jan 2027 |
| `profile.fromHealth.notSaved` | Not saved | Signed, 2 Jan 2027. Only after "Don't save", never for an error |
| `profile.fromHealth.buttonA11y` | {action}: {item}, {value} | Signed, 2 Jan 2027. Screen reader only |
| `profile.fromHealth.wheelchairNo` | Activity isn't counted until this is saved in your profile. | **New, signed by Dr. Fatima, 2 Jan 2027.** Only with a found "No" |

Azerbaijani and Japanese: [batch 41](../localisation/native-review-batch-41.md).

**Dr. Fatima's decisions, 2 January 2027** (for team builds; not legal or medical advice)

1. **Texts:** signed as in the table.
2. **Wheelchair:** confirmed. Asked only while it isn't answered in the app. The person's own answer is never questioned, also not when the health app says something else. The text about Activity stands above the buttons.
   - Found "Yes": `pillar.activity.wheelchair.notMeasured` is right here.
   - Found "No": `pillar.activity.wheelchair.line` is wrong here. It says Activity isn't counted "until this question is answered", but after "Don't save" it still isn't counted. So the card has its own sentence.
3. **Sex:** "Prefer not to say" is an answer and is left alone. "Other" or "not set" in Apple Health shows nothing and is never changed into another answer (the reader already does this).
4. **Only a mark, no value.** We promise to save these details only if the person accepts them ([ruling 3 of 27 Dec](../compliance/rulings-2026-12-27.md#3-workouts-weight-and-height-2a)). Remembering the value after "Don't save" would break that, also as a code made from the value, because a birth year or a yes or no is easy to guess from it. The price is small: a new value in the health app isn't asked about, and the person can change the row.
5. **The marks are removed** by "Delete my health information", "Delete my account", signing out, switching the account and deleting the app. Turning health information off keeps them. They aren't in the export, like the app's other technical marks **(counsel: may they be left out?)**.
6. **Row for the data list** (compliance 3.4), in the pull request that builds this:

> | For birth year, sex, height and wheelchair use found in the health app: a mark that the person answered the card in Profile. No value, and not which answer. Treated as health data | The person's tap | Phone only (encrypted database) | No. Never sent | Until the person deletes their health information or account, signs out, switches the account, or deletes the app. Not in the export **(counsel: may it be left out?)** |

7. **Order of saving** (from Hirao, accepted):
   - **Signed in:** the card waits until the first full download from the account has finished. Otherwise it could ask about something the person has already answered. Until then there is no card and no message.
   - **"Save"** writes the value and its mark together, both or neither, and only after "Are you 18 or older?" and "Is this right?". If the person leaves one of these questions, answers "No" to the age question or taps "Change it", nothing is saved and there is no mark.
   - **A late tap after "Delete my health information"**, also one made on another phone, saves neither the value nor the mark, and the card never says "Saved". The same for "Don't save": no mark.
   - Tests: each of these, and a failed save leaves no mark.

**Test IDs:** `me.profile.fromHealth`, `.item.<field>`, `.item.<field>.save`, `.item.<field>.dontSave`, `.item.<field>.result`.

**Tests (Malik):** each row of the table. "Don't save", close, open and restart: not asked again, also not with another value in the health app, and the refused value is nowhere in the phone's storage. "Delete my health information": all four marks are gone. "Save", then the row changed by hand: not asked again. No tap: profile, score and export unchanged. Wheelchair "Yes" saved: Activity "Not measured", never 0. English, Azerbaijani and Japanese at 200% on 360 x 800, light and dark.

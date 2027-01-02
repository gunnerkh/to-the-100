# Snap or say: the confirm screen

| | |
|---|---|
| Status | Draft 0.5, 30 Nov 2026 (Kataoka): section 15 matches decision 44 and Dr. Fatima's [consent ruling](../compliance/consent-ruling-2026-11-30.md): health-data consent first, then AI consent (15.1); test versions `0.1-{lang}`, agreement line in the sticky footer, Azerbaijan checkbox, health-off cascade (15.2); test 12 rewritten as 12a-12h (15.7). Draft 0.4, 30 Nov 2026: founder decision 40 applied (user-facing count wording is "AI logs", never "AI reads": section 6 limit sheet and 15.2 "How long"). Section 15 (AI reading consent: when, exact text, versioning, "No", withdrawal, AZ/JA drafts) added by Dr. Fatima. Draft 0.3, 29 Nov 2026 (Halimat; Kataoka's team decisions in section 14 change section 6: a discarded result now counts; Free ceiling of 6 in 24 hours, midnight rule, 35-day retention; founder decision 36 adds the Plus fair-use cap of 30 a day; 30 Nov: founder decisions 37 and 39 add the paid 60-in-24-hours ceiling, no reset on upgrade and the "up to 30" limit-sheet wording). Replaces the confirm sheet part of [daily check-in: Snap or say](daily-check-in.md#11-snap-or-say) |
| Goal | The user checks what the AI read, fixes it in a tap or two, and saves. Nothing is saved until they say it looks right |
| Related | [PRD F3, F4, F14](../product/prd.md), [scoring spec 6.2 and 6.8](../scoring/scoring-spec.md), [AI labelling guide](../ai/labelling-guide.md), [glossary 7 and 8](../process/glossary.md#7-logging-and-ai), [paywall 3.1](paywall.md#31-limit-sheet-ai-limit-reached), [permissions](permissions.md), [Need help](need-help.md), [wireframes](wireframes/snap-confirm.html) |
| Sign-off needed | Kataoka (scope, open questions 1-4), Seima (all new strings), Dr. Fatima (drinks, section 5; open question 5; AI consent, section 15, written by her), counsel (section 15 items marked verify), Gunduz (AI output fields, section 9), Sulaman (build), Malik (test cases, section 11) |

## 1. Rules this screen never breaks

1. **Nothing is saved until the user taps "Looks right".** Closing, swiping down, Android back, a phone call or the app being closed all discard the result. No partial save.
2. **The AI label is always first:** "AI read this. Check it looks right." ([glossary G48](../process/glossary.md#7-logging-and-ai)). Never the old "Please check" wording.
3. **One primary button**, "Looks right" (G50).
4. **No red, no amber, no warnings.** An item the AI isn't sure about is marked with a dashed border and the words "Not sure", never with colour alone.
5. **No calories, no portion sizes, no nutrition advice, no praise or blame** for what was eaten. Food items show only which food groups they count as. Drinks show their size and drink count, because the Alcohol area needs it ([scoring spec 6.8](../scoring/scoring-spec.md#68-alcohol-6)).
6. **Never a mood from the voice**, and nothing about the person in the photo.
7. **The photo is never kept. The app never records audio. Your phone's own dictation turns speech into text** (Dr. Fatima's wording; confirmed by Hirao, 6 Dec 2026), and only that text is sent. Never say that no audio leaves the phone: Apple's or Google's dictation may run on their servers. The photo is deleted on the server right after reading. The phone keeps the photo in memory only for the thumbnail, never in the gallery or the database, and drops it when the screen closes.

## 2. Flow

```
Home "Snap or say a meal"  ─┐
Check-in Food card button  ─┼─▶ Snap or say screen ─▶ checks (2.1) ─▶ capture ─▶ Reading… ─▶ Confirm screen ─▶ Looks right ─▶ saved, back to where they came from
Drinks card microphone     ─┘                                                       │
                                                                                    └▶ error or "no food found" (7)
```

### 2.1 Checks before capture, in this order

| # | Check | If it fails |
|---|---|---|
| 1 | Health-data consent given, then AI consent given at the current major version ([section 15](#15-ai-reading-consent-dr-fatima-30-nov-2026); [compliance 3.3](../compliance/compliance.md#33-consent-matrix); decision 44) | Health-data consent screen first if it is missing (15.1); declining it returns the user to where they were, with no AI screen. Then the AI consent screen (15.2); "Agree and continue" goes straight to the system camera prompt for a photo, or straight to the text field for "Say it", which needs no permission ([permissions 4.1 and 5](permissions.md#41-order-of-screens-on-the-first-tap-of-take-a-photo)). Its secondary button "Choose foods instead" opens the tap route (15.3) |
| 2 | Online | Offline state (7.1). "Choose foods" becomes the primary button |
| 3 | Free plan and already 3 AI logs today (section 6: every read that returned a result, saved or not) | Limit sheet ([paywall 3.1](paywall.md#31-limit-sheet-ai-limit-reached), wireframe W1) **before** the camera opens, so the user never takes a photo for nothing |
| 4 | Camera allowed (photo only; "Say it" needs no permission) | [Permissions 4.2](permissions.md#42-if-the-camera-is-off) pattern (wireframe R2): gallery or "Choose foods" |

### 2.2 Snap or say screen

Unchanged from [daily check-in](daily-check-in.md#11-snap-or-say): two large buttons, "Take a photo" and "Say it", and the line "We'll pick out the foods. You check them." Add a third, text-style button under them: "Choose foods instead" (opens the check-in Food card chips). It is always there, so the tap route is never hidden behind the AI.

### 2.3 Reading

- Photo: the photo fills the top half; under it "Reading your meal…" and a "Cancel" button (secondary, full width). Voice: the final transcript, then "Reading what you said…".
- After 5 seconds: the line changes to "Still reading. This can take a few more seconds." (no spinner without text, design foundations 7).
- After 15 seconds: the "Couldn't read" state (7.2).
- Reduced motion: no shimmer or pulsing; the text alone shows progress.
- Cancel discards everything and returns to the Snap or say screen. Cancel while "Reading" (before a result is shown) doesn't count as an AI log (section 6).

## 3. Confirm screen layout

A bottom sheet ([design foundations 3](README.md#3-components)). At default text it opens at about 85% of the screen height and scrolls. At large text (150% and up) it opens at full height (same as [daily check-in AI rules](daily-check-in.md#ai-rules-shown-or-enforced)).

Top to bottom:

1. **Handle, title and close.** Title: "Your meal" (photo), "Your drink" (photo with drinks only), "What you told us" (voice). Close (✕, 48 x 48 pt, label "Close").
2. **AI label box:** "AI" tag + "AI read this. Check it looks right." Bordered, never truncated, wraps to 2-3 lines in Azerbaijani, breaks after 「。」 in Japanese.
3. **Check line** (only when at least one item is "Not sure"): "1 item to check" / "2 items to check". Plain text under the label. Separate singular and plural keys.
4. **Source:** photo thumbnail (72 pt) with "Photo deleted after reading." (left out when the app knows that a photo file could not be deleted, RF-158), or the transcript in quotes with no line under it. (The line "Audio deleted after reading." is removed, RF-06, 6 Dec 2026. The app never records audio. Your phone's own dictation turns speech into text.) At large text the thumbnail moves to the end of the list at 56 pt; the transcript stays here (the user needs it to check the result).
5. **Sections**, only those with items, in this order: **Food · Drinks · Activity · Time with people** (the last two from step 3c; see below). Each has a heading and a list of **item chips** (section 4).
6. **"Add an item"** (secondary button, full width) after the last section.
7. **Footer** (sticky): primary "Looks right"; secondary "Retake photo" (photo) or "Say it again" (voice). At 200% the two buttons stay stacked, full width, never side by side.

**Until step 3c** (activity and time with people can't be stored yet): the app doesn't list, offer or save these two. When a read had one, a line under the source says so: "We can't save activity or time with people yet, so we left that out." (`snap.leftOut`). When nothing else is left, there is no confirm screen (7.2). **Step 3c removes this line and that state.** How the two look from then on: section 4.8, which wins where another section differs.

Sorting inside each section: "Not sure" items first, then the rest in the order the AI found them. At 200% this keeps the items that need a look on the first screen.

## 4. Item chips

One item = one wide chip (a full-width rounded row, at least 56 pt tall). It replaces the old per-group chips on this screen; the groups now sit inside each item, so the user checks dishes they recognise ("Lentil soup"), not categories.

### 4.1 What a chip shows

| Section | Line 1 (bold) | Line 2 (secondary text) | Example |
|---|---|---|---|
| Food | Item name, as the AI named it, in the app language | "Counts as: " + food groups joined with " · ". Neutral foods: "Not in a food group" | **Lentil soup** · Counts as: Beans or soy · Vegetables |
| Drinks, alcohol | Kind and amount | Size and drink count, "about" with one decimal; whole numbers without ".0" | **Beer × 1** · 500 ml · about 2 drinks |
| Drinks, other | Drink name | "Counts as: Sugary drinks", or "Not in a food group" | **Cola** · Counts as: Sugary drinks |
| Activity | Activity | Minutes | **Walk** · 40 minutes |
| Time with people | Who | — | **With friends** |

- Good groups and limit groups look the same: plain words, same weight, same colour. The section never says "limit", "bad" or "healthy" next to an item.
- Group names are exactly the check-in Food card chip labels ([daily check-in card D](daily-check-in.md#card-d-food-always)), so the user learns one set of words.

### 4.2 Actions on a chip

Each chip has two visible controls at the end side, each at least 48 x 48 pt with 8 pt between them:

- **"Change"** (text button). Opens the item editor (section 4.4). Tapping the chip's text does the same.
- **✕ "Remove"** (icon button, screen reader label "Remove Lentil soup").

At 200% text the two controls move to their own row under the text, as two text buttons "Change" and "Remove", start-aligned.

### 4.3 "Not sure" items (low confidence)

The AI returns a confidence for each item (section 9). Below the "unsure" threshold (config, default 0.6 **(provisional, Gunduz)**):

- The chip has a **dashed** 2 pt border instead of a solid one, and line 2 starts with a "?" icon and the words **"Not sure · check this"**, then the normal line 2.
- No colour change. Contrast stays 4.5:1.
- The item is still included. If the user taps "Looks right" without changing it, it is saved as shown. (We don't make them confirm each one: that would break the 20-second budget, and the check line already points them to it.)
- Screen reader: "Lentil soup. Not sure, check this. Counts as beans or soy. Change, button."
- Items below the "drop" threshold (default 0.3) are not shown at all. The AI may be wrong about them, and the user can add anything missing.
- A drink whose size or strength wasn't seen or said is marked "Not sure" for that reason, even when the kind is certain (section 5.2).

### 4.4 Item editor

Opens **inside the same sheet** (the sheet's content slides to the editor, with a back arrow). Never a second sheet on top (design foundations 3: one sheet at a time).

**Food item:**
1. Back arrow, title "Change item".
2. **Name** field, pre-filled ("Lentil soup"). Optional to change; the name is a note for the user, not scored.
3. **"Counts as"**: the 12 food group chips (7 good, then "Any of these?" with the 5 limit chips, same order and words as the check-in Food card). Pre-selected with what the AI found. Multi-select, tick plus tint when on. Plus "Not in a food group" (single choice, clears the others).
4. Footer: primary **"Done"** (G75). Secondary text button: **"Remove this item"**. No red.

**Drink item:** see section 5.

**Activity item:** activity name chips (local list: Walk · Cycling · Housework · Gardening · Swimming · Strength · Other) and a **minutes stepper** in 5-minute steps (no slider). Strength counts in Fitness and strength, not Activity ([scoring spec 6.1](../scoring/scoring-spec.md#61-activity-15)); the editor doesn't explain this.

**Time with people:** chips: With family · With friends · On a call. One choice.

Back arrow without "Done" keeps the item as it was. "Done" returns to the list with the change; the item loses its "Not sure" mark.

### 4.5 Remove and undo

- Tapping ✕ replaces the chip, in the same place, with a plain row: "Lentil soup removed · **Undo**" (Undo is a 48 pt text button). It stays there until the screen closes. No timed toast: older users may need longer than 5 seconds, and timed undo fails WCAG 2.2.1.
- Screen reader announces "Lentil soup removed. Undo, button." Focus moves to Undo.
- Removed items are not saved.

### 4.6 Add an item

"Add an item" opens the add view inside the sheet:

1. Title "Add an item", back arrow.
2. **Type it** field ("For example: dolma, salad, tea") with a microphone button for dictation (the phone's own dictation, not our AI, so it never counts as an AI log).
3. As the user types, **suggestions from the on-phone dish list** (top everyday dishes per language, mapped to food groups with the labelling guide rules; [PRD F4](../product/prd.md)). Tapping one adds it with its groups.
4. No match: the typed name is kept and the user picks the groups with the same "Counts as" chips as the editor.
5. Section chips at the top: Food · Drinks · Activity · Time with people (Food pre-selected), so a drink or a walk can be added too. Until step 3c: Food · Drinks only.
6. Footer: primary "Add", secondary "Back".

Adding never calls the AI and works offline.

### 4.7 Everything removed

If every item is removed, the list shows "Nothing left to save. Add an item, or close to discard." "Looks right" stays visible (never greyed out); tapping it moves focus to that line and reads it out.

### 4.8 Activities and time with people (step 3c)

Halimat, 2 January 2027. **Approved by the founder, 2 January 2027 (decision 111); not built yet:** [activities-and-people.html](wireframes/activities-and-people.html), frames 1 to 12, 23, 25, 26 and 29. Basis: decision 110, [design 3c](../architecture/step3-designs-2027-01-02.md#1-3c-saving-activities-and-time-with-people), [Dr. Fatima's ruling](../compliance/rulings-2027-01-02-step3.md#1-3c-activities-and-time-with-people). The lists with "Delete": [area detail 7.1](pillar-detail.md#71-what-you-logged-step-3c). The line in the review: [weekly review 5.2.1](weekly-review.md#521-the-logged-line-step-3c).

**What a chip shows: only what is saved.**

| | Line 1 | Line 2 |
|---|---|---|
| Activity | The word for the kind, never the AI's own name for it ("Walk in the park" shows as "Walk"). The kind `other`: "Other activity" | "40 minutes". Without minutes: no line 2. "Minutes not said" (`snap.item.minutesUnknown`) goes, because nothing is wrong |
| Time with people | "With family", "With friends" or "On a call" | None |

- No name of a person is shown, kept or asked for. The transcript above the list still shows what the person said, as today, and goes when the page closes.
- Missing minutes alone never make an item "Not sure". Nobody guesses them.
- Two kinds of people at once are two items. The same kind twice stays two items.

**The line under each of the two sections,** secondary text, after its last chip: "You'll find this under {area}. Logging it doesn't change your score." (`snap.notScored`; {area} is "Activity" or "Family and friends"). It stands there before the person saves, so nobody waits for points. It is the same for a walk, for strength and for people, it stays while the items are changed, and it goes when every item of its section is removed. No tick, no praise, no "but".

**Strength, while recorded workouts are switched off:** the same line, word for word. It doesn't say "yet" or "soon". The person's answer to the weekly strength question counts as before. **With pull request 4** the line under Activity becomes "You'll find this under {area}. Of the activities you log, only strength exercise can change your score." (`snap.strengthCanCount`) for everyone with an activity in the list. Not before.

**Changing:** "Change item" as in 4.4. Under "Minutes" stands "You can leave this empty." The stepper starts at "—", its first tap gives 30, then steps of 5. "Clear" (`common.clear`) stands under the stepper once there is a value, and its room is kept, so nothing moves.

**Adding by hand,** two ways in:
1. "Add an item" in the list, as today, now with four section chips.
2. **New on the Snap or say page (approved by the founder on 2 January 2027, decision 111):** the text link "Add an activity or time with people" (`snap.addActivityOrPeople`), under "Choose foods instead". It opens "Add an item" with Activity chosen. It needs no AI agreement and no internet, and it never counts as an AI log. So it also shows offline and when AI reading isn't ready. Without it, a walk could only be added after a photo or a voice log, and the AI agreement promises that "every log can also be made by tapping or typing".

- For Activity and Time with people the choices stand on the "Add an item" page itself, not on a second page: the 7 kinds and the minutes, or the 3 answers. **Nothing is chosen beforehand** (today the code starts with "Walk" and "With family").
- "Add" without a choice: "Choose one first." above the button (`snap.add.needsChoice`), read out, and it goes with the next tap on a choice.
- "Add" puts the item in the list. It is saved only with "Looks right", like everything here.
- "Back" from way 2 returns to the Snap or say page while the list is empty.
- A list without any AI read has no "AI read this…" line and no "Say it again". Its title stays "What you told us".

**Without a valid health agreement** the two aren't offered: no link on the Snap or say page, and "Add an item" has only Food and Drinks. If the agreement stops while the list is open, the items stay and "Looks right" says why nothing was saved (`common.notSaved.*`, RF-250), as for a drink with alcohol. After removing them, the meal can be saved.

**What replaces `snap.leftOut`:** nothing. What was read stands in the list. The key, `snap.confirm.leftOut` and the state in 7.2 go. A photo with only an activity or people keeps "We didn't find food or drinks in this photo.", because a photo can only give food and drinks.

**Time with people from AI** comes only when AI agreement 1.0 is signed and in the app (with 4e). Until then the app can't know that someone said "with friends", so it says nothing about it, and the examples on the "Say it" page name no people. Known gap: a person who says it sees only the coffee in the list, and can add the friends by hand.

**After saving:** "Saved to today.", as for a meal, and back to where the person started. It names no activity and no people, because someone else may see the screen. No second message about points. The score, Home's rows and the weekly answer don't change.

**If saving fails,** nothing of the log is saved: "Couldn't save this. Try again.", and the list stays (7.3).

**New English: signed by Dr. Fatima, 2 January 2027, for team builds only** (not legal or medical advice). AZ and JA: Seima's drafts, 2 January 2027; **Dr. Fatima's meaning check: done, 2 January 2027, for team builds only, from the back-translations (not native approval); JA 3 changed.** The native review (batch 52) is open. "Signed" is about the English, "AZ, JA approved" about the translations.

| # | Key | English | AZ | Back-translation | JA | Back-translation | Where | Dr. Fatima |
|---|---|---|---|---|---|---|---|---|
| 1 | `snap.addActivityOrPeople` | Add an activity or time with people | Hərəkət və ya başqaları ilə vaxt əlavə edin | Add activity or time with others | 活動、または人と過ごした時間を追加 | Add an activity, or time spent with people | Link on the Snap or say page | Signed. AZ, JA approved |
| 2 | `snap.notScored` | You'll find this under {area}. Logging it doesn't change your score. | Bunu {area} sahəsində tapacaqsınız. Qeyd etmək balınızı dəyişmir. | You'll find this in the {area} area. Logging doesn't change your score. | この記録は「{area}」で見られます。記録しても、スコアは変わりません。 | You can see this log under "{area}". Even if you log it, the score doesn't change. | Under each of the two sections. AZ: no suffix on {area} | Signed, changed: "It doesn't change your score" could mean that the walk or the friends don't matter. AZ, JA approved |
| 3 | `snap.strengthCanCount` | You'll find this under {area}. Of the activities you log, only strength exercise can change your score. | Bunu {area} sahəsində tapacaqsınız. Qeyd etdiyiniz fəaliyyətlərdən yalnız güc məşqi balınızı dəyişə bilər. | You'll find this in the {area} area. Of the activities you log, only strength exercise can change your score. | この記録は「{area}」で見られます。ご自分で記録した活動のうち、スコアが変わることがあるのは筋力トレーニングだけです。 | You can see this log under "{area}". Of the activities you logged yourself, strength training is the only one that can change the score. | In place of 2 under Activity, only with pull request 4 | Signed, changed: steps and recorded workouts change the score too, so "only strength" alone isn't true. AZ approved. JA changed: 「ご自分で」 (yourself) added, because 「記録した活動」 could also mean the workouts the phone recorded |
| 4 | `snap.activityKind.otherItem` | Other activity | Başqa fəaliyyət | Other activity | その他の活動 | Other activity | Chip in the list and row on the Activity page. The choice itself stays "Other" | Signed. AZ, JA approved |
| 5 | `snap.edit.minutesOptional` | You can leave this empty. | Boş saxlaya bilərsiniz. | You can leave it empty. | 空欄のままでも大丈夫です。 | It's fine to leave it blank. | Under "Minutes" | Signed. AZ, JA approved |
| 6 | `snap.add.needsChoice` | Choose one first. | Əvvəlcə birini seçin. | Choose one first. | まず1つ選んでください。 | First choose one. | Above "Add" | Signed. AZ, JA approved |
| 7 | `snap.voice.prompt` (changed) | Tell us what you ate, drank or did | Nə yediyinizi, içdiyinizi və ya etdiyinizi deyin | Say what you ate, drank or did | 食べたもの、飲んだもの、したことを教えてください | Tell us the things you ate, drank and did | "Say it" page | Signed. AZ, JA approved |
| 8 | `snap.voice.examples` (changed) | For example: “Lentil soup, bread and a salad” · “I walked for 30 minutes” | Məsələn: «Mərci şorbası, çörək və salat» · «30&nbsp;dəqiqə piyada gəzdim» | For example: "Lentil soup, bread and salad" · "I walked on foot for 30 minutes" | 例：「味噌汁とご飯」・「30分散歩した」 | Example: "Miso soup and rice" · "Walked for 30 minutes" | The same page | Signed. No example with people before AI agreement 1.0. AZ, JA approved |
| 9 | `snap.voice.fieldLabel` (changed) | What you ate, drank or did | Yedikləriniz, içdikləriniz və ya etdikləriniz | The things you ate, drank or did | 食べたもの、飲んだもの、したこと | Things eaten, things drunk, things done | The same page | Signed. AZ, JA approved |

**Words (Seima).** AZ: "Hərəkət" is the area and the section; one single activity is "fəaliyyət", as in the privacy texts, because "başqa hərəkət" would mean "another movement". "Qeyd etmək" and 「記録しても」 are about the logging, never about the walk or the friends. JA 3 says 「筋力トレーニング」, as the chip next to it does; the weekly review says 「筋トレ」. `&nbsp;` is `\u00A0` in `az.ts`. Longest: AZ 2 and 3 wrap over several lines at 200%, and AZ 1 (43 characters, English 35) wraps to 2 or more.

Retired: `snap.leftOut`, `snap.item.minutesUnknown`. The other new texts are in area detail 7.1 and weekly review 5.2.1.

**Large text, dark mode, languages:** from 150% the kinds and answers wrap as chips, and the minutes stand above the two round buttons. In the list, "Change" and "Remove" go under the text at the size they do today (4.2). Nothing is cut; the two footer buttons stay in view. Dark mode uses the theme's colours only. The longest Azerbaijani is the line under the sections and the link (1). The page titles keep the size they have today (21 pt, `question`), which is smaller than a page title (29 pt). At 200% on 360 wide the longest word, AZ "dedikləriniz", needs about 230 of 272 pt (estimate), so "Bizə dedikləriniz" stays as it is. If a phone still breaks the word, the fix is `titleMaxScale={longTitleMaxFontSizeMultiplier}` on this title, not another text.

**Screen reader:** section heading, then "Walk. 40 minutes, button", "Change Walk, button", "Remove Walk, button", then the line as its own element. In "Add an item": the section chips, the kinds ("Walk, selected"), "Minutes", "You can leave this empty.", the stepper ("Minutes, not set"), "Clear", "Add", "Back". After "Add" the focus goes to the new item.

**Test IDs:** new `snap.screen.addOther`; `snap.confirm.note.activity`, `.note.people`; `snap.add.activity.<kind>`, `snap.add.minutes` (stepper, with `.clear`), `snap.add.people.<kind>`, `snap.add.needsChoice`; `snap.edit.minutes.clear`. Gone: `snap.confirm.leftOut`, `snap.failed.state.leftOut`.

**Checks**
1. "Walked for 40 minutes": one chip "Walk", "40 minutes", the line, "Saved to today.". The score is the same number before and after.
2. A name the reader returns for an activity or a person is nowhere on the page outside the transcript.
3. Strength: the same line as for a walk while recorded workouts are off; the other one when they are on.
4. No minutes: saved, no line 2, no 0 and no "Not said" anywhere. 30, then "Clear": saved without minutes.
5. "Add" with nothing chosen: the line, and nothing is added.
6. Airplane mode, and AI reading never agreed to: the link works and the log is saved.
7. Health agreement off or paused: no link, two section chips. It goes off while a walk is in the list: "Looks right" says why; without the walk, the meal is saved.
8. Meal, walk and friends in one log, and the save fails: nothing is saved. The second try saves each once.
9. All walks removed: the line goes. Undo: it is back.
10. 200% on 360 x 800 in three languages, light and dark: nothing is cut, both footer buttons are in view. In Azerbaijani the title "Bizə dedikləriniz" breaks only between its two words.

## 5. Drinks

### 5.1 Drink count

- 1 drink = 10 g of pure alcohol ([glossary G52](../process/glossary.md#8-food-and-drink), [daily check-in card C](daily-check-in.md#card-c-alcohol-drinkers-only)). The app computes grams = ml × ABV × 0.789 from the **fixed strength table** in code (the AI never converts; [labelling guide 3.3](../ai/labelling-guide.md#33-drinks)).
- Display: "about" + grams ÷ 10 rounded to one decimal, half up. If that is within 0.1 of a whole number, show the whole number ("about 2 drinks", "about 1.3 drinks"). This keeps the "1 drink" picture sizes, which are 9.5-9.9 g by the formula, showing as "about 1", and matches the check-in table (sake 1 gō 約2). AZ uses a decimal comma ("təxminən 1,3"), JA 「約1.3ドリンク」.
- The app stores grams, not the rounded count, so rounding never adds up wrongly over a week.
- The count is information, not a judgement: no "that's a lot", no limit line, no comparison with the weekly limit on this screen.

### 5.2 Default sizes when the size isn't known

When the photo or voice gives the kind but not the size ("two beers"), the chip uses the local default container below and is marked "Not sure · check this". All sizes and strengths **(verify, Dr. Fatima)**; they match the [check-in drinks table](daily-check-in.md#card-c-alcohol-drinkers-only).

| Kind | EN default | AZ default | JA default |
|---|---|---|---|
| Beer (5%) | 330 ml can, about 1.3 | 0,5 l, təxminən 2 | 350 ml缶, 約1.4 |
| Wine (12%) | 150 ml glass, about 1.4 | 150 ml qədəh, təxminən 1,4 | 150 ml グラス, 約1.4 |
| Spirits (40%) | 30 ml single, about 1 | 50 ml rümkə, təxminən 1,6 | 30 ml（シングル）, 約1 |
| Sake (15%) | — | — | 1合（180 ml）, 約2 |
| Shochu (25%) | — | — | 50 ml, 約1 |
| Chuhai or highball | 350 ml can at 5%, about 1.4 | 350 ml at 5%, about 1,4 | 350 ml缶 5%, 約1.4, strength marked "Not sure" |

"Two beers" in English becomes **Beer × 2 · 330 ml each · about 2.6 drinks**, marked "Not sure". This replaces the old rule "drinks are counted as said" (wireframe P3), which came before the 10 g decision.

### 5.3 Drink editor

1. Title "Change drink", back arrow.
2. **Kind** chips: Beer · Wine · Spirits · (JA: Sake · Shochu · Chuhai or highball) · Something else · Not alcohol.
3. **Size** chips with local sizes and pictures (EN: 250 ml · 330 ml · 500 ml; AZ: 250 ml · 0,5 l; JA: 250 ml · 350 ml · 500 ml; wine 100 ml · 150 ml; spirits 30 ml · 50 ml), plus "Other size" which opens a number pad in ml.
4. **Strength** chips, only for chuhai and "Something else": 5% · 7% · 9% · "Not sure" (uses 5%). Other kinds use the fixed table and show no strength choice.
5. **How many** stepper (1-20, no slider).
6. A live line under the stepper: "About 2.6 drinks" (screen reader announces it politely after each change).
7. Footer: primary "Done"; text button "Remove this item".

"Not alcohol" turns it into an "other drink" chip (water, tea, coffee, juice, sugary drink chips; sugary drink adds "Counts as: Sugary drinks", [labelling guide 3.3](../ai/labelling-guide.md#33-drinks)).

### 5.4 Where confirmed drinks go

On save, the drinks are added to today's drink total. The check-in Drinks card then shows "From your logs: about 2.6 drinks" with the nearest answer pre-selected (None · 1 · 2 · 3 or more; rounded half up). The user can still change the check-in answer, and the card answer wins for the day (open question 6).

**Only after the user confirms (team decision, section 14):** a drink found by the AI fills that day's Alcohol answer only when the user taps "Looks right". A result that is closed, discarded or still on the confirm screen fills nothing, even though it already counted toward the AI limit.

## 6. Free plan counter (3 AI logs a day)

**Rule (team decision, Kataoka, 29 Nov 2026; section 14): a read counts when the AI returns a result, whatever the user does with it. A read that fails because of an error doesn't count.** This replaces the earlier rule "only the final save counts" (team decision 5, 28 Nov), which let a Free user read unlimited photos by discarding each result. The founder has been told.

The **server** counts, at the moment it returns a result to the phone; the phone only mirrors the count to show the limit sheet early. **The user never sees a running counter**: the limit is mentioned only when it is reached ([PRD F4](../product/prd.md), [paywall 1](paywall.md#1-what-is-paid-and-what-is-free)).

| Counts as 1 AI log | Doesn't count |
|---|---|
| A photo or voice read that returns a result (meal, drink or activity), whether the user then taps "Looks right", edits, removes every item, closes or discards | Lab report photos and PDFs ([F7](../product/prd.md)): never counted, on any plan |
| Each new read after "Retake photo" or "Say it again" (the replaced result has already counted) | Reads that fail because of an error: vendor error, 15-second time-out, connection dropped, photo unreadable, voice not understood (7.1, 7.2) |
| | "No food or drinks found" (`notFood`): there is nothing to confirm, so it is treated like a failed read |
| | Cancel while "Reading", before the result arrives. If the server had already finished the read, it counts (rare; the server can't tell) |
| | Items added by typing or from the dish list (no AI call) |
| | Choosing foods by tap |
| | Changing a log that was already saved |

- **Reset:** at local midnight. Travelling uses the local date ([scoring spec 8](../scoring/scoring-spec.md#8-updates-trends-and-history)).
- **A read across midnight counts on the day it started** (team decision, section 14): the server counts it on the local day of the reservation, so a read started at 23:59 uses one of that day's 3, not the next day's.
- **Ceiling of 6 in any 24 hours (Free; team decision, section 14):** on top of the 3 a local day, the server refuses a Free user's 7th counted read in any 24 hours. Someone who stays in one time zone can never reach it; it only stops extra reads by switching time zones. The user sees the normal limit sheet.
- **Plus fair use (founder decision 36):** Plus, the free month and family members have a cap of **30 counted reads a local day**, counted with the same rules as above. On the 31st attempt, before the camera or the "Say it" text field opens, a short kind sheet shows instead of the limit sheet (no "See Plus", no upsell): proposed text "You've logged a lot today. Photo and voice logging is back tomorrow. You can still choose the foods." with "Choose foods" (primary) and close. Text to Seima; Dr. Fatima checks it. The cap is reviewed after launch.
- **Paid ceiling of 60 in any 24 hours (founder decision 37):** on top of the 30 a local day, the server refuses a paid user's 61st counted read in any 24 hours. Like the Free ceiling of 6, it only bites when the time zone changes. The user sees the same fair-use sheet.
- **Upgrading during the day (founder decision 37):** there is one counter per local day, whatever the plan. Counted reads made on Free earlier that day count toward the paid 30, so a user who upgrades after 3 Free reads has 27 left that day. Nothing resets on upgrade, and nothing on screen says how many are left. Kataoka's reading of "one counter" for the rare reverse case: if Plus ends during the day, reads already counted today count toward Free's 3.
- **Kept 35 days (team decision, section 14):** `private.ai_log_attempts` rows (date, kind, plan, counted or not, failure reason; never content) are deleted after 35 days. Only today and the last 24 hours are needed for the limits; the rest covers a monthly support or billing question. Dr. Fatima adds it to the privacy policy.
- **When the limit shows:** at check 3 in section 2.1, on the 4th attempt, before the camera or the "Say it" text field opens. Never on the confirm screen, never after the user has already done the work, never during the check-in's other cards.
- **Plus, the free month (store trial, founder decision 26) and family plan members** (up to 5 people including the payer, founder decision 27): no 3-a-day limit and no change on this screen; only the fair-use cap of 30 a day and the 60-in-24-hours ceiling above (founder decisions 36 and 37).
- **Limit sheet copy:** body changed for founder decisions 39 and 40: "…or get up to 30 AI logs a day with Plus." (never "unlimited", never "AI reads"; key `ai.limit.freeReached` in code; [paywall 3.1](paywall.md#31-limit-sheet-ai-limit-reached)). "Plus is free for your first month." shows only if the store says the user is trial-eligible.
- **Server check:** the vendor call is refused after 3 counted reads for Free users even if the phone's clock is changed. If the server refuses, the user sees the limit sheet, not an error. Because discards now count, no separate safety cap on vendor calls is needed (open question 2 closed).
- **Discard dialog:** "Discard this log?" (7.3) doesn't mention the limit. The limit is mentioned only when reached.

## 7. States

### 7.1 Offline

- **Before capture:** "Take a photo" and "Say it" stay visible but dimmed, each with the words "Needs internet" on the button. They stay focusable; tapping one shows "Photo and voice logging need internet. You can still choose the foods." "Choose foods instead" becomes the primary button. Screen reader: "Take a photo. Needs internet. Unavailable."
- **Connection drops while reading:** "The connection dropped, so we couldn't read it. Nothing was saved." Primary "Try again" (reuses the photo still in memory; no new capture), secondary "Choose foods". Doesn't count.
- **Connection drops on the confirm screen:** nothing changes. "Looks right" saves on the phone and syncs later. The Home header shows "Offline · will sync" (score display rules H13).
- No photo or voice clip is ever queued for later reading. Holding health photos on the phone to send later would break rule 7.

### 7.2 Couldn't read

| Case | Title and text | Primary | Secondary |
|---|---|---|---|
| Photo unreadable, vendor error or 15-second time-out | "Couldn't read this photo. Try again in better light, or choose the foods instead." | "Try again" | "Choose foods" |
| Voice not understood | "Didn't catch that. Try again or type it." | "Try again" | "Type it" (opens Add an item, 4.6) |
| No food or drink found (`notFood`), also a photo with only an activity or people: a photo can only give food and drinks | "We didn't find food or drinks in this photo." | "Retake photo" | "Choose foods" |
| Until step 3c: a voice log with only an activity or people | "We can't save activity or time with people yet, so we left that out." | "Try again" | "Type it" |

None of these count as an AI log, except the last one: the AI gave a result, so it counts and the line "This doesn't count…" is left out. All appear inside the same sheet, in place of the item list, with the AI label still on top. No error icon, no red. Free users also see one small line: "This doesn't count toward today's AI logs." It is reassurance, not a counter: it never says how many are left.

### 7.3 Other states

| State | What happens |
|---|---|
| Health-data consent off | Health-data consent screen first, then the AI consent screen (15.1). Declining the health-data consent shows no AI screen |
| AI consent not given, declined earlier, withdrawn, given at an older major version, or given for another country | AI consent screen first ([section 15](#15-ai-reading-consent-dr-fatima-30-nov-2026); [permissions 4.1](permissions.md#41-order-of-screens-on-the-first-tap-of-take-a-photo)) |
| Server answers `consent_required` (consent withdrawn or the country changed on another phone, or not yet synced) | No error. If this phone still has the consent, it syncs once (at most 4 seconds) to learn why. The result is not shown; the AI consent screen opens; the read doesn't count (it never reached the vendor) |
| Camera off | [Permissions 4.2](permissions.md#42-if-the-camera-is-off) (wireframe R2): gallery or "Choose foods". ("Say it" has no off state: it uses the keyboard's dictation, permissions 5) |
| "Hide weight numbers" on | **Nothing changes: meal photos stay on** (Dr. Fatima, 26 Dec 2026, [step 1 rulings 5.2](../compliance/step1-rulings-2026-12-26.md#52-meal-photos-with-weight-hidden-they-stay-on)). For everyone: no calories, no portion weights, no judgement, and body weight is never mentioned. The mental-health advisor confirms before anyone outside the team uses photos |
| Explicit self-harm words in a voice transcript | The [Need help](need-help.md) sheet opens (wireframe N2). "Back to my log" returns to this screen unchanged |
| Text in the photo telling the AI what to answer | Ignored by the pipeline; the screen shows only real food ([labelling guide 4.6](../ai/labelling-guide.md#4-general-rules)) |
| App goes to the background | The result stays while the app is alive. If the system closes the app, it is gone (nothing was saved) |
| Close after editing | One small dialog: "Discard this log?", "Nothing from this photo will be saved." (voice: "Nothing from this will be saved."), with "Keep checking" (primary) and "Discard" (outline, not red). Close without edits discards straight away, no dialog |
| Saving, after "Looks right" | Add an item, Change, Remove, Undo, "Looks right" and "Retake photo" or "Say it again" are busy: same place and size, quiet colours, no taps ([design README 3](README.md)). ✕ works and closes directly, with no "Discard this log?", also after an edit: the log is already being saved. If saving fails while this screen is open, it says so and everything works again |
| Closed while saving (✕ or Android Back) | The save goes on. "Saved to today." shows once, only after it succeeds: on the check-in if it was opened from there and is still open, otherwise on Home |
| Saving failed after it was closed | "What you just logged wasn't saved. You can log it again." (`snap.notSaved`), in the same place as "Saved to today.". Only when nothing was stored. It stands under the list, not over it, and has one button, "Close" (48 pt or more). It stays until "Close" or until a new log is saved; a check-in closed with it still showing hands it on to Home. While another screen is on top (Need help, the self-harm sheet, a check-in) it waits and shows once Home or the check-in is in front: it never covers, replaces or closes them. Read out once; focus doesn't move. In memory only: gone after a restart, when the account changes and when the health information is deleted, also for a log that was still saving then (Halimat; Dr. Fatima, 25 Dec 2026) |
| "Looks right" with nothing to save (only water, or foods in no group) | Nothing is written, and the app never says "Saved". The screen stays open with "We didn't find a food group here, so there was nothing to save. If that's not right, change or add an item." (`snap.nothingToSave`); the line goes when the list changes. Next to food or drinks that are saved, water stays in the list with "Not in a food group" |
| Saved | Sheet closes. If a reminder's check-in or the self-harm sheet is on top by then, it stays; this screen closes when it is in front again. Toast: "Saved to today." (no food or drink words, so nothing sensitive shows; design foundations 4). Back to where the user started: Home, or the check-in with the Food chips pre-selected and the note "From your meal photos" |

## 8. Accessibility and languages

- **Text:** item name 17 pt bold, line 2 at 15 pt, nothing under 13 pt. Every chip and button at least 48 pt tall; chips at least 56 pt.
- **200% text:** sheet opens full height; AI label first (3-4 lines); the check line next; chip controls move under the text; footer keeps both buttons stacked; the thumbnail moves to the end. Nothing truncates; long names wrap. Measured estimate: at 200% on 360 x 800 the first screen shows the label, the check line and the first chip (wireframe K10, K11).
- **Keyboard open (RF-167):** the screen ends above the keyboard and the buttons stay fixed there, at every text size. The content scrolls, and the field being typed in comes into view by itself ([design README 5](README.md#5-accessibility), RF-176). The agreement screen has its own rule (15.7).
- **Screen reader order:** title, AI label, check line, source, each section heading then its chips (name, "not sure" if any, line 2, then Change, Remove), Add an item, Looks right, secondary. Close is first and last.
- **No gestures needed:** swipe-to-delete is not used; every action has a visible button.
- **Voice and tap:** every voice result can be fixed by tap, and every tap field (name, add) accepts dictation.
- **Colour:** "Not sure" is dashed border + "?" icon + words; selected group chips use tint + tick.
- **Azerbaijani:** allow 40% extra. "Counts as:" and group lists wrap under the name; the AI label takes 3 lines (P6). Item names come from the AI in Azerbaijani; numbers use a decimal comma. Never add suffixes to interpolated names ([glossary 1](../process/glossary.md#rules-that-apply-to-every-term)).
- **Japanese:** line height 1.6; group lists joined with 「・」; lines break between any two characters (neither platform breaks by phrase today; the wireframes' `word-break: auto-phrase` is a browser preview only). Numbers stay with their counters through hand-placed word joiners (U+2060); other bad splits get a joiner only after Seima's 200% review and a native reviewer's confirmation. Android 13+ phrase breaking (`wordBreak="auto-phrase"`) comes with a later React Native upgrade (Sulaman). See [architecture 4.1](../architecture/architecture.md#41-japanese-line-breaks-no-budoux-in-version-1-20-dec-2026-hirao). Drink counts use 「約」 and 「杯」 for the number of glasses ("ビール × 2杯" draft).
- **Item names from the AI** are shown in the app language. If the AI returns a name in another language (for example a Japanese dish name in an English app), it is shown as returned, not translated by us.

## 9. What the AI must return (for Gunduz)

Today the labelling guide's gold set has groups and drinks per photo, not per item. This screen needs items:

```
items: [
  { section: "food" | "drink" | "activity" | "people",
    name: string,                      // in the app language
    goodGroups: [...], limitGroups: [...],   // food and sugary drinks
    drink?: { kind, volumeMl | null, count, abv | null },
    activity?: { kind, minutes | null },
    confidence: 0..1,
    sizeKnown?: boolean }
]
imageKind: "meal" | "drinkOnly" | "notFood"
```

The day's food groups are the union of the confirmed items' groups. The evaluation runner can keep scoring at photo level (union of items), so the F1 metric doesn't change. Thresholds (0.6 "unsure", 0.3 "drop") live in config.

## 10. Usability test tasks (same 5 people per language)

| Task | Pass |
|---|---|
| Photo with one wrong item: "Fix this and save it" | 4 of 5 remove or change the wrong item and save, without help, in under 30 seconds |
| "What does 'Not sure · check this' mean?" | 4 of 5 say the app isn't sure and they should look, not that they did something wrong |
| Voice "Two beers with friends": "Is the number of drinks right? Make it two large ones." | 4 of 5 change the size to 500 ml |
| Add a missing item (a local dish) | 4 of 5 add it from the suggestions |
| "If you close this now, is anything saved?" | 5 of 5 say no |
| 200% text participants: complete the photo task | Every participant reaches "Looks right" without losing their place |

## 11. Test cases (for Malik)

1. Close without edits: nothing saved, no dialog; on Free the read still counts as 1 AI log.
2. Close after an edit: "Discard this log?"; "Keep checking" keeps the edit.
3. Three saves on Free, then a 4th attempt: limit sheet before the camera opens.
4. Two saves and one discarded result on Free, then a 4th attempt: limit sheet (3 count).
4a. Two saves, one vendor error, one time-out, one "no food found", one Cancel before the result: the next attempt is allowed (only 2 count).
4b. One read, "Retake photo", then "Looks right": 2 count.
5. Lab report photo after 3 meal logs on Free: allowed, no limit sheet.
6. Read started at 23:59, result after midnight: the read counts toward the day it started (that day's 3), not the new day's. The saved meal goes to the check-in day ([daily check-in 4.3](daily-check-in.md#43-which-day-each-card-records): the day runs 04:00-03:59).
6a. Free, 3 counted reads at 22:00 in one time zone, then the phone switches to a time zone where it is already the next day: 3 more go through, the 7th within 24 hours gets the limit sheet.
6b. Plus: 30 counted reads in a day, then a 31st attempt: the fair-use sheet (no "See Plus"); a lab report photo after that still goes through.
6d. Plus, 30 counted reads at 22:00 in one time zone, then the phone switches to a time zone where it is already the next day: 30 more go through, the 61st within 24 hours gets the fair-use sheet (founder decision 37).
6e. Free, 3 counted reads, then upgrade to Plus (or start the free month) the same day: 27 more go through; the 31st counted read of the day gets the fair-use sheet; the success screen shows no count (founder decision 37).
6c. A drink in a photo log, then close without "Looks right": the check-in Alcohol card has no answer and no "From your logs" line.
7. Airplane mode on the confirm screen: "Looks right" saves; Home shows the offline note; sync later.
8. "Two beers" (EN): Beer × 2, 330 ml, about 2.6, marked Not sure. Change size to 500 ml: about 4 (39.5 g). Spirits 30 ml at 40% (9.5 g): "about 1", never "0.9".
9. Chuhai 350 ml at 9% (JA): about 2.5.
10. Remove then Undo: item returns in the same place with its "Not sure" mark if it had one.
11. Every item removed: the "Nothing left to save" line; "Looks right" doesn't save an empty log.
12. 200% text, AZ, 360 x 800: no truncation; AI label first; both footer buttons visible.
13. Screen reader: the chip order and labels in section 8.
14. No red or amber in any state (automated colour check on screenshots).

## 12. Strings to add (for Seima)

English source; AZ and JA through the [translation workflow](../process/glossary.md#17-translation-workflow). New glossary rows proposed: G89 "Not sure · check this", G90 "Counts as".

`snap.leftOut` "We can't save activity or time with people yet, so we left that out." · `snap.nothingToSave` "We didn't find a food group here, so there was nothing to save. If that's not right, change or add an item." · `snap.chooseFoodsInstead` "Choose foods instead" · `snap.reading.voice` "Reading what you said…" · `snap.reading.slow` "Still reading. This can take a few more seconds." · `snap.title.drink` "Your drink" · `snap.checkLine.one` "1 item to check" · `snap.checkLine.other` "{count} items to check" · `snap.section.food` "Food" · `snap.section.drinks` "Drinks" · `snap.section.activity` "Activity" · `snap.section.people` "Time with people" · `snap.item.countsAs` "Counts as: {groups}" · `snap.item.noGroup` "Not in a food group" · `snap.item.unsure` "Not sure · check this" · `snap.item.change` "Change" · `snap.item.remove` "Remove" · `snap.item.removeA11y` "Remove {name}" · `snap.item.removed` "{name} removed" · `snap.item.undo` "Undo" · `snap.drink.line` "{size} · about {count} drinks" (ICU plural) · `snap.drink.times` "{kind} × {n}" · `snap.add` "Add an item" · `snap.add.placeholder` "For example: dolma, salad, tea" (localised examples) · `snap.add.button` "Add" · `snap.edit.title` "Change item" · `snap.edit.drinkTitle` "Change drink" · `snap.edit.removeItem` "Remove this item" · `snap.edit.howMany` "How many" · `snap.edit.otherSize` "Other size" · `snap.edit.strengthNotSure` "Not sure" · `snap.empty` "Nothing left to save. Add an item, or close to discard." · `snap.retake` "Retake photo" · `snap.offline.button` "Needs internet" · `snap.offline.line` "Photo and voice logging need internet. You can still choose the foods." · `snap.error.dropped` "The connection dropped, so we couldn't read it. Nothing was saved." · `snap.error.notFood` "We didn't find food or drinks in this photo." · `snap.discard.title` "Discard this log?" · `snap.discard.body.photo` "Nothing from this photo will be saved." · `snap.discard.body.voice` "Nothing from this will be saved." · `snap.error.notCounted` "This doesn't count toward today's AI logs." · `snap.discard.yes` "Discard" · `snap.discard.no` "Keep checking" · `snap.saved` "Saved to today." · `snap.notSaved` "What you just logged wasn't saved. You can log it again." · `snap.photoOffHiddenWeight` (7.3) · `checkIn.drinks.fromLogs` "From your logs: about {count} drinks"

AI consent and its Me row: keys, English and AZ/JA drafts in [15.2 and 15.6](#156-strings-for-seima-az-and-ja-drafts) (flag LEGAL).

## 13. Open questions

| # | Question | For |
|---|---|---|
| 1 | ~~Lab report photos don't count toward the 3 AI logs.~~ **Decided:** team decision, recorded in [paywall 11](paywall.md#11-team-decisions) and PRD F4/F7; paywall F4 closed | — |
| 2 | ~~Safety cap on vendor calls when discards don't count?~~ **Decided:** not needed. A discarded result now counts (section 14), so the 3-a-day limit caps vendor calls | — |
| 3 | ~~Food amounts?~~ **Decided:** food is yes/no per food group only; no amounts in v1, portion sizes go to "Coming soon". Drinks keep size and count; activity keeps minutes (section 14) | — |
| 4 | Is text typed in "Type it" after a failed voice read sent to the AI (and counted), or matched only against the on-phone dish list? This spec says the dish list only | Kataoka, Gunduz |
| 5 | **Resolved (Dr. Fatima, 26 Dec 2026).** "Hide my weight numbers" doesn't switch meal photos off (7.3) | — |
| 6 | Drinks logged by photo or voice and the check-in Drinks answer for the same day. **Decided:** a logged drink fills the day's answer only after the user confirms the log, and the card answer wins if they differ (section 14). **Decided (RF-211, 26 Dec 2026):** after "No or rarely" a confirmed drink above 0 g fills the day's answer too, and the setup answer stays ([scoring spec 6.8](../scoring/scoring-spec.md)). When a log can be removed later, an untouched filled-in answer goes with it | — |
| 7 | Default container sizes and strengths in 5.2 | Dr. Fatima (verify) |
| 8 | Per-item AI output (section 9) and the "unsure" and "drop" thresholds | Gunduz |
| 9 | AI consent (section 15): ~~Snap or say with the health-data consent off goes to that consent first (15.1)~~ **decided** (decision 44, consent ruling 3); the outbox pushes the `consents` row before the first AI call and `ai-extract` checks the consent's major version (15.5); one AI consent covers meals and lab reports, or lab reports get their own (Dr. Fatima recommends one, naming lab reports, **verify with counsel**) | Kataoka, Gunduz, counsel |

## 14. Team decisions

> **Kataoka, 29 Nov 2026**
> - **Food is yes/no per food group only.** A food item shows the groups it counts as, never an amount. Portion sizes are not in v1; they are listed under "Coming soon" in the [PRD](../product/prd.md#8-coming-soon-not-in-version-1). Portions don't change the Food score ([scoring spec 6.2](../scoring/scoring-spec.md#62-food-15)), and amounts invite the calorie-style tracking we chose not to build (PRD non-goals). Drinks keep size and drink count (the Alcohol area needs grams); activity keeps minutes. Closes open question 3.
> - **A free AI read the user discards still counts toward the 3 a day; a read that fails because of an error doesn't.** This **reverses** the earlier rule in this section and in [paywall 1](paywall.md#1-what-is-paid-and-what-is-free) (team decision 5, 28 Nov: "only saves count"). Reason: every result costs a vendor call, and "only saves count" let a Free user read without limit by discarding; the user also got the value of the read (they saw it). An error gives the user nothing, so it stays free. "No food found" and Cancel before the result count as errors. The founder has been told. Gunduz: the `quota` function counts on a successful server response, not on save; Malik: test cases 1, 4, 4a and 4b in section 11. Closes open question 2.

> **Founder decision 36, 29 Nov 2026: Plus fair use.** Paid users (Plus, the free month, family members) have a cap of 30 counted AI reads a local day, with a kind message and no upsell when it is reached (section 6). Reviewed after launch with real usage. Gunduz: `ai_log_reserve` refuses the 31st for paid plans with a distinct reason (for example `fair_use`) so the phone shows the fair-use sheet, not the limit sheet; Malik: test case 6b.

> **Founder decisions 37 and 39, 30 Nov 2026.** (37) Paid plans also have a ceiling of 60 counted reads in any 24 hours, and the day's counter doesn't reset on upgrade: Free reads counted earlier that day count toward the 30 (section 6). Gunduz: `ai_log_reserve` applies the 24-hour ceiling to paid plans with the `fair_use` reason and counts per user and local day regardless of plan; Malik: tests 6d and 6e. (39) The limit sheet says "up to 30 AI logs a day with Plus" (wording from decision 40), not "unlimited" (section 6; paywall 3.1).

> **Founder decision 40, 30 Nov 2026: "AI logs", not "AI reads".** Anything the user sees counts "AI logs" (glossary G49), never "AI reads". Changed here: the limit sheet body (section 6) and the consent "Read more" line "We keep a count of AI logs…" (15.2; Dr. Fatima to confirm, the meaning is unchanged). Not changed: the G48 label "AI read this. Check it looks right." (a sentence about what the AI did, not a count) and the verb "read" in the consent text, which says plainly what the vendor does. In this spec's counting rules "read" stays as the internal word for one counted vendor call (`ai_log_attempts`).

> **Kataoka, 29 Nov 2026: third round**
> - **Free ceiling of 6 counted reads in any 24 hours,** on top of the 3 a local day. Gunduz's quota migration already does this; it is now the spec. It only bites when the time zone changes.
> - **A read across midnight counts on the day it started** (the server's reservation day). The user can't gain a read by waiting for midnight on the "Reading" screen, and the server never has to move a count between days.
> - **A drink found in a photo or voice log fills that day's Alcohol answer only after the user confirms** ("Looks right"). A read the user didn't confirm is not their answer, so it never sets a score input (rule 1 of this page). Answers part of open question 6.
> - **`ai_log_attempts` is kept 35 days, then deleted.** Long enough for a monthly support or billing question; the limits only need 24 hours. Dr. Fatima adds it to the privacy policy (status.md).
> - **Where food answers are stored (Gunduz's model, recorded as built):** `checkins` holds the user's own answers, including the food answers (`good_groups`, `limit_answer`, `limit_groups`, as merged in PRs #44 and #47); `food_days` holds the AI meal results; when both exist for a day, **scoring uses the check-in answer**; with only a confirmed AI result, scoring uses that (a confirmed log counts as an answer, [daily check-in card D](daily-check-in.md#card-d-food-always)); the `extras` table is only for non-food Extras. This replaces my earlier note that food groups are saved only in `food_days`. I see no product reason to change merged code: the user-answer-wins rule is the same either way, and keeping the AI results apart makes "From the meals you logged" and the evaluation easier. The table list in [architecture](../architecture/architecture.md) is updated to match.

## 15. AI reading consent (Dr. Fatima, 30 Nov 2026)

**This is guidance, not legal advice.** Items marked **(verify)** need confirmation by counsel in each market (questions already listed: [Azerbaijan 7](../compliance/lawyer-questions-azerbaijan.md), [Japan 2 and 6](../compliance/lawyer-questions-japan.md), [EU, UK and US](../compliance/lawyer-questions-eu-uk-us.md)). Matrix row: [compliance 3.3](../compliance/compliance.md#33-consent-matrix). Purpose id in the database: `ai_logging` (already in `public.consents`).

Why a separate consent: sending a meal photo, a voice clip or a lab report to an outside AI company is its own purpose with its own processor. GDPR Art. 9(2)(a) needs explicit consent that is specific and informed, so it is never bundled with the health-data consent (onboarding screen 3), the terms or the paywall; APPI needs prior consent for special care-required information and, if the vendor processes outside Japan and the EU, consent or safeguards for the foreign transfer **(verify)**; the EU AI Act Art. 50 transparency duty is met by the screen plus the AI label (rule 2).

### 15.1 When it is asked

- **Once, on the user's own tap**, the first time they use any feature that sends content to the AI vendor, **before** anything is captured and before any system prompt:
  - "Take a photo" and "Say it" on the Snap or say screen; the Drinks card microphone;
  - "Choose from gallery" (no phone permission, but the photo still goes to the AI);
  - lab report "Take a photo" or "Choose a file" (Health numbers, [PRD F7](../product/prd.md));
  - text typed for AI reading, only if open question 4 decides typed text goes to the AI (today it doesn't).
- It is **check 1** in 2.1: it comes before the offline check, so it can be given offline. The decision is saved on the phone at once and goes to the server in the outbox **before** the first AI request (Gunduz: the outbox must push the `consents` row first, otherwise the server answers `consent_required`, handled in 7.3).
- **Health-data consent comes first (decision 44; [consent ruling 3](../compliance/consent-ruling-2026-11-30.md#3-decision-44-order)).** A confirmed result is health and lifestyle data that is stored and scored, so AI reading needs the health-data consent (onboarding screen 3) as well as its own. If the health-data consent is off, any AI feature above first opens the health-data consent screen; "Agree" there leads straight to the AI consent screen (15.2). Two screens, each with its own act and its own `consents` row.
  - **Declining the health-data consent** (its secondary action, close, swipe down or Android back) shows **no AI screen and stores no AI row**; the user returns to where they were (the Snap or say screen, the Drinks card or the lab report entry), and the tap routes still work.
  - **An AI consent is never saved or synced on its own:** the phone writes an `ai_logging` grant only when the latest health-data row is a grant, and the outbox pushes the health-data row before the AI row. The server (`ai-extract`) refuses unless the latest health-data and `ai_logging` rows are both grants at their required majors (ruling change 1, Gunduz).
- **Never asked:** during onboarding, from a notification, as a Home card or banner, on the paywall, or again unprompted after "No". The paywall and Plus never mention or depend on it (Apple 5.1.1: paid functionality must not depend on granting data access).
- **Asked again only when** the user taps an AI feature after declining or withdrawing, when the consent's major version changes, or when the country under Me → Your country is another one than the consent was given for (15.5).

### 15.2 The screen (exact English)

A bottom sheet at full height (it opens on top of the Snap or say screen, so it isn't a second sheet on a sheet). Order: close ✕ (same place as on the confirm screen, 48 x 48 pt, label "Close"), title, intro, five short paragraphs with bold lead words, "Read more", then the **end of the page**: the agreement line, primary button, secondary button. Nothing is pre-ticked.

The agreement line is directly above "Agree and continue" at every text size and scrolls with it (15.7). Where this line plus the button counts as explicit consent, and what a lawyer must still confirm, is in the table in [consent ruling 2](../compliance/consent-ruling-2026-11-30.md#2-is-statement--agree-and-continue-explicit-consent).

**Checkbox variant (per-market setting, on for Azerbaijan until counsel answers [AZ question 7](../compliance/lawyer-questions-azerbaijan.md)):** the onboarding T4 pattern. The agreement line becomes the label of **one unticked checkbox** in the same place. "Agree and continue" looks the same and is **never disabled**; tapping it unticked shows "Tick the box to continue." (the onboarding string) and moves focus to the box. A ticked box followed by the secondary action (or close) counts as declined, exactly as in 15.3. The setting is per market, not per app language, so an Azerbaijani-language user elsewhere and an English-language user in Azerbaijan follow the market (Sulaman, ruling change 3). Everywhere else there is no checkbox.

**Statement text:** the ruling (change 4) adds the words "which can show health information" after "lab reports"; Halimat's final wording is in the table below and in [other screens, Consent ruling copy](other-screens.md); Seima updates the AZ and JA drafts in 15.6. The UK reading needs the line to name health information.

**Turning the health-data consent off (cascade; ruling 3):** in Me → Privacy and data, turning off the health-data consent also stores an `ai_logging` row with `granted = false` (same moment, same outbox push, the health row first). Its existing dialog adds one line: "AI reading of photos and voice will turn off too." (Halimat writes the key; Seima translates). From then on everything in 15.4 "Turn off" applies to AI reading too: in-flight results are dropped, nothing is sent. **Turning the health-data consent back on never restores AI reading:** the AI row stays off, and the next tap of an AI feature runs the 15.1 order again: the AI consent screen, preceded by the health-data screen if that consent is off at the time. (The ruling says "shows both screens"; read here as "each missing consent is asked again, health first", since re-asking a consent the user just gave adds nothing. Dr. Fatima to confirm.)

| Key | English (final, pending counsel) |
|---|---|
| `aiConsent.title` | Photo and voice logging uses AI |
| `aiConsent.intro` | To read your meal photos and lab reports, and the text of what you say or type, we send them to an AI service. |
| `aiConsent.who` | **Who reads it:** {AI_VENDOR_NAME}, an AI company that works for us. It reads them in {AI_REGION}. |
| `aiConsent.what` | **What it reads:** only what you send, to pick out foods, drinks, activities or the numbers on a lab report. It never judges your mood and never receives a recording of your voice. |
| `aiConsent.kept` | **What's kept:** the photo, file or text is deleted straight after reading. Neither we nor {AI_VENDOR_NAME} keep it, and it is never used to train AI. We save only what you check and confirm. |
| `aiConsent.lab` | **Lab reports:** the AI sees the whole page, which may show your name. You can cover it before you take the photo. Only the numbers you confirm are saved. |
| `aiConsent.choice` | **Your choice:** you can always choose foods or type numbers yourself instead. You can turn this off at any time in Me → Privacy and data. |
| `aiConsent.readMore` | Read more |
| `aiConsent.statement` | By tapping “Agree and continue”, I agree that Hale sends my meal photos, text I say or type for reading and lab reports, which can show health information, to {AI_VENDOR_NAME} to be read, as described above. |
| `aiConsent.statementCheckbox` | I agree that Hale sends my meal photos, text I say or type for reading and lab reports, which can show health information, to {AI_VENDOR_NAME} to be read, as described above. (Checkbox variant, Azerbaijan.) |
| `aiConsent.tickBoxError` | Tick the box to continue. |
| `aiConsent.agree` (string 273, exists) | Agree and continue |
| `aiConsent.decline.food` = `snap.chooseFoodsInstead` | Choose foods instead (from Snap or say and from the gallery) |
| `aiConsent.decline.drinks` = `common.notNow` | Not now (from the Drinks card voice button; returns to the card) |
| `aiConsent.decline.lab` | Type the numbers instead (from lab report import) |
| `aiConsent.changed` (only after a major version change, first line above the title's text) | We've changed how AI reading works. Please read this and agree again to keep using it. |
| `aiConsent.countryChanged` (only after a change of country, in the same place; RF-172) | You changed your country, so we're asking you again. Until you agree, AI reading is off. |

**[Changed 6 Dec 2026, Halimat, RF-05/RF-06. Hirao confirmed that "Say it" uses the phone keyboard's dictation: no audio is recorded or sent.]** `aiConsent.intro`, `aiConsent.what`, `aiConsent.kept`, `aiConsent.statement`, `aiConsent.statementCheckbox` and, in Read more, "What is sent" (`aiConsent.more.sent.body`) and "How long" (`aiConsent.more.howLong.body`) now use **Dr. Fatima's signed English word for word** ([review-sprint rulings 2.1](../compliance/review-sprint-rulings-2026-12-06.md#21-rf-05-ai-reading-consent-aiconsent)). The title stays. **Minor version** (`0.1` → `0.2`), so nobody is asked to agree again **(counsel to verify)**. **String change:** Sulaman updates `en.ts`; Seima updates AZ and JA (15.6), and Dr. Fatima checks them.
**Read more** (pushes a text page inside the sheet, back arrow; `aiConsent.more.*`; the same text goes into the privacy policy's AI section):

> **Why we use AI:** so you can log a meal, a drink or a lab report in a few seconds. AI reading is optional; every log can also be made by tapping or typing.
>
> **What is sent:** the photo or file, or the text you say or type for reading, and the app language. Not your name, email, score or Apple Health or Health Connect data. A lab report photo shows whatever is printed on it.
>
> **Who and where:** {AI_VENDOR_NAME}, {AI_VENDOR_ADDRESS}. It processes your request in {AI_REGION} under a contract (a data processing agreement) that allows no other use. {TRANSFER_LINE_IF_NEEDED}
>
> **How long:** the photo, file or text is deleted from our servers and by {AI_VENDOR_NAME} straight after reading, usually within a minute. Only the items you confirm are saved to your account. A lab report photo or file is used only to read its numbers, then deleted. The app doesn't keep a copy on your phone or in your account. We keep a count of AI logs (date, kind, your plan and whether it worked, never the content) for 35 days, for the daily limits and support questions.
>
> **[Changed 5 Dec 2026, founder decision 67, Halimat: `aiConsent.more.howLong.body`. Removed "If you choose to keep a lab report file, it is stored encrypted in your account until you delete it."; added "A lab report photo or file is used only to read its numbers, then deleted. The app doesn't keep a copy on your phone or in your account." **Signed off by Dr. Fatima, 5 Dec 2026** (health-numbers ruling section 7, with "photo or file" since lab import also takes PDFs): a minor version. Seima may now change AZ/JA; Sulaman changes `en.ts`.]**
>
> **Your rights:** you can turn this off at any time in Me → Privacy and data. Turning it off stops new reads straight away; it doesn't undo reads already made. The logs you confirmed stay until you delete them or your account.
>
> **Legal basis:** your explicit consent. {MARKET_LEGAL_LINE} **(verify per market)**

Placeholders, as in the [Health Connect policy section 3.1](../compliance/privacy-policy-health-connect.md#31-placeholders-and-lines-waiting-on-someone): `{AI_VENDOR_NAME}`, `{AI_VENDOR_ADDRESS}` and `{AI_REGION}` wait for the vendor choice after the spike (PRD open question 6, decision 32) and its signed DPA (checklist 5 and 9). Example form for the region: "the European Union". `{TRANSFER_LINE_IF_NEEDED}` and `{MARKET_LEGAL_LINE}` wait for counsel. **Until they are filled, this screen may not be shown to real users:** development and test builds show the raw `{AI_VENDOR_NAME}` token (so nobody mistakes it for final text; no test banner), run only against the fake vendor, and record consent versions with major 0, now `0.3-{country}` (RF-172). Before 2 January 2027 that was `0.2-{lang}`, and before 6 December 2026 **`0.1-en`, `0.1-az` and `0.1-ja`** (`0.1-{lang}`, [consent ruling 1](../compliance/consent-ruling-2026-11-30.md#1-test-consents-as-01-en-01-az-01-ja); this replaces `0.x-test`). Major 0 means "not real": `aiConsent.requiredMajor` is at least 1 wherever a real vendor runs, so a major-0 grant gets `consent_required` there; `AI_ALLOW_FAKE_VENDOR` is never set on production; a project that ever accepted major 0 has those rows deleted before real users arrive, or isn't used for launch. The first real text is `1.0`, and a 0.x number is never used for a different draft (corrections to the same draft may keep it while only the team has agreed to it) (Hirao's release checks, ruling change 2).

The claim "Neither we nor {AI_VENDOR_NAME} keep it, and it is never used to train AI" is allowed only if the signed contract gives **zero data retention** (including abuse-monitoring logs) and **no training**. If the chosen vendor keeps anything for any period, the sentence changes to say how long, and that is a major version (15.5). Gunduz confirms with the DPA before release **(verify)**.

### 15.3 What "No" does

- The secondary button ("Choose foods instead", "Not now" or "Type the numbers instead") stores a `consents` row with `granted = false` and the version shown, then opens the tap route: the check-in Food card chips, back to the Drinks card, or the lab number pad. Nothing is captured, nothing is sent, nothing counts toward the AI limit. If the "no" can't be stored, the screen stays open and says so, because an old "yes" could count again later (RF-172); ✕ still closes it.
- **Close ✕, swipe down or Android back** store nothing and return to where the user was.
- No "Are you sure?", no reminder, no badge, no limit sheet, no change on the Snap or say screen: "Take a photo" and "Say it" stay where they are. Tapping one again shows this screen again (the user asked for it). The app never brings it up by itself.
- Everything else works the same: check-ins, the score, Plus. A Plus user who says no keeps all other Plus features.

### 15.4 Withdrawing it in Me

- **Me → Privacy and data** has its own row: "AI reading of photos and voice" (`me.privacy.aiReading`), status "On" or "Off", and one line under it: "Meal photos, voice and lab reports are read by {AI_VENDOR_NAME}." (`me.privacy.aiReadingHelper`).
- **Turning it off** opens one small dialog (no red):
  - Title: "Turn off AI reading?" (`me.privacy.aiOff.title`)
  - Body: "Photos, voice and lab reports won't be sent for reading. What you've already saved stays. You can still choose foods and type numbers." (`me.privacy.aiOff.body`)
  - Primary "Turn off" (`me.privacy.aiOff.confirm`), secondary "Keep on" (`me.privacy.aiOff.cancel`).
- "Turn off" stores `granted = false` at once, on the phone, and syncs. From that moment the phone sends nothing; a result that arrives afterwards (a read already in flight) is dropped and never shown; a photo still in memory is released. The server refuses new reads (`ai-extract` already answers 403 `consent_required`).
- **Saved logs stay.** They are the user's confirmed answers, held under the health-data consent; the dialog says so. Deleting them is in the normal places (change a day's answers, Me → Privacy and data → delete my account). The `ai_log_attempts` counts (no content) age out after 35 days.
- **Turning it back on** never flips the toggle silently: it opens the consent screen (15.2) at the current version, and only "Agree and continue" turns it on. If the health-data consent is off, turning this on opens the health-data consent first (15.1).
- **Turning the health-data consent off turns this off too** (cascade, 15.2); turning health back on leaves this off.
- **[Added 2 Jan 2027, RF-170] "Paused":** while the health agreement waits for a new answer, a "yes" to AI reading that counts again afterwards shows as "Paused", not "Off". Rule and texts: [other-screens, "Your country" 6](other-screens.md#your-country-22-dec-2026-halimat).

### 15.5 Versioning

- **[Changed 2 Jan 2027, RF-172]** `consent_version` is `{major}.{minor}-{country}`, for example `1.0-az`, `1.0-uk`, `1.0-ww`, as for the health agreement. The language is saved next to it, in `language`. The six countries of one version carry the same number. Each version's full text, per country and language, is kept in the repository, so we can show exactly what a person agreed to. An answer without a language is from before this change and never counts: its `-az` meant the language.
- **Another country** (asked again, with the `aiConsent.countryChanged` line, on the next tap of an AI feature or when turned on in Me; not straight after the health agreement): a "yes" counts only for the saved country. Nothing is stored when the country changes, so going straight back makes the old "yes" count again, if it is still the latest answer. Rules: [RF-172](../architecture/rf172-ai-agreement-country.md).
- **Major** (asked again, with the `aiConsent.changed` line, on the next tap of an AI feature): a new, added or replaced vendor; a new region; a new kind of content sent (for example typed text, PDFs, or a new feature that uses the AI); any retention or training change; any new use such as human review. A vendor name is part of the text, so a vendor change is always major.
- **Minor** (not asked again): wording or translation fixes that don't change the meaning, reviewed by Dr. Fatima and Seima.
- **Server check (Gunduz):** `ai-extract` today checks only that the latest `ai_logging` row is a grant (`has_consent`). It must also check that the granted version's major is at least `aiConsent.requiredMajor` (config, starts at 1). An older grant gets `consent_required`, and the phone shows the consent screen with the "changed" line. **Since RF-172** it also checks the language and that the country is the saved one (`user_settings.consent_market`).
- **Release check:** the version in the app strings, the privacy policy's AI section and the stored rows match; no placeholder is left.

### 15.6 Strings for Seima (AZ and JA drafts)

Drafts by Dr. Fatima for Seima's review and the native reviewers (flag LEGAL on every row). Rules: no suffix on a placeholder (AZ "{AI_VENDOR_NAME} şirkətinə", never "{AI_VENDOR_NAME}-a"); "Me" is Profil / マイページ (G38); "AI" is "süni intellekt" / 「AI」 (G48); JA avoids 「あなた」 (batch 2 row 62); JA 「検査結果」 only with 「用紙」 (G13 note, batch 2 row 275); "Privacy and data" in AZ and JA is a draft and must match the Me screen strings.

**Superseded drafts (6 Dec 2026, Halimat).** Rows marked **SUPERSEDED** still speak of voice recordings ("səs yazısı", 「録音」) or follow English that has since changed (15.2, ruling 2.1). Seima redoes them from the new English after Dr. Fatima's English check; Dr. Fatima then checks AZ and JA. Don't ship them as they are. Not translated here.

| Key | AZ (draft) | JA (draft) |
|---|---|---|
| `aiConsent.title` | Şəkil və ya səslə qeyd süni intellektlə işləyir | 写真や声での記録にはAIを使います |
| `aiConsent.intro` **SUPERSEDED** (English changed) | Yemək şəkillərinizi, dediklərinizi və analiz cavablarınızı oxumaq üçün onları süni intellekt xidmətinə göndəririk. | 食事の写真、話した内容、検査結果の用紙を読み取るために、AIサービスに送ります。 |
| `aiConsent.who` | **Kim oxuyur:** bizim üçün işləyən süni intellekt şirkəti, {AI_VENDOR_NAME}. Oxunma yeri: {AI_REGION}. | **読み取る会社：**当社の委託先のAI企業、{AI_VENDOR_NAME}です。読み取りは{AI_REGION}で行います。 |
| `aiConsent.what` **SUPERSEDED** (English changed) | **Nəyi oxuyur:** yalnız göndərdiyinizi; yeməkləri, içkiləri, fəaliyyətləri və ya analiz cavabındakı rəqəmləri tapmaq üçün. Əhvalınızı və ya səsinizin tonunu heç vaxt qiymətləndirmir. | **読み取る内容：**送ったものだけです。食べ物、飲み物、活動、検査結果の用紙の数値を読み取ります。気分や声の調子を判断することはありません。 |
| `aiConsent.kept` **SUPERSEDED** (says recordings) | **Nə saxlanılır:** şəkil, səs yazısı və ya mətn oxunandan dərhal sonra silinir. Nə biz, nə də {AI_VENDOR_NAME} onu saxlamır və o, heç vaxt süni intellekti öyrətmək üçün istifadə olunmur. Yalnız yoxlayıb təsdiqlədiyinizi saxlayırıq. | **保存されるもの：**写真・録音・テキストは、読み取り後すぐに削除されます。当社も{AI_VENDOR_NAME}も保存せず、AIの学習にも使いません。保存するのは、ご自身で確認して確定した内容だけです。 |
| `aiConsent.lab` | **Analiz cavabları:** süni intellekt bütün səhifəni görür, orada adınız ola bilər. Şəkli çəkməzdən əvvəl adınızı örtə bilərsiniz. Yalnız təsdiqlədiyiniz rəqəmlər saxlanılır. | **検査結果の用紙：**AIはページ全体を読み取るため、お名前が写ることがあります。撮影の前にお名前を隠すこともできます。保存されるのは、確定した数値だけです。 |
| `aiConsent.choice` | **Seçim sizindir:** həmişə yeməkləri özünüz seçə və ya rəqəmləri özünüz yaza bilərsiniz. Bunu istənilən vaxt Profil → Məxfilik və məlumatlar bölməsində söndürə bilərsiniz. | **選べます：**いつでも、食べ物を選んだり数値を入力したりして記録できます。この設定は、マイページ →「プライバシーとデータ」でいつでもオフにできます。 |
| `aiConsent.readMore` | Ətraflı | 詳しく見る |
| `aiConsent.statement` **SUPERSEDED** (says recordings; also used for `statementCheckbox`) | "Razıyam, davam edin" düyməsinə toxunmaqla Hale tətbiqinin yemək şəkillərimi, səs yazılarımı, oxunmaq üçün yazdığım mətni və analiz cavablarımı yuxarıda deyildiyi kimi oxunması üçün {AI_VENDOR_NAME} şirkətinə göndərməsinə razılıq verirəm. | 「同意して続ける」をタップすると、上記のとおり、Haleが食事の写真、音声の録音、読み取り用に入力したテキスト、検査結果の用紙を{AI_VENDOR_NAME}に送って読み取ることに同意します。 |
| `aiConsent.decline.lab` | Əvəzində rəqəmləri yazın | 数値を入力する |
| `aiConsent.changed` | Süni intellektlə oxuma qaydasını dəyişmişik. İstifadəyə davam etmək üçün bunu oxuyun və yenidən razılıq verin. | AIによる読み取りの方法が変わりました。引き続き使うには、内容を確認して、あらためて同意してください。 |
| `me.privacy.aiReading` | Şəkil və səsin süni intellektlə oxunması | AIによる写真・音声の読み取り |
| `me.privacy.aiReadingHelper` | Yemək şəkillərini, səsi və analiz cavablarını {AI_VENDOR_NAME} şirkəti oxuyur. | 食事の写真・音声・検査結果の用紙は、{AI_VENDOR_NAME}が読み取ります。 |
| `me.privacy.aiOff.title` | Süni intellektlə oxuma söndürülsün? | AIによる読み取りをオフにしますか？ |
| `me.privacy.aiOff.body` **SUPERSEDED, AZ only** (AZ says "səs yazıları", recordings; JA 「音声」 is fine) | Şəkillər, səs yazıları və analiz cavabları oxunmaq üçün göndərilməyəcək. Artıq saxladıqlarınız qalır. Yeməkləri seçə və rəqəmləri yaza bilərsiniz. | 写真・音声・検査結果の用紙は、読み取りのために送られなくなります。すでに保存した記録はそのまま残ります。食べ物を選んだり、数値を入力したりする記録は引き続き使えます。 |
| `me.privacy.aiOff.confirm` | Söndürün | オフにする |
| `me.privacy.aiOff.cancel` | Açıq saxlayın | オンのままにする |

Seima's questions: is "analiz cavabı" what AZ users call the printout (same question as batch 2 row 275)? Does 「委託先」 read naturally to older JA users, or is 「当社が依頼している」 better? The AZ agreement line is long (about 230 characters): split into two sentences if the native reviewer prefers, keeping every item named. Read more text (`aiConsent.more.*`) is translated with the privacy policy, not in this batch.

### 15.7 Layout, accessibility and tests

- Full-height sheet. **At every text size the title, explanation, agreement line (or tick box) and buttons scroll together; only ✕ stays fixed (RF-169).** The sheet opens at the top. The agreement line is directly above "Agree and continue", and "no" is directly below it at the same size. Only "Tick the box to continue." or the save error may come between the line and the button, and it scrolls into view. Nothing is truncated.
- **Tick box (RF-174, 24 Dec 2026, Halimat; approved by Dr. Fatima, 24 Dec 2026):** the square stands beside the **last** line of the agreement text, at every text size ([design README 5](README.md#5-accessibility)). In Azerbaijani at 200% the text is taller than a small phone, so a square beside the first line can't be seen from the button. Now the person reaches the square after reading the text, and sees it empty or ticked just above "Tick the box to continue." and "Agree and continue". Nothing else changes: it starts empty, only the person's tap ticks it, a tap anywhere in the box ticks or unticks it, and there are no new words. For a screen reader, the text and the square stay one tick box. The page doesn't scroll when the box is tapped.
- Screen reader order: Close, title, intro, the five paragraphs, Read more, agreement line, Agree and continue, the secondary button. Focus starts on the title.
- No timers, no countdown, no colour-only meaning, no pre-selection.

Test cases (for Malik):

1. Fresh install, first tap of "Take a photo": consent screen before any system prompt; "Agree and continue" → camera prompt; a `consents` row `ai_logging`, granted, version `1.0-uk` for the United Kingdom, language `en`, with a timestamp.
2. "Choose foods instead": row with `granted = false`; the Food card chips open; no AI call; Free count unchanged.
3. Close ✕ on the consent screen: no row; back on the Snap or say screen.
4. Declined, then "Say it": the consent screen appears again; no other reminder anywhere in the app.
5. Consent given offline, then online: the `consents` row reaches the server before the first `ai-extract` call; no `consent_required`.
6. Withdraw in Me → "Turn off": next tap of "Take a photo" shows the consent screen; the toggle back on opens the consent screen, never flips silently.
7. Withdraw on phone A while phone B is on "Reading": B's result is dropped, the consent screen opens on B, the read doesn't count.
8. `aiConsent.requiredMajor` set to 2 with a stored `1.0` grant: `consent_required`; the screen shows the "changed" line; a new `2.0-{country}` row after agreeing.
9. Lab report import (first AI use): the same screen, secondary "Type the numbers instead".
10. Release build with any `{AI_…}` placeholder in the strings: build check fails.
11. AZ and JA at 200% text on 360 x 800: nothing truncated; everything can be reached by scrolling.
12. Consent order and cascade (decision 44, consent ruling 3):
    - a. Health-data consent off, tap "Take a photo": the health-data consent screen opens first; agreeing opens the AI consent screen; agreeing there opens the camera prompt. Two `consents` rows, health data first, and the outbox pushes them in that order.
    - b. Health-data consent off, tap "Take a photo", then decline the health-data consent (secondary, close or Android back): no AI screen, no `ai_logging` row, back on the Snap or say screen; "Choose foods instead" still works. Same from the Drinks card microphone and lab report import.
    - c. Both consents on, turn the health-data consent off in Me: the dialog shows "AI reading of photos and voice will turn off too."; confirming stores health `granted = false` and `ai_logging` `granted = false`; the AI row in Me shows "Off"; a read in flight is dropped and not shown.
    - d. After c, turn the health-data consent back on: the AI row stays "Off" and no `ai_logging` grant is written; the next tap of "Take a photo" shows the AI consent screen (no camera prompt until the user agrees).
    - e. Server: `ai-extract` with a health-data denial as the latest health row and an `ai_logging` grant still refuses with `consent_required`. The same after a later health-data grant, until there is a new `ai_logging` grant (RF-164).
    - f. Test build: agreeing records `0.3-{country}` and the language, never `0.x-test`. On a project with `requiredMajor` 1 (production), a `0.x` grant gets `consent_required`.
    - f2. Change the country with AI reading on: the next tap of "Take a photo" shows the AI consent screen with "You changed your country…". Change straight back instead: no question. Say no in the new country and go back: still off.
    - g. Default market, every text size up to 200% on 360 x 800 (EN, AZ, JA): the agreement line is directly above "Agree and continue" and "no" directly below; both buttons can be reached.
    - h. Azerbaijan market setting on: one unticked checkbox carries the agreement line; "Agree and continue" is never disabled; tapping it unticked shows "Tick the box to continue." and stores nothing; ticked then "Agree and continue" stores a grant; ticked then the secondary action stores `granted = false`. With the setting off, no checkbox. In Azerbaijani at 200% on an iPhone SE, scrolled to the end: the square is in view with "Agree and continue", also while "Tick the box to continue." shows, and a tap on the text visibly ticks it (RF-174).

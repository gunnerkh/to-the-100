# Daily check-in and snap/say logging

| | |
|---|---|
| Goal | Keep the score current in about 20 seconds a day |
| Entry points | Home "Start check-in"; daily reminder; Home "Snap or say a meal" |
| Related | [PRD F3, F4](../product/prd.md), [scoring spec 6.2, 6.8, 6.10](../scoring/scoring-spec.md) |

## Daily check-in

Opens as a full-screen sheet. One scrolling screen of cards, in this order. A sticky "Done" button sits at the bottom and becomes active as soon as one card is answered.

### Card A: Sleep confirm (only when no sleep data arrived)
- "Last night" · "Slept about 23:30 to 07:00?" pre-filled from the user's usual times.
- Buttons: "Yes" · "Change" (opens two time pickers: fell asleep, woke up).
- Optional row: "How rested do you feel?" five faces.

### Card B: Mood (always)
- "How do you feel today?"
- Five face buttons with labels under each: Very low · Low · Okay · Happy · Very happy ([glossary G28-G32](../process/glossary.md#5-levels-and-mood-faces)). Faces never reuse the level words "Good" or "Great".
- Labels wrap to 2 lines under the face, never truncate (Azerbaijani "Bir az qəmgin", Japanese 「とても元気」). At 200% text the five faces become a vertical list of full-width answer buttons (face, then label), each at least 56 pt tall.
- Optional link after choosing: "What's affecting it?" Tapping it opens the chips in place: Work · Sleep · Family · Health · Money · Other. (The chips don't appear automatically: they added about 150 pt and pushed the Food card off the first screen.)
- Small link, always visible, on the same row: "Need help?" It never depends on the face chosen.

### Card C: Drinks (drinkers only)
- "Drinks today"
- Answer buttons: None · 1 · 2 · 3 or more ("3 or more" opens a stepper).
- Helper line with local pictures. **Every picture labelled "1 drink" must contain 10 g of pure alcohol** ([scoring spec 6.8](../scoring/scoring-spec.md), glossary G52). Common containers that hold more are shown with their drink count, so users don't under-count. All sizes **(verify)**; strings go through Seima's workflow:

  | Language | Helper line | "1 drink" pictures (about 10 g) | Common containers shown with their count |
  |---|---|---|---|
  | EN | "1 drink = a small beer (250 ml), a small glass of wine (100 ml) or a single shot (30 ml)" | Beer 5% 250 ml · wine 12% 100 ml · spirits 40% 30 ml | 330 ml beer can about 1.3 · 350 ml can about 1.4 · 500 ml beer (pint-ish) about 2 · 150 ml glass of wine about 1.4 |
  | AZ | "1 içki = kiçik pivə (250 ml), kiçik qədəh şərab (100 ml) və ya bir kiçik rümkə araq (30 ml)" | Pivə 5% 250 ml · şərab 12% 100 ml · araq or konyak 40% 30 ml | 0,5 l pivə təxminən 2 · 150 ml şərab təxminən 1,4 · 50 ml rümkə araq təxminən 1,6 |
  | JA | 「1ドリンク＝純アルコール10g（ビール250ml・日本酒80ml・焼酎（25%）50ml）」 | ビール 5% 250 ml · 日本酒 15% 80 ml · 焼酎 25% 50 ml · ウイスキー 40% 30 ml（ハイボール1杯） | 350ml缶ビール 約1.4 · 500ml缶ビール 約2 · 日本酒1合（180ml）約2 · チューハイ350ml缶：5%で約1.4、7%で約1.9、9%で約2.5 |

  Formula used: grams = ml × ABV × 0.789. A 350 ml can of 5% beer is 350 × 0.05 × 0.789 ≈ 13.8 g ≈ 1.4 drinks. AZ uses a decimal comma (1,4); JA and EN use a point. Count labels say "about" (AZ "təxminən", JA 「約」) and never imply precision.
- Voice alternative: microphone icon inside the card. Voice and photo logs are converted with the same strength table ([labelling guide](../ai/labelling-guide.md)).

### Card D: Food (always)
- Question 1: "What did you have today?" Multi-select chips with small icons: Vegetables · Fruit · Whole grains · Beans or soy · Nuts or seeds · Fish · Healthy oils · None of these.
- Question 2: "Any of these today?" with a helper line naming the foods, so "these" is clear before answering. Yes · No. "Yes" reveals chips: Processed meat · Sugary drinks · Fried or fast food · Sweets · Very salty food.
- If meals were already logged by photo or voice today, the chips arrive pre-selected with a note "From your meal photos".
- Button inside the card: "Snap or say a meal".

### Card E: Smoke-free (quit mode only)
- "Smoke-free today?" Yes · I slipped. "I slipped" shows: "That's okay. Every smoke-free day still counts."

### After Done
- The sheet closes and Home shows the Today ticks updated.
- A small toast: "Check-in done. See you tomorrow." No confetti.
- Extras: on Sundays and on days the user has Extras turned on, a compact row appears above Done: "Anything extra today?" with Extras chips (Water goal · Sunscreen · Time outdoors · Sauna · Mindful minutes · Hobby). Optional.

### Rules
- Every card needs an explicit answer or is left blank; a blank card is "not answered", never "no".
- The check-in can be reopened and changed until midnight.
- Under the sticky Done button, a small line "2 of 3 answered". It is information only; Done works after one answer.
- After the last answer in a card, the list scrolls so the next card's title is at the top (a jump, not an animation, when reduced motion is on).

### Large text (150% and up)
- Mood faces become a vertical list of full-width answer buttons (face, then label), each at least 56 pt tall.
- Chips wrap one or two per row; nothing truncates. The whole check-in is about 3-4 screens at 200%, so Done stays sticky and the user can stop after any card.
- Frames C3-C4 in the wireframes.
- Under 30 seconds for three cards, tested with users aged 60+.

## Snap or say

Opens from Home or from the Food card. One screen with two large buttons: "Take a photo" and "Say it", and a text button "Choose foods instead". Below, a short line: "We'll pick out the foods. You check them."

> **The confirm screen now has its own spec: [snap-confirm.md](snap-confirm.md)** (item chips with "Change" and "Remove", "Not sure" items, add an item, drinks with the 10 g count, the free-plan counter, offline and error states, 200% text). Where this page and snap-confirm.md disagree, snap-confirm.md wins. Wireframes: [snap-confirm.html](wireframes/snap-confirm.html).

### Photo
1. Camera opens (or "Choose from gallery").
2. "Reading your meal…" for up to 5 seconds, then "Still reading…"; time-out at 15 seconds.
3. **Confirm screen:** see [snap-confirm 3-5](snap-confirm.md#3-confirm-screen-layout).
4. Buttons: "Looks right" (primary) · "Retake photo".
5. The photo is deleted on the server right after reading. Small text: "Photo deleted after reading."

### Voice
1. Large microphone button; "Tell us what you ate, drank or did" with examples: "Lentil soup, bread and a salad" · "Two beers with friends" · "Walked for 40 minutes".
2. Live transcript shown while speaking.
3. **Confirm screen:** sections Food · Drinks · Activity · Time with people, only those with items ([snap-confirm 3](snap-confirm.md#3-confirm-screen-layout)).
4. Audio deleted after reading.

### AI rules (shown or enforced)
- Label on the sheet: "AI read this. Check it looks right." ([glossary G48](../process/glossary.md#7-logging-and-ai)). It sits at the top of the sheet, under the title, and wraps to 2-3 lines in Azerbaijani; never truncated.
- The sheet has one primary button, "Looks right". Secondary: "Retake photo" for photos, "Say it again" for voice. Results show only the sections that were found.
- At large text (150% and up) the sheet opens at full height. The AI label stays first, the photo thumbnail moves to the end at 56 pt, and both buttons stay in the footer while the chips scroll.
- Never shows calories, portion sizes or nutrition advice. Drinks show their size and drink count only ([snap-confirm 5](snap-confirm.md#5-drinks)).
- Never suggests or records a mood from the voice.
- Free plan: on the 4th attempt of the day, **before** the camera or microphone opens, the limit sheet says "You've used today's 3 AI logs. Choose the foods instead, or get unlimited logs with Plus." with "Choose foods" (primary) and "See Plus" (secondary). Only saved photo and voice logs count; lab report photos never count ([snap-confirm 6](snap-confirm.md#6-free-plan-counter-3-ai-logs-a-day)).
- Errors: "Couldn't read this photo. Try again in better light, or choose the foods instead." / "Didn't catch that. Try again or type it." ([snap-confirm 7](snap-confirm.md#7-states)).
- Offline: the two AI buttons stay visible with the words "Needs internet" and "Choose foods instead" becomes primary ([snap-confirm 7.1](snap-confirm.md#71-offline)).

## Localisation
- Food chip icons and examples per language (for example Azerbaijani: dolma counts as vegetables, and plov made with white rice is neutral; Japanese: miso soup counts as soy and as very salty food, natto as soy).
- The AI test set must include the top 50 everyday dishes for each launch language (see PRD F4 accuracy target).

## Wireframes
[check-in-and-review.html](wireframes/check-in-and-review.html), sections 1-2: check-in and the first snap/say confirm sheet at 390 x 844 and 360 x 800, default and 200% text. The confirm screen in section 2 is replaced by [snap-confirm.html](wireframes/snap-confirm.html) (K1-K17).

## Acceptance
- A tester aged 60+ completes a three-card check-in in under 30 seconds on first try.
- AI confirm sheet is usable at 200% text size.
- No sensitive words appear in the toast or any notification.

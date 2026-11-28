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
- Helper line with a local picture: "1 drink = a small beer, a glass of wine or one shot" (language-specific). Every picture must equal 10 g of alcohol ([glossary G52](../process/glossary.md#8-food-and-drink)): roughly beer 250 ml, wine 100 ml, sake 80 ml, spirits 30 ml. A 350 ml beer can or a chuhai can is more than 1 drink, so they are not used as the "1 drink" picture. Dr. Fatima to confirm the sizes.
- Voice alternative: microphone icon inside the card.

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

Opens from Home or from the Food card. One screen with two large buttons: "Take a photo" and "Say it". Below, a short line: "We'll pick out the foods. You check them."

### Photo
1. Camera opens (or "Choose from gallery").
2. "Reading your meal…" for up to 5 seconds.
3. **Confirm sheet:** the photo thumbnail and the detected food groups as selected chips ("Beans or soy · Whole grains · Vegetables"), plus "Limit" chips if found. The user can tap to remove or add chips.
4. Buttons: "Looks right" (primary) · "Change foods".
5. Photo deleted after the result is saved. Small text: "Photo deleted after reading."

### Voice
1. Large microphone button; "Tell us what you ate, drank or did" with examples: "Lentil soup, bread and a salad" · "Two beers with friends" · "Walked for 40 minutes".
2. Live transcript shown while speaking.
3. **Confirm sheet:** grouped results: Food groups · Drinks · Activity · Time with people. Each item editable.
4. Audio deleted after the result is saved.

### AI rules (shown or enforced)
- Label on the sheet: "AI read this. Check it looks right." ([glossary G48](../process/glossary.md#7-logging-and-ai)). It sits at the top of the sheet, under the title, and wraps to 2-3 lines in Azerbaijani; never truncated.
- The sheet has one primary button, "Looks right". Secondary: "Change foods" for photos, "Say it again" for voice. Voice results show only the groups that were found.
- At large text (150% and up) the sheet opens at full height. The AI label stays first, the photo thumbnail moves to the end at 56 pt, and both buttons stay in the footer while the chips scroll.
- Never shows calories, portion sizes or nutrition advice.
- Never suggests or records a mood from the voice.
- Free plan: after the third AI log of the day, the sheet says "You've used today's 3 AI logs. Choose the foods instead, or get unlimited logs with Plus." with "Choose foods" (primary) and "See Plus" (secondary).
- Errors: "Couldn't read this photo. Try again in better light, or choose the foods instead." / "Didn't catch that. Try again or type it."
- Offline: buttons disabled with "Needs internet. You can still choose the foods."

## Localisation
- Food chip icons and examples per language (for example Azerbaijani: dolma counts as vegetables, and plov made with white rice is neutral; Japanese: miso soup counts as soy and as very salty food, natto as soy).
- The AI test set must include the top 50 everyday dishes for each launch language (see PRD F4 accuracy target).

## Wireframes
[check-in-and-review.html](wireframes/check-in-and-review.html), sections 1-2: check-in and the snap/say confirm sheet at 390 x 844 and 360 x 800, default and 200% text.

## Acceptance
- A tester aged 60+ completes a three-card check-in in under 30 seconds on first try.
- AI confirm sheet is usable at 200% text size.
- No sensitive words appear in the toast or any notification.

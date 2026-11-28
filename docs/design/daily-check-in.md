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
- Five face buttons with labels under each: Very low · Low · Okay · Good · Great.
- Optional chips after choosing: "What's affecting it?" Work · Sleep · Family · Health · Money · Other.
- Small link, always visible: "Need help?"

### Card C: Drinks (drinkers only)
- "Drinks today"
- Answer buttons: None · 1 · 2 · 3 or more ("3 or more" opens a stepper).
- Helper line with a local picture: "1 drink = a small beer, a glass of wine or one shot" (language-specific; Japan shows a 350 ml can of beer, a small glass of sake, a chuhai can).
- Voice alternative: microphone icon inside the card.

### Card D: Food (always)
- Question 1: "What did you have today?" Multi-select chips with small icons: Vegetables · Fruit · Whole grains · Beans or soy · Nuts or seeds · Fish · Healthy oils · None of these.
- Question 2: "Any of these today?" Yes · No. "Yes" reveals chips: Processed meat · Sugary drinks · Fried or fast food · Sweets · Very salty food.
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
- Label on the sheet: "AI read this. Please check."
- Never shows calories, portion sizes or nutrition advice.
- Never suggests or records a mood from the voice.
- Free plan: after the third AI log of the day, the sheet says "You've used today's 3 AI logs. Choose the foods instead, or get unlimited logs with Plus." with "Choose foods" (primary) and "See Plus" (secondary).
- Errors: "Couldn't read this photo. Try again in better light, or choose the foods instead." / "Didn't catch that. Try again or type it."
- Offline: buttons disabled with "Needs internet. You can still choose the foods."

## Localisation
- Food chip icons and examples per language (for example Azerbaijani: dolma counts as vegetables, and plov made with white rice is neutral; Japanese: miso soup counts as soy and as very salty food, natto as soy).
- The AI test set must include the top 50 everyday dishes for each launch language (see PRD F4 accuracy target).

## Acceptance
- A tester aged 60+ completes a three-card check-in in under 30 seconds on first try.
- AI confirm sheet is usable at 200% text size.
- No sensitive words appear in the toast or any notification.

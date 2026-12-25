# Halimat (design): my view, 25 December 2026

**Would a 55-year-old open this every day? Not yet.** They could use it, but it looks like a well-made form, not something on their side. That is partly my doing: I wrote careful rules about states and wording, and never designed the look. The direction is right; the feeling is missing.

I saw 18 simulator screenshots: none of dark mode, Family, Progress or a finished check-in. For those I read the code.

## What works (my judgement)

- Large, clear text and buttons, no red, no blame (`6.2-home`, `4.5-same-link`).
- Home answers "what do I do now?" with one strong button (`6.2-home`).
- Privacy in three short lines (`7.1-health-agreement-100`).
- Large text reflows in three languages (`6.6-az-home`, `6.6-ja-home`).

## The biggest gaps

1. **No character.** White screens, grey outlined boxes, one blue (`20-me`, `0.5-six-areas-v18`). The colours file still says "Placeholder tokens", and visual style was left for "later in Figma". **Checked:** `theme.ts`, `docs/design/README.md`.
2. **The brand never reached the app.** The founder chose a warm sun and ring, and the icon is finished. The app sets no icon or launch screen: the icon waits for the overdue Hale name checks. **Checked:** `app.config.ts`, `brand/hale/README.md`, `status.md`.
3. **The first screen is cold** (`1.3-welcome`). My spec asks for "a calm illustration"; none was built. We ask "What do you want to stay healthy for?", and no later screen uses the answer. **Checked:** `onboarding.md`, `WelcomeStep.tsx`, search for `reasons`.
4. **A check-in gives little back.** A small message says "Check-in done. See you tomorrow.", and Home says nearly the same. No movement or vibration. The planned first-score count-up isn't built. **Checked:** `Toast.tsx`, `TodayCard.tsx`, `FirstScoreStep.tsx`.
5. **Two of four tabs are nearly empty.** Family is only a title. Progress is a title and sometimes a review row, without its designed empty message. **Checked:** `family.tsx`, `progress.tsx`.
6. **A new user sees a big "0"** where the score goes (`6.2-home`, "0 of 11"). It goes against our rule "never a zero". My spec, my mistake. *My judgement.*

Smaller: links out of line with the text above (`6.2-home`), different Back buttons, "check-/in" broken across lines (`0.5`).

**Designed, not built (checked):** Family, Progress charts, paywall, Areas to add, much of Me.
**Never designed (no file found):** launch screen, illustration style, vibration, store pictures.
**Dark mode** is built (`useThemeColors.ts`), but I haven't seen it, so I can't approve it.

## The 5 improvements that matter most

| | Improvement | Size |
|---|---|---|
| 1 | **One visual style from the sun icon:** warm background, soft filled cards, sun colours for decoration, blue for buttons. Welcome, Home and check-in first | Medium |
| 2 | **A better end to the check-in:** one true, specific line ("3 check-ins this week"), a gentle ring movement, a light vibration. No movement with reduced motion | Small to medium |
| 3 | **Use the person's "why"** on Home and in the weekly review. Dr. Fatima and Seima check the words | Small |
| 4 | **No empty rooms:** hide Family until it is built; give Progress its empty message, then a list of weeks | Small; list medium |
| 5 | **First impression:** icon, launch screen and Welcome picture now, store pictures after the new style. The icon has no name on it, so I'd use it in test builds without waiting | Small; store pictures medium |

## Do we need tests with real people?

**Yes, before more polishing.** The 15-person round on 18 January is still unapproved, and its recruiting dates have passed.

**Smallest useful test:** 5 people aged 50 to 70, one language, 20 minutes each, with made-up data. Three tasks: set up, do a check-in, say what the score means. Then ask: "Would you open this tomorrow? Why?" It finds big problems, not percentages. The other two languages follow.

## What to stop doing

- New specs for rare states, until the three main screens look right.
- Perfecting 200% text on screens nobody has tried. Keep the rule; fix what blocks people.
- Approving design from specs. I should approve from screenshots, light and dark.
- Treating "calm" as "nothing moves, nothing is warm".

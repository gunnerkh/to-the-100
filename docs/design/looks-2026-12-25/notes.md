# Two looks (Halimat, 25 Dec 2026)

**The founder chose A, Morning Garden, on 25 December 2026.** The same day they approved all 18 screens, light and dark, for building (decision 90). B stays here as the look not chosen; its bird and rays aren't used. I had recommended B.

## A: Morning Garden (chosen)

**Says:** "Take your time." Soft shapes, white cards, quiet colour.
**Sun, improved after the choice:** a thin arc on the ring shows the exact score, so 65 and 68 look different. The sun itself changes only a little, so a lower score never looks like a punishment.
**Risk:** may feel too quiet.

All main screens: [look-a.html](look-a.html), [screens-1.html](screens-1.html), [screens-2.html](screens-2.html). The same 18 in dark: [dark-1.html](dark-1.html), [dark-2.html](dark-2.html), [dark-3.html](dark-3.html); number 6 there is Home finished for the day. Values: [tokens.md](tokens.md).

## B: Sunny Bird (not chosen)

Bold type, yellow header, ink drawings, a small bird. The sun has 20 rays, one for every full 5 points. File: [look-b.html](look-b.html).

## Contrast in A (calculated by hand)

| | Light | Dark |
|---|---|---|
| Text on page | 13.0 | 15.0 |
| Secondary text, lowest | 5.8 | 6.2 |
| Main button text | 5.6 | 8.0 |
| Links on a card | 5.6 | 6.2 |
| Number on sun | 7.5 | 9.3 |
| Score arc on its ring | 3.2 | 4.3 |
| Control border, lowest | 4.2 | 3.4 |
| Card against the page | 1.1 | 1.3 |

## What stays the same

Layout order, one main button at most, no red, and words beside every colour.

## Answers for the build (Halimat, 25 Dec 2026)

1. **Past weeks:** the heading is "Past weeks", not "Past weekly reviews" as drawn: weeks without a review are in the list too (Dr. Fatima, 25 Dec). The first version is a list that doesn't open: no arrow, no button role. "This week's review · Continue" and "Change answers" stay above it, as today. The summary screen comes later. It lists 25 weeks at most. On a new signed-in phone it says "Loading…" until the first sync; offline, or after 30 seconds, "Couldn't load your past weeks." with "Try again", which starts the sync. When the sync succeeds, the list appears by itself.
2. **A past week without a score:** "—" in secondary text where the number goes. No reason, no "missed". The screen reader says "No score for that week" (new string: Seima for AZ and JA). A week without a focus shows only its dates.
3. **"All done for today. See you tomorrow."** stays on Home until the check-in day ends, as well as on the finished screen. The finished screen shows once; Home is where people look later.
4. **Large text, from 150% (the rules we have already):**
   - Score card: the sun on top at 150 pt with "out of 100" beside it, then "Your score", the status line and "How it works" below at full width. If "out of 100" doesn't fit beside the sun, it goes under it. The number stays inside the sun.
   - Faces: five full-width rows, face then word, each at least 56 pt high, with the tick at the end of the chosen row. "Very low" stays first.
5. **Launch screen:** a different size on Android is fine, a cut ring is not. Android shows only a circle two thirds as wide as the image, and the iPhone drawing reaches just past it. Use the geometry of `android-foreground.svg`, in the light and the dark colours.
6. **Finished check-in screen:**
   - It opens after the day's first Done, also when some cards are unanswered, and replaces the toast "Check-in done. See you tomorrow."
   - "Done" and Android Back do the same: they close it and show the screen the check-in was opened from, normally Home. Never back into the check-in.
   - Closing the check-in without Done doesn't open it.
   - After a later change the same day it doesn't open again: only the toast "Changes saved."
   - Screen reader: focus on the title; the drawing is hidden.

After part 1 (colours, shapes, buttons, tab bar):

7. **Tick box at large text:** below 150% beside the middle of its text. From 150% beside the **last** line, so the square, "Tick the box…" and the main button are close together. Not at the top: that moves the square further from the button. The same for every agreement with a tick box. Check on an iPhone SE at 200% that all three are in view after the tap.
8. **Quit plan, big line:** "Day 5" is 44/50, as drawn, growing to at most 1.25 times (55 pt). Before the quit date, "Starts {date}" is a longer line: 29/36, at most 1.5 times as today.
9. **Not drawn, approved as built:**
   - Input fields: `card` fill, `radius.answer`, and always the `border` edge.
   - Pop-ups keep a thin edge; it separates them from the page, above all in dark. Cards on a page still have none.
   - Outlined buttons on the page have the `card` fill, in light and dark.
10. **Sizes:** answer edges 1 and 3 points and tab label 14 are fine. Progress bars are 8 everywhere, also the setup bar, which is 6 today.

After the first pictures of the real app (iPhone 17 simulator):

11. **Lowest face ("Very low", "Very tired"):** closed, resting eyes instead of dots, so it differs from the second face at a glance. In the 44 x 44 drawing, no eye circles; three lines, width 2.6, round ends, `onSun`, no fill:
    - left eye `M11.5 19 Q15 22.5 18.5 19`
    - right eye `M25.5 19 Q29 22.5 32.5 19`
    - mouth `M16 31 Q22 27 28 31`
    - The other four faces don't change. Drawn in `screens-1.html` and `dark-2.html`.
12. **Launch screen:** sky blue, or navy in dark, stays. It continues the icon the person just tapped, and it is short.
13. **Check-in, approved as built:** alcohol answers on two rows (None, 1, 2, then 3 or more), faces 8 apart, "Need help?" and "Clear" stay, and the footer keeps its thin line.
14. **"Clear" must not move the answers when it appears.** Below 150% it stands at the end of the title row, with its room kept from the start. "Need help?" keeps its own row under the mood question. From 150% "Clear" stands under the title, as in daily check-in 9.
15. **Home, "Done ›":** approved. The arrow shows that the row opens. My drawing says only "Done"; the app is right.
16. **Before parts 1 and 2 are merged:**
    - **Tab bar:** the chosen tab has a filled icon for Home and Me, as drawn. Today the icon changes only in colour. Progress is a line icon and has no filled form: its label is weight 600 when chosen, and so are the others.
    - **Welcome:** the text is too spread out, which pushes the answers down. Gaps: drawing to "Hale" 12, "Hale" to the title 0, title to text 6, text to the question 12.
17. **Small, may come later:** the filled part of a progress bar has a round end, as drawn. "Step N of 9" shows only on steps 1 and 2 (onboarding rules); my drawing of step 9 is wrong there.

Area pages and Progress (Halimat, 25 Dec 2026):

18. **Picture beside an area's name:** Home's outline icon for every area, Sleep too; the filled moon in the drawings isn't used, it would break the set. Icon 28 in a round 56 circle, in `text`. The circle is `areaCircle`, the same for every area, never a level colour. The icon is decoration and hidden from the screen reader.
19. **Past weeks can't be loaded:** the error replaces only the list. The score card, "Continue" and "Change answers" stay visible.

## New, not in the app today

The finished check-in screen, the list of past weeks, drawn faces instead of emoji, and grouped rows in Me. The new person's Home line is the RF-192 proposal. Helpline details still need checking before release.

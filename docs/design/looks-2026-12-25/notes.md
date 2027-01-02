# Two looks (Halimat, 25 Dec 2026)

**The founder chose A, Morning Garden, on 25 December 2026.** The same day they approved all 18 screens, light and dark, for building (decision 90). B stays here as the look not chosen; its bird and rays aren't used. I had recommended B.

## A: Morning Garden (chosen)

**Says:** "Take your time." Soft shapes, white cards, quiet colour.
**Sun, improved after the choice:** a thin arc on the ring shows the exact score, so 65 and 68 look different. The sun itself changes only a little, so a lower score never looks like a punishment.
**Risk:** may feel too quiet.

All main screens: [look-a.html](look-a.html), [screens-1.html](screens-1.html), [screens-2.html](screens-2.html). The same 18 in dark: [dark-1.html](dark-1.html), [dark-2.html](dark-2.html), [dark-3.html](dark-3.html); number 6 there is Home finished for the day. Values: [tokens.md](tokens.md).

## B: Sunny Bird (not chosen)

Bold type, yellow header, ink drawings, a small bird. The sun has 20 rays, one for every full 5 points. The drawing was removed on 1 January 2027.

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

Part 5: setup, agreements, Me, health numbers, quit plan, Need help (Halimat, 26 Dec 2026). From reading the code beside the drawings, not from pictures of the app.

**Already done on main, don't redo:** all colours, type sizes and radii; buttons, input fields, answer buttons, tick box, pop-ups; Welcome; the setup bar (8 high); the phone drawing on the save step; the sun on the first score; "‹ Back" on Country, Crash reports, health number entry, the quit plan and area pages. The "can't open", lock and account gate screens use these parts: photograph them, change nothing unless something looks wrong.

**No new or changed texts in this part.** Need help, deletes and agreements keep their words and order.

Shared parts:

20. **One Back everywhere:** the area pages' `TopBar` look (chevron and "Back", weight 600, `accent`, no underline, 48 high; from 150% the chevron alone, 36). Use it in:
    - setup and sign-in (today an underlined link). "Skip" stays an underlined link at the end side; the bar stays below;
    - both delete screens, `SnapFrame` and Need help when pushed (today `arrow-back`). ✕ stays where a screen closes with ✕, 28, `accent`.
    - While busy it stays in place, disabled, in `secondaryText`. Test IDs stay. The screen reader says "Back".
21. **Gap under Back:** the title starts 8 below the Back row on every pushed screen. On area pages and the quit plan, the invisible 1 x 1 marker adds a second gap: move it inside another view.
22. **Small icons grow with the text:** drawn size × the text scale, at most 1.5 times, as `TopBar` does. For every chevron, tick and share icon beside text: Home's area rows, level pill, Progress, Why, How your score works, Me, Export, "Read more", "Fill in other days", chosen answers.
23. **Review bar:** filled to (this step ÷ all steps), so step 1 isn't empty; setup counts the same way. What the screen reader says stays ("0 of 9 screens done" is true on step 1).
24. **Japanese breaks:** keep スコアのしくみ (Home) and 数えられます (Sleep) whole, with word joiners (U+2060) when drawing the text, as Why does for dates. Same words; the screen reader gets the plain text. At 200% スコアのしくみ must still fit its line. Accepted (26 Dec 2026): on a 320 wide phone with text at 130-149% it can still break beside the sun, where only 120 points are left.
25. **"Fill in other days", opening a day:** scroll so that day's row is at the top of the view, with the food question right under it. Do it after the previous day has closed and the new height is known. No animation with reduced motion. Screen reader focus stays on the row. Closing a day doesn't scroll. RF-203 (two lines, "Food · Added ✓") is separate work.
26. **An area with all its points:** showing "Add now" there is confusing: it sounds as if something is still needed. Show only "You have all 4 points in this area." The missing part stays under "What counts", with its own "Add" or "Connect" link, or a line that says how. Checked for Sleep: "Optional. Tap how rested you feel on the sleep card."
27. **"Add a reading":** beside "Not added yet" when both fit, at the end side; otherwise below, end-aligned, 8 above. 48 high target.

Setup and agreements:

28. **Setup questions:** answers 52 high at least, 8 apart. Otherwise only Back changes. "Step N of 9" stays on steps 1 and 2 only.
29. **Health agreement** (in setup and from Me):
    - The three points in one card: `radius.card`, rows at least 64, 14 between picture and text, `divider` between rows.
    - Each has an icon 24 in a round 44 circle, hidden from the screen reader:

      | Point | Circle light / dark | Icon light / dark |
      |---|---|---|
      | Heart | `highlight` | `#C9692F` / `#F0A04B` |
      | Not allowed | `areaCircle` | `text` |
      | Bin | `levelGreat` | `#58783F` / `#A6C785` |

    - New token `highlight`: `#FFE6B3` / `#59431F`. The four icon colours go in `consts/drawings.ts`.
    - "Read more", tick box, Agree, then the outlined "Continue without agreeing", as today.
    - 200%: circles stay 44, at the top of their text. The page scrolls; item 7 (tick box) still holds.
30. **AI agreement:** its text in one card, padding 16. No pictures. Words, order, tick box and buttons as today.
31. **Titles** of both agreements, Connect, sign in and sign out: 29/36. Snap's own sheets keep 21/27. 16 between the title and what follows. ✕ stands beside the title; in the AI agreement above it, because there it stays in view while the page scrolls. Connect and sign out change nothing else.

Me and what it opens:

32. **Me:**
    - **Card 1:** Need help?, How your score works. The hand is required (need-help 2), so both keep their icon and line up.
    - **"Privacy and data":** 21/27, 24 above, 10 below, 4 in from the card's edge.
    - **Card 2:** all other rows in today's order. **Card 3:** Sign in or Sign out, without an icon in front, with the chevron at the end: both open a screen.
    - Between cards 12. Rows at least 56, padding 8 up and down and 16 at the sides, `divider` between.
    - Chevrons and the share icon 24, `accent`. "On" and "Off" weight 600, `accent`. Helper lines 15/20, `secondaryText`.
    - Loading, the error with "Try again", the paused line with its link and Export's messages stay inside card 2, in the place of their row, with no divider between a row and its own message.
    - Pop-ups stay mounted outside the rows. The scroll to Export must count its new parent card.
    - 200%: "On" or "Off" goes under the label, the chevron stays at the end, nothing is cut. Need help? stays on the first screen.
33. **Delete screens:** Back as in 20. The note about other phones: `surface`, `radius.answer`, padding 16, without the bar at its side. Lists, words, order and buttons stay.
34. **Country, Crash reports, Sign out:** only 20, 21 and 31.

Health numbers, quit plan, Need help:

35. **Adding a reading:** gap as in 21. The date link lines up with the text. ✕ in the check window 28, `accent`. The number fields stay as built.
36. **Quit plan:**
    - **Day card:** `highlight` fill, `radius.card`, padding 20, every text in `text`. The same card before and after the quit date.
    - "Day 5": 44/50, weight 600, at most 1.25 times. "Starts {date}": 29/36, at most 1.5 times. That needs two limits instead of `quitPlanHeroMaxFontScale`.
    - Below it "4 smoke-free days so far" (17/23, 600), "Counted from your daily check-in.", then "Quit date: …". This moves the quit date below the count, as drawn. With no count, it comes right after the big line. Before the quit date it isn't shown: "Starts {date}" already says it.
    - "How your plan works": heading, then its lines in a card, rows with padding 12 and `divider`.
    - Support line 17/23 in `text`; outlined "Change quit date"; "Stop the quit plan" as a centred link.
    - 200%: title, big line and quit date on the first screen. If the count pushes the quit date off, tell me.
37. **Need help:**
    - Back as in 20 when pushed, ✕ as a sheet. Title 29/36.
    - Every sentence in `text`, in light and dark. The drawing has the last line lighter in light mode; one rule is simpler and easier to read.
    - Phone numbers 29/36, 600, at most 1.35 times: a longer number must not break or be cut at 360 wide (1.15 times on narrower screens). They stay after cost and hours, as the app has them, not under the name as drawn. "Free to call" and hours 17/23.
    - Footer line, then "Change country", as today. No pictures.
    - 200%: the emergency call button is on the first screen, as today.

38. **Focus after a window closes (RF-204), in this part:** give `ConfirmDialog`, `WhenSheet` and `ConfirmSheet` the `returnFocusRef` that `AppModal` has.
    - Cancel, ✕ and Android Back: focus on the control that opened it.
    - Confirm on the same screen: the same control, or the next row if it is gone. If the confirm opens another screen or a working state, that screen's own focus rule wins.
    - Order: delete health, delete account, health information off, adding a reading; then AI reading off, country, app lock notice.

**Contrast, by hand; add to the theme test:** `text` on `highlight` about 11:1 light, 8:1 dark.

**Commits:** (1) shared parts, 20-27. (2) Setup, agreements, health numbers, quit plan, Need help, 28-31 and 35-37. (3) Me, delete screens and focus, 32-34 and 38.

**Pictures for the founder:**
- Light and dark: a setup question, health agreement, AI agreement, Me top and bottom, delete health, adding a blood pressure reading, quit plan "Day 5" and "Starts", Need help.
- 200%, light: health agreement, Me, quit plan, Need help.
- Azerbaijani and Japanese, light: health agreement, Me. Japanese only: Home, Sleep.
- For me only: setup save step, sign in, sign out, Connect, Country, Crash reports, one gate screen, "Fill in other days" after opening the second day.

## New, not in the app today

The finished check-in screen, the list of past weeks, drawn faces instead of emoji, and grouped rows in Me. The new person's Home line is the RF-192 proposal. Helpline details still need checking before release.

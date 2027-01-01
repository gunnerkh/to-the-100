# Design report, Halimat, 1 January 2027

**How I checked:** [code] = read in the code on `main` (71587726). [doc] = only read in a document. I ran nothing and looked at no built screen.

## 1. Done since 27 December

- **Designed, approved and merged:** Connected data (#597), readings list (#596), alcohol questions (#607), weight from the health app (#603), any date with a calendar (#612), leave blood sugar out (#616), blood pressure from the health app, switched off (#634). Decisions 98 to 101 [doc]; PRs from the merge list.
- **New rules written:** the wheelchair question on the Activity page (#620), and what people see when a save is refused (RF-250) [doc].

## 2. Screens still to build

"My time" is my own working time for what is missing. It leaves out reviews, signatures, translation and the founder's answer, which take longer.

| Screen | Spec | Pictures | Founder's yes | My time |
|---|---|---|---|---|
| Strength line, Activity page with workouts | **No.** Rules and one signed text are in the plan, not in the spec | No | No | 5 min |
| Health Connect page (2j) | Yes, first part | Yes, 27 Dec | **Waiting** | 0 |
| Progress chart, opening a past week | **No,** four lines | No | No | 8 min |
| Extras badges | **No,** one line | No | No | 5 min, after Kataoka's rule for earning one |
| Personal insights | Nearly: it says both 3 and 4 days per group | No | No | 2 min |
| Subscriptions | Nearly: the place of the reminder tick box is missing | Old look only, still says "Unlimited" | No | 8 min |
| Family, part 1 | Yes | None found | No | 10 min |
| Lab photos | Yes | None found | No | 4 min |

**Together about 45 minutes,** a rough estimate. Drink pictures (3e) are extra. I can't open pages in a browser here, so someone must check the pictures at 360 wide and 200% text.

## 3. Risks and faults

**The three that matter most**
1. **Seven of the eight have no current pictures.** Design, not code, can stop steps 3 to 6.
2. **Nobody has listened with VoiceOver on a real iPhone** (RF-186, RF-204: fixed in code only) [doc].
3. **The Health Connect page** blocks any Android build for outsiders. The answer was due on 29 December; I found none in the decisions log or status page.

**Open accessibility findings that matter most for ages 40 to 70**
- RF-188: VoiceOver may not say that reading a meal failed [code: only the Android way].
- RF-171: at 200% text, long words break in window titles, and nothing shows that a window scrolls [code: no scroll mark].
- RF-218: "Fell asleep" stops at 23:45; 00:30 takes about 90 taps [code: range ends at midnight].
- RF-222: a short message covers the tabs for 4 seconds and takes their taps [code].
- RF-257: one start error page has no "Need help?" [code].
- RF-240: a question window stays open over another page [doc].

**Built screens that don't match their spec**
- **Progress:** no chart, and past weeks can't be opened [code].
- **Weekly review, "Fill in other days":** a day with only food says "Added" and hides the missing alcohol answer (RF-203) [code].
- **Home:** no Extras or Family card yet [code].
- The fixes ruled for RF-171, RF-222 and RF-257 aren't built [code].

**Documents that are wrong today:** the area page spec says the "Good" label is blue (built: honey). The design README offers an app PIN (there is none), says the visual style comes later, and calls Connected data and the alcohol questions drafts.

## 4. Next

1. Strength line and Activity page: spec and pictures.
2. Chart, past week and badges: specs and pictures.
3. Subscriptions, insights, Family and lab photos: pictures in Morning Garden. Then I correct the documents above.

**I need**
- **Founder:** yes or no to the Health Connect page, and to an Android emulator or phone for its trial.
- **Kataoka:** when a badge is earned.
- **Dr. Fatima:** insight texts 2 and 3, and 3 or 4 days per group.
- **Sulaman:** RF-218, RF-222 and RF-257 first; they look small to me.
- **Malik:** VoiceOver as the first real-phone test.

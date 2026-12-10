# Internal test notes form (14-24 Dec 2026)

Use this form for **every** problem you find while following the [internal test script](internal-test-script.md). One entry per problem. Write it the same day, in the shared notes file Kataoka sets up, **not in chat**. Plain words are fine, in English, Azerbaijani or Japanese.

**Team only.** Notes and screenshots stay in the team's shared folder. Don't post them anywhere else. Use made-up answers only (tester notice, point 4). If a screenshot shows anything personal, write "no" and describe the screen instead.

## The form

Copy this block for each problem:

```
Tester:
Device:            (model and system version, for example "Galaxy A35, Android 14")
Build:             home APK / in-room debug, plus the commit from Sulaman's install note
Language:          EN / AZ / JA
Country/region:    (the phone's region, or the one chosen in Need help; Need help depends on it)
Text size:         default / 200% / other: ___
Step:              (from the script, for example "3" or "4b.3")
Check ID:          (SM#, smoke run only)
Steps to reproduce:
What happened:
What I expected:
Severity:          blocks / annoying / small
Screenshot:        yes / no
```

## Severity: which one to pick

| Severity | Means | Examples |
|---|---|---|
| **blocks** | You can't go on, something is lost, or a safety or kindness rule is broken | The app closes or freezes; answers disappear; a 0 or a warning for something you didn't answer; red on a score; a number out of 100 shown with fewer than 6 areas; **anything wrong on Need help** (a wrong or missing number, the page doesn't open, a button doesn't work) |
| **annoying** | You can go on, but it is confusing, slow or hard to use | The check-in takes over 20 seconds; text cut off or covered at 200%; a button hard to hit; not clear what to tap next; Undo where it shouldn't be, or missing where it should be |
| **small** | Easy to live with | A word or translation that sounds odd; spacing; a line that wraps badly in Japanese; a long Azerbaijani word that breaks the layout a little |

If you are not sure, pick the higher one. **Tell Malik the same day about every "blocks".**

## Check-in times (step 3)

One line per day, in the same shared file:

```
Date | Tester | Seconds | Cards (the "Y" in "X of Y answered") | Health connected: yes / no
```

## Example

```
Tester:            Halimat
Device:            Pixel 7, Android 15
Build:             home APK, commit from Sulaman's install note
Language:          AZ
Country/region:    Azerbaijan
Text size:         200%
Step:              3
Check ID:          (empty: not the smoke run)
Steps to reproduce: Set 200% text. Home → Start check-in. Scroll to the food card, then to the end of the list.
What happened:     On the food card the last food group was hidden behind the Done footer, even after scrolling to the end.
What I expected:   I can scroll until every choice is above the footer.
Severity:          annoying
Screenshot:        yes
```

(The example is made up, to show the format.)

## Who reads the notes

Malik and Halimat go through the notes at the end of each test day. Kataoka turns beta blockers into register rows by 18 Dec (team decision T-SP8); everything else goes into the owner's notes for that area's next PR.

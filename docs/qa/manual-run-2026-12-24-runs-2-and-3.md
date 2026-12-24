# Simulator runs 2 and 3, 24 Dec 2026: export sheet, agreements, tab labels (Malik)

These runs follow [the first run of the same day](manual-run-2026-12-24.md) and check the fixes for what it found. Findings are in the [register](../process/review-findings-2026-12-05.md).

**Result after run 3: one step fails, RF-179 at 200% text after a second failed save.** RF-173, RF-174, RF-177 and RF-178 passed. For RF-138 everything that ran in run 3 passed, but one check is missing: that the export doesn't reach the clipboard by itself.

## Run header

| | Run 2 | Run 3 |
|---|---|---|
| Time (JST) | 11:17 to 12:31 | 13:28 to 14:14 |
| Version | 3859bced (RF-138, RF-173, RF-174, RF-177; not merged) | 703ba912 (adds the second RF-138 fix, RF-178, RF-179, RF-180; not merged) |
| Phone | iPhone SE (3rd generation) simulator | iPhone SE (3rd generation), then iPhone 16e |
| Ended | Early: the Mac's disk was nearly full. The phone with a home bar didn't run | As planned |

Both runs: Malik with Maestro 2.6.0, iOS 26.4, iOS development build without a server, new simulators deleted afterwards. Text sizes: 100%, 135% and 200%. Pictures and logs are not in the repo.

**"Forced"** means caused with a temporary switch in the tester's own copy ([how to use them](forced-states.md)). Forced here: the signed-in owner and the other account, the moment of a Need help link, account deletions, saves that fail or take 6 seconds, and every health deletion except the one through the screens in Me. A forced pass says nothing about a real server or a real account. Run 3 also had temporary log lines in the Swift module.

## RF-138: the export share sheet

| Check | Run 2 | Run 3 |
|---|---|---|
| Need help takes the sheet away, no account change | **Fail 5 of 5:** the export never ended, the file stayed until a restart, and the next tap did nothing | Pass 9 of 9 (0, 1.5 and 3 s after the tap): no file after 15 s, the next export opens |
| The same, back and "Export my data" at once | Not run | Pass 3 of 3 |
| "Save to Files" open, then Need help, back, 11.5 s | Not run | Pass 1 of 1 |
| Another account while the sheet opens or is open | Pass 14 of 14 | Pass 3 of 3, two of them on the 16e |
| Need help together with another account | Pass 9 of 9 | Not run again |
| Account deletion | Pass 9 of 9 | Pass 1 of 1 |
| Back to the owner after a very early account change, then export | Pass 2 of 2 | Not run again |
| Cancel and export again | Pass 3 of 3 | Pass 1 of 1 |
| Sheet open for 14 s (run 2) or 15 s (run 3) | Pass: stays open | Pass: stays open, the file is still there |
| Save, then export at once | Pass: saved file identical | Pass: saved file identical |
| "Save to Files" cancelled twice, then saved | Pass | Pass |
| "Save to Files" cancelled or open, then another account | Pass | Not run again |
| **Nothing reaches the clipboard without a tap on "Copy"** | Not run | **Not run** (asked for by Dr. Fatima afterwards) |

**Cause of the run 2 fault, from run 3's log.** In all 47 exports iOS asked for the file by itself, as `CopyToPasteboard`, before the sheet was on screen. Nobody had tapped "Copy". The app can't tell that from a real choice, so it waits 10 seconds instead of half a second when iOS doesn't report the end.

| Case in run 3 | The export ended |
|---|---|
| Need help, 8 of 9 | 10.5 to 10.6 s after the sheet was gone, by the 10-second rule |
| Need help, 1 of 9 (the sheet never opened) | 10.1 s after it was asked for, by the limit for opening |
| Back and export at once, 3 of 3 | 1.7 to 1.8 s after the sheet was gone, by the new tap |
| "Save to Files" open, then Need help | At once: iOS did report it |

## RF-178: "Delete my health information" ends an export (run 3)

| Check | Result |
|---|---|
| Real screens in Me, with a file left behind | Pass: 1 file before, none on the done screen |
| From another phone (forced), with a file left behind | Pass |
| On this phone (forced), sheet open | Pass: the sheet closes, no file |
| From another phone (forced), sheet open | Pass, also with "Save to Files" open |
| A new export 2.9 s after a deletion (16e) | Pass: a new sheet, no file afterwards |

**Not covered:** "from another phone" ran the app's own function with a made-up server number. The server's real answer still needs a test before anyone outside the team uses accounts (Dr. Fatima; RF-185).

## RF-174, RF-177, RF-179, RF-180: the agreements

iPhone SE, Azerbaijani, 100%, 135% and 200%.

| Check | Run 2 | Run 3 |
|---|---|---|
| RF-174: the square stands beside the last line; a tap on the text ticks it (setup, health and AI reading in Me) | Pass 9 of 9 | Seen again on all three |
| RF-177: a tap without a tick brings the square and the message into view, "Read more" closed | Pass 3 of 3 sizes | Pass 3 of 3 sizes |
| RF-177: the same with "Read more" open; reduced motion (100% only) | Pass | Not run again |
| RF-179: nothing moves on a tick in setup | **Fail:** the box moved by about 24, 75 and 160 pt | Pass 3 of 3, also when unticked |
| RF-179: nothing moves on a tick, both agreements in Me | **Fail** at 100% and 135%; 200% not judged | Pass 6 of 6 |
| RF-179: "Connect" again after a failed save, while it saves (forced) | Not run | Pass at 100% and 200% |
| RF-179: after that save fails too (forced) | Not run | Pass at 100%. **Fail at 200%:** the page scrolls by about 118 pt, and "Connect" lands almost exactly where "Continue without agreeing" was |
| RF-180: one message when saving fails (forced) | **Fail** at 100% and 135%: two messages | Pass for "yes" and "no" at 3 sizes. A second failed "no", and a second failed "yes" at 135%, weren't run |

## RF-173: tab labels

| Check | Result |
|---|---|
| iPhone SE, English, Azerbaijani and Japanese, 100% and 200% (run 2) | Pass 6 of 6 |
| iPhone 16e with a home bar, the same (run 3) | Pass 6 of 6 |

## Maestro flow

`snap-large-text.yaml` (AZ, 200%) passed in run 3 with a corrected keyboard step. The first try stopped earlier, because the shared step couldn't tick the AI reading box; the tester turned AI reading on by hand ([e2e.md, section 7](e2e.md#7-device-run-results)).

## Next run

After run 3 the setup screen changed again for RF-179: it scrolls only if something isn't in view, and "Connect" pauses for a second after a message. A short run on an iPhone SE still has to check:

- the clipboard (RF-138);
- failed saves and quick second taps at 200% (RF-179);
- the missing repeats (RF-180);
- the first tap without a tick (RF-177);
- the changed Maestro steps.

## Not run

- **Clipboard:** see RF-138.
- **Real iPhone:** AirDrop, Mail, Messages, a real tap on "Copy", and a slow share while coming back to our app (RF-185).
- **Android:** everything (the share sheet is RF-166).
- **Screen readers:** everything.

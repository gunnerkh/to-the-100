# Simulator run 4, 24 Dec 2026: clipboard, setup agreement, Maestro steps (Malik)

This run follows [runs 2 and 3](manual-run-2026-12-24-runs-2-and-3.md) and checks what they left open. Findings are in the [register](../process/review-findings-2026-12-05.md).

**Result: every check of the app passed.** The export reaches the clipboard only after a tap on "Copy". RF-138, RF-179 and RF-180 are fixed. Two Maestro flows fail because of faults in the flows, not in the app.

## Run header

| | |
|---|---|
| Time (JST) | 15:25 to 16:09 |
| Version | 790c4832 (not merged) |
| Phone | iPhone SE (3rd generation) simulator, iOS 26.4, new, deleted afterwards |
| App | iOS development build without a server |
| Tool | Maestro 2.6.0 |

Pictures and logs are not in the repo.

**"Forced"** means caused with a temporary switch in the tester's own copy ([how to use them](forced-states.md)). Forced here: the moment of the Need help link, and every failed or slow save. The tester's copy also had temporary log lines.

## RF-138: the clipboard

English, 100%. A known word was put on the clipboard before each case.

| Case | On the clipboard afterwards | Result |
|---|---|---|
| Sheet closed without a choice | The known word, also when pasted in "Say it" | Pass |
| Need help takes the sheet away (forced), then back after 12 s | The known word, also when pasted | Pass |
| Sheet still open after 12 s | The known word | Pass |
| "Save to Files" opened and cancelled, then the sheet closed | The known word | Pass |
| A real tap on "Copy" | The export as text, also when pasted | Pass, as expected |
| 15 s after that tap, with the export ended and its file deleted | Still the export | Noted |

In all four exports iOS again asked for the file by itself, as `CopyToPasteboard`, before the sheet showed. It didn't put it on the clipboard.

**For Dr. Fatima:** after "Copy", the health data stays on the clipboard until something else is copied, as with any copied text. Our app doesn't clear it. **Her ruling (24 Dec):** accepted for the beta; before launch "Copy" leaves our share sheet (RF-187).

## RF-177, RF-179, RF-180: the agreement in setup

Azerbaijani, 200% unless noted.

| Check | Result |
|---|---|
| RF-177: a tap without a tick, from the top and from the end, "Read more" closed and open | Pass 4 of 4: the square and the message are in view |
| RF-179: "Connect" fails twice with the message in view (forced) | Pass: nothing moved, while saving or afterwards (0 px) |
| RF-179: "Continue without agreeing" fails (forced), second tap on the same place after 0.3 s and after 0.7 s | Pass 2 of 2: no "yes" was tried or stored. The message had pushed "Connect" under the finger |
| Control: the same with 1.8 s between the taps | The second tap reached "Connect" and a "yes" was stored. So the place was right, and the pause ends |
| RF-179: "Connect" fails (forced), then "Continue without agreeing" 0.6 s after it | Pass: a "no" is stored, no "yes" |
| RF-179: "Connect" tapped while a "no" takes 6 s to save (forced) | Pass: only the "no" is stored, and the "no consent" page shows |
| RF-180: "no" fails twice (forced), 100%, 135% and 200% | Pass: one message each time, in view |
| RF-180: "yes" fails twice (forced), 135% | Pass: one message each time, in view |

The first try of the quick second tap was a little too high: it landed just above "Connect" and proved nothing about the pause. The results above are from the repeat.

## Maestro flows

`snap-large-text.yaml` passed at the first try, with both changed shared steps. `snap-voice-confirm-edits.yaml` and `snap-voice-not-understood.yaml` fail as they are in the repo and passed with trial changes in the tester's copy. Details: [e2e.md, section 7](e2e.md#7-device-run-results).

## Not run

- **Real iPhone:** AirDrop, Mail, Messages, "Copy", and a slow share while coming back to our app (RF-185).
- **A health deletion from another phone with a real server** (RF-185).
- **Android:** everything (the share sheet is RF-166).
- **VoiceOver and TalkBack:** everything, also the kept space on the agreements (RF-179) and short messages (RF-186).
- **The agreements in Me** weren't repeated. Their screens haven't changed since run 3.

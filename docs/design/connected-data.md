# Connected data (2e)

| | |
|---|---|
| Status | **Draft 0.1**, 27 Dec 2026 (Halimat). No pictures yet; the founder sees them before the build. New English in section 6 is not signed |
| Goal | See in a few seconds what arrives from Apple Health or Health Connect, and what to do when something doesn't |
| Opens from | Me, second card, row "Connected data" (`settings.connectedData`); "Check settings" on Home and on area pages, which comes back with this screen (RF-192) |
| Related | [Permissions 2, 3 and 7](permissions.md), [area detail 5](pillar-detail.md), [PRD F6](../product/prd.md) |
| Needs first | 2a, for the final list of items |

## 1. Rules

- **Only what we know.** Android tells us what is allowed. iPhone never tells us, so there the screen never says "On", "Off" or "refused", only what has arrived and when.
- **No values.** Only the name of the item and the date of its latest data. So a hidden weight or a blood pressure reading can't show here.
- Nothing arrived is not an error: no red, no warning icon.
- **Only items this version really reads.** Steps and Sleep today; workouts, weight and height with 2a; blood pressure with 2b.
- The app only reads. Nothing on this screen changes or deletes data.
- **No switches for single items in Version 1** (Dr. Fatima, 27 Dec 2026). Items are turned on and off in Health Connect or Apple Health. Her conditions:
  1. Android has a button to Health Connect; iPhone has the steps in words.
  2. After an item is turned off, nothing new is read for it.
  3. The page says that what is already saved stays, and that only all health information can be deleted, not one item.

## 2. The screen

Pushed screen `/connected-data`, deep link `tothe100://connected-data`, Back, no tab bar. Title "Connected data".

1. **Card 1:** one row for each item: the name, and under it the status (3). Rows are not buttons.
2. **Card 2:** the one thing to do:
   - Android: "Open Health Connect" (`permissions.hc.open`).
   - iPhone: "Choose what Hale can read", which opens the help page with the four steps in words ([permissions 2.4](permissions.md#24-how-to-turn-it-on-later-help-screen)). The page gets the same title, because the steps are for turning off as well as on.
3. **Under card 2, always visible,** secondary text: what happens to saved data (`connectedData.savedStays`, section 6). Plain text, no link. It also shows when every item is off, and in the state "Not connected" if something was read before.

No primary button, except in the states "Not connected" and "Health Connect missing".

## 3. Status of an item

| | Android | iPhone |
|---|---|---|
| Data in the last 30 days | "Latest data: {date}" | "Latest data: {date}" |
| Allowed, nothing arrived | "Nothing has arrived yet." | "Nothing has arrived yet." |
| Not allowed | "Off in Health Connect" | Can't be known: as the row above |

- The date is "Today", "Yesterday" or the date.
- Android, steps allowed but nothing arrived: also the text in [permissions 3.4](permissions.md#34-after-the-system-screen) (many phones need an app that records steps), once Sulaman has confirmed it per brand and Dr. Fatima has signed it.

## 4. States of the screen

| State | What shows |
|---|---|
| Health information off or paused | The row in Me is left out. Opened by a link: closes to Me |
| Not connected (as [7.1](permissions.md#71-connecting-after-setup-rf-154) defines it) | No list. `me.connectHealth.body` and the primary "Connect Apple Health" or "Connect to Health Connect", which opens the step of 7.1. **The row "Connect…" in Privacy and data then moves here** |
| Health Connect missing or too old | The texts and the button of 7.1, part 4 |
| Phone not supported | `onboarding.consent.unsupported`, no button. "Check settings" doesn't show |
| Status not read yet | A small spinner, no rows |
| Can't be read | "This setting couldn't be loaded." (the text Privacy and data uses today) and "Try again" |
| Offline | Works the same |

The status is read when the screen opens and each time the app comes back to the front, so a change made in Health Connect shows at once.

## 5. Large text and screen reader

- The status always stands under the name, so nothing changes at 200%. Rows grow; "Health Connect tətbiqində bağlıdır" wraps.
- One element for each row: "Steps, latest data today". Focus returns to the row or link that opened the screen.
- Test IDs: `me.connectedData` (row), `connectedData` with `.item.<type>`, `.item.<type>.off`, `.openHealthConnect`, `.help`, `.connect`, `.state.loading`, `.state.error`.

## 6. New English, for Dr. Fatima, then Seima

| Key | Proposal | Note |
|---|---|---|
| `connectedData.latest` | Latest data: {date} | As on the area pages |
| `connectedData.nothingYet` | Nothing has arrived yet. | Same tone as `pillar.activity.add` |
| `connectedData.offInHealthConnect` | Off in Health Connect | From [permissions 3.4](permissions.md#34-after-the-system-screen) |
| `connectedData.savedStays` | If you turn an item off, nothing new is read. What's already saved stays. You can't delete just one item, only all your health information, in Me → Privacy and data. | Her third condition; my wording |
| `connectedData.help` | Choose what Hale can read | Row and page title on iPhone |
| Help page | Steps 1 to 3 of permissions 2.4. Step 4: "Turn items on or off." | Was "Turn on the items you want to share." The path must be checked on a real iPhone |

## 7. Open

| Question | For |
|---|---|
| No switches (section 1): "or in To-the-100 under Me → Connected data" must leave the draft privacy policy, attachment B for the lawyers and `permissions.rationale.stopBody` | Kataoka, Dr. Fatima |
| Is there an allowed link that opens the Health app (R3)? If not, the help page has only words | Sulaman |

## 8. Tests (Malik)

1. Android, all allowed; only steps; none; then changed in Health Connect: the rows are right on return.
2. iPhone, everything refused: "Nothing has arrived yet.", never "Off".
3. Weight numbers hidden: no number anywhere here. Blood pressure: only the date.
4. "Check settings" on Home and Activity opens this screen; not on an unsupported phone; "Connect…" instead while not connected.
5. Turn Steps off in Health Connect or Apple Health, add new steps there, come back: nothing new arrives, the earlier steps are still there, and the line about saved data shows.
6. AZ and JA at 200% on 360 x 800.

# Test switches for forced states: how to use them

| | |
|---|---|
| Owner | Malik (QA), 24 Dec 2026 |
| Files | [forced-delete-failure.patch](forced-delete-failure.patch) and [forced-share-sheet.patch](forced-share-sheet.patch). Both apply to `main` at a65081ea (2 Jan 2027); the second goes on after the first |
| Used in | [Simulator run, 24 Dec 2026](manual-run-2026-12-24.md) and [runs 2 and 3](manual-run-2026-12-24-runs-2-and-3.md) and [run 4](manual-run-2026-12-24-run-4.md) |

**Never merge these patches into the app, and never commit the changed app files.** They can make a deletion fail and fake a signed-in account. They work only in a development build bundled with `EXPO_PUBLIC_FORCED_STATES=1`.

**Two checks stop an accidental merge. Leave both failing:**
- `apps/mobile/release/releaseSafety.test.ts`, "the app reads no EXPO_PUBLIC_* value this test does not know". It fails on `EXPO_PUBLIC_FORCED_STATES` and `EXPO_PUBLIC_MALIK_VERSION`. **Nobody may add these names to its lists.** In the same file, "only the seed links move the clock…" fails too, because `forcedStates.ts` moves the test clock.
- `eslint`, with errors in `forcedStates.ts` (10 with both patches).

The patches hold no personal data, keys or codes. `user-a` and `user-b` are made-up names.

## Use

1. Work in your own copy of the project, on a simulator or emulator with made-up data. A forced deletion really deletes all app data.
2. From the repo root: `git apply docs/qa/forced-delete-failure.patch`. For the `share` switches also: `git apply docs/qa/forced-share-sheet.patch`.
3. Start the dev server from `apps/mobile` with `EXPO_PUBLIC_FORCED_STATES=1`. Add `EXPO_PUBLIC_E2E_SEED=1` if you also need the app's own test links.
4. Open a link such as `tothe100:///forced?fail=2&at=after`. The comment at the top of `forcedStates.ts` lists every switch.
5. Afterwards, take the patches out in the opposite order with `git apply -R`, and delete the app from the simulator.
6. Last check: `git status` shows no changed files in `apps/mobile`, and `apps/mobile/src/forcedStates.ts` is gone.

| To force | Link after `tothe100:///forced?` |
|---|---|
| The next 2 deletions on the phone fail | `fail=2&at=after` |
| The "delete unfinished" marker can't be read, then can again | `marker=bad`, `marker=ok` |
| A deletion that starts by itself after 5 seconds | `silent=5000` |
| The next AI reading answer isn't saved | `ai=fail` |
| The email form, without sending anything; every code is refused | `mail=1` |
| A signed-in owner from the next start; then a slow account check | `gate=1`, `acc=owner&accMs=8000` |
| The next answer to the health agreement in setup isn't saved; it takes 6 seconds | `health=fail`; `health=fail&healthMs=6000` |
| "Delete my health information" on this phone without its screens; the same deletion coming from another phone | `erase=here`, `erase=remote` |
| Another account while the export sheet is open (second patch) | `gate=1` first, then `share=other&shareMs=300` |
| Need help takes the export sheet away after 1.5 seconds (second patch) | `share=none&shareMs=1500&helpMs=0` |
| An account deletion, or a health deletion here or from another phone, while the export sheet is open (second patch) | `share=wipe`, `share=erase`, `share=remote`, each with `&shareMs=500` |
| Everything back to normal | `reset=1` |

**Data for MT-FOC-05 (drinks):** also set `EXPO_PUBLIC_E2E_SEED=1`, then open the app's own test link, `tothe100://debug/seed-home?scenario=malikDrinks5`. It gives 1 drink on 5 of the last 7 days, and "None" yesterday and today. `malikDrinks3` gives 3 of 7.

**Was it "yes" or "no"?** With the switches on, the dev server's log has a line for each answer given: `health answer: yes` or `no` (health agreement in setup) and `AI answer: yes` or `no`. It shows what was tapped, also when saving is forced to fail; `facts=1` shows what is stored. These lines never show anything else about the answer. Keep it that way.

## Good to know

- The switches stay on over a restart and over a deletion. Use `reset=1` between cases.
- With `gate=1`, setup shows no email button. Use `reset=1` and a full restart before a new setup.
- App lock isn't part of these patches. Its simulated unlock is already in the app: `tothe100://debug/app-lock-fake` ([app lock test plan](app-lock-test-plan.md)).
- `share=...` works once and must be set before the tap on "Export my data".
- `erase=remote` and `share=remote` run the app's own `followHealthErase` with a made-up server number. They don't test the server's answer or the sync that reads it.
- If a patch no longer applies, update it here. Checked on 2 Jan 2027 on a65081ea: both apply in this order, the type check passes with both in place, and the 2 release tests above fail, as they should. Both also apply to #654 at 886a2a2e; only the applying was checked there. The two drinks data sets alone don't make them fail: like the app's other test data, they work only in a development build with `EXPO_PUBLIC_E2E_SEED=1`.

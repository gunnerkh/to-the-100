# Test switches for forced states: how to use them

| | |
|---|---|
| Owner | Malik (QA), 24 Dec 2026 |
| Files | [forced-delete-failure.patch](forced-delete-failure.patch) (applies to `main` at bd0ebf7a) and [forced-share-sheet.patch](forced-share-sheet.patch) (**needs RF-138**, which isn't on `main` yet) |
| Used in | [Simulator run, 24 Dec 2026](manual-run-2026-12-24.md) |

**Never merge these patches into the app, and never commit the changed app files.** They can make a deletion fail and fake a signed-in account. They work only in a development build bundled with `EXPO_PUBLIC_FORCED_STATES=1`.

**Two checks stop an accidental merge. Leave both failing:**
- `apps/mobile/release/releaseSafety.test.ts`, "the app reads no EXPO_PUBLIC_* value this test does not know". It fails on `EXPO_PUBLIC_FORCED_STATES` and `EXPO_PUBLIC_MALIK_VERSION`. **Nobody may add these names to its lists.** In the same file, "only the seed links move the clock…" fails too, because `forcedStates.ts` moves the test clock.
- `eslint`, with 6 errors in `forcedStates.ts`.

The patches hold no personal data, keys or codes. `user-a` and `user-b` are made-up names.

## Use

1. Work in your own copy of the project, on a simulator or emulator with made-up data. A forced deletion really deletes all app data.
2. From the repo root: `git apply docs/qa/forced-delete-failure.patch`. Only if the copy has RF-138, then also: `git apply docs/qa/forced-share-sheet.patch`.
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
| Another account while the export sheet is open (RF-138 only) | `gate=1` first, then `share=other&shareMs=300` |
| Everything back to normal | `reset=1` |

## Good to know

- The switches stay on over a restart and over a deletion. Use `reset=1` between cases.
- With `gate=1`, setup shows no email button. Use `reset=1` and a full restart before a new setup.
- App lock isn't part of these patches. Its simulated unlock is already in the app: `tothe100://debug/app-lock-fake` ([app lock test plan](app-lock-test-plan.md)).
- If a patch no longer applies, update it here. Checked on 24 Dec: the first patch applies to bd0ebf7a and to 5553096f (with RF-138); with it in place the type check passes, and so do 252 tests of the account gate, setup and the AI agreement. The 2 release tests above are expected to fail, and they do (180 others in that file pass). The second applies only to 5553096f, after the first.

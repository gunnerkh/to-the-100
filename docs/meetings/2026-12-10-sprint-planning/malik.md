# Malik (QA): round 1 report, 10 Dec 2026

Checked on origin/main at #263.

**1. Done since 6 Dec**
- RF-01, 02, 03 verified (6 Dec).
- #227 RF-41: un-pended the 35 Maestro flows whose screens are on main. 6 flows still carry a `pending` tag, out of 124 flow yamls.
- #246 RF-42/43/44: journey and focus-detail flows, the notification text check (`core-i18n/src/checks/notificationText.ts`), and the crisis-flow run-record template. RF-43 is fixed. RF-42 and RF-44 are only partly fixed because they need a device or emulator run.
- Passed #255 (RF-35 VoiceOver). It still needs a device check.

**2. Open and risks**
- **Med:** 32 fixed rows are waiting for me to verify them; only 3 are verified. Today's merges are not in the register yet: RF-19 and RF-21 still say "open". Kataoka needs to mark them.
- **High for 14 Dec:** G1. I still owe a written gate result. Docker, Java, Maestro, Deno, the emulator and a Pixel_7 AVD are installed on this machine, with 26 GB free. So the quiet-evening run looks possible now, if the founder says "go".
- **High:** RF-85. The self-harm list gate blocks preview builds. The 14 Dec test must use `development` builds on team devices. No written test plan exists yet (Kataoka and Hirao own it).
- **High for iOS:** the Apple account is missing, so there is no iPhone leg and no VoiceOver check for RF-35.
- **Med:** RF-97. CI never runs the Deno edge-function tests. A broken `delete-account` or `ai-extract` handler can merge green.
- **Med:** RF-25 is partly fixed. My two-device cases are not on main yet: focus-day Undo, health_numbers, tobacco, and the F14 erase.
- **Low:** DA51 in `docs/qa/delete-account-receipt-test-plan.md` still says the support-email check "does not exist yet". RF-31 (#259) built it.

**3. Top 3 for 11-24 Dec**
1. **G1 gate run and the 14 Dec smoke run.** Done means a written G1 result, plus the full Maestro suite run on the Pixel_7 emulator, with the counts of flows run, passed and failed in the register. This closes RF-42 and the RF-44 run record. Size M. Depends on: the founder's "go" and Sulaman's dev build.
2. **Verify the 32 fixed rows.** Order: P1 safety and deletion first (RF-19, 26, 34, 90, 99), then the rest. Done means each row names the test or step I used and says "verified", or goes back to "open". Size L, about 3 rows a day. Depends on: Kataoka bringing the register up to date.
3. **RF-25 two-device cases and DA51.** Done means the 4 cases pass in the `REQUIRE_STACK=1` CI job, and DA51 is updated. Size M. Depends on: Gunduz's stack.

**4. Needs**
- **Founder:** the G1 "go", the Apple account, and team devices for the device checks.
- **Kataoka:** register statuses for #248, #249 and #262, and the RF-85 test plan.
- **Hirao and Gunduz:** RF-97, so CI fails when Deno is missing.
- **Sulaman:** the dev build and test IDs for the 6 flows still pending.

**5. Change**
A row should not count as "fixed" until the PR names the test I can rerun. Otherwise each verification turns into a search for evidence.

# Status check 12 Dec 2026: Sulaman (mobile)

## 1. Done since 10 Dec
- RF-85: local Android build steps (#268). The release APK opened on the Pixel_7 emulator.
- RF-89: phone half of profile sync. Pull, settle with push, screens read the synced profile (#273).
- MF-07 Snap/AI rows (#276); MF-13, G-13, MF-14 and the MT-WR-08 seed (#277).
- All my 11 Dec manual-run findings: MF-20/21 health delete (#280), MF-18 day change at 04:00 (#281), MF-23 withdrawn plus smoker-delete test (#282), MF-15/16/17 (#283), MF-19 (#284), MF-22 status bar on 12 screens (#286). Each one was checked on Pixel_7 with a freshly built, bundle-verified release APK.

## 2. Sprint items (11-24 Dec)
1. Android build on 2+ team phones (14 Dec): on track. The APK works on the emulator. No real phone has it yet.
2. #255 RF-35/RF-88 (15 Dec): late. Untouched since 6 Dec. It still needs origin/main merged in and the TalkBack check.
3. RF-10 and RF-09 English keys (16 Dec): not started, but on track. `en.ts` still has the old primer line.
4. iPhone development build: blocked. The Apple account and the bundle ID/EAS org are still open (status unknown).
5. F7 part 1 (21 Dec, size L): at risk. There is no F7 test plan in `docs/qa/` yet, and I can't see Dr. Fatima's sign-off on the "H" strings.
6. RF-89 phone half (22 Dec): done (#273).
7. F7 part 2 open by 24 Dec: at risk, because it follows part 1.

## 3. Risks
1. **The APK fails on real phones, or a tester keeps the old app.** Fix: run SM1 on 2 phones first thing Mon (airplane mode, force-stop, open twice). Build from main 7cb96c3 and check the bundle md5. Uninstall the old app on every phone myself before I install the new one.
2. **F7 part 1 slips into January.** Fix: Dr. Fatima's H-string sign-off and Malik's F7 plan both arrive by Tue 15. If not, we accept a January date now rather than on 21 Dec.
3. **Sync changes merge without the Docker jobs (DB, edge, sync/AI).** RF-89 is already in. Fix: before the next sync-touching merge, someone turns on Docker Desktop and runs those three jobs locally once, and we record the result.

## 4. Plan (T-SP3: no more than 2 open PRs. Order: safety first)
**Mon 14**
- Fresh release APK from main, then SM1 on 2 team phones before go/no-go. Done means: SM1 PASS on 2 phones, recorded by Malik.
- After "go": cable installs for the other testers. Done means: every tester phone opens onboarding, and the old app is removed first.
- 15:00 Metro debug session for Malik's SM6b/SM7 rows. Done means: all rows filled in on the notes form.

**Tue 15**
- #255 (open PR 1, accessibility on delete/Need help): merge origin/main in (no rebase), run local checks, then TalkBack with Malik on a phone. Done means: Malik writes "verified on Android", Hirao approves, the register rows for RF-35/RF-88 are updated, and it merges. VoiceOver waits for the iPhone build.
- RF-10/RF-09 English (open PR 2): set the primer to Dr. Fatima's approved line and make the storage line per market (AZ drops the location). Done means: the PR is open with a test for the market variant and the register rows are updated.

**Wed 16**
- RF-10/09: answer review and get Dr. Fatima's check, then merge. Done means: merged. Seima gets the keys for AZ/JA (English signed first).
- Fix any beta blockers from the 14 Dec notes (T-SP8). Done means: each one has a PR or an owner note.
- If #255 has merged and both the sign-off and the F7 plan exist, start the F7 part 1 branch: number-pad entry for the three numbers. Done means: a branch with the entry screen and tests. The PR opens only when a slot is free.
- Small: Halimat's call on the check-in "Clear" link pushing the chips down ~168 px. Done means: her answer is written down, and the fix goes into the next check-in PR.

## 5. What I need
- Malik: TalkBack on #255 on Tue 15. F7 test plan by Tue 15.
- Dr. Fatima: F7 "H" strings signed (was due 14 Dec). A one-day check on RF-10/09.
- Hirao: review #255 and RF-10/09 within a day. Confirm the build commit on Mon 14.
- Halimat: the "Clear" link decision. Seima: AZ/JA only after Dr. Fatima signs the English.
- Founder: bundle ID and EAS org (unknown). Recommend sending them this week so the next build is EAS and not a cable install.
- Founder: Apple account (unknown). Recommend activating it now. The iPhone build and the VoiceOver checks are blocked without it.
- Founder: 1-2 Android test phones for testers who have none (RF-49 item 12, unknown). Recommend confirming which testers have Android by Sun 13.

# Sulaman (mobile): round 1 report, 10 Dec 2026

Checked on origin/main at #263.

**1. Done since 6 Dec**
- RF-33 #254 (screen 8 saves a real focus)
- RF-34 #253 (screen 8 without consent)
- RF-32 #257 (sync start retries)
- RF-30 #258 (release gate for "not built" links)
- RF-31 #259 (support email gate)
- RF-37 #260 (focus detail edge tests)
- RF-29 #256 (sign in outside onboarding)
- RF-90 #261 (offline health delete is not lost)

**2. Open and risks**
- **High: the 14 Dec build.** The dates plan says "Android needs no store account", but `appIdentity.ts` stops every EAS build, development included, while `APP_BUNDLE_ID` is still `TODO_FOUNDER_COMPANY_REVERSE_DOMAIN`. `eas init` has not been run either: there is no projectId or owner yet. So EAS cannot build for either platform until the founder gives us the company bundle ID and the EAS organisation.
  - Fallback I can do now: a local development build (`pnpm android`, local ID `com.tothe100.app`), installed by hand on team Android phones.
  - iPhone needs the Apple account for the HealthKit entitlement. If it is late, iPhone comes 2 working days after the account is active.
- **Med: #255 (RF-35, and it also fixes RF-88).** It is 25 commits behind main, and main must be up to date before merge, so it needs main merged in first. Its device check needs a development build: TalkBack works with the local Android build, VoiceOver needs an iPhone. The register should show RF-88 as in PR, not open.
- **Med: F7 can start now.** All its prerequisites are on main: RF-20 #230, RF-27 #229, RF-38/39 #221 and #222, and my step 2 fixes. No F7 screen code exists yet (only sync tests). The spec is 547 lines, so this is L.
- **Other open mobile rows:**
  - RF-36 (NT7 screen)
  - RF-10 (the old reminder promise is still in `en.ts`)
  - RF-09 (per-market storage line)
  - RF-89 (my 0.25 day of profile sync)
  - RF-30 targets (Areas to add, spec in #245)
  - RF-23 Home trend (after Gunduz)
  - P2s: RF-52 to 57, RF-95, RF-71, RF-76

**3. Top 3 for 11-24 Dec**
1. **Development builds installed on team phones** (RF-85). Done means the app is on 2+ Android phones by 14 Dec, and on iPhone once the account is active. S-M. Depends on the founder's bundle ID, EAS org and Apple account.
2. **Merge #255** (RF-35, RF-88). Done means it is updated with main, TalkBack and VoiceOver are checked on a device, and Malik verifies. S. Depends on priority 1.
3. **F7 health numbers screens, then the RF-10 and RF-09 keys.** Done means the spec screens are built with tests and Malik's F7 plan passes. L. Depends on Malik's F7 test plan and Seima for AZ/JA.

**4. Needs**
- **Founder:** the company bundle ID (decision 43), the EAS organisation, and the Apple account. Without these there are no EAS builds at all.
- **Kataoka:** correct the dates plan's Android line, and fill in the RF-30 list of dead-end links allowed in the build.
- **Malik:** the F7 test plan, and the device checks on the development build.
- **Gunduz:** RF-89's package half.

**5. Change**
Stop listing "Android needs no store account" as a fallback. In the code, Android is blocked by the same missing founder inputs as iPhone.

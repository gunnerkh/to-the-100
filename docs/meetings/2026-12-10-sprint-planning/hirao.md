# Hirao (tech lead): round 1 report, 10 Dec 2026

Read `origin/main` only; changed nothing.

**1. Done since 6 Dec**
- RF-13 scoring spec 6.5, with architecture 7.5 updated to match the built package (#225).
- RF-26 day boundary moved into the scoring config (#228).
- RF-27 latest-reading rule (#229).
- G3 gate (#235): a hosted preview or production build fails while `g3Passed` is false.
- RF-28 architecture amended for V1, plus the RF-45 checklist update (#252).
- RF-99 pg_net accepted risk and the "never expose net" checklist line (#263).
- Register fix: RF-86 is still listed as "in progress", but #225 already added RU and the four-list gate to 7.5 (line 1203). Kataoka can mark it fixed.

**2. Open and risks**
- **High: no EAS build can start today, Android included.** `eas.json` still has `APP_BUNDLE_ID: TODO_FOUNDER_COMPANY_REVERSE_DOMAIN`. `appIdentity.ts` refuses every EAS profile, including development, while that placeholder is there. `eas init` has not been run either (the TODO is at `app.config.ts:94`). The v1-dates plan says Android needs no store account, which is true, but it does need the bundle ID and the EAS organisation.
- **High:** without the Apple account, the iPhone half of 14 Dec slips (plan: two working days after the account is active).
- **Med:** RF-97. CI never runs the Deno edge-function tests, so a broken `delete-account` handler can merge green.
- **Med:** RF-85. The profiles exist, but the dev build plan (devices, staging URL) is not written.
- **Low:** RF-82, the buddy view leaking day counts for an alcohol or smoke-free focus. It must be fixed before F10 goes outside the team, not before 14 Dec.
- **Tech debt in the register:**
  - RF-96 package upgrades
  - RF-98 legacy JWT keys (deprecated near launch)
  - RF-73 architecture doc drift
  - RF-71 and RF-95 duplicated constants
  - RF-69 migration naming
  - RF-28 feature-folder moves
  - the phone-schema check before TestFlight (minutes line 192)
  - the PR checklist still says lint is "To add", but it is already in CI (RF-80)

**3. Top 3 for 11-24 Dec**
1. **RF-85 dev builds.** Done means an Android development build is installed on team phones on 14 Dec, the iPhone build follows once the Apple account is active, and both point at staging. Size M. Depends on the founder (bundle ID, EAS organisation, Apple account).
2. **RF-97 with Gunduz.** Done means a CI log shows the Deno tests ran and passed, and a missing Deno fails in CI. Size S. Depends on a workflow-scope token.
3. **RF-82, then RF-73.** RF-82 done means `focus_progress_days` is null for smoke-free and alcohol, plus a pgTAP case (S). RF-73 is one doc PR (M). No dependencies.

**4. Needs**
- **Founder:** the company reverse-domain bundle ID, by 11 Dec; the EAS organisation, so we can run `eas init`; the Apple account.
- **Kataoka:** the RF-85 test plan, and mark RF-86 fixed.
- **Gunduz:** pair on RF-97.
- **Malik:** a device checklist for the dev build.

**5. Change**
Review load: the F7 screens' prerequisites are all marked fixed, so the screens can restart. Sulaman's F7 PRs and Gunduz's RF-24 and RF-98 all queue on me. I propose a cap of two open PRs per person, so nobody piles up PRs I haven't reviewed yet, and safety PRs (RF-24) get reviewed first.

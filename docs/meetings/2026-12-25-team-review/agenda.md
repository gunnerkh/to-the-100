# Team review, 25 December 2026: agenda and facts

Asked for by the founder, in their words: "check current status, decide next steps, do we need review, is our direction of development in right direction? what we are missing in development & design aspect? what improvements we can do? how we can do able app to be able test in real iphone/android?"

## Facts (measured on main, f1d085d9, 25 Dec)

- The project started on 28 Nov. Main has 540 commits, 149 of them since 18 Dec.
- Findings register: 189 rows, 140 fixed, 15 partly fixed, 15 open. Open P1: RF-159, RF-172, RF-185.
- All 41 local check tasks pass. GitHub's own checks are paused (the founder doesn't want to pay for them now).
- **The app has never run on a real phone.** It has run on the iPhone simulator, and earlier on an Android emulator. Nobody outside the team has used it. Nobody has listened to it with VoiceOver on a phone.
- This Mac: Xcode 27.3, Android SDK and emulator work. There are no Apple signing identities on it, and no phone is connected. 14 GB of disk is free. A release APK was built locally on 10 Dec and opened on the emulator.
- `apps/mobile/eas.json`: `APP_BUNDLE_ID` is still a placeholder. There is no EAS project and no Apple developer account that we know of. **Corrected in the meeting (Hirao, Gunduz):** an empty staging server project has existed since 10 Dec (founder item 13); no server code is recorded as run there.
- Without a server the app works on the phone only: no accounts, no sync, no AI reading.
- Advisors, lawyers and the AI company: none signed that we know of. Lawyers' files and the native speakers' package are ready for the founder to send.
- Founder's standing choices: test only on the iPhone simulator for now; PRs only.
- The plan says beta on 1 February, launch between mid-April and early June. Decisions A to D are not answered.

## Rules for reports

- Your own honest view. Disagree with the plan or with your own earlier advice if the facts say so.
- Check main before you claim something is missing or done. Mark each claim **checked** (with the file) or **my judgement**.
- Plain words, at most 700 words. Most important first.

## Reports

One file per person in this folder: `kataoka.md`, `hirao.md`, `sulaman.md`, `gunduz.md`, `halimat.md`, `malik.md`, `fatima.md`, `seima.md`.

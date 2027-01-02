# First internal build: TestFlight and Play internal testing

Owner: Hirao. Written 30 Nov 2026. The first beta is **internal only**: the team and the founder, no paywall (founder decision 42). **Team builds use the `team` profile, not TestFlight or Google Play, until all agreement texts are 1.0** (RF-149, 23 Dec 2026): `preview` and `production` may reach people outside the team, so they refuse to build with a test agreement in them. Sections 2, 3 and the store commands in section 4 are for after that. Build profiles are in `apps/mobile/eas.json`; the bundle ID logic is in `apps/mobile/release/appIdentity.ts`.

## 1. What the founder provides

| Item | Why | Secret? |
|---|---|---|
| Company reverse-domain ID, for example `com.<company>.<neutral word>` (decision 43: no "To-the-100", no "Hale") | iOS bundle ID and Android package. **It can never change after the first upload.** | No. Goes in `eas.json` (`build.base.env.APP_BUNDLE_ID`) by PR |
| Apple Developer Program (organisation) and access to App Store Connect | TestFlight | - |
| Google Play Console (organisation) | Internal testing | - |
| Expo account and an organisation for the app | EAS Build and Submit | - |
| App Store Connect API key (Issuer ID, Key ID, `.p8` file), role App Manager | `eas submit` to TestFlight | **Yes.** Upload to EAS only |
| Google Play service account JSON key with release rights for this app | `eas submit` to Play | **Yes.** Upload to EAS only |
| Tester list: name and email for each person (Apple ID email for iOS, Google account for Android) | Internal testers | Personal data: keep it in the consoles, not in the repo |

Nothing secret goes into the repo. Signing keys (Apple distribution certificate and profile, Android upload keystore) are created and kept by EAS (`eas credentials`). The two API keys above go into EAS through `eas credentials` or the first `eas submit`. Server keys (Supabase service role, AI vendor keys) never go into the app or EAS at all.

**Backend for the first beta: none.** Until the Azerbaijani lawyer decides hosting (decision 30) there is no hosted Supabase, so leave `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` unset. The app then works on the phone only: sign-in says "not ready", nothing syncs and Snap or say reports that reading is unavailable. When a hosted project exists, add the two values as EAS environment variables (`eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value ... --visibility plaintext`, same for `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (the project's `sb_publishable_...` key, never the legacy anon JWT; RF-98) with `--visibility sensitive`, and the same for `preview`). Team builds read the `development` environment. In the same step, a PR adds the server's address to `serverFor` in `apps/mobile/release/serverGate.ts`: a preview or production build refuses any other server, and every EAS build refuses only one of the two values (RF-305).

## 2. App Store Connect (founder)

1. Certificates, Identifiers & Profiles, Identifiers, **+**, App IDs, App: register the company ID (`APP_BUNDLE_ID` in `eas.json`, without `.dev`) and turn on HealthKit. The app in step 2 needs it, and its Apple ID is needed before the first store build (section 4). A team build registers only the ID that ends in `.dev`.
2. My Apps, **+ New App**: iOS, a working name (the store name can change later), primary language English (U.K.) or (U.S.), the bundle ID from step 1, SKU (any internal code).
3. Users and Access: add each tester as a user (role "Developer" or "Marketing" is enough). Internal testers must be App Store Connect users; up to 100.
4. Users and Access, Integrations, App Store Connect API: create the key with role App Manager. Download the `.p8` once.
5. TestFlight: create an internal group "Team", add the users, turn on automatic distribution. Internal builds need no Beta App Review.
6. Export compliance appears on the first build. Our encryption (SQLCipher, HTTPS) protects only the user's own data, which is normally exempt; Dr. Fatima confirms before you answer (see `apps/mobile/README.md`).

## 3. Google Play Console (founder)

1. **Create app**: a working name, default language, App, Free, accept the declarations.
2. Testing, **Internal testing**, Testers: create an email list "Team" with the testers' Google accounts (up to 100). Copy the opt-in link for them.
3. Setup, App integrity: keep **Play App Signing** on (the default). EAS's keystore becomes the upload key.
4. Setup, API access: create a service account in Google Cloud, invite it in Play Console with "Release to testing tracks" for this app, download its JSON key.
5. Play may ask for app content items (privacy policy URL, data safety, health permissions declaration for Health Connect) before a release can roll out. Dr. Fatima has the privacy policy draft (`docs/compliance/privacy-policy-health-connect.md`).

## 4. Commands (Hirao or Sulaman, on a Mac)

One time:

```sh
npm install -g eas-cli
eas login
cd apps/mobile
eas init                      # links the EAS project; commit the projectId it writes (PR)
# set APP_BUNDLE_ID in eas.json (PR), then:
pnpm --filter @tothe100/mobile release:check
```

Every EAS build uses committed code only (`cli.requireCommit` in `eas.json`), team builds too. Never set `EAS_NO_VCS`: it turns this off. If `eas` says there are changes, don't let it commit them. `expo start` changes `apps/mobile/tsconfig.json` and removes `apps/mobile/expo-env.d.ts`: put those two back with `git restore`, or use a clean checkout. Any other change goes through a PR first.

Each team build, until the agreement texts are 1.0 (from `apps/mobile`, on an up-to-date `main`):

```sh
eas device:create                                             # once for each iPhone, before the build
eas build --platform ios --profile team
eas build --platform android --profile team                   # an APK
```

Open the install link from the EAS build page on the phone. An iPhone registered later needs a new build. The app ID ends in `.dev`, as in a development build, so the two replace each other on a phone, and the later store app installs next to it as a separate app: nothing moves over. **Give these builds to the team only.** The "yes" a person gives in them is a test and doesn't count as consent.

Each store build, once every agreement text is 1.0 and a native speaker has reviewed Azerbaijani and Japanese (`localeInfo` in `packages/core-i18n`; the build refuses before that). Three addresses must be EAS environment variables first, or the build refuses: `EXPO_PUBLIC_SUPPORT_EMAIL`, `EXPO_PUBLIC_PRIVACY_POLICY_URL` and `EXPO_PUBLIC_TERMS_URL` (real ones, the pages with `https://` and `{language}`, for example `?lang={language}` when one page has all languages; see `apps/mobile/.env.example`). It also needs `EXPO_PUBLIC_CRASH_REPORT_DSN`, or the founder's decision to go without crash reports, written in `apps/mobile/release/crashReportGate.ts` (RF-196). Before the first one, a person also checks the pages ([rulings 5.12](../compliance/step1-rulings-2026-12-26.md#512-help-and-contact-terms-version-1f-26-dec)).

**Build only from a tag on `main`:**

1. Choose a commit on `main`. In a clean checkout of it, at the root of the repository (not in `apps/mobile`), run `pnpm install --frozen-lockfile` and the full local check: `CI=true TURBO_TELEMETRY_DISABLED=1 pnpm -s turbo run lint typecheck test --force`. On GitHub, every CI job must be green on the same commit. A cancelled job doesn't count: run it again.
2. Tag that commit, push the tag and check it out (the commands below). `git status --short` must print nothing.
3. Make the builds. Before you submit one, check that its EAS build page shows that commit, and copy the build ID from that page: `eas submit` gets this ID, never `--latest`, which could take another build.
4. After the builds, write the tag, the full commit, the local result line and the link to the GitHub run in `docs/process/status.md`, by PR from another checkout. A changed file before the build would stop it.

```sh
git fetch origin
git merge-base --is-ancestor <commit> origin/main && echo "on main"   # go on only if it prints "on main"
```

```sh
git tag -a store-<version>-<number> <commit> -m "Store build"         # for example store-0.1.0-1
git push origin store-<version>-<number>
git checkout store-<version>-<number>
git status --short                                                    # must print nothing
```

**Before the first iOS submit:** put the app's Apple ID (a number: App Store Connect, App Information) in `eas.json` as `submit.production.ios.ascAppId`, by PR, before you choose the commit to tag. Without it `eas submit` looks for the app by the local ID, or makes a new one with it.

Then, from `apps/mobile`:

```sh
eas build --platform ios --profile production
eas submit --platform ios --profile production --id <build ID> # first time: asks for the API key and stores it
eas build --platform android --profile production
```

**Android, first build only:** Google does not accept the first upload through the API. Download the `.aab` from the EAS build page and upload it by hand in Play Console, Internal testing, Create new release. From the second build on:

```sh
eas submit --platform android --profile production --id <build ID>   # goes to the internal track as a draft
```

Then in Play Console, open the draft release and roll it out to internal testing. The production profile raises the build number by itself (`autoIncrement`, numbers kept on EAS); raise `version` in `app.config.ts` only for a new marketing version.

Every EAS build runs the release-safety check after install (`eas-build-post-install`) and stops if it fails. `app.config.ts` also stops any EAS build whose `APP_BUNDLE_ID` is missing, the placeholder or not neutral, and any local build (no `APP_VARIANT`) whose ID doesn't contain `tothe100`.

The `preview` profile makes an internal APK (Android) or ad hoc build (iOS, needs each iPhone registered with `eas device:create`). It needs the 1.0 agreement texts too, because it may reach people outside the team.

## 5. Check on the first build (Malik leads, everyone helps)

- [ ] Installs from the EAS link (team build), or from TestFlight and the Play opt-in link (store build); the name under the icon is "To-the-100".
- [ ] Version 0.1.0 with build number 1 or higher; the bundle ID matches `APP_BUNDLE_ID` (with `.dev` in a team build).
- [ ] Onboarding runs to Home; answers survive closing and reopening the app.
- [ ] Me tab has **no** "Health data check (testing)" link.
- [ ] Opening `tothe100://debug/health` and `tothe100://debug/seed-home?scenario=sixAreas` (from Notes or a message) only goes to Home.
- [ ] Need help? shows the emergency number and the helpline directory only: no crisis-line cards and no debug banner, for Japan, the UK, the US and Azerbaijan (decision 42).
- [ ] Snap or say does not return made-up results (no fake AI): with no backend it says reading is unavailable.
- [ ] No paywall: "See Plus" leads to the "not built" screen.
- [ ] Apple Health and Health Connect ask for steps and sleep with our text, in EN, AZ and JA.
- [ ] Dark mode and 200% text on one screen of each tab.
- [ ] No crash in a 10-minute session on one iPhone and one mid-range Android phone; note the phones in the release notes.

**For the release notes to the team, first build with RF-129 (22 Dec 2026, Gunduz):** "Update the app on all your phones. A version from before this one can't finish Delete my health information on the new server: the delete stays waiting on that phone, and nothing syncs from it until you update." After real users have the app, the RF-129 migration (`20270105100000`) is fixed forward, never rolled back.

## 6. Before real users: launch check

Dr. Fatima's [consent ruling](../compliance/consent-ruling-2026-11-30.md) (30 Nov 2026). Internal builds record the AI consent as `0.1-{lang}` (major 0, a test text). Before the first real user, and before pointing the app at any new hosted Supabase project, Hirao or Gunduz runs, from `apps/backend`:

```sh
read -rs SUPABASE_ACCESS_TOKEN && export SUPABASE_ACCESS_TOKEN   # paste a token (dashboard, Account, Access Tokens)
DATABASE_URL='postgresql://postgres.<ref>@<pooler host>:5432/postgres' \
  pnpm launch:check --project-ref <ref>      # psql asks for the database password, twice
```

`DATABASE_URL` comes from the Supabase dashboard, Connect, Session pooler; leave the password out. The script changes nothing. It fails, and the launch waits, when:

1. a tracked file switches on the fake vendor or test consents (`scripts/check-release-config.sh`, also in `pnpm test`);
2. the project's secrets include `AI_ALLOW_FAKE_VENDOR` at all. Fix: `supabase secrets unset AI_ALLOW_FAKE_VENDOR --project-ref <ref>`;
3. any `consents` row has major version 0 (`scripts/check-launch-consents.sql`). Fix, founder's call: launch on a clean project, or delete the rows with the service connection (`delete from public.consents where consent_version ~ '^0+\.';`) and run the check again. Users can never delete consent rows themselves; this is the only time we do;
4. one of the project's sign-in settings is unsafe or can't be read (`scripts/check-hosted-sign-in.sh`). Fix: set it as in the backend README, "Sign-in settings";
5. an account could have a password, or change its address (`scripts/check-launch-sign-in.sql`). Fix: apply the migrations.

Delete the access token in the dashboard afterwards.

`AI_CONSENT_REQUIRED_MAJOR` needs no separate step: `ai-extract` refuses to start with 0 unless the fake vendor is switched on, and step 2 proves it isn't. On the app side, the release-safety test (run by every EAS build) fails if the consent text names a real vendor while still at major 0, or if `eas.json` carries any server AI setting.

Record the date, project ref and result in `docs/process/status.md`.

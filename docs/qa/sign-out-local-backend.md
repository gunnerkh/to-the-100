# Sign-out on a simulator: the local backend it needs

| | |
|---|---|
| Owner | Malik (QA), 2 Jan 2027 |
| For | Part 11 of the simulator run: MT-BE-01 (email), 04, 05, 07, 15 and 18 on one simulator; 06 and 17 in part |
| Status | **Written from the code and the scripts. Nothing was started.** Only the changed settings (step 2) were tried, in a copy |
| Needs first | The founder's yes to start Docker. The first start may download images |

## Never

- Never run `supabase start` in `apps/backend` as it is. Its `project_id` is `tothe100`, so it would start our old stopped containers, which must stay untouched.
- Never run `supabase stop` without `--project-id hale-signout-tmp`, and never with `--all`.
- Never run `supabase db reset`, or the test scripts that read the `apps/backend` settings, during this run.
- Never `docker system prune` or `docker volume prune`.
- Never commit the copy, its settings or `apps/mobile/.env`. Never write the secret key in notes.

## 1. Before the start (Docker is running)

```sh
docker ps -a --filter label=com.supabase.cli.project=tothe100 --format '{{.Names}} {{.State}}' | sort > "$TMPDIR/old-before.txt"
docker ps -a --filter name=hale-signout-tmp
docker volume ls --filter name=hale-signout-tmp
lsof -nP -iTCP -sTCP:LISTEN | grep -E ':(557[0-9]{2}|8595) '
```

The last three must print nothing (apart from column titles). If an old container is already running, stop here and ask.

## 2. A backend of its own

A whole clone is needed, because the server functions read files in `packages/`. Use the same commit as the app. Run from the repo root:

```sh
S="$TMPDIR/hale-signout"
git clone --no-hardlinks . "$S"
cd "$S/apps/backend" || exit 1
sed -E -i '' \
  -e 's/^project_id = .*/project_id = "hale-signout-tmp"/' \
  -e 's/5542([0-9])/5572\1/g' \
  -e 's/^inspector_port = .*/inspector_port = 8595/' supabase/config.toml
grep -nE '^(project_id|inspector_port)|^[a-z_]*port = ' supabase/config.toml
```

**Check before going on:** `project_id = "hale-signout-tmp"`, every port is 5572x, and the inspector port is 8595. Only a comment may still say 5542x. These numbers differ from our normal stack (5542x, 8093) and from the restore rehearsal (5582x, 5592x, 8593, 8594).

## 3. Start

```sh
cd "$S/apps/backend" || exit 1
supabase start -x studio,imgproxy,realtime,storage-api,logflare,vector,supavisor,postgres-meta
supabase status
```

This is the command GitHub uses. The mail catcher and the server functions stay on: sign-in codes and account deletion need them.

Check again that the old containers have not changed:

```sh
docker ps -a --filter label=com.supabase.cli.project=tothe100 --format '{{.Names}} {{.State}}' | sort | diff "$TMPDIR/old-before.txt" -
```

## 4. The app

1. In the app's own copy, make `apps/mobile/.env` (git ignores it):
   ```
   EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:55721
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<the publishable key from supabase status>
   ```
2. Restart the dev server with an empty cache, and install the app fresh on "Hale run 5". Never the founder's iPhone 17.
3. Sign in by email with a made-up address ending in `@example.com`. The code arrives at http://127.0.0.1:55724. One email per address per minute; a code works for 10 minutes.
4. **First check:** sign in once and see that answers reach the server. If not, stop: the rest of the part would prove nothing.

## 5. MT-BE-04, what each step needs

| Step | How |
|---|---|
| Sign-out dialog; then "You're signed out." and no reminders | Signed in, everything sent |
| Unsent changes, "Try again", "Sign out anyway" | `docker ps --filter name=hale-signout-tmp` shows the container with `kong` in its name. Stop **only that one**, change an answer, then sign out. Start it again for "Try again" |
| Health agreement off, with copies held on the phone | Made on the phone, while the server can't be reached |
| The list "Saved only on this phone" | A half-finished weekly review, a confirmed sleep time, a logged drink and the setup reason |
| The logged drink | Needs the AI test server, see below. Otherwise leave it out and write "not tested" |
| "Export your data" | Opens Me; the export itself needs the server functions |
| Large text, dark, small phone | As in the run plan |

**AI test server, only for the drink.** Put these three lines in a temporary file, and run `supabase functions serve --env-file <file>` in `$S/apps/backend`: `AI_VENDOR=fake`, `AI_ALLOW_FAKE_VENDOR=1`, `AI_CONSENT_REQUIRED_MAJOR=0`. No real AI company is contacted.

**Not proven by this run:** sign-in with Apple or Google, airplane mode on a real phone, and the parts that need two phones.

## 6. Clean up

```sh
supabase stop --no-backup --project-id hale-signout-tmp
docker ps -a --filter name=hale-signout-tmp
docker volume ls --filter name=hale-signout-tmp
docker ps -a --filter label=com.supabase.cli.project=tothe100 --format '{{.Names}} {{.State}}' | sort | diff "$TMPDIR/old-before.txt" -
```

The last three must show nothing left and no difference. Then delete `$S`, `$TMPDIR/old-before.txt` and `apps/mobile/.env`, take the app off the simulator, and quit Docker if this run started it.

## Questions for Gunduz, before the start

1. Account deletion without Apple and RevenueCat keys: the code leaves those steps open. Is that enough for MT-BE-07?
2. Does stopping only the `kong` container look like "offline" to the app, or like a server fault? The simulator itself stays online.

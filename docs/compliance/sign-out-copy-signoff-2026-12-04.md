# Sign-out and account mismatch copy: HW sign-off (4 Dec 2026)

Dr. Fatima, 4 Dec 2026. Reviewed: Halimat's section "Sign out and the account mismatch screen (architecture 5.3.3, 4 Dec 2026)" in [other-screens.md](../design/other-screens.md#sign-out-and-the-account-mismatch-screen-architecture-533-4-dec-2026) (PR #180), against [architecture 5.3.3](../architecture/architecture.md#533-sign-out-and-account-switch-on-one-phone-30-nov-2026-hirao) incl. "Decided 4 Dec 2026", the code on this branch (`unparkAfterUpdate` in `apps/mobile/src/sync/appSync.ts`; EF4: `checkInTime` is a phone-only setting) and W1-W10 in [f15-consent-checklist.md](f15-consent-checklist.md).

Checklist: (a) accurate about phone and server, (b) no promise the code doesn't keep, (c) no blame, (d) shared-phone privacy, (e) plain for ages 40-70, (f) GDPR/APPI fit for a deletion notice (W3, W6, W9).

This is guidance, not legal or medical advice. Every deletion line stays **LEGAL** until counsel answers (W10).

## Result: four changes, everything else passes

| Key | Result | Exact change |
|---|---|---|
| `account.signOutRow` | Pass | |
| `account.signOut.title`, `.body`, `.healthAppLine`, `.confirm`, `.cancel` | Pass | "Removes" (it comes back) vs "deletes" (gone for good) is the right split; no erasure claim about the server (Art. 17 not engaged by a sign-out) |
| `account.signOut.settingsLine` | **Change (a, b)** | The check-in reminder time is phone-only too (EF4, `phone.settings.checkInTime`), so reminders don't come back by themselves. Use: "App lock, your Need help country and your reminder time are saved only on this phone, so you'll set them again after you sign in. Until then, reminders on this phone stop." ("saved only", not "kept only": "kept" reads oddly next to "removes") |
| `account.signOut.checking`, `.working`, `.doneNotice` | Pass | |
| `account.signOut.failed` | **Change (a, W9)** | The check runs a sync pass that may already have saved some changes to the account, so "nothing was changed" is not strictly true. Use: "Signing out didn't finish. Nothing was deleted from this phone. You can try again." |
| `account.signOut.wipeFailed` | Pass | Honest that information is still on the phone and when it finishes |
| `account.unsynced.title`, `.body`, `.stuckTitle`, `.stuckLine`, buttons | Pass | "This can't be undone" only where true. "Updating the app may help" is kept by the code (`unparkAfterUpdate`, once per version) |
| `account.mismatch.title`, `.body`, `.signInEarlier`, `.deleteData` | Pass | No blame, names no one, says nothing moved (true: `canSync` and `boundRpc` refuse every pass) |
| `account.mismatch.deleteTitle`, `.deleteBody`, `.deleteConfirm` | Pass | Leaving out "can't be undone" here is correct: synced information is still in the earlier account |
| `account.mismatch.checking`, `.working`, `.failed`, `.wipeFailed` | Pass | `failed` is true here: sync is blocked, the check only counts |
| `account.mismatch.unsyncedTitle`, `.unsyncedBody`, `.stuckTitle`, `.deleteUnsyncedConfirm` | Pass | |
| `account.mismatch.stuckLine` | **Change (b)** | Updating the app alone can't help while the new account is signed in (sync stays blocked). Use: "{count, plural, one {# change on this phone couldn't} other {# changes on this phone couldn't}} be saved to the earlier account. Signing in with the earlier account and updating the app may help. If you delete now, {count, plural, one {it is} other {they are}} deleted from this phone. This can't be undone." |
| `account.mismatch.doneNotice` | **Change (e)** | Every other line says "the earlier account"; "other" makes a 40-70 reader wonder if a third account is meant. Use: "The earlier account's information is deleted from this phone." |

Seima may translate the passing keys now, and the four changed keys once Halimat adopts the wording above (or her own wording that keeps the same facts).

## Conditions for the build (not copy; Sulaman, Malik)

1. Shared phone: the mismatch screen must open before any screen shows the earlier account's information (no Home, score or check-in flash behind or before it). Malik: add to the mismatch e2e case.
2. After "Sign in with the earlier account", the new account's session is gone before the sign-in screen opens (5.3.3 decision 1 gap: `signInEarlier` TODO).
3. Privacy policy (counsel, L-list): one sentence that signing out deletes the app's copy on the phone, and that changes not yet saved to the account are deleted with it. Not blocking this copy.

## Hirao's question 5: sign-in method hint on the mismatch screen

**Ruling: yes, with the conditions below.**

Reason: the sign-in method (Apple, Google or email) identifies no one; it is one of three values shared by millions of people, and it tells whoever holds the phone nothing about the earlier person's health or identity. It solves a real problem (a 40-70 user who can't tell which account "the earlier account" is) and it removes pressure toward the riskier fix of showing the email. The data-minimisation cost is one low-sensitivity value, kept locally and deleted with the wipe.

Conditions:
1. Store only the provider (`apple`, `google`, `email`) in `sync_state` (`syncedProvider`) at adoption. Never the email, a masked email, the Apple relay address, a name or an avatar.
2. Phone only: never sent to the server, never in an analytics event or log. It goes with every wipe (sign-out, mismatch delete, account delete).
3. No hint when the value is missing (installs bound before this ships): the copy then stays as it is.
4. Wording must not assume the holder is the earlier person ("You used ..." does on a shared phone). Suggested key `account.mismatch.methodHint`, after the body: "{method, select, apple {The earlier account used Sign in with Apple.} google {The earlier account used Sign in with Google.} other {The earlier account used an email address to sign in.}}" Halimat owns the final words; Seima translates; LEGAL with the rest until counsel.
5. Shown on the mismatch ask state only.

## AZ/JA check (4 Dec)

Dr. Fatima, 4 Dec 2026. Written check of Seima's `account` block in `packages/core-i18n/src/consts/az.ts` and `ja.ts` (PR #180) against the English above, as applied in `en.ts`. Checklist as for the delete-account check: meaning matches; nothing more or less promised (what is deleted from the phone, what stays on the server, "can't be undone", "the earlier account", method hint never naming an email); no blame; plain register for ages 40-70; placeholders kept. I am not a native AZ or JA speaker: this is a meaning and promise check, and native review is still needed. Guidance, not legal or medical advice; deletion lines stay **LEGAL** (W10).

**Result: four AZ changes, one JA change; everything else passes.** Placeholders (`{healthApp}`, `{count}`/`#`, `{method}`) are kept in every key; all four changed sign-off keys (`settingsLine`, `signOut.failed`, `mismatch.stuckLine`, `mismatch.doneNotice`) are carried correctly in both languages.

| Key | AZ | JA |
|---|---|---|
| `account.signOutRow`, `signOut.title`, `.confirm`, `.cancel`, `.healthAppLine` | Pass | Pass |
| `account.signOut.body` | **Change.** "tətbiq məlumatlarınızı götürür" without "from this phone" can read as "the app takes your information", i.e. collects it: the opposite of the message. Keep the removes/deletes split with "çıxarır" (not "silir"). Use: "Hesabınızdakı hər şey serverlərimizdə qalır və yenidən daxil olanda bu telefona qayıdır. Tətbiq isə məlumatlarınızı bu telefondan çıxarır və ilk dəfə açdığınız kimi yenidən başlayır." | Pass (「取り除かれ」 keeps the split) |
| `account.signOut.settingsLine` | **Change (e, length).** Meaning is right, but one long sentence with "yenidən ... təzədən" is hard to read. Same facts, three short sentences. Use: "Tətbiq kilidi, “Kömək lazımdır?” üçün seçdiyiniz ölkə və xatırlatma vaxtınız yalnız bu telefonda saxlanılır. Daxil olandan sonra onları yenidən quracaqsınız. O vaxta qədər bu telefonda xatırlatmalar dayanır." | Pass (「困ったときは」 matches `needHelp.link`) |
| `account.signOut.checking`, `.failed`, `.retry`, `.doneNotice` | Pass ("heç nə silinmədi", no "nothing was changed") | Pass |
| `account.signOut.working` | **Change**, to match `body`. Use: "Hesabdan çıxılır və məlumatlarınız bu telefondan çıxarılır…" | Pass |
| `account.signOut.wipeFailed` | **Change.** In "bu, onu növbəti dəfə açanda" neither pronoun has a clear referent ("onu" can be read as the information). Name the subject, as `mismatch.wipeFailed` does with "silmə onu". Use: "Hesabdan çıxmaq başa çatmadı. Məlumatlarınızın bir hissəsi hələ də bu telefondadır. Başa çatdırmaq üçün “Yenidən cəhd edin” düyməsinə toxunun. Tətbiqi bağlasanız, hesabdan çıxma onu növbəti dəfə açanda başa çatacaq." | Pass |
| `account.unsynced.*` | Pass ("Bunu geri qaytarmaq mümkün deyil" only where EN says it) | Pass (「この操作は取り消せません」 only where EN says it) |
| `account.mismatch.title`, `.body`, `.signInEarlier`, `.deleteData` | Pass (no blame; "əvvəlki hesab" throughout) | Pass (「以前のアカウント」 throughout) |
| `account.mismatch.methodHint` | Pass (impersonal, names no email) | **Change.** Our own sign-in buttons say 「Appleで続ける」 / 「Googleで続ける」 (`onboarding`), so quoting 「Appleでサインイン」 / 「Googleでログイン」 points to labels the user won't find in this app, and mixing サインイン/ログイン in one hint reads as two different things. Use the app's one term, no quotes: "{method, select, apple {以前のアカウントでは、Appleでのログインが使われていました。} google {以前のアカウントでは、Googleでのログインが使われていました。} other {以前のアカウントでは、メールアドレスでのログインが使われていました。}}" |
| `account.mismatch.deleteTitle`, `.deleteBody`, `.deleteConfirm` | Pass (no "can't be undone"; earlier account stays on servers) | Pass |
| `account.mismatch.checking`, `.working`, `.failed`, `.wipeFailed`, `.doneNotice` | Pass | Pass |
| `account.mismatch.unsyncedTitle`, `.unsyncedBody`, `.stuckTitle`, `.stuckLine`, `.deleteUnsyncedConfirm` | Pass | Pass |

Inventory rows 684-699 stay as they are until Seima applies the five changes; then they can read "Fatima AZ/JA check passed 4 Dec; native review pending".

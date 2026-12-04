# Delete my account AZ/JA text: wording check

| | |
|---|---|
| Checked by | Dr. Fatima (clinical and compliance advisor), 4 December 2026 (round 24) |
| Checked | Seima's AZ and JA for the nine `me.privacy.deleteAccount.` keys in #175 (`keepAccount`, `keptToast`, `signInAgainBody`, `signIn`, `capBody`, `capBodyWeb`, `emailUs`, `emailSubject`, `openWebDelete`) in `packages/core-i18n/src/consts/az.ts` and `ja.ts`; [string inventory](../localisation/string-inventory.md) rows 675-683; [native review batch 7](../localisation/native-review-batch-7.md) section 6 |
| Against | My English sign-off, [receipt-registration check section 6](receipt-registration-check-2026-12-02.md#6-sign-off-halimats-round-22-delete-my-account-strings-148-3-dec-2026), and section 5 item 4 (no pressure, no loss wording) |
| Result | **Pass. Nothing has to change before native review.** All nine keys pass. Every line stays LEGAL until counsel answers L6 and L11, and the ship conditions on `capBody`, `capBodyWeb` and `openWebDelete` from section 6 still apply |

**This is not legal or medical advice.** I read the AZ and JA through Seima's back-translations and my own reading. Grammar, register and naturalness are for Seima and the native reviewers (decision 33). Counsel still has to confirm the promise and the support process (L6, L11).

## 1. What I checked in every key

1. **Meaning matches the signed-off English.** Nothing is promised that the English doesn't promise, and nothing is lost: "nothing was changed", who deletes (we do, on the email route), and the web route.
2. **No blame and no pressure.** No AZ "təəssüf", "itirəcəksiniz", no JA 「残念」「失われます」. Keeping the account doesn't sound like relief, and deleting doesn't sound like loss.
3. **Plain register for ages 40-70.** AZ uses polite "siz" throughout. JA uses です/ます, with 「ご連絡いただければ」 for the request.
4. **Placeholder.** `{supportEmail}` is in `capBody` and `capBodyWeb` in both languages, as one piece. AZ never adds a suffix to it ("ünvanına" carries the case). JA 「{supportEmail}まで」 is fine: the particle doesn't change the address, so it can still be copied.

## 2. Per key

| Key | AZ | JA | Notes |
|---|---|---|---|
| `signInAgainBody` | Pass | Pass | Same "finish" verb as `keptToast` in both (AZ "silməyi başa çatdırmaq", JA 「削除を完了する」), as my condition required. No "session" or "expired" |
| `signIn` | Pass | Pass | JA 「ログインする」 vs 「ログイン」 (N1) is style only. Either is fine for me |
| `keepAccount` | Pass | Pass | **Seima's point 3.** "Hesabım qalsın" (first person) matches "Keep my account" more closely than "Hesab qalsın" and is just as neutral: no loss word, no "are you sure". The choice between the two is a style decision for the native reviewer (N2). Either passes for me, as long as all "keep" buttons use one style (inventory row 616 and the quit plan's "Plan qalsın") |
| `keptToast` | Pass | Pass | **Seima's point 2.** "…barədə sizə artıq xatırlatmayacağıq" means "we won't remind you any more": "artıq" means "no longer", which is the same as "stop". It is not the absolute "again" I removed from the English. Only the reminders stop, and it does not say deleting is closed. If the native reviewer rewrites it: keep "silməyi başa çatdırmaq" (the link with `signInAgainBody`), and **do not use "bir daha" or "heç vaxt"** (never again). The alternative in N3(b), "Hesabınızın silinməsini başa çatdırmağı…", is acceptable only if `signInAgainBody` changes to the same verb form. JA 「今後はお知らせしません」 is a plain statement with no apology. 「今後は」 means "from now on", which is fine. **Do not use 「二度と」** |
| `capBody` | Pass | Pass | **Seima's point 1.** Naming "the deleting" instead of "This" adds nothing: in the English, "This" refers to the deletion. "Heç nə dəyişmədi" / 「何も変更されていません」 keeps "nothing was changed". AZ "{supportEmail} ünvanına yazın, hesabınızı biz siləcəyik" and JA 「…ご連絡いただければ、こちらでアカウントを削除します」 promise the same thing as "we'll delete your account for you", no more: we delete it after they email us. Neither adds a timeframe or "at once". 「削除します」 or 「削除いたします」 (N4) is a politeness choice for the native reviewer, and both carry the same promise. The section 6 ship conditions (a)-(c) still apply |
| `capBodyWeb` | Pass | Pass | Same first sentence as `capBody`. The web route ("saytımızda silə" / 「当社のウェブサイトで削除できます」) and the email route are both there. Like the English, the email route here makes no "we'll delete" promise, which is correct. The conditions on the page (sign-in required, same scope, store notice) still apply |
| `emailUs` | Pass | Pass | "e-poçtla" or "məktub" (N4) is a native-review choice. Either is fine for me |
| `emailSubject` | Pass | Pass | AZ "To-the-100 hesabımın silinməsi" ("Deletion of my To-the-100 account") and JA 「…削除依頼」 ("deletion request") are both written as the user's own request. The app adds nothing beyond the subject. Brand untranslated. Support must recognise both (F15 checklist section 10, step 1) |
| `openWebDelete` | Pass | Pass | Says whose page ("Hesabı silmə", 「アカウント削除」). The `capBodyWeb` conditions apply |

## 3. For Seima and the native reviewers

- No change is required from me. If a native reviewer changes a HW or LEGAL line (rows 675, 678, 679, 680), send me the back-translation before it goes into the files, as batch 7 section 6.1 item 5 says. I only re-check the meaning and the promise, not the style.
- The "finish" link (rows 675 and 678) and the shared first sentence (rows 679 and 680) must move together (batch 7 section 6.4).

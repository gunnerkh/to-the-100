# To-the-100: native review, batch 6 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 1.1 (23 Dec 2026). **Ready to send: rows 1-8 only. Section 9 is not part of what is sent** |
| Owner | Seima (localisation). Health and legal rows also go to Dr. Fatima; English questions to Halimat; locale-file fixes to Seima (translation-file editor) and test changes to Sulaman |
| Last updated | 23 December 2026 |
| Strings | **8 rows**, all in the app's locale files on `main` (#149, merged 2 Dec): the Export my data row, its notice, states and system prompt (7, inventory rows 663-669), and the health delete's export line (1, inventory row 593) |
| Checked | **AZ and JA checked for meaning, Dr. Fatima, 23 Dec 2026:** rows 1-8 approved, no changes. Text matches the app. Not native-approved |
| Not sent | Section 9 (first drafts for Delete my account). Those rows are [batch 7](native-review-batch-7.md) rows 6-14, and are reviewed there |
| Status | Rows 1-8 are `seima-reviewed` at most. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Related | [Batch 1](native-review-batch-1.md) (reviewer brief), [batch 4](native-review-batch-4.md) (row 57 `deleteAccount.exportLine`, Q7 quote marks, Q8 "keep" buttons), [batch 5](native-review-batch-5.md), [glossary](../process/glossary.md) G75, G94, G102, G104, G105, G109, G110, [string inventory](string-inventory.md) rows 593, 627, 663-669, [other-screens: Export my data](../design/other-screens.md#export-my-data-pd4-2-dec-2026) and [Delete my account](../design/other-screens.md#3-delete-my-account-f15), [compliance 2.3](../compliance/compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads) |

This is the sixth set of strings for our two native reviewers. It is short. It covers **Export my data**: one row in Profil → Məxfilik və məlumatlar / マイページ →「プライバシーとデータ」. Tapping it makes one file with the information the app keeps about the person and opens the phone's own share sheet, so they can save it or send it somewhere. Exporting your data is a legal right, so the words must be clear to everyone, including people who rarely use a computer.

The English is final: Halimat wrote it and Dr. Fatima checked the privacy wording (#144, items H1-H6; marked **HW** and **LEGAL**). The Azerbaijani and Japanese are mine (Seima, an AI language reviewer). **A native speaker has to check all of it before anything ships to users.**

**Round 22 check:** I compared every key added or changed in round 22 (#141-#151) with batches 1-5. New user-facing strings in the app: only the Export keys from #149 (rows 1-7) and `deleteHealth.exportLine`, which #149 added to the files (row 8; its twin `deleteAccount.exportLine` was batch 4 row 57). #142, #143, #146, #147, #150 and #151 added no user-facing text. #148 added English for nine new Delete my account keys; they are reviewed in batch 7 (rows 6-14).

---

## 1. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, register Siz and です/ます, glossary, the no-suffix rule for placeholders, how to send comments back). New in this batch:

1. **The person must understand the word for "export".** It is a legal right (getting a copy of your own data), so if the row's name is unclear, the right is hard to use. Read row 1 as someone of 65 who has never exported anything: would you know what tapping it does? (Q1, Q2.)
2. **The notice under the row (row 3) is a fact, not a warning.** It tells people that once the file leaves the app, the app no longer protects it. It must be clear and calm: no fear, no blame, no "danger" words (AZ "təhlükə", "xəbərdarlıq"; JA 「危険」「警告」). (Q4.)
3. **Nothing here is health advice,** but the file holds health information, so rows 2 and 3 are checked by Dr. Fatima too. Give an **English back-translation** for every change you suggest to a row marked **HW** or **LEGAL**.
4. **Where to see it.** The Export row (rows 1-7) and the health delete's export line (row 8) are in the app's code now. If you don't see them, your test build is an older one. Section 7 says where each line shows.

### 1.1 Specific questions in this batch

Answer these in the comment sheet (section 8) with the question number.

| Q | Rows | Language | Question |
|---|---|---|---|
| Q1 | 1, 6, 7, 8 | AZ | **"ixrac" for export (glossary G110).** "Məlumatlarınızı ixrac edin" is the standard term (data law, office software), and the onboarding consent already says "ixrac". But it's formal, and in everyday speech "ixrac" is a country's exports. (a) Would people over 60 understand "Məlumatlarınızı ixrac edin" as "get a file of your data"? (b) If not, would "Məlumatlarınızın nüsxəsini alın" ("get a copy of your data") be better? I avoided "eksport" (technical) and "yükləyin" (means download, upload and install alike). If you choose the fallback, rows 1, 6, 7 and 8 and the account delete's export line change together. |
| Q2 | 1, 6, 7, 8 | JA | **「書き出す」 for export (G110).** Japanese Apple and Microsoft software uses 「書き出す」 for Export, and onboarding already says 「データを書き出したり」. (a) Is 「データを書き出す」 clear to someone who rarely uses a computer, or would they expect 「エクスポート」, 「ダウンロード」 or 「保存」? I avoided 「エクスポート」 (katakana where a Japanese word exists) and 「ダウンロード」 (nothing comes from a server; the file is made on the phone). (b) Row 8: does 「先にデータを書き出してください」 read naturally, with 「データを書き出して」 as the link? |
| Q3 | 2, 6 | AZ, JA | **The helper line and the system prompt.** (a) AZ row 2 has no verb: "Tətbiqin sizin haqqınızda saxladığı məlumatlar bir faylda." ("The information the app keeps about you, in one file.") Natural as a short helper under a row, or does it need a verb ("…bir fayla toplanır")? (b) JA row 2 says 「あなたについての情報」. 「あなた」 can sound distant or odd in Japanese. Would 「アプリに保存されている、ご自身の情報を1つのファイルにまとめます。」 be more natural? (c) Row 6, AZ "kimliyinizi təsdiqləyin" ("confirm your identity"): does it sound like showing an ID card at an office? The phone then asks for a fingerprint, face or screen lock. Alternative: "…bunun siz olduğunuzu təsdiqləyin". |
| Q4 | 3 | AZ, JA | **The notice (HW, LEGAL).** "When you share or save the file, the app no longer protects it. Anyone who has the file can read it." (a) Is it calm and clear, with no fear or blame? (b) AZ "Fayl kimdə olsa, onu oxuya bilər": natural, and clearly "anyone who has it", not "whoever it belongs to"? (c) JA 「アプリによる保護はなくなります」: does it sound as if the app is taking protection away as a punishment? 「アプリでは保護されなくなります」 is an alternative. (d) JA 「誰でも中身を読めます」: clear, or too blunt? |

---

## 2. How to read the tables

- **AZ now / JA now** is the text in the app today.
- **Proposed fix** is the exact text I'd like in the files, or "—" if I'd keep the current text. **Review the proposed text where there is one**, and the current text where there isn't.
- **Context** says where the line shows and who sees it. Register is the batch 1 default: AZ Siz form (buttons and rows in the Siz imperative, "-in/-ın/-un/-ün"), JA です/ます (buttons and rows in the plain form, 〜する).
- **Flags:** HW = health wording (Dr. Fatima), LEGAL = privacy or rights wording (counsel per market later), GL = glossary term, LEN = length risk, PZ = placeholder or link words, SYS = shown inside the phone's own dialog.
- **Length:** characters EN / AZ / JA, approximate.
- **Pri:** 1 = check first, 2 = normal, 3 = quick check.

---

## 3. Export my data (Me → Privacy and data)

One row. Under its title: a helper line and, always, the notice. Tapping it: the phone's own identity prompt (only if app lock is on), then "Preparing your file…", then the phone's share sheet. If it fails, a failure line and "Try again" (`common.tryAgain`, batch 2 row 16). No confirm step, no "Done" message.

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `me.privacy.export.row` | Export my data | Məlumatlarınızı ixrac edin | データを書き出す | **Q1, Q2.** AZ Siz imperative without "my", like "Sağlamlıq məlumatlarınızı silin" (G102). JA plain form, like 「健康情報を削除する」 | — | Row title in Privacy and data, between "Phone permissions" and "Delete my health information" | 14 / 26 (+86%) / 8. Row title wraps to 2 lines at 200%, never cut | GL G110, LEN, LEGAL | 1 |
| 2 | `me.privacy.export.helper` | One file with the information the app keeps about you. | Tətbiqin sizin haqqınızda saxladığı məlumatlar bir faylda. | アプリが保存している、あなたについての情報を1つのファイルにまとめます。 | **Q3 (a), (b).** Must not say "everything" (Dr. Fatima H2): the file holds what the app keeps, not every trace. JA has a verb (「まとめます」), AZ doesn't | — (JA alternative in Q3 b if the reviewer prefers it) | Helper 1 under the row; replaced while preparing or after a failure | 54 / 58 / 35 | HW, LEGAL | 1 |
| 3 | `me.privacy.export.notProtected` | When you share or save the file, the app no longer protects it. Anyone who has the file can read it. | Faylı paylaşdıqda və ya yadda saxladıqda tətbiq onu artıq qorumur. Fayl kimdə olsa, onu oxuya bilər. | ファイルを共有したり保存したりすると、アプリによる保護はなくなります。ファイルを持っている人は誰でも中身を読めます。 | **Q4.** The PD4 notice. Always shown on the row, before the person taps, never hidden. Names no place (email, cloud) on purpose. No "warning" word, no icon, no red | — | Helper 2 under row 2, secondary text (15 pt or more) | 99 / 100 / 56. AZ about 2 lines longer than EN at 200%; the row grows, never cuts | HW, LEGAL | 1 |
| 4 | `me.privacy.export.preparing` | Preparing your file… | Faylınız hazırlanır… | ファイルを準備しています… | Fine. Screen reader announces it once | — | Replaces row 2 while the file is made (usually under a second) | 20 / 20 / 13 | — | 3 |
| 5 | `me.privacy.export.failed` | Your file couldn't be prepared. Nothing was changed. | Faylınızı hazırlamaq mümkün olmadı. Heç nə dəyişmədi. | ファイルを準備できませんでした。何も変更されていません。 | "Heç nə dəyişmədi" / 「何も変更されていません」 as in the delete failure lines (batch 4). No "xəta" / 「エラー」 | — | Replaces row 2 after a failure, with "Try again" under it | 51 / 52 / 28 | LEGAL | 2 |
| 6 | `me.privacy.export.authReason` | Confirm it's you to export your data. | Məlumatlarınızı ixrac etmək üçün kimliyinizi təsdiqləyin. | データを書き出すには、ご本人であることを確認してください。 | **Q1, Q2, Q3 (c).** JA 「ご本人であることを確認」 is the usual phrase in Japanese banking and phone apps | — (AZ alternative in Q3 c) | **Inside the phone's own prompt** (Android: the prompt title; iPhone: on Touch ID and the passcode screen; Face ID shows its own words). Only when app lock is on | 37 / 56 (+51%) / 28 | GL G110, SYS, LEN | 2 |
| 7 | `me.privacy.export.linkWords` | export your data | məlumatlarınızı ixrac edin | データを書き出して | **Q1, Q2.** Not shown alone: the app finds these words inside row 8 and the account delete's export line (batch 4 row 57) and makes only them the link. They must appear **exactly once, letter for letter**, in both lines. If you change row 8 or the link words, change all three together, or the whole line becomes the link | — | Link inside the export line on step 1 of both deletes. Screen reader: "…, link" | 16 / 26 / 9 | PZ, GL G110 | 2 |
| 8 | `me.privacy.deleteHealth.exportLine` | To keep a copy, export your data first. | Nüsxəsini saxlamaq istəsəniz, əvvəlcə məlumatlarınızı ixrac edin. | 控えを残したい場合は、先にデータを書き出してください。 | **Q1, Q2 (b).** Same words as the account delete's line (batch 4 row 57), so review both together. Link words (row 7) in bold on screen | — | Step 1 of "Delete my health information", before "This can't be undone." | 40 / 66 / 27 | PZ, GL G110, LEGAL | 2 |

---

## 4. Rows that depend on each other

| If a reviewer changes… | …then also change | Why |
|---|---|---|
| Row 1 (the word for export) | Rows 6, 7, 8, batch 4 row 57, onboarding `consent.rights` (batch 2) | One word for one thing (G110) |
| Row 7 (link words) | Row 8 and batch 4 row 57, letter for letter | The link is found by exact match (unit test) |
| Row 8 | Batch 4 row 57 | The two delete screens use the same line |

---

## 5. Length at 200% text

Malik: screenshot these at 200% on a 360 × 800 phone, in AZ and JA, once the Export row is in a build.

| Row | Where | Risk |
|---|---|---|
| 1, 2, 3 | Privacy and data, Export row | AZ row title +86% wraps to 2 lines; the notice must show in full under the helper, nothing cut |
| 6 | Android identity prompt title | AZ 56 characters: Android may cut a long prompt title with "…". If it does, tell me and I'll shorten it (for example "Kimliyinizi təsdiqləyin") rather than lose the start |
| 8 | Delete my health information, step 1 | AZ 66 characters; the link words must stay one tappable piece when the line wraps |

---

## 6. For the team

### 6.1 Translation-file changes I'll make next (one PR, after the reviewers answer)

| Rows | File | Change | Waits for |
|---|---|---|---|
| 1, 6, 7, 8 (+ batch 4 row 57, onboarding `consent.rights`) | `az.ts` | Only if the AZ reviewer picks the fallback: "ixrac edin" → "…nüsxəsini alın" in all of them at once | Q1 |
| 1, 6, 7, 8 (+ batch 4 row 57, onboarding `consent.rights`) | `ja.ts` | Only if the JA reviewer prefers another word | Q2 |
| 2 | `ja.ts` `me.privacy.export.helper` | 「あなたについての情報」 → 「ご自身の情報」 if the reviewer agrees | Q3 (b); HW back-translation |
| 3 | both | Only reviewer changes | Q4; HW, LEGAL back-translation to Dr. Fatima |
| 6 | `az.ts` `me.privacy.export.authReason` | "kimliyinizi" → "bunun siz olduğunuzu" if the reviewer agrees | Q3 (c) |

**Sulaman:** the link-words test checks rows 7 and 8 and batch 4 row 57 in every language. If Q1 or Q2 changes the word, the test should still pass because I'll change all three in one commit; nothing for you to do unless it fails.

### 6.2 For Dr. Fatima

- Rows 2 and 3 are HW and LEGAL; any reviewer change comes to you with an English back-translation.
- Q4 (c): if the JA reviewer prefers 「アプリでは保護されなくなります」, the meaning is the same ("the app no longer protects it"); only the tone is softer.

### 6.3 Glossary

- **G110** "export (my data)" added (glossary 1.9) with the older-users question (Q1, Q2) and the fallback.
- **G109** (quoting a button name) is now in the glossary as `proposed`. Section 9 below keeps the button names out of the quoted-name lines, so nothing new depends on the «…» answer.

### 6.4 Strings that most need the native reviewer

1. **The word for export:** rows 1, 7, 8 (Q1, Q2). It decides whether people can find a legal right.
2. **The notice:** row 3 (Q4). Calm, clear, legally exact.
3. **"you" and "identity":** rows 2 and 6 (Q3).

---

## 7. Where each part shows (for reading without the screen)

| Rows | Screen | Who sees it |
|---|---|---|
| 1-3 | Profil → Məxfilik və məlumatlar / マイページ →「プライバシーとデータ」, Export row | Everyone |
| 4, 5 | Same row, while preparing or after a failure | Anyone who taps it |
| 6 | The phone's identity prompt | People with app lock on |
| 7, 8 | Delete my health information, step 1 (and Delete my account, step 1: batch 4 row 57) | Anyone starting a delete |

---

## 8. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments): one line per row you want to comment on. Rows you don't list count as `OK`. Write `OK`, `→ new text` with a reason, or `?` with a question. Answer Q1-Q4 by number. Give an English back-translation for every **HW** or **LEGAL** row you change.

| # or Q | AZ native | AZ back-translation (HW, LEGAL rows) | JA native | JA back-translation (HW, LEGAL rows) |
|---|---|---|---|---|
| | | | | |

---

## 9. Next: Delete my account, new states (drafts; EN signed off 3 Dec)

**Don't send or review this section. It is kept for the team's record only.** These rows are batch 7 rows 6-14 ([batch 7 section 6](native-review-batch-7.md#6-delete-my-account-sign-in-needed-keep-my-account-and-the-email-route)). They have been in `az.ts` and `ja.ts` since 4 Dec (inventory rows 675-683), and Dr. Fatima passed the AZ and JA on 4 Dec. Everything below is the text as it stood on 3 Dec.

Status on 3 Dec: EN signed off, drafts not in the files yet. Halimat's English for these nine keys is in [other-screens, Delete my account](../design/other-screens.md#3-delete-my-account-f15) (key table, round 22, #148). Dr. Fatima signed it off on 3 Dec 2026 (`docs/compliance/receipt-registration-check-2026-12-02.md` section 6, branch `fatima-delete-strings-signoff`, not yet on `main` when I wrote this) with **one change**: `keptToast` is now "We'll stop reminding you to finish deleting your account.", with the same "finish" verb as `signInAgainBody`, and in JA a plain statement, not an apology. Dr. Fatima's other conditions: "To-the-100" stays untranslated in `emailSubject`; `{supportEmail}` takes no AZ case ending (treated like a brand name). Both are met below. **Nothing below is in `az.ts` or `ja.ts` yet**; I add it in the next translation-file PR. Halimat: other-screens' key table still shows the old `keptToast` English until Dr. Fatima's branch merges. These rows then go to the reviewers in batch 7, with the questions N1-N4.

All nine are **hosted only** (signed-in builds): the phone-only beta never shows them. They appear when deleting an account can't finish in one go:
- **Sign-in needed:** the sign-in expired before "Try again". Title "Your account wasn't deleted" (`failedTitle`, already translated: AZ "Hesabınız silinmədi", JA 「アカウントは削除されませんでした」) + `signInAgainBody`, buttons `signIn` and "Not now".
- **Unknown, "Keep my account":** the person decides not to delete after all; one tap, then the toast `keptToast`.
- **Cap:** the server refuses (too many delete attempts), so the app offers email (`capBody`, `emailUs`, `emailSubject`) and later a web page (`capBodyWeb`, `openWebDelete`).

Existing words reused: "Yenidən cəhd edin" / 「もう一度試す」 (Try again), "İndi yox" / 「あとで」 (Not now), "Daxil olun" / 「ログイン」 (sign-in screens), "{email} ünvanına" (email sign-in), 「当社の」 (our), 「おたずね」 (G77).

| # | Key | English (signed off 3 Dec) | AZ draft | JA draft | Seima's notes | Length EN / AZ / JA | Flags |
|---|---|---|---|---|---|---|---|
| N-1 | `deleteAccount.signInAgainBody` | Sign in again to finish deleting your account. | Hesabınızı silməyi başa çatdırmaq üçün yenidən daxil olun. | アカウントの削除を完了するには、もう一度ログインしてください。 | "daxil olun" / 「ログイン」 as on the sign-in screens. No "session", "token", "expired" (W3): neither draft has a word for them | 46 / 58 / 30 | HW, LEGAL |
| N-2 | `deleteAccount.signIn` | Sign in | Daxil olun | ログインする | Button verb. AZ as `emailSignIn.verify`. JA 「ログインする」 (plain form, like the other buttons); the sign-in screen's own button is 「ログイン」, a noun. **N1** | 7 / 10 / 6 | — |
| N-3 | `deleteAccount.keepAccount` | Keep my account | Hesabım qalsın | アカウントを残す | Next to "Yenidən cəhd edin" / 「もう一度試す」, same size, neither primary. AZ first person ("Let my account stay") because it is the person's own decision, as batch 5 row 60 "Bəli, tərk etmə tarixim qalsın"; it also follows batch 4 Q8 ("Hesab qalsın"). JA same text as step 2's `keep`, so people recognise it. **N2** | 15 / 14 / 8 | LEGAL |
| N-4 | `deleteAccount.keptToast` | We'll stop reminding you to finish deleting your account. (**Changed** by Dr. Fatima, 3 Dec; was "We won't ask about deleting your account again.") | Hesabınızı silməyi başa çatdırmaq barədə sizə artıq xatırlatmayacağıq. | アカウントの削除を完了するよう、今後はお知らせしません。 | Same "finish" verb as N-1 in each language: AZ "silməyi başa çatdırmaq", JA 「削除を完了する」. Says only that the reminders stop, not that deleting is no longer possible. Neutral, no relief or regret. JA a plain statement (no 「申し訳ありません」, no 「ご了承ください」); 「お知らせ」 is the app's word for reminders (`deleted.profile`). AZ "xatırlatmayacağıq" (we won't remind), not "bildiriş" (that's a push notification, and this reminder is never a push). **N3** | 57 / 70 / 27 | HW, LEGAL |
| N-5 | `deleteAccount.capBody` | This can't be finished from the app, and nothing was changed. Email us at {supportEmail} and we'll delete your account for you. | Hesabın silinməsini tətbiqdən başa çatdırmaq mümkün deyil və heç nə dəyişmədi. {supportEmail} ünvanına yazın, hesabınızı biz siləcəyik. | アプリからは削除を完了できません。何も変更されていません。{supportEmail}までメールでご連絡いただければ、こちらでアカウントを削除します。 | "This" made explicit in AZ ("Hesabın silinməsini", the deleting), because "Bunu" alone has nothing to point to under the title. No suffix on `{supportEmail}`: "ünvanına" carries it (G-rule 2, as `emailSignIn.codeSent`). "biz siləcəyik" (we will delete), not a calque of "for you" ("sizin üçün"). JA 「こちらで」 = we, softer than 「当社で」 in a promise. **N4** | 128 / 140 / 72 (plus the address) | HW, LEGAL, PZ |
| N-6 | `deleteAccount.capBodyWeb` | This can't be finished from the app, and nothing was changed. You can delete your account on our website, or email us at {supportEmail}. | Hesabın silinməsini tətbiqdən başa çatdırmaq mümkün deyil və heç nə dəyişmədi. Hesabınızı saytımızda silə və ya {supportEmail} ünvanına yaza bilərsiniz. | アプリからは削除を完了できません。何も変更されていません。アカウントは当社のウェブサイトで削除できます。{supportEmail}までメールでご連絡いただくこともできます。 | First sentence as N-5. AZ "saytımızda" (on our website). JA splits into two sentences so it doesn't run on | 136 / 152 / 81 (plus the address) | HW, LEGAL, PZ |
| N-7 | `deleteAccount.emailUs` | Email us | Bizə e-poçtla yazın | メールで連絡する | Opens the mail app. AZ "Bizə yazın" alone could mean a chat; "e-poçtla" says how. JA 「メールで連絡する」, not 「お問い合わせ」 (sounds like a general help desk). **N4** | 8 / 19 (+138%) / 8. Button wraps at 200%, never cut | LEN |
| N-8 | `deleteAccount.emailSubject` | Delete my To-the-100 account | To-the-100 hesabımın silinməsi | To-the-100アカウントの削除依頼 | The mail subject, in the person's own voice, written for our support team. A noun phrase reads as a normal subject line in both languages. No suffix on the brand: "hesabımın" carries it (G70 rule). JA 「削除依頼」 ("deletion request") is how Japanese subject lines put it | 28 / 30 / 18 | PZ (brand) |
| N-9 | `deleteAccount.openWebDelete` | Open the deletion page | Hesabı silmə səhifəsini açın | アカウント削除のページを開く | AZ and JA say whose deletion ("account"), because "the deletion page" alone is vague out of context. Offline it shows "Needs internet" (`pillar.why.needsInternet`, already translated) | 22 / 28 / 14 | LEN |

### 9.1 Questions for batch 7 (to send with these rows)

| Q | Rows | Language | Question |
|---|---|---|---|
| N1 | N-2 | JA | 「ログインする」 here, while the sign-in screen's button says 「ログイン」. Fine as a pair, or should both be 「ログイン」? |
| N2 | N-3 | AZ, JA | AZ "Hesabım qalsın" (first person) next to "Yenidən cəhd edin" (Siz imperative): does the pair read naturally, and do both feel equally neutral? Step 2's "Hesab qalsın" has no "my". One style for both (with batch 4 Q8)? JA: 「アカウントを残す」 next to 「もう一度試す」: equally neutral? |
| N3 | N-4 | AZ, JA | The toast says only that the reminders stop. (a) Could anyone read it as "you can't delete your account any more"? (You still can, from Me.) (b) AZ "…barədə sizə artıq xatırlatmayacağıq": natural, or is "Hesabınızın silinməsini başa çatdırmağı artıq xatırlatmayacağıq" better? (c) JA 「今後はお知らせしません」: neutral, not cold, and not an apology? |
| N4 | N-5, N-6, N-7 | AZ, JA | A promise ("we'll delete your account for you"). AZ "hesabınızı biz siləcəyik": natural and clearly a promise? AZ "e-poçtla yazın" vs "məktub yazın": which do people your age say? JA 「こちらでアカウントを削除します」: polite enough for a support promise, or 「削除いたします」? |

### 9.2 Notes for Halimat and Dr. Fatima (from translating, not changes)

- **N3 (keptToast):** settled by Dr. Fatima's new English (3 Dec). "Stop reminding you to finish" no longer sounds final, so my earlier idea of an extra line isn't needed. Back-translations: AZ "We won't remind you any more about finishing deleting your account."; JA "We won't notify you from now on to finish deleting your account."
- **`emailSubject` and `{supportEmail}` (Dr. Fatima's conditions):** "To-the-100" is untranslated in N-8, with the ending on "hesabımın". `{supportEmail}` has no ending in N-5 and N-6: "ünvanına" follows it as a separate word, as `emailSignIn.codeSent` does with `{email}`.
- **capBody / capBodyWeb:** "This can't be finished" has nothing to point back to in AZ and JA (the title is "Your account wasn't deleted"), so both drafts name the deleting. The meaning is unchanged; Dr. Fatima, the back-translation of N-5 is "Deleting the account can't be finished from the app, and nothing was changed. Write to {supportEmail} and we will delete your account."
- **`{supportEmail}`:** both drafts keep the address as its own token with no ending attached, so it can be selected and copied as a whole.

### 9.3 Strings that most need the native reviewer (batch 7)

1. N-5, N-6: the promise to delete by email (legal right, a promise from the company).
2. N-3, N-4: "Keep my account" and its toast, both neutral, no relief, no pressure.
3. N-1: plain words for an expired sign-in.

### 9.4 Support reply templates (F15 checklist section 10): not drafted yet

Dr. Fatima's support reply templates (steps 1, 2 and 5) were in Dr. Fatima's sign-off branch on 3 Dec, not on `main`. AZ and JA for them go in a later batch.

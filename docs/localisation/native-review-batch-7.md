# To-the-100: native review, batch 7 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 3.2 (23 Dec 2026, RF-145). **Ready to send, 18 of the 19 rows: row 18 and question S3 are replaced by [batch 21](native-review-batch-21.md) row 18, don't send them.** 3.1 (23 Dec 2026: rows 1-5 checked). 3 (4 Dec 2026: section 8, rows 15-19, the five sign-out lines Dr. Fatima changed in the AZ/JA check, inventory rows 685, 686, 688, 690, 695). 2 (4 Dec 2026, round 24: section 6 now holds the 9 Delete my account rows as they are in the app, with the brief, questions N1-N4 and a comment sheet). 1 (3 Dec 2026: Need help rows 1-5) |
| Owner | Seima (localisation). Health wording also goes to Dr. Fatima; English questions to Halimat; locale-file fixes to Seima and test changes to Sulaman |
| Last updated | 23 December 2026 |
| Checked | **AZ and JA checked for meaning, Dr. Fatima, 23 Dec 2026:** rows 1-5 approved, no changes. Rows 6-19 passed on 4 Dec 2026. Text matches the app. Not native-approved |
| Strings | **19 rows.** Section 8: five sign-out lines (rows 15-19), in the files, Fatima AZ/JA check passed 4 Dec (changes applied). Section 3: the Need help country picker and the "Another country" line (PR #171, decision 63), inventory rows 670-674, rows 1-5. Section 6: the Delete my account receipt states (#148), inventory rows 675-683, rows 6-14, **now in `az.ts` and `ja.ts`** (round 24). Rounds 23-24 added no other new AZ/JA text: the quit-plan screen (#166/#167 were sync changes) uses the strings already in [batch 5](native-review-batch-5.md), and the Export my data row is in [batch 6](native-review-batch-6.md) |
| Status | All 19 rows are in `az.ts` / `ja.ts`, and Dr. Fatima has checked all of them: rows 6-19 in the [delete-account AZ/JA check](../compliance/delete-account-azja-check-2026-12-04.md) (4 Dec, #175), rows 1-5 on 23 Dec. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Related | [Batch 1](native-review-batch-1.md) (reviewer brief), [batch 3 section 9](native-review-batch-3.md#9-need-help-four-new-lines) (earlier Need help lines), [batch 6](native-review-batch-6.md) (section 9: first drafts of rows 6-14), [glossary](../process/glossary.md) G44, G74, G93, G109, [string inventory](string-inventory.md) rows 670-683, [need-help 3.1, 7.1 and 11](../design/need-help.md), [other-screens section 3](../design/other-screens.md#3-delete-my-account-f15), [Dr. Fatima's sign-off](../compliance/receipt-registration-check-2026-12-02.md) section 6, [compliance 2.3](../compliance/compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads) |

This is the seventh set of strings for our two native reviewers. It has three parts: the **Need help** screen (section 3), three new situations when **deleting an account** can't finish in one go (section 6), and five lines about **signing out** (section 8, after the comment sheet). They are read at difficult moments, so they matter more than their size suggests.

The person can now choose which country's help the screen shows, and the app remembers it: a country, "Another country", or "Use my phone's region" (go back to automatic). When "Another country" is saved, the screen shows general help (call your local emergency number, 112 in many countries, and a link to a helpline directory) with one line on top saying why.

The English is final: Halimat wrote it and Dr. Fatima approved the line in row 5. The Azerbaijani and Japanese are mine (Seima, an AI language reviewer). **A native speaker has to check all of it before anything ships to users.**

---

## 1. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary, no suffix on placeholders, how to send comments back). New in this batch:

1. **Someone may read these lines in a very hard moment,** or while helping a parent in another country. They must be calm and plain, with no blame and nothing that sounds like an error.
2. **Row 5 is a fact, not a warning.** It says what the person chose and what the page shows. It must never sound like "your country isn't supported", "not available" or "sorry". No AZ "xəta", "dəstəklənmir", "təəssüf"; no JA 「エラー」「対応していません」「申し訳」.
3. **Rows 3-5 are health wording (HW).** Give an **English back-translation** for every change you suggest, for Dr. Fatima.
4. **Where to see it:** Me → "Kömək lazımdır?" / 「困ったときは」 → "Ölkəni dəyişin" / 「国を変更する」. Choose "Başqa ölkə" / 「その他の国」, close the screen and open it again: row 5 shows at the top.

### 1.1 Specific questions in this batch

| Q | Rows | Language | Question |
|---|---|---|---|
| Q1 | 3, 4 | AZ | **"region ayarı".** "Telefonun region ayarından istifadə edin" ("Use the phone's region setting"). (a) Open your phone's settings in Azerbaijani: what does it call this setting ("Region", "Bölgə", something else)? The label should use the same word, so people recognise it. (b) Is "region ayarından istifadə edin" natural, or is "Telefondakı regionu seçin" / "Telefonun regionuna qayıdın" clearer? (c) "Telefonun" or "Telefonunuzun" (your phone's)? The English says "my phone's"; AZ options are in the Siz imperative, so "my" doesn't fit. |
| Q2 | 3, 4 | JA | 「スマートフォンの地域設定を使う」: (a) does your phone call it 「地域」 (iPhone: 「言語と地域」)? (b) Would 「端末の地域設定を使う」 or 「スマホの地域設定を使う」 be more natural for someone of 65? (c) The country name sits in full-width brackets: 「スマートフォンの地域設定を使う（日本）」. Clear? |
| Q3 | 5 | AZ | "Başqa ölkə seçdiyiniz üçün bu səhifədə ümumi kömək göstərilir." (a) Calm and plain, no blame? (b) Does "ümumi kömək" (general help) make sense, or would "ümumi məlumat" (general information) or "ümumi kömək yolları" (general ways to get help) be clearer? (c) The picker row is "Başqa ölkə"; I didn't quote it (the quote-mark question G109 is still open). Fine without quotes? |
| Q4 | 5 | JA | 「「その他の国」を選んだので、このページでは一般的な案内を表示しています。」 (a) ので (softer) or ため (more formal)? (b) 「一般的な案内」 or 「一般的な相談先」? The page shows the emergency number and a directory link, not helplines, so I chose 案内. (c) 「選んだ」 or 「選択した」 / 「選ばれた」? |

---

## 2. How to read the tables

As [batch 6 section 2](native-review-batch-6.md#2-how-to-read-the-tables). Flags: HW = health wording (Dr. Fatima), GL = glossary term, LEN = length risk, PZ = placeholder. Length = characters EN / AZ / JA, approximate. Pri: 1 = check first.

---

## 3. Need help: choosing the country

The list opens after "Change country". "Use my phone's region" is first, the countries in the middle, "Another country" last. **Option labels have no full stop** in any language.

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `help.country.title` | Choose a country | Ölkə seçin | 国を選ぶ | AZ Siz imperative. JA plain form as a heading, like 「信頼できる人と話す」 | — | Heading of the country list | 16 / 10 / 5 | — | 3 |
| 2 | `help.country.other` | Another country | Başqa ölkə | その他の国 | JA 「その他の国」, as in country pickers in Japanese forms; row 5 quotes it | — | Last option. Saved, and shown on every open until changed | 15 / 10 / 5 | HW | 2 |
| 3 | `help.country.useRegion` | Use my phone's region ({country}) | Telefonun region ayarından istifadə edin ({country}) | スマートフォンの地域設定を使う（{country}） | **Q1, Q2.** `{country}` is a country name in the app language (for example "Azərbaycan", 「日本」); inside brackets, so no AZ suffix is needed | — | First option; also a link under the directory button while "Another country" is saved | 33 / 52 (+58%) / 17 + name. AZ wraps to 2 lines at default text on a 360-wide phone and to 3 at 200%; it must wrap, never cut | HW, PZ, LEN | 1 |
| 4 | `help.country.useRegionUnknown` | Use my phone's region | Telefonun region ayarından istifadə edin | スマートフォンの地域設定を使う | **Q1, Q2.** Same as row 3 without the brackets: used when the phone has no region, so there are never empty brackets. Change rows 3 and 4 together | — | As row 3 | 21 / 40 (+90%) / 15 | HW, LEN | 1 |
| 5 | `help.country.otherShowing` | You chose another country, so this page shows general help. | Başqa ölkə seçdiyiniz üçün bu səhifədə ümumi kömək göstərilir. | 「その他の国」を選んだので、このページでは一般的な案内を表示しています。 | **Q3, Q4.** **New English** (was "Showing help for another country."; Sulaman's earlier drafts followed that). Fact first, then what shows. Back-translations: AZ "Because you chose another country, general help is shown on this page."; JA "Because you chose 'Another country', this page shows general guidance." | — | Top of the screen while "Another country" is saved, every open, manual or automatic. Not shown when the app falls back by itself | 60 / 63 / 36. AZ up to 3 lines at 200% | HW, LEN | 1 |

---

## 4. Rows that depend on each other

| If a reviewer changes… | …then also change | Why |
|---|---|---|
| Row 3 | Row 4 (same words, no brackets) | The two must match letter for letter apart from the brackets |
| Row 2 (JA) | Row 5 (JA quotes it) | The quoted name must match the button |
| AZ "region" word (Q1) | Rows 3 and 4 | One word for one thing |

---

## 5. For the team

- **Malik:** screenshot rows 3, 4 and 5 at 200% on 360 × 800 in AZ and JA (test T14 b and c). Row 5 and the two links must sit under the directory button without scrolling at default text.
- **Sulaman:** `apps/mobile/src/needHelp.test.tsx` line 387 still matches the old English (`/Showing help for another country\./`); it needs the new text. I haven't edited tests.
- **Dr. Fatima:** rows 3-5 are HW; any reviewer change comes to you with a back-translation. The same goes for the HW and LEGAL rows in sections 6 and 8. Your checks are done (rows 6-19 on 4 Dec, rows 1-5 on 23 Dec).
- **Malik:** rows 6-14 at 200% on 360 × 800 in AZ (row 11 and the row 13 button are the longest); the reviewers will need screenshots of the three states, since they can't reach them on their own.
- **Glossary:** proposed **G111** "Use my phone's region" = AZ "Telefonun region ayarından istifadə edin", JA 「スマートフォンの地域設定を使う」 (avoid AZ "yer", "məkan" (location), JA 「現在地」 (GPS location)). I'll add it as `proposed` in the next glossary update; the AZ word waits for Q1.

### 5.1 Strings that most need the native reviewer

1. **Row 5**, both languages: calm fact, never an error (Q3, Q4).
2. **Rows 3-4**, AZ: "region ayarı" against the phone's own settings word (Q1).
3. **Rows 3-4**, JA: スマートフォン / スマホ / 端末 for older users (Q2).

---

## 6. Delete my account: sign-in needed, Keep my account, and the email route

These nine lines are only in the signed-in version of the app. They appear when deleting an account can't finish in one go:
- **Sign-in needed:** the person's sign-in ran out before they tapped "Try again". Title "Hesabınız silinmədi" / 「アカウントは削除されませんでした」 (already reviewed), then row 6, and the buttons row 7 and "İndi yox" / 「あとで」.
- **Keep my account:** the app couldn't tell whether the account was deleted; the person decides to keep it after all. One tap (row 8), then a short message at the bottom of the screen (row 9).
- **Email route:** the server refuses more delete attempts, so the app offers email (rows 10, 12, 13) and, later, a page on our website (rows 11, 14).

The English is final (Halimat), and Dr. Fatima signed it off on 3 Dec with one change: row 9 now says the reminders stop, with the same "finish" verb as row 6. The AZ and JA are my drafts from [batch 6 section 9](native-review-batch-6.md#9-next-delete-my-account-new-states-drafts-en-signed-off-3-dec), unchanged, and are now in the app. **Dr. Fatima checked them on 4 Dec, and they passed.**

### 6.1 Brief for these rows

1. **Neutral, no pressure either way.** Keeping the account must not sound like relief ("good choice"), and deleting must not sound like loss. No AZ "təəssüf", "itirəcəksiniz"; no JA 「残念」「失われます」.
2. **Row 9 only stops the reminders.** It must never read as "you can't delete your account any more": the person can still delete it from Me.
3. **Rows 10 and 11 contain a promise from the company** ("we'll delete your account for you"). It must be clear and firm, and polite.
4. **`{supportEmail}` is an email address** (for example support@…). AZ never adds an ending to it: "ünvanına" carries the case. Keep it as one piece so it can be copied.
5. **Rows 6, 9, 10, 11 are HW and LEGAL.** Give an **English back-translation** for every change.
6. **Where to see it:** only in a test build, signed in. Malik can show you each state on a phone.

### 6.2 Rows

Prefix `me.privacy.deleteAccount.`. Existing words reused: "Yenidən cəhd edin" / 「もう一度試す」, "İndi yox" / 「あとで」 (G74), "Daxil olun" / 「ログイン」 (sign-in screens), "{email} ünvanına" (email sign-in), 「当社の」 (our), 「お知らせ」 (reminders).

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 6 | `.signInAgainBody` | Sign in again to finish deleting your account. | Hesabınızı silməyi başa çatdırmaq üçün yenidən daxil olun. | アカウントの削除を完了するには、もう一度ログインしてください。 | Same "finish" verb as row 9. No word for "session", "token" or "expired" | — | Body under "Your account wasn't deleted" | 46 / 58 / 30 | HW, LEGAL | 2 |
| 7 | `.signIn` | Sign in | Daxil olun | ログインする | **N1.** Button verb | — | Primary button under row 6 | 7 / 10 / 6 | — | 3 |
| 8 | `.keepAccount` | Keep my account | Hesabım qalsın | アカウントを残す | **N2.** AZ first person ("let my account stay"); JA same as the button on the confirm step | — | Next to "Try again", same size, neither stronger | 15 / 14 / 8 | LEGAL | 2 |
| 9 | `.keptToast` | We'll stop reminding you to finish deleting your account. | Hesabınızı silməyi başa çatdırmaq barədə sizə artıq xatırlatmayacağıq. | アカウントの削除を完了するよう、今後はお知らせしません。 | **N3.** Back-translations: AZ "We won't remind you any more about finishing deleting your account."; JA "We won't notify you from now on to finish deleting your account." JA is a plain statement, no apology | — | Short message after row 8, on Privacy and data; in the app only, never a notification | 57 / 70 / 27 | HW, LEGAL | 1 |
| 10 | `.capBody` | This can't be finished from the app, and nothing was changed. Email us at {supportEmail} and we'll delete your account for you. | Hesabın silinməsini tətbiqdən başa çatdırmaq mümkün deyil və heç nə dəyişmədi. {supportEmail} ünvanına yazın, hesabınızı biz siləcəyik. | アプリからは削除を完了できません。何も変更されていません。{supportEmail}までメールでご連絡いただければ、こちらでアカウントを削除します。 | **N4.** "This" named as "the deleting" in both. Back-translation (AZ and JA): "Deleting the account can't be finished from the app, and nothing was changed. Write to {supportEmail} and we will delete your account." | — | Body under "Your account wasn't deleted"; buttons row 13 and "Not now" | 128 / 140 / 72 + address | HW, LEGAL, PZ | 1 |
| 11 | `.capBodyWeb` | This can't be finished from the app, and nothing was changed. You can delete your account on our website, or email us at {supportEmail}. | Hesabın silinməsini tətbiqdən başa çatdırmaq mümkün deyil və heç nə dəyişmədi. Hesabınızı saytımızda silə və ya {supportEmail} ünvanına yaza bilərsiniz. | アプリからは削除を完了できません。何も変更されていません。アカウントは当社のウェブサイトで削除できます。{supportEmail}までメールでご連絡いただくこともできます。 | First sentence as row 10. JA split so it doesn't run on | — | Replaces row 10 once our website has a deletion page | 136 / 152 / 81 + address. AZ up to 5 lines at 200% | HW, LEGAL, PZ, LEN | 1 |
| 12 | `.emailSubject` | Delete my To-the-100 account | To-the-100 hesabımın silinməsi | To-the-100アカウントの削除依頼 | Subject line of the email the person sends us, in their voice. Brand untranslated | — | Filled in the mail app; our support team reads it | 28 / 30 / 18 | PZ | 3 |
| 13 | `.emailUs` | Email us | Bizə e-poçtla yazın | メールで連絡する | **N4.** "e-poçtla" says how (not a chat) | — | Button; opens the mail app | 8 / 19 (+138%) / 8. Wraps at 200%, never cut | LEN | 2 |
| 14 | `.openWebDelete` | Open the deletion page | Hesabı silmə səhifəsini açın | アカウント削除のページを開く | Names whose deletion | — | Button, only with row 11. Offline it shows "Needs internet" | 22 / 28 / 14 | LEN | 3 |

### 6.3 Questions for these rows

| Q | Rows | Language | Question |
|---|---|---|---|
| N1 | 7 | JA | 「ログインする」 here, while the sign-in screen's button says 「ログイン」. Fine as a pair, or should both be 「ログイン」? |
| N2 | 8 | AZ, JA | AZ "Hesabım qalsın" (first person) next to "Yenidən cəhd edin" (Siz imperative): does the pair read naturally, and are both equally neutral? The confirm step says "Hesab qalsın" (no "my"): one style for both? JA 「アカウントを残す」 next to 「もう一度試す」: equally neutral? |
| N3 | 9 | AZ, JA | (a) Could anyone read it as "you can't delete your account any more"? (b) AZ "…barədə sizə artıq xatırlatmayacağıq": natural, or is "Hesabınızın silinməsini başa çatdırmağı artıq xatırlatmayacağıq" better? (c) JA 「今後はお知らせしません」: neutral, not cold, not an apology? |
| N4 | 10, 11, 13 | AZ, JA | AZ "hesabınızı biz siləcəyik": natural and clearly a promise? AZ "e-poçtla yazın" or "məktub yazın": which do people of 50-70 say? JA 「こちらでアカウントを削除します」: polite enough for a promise from the company, or 「削除いたします」? |

### 6.4 Rows that depend on each other

| If a reviewer changes… | …then also change | Why |
|---|---|---|
| The "finish" verb in row 6 or 9 | The other one | Dr. Fatima's condition: the two lines read as the same request |
| Row 10, first sentence | Row 11, first sentence | Same words |
| Row 8 (AZ style) | The confirm step's "Hesab qalsın" (inventory row 616) and the quit plan's "Plan qalsın" | One style for "keep" buttons |
| Row 13 (AZ "e-poçt") | Nothing else yet; the sign-in screens say "e-poçt" too | One word for email |

### 6.5 Strings in this section that most need the native reviewer

1. Rows 10 and 11: the promise to delete by email (a legal right and a promise from the company).
2. Row 9 and row 8: neutral, no relief, no pressure; row 9 never "closed for good".
3. Row 6: plain words for an expired sign-in.

---

## 7. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments): one line per row you want to comment on. Rows you don't list count as `OK`. Write `OK`, `→ new text` with a reason, or `?` with a question. Answer Q1-Q4, N1-N4 and S1-S4 (section 8) by number. Give an English back-translation for every **HW** or **LEGAL** row you change (rows 2-6, 8-11, 15, 16, 18 and 19).

| # or Q | AZ native | AZ back-translation (HW rows) | JA native | JA back-translation (HW rows) |
|---|---|---|---|---|
| | | | | |

---

## 8. Sign out: the five lines Dr. Fatima changed

Me → "Hesabdan çıxın" / 「ログアウト」 opens a confirm step; rows 15-16 are its text, rows 17-18 show while signing out and if it stops half way. Row 19 is on the "another account" screen (the phone holds an earlier account's information). English is final (Halimat, signed off by Dr. Fatima 4 Dec). Dr. Fatima checked my AZ/JA on 4 Dec and changed these five; **the text below is Dr. Fatima's, now in `az.ts` / `ja.ts`.** The other sign-out rows (inventory 684-699) passed the same check and come in a later batch. "Removes" (comes back when you sign in) is AZ "bu telefondan çıxarır" / JA 「取り除く」; "deletes" (gone) is "silir" / 「削除」: keep the two apart.

| # | Key | English | AZ now | JA now | Dr. Fatima's reason | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 15 | `account.signOut.body` | Everything in your account stays on our servers, and comes back to this phone when you sign in again. On this phone, the app removes your information and starts again from the welcome screen. | Hesabınızdakı hər şey serverlərimizdə qalır və yenidən daxil olanda bu telefona qayıdır. Tətbiq isə məlumatlarınızı bu telefondan çıxarır və ilk dəfə açdığınız kimi yenidən başlayır. | (unchanged) アカウントの情報はすべて当社のサーバーに残り、もう一度ログインすると、このスマートフォンに戻ります。このスマートフォンからは情報が取り除かれ、アプリは最初の画面からはじまります。 | AZ was "götürür", which can read as "the app takes (collects) your information" | Confirm step body | 190 / about 180 / about 90 | LEGAL | 1 |
| 16 | `account.signOut.settingsLine` | App lock, your Need help country and your reminder time are saved only on this phone, so you'll set them again after you sign in. Until then, reminders on this phone stop. | Tətbiq kilidi, “Kömək lazımdır?” üçün seçdiyiniz ölkə və xatırlatma vaxtınız yalnız bu telefonda saxlanılır. Daxil olandan sonra onları yenidən quracaqsınız. O vaxta qədər bu telefonda xatırlatmalar dayanır. | (unchanged) アプリのロック、「困ったときは」で選んだ国、お知らせの時間は、このスマートフォンにだけ保存されています。そのため、ログインしたあと、もう一度設定することになります。それまで、このスマートフォンではお知らせが止まります。 | AZ was one long sentence with "yenidən … təzədən"; now three short ones | Under row 15 | 185 / about 210 / about 105. AZ may reach 7-8 lines at 200% | LEGAL, GL G44, G104, LEN | 1 |
| 17 | `account.signOut.working` | Signing out and removing your information from this phone… | Hesabdan çıxılır və məlumatlarınız bu telefondan çıxarılır… | (unchanged) ログアウトして、このスマートフォンから情報を取り除いています… | Same verb as row 15 | Spinner label | 58 / 59 / 30 | — | 3 |
| 18 | **Replaced by [batch 21](native-review-batch-21.md) row 18, don't send.** `account.signOut.wipeFailed` | Signing out didn't finish. Some of your information is still on this phone. Tap Try again to finish. If you close the app instead, it finishes the next time you open it. | Hesabdan çıxmaq başa çatmadı. Məlumatlarınızın bir hissəsi hələ də bu telefondadır. Başa çatdırmaq üçün “Yenidən cəhd edin” düyməsinə toxunun. Tətbiqi bağlasanız, hesabdan çıxma onu növbəti dəfə açanda başa çatacaq. | (unchanged) ログアウトを完了できませんでした。一部の情報が、まだこのスマートフォンに残っています。「もう一度試す」をタップすると完了します。アプリを閉じた場合は、次に開いたときに完了します。 | AZ was "bu, onu", where neither "it" was clear; now the subject is named ("signing out"), as the delete version says "silmə onu" | Shown if removal stops half way | 170 / about 215 / about 90 | LEGAL, LEN | 1 |
| 19 | `account.mismatch.methodHint` | {method, select, apple {The earlier account used Sign in with Apple.} google {The earlier account used Sign in with Google.} other {The earlier account used an email address to sign in.}} | (unchanged) {method, select, apple {Əvvəlki hesaba Apple ilə daxil olunub.} google {Əvvəlki hesaba Google ilə daxil olunub.} other {Əvvəlki hesaba e-poçt ünvanı ilə daxil olunub.}} | {method, select, apple {以前のアカウントでは、Appleでのログインが使われていました。} google {以前のアカウントでは、Googleでのログインが使われていました。} other {以前のアカウントでは、メールアドレスでのログインが使われていました。}} | JA quoted 「Appleでサインイン」 / 「Googleでログイン」, labels not in our app (our buttons say 「Appleで続ける」), and mixed two verbs; now one term, no quotes | Hint under the "another account" title; never "you" | about 45 / 40 / 30 per branch | LEGAL, PZ | 2 |

### 8.1 Questions for these rows

| Q | Rows | Language | Question |
|---|---|---|---|
| S1 | 15, 17 | AZ | "məlumatlarınızı bu telefondan çıxarır" / "çıxarılır": clearly "takes off this phone, comes back later", and clearly different from "silir" (deletes)? |
| S2 | 16 | AZ | Three short sentences: natural, or too choppy? Is "quracaqsınız" (you'll set up) right for app lock and a reminder time, or "təyin edəcəksiniz"? |
| S3 | 18 | AZ | **Replaced by [batch 21](native-review-batch-21.md), don't send.** "hesabdan çıxma onu … başa çatacaq": natural, or would "tətbiq hesabdan çıxmanı … başa çatdıracaq" read better? |
| S4 | 19 | JA | 「Appleでのログイン」 without quotes: clear that it means the Apple button? Natural for someone of 65? |

Rows 15, 16, 18 and 19 are LEGAL: give an English back-translation for any change, for Dr. Fatima. If row 15's verb changes, change row 17 too.

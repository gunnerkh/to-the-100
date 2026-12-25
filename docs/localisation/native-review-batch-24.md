# To-the-100: native review, batch 24 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (25 Dec 2026, RF-196). **Don't send yet:** waits for Dr. Fatima's check of the AZ and JA, and for RF-196 to be merged. Then it can go together with batches [22](native-review-batch-22.md) and [23](native-review-batch-23.md) |
| Owner | Seima (localisation). Health and privacy wording goes to Dr. Fatima first; English questions to Halimat; keys to Gunduz |
| Last updated | 25 December 2026 |
| Strings | **4 rows:** the question about sending crash reports (rows 1-3), and the line in the health agreement that mentions them (row 4) |
| English | By Dr. Fatima, 25 Dec 2026. **Rows 3 and 4 also wait for counsel,** so the English can still change. If it does, we'll send you the new text |
| Status | All 4 rows are in `az.ts` / `ja.ts` as drafts with RF-196. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Replaces | Row 4 replaces the text for `onboarding.consent.details.where` in [batch 2](native-review-batch-2.md) and [batch 3](native-review-batch-3.md) |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | AZ/JA check, all rows | Dr. Fatima | Sending |
| 2 | RF-196 is merged, so the rows here are the texts in the app | Kataoka | Sending |
| 3 | Founder sends the batch, after the 14 files of Monday 28 December | Founder | Answers |
| 4 | Counsel sees the English of rows 3 and 4. If it changes, they get new AZ and JA, a new check by Dr. Fatima and a new native review | Counsel, Seima, Dr. Fatima | Any build outside the team. It doesn't hold up sending |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies. New here:

1. **What happens.** If something goes wrong in the app, it can send us a short technical report. It does this only if the person says yes. The question is in the Me tab.
2. **Not only crashes.** A report also goes when the app can't load or save something, although it stays open. AZ and JA therefore say "problem reports".
3. **Row 3 is a promise.** The list of what is sent must be complete, and "never your answers or health information" must be just as strong as in English. Please don't leave anything out.
4. **"Internet address"** is the number (IP address) that a phone's connection shows when it sends something. It is not an email address, a website or a home address.

## 3. Rows

Flags: **HW** Dr. Fatima checks what the line promises; **LEGAL** consent or privacy wording; **COUNSEL** the English can still change; **LEN** check length at 200% text.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `me.privacy.crashReports.row` | Crash reports | Nasazlıq hesabatları | Problem (malfunction) reports | 不具合レポート | Problem reports | Yes | LEGAL | 1 |
| 2 | `me.privacy.crashReports.title` | Send crash reports? | Nasazlıq hesabatları göndərilsin? | Should problem reports be sent? | 不具合レポートを送信しますか？ | Send problem reports? | Yes | LEGAL | 1 |
| 3 | `me.privacy.crashReports.body` | If the app crashes, or can't load or save something, it sends the time, the app version, iPhone or Android, system version, type of error and where in our code it happened. Never your answers or health information. Our crash report service in the EU sees your internet address during sending but doesn't store it. Reports are deleted after 30 days. You can turn this off in Me. | Tətbiq gözlənilmədən bağlansa, yaxud nəyisə yükləyə və ya yadda saxlaya bilməsə, bunları göndərir: vaxt, tətbiqin versiyası, telefonun iPhone və ya Android olması, sistemin versiyası, xətanın növü və xətanın kodumuzun harasında baş verdiyi. Cavablarınız və sağlamlıq məlumatlarınız heç vaxt göndərilmir. Avropa İttifaqındakı nasazlıq hesabatı xidmətimiz göndərmə zamanı internet ünvanınızı (IP ünvanını) görür, amma onu saxlamır. Hesabatlar 30 gündən sonra silinir. Bunu Profil bölməsində söndürə bilərsiniz. | If the app closes unexpectedly, or can't load or save something, it sends these: the time, the app version, whether the phone is an iPhone or Android, the system version, the type of error and where in our code the error happened. Your answers and health information are never sent. Our problem report service in the European Union sees your internet address (IP address) during sending but doesn't store it. Reports are deleted after 30 days. You can turn this off in Profile. | アプリが突然終了した場合や、何かを読み込めなかったり保存できなかったりした場合に、日時、アプリのバージョン、iPhoneかAndroidか、OSのバージョン、エラーの種類、アプリのプログラムのどこで起きたかを送信します。回答や健康情報を送信することは、決してありません。当社が利用するEU内の不具合レポートサービスは、送信時にお使いのIPアドレス（インターネット上の住所にあたる番号）を確認できますが、保存はしません。レポートは30日後に削除されます。マイページでオフにできます。 | If the app closes suddenly, or couldn't load or save something, it sends the date and time, the app version, iPhone or Android, the OS version, the type of error and where in the app's program it happened. Answers and health information are never sent. The problem report service in the EU that we use can see your IP address (a number like an address on the internet) during sending, but doesn't store it. Reports are deleted after 30 days. You can turn this off in My page. | Yes | HW, LEGAL, COUNSEL, LEN | 1 |
| 4 | `onboarding.consent.details.where` (in the health agreement) | Where it is kept: encrypted on this phone. Nothing leaves the phone until you sign in, except crash reports if you turn them on. | Harada saxlanılır: bu telefonda, şifrələnmiş şəkildə. Hesabınıza daxil olana qədər heç nə telefondan çıxmır. Yalnız nasazlıq hesabatları istisnadır, əgər onların göndərilməsini açsanız. | Where it is kept: on this phone, encrypted. Nothing leaves the phone until you sign in to your account. The only exception is problem reports, if you turn on sending them. | 保存場所：このスマートフォンに暗号化して保存します。ログインするまで、スマートフォンの外には何も出ません。ただし、不具合レポートをオンにした場合は、そのレポートだけが送信されます。 | Where it is kept: encrypted on this smartphone. Until you sign in, nothing leaves the smartphone. However, if you turn on problem reports, only those reports are sent. | Yes | HW, LEGAL, COUNSEL, LEN | 1 |

**Rows that depend on each other:** the name in row 1 is used in rows 2, 3 and 4. If you change one, change all four.

**Length:** AZ row 3 is about 510 characters. **Malik:** please check on an iPhone SE at 200%: nothing may be cut, and the text must scroll to its end.

## 4. Strings that most need the native reviewer

1. **Row 3, both (this matters most):** after one reading, what is sent, and what is never sent?
2. **Row 1, both:** would someone aged 65 understand it as a report the app sends, not one they must write? Is AZ "nasazlıq hesabatları" too technical? Is JA 「不具合レポート」 clearer than 「クラッシュレポート」?
3. **Row 3, AZ:** is "internet ünvanınızı (IP ünvanını)" clear, or could it be taken for an email address?
4. **Row 3, JA:** is 「IPアドレス（インターネット上の住所にあたる番号）」 natural, and can nobody think of their home address?
5. **Row 4, both:** is it clear that only the reports are sent, and only after a yes?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

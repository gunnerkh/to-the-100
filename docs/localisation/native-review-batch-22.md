# To-the-100: native review, batch 22 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (25 Dec 2026, RF-183). **Dr. Fatima checked the AZ and JA of all 5 rows. Can be sent once RF-183 is merged, on its own, after the 14 files of Monday 28 December** |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Gunduz |
| Last updated | 25 December 2026 |
| Strings | **5 rows:** an export file (rows 1-2) or a photo (rows 3-4) that couldn't be deleted from the phone, and the line about our servers that goes with them (row 5) |
| English | Signed by Dr. Fatima, 25 Dec 2026. **All rows also wait for counsel (L6, row 5: L12):** please review them now, but the English can still change. If it does, we'll send you the new text |
| Status | All 5 rows are in `az.ts` / `ja.ts` as drafts with RF-183, compared letter for letter on 25 Dec. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Replaces | Row 3 replaces [batch 21](native-review-batch-21.md) row 13 (`donePhotoLeft`) |
| Read with | [Batch 21](native-review-batch-21.md) rows 14-19: the other texts about deleting information |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | AZ/JA check: **done 25 Dec.** Approved for meaning, all rows | Dr. Fatima | All rows |
| 2 | RF-183 is merged, so the rows here are the texts in the app | Kataoka | Sending |
| 3 | Founder sends the batch, after the 14 files of Monday 28 December. The reviewers already have the brief and the glossary from then | Founder | Answers |
| 4 | Counsel sees the English. If it changes, the rows get new AZ and JA, a new check by Dr. Fatima and a new native review | Counsel, Seima, Dr. Fatima | Any build outside the team. It doesn't hold up sending |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **What happens.** Someone deletes their health information, signs out or deletes their account. Almost always, everything goes from the phone. Very rarely, one file can't be deleted yet: an export file or a photo. These lines say so, and that the app tries again.
2. **"The app's copy" of an export file.** Someone can export their information to a file and save that file on the phone. **That saved file stays, and we can't delete it.** Rows 1 and 2 are only about the copy inside the app. This must be clear at first reading.
3. **They don't say whose information it is,** because someone else may be using the phone by then. Please don't add "you" or "your" to the first sentence in rows 1-4.
4. **"Tries again" is not a promise that it works.**
5. **Rows 2 and 4 are rows 1 and 3 without the last sentence.** They show while this phone may still have to send a deletion to our servers. Deleting the app then could stop that. **Please don't add anything about deleting the app to rows 2, 4 or 5.**
6. **In rows 1 and 3, "deleting the app" is a fact, not advice.** It means the app on the phone, not the account.

## 3. Rows

Flags: **HW** Dr. Fatima checks what the line promises; **LEGAL** consent or privacy wording; **COUNSEL** the English can still change; **LEN** check length at 200% text.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `me.privacy.deleteHealth.doneExportLeft` (new) | The app's copy of an export file with personal information couldn't be deleted from this phone yet. The app tries again the next time it starts. Deleting the app also removes this copy. | Şəxsi məlumatların olduğu ixrac faylının tətbiqdəki nüsxəsini bu telefondan hələ silmək mümkün olmadı. Tətbiq növbəti dəfə işə düşəndə bu nüsxəni silməyə yenidən cəhd edəcək. Tətbiqin özünü telefondan silsəniz, bu nüsxə də silinəcək. | The copy in the app of the export file that has personal information couldn't be deleted from this phone yet. The next time the app starts, it will try again to delete this copy. If you delete the app itself from the phone, this copy will be deleted too. | 個人情報を書き出したファイルの、アプリ内のコピーを、まだこのスマートフォンから削除できていません。次に起動したときに、アプリがもう一度削除を試みます。アプリそのものをスマートフォンから削除した場合も、このコピーは削除されます。 | The copy inside the app of the file that personal information was exported to hasn't been deleted from this smartphone yet. When it next starts, the app tries again to delete it. If you delete the app itself from the smartphone, this copy is deleted too. | Yes | HW, LEGAL, COUNSEL, LEN | 1 |
| 2 | `me.privacy.deleteHealth.doneExportLeftServerPending` (new; row 1 without its last sentence) | The app's copy of an export file with personal information couldn't be deleted from this phone yet. The app tries again the next time it starts. | Şəxsi məlumatların olduğu ixrac faylının tətbiqdəki nüsxəsini bu telefondan hələ silmək mümkün olmadı. Tətbiq növbəti dəfə işə düşəndə bu nüsxəni silməyə yenidən cəhd edəcək. | The copy in the app of the export file that has personal information couldn't be deleted from this phone yet. The next time the app starts, it will try again to delete this copy. | 個人情報を書き出したファイルの、アプリ内のコピーを、まだこのスマートフォンから削除できていません。次に起動したときに、アプリがもう一度削除を試みます。 | The copy inside the app of the file that personal information was exported to hasn't been deleted from this smartphone yet. When it next starts, the app tries again to delete it. | Yes | HW, LEGAL, COUNSEL, LEN | 2 |
| 3 | `me.privacy.deleteHealth.donePhotoLeft` (new text, replaces batch 21 row 13) | A photo used for AI reading couldn't be deleted from this phone yet. The app tries again the next time it starts. Deleting the app also removes the photo. | Süni intellektlə oxuma üçün istifadə edilmiş bir şəkli bu telefondan hələ silmək mümkün olmadı. Tətbiq növbəti dəfə işə düşəndə şəkli silməyə yenidən cəhd edəcək. Tətbiqin özünü telefondan silsəniz, şəkil də silinəcək. | A photo that was used for AI reading couldn't be deleted from this phone yet. The next time the app starts, it will try again to delete the photo. If you delete the app itself from the phone, the photo will be deleted too. | AIによる読み取りに使った写真を、まだこのスマートフォンから削除できていません。次に起動したときに、アプリがもう一度削除を試みます。アプリそのものをスマートフォンから削除した場合も、写真は削除されます。 | A photo used for AI reading hasn't been deleted from this smartphone yet. When it next starts, the app tries again to delete it. If you delete the app itself from the smartphone, the photo is deleted too. | Yes | HW, LEGAL, COUNSEL, LEN | 1 |
| 4 | `me.privacy.deleteHealth.donePhotoLeftServerPending` (new; row 3 without its last sentence) | A photo used for AI reading couldn't be deleted from this phone yet. The app tries again the next time it starts. | Süni intellektlə oxuma üçün istifadə edilmiş bir şəkli bu telefondan hələ silmək mümkün olmadı. Tətbiq növbəti dəfə işə düşəndə şəkli silməyə yenidən cəhd edəcək. | A photo that was used for AI reading couldn't be deleted from this phone yet. The next time the app starts, it will try again to delete the photo. | AIによる読み取りに使った写真を、まだこのスマートフォンから削除できていません。次に起動したときに、アプリがもう一度削除を試みます。 | A photo used for AI reading hasn't been deleted from this smartphone yet. When it next starts, the app tries again to delete it. | Yes | HW, LEGAL, COUNSEL, LEN | 2 |
| 5 | `me.privacy.deleteHealth.doneServerPendingFileLeft` (new; as batch 21 row 16 without its first sentence) | Your health information will be deleted from our servers the next time the app is open on this phone, signed in and with an internet connection, and from backup copies within 30 days after that. Health information you add on another phone before it's deleted from our servers will be deleted too. | Növbəti dəfə tətbiq bu telefonda açıq olanda sağlamlıq məlumatlarınız serverlərimizdən silinəcək. Bunun üçün bu telefonda hesabınıza daxil olmuş olmalısınız və telefon internetə qoşulu olmalıdır. Serverlərimizdən silinəndən sonra 30 gün ərzində məlumatlar ehtiyat nüsxələrdən də silinəcək. Serverlərimizdən silinənə qədər başqa telefonda əlavə etdiyiniz sağlamlıq məlumatları da silinəcək. | The next time the app is open on this phone, your health information will be deleted from our servers. For this, you must be signed in to your account on this phone and the phone must be connected to the internet. Within 30 days after it is deleted from our servers, the information will be deleted from backup copies too. Health information you add on another phone until it is deleted from our servers will be deleted too. | 健康情報は、次に、このスマートフォンで、ログインした状態でアプリが開いていて、インターネットにつながっているときに、当社のサーバーから削除されます。その後30日以内に、バックアップからも削除されます。当社のサーバーから削除される前に、ほかのスマートフォンで追加した健康情報も削除されます。 | Your health information is deleted from our servers when the app is next open on this phone while signed in, and it is connected to the internet. Within 30 days after that, it is also deleted from backups. Health information you add on another phone before it is deleted from our servers is deleted too. | Yes | HW, LEGAL, COUNSEL, LEN | 1 |

**Where the rows show:**
- **Under "Your health information is deleted":** the export file line first, then the photo line. If this phone may still have to send a deletion to our servers, rows 2 and 4 show instead of rows 1 and 3. Row 5 shows under them when our servers still have to delete their copy.
- **On the welcome screen,** after signing out, deleting an account or deleting an earlier account's information: rows 1-4 only.

**Rows that depend on each other:**

| If you change… | …then also change | Why |
|---|---|---|
| Row 1, first two sentences | Row 2 | The same words |
| Row 3, first two sentences | Row 4 | The same words |
| "The next time it starts" in one of rows 1-4 | The other three | The same words |
| "If you delete the app itself from the phone" in row 1 or 3 | The other one, and batch 21 rows 17-19 | The same words |
| Row 5 | Batch 21 row 16 | The same text, apart from the first sentence and who it is about |

Notes:
- **"Starts", not "opened":** the app tries again when it starts, not every time someone comes back to it. The texts in batch 21 rows 17-19 say "open", and that is right there.
- **Row 5:** batch 21 row 16 begins "Your health information is deleted from this phone". That isn't true while a file is left, so row 5 leaves it out. AZ now says "sağlamlıq məlumatlarınız" and JA starts with 「健康情報は、」, so it is clear what is deleted.
- **Length:** AZ row 1 is about 235 characters, row 3 about 218. **Malik:** please check on an iPhone SE at 200%, with rows 2, 4 and 5 together: nothing may be cut, and the text must scroll to its end.

## 4. Strings that most need the native reviewer

1. **Row 1, both (this matters most):** which copy is this, the one inside the app or a file you saved yourself? (It must be the one inside the app.)
2. **Rows 1 and 3, both:** does the last sentence sound like a fact, or like advice to delete the app? Is it clear that it means the app on the phone, not the account?
3. **Rows 1-4:** are AZ "işə düşəndə" and JA 「起動したとき」 clear to someone aged 65?
4. **Row 1, AZ:** is "ixrac faylı" understood? (Batch 6 question Q1 asks about "ixrac" too.)
5. **Row 1, JA:** is 「個人情報を書き出したファイルの、アプリ内のコピーを、」 easy to follow? Does 「個人情報」 sound too official here?
6. **Row 5, JA:** are there too many short clauses at the start?

Rows 1 and 5 need you most.

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

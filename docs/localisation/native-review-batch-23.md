# To-the-100: native review, batch 23 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (25 Dec 2026, RF-191). **Don't send yet:** waits for Dr. Fatima's check of the AZ and JA, and for RF-191 to be merged. Then it can go together with [batch 22](native-review-batch-22.md) |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 25 December 2026 |
| Strings | **8 rows:** the screen shown when what is saved on the phone is locked and its key is gone |
| English | Signed by Dr. Fatima, 25 Dec 2026. **Rows 5 and 6 also wait for counsel,** so the English can still change. If it does, we'll send you the new text |
| Status | All 8 rows are in `az.ts` / `ja.ts` as drafts with RF-191. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Read with | [Batch 16](native-review-batch-16.md) rows 4-5 (the app can't open right now) and [batch 21](native-review-batch-21.md) rows 17-19 (some information is still on the phone) |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | AZ/JA check, all rows, row 6 above all | Dr. Fatima | Sending |
| 2 | RF-191 is merged, so the rows here are the texts in the app | Kataoka | Sending |
| 3 | Founder sends the batch, after the 14 files of Monday 28 December. The reviewers already have the brief and the glossary from then | Founder | Answers |
| 4 | Counsel sees the English of rows 5 and 6. If it changes, they get new AZ and JA, a new check by Dr. Fatima and a new native review | Counsel, Seima, Dr. Fatima | Any build outside the team. It doesn't hold up sending |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **What happens.** Someone moves to a new phone or restores it from a backup. The information came along, but it is locked, and the digital key that opens it didn't come. The only way to use the app on this phone is to delete that information and start again.
2. **Two steps.** Step 1 (rows 1-3) explains. Its button, "Start again", deletes nothing: it opens step 2. Step 2 (rows 4-7) asks for a clear yes.
3. **Calm and clear.** The reader may be 70 and worried. Nothing should sound like their fault or like an alarm.
4. **They don't say whose information is on the phone,** because someone else may be holding it. Please don't add "your" to rows 1-5 or 8, or to the first sentence of row 6.
5. **Row 6 must be exact:** what is already in an account stays and can be got back; everything else is lost.
6. **The last two sentences of row 6** are for someone who asked to delete their health information shortly before. That request may not have reached our servers, so they should look, and delete again if needed. Please don't make it sound as if it certainly failed or certainly worked.

## 3. Rows

Flags: **HW** Dr. Fatima checks what the line promises; **LEGAL** consent or privacy wording; **COUNSEL** the English can still change; **LEN** check length at 200% text.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `account.keyMissing.title` | What is saved on this phone can't be opened | Bu telefonda saxlanılanları açmaq mümkün deyil | It isn't possible to open what is saved on this phone | このスマートフォンに保存されている内容を開けません | What is saved on this smartphone can't be opened | Yes | LEN | 1 |
| 2 | `account.keyMissing.body` | It is locked, and the app can't find the key that unlocks it. This can happen after moving to a new phone or restoring from a backup. If you still have your old phone, look there first. To use the app here, you need to start again. | Onlar kilidlidir və tətbiq bu kilidi açan açarı tapa bilmir. Yeni telefona keçəndən və ya telefonu ehtiyat nüsxədən bərpa edəndən sonra belə ola bilər. Köhnə telefonunuz hələ də sizdədirsə, əvvəlcə orada yoxlayın. Tətbiqdən burada istifadə etmək üçün əvvəldən başlamalısınız. | They are locked, and the app can't find the key that opens this lock. This can happen after moving to a new phone or restoring the phone from a backup. If you still have your old phone, check there first. To use the app here, you need to start from the beginning. | この内容はロックされていて、ロックを外す鍵をアプリが見つけられません。新しいスマートフォンに移行したあとや、バックアップから復元したあとに、起こることがあります。以前のスマートフォンがまだお手元にある場合は、先にそちらを確認してください。ここでアプリを使うには、最初からはじめる必要があります。 | This content is locked, and the app can't find the key that removes the lock. This can happen after moving to a new smartphone or restoring from a backup. If you still have your previous smartphone, check that one first. To use the app here, you need to start from the beginning. | Yes | HW, LEN | 1 |
| 3 | `account.keyMissing.startOver` | Start again | Əvvəldən başlayın | Start from the beginning | 最初からはじめる | Start from the beginning | Yes | LEN | 2 |
| 4 | `account.keyMissing.confirmTitle` | Delete what is saved here and start again? | Burada saxlanılanları silib əvvəldən başlamaq istəyirsiniz? | Do you want to delete what is saved here and start from the beginning? | ここに保存されている内容を削除して、最初からはじめますか？ | Delete what is saved here and start from the beginning? | Yes | LEN | 1 |
| 5 | `account.keyMissing.confirmBody` (app without accounts) | This deletes everything the app has saved on this phone. This can't be undone. | Bu, tətbiqin bu telefonda saxladığı hər şeyi silir. Bunu geri qaytarmaq mümkün deyil. | This deletes everything the app has saved on this phone. It isn't possible to undo this. | この操作で、アプリがこのスマートフォンに保存したデータがすべて削除されます。この操作は取り消せません。 | This deletes all the data the app has saved on this smartphone. This can't be undone. | Yes | HW, LEGAL, COUNSEL | 1 |
| 6 | `account.keyMissing.confirmBodyWithAccounts` (app with accounts) | This deletes everything the app has saved on this phone. If you have an account, what is already in it stays on our servers, and you can get it back by signing in. Anything not saved in an account will be lost. This can't be undone. If you recently asked to delete your health information, check after you sign in. If it's still there, delete it again. | Bu, tətbiqin bu telefonda saxladığı hər şeyi silir. Hesabınız varsa, artıq orada olanlar serverlərimizdə qalır və hesabınıza daxil olub onları geri ala bilərsiniz. Hesabda saxlanılmayan hər şey itəcək. Bunu geri qaytarmaq mümkün deyil. Son vaxtlar sağlamlıq məlumatlarınızın silinməsini istəmisinizsə, hesabınıza daxil olandan sonra yoxlayın. Bu məlumatlar hələ də oradadırsa, onları yenidən silin. | This deletes everything the app has saved on this phone. If you have an account, what is already there stays on our servers, and you can sign in to your account and get it back. Everything not saved in an account will be lost. It isn't possible to undo this. If you recently asked for your health information to be deleted, check after you sign in to your account. If this information is still there, delete it again. | この操作で、アプリがこのスマートフォンに保存したデータがすべて削除されます。アカウントをお持ちの場合、すでにアカウントにあるものは当社のサーバーに残り、ログインすれば取り戻せます。アカウントに保存されていないものは、すべて失われます。この操作は取り消せません。最近、健康情報の削除を依頼した場合は、ログインしたあとに、健康情報が残っていないか確認してください。まだ残っている場合は、もう一度削除してください。 | This deletes all the data the app has saved on this smartphone. If you have an account, what is already in the account stays on our servers, and you can get it back by signing in. Everything not saved in an account will be lost. This can't be undone. If you recently asked for your health information to be deleted, check after signing in that no health information is left. If it is still there, delete it again. | Yes | HW, LEGAL, COUNSEL, LEN | 1 |
| 7 | `account.keyMissing.confirm` | Delete and start again | Silin və əvvəldən başlayın | Delete and start from the beginning | 削除して最初からはじめる | Delete and start from the beginning | Yes | LEN | 1 |
| 8 | `account.keyMissing.wipeFailed` (if the deletion fails) | Some of the information saved on this phone is still here. Tap Try again to finish deleting it. If you close the app instead, it tries again the next time you open it. | Bu telefonda saxlanılan məlumatların bir hissəsi hələ də buradadır. Silməni başa çatdırmaq üçün “Yenidən cəhd edin” düyməsinə toxunun. Tətbiqi bağlasanız, növbəti dəfə açanda məlumatları silməyə yenidən cəhd ediləcək. | Part of the information saved on this phone is still here. To finish deleting, tap "Try again". If you close the app, it will try again to delete the information the next time you open it. | このスマートフォンに保存された情報の一部が、まだ残っています。削除を完了するには、「もう一度試す」をタップしてください。アプリを閉じた場合は、次に開いたときに、アプリがもう一度削除を試みます。 | Some of the information saved on this smartphone is still here. To finish deleting it, tap "Try again". If you close the app, it tries to delete it again the next time you open it. | Yes | HW, LEGAL, LEN | 2 |

**On the screen:** step 1 also has the link "Try again" (AZ “Yenidən cəhd edin”, JA 「もう一度試す」); step 2 has the link "Cancel" (AZ “Ləğv edin”, JA 「キャンセル」).

**Rows that depend on each other:**

| If you change… | …then also change | Why |
|---|---|---|
| "Start again" in one of rows 2, 3, 4 and 7 | The other three | The same words |
| Row 5 | The first and fourth sentences of row 6 | The same words |
| Row 8, last two sentences | Batch 21 row 19 | Nearly the same words |

Notes:
- **"Start again" is "from the beginning" in both languages:** AZ "yenidən başlayın" looked too much like “Yenidən cəhd edin” (Try again) on the same screen, and JA 「やり直す」 can sound as if the person did something wrong.
- **JA "get it back" is 「取り戻せます」,** not 「元に戻せます」: that is our word for "undo", and the text says two sentences later that this can't be undone.
- **Length:** AZ row 6 is about 400 characters. **Malik:** please check on an iPhone SE at 200%: nothing may be cut, and the text must scroll to its end.

## 4. Strings that most need the native reviewer

1. **Row 6, both (this matters most):** after one reading, what stays, what is lost, and what should you do if you recently asked to delete your health information?
2. **Row 6, AZ:** does "silinməsini istəmisinizsə" mean "you asked for it to be deleted", or only "you wanted it to be deleted"? It must mean the first.
3. **Row 6, JA:** does 「削除を依頼した」 fit someone who tapped a delete button in the app?
4. **Row 2, both:** is it clear that the "key" is a digital one, and that the person did nothing wrong?
5. **Rows 3 and 7:** is it clear that row 3 only goes to the next step, and that row 7 deletes?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

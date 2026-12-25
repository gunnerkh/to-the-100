# To-the-100: native review, batch 16 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (22 Dec 2026, RF-126 and RF-129). **Rows 1-6 applied as drafts; Dr. Fatima's AZ/JA meaning check done for rows 3, 5 and 6 (22 Dec); next: native review** |
| Owner | Seima (localisation). Health and deletion wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman and Gunduz |
| Last updated | 22 December 2026 |
| Strings | **6 rows:** the account mismatch screen when nobody is signed in (rows 1-3), the "can't open right now" screen (rows 4-5), and one new sentence at the end of the "deleted, but the server comes later" line (row 6) |
| English | **Signed** by Dr. Fatima, 22 Dec 2026: rows 1-5 in [other-screens section 3](../design/other-screens.md#3-this-phone-has-information-from-another-account-mismatch), "RF-126 additions"; row 6 in [review findings](../process/review-findings-2026-12-05.md) RF-129 (signed for team builds). Copied word for word into `en.ts` |
| Status | In `az.ts` / `ja.ts` as drafts marked "NEEDS NATIVE REVIEW". Rows 3 and 6 are deletion lines, **LEGAL until counsel**. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Why a new batch | Batches 10-15 are checked or ready to send; unchecked rows would hold them back |
| Related | [Batch 7](native-review-batch-7.md) (sign-out and mismatch lines), [batch 10](native-review-batch-10.md), [glossary](../process/glossary.md) G86, G102 |
| Not to be sent | **Row 6** (23 Dec 2026, RF-162): its text is being replaced. The new text is row 16 in [batch 21](native-review-batch-21.md) |

Someone who sees these lines may be worried or confused: the app won't show their information, or won't open, or they have just deleted something. The words should be calm and say plainly what to do next.

---

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | AZ/JA check with the back-translations below, row 6 first (**HW**), then the deletion wording in rows 3 and 5. **Done 22 Dec:** row 6 last sentence changed, the rest approved | Dr. Fatima | Sending |
| 2 | Counsel: rows 3 and 6 in all three languages, with the other deletion lines (W10) | Founder, counsel | Anyone outside the team |
| 3 | Founder sends the batch (can go with batch 10) | Founder | Answers |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **The person holding the phone may not be the owner.** Rows 1-5 never say "your information" and never say that the reader signed in with the other account.
2. **"The earlier account"** is AZ "əvvəlki hesab", JA 「以前のアカウント」, as in the rest of this screen (batch 7).
3. **No "lost".** Information is "deleted" (AZ "silinir", JA 「削除」), never AZ "itir" or JA 「失われる」「消えてしまう」.

## 3. Rows

Flags: **HW** health wording (Dr. Fatima checks); **LEN** check length at 200% text; **LEGAL** counsel.

| # | Key | English (signed) | AZ (draft, applied) | AZ back-translation | JA (draft, applied) | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 1 | `account.mismatch.titleSignedOut` | Sign in to see the information on this phone | Bu telefondakı məlumatları görmək üçün daxil olun | Sign in to see the information on this phone | このスマートフォンの情報を見るには、ログインしてください | To see the information on this smartphone, sign in | LEN | 2 |
| 2 | `account.mismatch.bodySignedOut` | It belongs to the earlier account, the one used here before another account signed in. Sign in with the earlier account to see it, or delete it from this phone. | Bu məlumatlar əvvəlki hesaba, yəni başqa hesabla daxil olunmazdan əvvəl burada istifadə olunan hesaba aiddir. Əvvəlki hesabla daxil olub onlara baxa və ya onları bu telefondan silə bilərsiniz. | This information belongs to the earlier account, that is, the account used here before another account was signed in to. You can sign in with the earlier account and look at it, or delete it from this phone. | この情報は、以前のアカウントのものです。別のアカウントでのログインより前に、ここで使われていたアカウントです。情報を見るには、以前のアカウントでログインしてください。このスマートフォンから情報を削除することもできます。 | This information belongs to the earlier account. It is the account that was used here before the sign-in with another account. To see the information, sign in with the earlier account. You can also delete the information from this smartphone. | LEN | 1 |
| 3 | `account.mismatch.deleteBodySignedOut` | This deletes everything To-the-100 has saved on this phone. Whatever is already in the earlier account stays there, on our servers. Then the app starts again from the welcome screen. | Bu, To-the-100 tətbiqinin bu telefonda saxladığı hər şeyi silir. Əvvəlki hesabda olanlar orada, serverlərimizdə qalır. Sonra tətbiq, ilk dəfə açdığınız kimi, yenidən başlayır. | This deletes everything the To-the-100 app has saved on this phone. What is in the earlier account stays there, on our servers. Then the app starts again, as when you first opened it. | この操作で、To-the-100がこのスマートフォンに保存したデータがすべて削除されます。以前のアカウントにすでにあるものは、当社のサーバーにそのまま残ります。そのあと、アプリは最初の画面からはじまります。 | This action deletes all the data To-the-100 has saved on this smartphone. What is already in the earlier account stays on our servers as it is. After that, the app starts from the first screen. | LEGAL, LEN | 1 |
| 4 | `account.unreadable.title` | To-the-100 can't open right now | To-the-100 hazırda açılmır | To-the-100 isn't opening at the moment | 今はTo-the-100を開けません | To-the-100 can't be opened now | — | 2 |
| 5 | `account.unreadable.body` | The app couldn't read what is saved on this phone. Try again, or close the app and open it again. Keep the app installed: deleting it can remove information that isn't saved anywhere else. | Tətbiq bu telefonda saxlanılanları oxuya bilmədi. Yenidən cəhd edin və ya tətbiqi bağlayıb yenidən açın. Tətbiqi telefondan silməyin: onunla birlikdə başqa heç yerdə saxlanılmayan məlumatlar da silinə bilər. | The app couldn't read what is saved on this phone. Try again, or close the app and open it again. Don't delete the app from the phone: information that isn't saved anywhere else may be deleted together with it. | このスマートフォンに保存されている内容を、アプリが読み込めませんでした。もう一度試すか、アプリを閉じてから開き直してください。アプリは削除せず、そのままにしておいてください。削除すると、ほかのどこにも保存されていない情報も、一緒に削除されることがあります。 | The app couldn't read what is saved on this smartphone. Try again, or close the app and then open it again. Don't delete the app; leave it as it is. If you delete it, information not saved anywhere else may be deleted along with it. | LEN | 1 |
| 6 | **Replaced by [batch 21](native-review-batch-21.md) row 16, don't send.** `me.privacy.deleteHealth.doneServerPending` | Your health information is deleted from this phone. It will be deleted from our servers the next time this phone is online, and from backup copies within 30 days after that. **Health information you add on another phone before this phone is next online will be deleted too.** | Sağlamlıq məlumatlarınız bu telefondan silindi. Bu telefon növbəti dəfə internetə qoşulanda serverlərimizdən, ondan sonra 30 gün ərzində isə ehtiyat nüsxələrdən də silinəcək. **Bu telefon internetə qoşulana qədər başqa telefonda əlavə etdiyiniz sağlamlıq məlumatları da silinəcək.** | Your health information was deleted from this phone. It will be deleted from our servers the next time this phone connects to the internet, and from backup copies too within 30 days after that. **The health information you add on another phone until this phone connects to the internet will be deleted too.** | 健康情報をこのスマートフォンから削除しました。次にこのスマートフォンがインターネットにつながったときに、当社のサーバーから削除され、その後30日以内に、バックアップからも削除されます。**このスマートフォンがインターネットにつながる前に、ほかのスマートフォンで追加した健康情報も削除されます。** | We deleted your health information from this smartphone. The next time this smartphone connects to the internet it is deleted from our servers, and within 30 days after that from the backups too. **Health information you add on another smartphone before this smartphone connects to the internet is deleted too.** | HW, LEGAL, LEN, GL G102 | 1 |

The bold in row 6 marks the new sentence; it is not in the app. The first two sentences are Seima's drafts of 6 Dec (RF-08), unchanged. They were in no batch and have no written AZ/JA check, so row 6 covers the whole text.

Notes:
- **Row 6, last sentence (answered by Dr. Fatima, 22 Dec):** the first English said "Anything you add ... before then". "Before then" could be read as "during the 30 days", and "anything" was wider than what is deleted. The new English names health information and the moment this phone is next online (RF-129); AZ and JA say the same.
- **Row 2, AZ:** "you can sign in …, or delete" as in `account.mismatch.body`. A literal "to see it, sign in or delete it" would join "to see" to both actions.
- **Row 3:** the first two sentences are the same as `account.mismatch.deleteBody`; the last is the same as `deleteAccount.intro` in both languages.
- **Row 5:** "try again, or close the app and open it again" is the same as `onboarding.storageError.body`. "Keep the app installed" is "don't delete the app" in both languages, because a literal "keep installed" sounds technical.
- **Reused, no new text:** Need help? (`help.link`), Try again (`common.tryAgain`), Loading… (`common.loading`, also for the checking cover and the sign-in busy line) and the app name (`app.name`).

**Length (estimates, not measured on a device; 200% text on 360 x 800):** AZ is about 10 to 25% longer than the English in rows 1, 2, 5 and 6, about the same in row 3 and shorter in row 4. All six are titles or body text that wrap; none is a button. **Malik:** please check in AZ and JA that row 1 (a long title, with Need help? directly under it) and row 2 leave the last line readable above the footer, that row 5 scrolls to Need help?, and that row 6 scrolls to Done.

## 4. Strings that most need the native reviewer

1. **Replaced by [batch 21](native-review-batch-21.md) question 13, don't send.** **Row 6, both languages:** is it clear at first reading that things added on the **other** phone will also be deleted, and until when? Is JA 「つながる前に」 clear, or is 「つながるまでの間に」 better?
2. **Row 2, AZ:** is "yəni başqa hesabla daxil olunmazdan əvvəl burada istifadə olunan hesaba aiddir" easy to follow for someone over 60, or should it be two sentences, as in the Japanese?
3. **Row 2, JA:** does 「別のアカウントでのログインより前に」 sound natural, or stiff?
4. **Row 5, AZ:** is "saxlanılanları oxuya bilmədi" natural, or is "saxlanılan məlumatları oxuya bilmədi" better? Is "silməyin" calm enough?
5. **Row 5, JA:** 「アプリは削除せず、そのままにしておいてください」: kind and clear, or too long?
6. **Row 4, JA:** 「今は…開けません」 or 「現在、…開けません」 for a title?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every **HW** or **LEGAL** row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

# To-the-100: native review, batch 38 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (31 Dec 2026). **Don't send yet:** the texts have to be merged first (section 1) |
| Owner | Seima (localisation). Health and legal wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 31 December 2026 |
| Strings | **8 rows:** what the app says when what is saved on the phone doesn't open (MOB-006, RF-253) |
| Status | The rows are in `az.ts` / `ja.ts` as drafts. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Replaces | [Batch 2](native-review-batch-2.md) rows 31 and 32 (here rows 7 and 8). Row 2 is a new last paragraph of [batch 23](native-review-batch-23.md) row 6; the paragraphs above it stay as they are there |
| Read with | [Other screens](../design/other-screens.md), section 3, "When what is saved here doesn't open for another reason". [String inventory](string-inventory.md) rows 699a to 699h |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | **Done 31 Dec:** the English of all 8 rows is signed. Gunduz checked the facts in row 2 | Dr. Fatima, Gunduz | |
| 2 | **Done 31 Dec:** the meaning of the AZ and JA, all 8 rows, from the back-translations: OK for team builds. Row 2 JA was changed: it now begins 「念のため、」 | Dr. Fatima | |
| 3 | The texts are merged, so the rows here are the texts in the app | Kataoka | Sending |
| 4 | Founder sends it, together with batch 23 if that hasn't gone yet | Founder | Answers |

Rows 1 and 2 also wait for counsel, before anyone outside the team sees them. This doesn't hold up sending.

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **These screens show when the app doesn't open.** The person may be worried about losing what they saved. The texts should be calm and say what to do next.
2. **The app doesn't know whether anything is lost.** So no text may say that the information is safe, is still there or wasn't deleted, and none calls it "yours": someone else may hold the phone.
3. **Row 1** comes under the title "What is saved on this phone can't be opened" (batch 23 row 1). "It" is what is saved on the phone. The buttons are "Start again" and "Try again".
4. **Row 2** is the last paragraph before a deletion. Someone who recently asked to delete their account can't be told later whether that was finished, so they should ask again to be sure.
5. **Rows 4, 6 and 8 end with the same sentence** as `account.unreadable.body` (batch 16 row 5). A change there changes all of them.
6. **Row 6 says "this app"** and not "the app", on purpose. It comes right after "remove things you no longer need", and must not sound like "don't delete any apps".
7. **`{app}`** is the app's name, Hale.

## 3. Rows

Flags: **LEGAL** waits for counsel too. **LEN** check length at 200% text. **GL** glossary term. **PH** placeholder.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `account.damaged.body` | The app can't read it. You can try again, but that is unlikely to help. To use the app here, you need to start again. That deletes what the app has saved on this phone. We'll ask you once more before anything is deleted. | Tətbiq onları oxuya bilmir. Yenidən cəhd edə bilərsiniz, amma bunun kömək edəcəyi az ehtimaldır. Tətbiqdən burada istifadə etmək üçün əvvəldən başlamalısınız. Bu halda tətbiqin bu telefonda saxladıqları silinəcək. Hər hansı bir şey silinməzdən əvvəl sizdən bir daha soruşacağıq. | The app can't read them. You can try again, but it's unlikely that this will help. To use the app here, you need to start from the beginning. In that case, what the app has saved on this phone will be deleted. Before anything is deleted, we'll ask you once more. | この内容を、アプリが読み込めません。もう一度試すこともできますが、解決する可能性は低いです。ここでアプリを使うには、最初からはじめる必要があります。最初からはじめると、アプリがこのスマートフォンに保存したデータは削除されます。削除する前に、もう一度おたずねします。 | The app can't read this content. You can also try again, but it's unlikely to solve it. To use the app here, you need to start from the beginning. If you do, the data the app saved on this phone is deleted. Before deleting, we'll ask you once more. | First step, when what is saved can't be read. Title: `account.keyMissing.title` | LEGAL, LEN | 1 |
| 2 | `account.keyMissing.confirmBodyWithAccounts`, last paragraph | If you recently asked to delete your account, the app can't tell you later if that was finished. To be sure, sign in the same way as before and delete your account again, before you add anything new. If it was already deleted, signing in makes a new, empty account, and you can delete that one too. | Son vaxtlar hesabınızın silinməsini istəmisinizsə, tətbiq bunun başa çatıb-çatmadığını sizə sonradan deyə bilməyəcək. Əmin olmaq üçün yeni bir şey əlavə etməzdən əvvəl əvvəlki üsulla daxil olun və hesabınızı yenidən silin. Hesab artıq silinibsə, daxil olanda yeni, boş hesab yaranacaq. Onu da silə bilərsiniz. | If you recently asked for your account to be deleted, the app won't be able to tell you afterwards whether that was finished. To be sure, before adding anything new, sign in the way you did before and delete your account again. If the account has already been deleted, a new, empty account will be made when you sign in. You can delete that one too. | 最近、アカウントの削除を依頼した場合、削除が完了したかどうかを、アプリがあとからお知らせすることはできません。念のため、新しく何かを追加する前に、以前と同じ方法でログインして、もう一度アカウントを削除してください。すでに削除されていた場合は、ログインすると、新しい空のアカウントが作られます。そのアカウントも削除できます。 | If you recently asked to delete your account, the app can't let you know later whether the deletion was completed. Just to be sure, before adding anything new, sign in the same way as before and delete the account again. If it had already been deleted, signing in makes a new, empty account. You can delete that account too. | Last paragraph of the second step, app with accounts | LEGAL, LEN, GL G92 | 1 |
| 3 | `account.needsUpdate.title` | This version of {app} can't open what is saved here | {app} tətbiqinin bu versiyası burada saxlanılanları aça bilmir | This version of the {app} app can't open what is saved here | このバージョンの{app}では、ここに保存されている内容を開けません | With this version of {app}, what is saved here can't be opened | Title, the app is too old | PH, LEN | 2 |
| 4 | `account.needsUpdate.body` | Look for an update to the app. If there is one, install it and open the app again. If not, try again later. Keep the app installed: deleting it can remove information that isn't saved anywhere else. | Tətbiq üçün yeniləmə olub-olmadığını yoxlayın. Varsa, onu quraşdırın və tətbiqi yenidən açın. Yoxdursa, daha sonra yenidən cəhd edin. Tətbiqi telefondan silməyin: onunla birlikdə başqa heç yerdə saxlanılmayan məlumatlar da silinə bilər. | Check whether there is an update for the app. If there is, install it and open the app again. If there isn't, try again later. Don't delete the app from the phone: information that isn't saved anywhere else may be deleted with it. | アプリの更新があるか確認してください。更新がある場合は、更新してから、アプリを開き直してください。ない場合は、しばらくしてからもう一度お試しください。アプリは削除せず、そのままにしておいてください。削除すると、ほかのどこにも保存されていない情報も、一緒に削除されることがあります。 | Check whether there is an update to the app. If there is, update, then open the app again. If not, try again after a while. Don't delete the app, leave it as it is. If you delete it, information not saved anywhere else may be deleted with it. | Under it. Button "Open App Store" / "Open Google Play" once there is a store page | LEN | 2 |
| 5 | `account.phoneFull.title` | There isn't enough free space on this phone | Bu telefonda kifayət qədər boş yer yoxdur | There isn't enough free space on this phone | このスマートフォンの空き容量が足りません | This phone doesn't have enough free space | Title, the phone is full |  | 2 |
| 6 | `account.phoneFull.body` | {app} needs some free space to open. Remove things you no longer need, such as old videos, then tap Try again. Keep this app installed: deleting it can remove information that isn't saved anywhere else. | {app} tətbiqinin açılması üçün bir qədər boş yer lazımdır. Artıq lazım olmayan şeyləri, məsələn, köhnə videoları silin, sonra “Yenidən cəhd edin” düyməsinə toxunun. Bu tətbiqi telefondan silməyin: onunla birlikdə başqa heç yerdə saxlanılmayan məlumatlar da silinə bilər. | The {app} app needs some free space to open. Delete things you no longer need, for example old videos, then tap the "Try again" button. Don't delete this app from the phone: information that isn't saved anywhere else may be deleted with it. | {app}を開くには、空き容量が少し必要です。古い動画など、不要になったものを削除してから、「もう一度試す」をタップしてください。このアプリは削除せず、そのままにしておいてください。削除すると、ほかのどこにも保存されていない情報も、一緒に削除されることがあります。 | To open {app}, a little free space is needed. Delete things you no longer need, such as old videos, then tap "Try again". Don't delete this app, leave it as it is. If you delete it, information not saved anywhere else may be deleted with it. | Under it. Button: Try again | PH, LEN | 1 |
| 7 | `onboarding.storageError.title` | What is saved on this phone can't be opened right now | Bu telefonda saxlanılanları hazırda açmaq mümkün deyil | What is saved on this phone can't be opened right now | このスマートフォンに保存されている内容を、今は開けません | What is saved on this phone can't be opened now | Title of the general error view, also inside the open app | LEN | 2 |
| 8 | `onboarding.storageError.body` | Try again, or close the app and open it again. If that doesn't help, check that your phone has free space. Keep the app installed: deleting it can remove information that isn't saved anywhere else. | Yenidən cəhd edin və ya tətbiqi bağlayıb yenidən açın. Kömək etməsə, telefonda boş yer olub-olmadığını yoxlayın. Tətbiqi telefondan silməyin: onunla birlikdə başqa heç yerdə saxlanılmayan məlumatlar da silinə bilər. | Try again, or close the app and open it again. If that doesn't help, check whether the phone has free space. Don't delete the app from the phone: information that isn't saved anywhere else may be deleted with it. | もう一度試すか、アプリを閉じてから開き直してください。それでも開けない場合は、スマートフォンに空き容量があるか確認してください。アプリは削除せず、そのままにしておいてください。削除すると、ほかのどこにも保存されていない情報も、一緒に削除されることがあります。 | Try again, or close the app and open it again. If it still can't be opened, check whether the phone has free space. Don't delete the app, leave it as it is. If you delete it, information not saved anywhere else may be deleted with it. | Under it. Button: Try again | LEN | 2 |

## 4. Questions for the native reviewer

1. **Row 1, both:** is "az ehtimaldır" / 「可能性は低いです」 clear and calm, or does it sound cold?
2. **Row 2, both:** is it clear on first reading what the person should do, and in which order?
3. **AZ, row 2:** two "əvvəl" stand close together ("əlavə etməzdən əvvəl əvvəlki üsulla"). Is that easy to read aloud?
4. **JA, row 2:** does 「念のため」 sound like friendly advice, and not like a warning?
5. **Row 6, both:** is it clear that only this app must stay on the phone?
6. **JA, row 7:** is 「今は開けません」 natural in a title?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

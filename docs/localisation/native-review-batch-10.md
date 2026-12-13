# To-the-100: native review, batch 10 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.2 (13 Dec 2026, RF-29). **Dr. Fatima checked; ready to send with the next batches** |
| Owner | Seima (localisation). Health and deletion wording also goes to Dr. Fatima; English questions to Halimat; keys to Sulaman |
| Last updated | 14 December 2026 |
| Strings | **7 rows.** Sign in outside onboarding (rows 1-3), the sign-out state when a health delete hasn't reached the server (rows 4-5), and two onboarding lines from #296 (rows 6-7: RF-10 reminder line, RF-09 Azerbaijan storage note) |
| English | **Signed.** Rows 1-3: Halimat's check in [other-screens section 7](../design/other-screens.md#7-sign-in-outside-onboarding-rf-29-and-the-health-delete-not-sent-state-f15-e2) (#271), approved by Dr. Fatima. Row 2 uses the **changed** English there, which `en.ts` now has. Rows 4-5: Dr. Fatima's own wording (#261), confirmed by Halimat |
| Status | In `az.ts` / `ja.ts`. **Dr. Fatima checked all 7 rows:** rows 1-5 on 13 Dec ([written check](https://github.com/gunnerkh/to-the-100/pull/311#issuecomment-7655523675)): approved, JA row 2 changed and applied; rows 6-7 on 12 Dec ([check](https://github.com/gunnerkh/to-the-100/pull/296#issuecomment-7651393402)). Next: the native reviewers; rows 4-5 are deletion lines, LEGAL until counsel. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Related | [Batch 7](native-review-batch-7.md) (sign-out lines), [glossary](../process/glossary.md) G102, G109, [review findings](../process/review-findings-2026-12-05.md) RF-29 |

These are the lines someone sees when they sign in from Profile (Me) instead of during onboarding, and the screen that appears if they try to sign out before a "Delete my health information" has reached our servers. The second screen is long on purpose: each sentence says where the copy of their health information is.

---

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | ~~AZ/JA check of rows 1-7 with the back-translations below~~ **Done:** rows 1-5 on 13 Dec, approved, JA row 2 changed; rows 6-7 approved on #296, 12 Dec. Her JA row 2 text is applied; it uses the purpose form like EN and AZ, because the old 「ログインすると、…保存され」 promised a result that isn't true with the health-data consent off (RF-89 `heldLine`) | Dr. Fatima | Sending |
| 2 | ~~`en.ts` takes the changed `account.signIn.body`~~ **Done:** `en.ts` has the changed line | Sulaman | Row 2 matching the English in the app |
| 3 | Founder sends the batch with batches 5-7 | Founder | Answers |
| 4 | Open, not blocking: `en.ts` still has `TODO(Halimat)` on `account.erasePending` ("polish the wording if needed"). If Halimat changes the English, rows 4-5 go back to Dr. Fatima before sending | Halimat | Rows 4-5 final English |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **Button and row names inside a sentence must match the button word for word**, so people can find it: "Try again" is “Yenidən cəhd edin” / 「もう一度試す」, and the Profile row "Delete my health information" is “Sağlamlıq məlumatlarınızı silin” / 「健康情報を削除する」.
2. **Two kinds of copy.** "Backups" (AZ "ehtiyat nüsxələr", JA 「バックアップ」) are our 30-day server backups on the delete screens. Row 2 therefore says "save in your account" (AZ "hesabınızda saxlamaq", JA 「アカウントに保存」), and rows 4-5 call the leftover server copy AZ "nüsxə", JA 「コピー」. Tell us if this reads naturally or if people would expect another word.
3. AZ quote marks “…” follow the sign-out lines; the «…» or “…” choice is still open (G109).

## 3. Rows

| # | Key | English | AZ (applied) | AZ back-translation | JA (applied) | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 1 | `account.signInRow` | Sign in | Daxil olun | Sign in | ログイン | Sign-in (noun, as the row "ログアウト") | — | 3 |
| 2 | `account.signIn.body` | Sign in to back up your information to your account, so you can also use it on another phone. | Məlumatlarınızı hesabınızda saxlamaq və onlardan başqa telefonda da istifadə etmək üçün daxil olun. | Sign in to keep your information in your account and to use it on another phone too. | 情報をアカウントに保存して、別のスマートフォンでも使えるようにするには、ログインしてください。 (Dr. Fatima's text, 13 Dec) | To save your information to your account and be able to use it on another phone too, sign in. | LEGAL (what is kept) | 2 |
| 3 | `account.signIn.unavailable` | Signing in isn't ready yet. Your information stays on this phone. | Hesaba daxil olmaq hələ mümkün deyil. Məlumatlarınız bu telefonda qalır. | Signing in to the account isn't possible yet. Your information stays on this phone. | ログインはまだご利用いただけません。情報は、このスマートフォンにそのまま残ります。 | Sign-in can't be used yet. Your information stays on this phone as it is. | — | 3 |
| 4 | `account.erasePending.title` | Your health information is still in your account | Sağlamlıq məlumatlarınız hələ də hesabınızdadır | Your health information is still in your account | 健康情報が、まだアカウントに残っています | Your health information still remains in your account | HW, LEGAL, GL G102 | 1 |
| 5 | `account.erasePending.body` | You deleted your health information on this phone, but the delete hasn't reached our servers yet, so they still have a copy. Check your internet connection, then tap Try again. If you sign out now, the copy stays on our servers until you sign in with this account on this phone again. It's deleted then, before anything comes back to the phone. If you sign in on another phone, or after reinstalling the app, the copy may come back there. Use Delete my health information again to delete it. | Sağlamlıq məlumatlarınızı bu telefonda sildiniz, amma bu silmə hələ serverlərimizə çatmayıb, ona görə orada hələ də onların nüsxəsi var. İnternet bağlantınızı yoxlayın, sonra “Yenidən cəhd edin” düyməsinə toxunun. İndi hesabdan çıxsanız, bu nüsxə siz bu hesabla bu telefonda yenidən daxil olana qədər serverlərimizdə qalacaq. Həmin vaxt, telefona heç nə qayıtmazdan əvvəl, nüsxə silinəcək. Başqa telefonda və ya tətbiqi yenidən quraşdırdıqdan sonra daxil olsanız, nüsxə oraya qayıda bilər. Onu silmək üçün “Sağlamlıq məlumatlarınızı silin” seçimindən yenidən istifadə edin. | You deleted your health information on this phone, but this deletion hasn't reached our servers yet, so a copy of it is still there. Check your internet connection, then tap “Try again”. If you sign out now, this copy will stay on our servers until you sign in again with this account on this phone. At that time, before anything comes back to the phone, the copy will be deleted. If you sign in on another phone or after reinstalling the app, the copy may come back there. To delete it, use the “Delete your health information” option again. | このスマートフォンで健康情報を削除しましたが、その削除がまだ当社のサーバーに届いていないため、サーバーにはコピーが残っています。インターネット接続を確認してから、「もう一度試す」をタップしてください。今ログアウトすると、このスマートフォンで同じアカウントにもう一度ログインするまで、コピーは当社のサーバーに残ります。そのときは、スマートフォンに何も戻らないうちに、コピーが削除されます。ほかのスマートフォンでログインした場合や、アプリを入れ直してからログインした場合は、そこにコピーが戻ることがあります。コピーを削除するには、もう一度「健康情報を削除する」を使ってください。 | You deleted your health information on this phone, but that deletion hasn't reached our servers yet, so a copy remains on the servers. Check your internet connection, then tap “Try again”. If you sign out now, the copy stays on our servers until you sign in to the same account again on this phone. At that time, the copy is deleted before anything comes back to the phone. If you sign in on another phone, or sign in after reinstalling the app, the copy may come back there. To delete the copy, use “Delete health information” again. | HW, LEGAL, GL G102, LEN | 1 |

| 6 | `onboarding.rhythm.notificationsPrimer` | Only the reminders you choose. The text stays neutral, with nothing personal on your lock screen. | Yalnız seçdiyiniz xatırlatmalar. Mətn neytral qalır, kilid ekranınızda şəxsi heç nə görünmür. | Only the reminders you choose. The text stays neutral, nothing personal appears on your lock screen. | お知らせは、ご自身で選んだものだけが届きます。文面は控えめで、ロック画面に個人的な内容は表示されません。 | Only the reminders you chose yourself will arrive. The wording is modest, and nothing personal is shown on the lock screen. | HW (RF-10, T-RS7: replaces "at most 1 a day"; no number), N | 1 |
| 7 | `onboarding.save.storageNoteAz` | Your data is encrypted. | Məlumatlarınız şifrələnmiş şəkildə saxlanılır. | Your data is stored in encrypted form. | データは暗号化して保存されます。 | Your data is encrypted and stored. | LEGAL (RF-09, ruling 2.2; Azerbaijan market only, no place named) | 2 |

Rows 6-7 (added 12 Dec, PR #296): the AZ in row 7 is Dr. Fatima's own suggestion from [ruling 2.2](../compliance/review-sprint-rulings-2026-12-06.md); "saxlanılır" / 「保存されます」 add "stored", as the existing `storageNote` lines do, but name no place. Row 6 keeps the second sentence the old line already had; only the first sentence changed. The batch 1 row 102 and batch 2 row 146 text for this key is now out of date.

Length: row 5 is about 10% longer than the English in AZ; it scrolls at 200% text, as the spec allows. In JA, 「健康情報を削除する」 is in one 「」 pair and should not break across lines at normal size.

## 4. Strings that most need the native reviewer

1. **Row 5, both languages:** the whole sentence about where the copy is, especially AZ "bu silmə hələ serverlərimizə çatmayıb" (is "silmə" as a noun natural, or "silmə əmri"?) and "…seçimindən yenidən istifadə edin"; JA 「何も戻らないうちに」 and 「入れ直して」 (or 「再インストールして」) for people over 60.
2. **Row 2:** whether "saxlamaq" / 「保存して」 is a fair rendering of "back up" without clashing with our 30-day backups. In JA, keep the purpose form (「…ようにするには、ログインしてください」): it must not promise that everything is saved (Dr. Fatima, 13 Dec). Suggest wording only within that form.
3. **Row 4, JA:** the comma in the title (「健康情報が、まだ…」) and whether the title should drop 「が、」 for 「健康情報はまだアカウントに残っています」.
4. **Row 5, AZ (Dr. Fatima's optional clarity note, 13 Dec):** "orada hələ də onların nüsxəsi var" could read "orada hələ də məlumatlarınızın nüsxəsi var", so it is clear the copy is of your information. Not applied. Which reads more naturally to you? ("onların" sits right after "serverlərimizə", so it may not be clear whose copy it is.)
5. **Row 6:** AZ "Yalnız seçdiyiniz xatırlatmalar." as a sentence without a verb (or "Yalnız seçdiyiniz xatırlatmaları alacaqsınız."); JA 「ご自身で選んだものだけが届きます」 for people over 60.
6. **Row 7, JA:** whether 「暗号化して保存されます」 or the shorter 「データは暗号化されています。」 reads better.

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every **HW** row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

# To-the-100: native review, batch 21 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.2 (23 Dec 2026, RF-130 part 2, RF-156, RF-158 and RF-162). **All 16 rows are ready to send; Dr. Fatima checked the AZ and JA** |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 23 December 2026 |
| Strings | **16 rows:** changing your country and the health agreement that opens after it (rows 1-6), "your score is paused" (rows 7-12), a meal photo that couldn't be deleted (row 13), deleting health information when signed in (rows 14-16) |
| English | Signed or approved by Dr. Fatima, 13-23 Dec 2026. **Rows 1-4, 6 and 13-16 also wait for counsel (row 13: L6):** please review them now, but the English can still change. If it does, we'll send you the new text |
| Status | Rows 1-12 are in `az.ts` / `ja.ts` as drafts, compared letter for letter on 23 Dec (rows 4 and 8-12 came with RF-156). Rows 13-16 aren't in the app yet. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Replaces | **Don't send [batch 16](native-review-batch-16.md) row 6 or [batch 17](native-review-batch-17.md) row 115.** Row 16 here replaces batch 16 row 6 (`doneServerPending`), and row 15 here replaces batch 17 row 115 (`confirmBodySignedIn`). Until RF-162 is in the app, the app still shows the old texts |
| Not here | The other "Your country" texts are in [batch 18](native-review-batch-18.md), and "Update the app to keep using your score" is in [batch 17](native-review-batch-17.md) rows 111-113. Please read them together with this batch |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | AZ/JA check of rows 1-12: **done.** Row 5 on 17 Dec (#362), the others on 23 Dec; approved, no changes in the AZ and JA | Dr. Fatima | Rows 1-12 |
| 2 | AZ/JA check of row 13: **done 23 Dec.** Approved in both languages; the second AZ sentence now says what is opened ("Tətbiqi növbəti dəfə açanda"). Later that day she took "you" out of the first sentence: English and AZ changed, JA unchanged | Dr. Fatima | Row 13 |
| 3 | AZ/JA check of rows 14-16: **done 23 Dec.** Approved for meaning, no changes; row 16 with "signed in" | Dr. Fatima | Rows 14-16 |
| 4 | Founder sends the batch, with batches 14, 17 (without row 115) and 18 | Founder | Answers |
| 5 | Counsel sees the English of rows 1-4, 6 and 13-16. If it changes, those rows get new AZ and JA, a new check by Dr. Fatima and a new native review | Counsel, Seima, Dr. Fatima | Any build outside the team. It doesn't hold up sending |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **What happens.** Someone changes their country in Me. Rows 1-2 are the question they see first. Then the health agreement of the new country opens, with row 3 at the top and row 6 under it. Row 4 takes the place of row 3 when the agreement itself has changed. Until the person answers, the score is paused.
2. **Nothing may assume a yes.** The person can say no, or answer later. That is why the AZ and JA say "we'll ask you again **whether** you agree".
3. **Two ways to not agree, and they are different.** The button in row 5 is a "no": it turns health information off. Closing the screen stores no answer, so the person can answer later. Row 6 has to make this clear.
4. **"Paused" is not "off".** It stops for now and comes back. It is AZ "müvəqqəti dayandırılıb" and JA 「一時停止しています」 everywhere, also in batches 17 and 18. If you change the word in one place, it changes in all of them.
5. **Row 13 is a fact, not a warning and not advice.** Deleting the **app** from the phone is not the same as deleting the **account**.
6. **Rows 14-16: when each copy goes.** Someone who is signed in deletes their health information. This phone's copy goes straight away. The copy on our servers goes straight away too, or, if the phone is offline, the next time the app is open on it, signed in and with an internet connection. Another phone's copy goes only when the app is opened **there**, signed in and online. Backup copies go within 30 days after the servers. Nobody may come away thinking an old phone is already empty.

## 3. Rows

Flags: **HW** Dr. Fatima checks what the line promises; **LEGAL** consent or privacy wording; **COUNSEL** the English can still change; **LEN** check length at 200% text; **A11Y** screen reader only.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `me.privacy.country.confirmTitle` | Change your country? | Ölkəniz dəyişdirilsin? | Should your country be changed? | お住まいの国を変更しますか？ | Change the country you live in? | Yes | COUNSEL | 2 |
| 2 | `me.privacy.country.confirmBody` | The health agreement can be different there, so we'll ask you again. Until you agree, your score is paused. | Seçdiyiniz ölkədə sağlamlıq məlumatları üzrə razılıq mətni fərqli ola bilər, ona görə razı olub-olmadığınızı yenidən soruşacağıq. Razılıq verənə qədər balınız müvəqqəti dayandırılacaq. | In the country you chose, the consent text about health information may be different, so we'll ask you again whether you agree. Until you agree, your score will be temporarily stopped. | 選んだ国では健康情報の同意文が異なる場合があるため、同意するかどうかをあらためておたずねします。ご同意いただくまで、スコアは一時停止します。 | The consent text about health information may be different in the country you chose, so we'll ask you again whether you agree. Until you agree, the score is paused. | Yes | HW, LEGAL, COUNSEL, LEN | 1 |
| 3 | `healthConsent.countryChanged` | You changed your country, so we're asking you again. Until you agree, your score is paused. | Ölkənizi dəyişdiniz, ona görə razı olub-olmadığınızı yenidən soruşuruq. Razılıq verənə qədər balınız müvəqqəti dayandırılıb. | You changed your country, so we're asking you again whether you agree. Until you agree, your score is temporarily stopped. | お住まいの国を変更したため、同意するかどうかをあらためておたずねしています。ご同意いただくまで、スコアは一時停止しています。 | Because you changed the country you live in, we're asking you again whether you agree. Until you agree, the score is paused. | Yes | HW, LEGAL, COUNSEL | 1 |
| 4 | `healthConsent.changed` | This agreement has changed, so we're asking you again. Until you agree, your score is paused. | Bu razılıq mətni dəyişib, ona görə razı olub-olmadığınızı yenidən soruşuruq. Razılıq verənə qədər balınız müvəqqəti dayandırılıb. | This consent text has changed, so we're asking you again whether you agree. Until you agree, your score is temporarily stopped. | この同意文が変わったため、同意するかどうかをあらためておたずねしています。ご同意いただくまで、スコアは一時停止しています。 | Because this consent text has changed, we're asking you again whether you agree. Until you agree, the score is paused. | Yes | HW, LEGAL, COUNSEL | 1 |
| 5 | `onboarding.consent.notNow` (same text as [batch 14](native-review-batch-14.md) row 2, now on this screen too) | Continue without agreeing | Razılıq vermədən davam edin | Continue without giving consent | 同意せずに続ける | Continue without agreeing | Yes | HW, LEGAL | 1 |
| 6 | `healthConsent.countryDeclineNote` | “Continue without agreeing” turns off your health information, and AI reading if it's on. To answer later, close this screen. | “Razılıq vermədən davam edin” düyməsinə toxunsanız, sağlamlıq məlumatlarınızdan istifadə söndürüləcək. Süni intellektlə oxuma açıqdırsa, o da söndürüləcək. Cavabı sonra vermək istəyirsinizsə, bu ekranı bağlayın. | If you tap the “Continue without giving consent” button, the use of your health information will be turned off. If AI reading is on, it will be turned off too. If you want to give your answer later, close this screen. | 「同意せずに続ける」をタップすると、健康情報の利用はオフになります。AIによる読み取りがオンの場合は、それもオフになります。今は答えず、別のときに答える場合は、この画面を閉じてください。 | If you tap “Continue without agreeing”, the use of health information is turned off. If AI reading is on, it is turned off too. If you won't answer now and will answer another time, close this screen. | Yes | HW, LEGAL, COUNSEL, LEN | 1 |
| 7 | `me.privacy.healthPausedUpdate` | Your score is paused. Update the app first, then answer the health agreement. | Balınız müvəqqəti dayandırılıb. Əvvəlcə tətbiqi yeniləyin, sonra sağlamlıq məlumatları üzrə razılıq mətninə cavab verin. | Your score is temporarily stopped. First update the app, then answer the consent text about health information. | スコアは一時停止しています。先にアプリを更新してから、健康情報の同意文にお答えください。 | The score is paused. Update the app first, then answer the consent text about health information. | Yes | HW, LEN | 2 |
| 8 | `home.score.paused` | Your score is paused · See why | Balınız müvəqqəti dayandırılıb · Səbəbinə baxın | Your score is temporarily stopped · See the reason | スコアは一時停止しています・理由を見る | The score is paused · See the reason | Yes | HW, LEN | 1 |
| 9 | `home.score.a11y.paused` | To-the-100 score is paused. See why | To-the-100 balı müvəqqəti dayandırılıb. Səbəbinə baxın | The To-the-100 score is temporarily stopped. See the reason | To-the-100スコアは一時停止しています。理由を見る | The To-the-100 score is paused. See the reason | Yes | HW, A11Y | 3 |
| 10 | `pillar.detail.scorePausedTitle` (area page, title) | Your score is paused | Balınız müvəqqəti dayandırılıb | Your score is temporarily stopped | スコアは一時停止しています | The score is paused | Yes | HW | 2 |
| 11 | `pillar.detail.scorePausedBody` (area page, text) | You'll see your level, points and next step for this area when your score is on again. | Balınız yenidən açılanda bu sahə üzrə səviyyənizi, xallarınızı və növbəti addımınızı görəcəksiniz. | When your score is turned on again, you'll see your level, your points and your next step for this area. | スコアが再開すると、この項目のレベル、点数、次の一歩が表示されます。 | When the score resumes, the level, points and next step for this area are shown. | Yes | HW, LEN | 1 |
| 12 | `pillar.detail.scorePausedSeeWhy` (area page, link) | See why | Səbəbinə baxın | See the reason | 理由を見る | See the reason | Yes | | 3 |
| 13 | `me.privacy.deleteHealth.donePhotoLeft` (photo line) | A photo used for AI reading couldn't be deleted from this phone yet. The app tries again the next time you open it. Deleting the app also removes it. | Süni intellektlə oxuma üçün istifadə edilmiş bir şəkli bu telefondan hələ silmək mümkün olmadı. Tətbiqi növbəti dəfə açanda şəkli silməyə yenidən cəhd ediləcək. Tətbiqin özünü telefondan silsəniz, şəkil də silinəcək. | A photo that was used for AI reading couldn't be deleted from this phone yet. The next time you open the app, it will be tried again to delete the photo. If you delete the app itself from the phone, the photo will be deleted too. | AIによる読み取りに使った写真を、まだこのスマートフォンから削除できていません。次に開いたときに、アプリがもう一度削除を試みます。アプリそのものをスマートフォンから削除した場合も、写真は削除されます。 | A photo used for AI reading hasn't been deleted from this smartphone yet. The next time you open it, the app tries again to delete it. If you delete the app itself from the smartphone, the photo is deleted too. | **Not yet** | HW, LEGAL, COUNSEL, LEN | 1 |
| 14 | `me.privacy.deleteHealth.otherPhonesSignedIn` (new) | On your other phones, your health information is deleted the next time you open the app there, signed in and with an internet connection. If you're giving a phone away, delete the app from it first. | Digər telefonlarınızda sağlamlıq məlumatlarınız tətbiqi həmin telefonda növbəti dəfə açanda silinəcək. Bunun üçün həmin telefonda hesabınıza daxil olmuş olmalısınız və telefon internetə qoşulu olmalıdır. Telefonlarınızdan birini başqasına verirsinizsə, əvvəlcə tətbiqi həmin telefondan silin. | On your other phones, your health information will be deleted the next time you open the app on that phone. For this, you must be signed in to your account on that phone and the phone must be connected to the internet. If you are giving one of your phones to someone else, first delete the app from that phone. | お使いのほかのスマートフォンでは、ログインした状態で、インターネットにつながっているときに、次にアプリを開くと、健康情報が削除されます。スマートフォンを人に譲る場合は、先に、譲るほうのスマートフォンからアプリを削除してください。 | On the other phones you use, your health information is deleted when you next open the app while signed in and connected to the internet. If you are giving a phone to someone, first delete the app from the phone you are giving away. | **Not yet** | HW, LEGAL, COUNSEL, LEN | 1 |
| 15 | `me.privacy.deleteHealth.confirmBodySignedIn` (new text, replaces batch 17 row 115) | It's deleted from this phone and our servers straight away. Backup copies are removed within 30 days. This can't be undone. | Məlumatlar bu telefondan və serverlərimizdən dərhal silinəcək. Ehtiyat nüsxələr 30 gün ərzində silinəcək. Bunu geri qaytarmaq mümkün deyil. | The information will be deleted from this phone and from our servers straight away. Backup copies will be deleted within 30 days. This can't be undone. | このスマートフォンと当社のサーバーから、すぐに削除されます。バックアップからも、30日以内に削除されます。この操作は取り消せません。 | It is deleted from this phone and our servers straight away. It is also deleted from backups within 30 days. This action can't be undone. | **Not yet** | HW, LEGAL, COUNSEL | 1 |
| 16 | `me.privacy.deleteHealth.doneServerPending` (new text, replaces batch 16 row 6) | Your health information is deleted from this phone. It will be deleted from our servers the next time the app is open on this phone, signed in and with an internet connection, and from backup copies within 30 days after that. Health information you add on another phone before it's deleted from our servers will be deleted too. | Sağlamlıq məlumatlarınız bu telefondan silindi. Növbəti dəfə tətbiq bu telefonda açıq olanda məlumatlar serverlərimizdən silinəcək. Bunun üçün bu telefonda hesabınıza daxil olmuş olmalısınız və telefon internetə qoşulu olmalıdır. Serverlərimizdən silinəndən sonra 30 gün ərzində məlumatlar ehtiyat nüsxələrdən də silinəcək. Serverlərimizdən silinənə qədər başqa telefonda əlavə etdiyiniz sağlamlıq məlumatları da silinəcək. | Your health information was deleted from this phone. The next time the app is open on this phone, the information will be deleted from our servers. For this, you must be signed in to your account on this phone and the phone must be connected to the internet. Within 30 days after it is deleted from our servers, the information will be deleted from backup copies too. Health information you add on another phone until it is deleted from our servers will be deleted too. | 健康情報をこのスマートフォンから削除しました。次に、このスマートフォンで、ログインした状態でアプリが開いていて、インターネットにつながっているときに、当社のサーバーから削除されます。その後30日以内に、バックアップからも削除されます。当社のサーバーから削除される前に、ほかのスマートフォンで追加した健康情報も削除されます。 | Your health information has been deleted from this phone. When the app is next open on this phone while signed in, and it is connected to the internet, it is deleted from our servers. Within 30 days after that, it is also deleted from backups. Health information you add on another phone before it is deleted from our servers is deleted too. | **Not yet** | HW, LEGAL, COUNSEL, LEN | 1 |

**Where the rows show:**
- **Rows 3 and 4:** at the top of the health agreement, and on the health step of the first setup when an earlier "yes" no longer counts.
- **Row 8:** on Home, in "How your score works" and in "Why your score moved".
- **Row 13:** under "Your health information is deleted", when a meal photo couldn't be deleted from the phone. Also on the welcome screen, after everything was deleted from the phone except that photo.
- **Row 14:** on "Delete your health information?", directly after batch 17 row 114, only when signed in. **Row 15** is the next step, the last question before deleting. **Row 16** shows afterwards, when the phone was offline.

**Rows that depend on each other:**

| If you change… | …then also change | Why |
|---|---|---|
| Row 5 | The quoted words in row 6, and batch 14 row 2 | The note names the button, letter for letter |
| Row 3, everything after the first comma | Row 4 | They show in the same place, with the same words |
| The word for "paused" | Rows 2-4 and 7-10, batch 17 row 112, batch 18 rows 10 and 11 | One word for one thing |
| "See why" in row 12 | Rows 8 and 9, and `home.score.seeWhy`, already in the app | The same words |

Notes:
- **Row 5, JA:** the button used to be 「あとで」 (later) on this screen. That read as "answer later", although the button is a "no".
- **Row 2 and rows 3-4:** in row 2 the pause is still to come (AZ "dayandırılacaq", JA 「一時停止します」); in rows 3-4 it has begun ("dayandırılıb", 「一時停止しています」).
- **Row 11:** AZ and JA name the score, because "it" could be read as the area.
- **Row 13:** the text doesn't say whose photo it is, because someone else may be using the phone by then. Please don't add "you" or "your".
- **Row 14, AZ:** the conditions (signed in, internet) are in their own sentence, "Bunun üçün …" (for this).
- **Row 16:** "is open", not "is opened", because it also covers an app that is already open when the internet comes back. The last sentence names our servers, because "before then" could be read as "during the 30 days".
- **Length:** AZ row 8 has 47 characters against 30, on one line of Home: it must wrap, never be cut. AZ rows 6, 14 and 16 are long. **Malik:** please check these at 200% on 360 x 800, rows 14 and 16 once they are in the app.

## 4. Strings that most need the native reviewer

1. **Row 6, both:** after reading it once, can someone aged 65 say what the button does, and how to answer later?
2. **Row 13, both:** does the last sentence sound like a fact, or like advice to delete the app? Is it clear that it means the app on the phone, not the account?
3. **Row 5, both:** on this screen, is it clear that the button means "no"?
4. **Rows 2-4, AZ:** is "razı olub-olmadığınızı yenidən soruşacağıq" natural, or too heavy?
5. **Rows 2-4, JA:** is 「ご同意いただくまで」 polite without sounding as if we expect a yes?
6. **Row 11, AZ:** is "Balınız yenidən açılanda" natural for a score that comes back after a pause?
7. **Row 8, AZ:** is there a shorter natural way to say it? (See also batch 18, question 3.)
8. **Row 1, JA:** 「お住まいの国」 is the country you live in. If you change it in batch 18 row 1, change it here and in row 3 too.
9. **Row 14, both:** after reading it once, which phone would you delete the app from? (It must be the one being given away.)
10. **Row 14, AZ:** is "hesabınıza daxil olmuş olmalısınız" natural, or is there a simpler way to say "you must be signed in"?
11. **Row 14, JA:** are there too many short clauses before 「削除されます」? Would two sentences be easier to read?
12. **Row 16, both:** when is information added on another phone deleted too? (Only if it is added before the deletion from our servers, not during the 30 days after.)
13. **Row 16:** are AZ "Növbəti dəfə tətbiq bu telefonda açıq olanda" and JA 「ログインした状態でアプリが開いていて」 natural? Is it clear that the person must also be signed in and online? (AZ "hesabınıza daxil olmuş olmalısınız" is also in row 14: if you change it, change both.)
14. **Row 12, AZ:** the link stands directly under row 11. Is it clear that "Səbəbinə baxın" means the reason for the pause?

Rows 6, 13, 14 and 16 need you most.

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row marked **HW** or **LEGAL** that you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

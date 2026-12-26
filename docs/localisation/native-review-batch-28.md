# To-the-100: native review, batch 28 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (26 Dec 2026). **Don't send yet:** see section 1 |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 26 December 2026 |
| Strings | **11 rows**: row 11 is one word from Profile (1e-1); the others are one screen, "Help and contact" (step 1, 1f): 8 new keys and 2 texts used again from other screens |
| Status | Drafts. The 8 new keys are in `az.ts` / `ja.ts` with 1f (26 Dec). **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Read with | [step1-strings.md, section 11](step1-strings.md#11-help-and-contact-1f-batch-28): the same row numbers, with the reason for each choice |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | **Done 26 Dec:** AZ and JA of rows 1 to 5 have the same meaning as the signed English; approved, no changes ([rulings 5.12](../compliance/step1-rulings-2026-12-26.md#512-help-and-contact-terms-version-1f-26-dec)). How kind row 2 sounds is for the native reviewers (question 1) | Dr. Fatima | Sending |
| 2 | Add the texts to the app | Sulaman | Merging |
| 3 | The texts are merged, so each row here is the text in the app | Kataoka | Sending |
| 4 | Founder sends it, with batch 27 or after it | Founder | Answers |

Counsel may still ask for another name in rows 6 and 7. The review of the other rows doesn't wait for that.

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **Where it is.** A row in the Me tab opens this screen. From top to bottom: the title (row 1), the text (row 2), the row "Need help?", "Email us" with our address (row 9), "Copy address" (row 3), the privacy policy and the terms (rows 6 and 7), and the app version (row 8).
2. **"Need help?"** (AZ “Kömək lazımdır?”, JA 「困ったときは」) is the name of another screen, with phone numbers for people who are having a very hard time. Row 2 must use exactly that name, because the person looks for it right below the text.
3. **Row 2 is a kind request, not a warning.** It mustn't sound as if we don't want the person's email.
4. **Row 11 is from another screen, Profile.** The screen reader says it for the feet box: “Boy, fut”, 「身長、フィート」.

## 3. Rows

Flags: **HW** health wording (Dr. Fatima first). **LEN** check length at 200% text. **PZ** placeholder. **GL** glossary term. **LEGAL** counsel may change it. **A11Y** screen reader only.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `settings.help.title` | Help and contact | Kömək və əlaqə | Help and contact | ヘルプとお問い合わせ | Help and enquiries | No | LEN | 2 |
| 2 | `settings.help.beforeEmail` | If you email us, please leave out health details if you can. We can't give medical advice, and we may not read your email the same day. If you need help now, open Need help? | Bizə e-poçt göndərsəniz, mümkünsə, sağlamlığınızla bağlı təfərrüatları yazmayın. Tibbi məsləhət verə bilmirik, məktubunuz isə elə həmin gün oxunmaya bilər. Sizə indi kömək lazımdırsa, “Kömək lazımdır?” bölməsini açın. | If you send us an email, don't write details about your health, if possible. We can't give medical advice, and your message may not be read that same day. If you need help now, open the "Need help?" section. | メールでご連絡いただく場合は、健康に関する詳しい内容は、できるだけ書かないようお願いします。医療に関するアドバイスはできません。また、その日のうちにメールを読めないことがあります。今すぐ助けが必要な場合は、「困ったときは」を開いてください。 | If you contact us by email, we ask you not to write details about your health, as far as you can. We can't give medical advice. Also, we sometimes can't read an email the same day. If you need help right now, open "Need help?". | No | HW, LEN, GL G44 | 1 |
| 3 | `settings.help.copyAddress` | Copy address | Ünvanı kopyalayın | Copy the address | アドレスをコピー | Copy the (email) address | No | | 3 |
| 4 | `settings.help.addressCopied` | Address copied | Ünvan kopyalandı | The address was copied | アドレスをコピーしました | The address was copied | No | | 3 |
| 5 | `settings.help.noEmailApp` | No email app opened. You can copy the address. | E-poçt tətbiqi açılmadı. Ünvanı kopyalaya bilərsiniz. | The email app didn't open. You can copy the address. | メールアプリを開けませんでした。アドレスはコピーできます。 | The mail app couldn't be opened. You can copy the address. | No | | 2 |
| 6 | `settings.help.privacyPolicy` | Privacy policy | Məxfilik siyasəti | Privacy policy | プライバシーポリシー | Privacy policy | No (same words as [batch 2](native-review-batch-2.md) row 181) | LEGAL, LEN | 3 |
| 7 | `settings.help.terms` | Terms of use | İstifadə şərtləri | Terms of use | 利用規約 | Terms of use | No (same words as batch 2 row 180) | LEGAL | 3 |
| 8 | `settings.help.appVersion` | App version: {version} | Tətbiq versiyası: {version} | App version: {version} | アプリのバージョン：{version} | App version: {version} | No (same words on a test screen) | PZ | 3 |
| 9 | `me.privacy.deleteAccount.emailUs`, used again | Email us | Bizə e-poçtla yazın | Write to us by email | メールで連絡する | Contact by email | Yes | LEN | 3 |
| 10 | `help.chat.offline`, used again | Needs internet | İnternet lazımdır | Internet is needed | インターネット接続が必要です | An internet connection is needed | Yes | | 3 |
| 11 | `settings.units.ftA11y` | feet | fut | foot, feet | フィート | feet | No | A11Y | 3 |

## 4. Questions for the native reviewer

1. **Row 2, both:** does it sound like a kind request? Would someone still feel welcome to write to us?
2. **Row 2, AZ:** is "oxunmaya bilər" clearly "it's possible that nobody reads it that day", and not "we choose not to read it"?
3. **Row 2, JA:** right next to each other, are 「今すぐ助けが必要な場合は」 and 「困ったときは」 clear, the second one being the name of a screen?
4. **Row 1, both:** the Me tab has “Kömək lazımdır?” / 「困ったときは」 near the top, for a very hard moment, and “Kömək və əlaqə” / 「ヘルプとお問い合わせ」 near the end, for questions about the app. Reading only the names, would you know which one to open? If not, what would you call row 1?
5. **Rows 3 to 5, AZ:** is "ünvan" clear for an email address, when the address is right above it?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change. If you change row 9 or 10, the other screens that use it change too.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

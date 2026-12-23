# To-the-100: native review, batch 20 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.2 (23 Dec 2026, RF-154, plus two rows from batch 11). **Ready to send, all 10 rows; Dr. Fatima checked the AZ and JA on 23 Dec, one AZ change (row 3)** |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 23 December 2026 |
| Strings | **10 rows.** Rows 1-8: connecting Apple Health or Health Connect after setup (RF-154). Rows 9-10: the name of the AI reading setting, and the line about it when health information is turned off, **moved here from [batch 11](native-review-batch-11.md) rows 9 and 11** |
| English | Rows 1-8: signed by Dr. Fatima, 23 Dec 2026 ([permissions 7.1](../design/permissions.md#71-connecting-after-setup-rf-154)). Rows 9-10: Dr. Fatima's English on #302, 12 Dec 2026 |
| Status | Rows 1-8: texts in permissions 7.1, part 7; not in the app yet, Sulaman adds the keys with RF-154. Rows 9-10: in `az.ts` / `ja.ts`, same text. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Replaces | Rows 6-8 replace [batch 2](native-review-batch-2.md#73-health-connect-states) rows 249-251 |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | AZ/JA check of rows 1-8: **done 23 Dec.** Approved in both languages, with one change: row 3 AZ starts with "Sonra", not "Bundan sonra", which can also mean "from now on", as if the phone may keep asking | Dr. Fatima | Sending |
| 1a | AZ/JA check of rows 9-10 (batch 11 rows 9 and 11): **done 23 Dec.** Approved, no changes | Dr. Fatima | Sending |
| 2 | Founder sends the batch by Mon 28 Dec, with the other ready batches | Founder | Answers |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **Where it shows.** Someone said no to health information in setup and agrees later. They then see one page with rows 1-3 and two buttons already in the app: "Connect Apple Health" or "Connect to Health Connect", and "Not now".
2. **Row 4 comes after the tap, and must not say that the connection worked.** iPhone doesn't tell the app what the person allowed.
3. **Rows 6-8 are Android only,** after the person has refused twice. They should sound helpful, never like blame.
4. **`{healthApp}`** is filled in with Apple Health or Health Connect in AZ, and 「ヘルスケア」 or 「ヘルスコネクト」 in JA. Please read rows 2 and 4 with both names. In AZ the name never takes an ending; "tətbiq" takes it.
5. **Rows 9-10 are about a different setting.** An AI service can read meal photos, lab reports and the text of what someone says or types. Row 9 is the name of that setting in Me, Privacy and data, with "On" or "Off" beside it. Row 10 shows when someone turns off health information: it tells them this setting turns off too. Both use the same name, so if you change one, change the other.

## 3. Rows

Flags: **HW** Dr. Fatima checks what the line promises; **LEN** check length at 200% text; **LIC** names of Apple and Google products; **LEGAL** privacy wording.

| # | Key | English (signed) | AZ | AZ back-translation | JA | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 1 | `me.connectHealth.title` | Bring in your steps and sleep | Addım və yuxu məlumatlarınızı qoşun | Connect your step and sleep data | 歩数と睡眠のデータを取り込む | Bring in step and sleep data | LEN | 1 |
| 2 | `me.connectHealth.body` | The app reads your steps and sleep from {healthApp} for your score and suggestions. It never changes anything there. | Bu tətbiq balınızı hesablamaq və sizə təkliflər hazırlamaq üçün {healthApp} tətbiqindən addım və yuxu məlumatlarınızı oxuyur. Orada heç vaxt heç nə dəyişdirmir. | This app reads your step and sleep data from the {healthApp} app to work out your score and prepare suggestions for you. It never changes anything there. | スコアと提案をつくるために、{healthApp}から歩数と睡眠のデータを読み込みます。{healthApp}のデータを変更することはありません。 | To make your score and suggestions, it reads step and sleep data from {healthApp}. It never changes the data in {healthApp}. | HW, LIC | 1 |
| 3 | `me.connectHealth.next` | Next, your phone may ask what you want to share. | Sonra telefonunuz nəyi paylaşmaq istədiyinizi soruşa bilər. | Then your phone may ask what you want to share. | このあと、共有するデータを選ぶ画面がスマートフォンに表示されることがあります。 | After this, a screen for choosing the data to share may appear on your smartphone. | HW | 2 |
| 4 | `me.connectHealth.connected` | Steps and sleep will show on Home once {healthApp} shares them. If nothing shows up, open {healthApp} and check that To-the-100 is allowed. | {healthApp} tətbiqi addım və yuxu məlumatlarınızı paylaşandan sonra onlar Ana səhifədə görünəcək. Heç nə görünməsə, {healthApp} tətbiqini açın və To-the-100 tətbiqinə icazə verildiyini yoxlayın. | After the {healthApp} app shares your step and sleep data, it will show on Home. If nothing shows, open the {healthApp} app and check that the To-the-100 app has been given permission. | {healthApp}から歩数と睡眠のデータが共有されると、ホームに表示されます。何も表示されない場合は、{healthApp}を開いて、To-the-100が許可されているか確認してください。 | When step and sleep data is shared from {healthApp}, it is shown on Home. If nothing is shown, open {healthApp} and check whether To-the-100 is allowed. | HW, LIC, LEN | 1 |
| 5 | `me.privacy.connectHealthHelper` | Brings in your steps and sleep. | Addım və yuxu məlumatlarınızı tətbiqə qoşur. | Connects your step and sleep data to the app. | 歩数と睡眠のデータを取り込みます。 | Brings in step and sleep data. | LEN | 2 |
| 6 | `permissions.hc.cancelledTwiceTitle` | Turn on access in Health Connect | Health Connect tətbiqində icazəni açın | Turn on permission in the Health Connect app | ヘルスコネクトでアクセスを許可する | Allow access in Health Connect | HW, LIC | 1 |
| 7 | `permissions.hc.cancelledTwiceBody` | To bring in your steps and sleep, open Health Connect and allow To-the-100. | Addım və yuxu məlumatlarınızı qoşmaq üçün Health Connect tətbiqini açın və To-the-100 tətbiqinə icazə verin. | To connect your step and sleep data, open the Health Connect app and give the To-the-100 app permission. | 歩数と睡眠のデータを取り込むには、ヘルスコネクトを開いて、To-the-100を許可してください。 | To bring in step and sleep data, open Health Connect and allow To-the-100. | HW, LIC | 2 |
| 8 | `permissions.hc.open` | Open Health Connect | Health Connect tətbiqini açın | Open the Health Connect app | ヘルスコネクトを開く | Open Health Connect | LIC, LEN | 3 |
| 9 (from batch 11, row 9) | `me.privacy.aiReading` | AI reading of photos and text | Şəkil və mətnin süni intellektlə oxunması | Reading of photos and text by artificial intelligence | AIによる写真・テキストの読み取り | Reading of photos and text by AI | LEGAL, LEN | 2 |
| 10 (from batch 11, row 11) | `me.privacy.healthOff.aiLine` | AI reading of photos and text will turn off too. | Şəkil və mətnin süni intellektlə oxunması da söndürüləcək. | Reading of photos and text by artificial intelligence will also be turned off. | AIによる写真・テキストの読み取りもオフになります。 | AI reading of photos and text will also turn off. | LEGAL | 2 |

Notes:
- **Rows 1, 5, 7, AZ "qoşmaq" (connect):** "əlavə etmək" (add) is the app's word for typing something in by hand, so it would mislead here.
- **Row 2:** "for your score and suggestions" uses the words of the setup screen (`onboarding.consent.pointUse`).
- **Row 3, AZ:** not "növbəti addımda" (in the next step), because "addım" is also the word for the steps you walk; not "bundan sonra" (Dr. Fatima, section 1).
- **Rows 6-7, changed from batch 2:** JA row 6 now says 「許可する」 (allow), like row 7 and the rest of the app; it said 「オンにする」 (turn on). AZ row 7 is reworded to use the verb of row 1, and JA row 7 adds 「のデータ」. AZ row 6 and both texts of row 8 are unchanged.
- **Length:** AZ row 5 has 44 characters against 31, and AZ row 8 has 29 against 19. Both must wrap, never be cut off. In AZ row 1, "məlumatlarınızı" is one 15-letter word that could break in the middle at 200%. AZ row 9 has 41 characters against 29, beside "On" or "Off": it must wrap too.

## 4. Strings that most need the native reviewer

1. **Row 4, both (from Dr. Fatima):** do "To-the-100 tətbiqinə icazə verildiyini yoxlayın" and 「To-the-100が許可されているか確認してください」 clearly mean the permission inside the health app, not somewhere else in the phone's settings? If not, what would make it clear?
2. **Row 3, AZ (from Dr. Fatima):** does "Sonra" sound natural at the start of this line?
3. **Row 4, both:** does any part sound as if the connection has already worked?
4. **Rows 1 and 5, AZ:** is "məlumatlarınızı qoşun" clear to someone aged 65, or is there a more everyday way to say "bring in"?
5. **Row 6, AZ:** is "icazəni açın" natural, or is "icazə verin" better?
6. **Row 1, JA:** does 「取り込む」 work as a page title, or is 「取り込みましょう」 warmer?
7. **Rows 2 and 4, JA:** do they read naturally with both 「ヘルスケア」 and 「ヘルスコネクト」?
8. **Rows 9 and 10, both (from batch 11):** the setting is named "photos and text" (AZ "Şəkil və mətnin …", JA 「写真・テキストの…」). Does "text" make sense to someone who logs by speaking? JA: is 「テキスト」 natural for older users, or is 「文字」 clearer?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

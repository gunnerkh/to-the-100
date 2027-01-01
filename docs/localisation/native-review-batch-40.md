# To-the-100: native review, batch 40 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (1 Jan 2027). **Don't send yet:** the texts have to be merged first |
| Owner | Seima (localisation). Health and legal wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 1 January 2027 |
| Strings | **3 rows:** the lines under weight and waist on the Body page (RF-296), and one line in "Delete my health information" (RF-299) |
| Status | The rows are in `az.ts` / `ja.ts` as drafts. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Read with | [Area detail 9.8](../design/pillar-detail.md#98-body-body-6). [String inventory](string-inventory.md) rows 486, 486a and 591a |

## 1. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies. New here:

1. **Rows 1 and 2** stand under "Weight and height" or "Waist". They only say which number counts and since when. They never say whether the number is good.
2. **Row 1** is for a number the person typed. **Row 2** never says "added", because the weight came from another health app, or from the first setup.
3. `{value}` is a number with its unit, `{date}` a day and month. The year stands there only when it isn't this year.
4. **Row 3** is an item in the list "What stays", before someone deletes their health information. It means the app's settings and the reminders the person set up. No full stop.

## 2. Rows

Flags: **HW** health wording. **LEGAL** waits for counsel too. **PZ** placeholder order. **LEN** check length at 200% text.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pillar.body.bmi.status` | {value} · added {date} | {value} · əlavə olunub: {date} | {value} · added: {date} | {value}・{date}に追加 | {value}, added on {date} | "72 kq · əlavə olunub: 15 noyabr" / 「72 kg・11月15日に追加」 | HW, PZ, LEN | 3 |
| 2 | `pillar.body.bmi.statusWith` | {value} · {detail} | {value} · {detail} | {value} · {detail} | {value}・{detail} | {value}, {detail} | "73,1 kq · 1 dekabr", "75 kq · Başlanğıcda əlavə olunub" / 「73.1 kg・12月1日」, 「75 kg・はじめの設定で入力」 | HW, PZ, LEN | 3 |
| 3 | `me.privacy.deleteHealth.kept.settingsNoBuddies` | Your settings and reminders | Ayarlarınız və xatırlatmalarınız | Your settings and your reminders | 設定とお知らせ | Settings and reminders | List item under "What stays" | LEGAL | 3 |

## 3. Questions for the native reviewer

1. **AZ, row 1:** is the colon after the dot natural ("72 kq · əlavə olunub: 15 noyabr")?
2. **JA, rows 1 and 2:** is 「・」 clear between the number and the date?
3. **JA, row 3:** next to 「設定」, is it clear that 「お知らせ」 means the person's own reminders?

## 4. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

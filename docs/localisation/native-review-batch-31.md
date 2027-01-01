# To-the-100: native review, batch 31 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (27 Dec 2026). **Don't send yet:** see section 1 |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 1 January 2027 |
| Strings | **70 rows**: the page "How Hale uses your health data" (69 rows, step 2, 2j), and one line about an area that doesn't count right now (row 66) |
| Status | The page: drafts, not in the app yet; meaning approved by Dr. Fatima, rows 20, 24 and 43 to 45 (new on 1 Jan 2027) included. Row 66: its English, AZ and JA are written for the app. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Replaces | Batch 2 rows 255 to 272 |

**Batches 29 and 30** are on another branch.

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | **Done.** 27 Dec: the AZ and JA of the page have the same meaning as the signed English. Rows 25 (AZ) and 50 were changed first. Row 2 AZ was changed after the check and approved the same day. Rows 9, 14, 47b, 47c and 49, new on 28 Dec because the English changed, were approved on 28 Dec. Rows 23 and 24, new on 31 Dec because the English changed, were approved on 31 Dec. Row 24, new again on 1 Jan 2027 because the English changed, was approved on 1 Jan 2027. Row 20, changed on 1 Jan 2027 because the English changed, was approved on 1 Jan 2027, its new sentence about a wrong date included (RF-286). Rows 43 and 44, new on 1 Jan 2027 because the English changed (RF-289), were approved on 1 Jan 2027. The last sentence of rows 20, 43, 44 and 45, new again on 1 Jan 2027 because the English changed (signed for team builds), was approved on 1 Jan 2027: it says what works while health information is on or off. Rows 46 and 47: only the English changed on 1 Jan 2027 ("Your health information" instead of "It"); AZ and JA already said so | Dr. Fatima | Sending |
| 2 | The page is built and merged, so each row is the text in the app | Sulaman, then Kataoka | Sending |
| 3 | Row 8: the word Health Connect itself shows for "Exercise", on a real phone in each language | Malik or Sulaman | Row 8 |
| 4 | Founder sends it, **together with** [the page's text file](step2-health-connect-page-strings.md) | Founder | Answers |

**Counsel** may change any row of the page. This doesn't hold up sending, but a **native legal reader** must check the page before anyone outside the team sees it.

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **What the page is:** Android's Health Connect opens it when someone taps the link to our privacy policy. It says what we read, where we keep it, who can see it and how to delete it.
2. **It is put together from single lines.** Some lines are missing in some versions of the app, so each line must also make sense without its neighbours. The exceptions are in section 6.6, point 6, of the text file.
3. **Promises must stay exactly as strict:** "never", "only", "at most 31 days", "within 30 days". Don't make them softer or stronger.
4. Words in { } are filled in by the app; no ending may be attached to them. Words between ** ** are bold.
5. Names of settings are the words in the app. If you'd change one, tell us, but use the same word here.

## 3. The page: rows 1 to 65, with 14b, 47b, 47c and 52b

**The texts are in [step2-health-connect-page-strings.md](step2-health-connect-page-strings.md): English in section 2, AZ and JA with back-translations in section 6, with the same row numbers.** They are in one place only, so a correction never has to be made twice.

**Read these first (Dr. Fatima's list):**
- **Azerbaijani:** 7, 25, 36, 37 and 50
- **Japanese:** 37, 47b and 50

**Then, in both languages:** 11 to 14b, 20, 30, 32, 34, 35, 40, 41, 43 to 45, 47 to 47c, 49, 52 and 52b.

## 4. Row 66

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | Where it shows | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 66 | `scoreInfo.change.pausedHealthNumbers` | Not counted in your score right now: {area}. | {area} sahəsi hazırda balınıza hesablanmır. | The {area} area is not counted towards your score right now. | {area}は、今はスコアに入っていません。 | {area} is not in the score right now. | "What changed" in How your score works, and Why my score moved. Only for the area "Health numbers" (Sağlamlıq göstəriciləri, 健康の数値) | HW, PZ, LEN | 2 |

It is the first sentence of `scoreInfo.change.paused`, whose AZ and JA Dr. Fatima checked on 19 December. If you change one, change both.

## 5. Questions for the native reviewer

1. **Whole page, both:** does it read like a person explaining, and not like a contract? Which line would someone of 75 not understand?
2. **Rows 34 to 37, both:** are the promises as strong as in English?
3. **Row 37, AZ:** is "aydın razılığınız" right for "clear permission", or would "açıq-aydın razılığınız" be better?
4. **Row 32, both:** is "şəxsi məlumatları alıb-satan şirkətlər" / 「個人データを売買する業者」 clear for "data brokers"?
5. **Rows 47b and 47c, both:** is it clear what happens on this phone, on our servers and on the other phones?
6. **Rows 10, 22 and 50, JA:** is 「承認」 natural for accepting a height, or is there a simpler word?
7. **Row 56, both:** "nüsxə" / 「控え」 is the app's word for the copy a person keeps. Is it clear?
8. **Row 66, both:** does it sound neutral, and not like something is wrong?
9. **Row 7, AZ:** does "nə vaxt yatdığınız" mean when the person was asleep, and not when they went to bed?
10. **Row 25, AZ:** is it clear that the company may use the data only to run our servers?
11. **Row 36, AZ:** is it clear that "iş barədə" means jobs?
12. **Row 50, both:** is it clear that an older height can still be read after deleting, and is saved only if the person accepts it?
13. **Row 2, AZ:** is "məlumatlarınız … istifadə olunur" fine in a title, or does it have to be "məlumatlarınızdan … istifadə olunur"? The shorter word lets the title grow with large text.
14. **Row 20, both, the new sentence about the date** ("With the date, we also save whether it seemed to be wrong."): AZ "Tarixlə yanaşı, bu tarixin səhv görünüb-görünmədiyini də yadda saxlayırıq." / JA 「日付とあわせて、その日付が正しくないと思われたかどうかも保存します。」. Is it clear that the phone's date may have been wrong, and not that the person did something wrong? It must stay "seemed", not "was".
15. **Rows 43 and 44, both:** does "adətən" / 「通常」 (usually) sound like plain information, and not like an excuse? Is it clear that the person can delete the weight or the reading in the app without waiting for our copy to go by itself, but only while health information is on?
16. **Rows 20 and 43 to 45, both:** is it clear that "sağlamlıq məlumatlarınızdan istifadə" / 「健康情報の利用」 being on or off means the setting named in row 41? Is it clear that deleting one weight or reading needs it on, and deleting all health information (row 45) doesn't?

## 6. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

# To-the-100: native review, batch 12 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.2 (14 Dec 2026, RF-14). **Dr. Fatima checked AZ/JA 14 Dec ([#325](https://github.com/gunnerkh/to-the-100/pull/325#issuecomment-7675949285)): approved as drafted, JA 「相談してください」. Ready to send** |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 14 December 2026 |
| Strings | **1 row:** the alcohol safety note `focusDetail.alcoholCaution` (focus detail and Alcohol area detail) |
| English | **Signed with changes by Dr. Fatima, 12 Dec 2026** ([rulings 5.5](../compliance/self-harm-sheet-rulings-2026-12-04.md#55-sign-off-the-alcohol-safety-note-english-d4-english-rf-14-12-dec-2026)). The physician advisor still has to confirm it (advisor brief D4) before beta; if the physician changes the English, this row is redone. `en.ts` still shows the old English until Sulaman's change lands (rulings 5.5 condition 3) |
| Status | In `az.ts` / `ja.ts` as drafts, marked "HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW". **Health wording checked 14 Dec; waiting for the native reviewers.** **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Related | [Batch 9](native-review-batch-9.md) row 1 (the old draft; now points here), [glossary](../process/glossary.md) G16, G61, [compliance 2.3 and 6.4](../compliance/compliance.md), [focus detail](../design/focus-detail.md) C2, [review findings](../process/review-findings-2026-12-05.md) RF-14, RF-58 |

This is one short line that a small group of people see: those who have logged drinks on 6 or 7 of the last 7 days (or answered "Yes" to the heavy-day question) and have "An alcohol-free day" as their weekly focus, and the same group in Alcohol area detail. It is a safety note, so it goes first and on its own. Batch 9 row 1 held its place; it moved here so it can go out as soon as Dr. Fatima has checked it, without waiting for the rest of batch 9.

---

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | AZ/JA check of row 1 with the back-translations below (approve or change, in writing) | Dr. Fatima | Sending |
| 2 | `en.ts` takes the signed English, and the two full-text tests change (`focusDetail.test.tsx`, `areaDetailScreen.test.tsx`) | Sulaman | The English in the app matching this row |
| 3 | Founder sends the batch (it can go with batch 10 or 11) | Founder | Answers |
| 4 | If the physician advisor changes the English (D4), Dr. Fatima signs it again and Seima redoes this row | Physician advisor, Dr. Fatima, Seima | Keeping the row current |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **What the line must keep.** Both actions ("stopping" **and** "cutting down"), the word "suddenly", and "even for a day" (one day off already counts). It tells the person what to do; it never says what might happen to them.
2. **What it must never say.** Nothing about the person: no "heavy drinker", "dependent", "addiction", "withdrawal", "danger". No "must" or "should". In Japanese, no 断酒 and no treatment word (治療, 離脱). It is plain grey text, not a warning.
3. **Glossary.** Alcohol is AZ "spirtli içki", JA 「お酒」 (G16), never "alkoqol" or 「アルコール」. "A doctor" is AZ "həkim", JA 「医師」 (G61). The English says "a doctor", not "your doctor": not everyone has their own doctor.

## 3. Row

| # | Key | English (signed 12 Dec) | AZ (draft, applied) | AZ back-translation | JA (draft, applied) | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 1 | `focusDetail.alcoholCaution` | If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day. | Hər gün spirtli içki içirsinizsə, içməyi birdən-birə, hətta bir günlüyə də olsa, dayandırmazdan və ya azaltmazdan əvvəl həkimlə danışın. | If you drink alcoholic drinks every day, talk to a doctor before you stop or cut down drinking suddenly, even if only for one day. | 毎日お酒を飲んでいる場合は、1日だけでも急にやめたり減らしたりする前に、医師に相談してください。 | If you are drinking alcohol every day, talk to (consult) a doctor before you suddenly stop or cut down, even for just one day. | HW, NR, GL G16, G61, LEN | 1 |

Notes for Dr. Fatima:
- **AZ.** "birdən-birə" (suddenly) and "hətta bir günlüyə də olsa" (even if only for one day) sit next to the two verbs on purpose, so "one day" can't be read as "talk to a doctor for one day". "içməyi … dayandırmaq / azaltmaq" = stop / cut down drinking. "Spirtli içki içmək" is the everyday phrase (G16). The old draft's "alkoqol", "tamamilə buraxmaq" (colloquial "drop completely") and "əczaçı" (pharmacist) are gone.
- **JA.** 「急にやめたり減らしたりする」 keeps both actions and "suddenly"; 「1日だけでも」 says one day counts. 「お酒を飲んでいる場合は」 is about the drinking, not the person (not 「飲酒習慣のある方」). 「医師に相談してください」 rather than G61's softer 「相談してみてください」: this is a safety step, and 「〜てみて」 can sound optional. Tell me if you prefer the G61 form.
- **Nothing is added** beyond the English: no reason, no risk, no time frame.

Length: EN 98 characters, AZ 136 (+39%), JA 47. As plain secondary text it wraps to about 4 lines in AZ at 200% text on a 360-wide phone; it must wrap, never truncate (Malik: focus detail and Alcohol area detail, AZ, 200%).

## 4. Strings that most need the native reviewer

1. **AZ:** whether "içməyi birdən-birə, hətta bir günlüyə də olsa, dayandırmazdan və ya azaltmazdan əvvəl" reads easily in one go for someone over 60, or whether two sentences are clearer ("… əvvəl həkimlə danışın. Bu, bir günlük fasiləyə də aiddir."). Any change needs an English back-translation for Dr. Fatima.
2. **JA:** whether 「1日だけでも急にやめたり減らしたりする前に」 is natural, and whether 「相談してください」 or 「相談してみてください」 fits a safety note.

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every change: this row is **HW**.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

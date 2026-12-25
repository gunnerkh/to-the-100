# To-the-100: native review, batch 26 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (25 Dec 2026). **Don't send yet:** see section 1 |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 25 December 2026 |
| Strings | **3 rows:** the list of past weeks on Progress: a week without a score (read aloud by the screen reader), the heading, and a loading error |
| Status | Draft, not in `az.ts` / `ja.ts` yet. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | Row 1: **done 25 Dec,** AZ and JA meaning confirmed, no changes. Rows 2 and 3: check the AZ and JA meaning. The English of all 3 rows is signed (25 Dec) | Dr. Fatima | Sending |
| 2 | Add the texts to the app | Sulaman | Merging |
| 3 | The text is merged, so the row here is the text in the app | Kataoka | Sending |
| 4 | Founder sends it, after the 14 files of Monday 28 December. It can go together with batches 22 to 25 | Founder | Answers |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **Where it is.** The Progress tab has a list of past weeks. Each row shows the week's dates and its score. When a week has no score, the screen shows "—".
2. **Row 1 is only heard, never seen.** The screen reader (for people who can't see the screen well) says this text right after the dates, in place of "—".
3. **Row 1 is a neutral fact.** It gives no reason and no blame, and must not suggest that the person missed or forgot something.
4. **Row 2 is the heading of the list,** at most about 30 characters. The list also holds weeks without a weekly review, so it must not say "review" (AZ "icmal", JA 「ふりかえり」).
5. **Row 3** shows when the list can't load, above the button "Try again" (AZ “Yenidən cəhd edin”, JA 「もう一度試す」).

## 3. Rows

Flags: **A11Y** screen reader text only, so length doesn't matter. **LEN** check length at 200% text.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `progress.past.noScore` | No score for that week | Həmin həftə üçün bal yoxdur | There is no score for that week | この週のスコアはありません | There is no score for this week (the week just read out) | No | A11Y | 2 |
| 2 | `progress.past.title` | Past weeks | Əvvəlki həftələr | Previous weeks | これまでの週 | The weeks so far | No | LEN | 2 |
| 3 | `progress.past.loadError` | Couldn't load your past weeks. | Əvvəlki həftələri yükləmək mümkün olmadı. | It wasn't possible to load the previous weeks. | これまでの週を読み込めませんでした。 | The weeks so far couldn't be loaded. | No | LEN | 2 |

## 4. Questions for the native reviewer

1. **Row 1, both:** heard right after the dates, does it sound neutral, with no hint of blame?
2. **Row 1, AZ:** could "bal yoxdur" be heard as "zero points"? It should mean that no score was worked out for that week.
3. **Row 1, JA:** is 「この週」 clearly the week just read out, and not the current week (「今週」)?
4. **Rows 2 and 3, JA:** is 「これまでの週」 natural as a heading for a list of past weeks? If not, what would you write?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

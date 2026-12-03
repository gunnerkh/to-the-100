# To-the-100: native review, batch 7 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 1 |
| Owner | Seima (localisation). Health wording also goes to Dr. Fatima; English questions to Halimat; locale-file fixes to Seima and test changes to Sulaman |
| Last updated | 3 December 2026 |
| Strings | **5 rows** (section 3): the Need help country picker and the "Another country" line (PR #171, decision 63), inventory rows 670-674, all in the app's locale files. **Plus section 6:** the 9 Delete my account drafts carried over from [batch 6 section 9](native-review-batch-6.md#9-next-delete-my-account-new-states-drafts-en-signed-off-3-dec) with questions N1-N4, unchanged |
| Status | Rows 1-5 are `seima-reviewed` at most. **Nothing is native-approved.** |
| Related | [Batch 1](native-review-batch-1.md) (reviewer brief), [batch 3 section 9](native-review-batch-3.md#9-need-help-four-new-lines) (earlier Need help lines), [batch 6](native-review-batch-6.md), [glossary](../process/glossary.md) G44, G93, G109, [string inventory](string-inventory.md) rows 670-674, [need-help 3.1, 7.1 and 11](../design/need-help.md), [compliance 2.3](../compliance/compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads) |

This is the seventh set of strings for our two native reviewers. It is short, and it is on the **Need help** screen, so it matters more than its size suggests.

The person can now choose which country's help the screen shows, and the app remembers it: a country, "Another country", or "Use my phone's region" (go back to automatic). When "Another country" is saved, the screen shows general help (call your local emergency number, 112 in many countries, and a link to a helpline directory) with one line on top saying why.

The English is final: Halimat wrote it and Dr. Fatima approved the line in row 5. The Azerbaijani and Japanese are mine (Seima, an AI language reviewer). **A native speaker has to check all of it before anything ships to users.**

---

## 1. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary, no suffix on placeholders, how to send comments back). New in this batch:

1. **Someone may read these lines in a very hard moment,** or while helping a parent in another country. They must be calm and plain, with no blame and nothing that sounds like an error.
2. **Row 5 is a fact, not a warning.** It says what the person chose and what the page shows. It must never sound like "your country isn't supported", "not available" or "sorry". No AZ "xəta", "dəstəklənmir", "təəssüf"; no JA 「エラー」「対応していません」「申し訳」.
3. **Rows 3-5 are health wording (HW).** Give an **English back-translation** for every change you suggest, for Dr. Fatima.
4. **Where to see it:** Me → "Kömək lazımdır?" / 「困ったときは」 → "Ölkəni dəyişin" / 「国を変更する」. Choose "Başqa ölkə" / 「その他の国」, close the screen and open it again: row 5 shows at the top.

### 1.1 Specific questions in this batch

| Q | Rows | Language | Question |
|---|---|---|---|
| Q1 | 3, 4 | AZ | **"region ayarı".** "Telefonun region ayarından istifadə edin" ("Use the phone's region setting"). (a) Open your phone's settings in Azerbaijani: what does it call this setting ("Region", "Bölgə", something else)? The label should use the same word, so people recognise it. (b) Is "region ayarından istifadə edin" natural, or is "Telefondakı regionu seçin" / "Telefonun regionuna qayıdın" clearer? (c) "Telefonun" or "Telefonunuzun" (your phone's)? The English says "my phone's"; AZ options are in the Siz imperative, so "my" doesn't fit. |
| Q2 | 3, 4 | JA | 「スマートフォンの地域設定を使う」: (a) does your phone call it 「地域」 (iPhone: 「言語と地域」)? (b) Would 「端末の地域設定を使う」 or 「スマホの地域設定を使う」 be more natural for someone of 65? (c) The country name sits in full-width brackets: 「スマートフォンの地域設定を使う（日本）」. Clear? |
| Q3 | 5 | AZ | "Başqa ölkə seçdiyiniz üçün bu səhifədə ümumi kömək göstərilir." (a) Calm and plain, no blame? (b) Does "ümumi kömək" (general help) make sense, or would "ümumi məlumat" (general information) or "ümumi kömək yolları" (general ways to get help) be clearer? (c) The picker row is "Başqa ölkə"; I didn't quote it (the quote-mark question G109 is still open). Fine without quotes? |
| Q4 | 5 | JA | 「「その他の国」を選んだので、このページでは一般的な案内を表示しています。」 (a) ので (softer) or ため (more formal)? (b) 「一般的な案内」 or 「一般的な相談先」? The page shows the emergency number and a directory link, not helplines, so I chose 案内. (c) 「選んだ」 or 「選択した」 / 「選ばれた」? |

---

## 2. How to read the tables

As [batch 6 section 2](native-review-batch-6.md#2-how-to-read-the-tables). Flags: HW = health wording (Dr. Fatima), GL = glossary term, LEN = length risk, PZ = placeholder. Length = characters EN / AZ / JA, approximate. Pri: 1 = check first.

---

## 3. Need help: choosing the country

The list opens after "Change country". "Use my phone's region" is first, the countries in the middle, "Another country" last. **Option labels have no full stop** in any language.

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `help.country.title` | Choose a country | Ölkə seçin | 国を選ぶ | AZ Siz imperative. JA plain form as a heading, like 「信頼できる人と話す」 | — | Heading of the country list | 16 / 10 / 5 | — | 3 |
| 2 | `help.country.other` | Another country | Başqa ölkə | その他の国 | JA 「その他の国」, as in country pickers in Japanese forms; row 5 quotes it | — | Last option. Saved, and shown on every open until changed | 15 / 10 / 5 | HW | 2 |
| 3 | `help.country.useRegion` | Use my phone's region ({country}) | Telefonun region ayarından istifadə edin ({country}) | スマートフォンの地域設定を使う（{country}） | **Q1, Q2.** `{country}` is a country name in the app language (for example "Azərbaycan", 「日本」); inside brackets, so no AZ suffix is needed | — | First option; also a link under the directory button while "Another country" is saved | 33 / 52 (+58%) / 17 + name. AZ wraps to 2 lines at default text on a 360-wide phone and to 3 at 200%; it must wrap, never cut | HW, PZ, LEN | 1 |
| 4 | `help.country.useRegionUnknown` | Use my phone's region | Telefonun region ayarından istifadə edin | スマートフォンの地域設定を使う | **Q1, Q2.** Same as row 3 without the brackets: used when the phone has no region, so there are never empty brackets. Change rows 3 and 4 together | — | As row 3 | 21 / 40 (+90%) / 15 | HW, LEN | 1 |
| 5 | `help.country.otherShowing` | You chose another country, so this page shows general help. | Başqa ölkə seçdiyiniz üçün bu səhifədə ümumi kömək göstərilir. | 「その他の国」を選んだので、このページでは一般的な案内を表示しています。 | **Q3, Q4.** **New English** (was "Showing help for another country."; Sulaman's earlier drafts followed that). Fact first, then what shows. Back-translations: AZ "Because you chose another country, general help is shown on this page."; JA "Because you chose 'Another country', this page shows general guidance." | — | Top of the screen while "Another country" is saved, every open, manual or automatic. Not shown when the app falls back by itself | 60 / 63 / 36. AZ up to 3 lines at 200% | HW, LEN | 1 |

---

## 4. Rows that depend on each other

| If a reviewer changes… | …then also change | Why |
|---|---|---|
| Row 3 | Row 4 (same words, no brackets) | The two must match letter for letter apart from the brackets |
| Row 2 (JA) | Row 5 (JA quotes it) | The quoted name must match the button |
| AZ "region" word (Q1) | Rows 3 and 4 | One word for one thing |

---

## 5. For the team

- **Malik:** screenshot rows 3, 4 and 5 at 200% on 360 × 800 in AZ and JA (test T14 b and c). Row 5 and the two links must sit under the directory button without scrolling at default text.
- **Sulaman:** `apps/mobile/src/needHelp.test.tsx` line 387 still matches the old English (`/Showing help for another country\./`); it needs the new text. I haven't edited tests.
- **Dr. Fatima:** rows 3-5 are HW; any reviewer change comes to you with a back-translation.
- **Glossary:** proposed **G111** "Use my phone's region" = AZ "Telefonun region ayarından istifadə edin", JA 「スマートフォンの地域設定を使う」 (avoid AZ "yer", "məkan" (location), JA 「現在地」 (GPS location)). I'll add it as `proposed` in the next glossary update; the AZ word waits for Q1.

### 5.1 Strings that most need the native reviewer

1. **Row 5**, both languages: calm fact, never an error (Q3, Q4).
2. **Rows 3-4**, AZ: "region ayarı" against the phone's own settings word (Q1).
3. **Rows 3-4**, JA: スマートフォン / スマホ / 端末 for older users (Q2).

---

## 6. Carried over: Delete my account, new states

The nine rows N-1 to N-9 and questions N1-N4 in [batch 6 section 9](native-review-batch-6.md#9-next-delete-my-account-new-states-drafts-en-signed-off-3-dec) belong to this batch. Review them there; they are unchanged. They are still drafts, not in `az.ts` or `ja.ts`.

---

## 7. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments): one line per row you want to comment on. Rows you don't list count as `OK`. Write `OK`, `→ new text` with a reason, or `?` with a question. Answer Q1-Q4 (and N1-N4) by number. Give an English back-translation for every **HW** row you change.

| # or Q | AZ native | AZ back-translation (HW rows) | JA native | JA back-translation (HW rows) |
|---|---|---|---|---|
| | | | | |

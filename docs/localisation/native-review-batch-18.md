# To-the-100: native review, batch 18 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (22 Dec 2026, RF-130 "Your country"). **Applied as drafts. Dr. Fatima checked the AZ and JA on 22 Dec, no changes. Waiting for native review** |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 22 December 2026 |
| Strings | **13 rows:** Me → Privacy and data → "Your country", and the "Paused" state of the health information row |
| English | Signed by Dr. Fatima, 22 Dec 2026 (other-screens.md, "Your country", table 7) |
| Status | In `az.ts` / `ja.ts` as drafts. Rows 2 and 11 are marked "HW checked by Dr. Fatima 22 Dec 2026". **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Why its own batch | RF-130 ships before the Family tab ([batch 17](native-review-batch-17.md)), so it must not wait for it. **Send batch 17 rows 111-113 with it:** RF-130 also builds that "Update the app" screen |
| Related | [glossary](../process/glossary.md) G111, G118; [batch 7](native-review-batch-7.md) (country names in Need help) |

---

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | AZ/JA check of rows 2 and 11, and batch 17 row 112 | Dr. Fatima | **Done** 22 Dec, no changes |
| 2 | Counsel's answers on the lines in section 4 | Counsel, through Kataoka | Their AZ and JA |
| 3 | Founder sends the batch | Founder | Answers |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies. New here:

1. **What the choice does.** It decides which health agreement (consent text) the person sees. It is not a language setting and not a location.
2. **AZ "ölkə" always.** "Region" can be read as a district of Azerbaijan. It appears only in "telefonunuzun region ayarı", the name of the phone's own setting (G111, waiting for batch 7 Q1).
3. **Country names** are the ones Need help already uses.

## 3. Rows

Flags: **HW** gated until Dr. Fatima checks it; **LEN** check length at 200% text; **LEGAL** consent wording.

| # | Key | English (signed) | AZ | AZ back-translation | JA | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 1 | `me.privacy.country.row` | Your country | Ölkəniz | Your country | お住まいの国 | The country you live in | | 1 |
| 2 | `me.privacy.country.body` | This decides which health agreement you see. At first it comes from your phone's region setting, never from your location. Need help has its own country setting. | Sağlamlıq məlumatları üzrə hansı razılıq mətninin göstəriləcəyi bu seçimdən asılıdır. Ölkə əvvəlcə telefonunuzun region ayarına görə təyin olunur, olduğunuz yerə görə isə heç vaxt təyin olunmur. “Kömək lazımdır?” bölməsinin öz ölkə ayarı var. | Which consent text about health information is shown depends on this choice. At first the country is set by your phone's region setting; it is never set by the place where you are. The Need help section has its own country setting. | この設定によって、表示される健康情報の同意文が決まります。最初はスマートフォンの地域設定をもとに決まり、現在地をもとに決まることはありません。「困ったときは」の国の設定は、これとは別です。 | This setting decides which consent text about health information is shown. At first it is decided from the smartphone's region setting, and never from your current location. The country setting in Need help is separate from this. | HW, LEGAL, LEN | 1 |
| 3 | `me.privacy.country.eu` | European Union, Norway, Iceland, Liechtenstein or Switzerland | Avropa İttifaqı, Norveç, İslandiya, Lixtenşteyn və ya İsveçrə | European Union, Norway, Iceland, Liechtenstein or Switzerland | EU（欧州連合）、ノルウェー、アイスランド、リヒテンシュタイン、スイスのいずれか | One of: EU (European Union), Norway, Iceland, Liechtenstein, Switzerland | LEN | 1 |
| 4 | `me.privacy.country.uk` | United Kingdom | Böyük Britaniya | Great Britain (the usual AZ name for the UK) | イギリス | United Kingdom | | 3 |
| 5 | `me.privacy.country.us` | United States | Amerika Birləşmiş Ştatları | United States of America | アメリカ | America | | 3 |
| 6 | `me.privacy.country.jp` | Japan | Yaponiya | Japan | 日本 | Japan | | 3 |
| 7 | `me.privacy.country.az` | Azerbaijan | Azərbaycan | Azerbaijan | アゼルバイジャン | Azerbaijan | | 3 |
| 8 | `me.privacy.country.ww` | Another country | Başqa ölkə | Another country | その他の国 | Other country | | 2 |
| 9 | `me.privacy.country.change` | Change country | Ölkəni dəyişin | Change the country | 国を変更する | Change the country | | 2 |
| 10 | `me.privacy.paused` | Paused | Müvəqqəti dayandırılıb | Temporarily stopped | 一時停止中 | Paused | LEN | 2 |
| 11 | `me.privacy.healthPaused` | Your score is paused until you answer the health agreement. | Sağlamlıq məlumatları üzrə razılıq mətninə cavab verənə qədər balınız müvəqqəti dayandırılıb. | Until you answer the consent text about health information, your score is temporarily stopped. | 健康情報の同意文にお答えいただくまで、スコアは一時停止しています。 | Until you answer the consent text about health information, the score is paused. | HW, LEGAL | 1 |
| 12 | `me.privacy.country.readAgreement` | Read the agreement | Razılıq mətnini oxuyun | Read the consent text | 同意文を読む | Read the consent text | LEGAL | 2 |
| 13 | `me.privacy.country.cancel` | Cancel | Ləğv edin | Cancel | キャンセル | Cancel | | 3 |

**Length (at 200% text on 360 pt).** Row 10 in AZ is 22 characters against 6 and stands where "Açıq" or "Bağlı" stands today: it must wrap or move under the label, never cut off. **Malik**, please check it. Row 3 wraps to several lines in all three languages.

## 4. Not in this batch (for counsel)

`me.privacy.country.confirmTitle`, `confirmBody`, `confirmBodyWithBuddies`, `confirmBodyFamily`; `healthConsent.countryChanged`, `healthConsent.countryDeclineNote`. **Update, 25 Dec 2026:** `confirmTitle`, `confirmBody`, `countryChanged` and `countryDeclineNote` are in the app now and are reviewed in [batch 21](native-review-batch-21.md) rows 1-3 and 6. `confirmBodyWithBuddies` and `confirmBodyFamily` still have no AZ or JA; they wait for counsel.

## 5. Strings that most need the native reviewer

1. **Row 2, AZ:** clear for someone aged 65 on first reading? Is "region ayarı" understood as a phone setting, not a district?
2. **Row 1, JA 「お住まいの国」** means "the country you live in". Is it right for someone who lives abroad but chose another country's agreement, or is 「国」 better? **The answer also applies to [batch 17](native-review-batch-17.md) row 116.**
3. **Row 10, AZ:** is there a shorter natural word for "Paused" beside a setting ("Fasilədə" sounds like a school break)?
4. **Row 3, JA:** is 「EU（欧州連合）」 needed, or is 「EU加盟国」 clearer?

## 6. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every **HW** row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

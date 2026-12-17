# To-the-100: native review, batch 14 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (17 Dec 2026, RF-102). **Rows 1-2 applied as drafts; Dr. Fatima checked them on 17 Dec (#362), row 1 JA changed; waiting for native review** |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 17 December 2026 |
| Strings | **2 rows:** the onboarding screen 3 (health consent) decline button and the message after it (RF-102) |
| English | **Signed** by Dr. Fatima, 13 Dec 2026 ([onboarding.md](../design/onboarding.md), team decisions, RF-102; string inventory rows 83 and 83a). Checked against `en.ts` on 17 Dec: same wording |
| Status | Both rows in `az.ts` / `ja.ts` as drafts marked "NEEDS NATIVE REVIEW … Dr. Fatima checked 17 Dec"; taken off `untranslatedKeys`. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Why a new batch | Batch 13 is not sent, but Dr. Fatima has passed it and it can go now. Adding unchecked rows to it would hold it back, so RF-102 has its own batch |
| Related | [review findings](../process/review-findings-2026-12-05.md) RF-102, [consent ruling](../compliance/consent-ruling-2026-11-30.md) section 2, [glossary](../process/glossary.md) G39, G86 |

This is the health-consent screen during onboarding. If someone chooses not to agree, the button says so plainly, and the message after it tells them what that means: the app won't read their phone's health app or work out a score, their daily check-ins stay on the phone, and they can change their mind in Me. Dr. Fatima ruled that nothing may suggest they will agree later (no "yet").

---

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | AZ/JA check of rows 1-2 (both **HW**: consent and what is not read) | Dr. Fatima | **Done** 17 Dec (#362): AZ fine; JA row 1 changed to cover everything recorded |
| 2 | Founder sends the batch (can go with batch 13) | Founder | Answers |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **No later agreement assumed.** The person has just said no. Nothing may read as "not yet" or "you'll do it later": no AZ "hələ", "sonra"; no JA 「まだ」「あとで」. "Any time" is fine.
2. **"Agree" is the checkbox's word.** AZ checkbox "…razıyam", so the button uses "razılıq"; JA checkbox 「…同意します」, so the button uses 「同意」.
3. **"Health app" is generic** (Apple Health on iPhone, Health Connect on Android). JA 「ヘルスケア」 is Apple's own name (G86), so the generic word is 「健康アプリ」.

## 3. Rows

Flags: **HW** health wording (Dr. Fatima checks); **LEN** check length at 200% text; **LEGAL** consent wording.

| # | Key | English (signed) | AZ (draft, applied) | AZ back-translation | JA (draft, applied) | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 1 | `onboarding.consent.noConsent` | No problem. We won't read your health app or calculate a score. Check-ins you add stay on this phone only. You can change this any time in Me. | Eybi yoxdur. Sağlamlıq tətbiqinizdəki məlumatları oxumayacağıq və balınızı hesablamayacağıq. Əlavə etdiyiniz gündəlik qeydlər yalnız bu telefonda qalır. Bunu istənilən vaxt Profil bölməsində dəyişə bilərsiniz. | No problem. We won't read the information in your health app and won't calculate your score. The daily check-ins you add stay only on this phone. You can change this any time in the Profile section. | 大丈夫です。健康アプリのデータは読み込まず、スコアも計算しません。今日のチェックで記録した内容は、すべてこのスマートフォンだけに保存されます。この設定は、マイページからいつでも変更できます。 | It's fine. We don't read the data in your health app, and we don't calculate a score either. Everything you record in today's check is saved only on this smartphone. You can change this setting any time from My page. | HW, LEGAL, LEN | 1 |
| 2 | `onboarding.consent.notNow` | Continue without agreeing | Razılıq vermədən davam edin | Continue without giving consent | 同意せずに続ける | Continue without agreeing | HW, LEGAL | 1 |

Notes for Dr. Fatima:
- **Row 1, "won't read your health app":** AZ "Sağlamlıq tətbiqinizdəki məlumatları oxumayacağıq" (won't read the information in your health app); JA 「健康アプリのデータは読み込まず」 (don't read in the data of your health app). Both name the data, because "read an app" is odd in both languages; neither adds anything the English doesn't say.
- **Row 1, "a score":** AZ "balınızı" (your score) and JA 「スコアも」 (a score either), as every other score line in the files.
- **Row 1, "Check-ins you add":** the glossary G39 terms, AZ "gündəlik qeydlər", JA 「今日のチェックで記録した内容は、すべて」 (Dr. Fatima, 17 Dec: 「今日のチェックの回答」 alone could read as today's answers only). "Stay on this phone only": AZ "yalnız bu telefonda qalır" (as the health-off line), JA 「このスマートフォンだけに保存されます」 (are saved only on this smartphone), because 「だけに残ります」 sounds unnatural.
- **Row 1, "Me":** AZ "Profil bölməsində", JA 「マイページから」, as everywhere else. "No problem" is the same as `permissionDenied` in both (AZ "Eybi yoxdur", JA 「大丈夫です」).
- **Row 2:** AZ "Razılıq vermədən" (without giving consent), the same root as the checkbox "razıyam" and `noConsentBody` "razılığınız". JA 「同意せずに」 as the checkbox 「同意します」; plain form, like the other JA buttons (「もう一度試す」).
- **Not used:** AZ "hələ", "sonra"; JA 「まだ」「あとで」 (your 12 Dec ruling). JA 「あとで」 is `common.notNow`, which this button replaces.

**Length (at 200% text on 360 pt):**
- **Row 1:** EN about 148 characters, AZ about 205 (**+39%**), JA 86. Body text under the buttons; it wraps. AZ is probably 4 lines on a 360 dp phone (English is up to 3). **Malik:** please check the screen still scrolls to both buttons in AZ at 200%.
- **Row 2:** EN 25, AZ 27 (+8%), JA 8. Secondary full-width button; fine.

## 4. Strings that most need the native reviewer

1. **Row 1, JA 「健康アプリ」:** do people say this for the health app on their phone, or 「ヘルスケアアプリ」 even on Android? We can't use 「ヘルスケア」 alone (Apple's name).
2. **Row 1, AZ "Sağlamlıq tətbiqinizdəki məlumatları oxumayacağıq":** natural, or does "sağlamlıq tətbiqinizdən heç nə oxumayacağıq" sound better? The second is a little stronger ("nothing at all"); tell us if it reads as a promise beyond the English.
3. **Row 2, AZ:** "Razılıq vermədən davam edin" or "Razı olmadan davam edin"? Which sounds more like a clear choice on a button?
4. **Row 1, both:** does the message feel calm and kind straight after saying no, and not like the app is disappointed?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every **HW** row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

# Consent ruling strings: AZ and JA drafts

| | |
|---|---|
| Version | 0.3 (`healthOff.body` redrafted for decision 51, not yet in the app; 0.2 in the app) |
| Owner | Seima (localisation). English: Halimat. Legal and health wording: Dr. Fatima, then counsel per market |
| Last updated | 1 December 2026 |
| Source | [Consent ruling, 30 Nov 2026](../compliance/consent-ruling-2026-11-30.md) (required changes 3-5), [snap-confirm 15](../design/snap-confirm.md#15-ai-reading-consent-dr-fatima-30-nov-2026), decision 44, Halimat's final English in [other-screens, "Consent ruling copy"](../design/other-screens.md#consent-ruling-copy-halimat-30-nov-2026) |
| Status | **Sections 1-3 are in `az.ts` and `ja.ts`** (1 Dec 2026, on top of Sulaman's keys from #89), marked "Seima-reviewed, needs native legal reader". Section 4 is **not** in the app: no keys and no English yet. Nothing here is native-approved, and every row is **LEGAL**. Also listed as rows 576-584 in the [string inventory](string-inventory.md#ai-consent-and-me--privacy-and-data-consent-ruling-keys-in-the-app-1-dec-2026) |

**Real key names (from #89).** `aiConsent.checkboxLabel` became `aiConsent.statementCheckbox`. `aiConsent.tickBoxError` and `me.privacy.healthOff.aiLine` kept my names. Halimat's English for sections 1-3 is word for word the English below, so no translation needed re-checking for that reason.

## 1. The AI statement (sticky footer, above "Agree and continue")

Ruling change 4: the statement names health information. The rest of the sentence is unchanged from `aiConsent.statement` in the app today, so only the inserted part is new wording.

| Key | English (ruling) | AZ draft | JA draft | Notes |
|---|---|---|---|---|
| `aiConsent.statement` (changed, in app) | By tapping "Agree and continue", I agree that To-the-100 sends my meal photos, voice recordings, text I type for reading and lab reports, which can show health information, to {AI_VENDOR_NAME} to be read, as described above. | “Razıyam, davam edin” düyməsinə toxunmaqla To-the-100 tətbiqinin yemək şəkillərimi, səs yazılarımı, oxunmaq üçün yazdığım mətni və analiz cavablarımı (bunlarda sağlamlıq məlumatlarım görünə bilər) yuxarıda deyildiyi kimi oxunmaq üçün {AI_VENDOR_NAME} şirkətinə göndərməsinə razılıq verirəm. | 「同意して続ける」をタップすると、上記のとおり、To-the-100が食事の写真、音声の録音、読み取り用に入力したテキスト、検査結果の用紙（いずれも健康情報が含まれる場合があります）を、読み取りのために{AI_VENDOR_NAME}に送ることに同意します。 | **Both use brackets** so the phrase covers the whole list, not only lab reports. A relative clause before the list ("sağlamlıq məlumatlarımı göstərə bilən yemək şəkillərimi…") would seem to cover only the photos. JA 「いずれも」 makes "all of these" explicit. "health information": AZ "sağlamlıq məlumatları" and JA 「健康情報」, as in the health-data consent checkbox. AZ: no suffix on `{AI_VENDOR_NAME}` (G96). Length: AZ about 300 characters, JA about 130; in the sticky footer at 200% text this is 8-10 lines in AZ. Sulaman and Malik should check that the button stays visible (it scrolls with the line, ruling 2) |

## 2. Checkbox variant (per-market setting, on for Azerbaijan)

Ruling 2: one unticked box with the agreement line as its label, the same button, never disabled. The ruling doesn't give the label's English. Ticking the box is the act, so "By tapping…" no longer fits. I've proposed English below in the same form as the health-data checkbox ("I agree that To-the-100 may process…"). **Halimat to confirm or replace.**

The setting is per **market**, not per language: someone in Azerbaijan can use the app in English or Japanese, so all three languages need the label.

| Key | English | AZ draft | JA draft | Notes |
|---|---|---|---|---|
| `aiConsent.statementCheckbox` (in app) | *(Halimat's final English, same as my proposal)* I agree that To-the-100 sends my meal photos, voice recordings, text I type for reading and lab reports, which can show health information, to {AI_VENDOR_NAME} to be read, as described above. | To-the-100 tətbiqinin yemək şəkillərimi, səs yazılarımı, oxunmaq üçün yazdığım mətni və analiz cavablarımı (bunlarda sağlamlıq məlumatlarım görünə bilər) yuxarıda deyildiyi kimi oxunmaq üçün {AI_VENDOR_NAME} şirkətinə göndərməsinə razıyam. | 上記のとおり、To-the-100が食事の写真、音声の録音、読み取り用に入力したテキスト、検査結果の用紙（いずれも健康情報が含まれる場合があります）を、読み取りのために{AI_VENDOR_NAME}に送ることに同意します。 | AZ ends "…razıyam", like the health-data checkbox (`onboarding.consent.checkbox.az`). Ruling 2 says Azerbaijani law may need written or e-signed consent, so **counsel must confirm the AZ text before release** (AZ lawyer question 7) |
| `aiConsent.tickBoxError` (in app) | Tick the box to continue. | Davam etmək üçün xanaya işarə qoyun. | 続けるには、チェックを入れてください。 | Same wording as the health-data error (`onboarding.consent.tickBoxError`: "xanaya işarə qoyun", 「チェックを入れてください」). Calm, no blame. Shown inline under the box and announced by the screen reader |

## 3. Turning off the health-data consent (cascade)

Ruling 3: turning off the health-data consent also turns off AI reading. The health-off dialog adds one line.

| Key | English (ruling) | AZ draft | JA draft | Notes |
|---|---|---|---|---|
| `me.privacy.healthOff.aiLine` (in app) | AI reading of photos and voice will turn off too. | Şəkil və səsin süni intellektlə oxunması da söndürüləcək. | AIによる写真・音声の読み取りもオフになります。 | Uses the setting row's name (G91: AZ "Şəkil və səsin süni intellektlə oxunması", JA 「AIによる写真・音声の読み取り」), so people can find the row in Me afterwards. **AZ changed on paste** from "sönəcək" to "söndürüləcək", to match the dialog body and title ("söndürülsün"). Neutral, no warning tone |

Halimat's final English (other-screens, "Consent ruling copy" 2) added the rest of the dialog and the Me row. Translated on paste, 1 Dec 2026:

| Key | English (Halimat) | AZ (in app) | JA (in app) | Notes |
|---|---|---|---|---|
| `me.privacy.healthData` | Health information for your score | Balınız üçün sağlamlıq məlumatları | スコアに使う健康情報 | Row label. "sağlamlıq məlumatları" / 「健康情報」 as in the health-data checkbox |
| `me.privacy.healthDataHelper` | Used only to build your score and suggestions. | Yalnız balınızı hesablamaq və sizə təkliflər hazırlamaq üçün istifadə olunur. | スコアと提案をつくるためだけに使います。 | Reuses `onboarding.consent.pointUse` (AZ moved to the passive, as a row helper has no "we" subject; JA identical) |
| `me.privacy.healthOff.title` | Turn off use of your health information? | Sağlamlıq məlumatlarınızdan istifadə söndürülsün? | 健康情報の利用をオフにしますか？ | Same pattern as `aiOff.title` |
| `me.privacy.healthOff.body` (**changed 1 Dec 2026**, Dr. Fatima's ruling, decision 51; interim) | Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. People you share with won't see your score. What you've already saved stays on this phone but isn't used. You can turn this back on in Me. | Balınız, sahələrin səviyyələri, həftəlik icmal və sağlamlıq göstəriciləri söndürüləcək, {healthApp} tətbiqindən addım və yuxu məlumatları da artıq oxunmayacaq. Məlumat paylaşdığınız insanlar balınızı görməyəcək. Artıq saxladıqlarınız bu telefonda qalır, amma istifadə olunmur. Bunu Profil bölməsində yenidən aça bilərsiniz. | スコア、各項目のレベル、週のふりかえり、健康の数値はオフになり、{healthApp}から歩数と睡眠のデータを読み込むこともなくなります。共有している相手にも、スコアは表示されなくなります。すでに保存した記録はこのスマートフォンに残りますが、使われることはありません。マイページから、またオンにできます。 | **Redrafted, not yet in `az.ts` / `ja.ts`** (the app still has the old text: "Balınız, sahələrin səviyyələri və həftəlik icmal söndürüləcək. Artıq saxladıqlarınız qalır. …" / 「スコア、各項目のレベル、週のふりかえりはオフになります。すでに保存した記録はそのまま残ります。…」). Sulaman to paste with the English change. G02, G13, G40, G38, G101; `{healthApp}` bare, no AZ suffix (G86, G87). From F15 replaced by `bodyWithDelete` ([inventory](string-inventory.md) rows 582, 586). Needs a native legal reader |
| `me.privacy.healthOff.confirm` · `.cancel` | Turn off · Keep on | Söndürün · Açıq saxlayın | オフにする · オンのままにする | G95 |

## 4. Health-data consent first (decision 44)

When Snap or say (or a lab report import) needs AI reading and the health-data consent is off, the user sees the health-data consent first, then the AI consent. If they decline the health-data consent, no AI screen follows and they go back to where they were (ruling 3). **That return needs no message**, like the AI "No" in snap-confirm 15.3.

**Not in the app (1 Dec 2026).** #89 added no keys for this, and Halimat's "Consent ruling copy" has no lines for it, so nothing was pasted. **No English exists yet for this flow.** The ruling and decision 44 describe the order, not the words. The two lines below are **my placeholder English** so the AZ and JA are ready; Halimat writes the real English, and I'll re-check the translations against it.

| Key | English | AZ draft | JA draft | Notes |
|---|---|---|---|---|
| *`aiConsent.healthFirst.intro`* | *(Seima's placeholder)* Meals you log by photo or voice are saved with your health information, so we ask about that first. AI reading comes next. | Şəkil və ya səslə qeyd etdiyiniz yeməklər sağlamlıq məlumatlarınızla birlikdə saxlanılır. Ona görə əvvəlcə bu barədə soruşuruq, sonra süni intellektlə oxuma barədə. | 写真や声で記録した食事は、健康情報として保存されます。そのため、まずこちらへの同意をおたずねし、そのあとでAIによる読み取りについてご案内します。 | Shown above the health-data consent when it opens from Snap or say. It explains why the screen appears and that two screens follow, without pushing. Doesn't repeat the consent text. **Dr. Fatima:** is "saved with your health information" accurate for a meal log? |
| *`aiConsent.healthFirst.step`* | *(Seima's placeholder)* Step {step} of {total} | Addım {step}/{total} | ステップ {step}/{total} | Only if Halimat wants a step marker. AZ: the slash pattern keeps suffixes off the placeholders (glossary rule 2). JA 「{total}つ中{step}つ目」 is more natural in a sentence, but a marker this short reads fine with a slash |

## 5. What most needs a native speaker

1. **Section 1, both languages:** whether the brackets read naturally inside a legal sentence, or whether the native reviewer prefers a second sentence. The meaning must stay "all of these may show health information". Back-translate it for Dr. Fatima.
2. **Section 2, AZ label:** "razıyam" vs "razılıq verirəm" in a checkbox label, and whether counsel needs a more formal legal form. LEGAL.
3. **Section 4:** placeholder English. Hold until Halimat writes the real lines.

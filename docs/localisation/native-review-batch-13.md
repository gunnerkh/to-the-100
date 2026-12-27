# To-the-100: native review, batch 13 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.3 (18 Dec 2026, F7 part 1 and RF-84). **Rows 1-49 and R1 applied as drafts (R1 on 18 Dec). Dr. Fatima's AZ/JA check done (14 Dec, #331); rows 23-30 still wait for the physician** |
| What to send | **Send now:** rows 1-22, 31-49 and R1. **Hold:** rows 23-30 (the physician hasn't signed the English) and section 6 (not in the app yet). Reviewers: skip those rows, and question 2 in section 4 |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 18 December 2026 |
| Strings | **49 rows + 1.** Rows 1-49: every F7 part 1 key in `en.ts` that had an English placeholder in `az.ts` / `ja.ts` (all of `healthNumbers.*` except `healthNumbers.entry.sugar.hba1c`, which reads "HbA1c" in every language, plus `settings.notifications.detailsHelper`). Row R1 (section 5): the new `pillar.smokeFree.why` (RF-84), **in `az.ts` / `ja.ts` as a draft since 18 Dec** |
| English | Rows 1-48: **signed** by Dr. Fatima ([health-numbers ruling 8](../compliance/health-numbers-ruling-2026-12-05.md#8-final-english-strings-for-halimat-seima-after-this-sign-off) and [ruling 11](../compliance/health-numbers-ruling-2026-12-05.md#11-sign-off-design-h-strings-call-button-area-detail-lines-12-dec-2026)); checked key by key against `en.ts` on `main` after #320 on 14 Dec, no wording differs. Rows 23-30 (confirm sheet and safety lines) **still wait for the physician** (ruling 10 open item 1; ruling 11 says they are outside its sign-off). Row 49: signed 12 Dec (notifications.md item 6). R1: signed 14 Dec on #323 |
| Status | Rows 1-49 and R1 (18 Dec) in `az.ts` / `ja.ts` as drafts. **Dr. Fatima checked the AZ/JA health wording on 14 Dec (#331):** rows 3, 4, 7, 8, 11-13, 18, 19, 21, 31, 32, 37, 49 and R1 approved as written, now marked "HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW". Rows 23-30: meaning approved, but they stay physician-pending and keep `HW-UNCHECKED (F7)`. No AZ/JA preview build goes outside the team until the HW-UNCHECKED release gate exists (Dr. Fatima, 14 Dec); Hirao is adding it. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Replaces | Seima's 12 Dec drafts (branch `seima-f7-az-ja-drafts`, file `native-review-batch-12.md`, never merged). That number went to RF-14 (#325). Its part 1 rows are reused here; its part 2 and 3 rows are held in section 6 until the keys reach `en.ts` |
| Related | [Design 9](../design/health-numbers.md#9-large-text-languages-accessibility-ages-40-70), [glossary](../process/glossary.md) G13, G48, G59-G61, G75, G109, G114, number format rule (RF-59), [review findings](../process/review-findings-2026-12-05.md) RF-84 |

These are the screens where someone types in their blood pressure, blood sugar or cholesterol. The app never says whether a number is good or bad, so the wording stays plain and neutral everywhere. A few lines (the confirm sheet) appear only when a number is very unusual; they say "check it", and in rare cases "if you feel unwell, call 112".

---

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | ~~AZ/JA check of the **HW** rows~~ **Done 14 Dec (#331):** all approved as written; rows 23-30 meaning approved, still physician-pending. R1: 電子たばこ is right, because heated tobacco counts as smoking (scoring 6.3) | Dr. Fatima | Done |
| 1a | The HW-UNCHECKED release gate, so no AZ/JA preview build with rows 23-30 goes outside the team | Hirao | AZ/JA preview builds outside the team |
| 2 | Physician sign-off of the English for rows 23-30 (ruling 10, open item 1). If the English changes, Seima redoes those rows and Dr. Fatima re-checks them | Physician, Dr. Fatima, Seima | Rows 23-30 |
| 3 | ~~`en.ts` takes the new `pillar.smokeFree.why` (Sulaman, RF-84); then Seima applies R1 (Dr. Fatima approved it 14 Dec)~~ **Done:** `en.ts` on 14 Dec (#329); R1 in `az.ts` / `ja.ts` word for word on 18 Dec (Seima, RF-84 PR) | Sulaman, Seima | Done |
| 4 | Founder sends the batch | Founder | Answers |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **The app never judges a number.** Never "high", "low", "normal" or their forms (AZ "yüksək", "aşağı", "norma"; JA 「高い」「低い」「正常」). This is why AZ says **"üst rəqəm" / "alt rəqəm"** for the top and bottom blood pressure numbers, not "yuxarı/aşağı təzyiq": "aşağı təzyiq" also means "low blood pressure". JA says 「上の血圧」「下の血圧」, not 最高血圧/最低血圧 (最高 and 最低 also read "best" and "worst"). For the same reason AZ keeps "LDL" (the full name "aşağı sıxlıqlı lipoproteid" has "aşağı" in it) and JA never says 悪玉/善玉コレステロール ("bad"/"good" cholesterol). If you know a neutral word people use, tell us.
2. **"Target" words are reserved.** AZ "hədəf" and JA 「目標」 mean this week's focus (G41), so they never appear here.
3. **A "reading"** is one saved number with its date: AZ "nəticə" (as the existing "Nəticə əlavə edin"), JA 「数値」 (as 「数値を追加」). The printed **lab report** is AZ "analiz cavabı", JA 「検査結果の用紙」 (G13 note).
4. **Placeholders take no suffix in Azerbaijani.** `{number}` is the name in a sentence ("qan təzyiqi", "qan şəkəri", "xolesterin"), `{unit}` a symbol such as "mmol/L", `{emergencyNumber}` a number such as 112. So the sentences say "{number} nəticəsinə", "{unit} vahidinə", "{emergencyNumber} nömrəsinə". Tell us if any sounds unnatural.
5. **Numbers.** AZ decimals with a comma ("5,6"), JA with a point ("5.6"); the app formats them, nobody types them (glossary number format rule, provisional).
6. Rows 40-44 are what a **screen reader** says for a unit. Tell us how a nurse or pharmacist would say them aloud.

## 3. Rows

Flags: **HW** health wording (Dr. Fatima checks); **PHYS** English still waits for the physician; **A11Y** read aloud only; **LEN** check length at 200% text; **PH** placeholder; **NEW** not in the 12 Dec drafts; **CHG** changed from the 12 Dec draft.

### 3.1 Entry (ruling 8)

| # | Key | English (signed) | AZ (draft, applied) | AZ back-translation | JA (draft, applied) | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 1 | `healthNumbers.step` | {step} of {count} | Addım {step}, cəmi {count} | Step {step}, {count} in total | 全{count}ステップ中{step}ステップ目 | Step number {step} of {count} steps in all | PH, LEN, CHG | 2 |
| 2 | `healthNumbers.entry.bp.title` | Blood pressure | Qan təzyiqi | Blood pressure | 血圧 | Blood pressure | NEW, GL G59 | 3 |
| 3 | `healthNumbers.entry.bp.top` | Top number (systolic) | Üst rəqəm (sistolik) | Top number (systolic) | 上の血圧（収縮期） | Upper blood pressure (systolic) | HW, NEW | 1 |
| 4 | `healthNumbers.entry.bp.bottom` | Bottom number (diastolic) | Alt rəqəm (diastolik) | Bottom number (diastolic) | 下の血圧（拡張期） | Lower blood pressure (diastolic) | HW, NEW | 1 |
| 5 | `healthNumbers.entry.sugar.title` | Blood sugar | Qan şəkəri | Blood sugar | 血糖値 | Blood glucose level | NEW, GL G59 | 3 |
| 6 | `healthNumbers.entry.sugar.which` | Which test is it? | Hansı analizdir? | Which test is it? | どの検査ですか？ | Which test is it? | NEW | 3 |
| 7 | `healthNumbers.entry.sugar.fasting` | Fasting blood sugar | Acqarına qan şəkəri | Blood sugar on an empty stomach | 空腹時血糖値 | Fasting blood glucose | HW, NEW | 1 |
| 8 | `healthNumbers.entry.sugar.helper` | Only HbA1c or a fasting test counts here. Readings after eating aren't used. | Burada yalnız HbA1c və ya acqarına verilən analiz nəzərə alınır. Yeməkdən sonra ölçülən nəticələr istifadə olunmur. | Only HbA1c or a test given on an empty stomach is taken into account here. Results measured after eating aren't used. | ここで使うのは、HbA1cか空腹時の検査の数値だけです。食後に測った数値は使いません。 | What is used here is only the number from HbA1c or a fasting test. Numbers measured after eating aren't used. | HW, NEW, LEN | 1 |
| 9 | `healthNumbers.entry.chol.title` | Cholesterol | Xolesterin | Cholesterol | コレステロール | Cholesterol | NEW, GL G59 | 3 |
| 10 | `healthNumbers.entry.chol.which` | Which value is it? | Hansı göstəricidir? | Which indicator is it? | どの数値ですか？ | Which number is it? | NEW | 3 |
| 11 | `healthNumbers.entry.chol.ldl` | LDL cholesterol | LDL xolesterin | LDL cholesterol | LDLコレステロール | LDL cholesterol | HW, NEW | 2 |
| 12 | `healthNumbers.entry.chol.nonHdl` | Non-HDL cholesterol | Qeyri-HDL xolesterin | Non-HDL cholesterol | non-HDLコレステロール | Non-HDL cholesterol | HW, NEW | 2 |
| 13 | `healthNumbers.entry.chol.helper` | Use the LDL or non-HDL value from your report. Total and HDL cholesterol aren't used. | Analiz cavabınızdakı LDL və ya qeyri-HDL göstəricisini yazın. Ümumi xolesterin və HDL xolesterin istifadə olunmur. | Write the LDL or non-HDL value from your lab report. Total cholesterol and HDL cholesterol aren't used. | 検査結果の用紙にある、LDLかnon-HDLの数値を使ってください。総コレステロールとHDLコレステロールは使いません。 | Use the LDL or non-HDL number on the lab report sheet. Total cholesterol and HDL cholesterol aren't used. | HW, NEW | 1 |
| 14 | `healthNumbers.entry.unit` | Unit | Ölçü vahidi | Unit of measurement | 単位 | Unit | NEW | 3 |
| 15 | `healthNumbers.entry.date` | Date measured | Ölçmə tarixi | Date of measurement | 測定日 | Date measured | NEW | 3 |
| 16 | `healthNumbers.entry.save` | Save reading | Nəticəni yadda saxlayın | Save the reading | 数値を保存 | Save the reading | NEW, LEN | 3 |
| 17 | `healthNumbers.entry.saved` | Reading saved. | Nəticə yadda saxlanıldı. | The reading was saved. | 数値を保存しました。 | Saved the reading. | NEW | 3 |

### 3.2 Checks, confirm sheet and safety lines (ruling 8)

| # | Key | English (signed) | AZ (draft, applied) | AZ back-translation | JA (draft, applied) | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 18 | `healthNumbers.check.blocked` | This doesn't look like a {number} reading. Check the number and the unit. | Bu, {number} nəticəsinə oxşamır. Rəqəmi və ölçü vahidini yoxlayın. | This doesn't look like a {number} reading. Check the number and the unit of measurement. | {number}の測定値ではないようです。数値と単位を確認してください。 | This doesn't seem to be a {number} measurement. Please check the number and the unit. | HW, PH, NEW | 1 |
| 19 | `healthNumbers.check.unit` | This looks like it's in {unit}. | Deyəsən, bu rəqəm {unit} vahidindədir. | It seems this number is in {unit}. | {unit}で入力された数値のようです。 | This seems to be a number entered in {unit}. | HW, PH, NEW | 2 |
| 20 | `healthNumbers.check.unitButton` | Change to {unit} | {unit} vahidinə keçin | Switch to {unit} | {unit}に変更 | Change to {unit} | PH, NEW | 3 |
| 21 | `healthNumbers.check.bpOrder` | The top number should be larger than the bottom number. Check both. | Üst rəqəm alt rəqəmdən böyük olmalıdır. Hər ikisini yoxlayın. | The top number must be bigger than the bottom number. Check both of them. | 上の血圧は、下の血圧より大きい数値になるはずです。両方を確認してください。 | The upper blood pressure should be a bigger number than the lower blood pressure. Please check both. | HW, NEW | 1 |
| 22 | `healthNumbers.check.futureDate` | The date can't be in the future. | Tarix gələcəkdə ola bilməz. | The date can't be in the future. | 未来の日付は選べません。 | You can't choose a future date. | NEW | 3 |
| 23 | `healthNumbers.check.confirmTitle` | Please check this reading | Bu nəticəni yoxlayın | Check this reading | この数値を確認してください | Please check this reading | HW, PHYS, NEW | 1 |
| 24 | `healthNumbers.check.confirmBody` | You entered {value} {unit}. Is that right? | Yazdığınız nəticə: {value} {unit}. Düzdürmü? | The reading you wrote: {value} {unit}. Is it right? | 入力した数値は{value} {unit}です。合っていますか？ | The number you entered is {value} {unit}. Is it right? | HW, PHYS, PH, NEW | 1 |
| 25 | `healthNumbers.check.confirmYes` | Yes, save it | Bəli, yadda saxlayın | Yes, save it | はい、保存する | Yes, save | HW, PHYS, NEW, LEN | 2 |
| 26 | `healthNumbers.check.confirmChange` | Change it | Dəyişin | Change it | 変更する | Change | HW, PHYS, NEW | 2 |
| 27 | `healthNumbers.safety.urgent` | If you feel unwell now, call {emergencyNumber}. | İndi özünüzü pis hiss edirsinizsə, {emergencyNumber} nömrəsinə zəng edin. | If you feel unwell now, call the number {emergencyNumber}. | 今、具合が悪いと感じる場合は、{emergencyNumber}に電話してください。 | If you feel unwell now, please call {emergencyNumber}. | HW, PHYS, PH, NEW, LEN | 1 |
| 28 | `healthNumbers.safety.callButton` | Call {emergencyNumber} | Zəng edin: {emergencyNumber} | Call: {emergencyNumber} | {emergencyNumber}に電話する | Call {emergencyNumber} | HW, PHYS, PH, NEW | 1 |
| 29 | `healthNumbers.safety.remeasure` | If you measured it just now, rest for 5 minutes and measure again. | İndicə ölçmüsünüzsə, 5 dəqiqə dincəlin və yenidən ölçün. | If you have just measured it, rest for 5 minutes and measure again. | たった今測った場合は、5分間安静にしてから、もう一度測ってください。 | If you have just measured it, rest quietly for 5 minutes, then please measure once more. | HW, PHYS, NEW | 1 |
| 30 | `healthNumbers.safety.doctor` | If you have questions about this reading, talk to your doctor. | Bu nəticə ilə bağlı sualınız olsa, həkiminizlə danışın. | If you have a question about this reading, talk to your doctor. | この数値について気になることがあれば、医師に相談してみてください。 | If anything about this reading concerns you, try talking to a doctor. | HW, PHYS, NEW, GL G61 | 1 |

Notes for Dr. Fatima (rows 18-30):
- **Rows 27-28** follow the Need help emergency lines already in the files (`help.emergency.text` and `.button`): AZ "{number} nömrəsinə zəng edin" and the button "Zəng edin: {number}"; JA 「{number}に電話してください」「{number}に電話する」. Same words on both screens, so a person who has seen one recognises the other.
- **Row 27, AZ:** "özünüzü pis hiss edirsinizsə" is the everyday "if you feel unwell". It names no symptom and no condition. **JA:** 「具合が悪いと感じる場合は」 is the same: how the person feels, not what the number means.
- **Row 29, JA:** 「安静にして」 is the usual word on Japanese home blood pressure instructions (rest quietly). It adds no time frame or condition beyond the English.
- **Row 30** is the G61 sentence in both languages. In JA I kept G61's gentle 「相談してみてください」, because this line is on every confirm sheet, most of them typing mistakes. If you want the firmer 「相談してください」 here as in the alcohol note (batch 12), tell me.
- **Row 23, AZ:** no "zəhmət olmasa" (glossary "please" rule); the title is a plain request. JA keeps 「ください」, which is allowed.
- **Row 18:** JA 「測定値」 (measured value) avoids 「血糖値の数値」, which repeats 値.
- **Row 21:** the AZ and JA say "bigger number", not "higher pressure", so no line can read as "high" or "low" blood pressure.

### 3.3 Entry steps, errors and settings (ruling 11.1, notifications sign-off)

| # | Key | English (signed) | AZ (draft, applied) | AZ back-translation | JA (draft, applied) | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 31 | `healthNumbers.needField.top` | Fill in the top number to continue. | Davam etmək üçün üst rəqəmi yazın. | To continue, write the top number. | 続けるには、上の血圧を入力してください。 | To continue, please enter the upper blood pressure. | HW | 1 |
| 32 | `healthNumbers.needField.bottom` | Fill in the bottom number to continue. | Davam etmək üçün alt rəqəmi yazın. | To continue, write the bottom number. | 続けるには、下の血圧を入力してください。 | To continue, please enter the lower blood pressure. | HW | 1 |
| 33 | `healthNumbers.needField.value` | Fill in the number to continue. | Davam etmək üçün rəqəmi yazın. | To continue, write the number. | 続けるには、数値を入力してください。 | To continue, please enter the number. | — | 3 |
| 34 | `healthNumbers.needField.type` | Choose the test type to continue. | Davam etmək üçün analizin növünü seçin. | To continue, choose the type of test. | 続けるには、検査の種類を選んでください。 | To continue, please choose the type of test. | — | 3 |
| 35 | `healthNumbers.needField.unit` | Choose the unit to continue. | Davam etmək üçün ölçü vahidini seçin. | To continue, choose the unit of measurement. | 続けるには、単位を選んでください。 | To continue, please choose the unit. | — | 3 |
| 36 | `healthNumbers.needField.date` | Choose the date to continue. | Davam etmək üçün tarixi seçin. | To continue, choose the date. | 続けるには、日付を選んでください。 | To continue, please choose the date. | — | 3 |
| 37 | `healthNumbers.needAnswer` | Choose an answer to save. | Yadda saxlamaq üçün cavab seçin. | To save, choose an answer. | 保存するには、回答を選んでください。 | To save, please choose an answer. | HW | 2 |
| 38 | `healthNumbers.nextField` | Next field | Növbəti xana | Next box | 次の項目 | Next item | — | 3 |
| 39 | `healthNumbers.when.value` | {when} · Change | {when} · Dəyişin | {when} · Change | {when}・変更 | {when} · Change | PH | 3 |
| 40 | `healthNumbers.unitA11y.percent` | percent | faiz | percent | パーセント | percent | A11Y | 3 |
| 41 | `healthNumbers.unitA11y.mmolPerMol` | millimoles per mole | millimol bölü mol | millimole divided by mole | ミリモル毎モル | millimole per mole | A11Y | 2 |
| 42 | `healthNumbers.unitA11y.mmolPerL` | millimoles per litre | millimol bölü litr | millimole divided by litre | ミリモル毎リットル | millimole per litre | A11Y | 2 |
| 43 | `healthNumbers.unitA11y.mgPerDl` | milligrams per decilitre | milliqram bölü desilitr | milligram divided by decilitre | ミリグラム毎デシリットル | milligram per decilitre | A11Y | 2 |
| 44 | `healthNumbers.unitA11y.mmHg` | millimetres of mercury | millimetr civə sütunu | millimetre of mercury column | 水銀柱ミリメートル | millimetre of mercury column | A11Y, CHG (JA) | 2 |
| 45 | `healthNumbers.saveError` | Couldn't save that. Try again. | Yadda saxlamaq alınmadı. Yenidən cəhd edin. | Saving didn't work. Try again. | 保存できませんでした。もう一度お試しください。 | Couldn't save. Please try again. | CHG (AZ) | 3 |
| 46 | `healthNumbers.discard.title` | Discard this reading? | Bu nəticə yadda saxlanılmasın? | Shall this reading not be saved? | この数値を保存せずに閉じますか？ | Close without saving this reading? | LEN | 2 |
| 47 | `healthNumbers.discard.keep` | Keep editing | Dəyişməyə davam edin | Keep changing it | 編集を続ける | Continue editing | LEN | 3 |
| 48 | `healthNumbers.discard.confirm` | Discard | Saxlamayın | Don't save | 保存しない | Don't save | — | 2 |
| 49 | `settings.notifications.detailsHelper` | Your notifications stay neutral either way. Nothing about your health shows on your lock screen. | Hər iki halda bildirişləriniz neytral qalır. Kilid ekranınızda sağlamlığınızla bağlı heç nə görünmür. | In both cases your notifications stay neutral. Nothing related to your health appears on your lock screen. | どちらの設定でも、通知の内容は控えめなままです。健康に関することは、ロック画面に表示されません。 | Whichever setting, notifications stay low-key in content. Things about your health aren't shown on the lock screen. | HW, NEW | 1 |

Changes from the 12 Dec drafts:
- **Row 1 (both):** was "{step}/{count}". Screen readers say "1/2" as a fraction (AZ "bir bölü iki", JA 「2分の1」), and this label is read aloud. Both now use the same words as onboarding's `progressA11yLabel`: AZ "Addım {step}, cəmi {count}", JA 「全{count}ステップ中{step}ステップ目」 (JA aligned after Hirao's #331 nit). JA is long for a header label; check it at 200%.
- **Row 44, JA:** was 「ミリメートル水銀柱」. The JIS reading of mmHg is 「水銀柱ミリメートル」.
- **Row 45, AZ:** was "Yadda saxlamaq mümkün olmadı…". Now the same words as `focusDetail.saveError`, which has the same English.

Note on row 49 (new): JA 「中立的」 would sound like taking no side in a debate, so "neutral" is 「控えめ」 (low-key, discreet). AZ "neytral" is the everyday word. Dr. Fatima approved both on 14 Dec; the JA reading goes to the native reviewer (section 4, question 7).

**Words checked (glossary section 15):** none of AZ "norma", "normal", "yüksək", "aşağı", "hədəf" or JA 「正常」「高い」「低い」「目標」「最高」「最低」「悪玉」「善玉」 appear in rows 1-49. Every placeholder matches the English; no AZ ending is glued to one.

**Length (AZ vs EN, at 200% text on 360 pt):**
- **Buttons over +40%:** row 16 "Nəticəni yadda saxlayın" (+92%), row 25 "Bəli, yadda saxlayın" (+67%), row 47 "Dəyişməyə davam edin" (+67%). All are full-width buttons that must wrap to 2 lines, never truncate.
- **Row 27** (urgent line, about +75% with "112"): design case 53 needs this line and the row 28 button on the confirm sheet's first screen in AZ at 200%. **Malik:** please check it.
- **Row 8** (+51%): helper text, wraps.
- **Row 1:** a short step label, "Addım 1, cəmi 2". Check it doesn't push the header title.
- Rows 46 and 47 are dialog lines; check they read as one question and one answer.

## 4. Strings that most need the native reviewer

1. **Rows 3-4, 21, 31-32, AZ:** "üst rəqəm" / "alt rəqəm" for the two blood pressure numbers. Is it natural, or do people say "böyük/kiçik təzyiq"? We can't use "yuxarı/aşağı təzyiq". **JA:** 「上の血圧」「下の血圧」 with 「（収縮期）」「（拡張期）」. Natural on an entry form?
2. **On hold with rows 23-30, skip for now.** **Rows 27-28, both:** the urgent line and call button. **JA: 「119番」?** For now we keep the bare `{emergencyNumber}`, as in Need help. If you prefer 「{emergencyNumber}番」, Need help (`help.emergency.*`) and rows 27-28 change together in one PR, and the change goes back to Dr. Fatima.
3. **Rows 7-8, AZ:** "acqarına qan şəkəri" and "acqarına verilən analiz". Is this how a clinic says "fasting blood sugar"?
4. **Rows 11-13, AZ:** "LDL xolesterin", "qeyri-HDL xolesterin", "ümumi xolesterin". Is this what Azerbaijani lab reports print? **JA:** do reports print 「non-HDLコレステロール」 in Latin letters?
5. **Rows 40-44, both:** how units are said aloud. AZ "bölü" (divided by) vs "millimol litrə"; JA 毎 vs 「ミリグラム・パー・デシリットル」, and 「水銀柱ミリメートル」 vs 「ミリエイチジー」.
6. **Row 1, both:** the step label (see changes above), now the same words as onboarding's progress label.
7. **Row 49, JA:** does 「通知の内容は控えめなままです」 read as "the content stays discreet", and not as "fewer notifications"? If not, use 「どちらの設定でも、通知の文面は一般的な内容のままです。」 (Dr. Fatima's fallback, 14 Dec).
8. **Rows 46-48, both:** "Discard" turned into "don't save" (AZ "Saxlamayın", JA 「保存しない」). It is clearer for older people than a literal "discard", but check the dialog reads as one question and one answer.

## 5. RF-84: `pillar.smokeFree.why` (in the files, waiting for native review)

English signed by Dr. Fatima, 14 Dec 2026, on #323; in `en.ts` since 14 Dec (#329). Dr. Fatima approved the AZ/JA on 14 Dec (#331). **Applied 18 Dec (Seima, RF-84 PR):** `az.ts` and `ja.ts` `pillar.smokeFree.why` now hold the AZ and JA drafts below, word for word, marked "HW checked by Dr. Fatima 14 Dec (#331); NEEDS NATIVE REVIEW". `packages/core-i18n/src/i18n.test.ts` pins the EN, AZ and JA text. **Still waiting for the native reviewers** (this batch). If a reviewer changes either line, Dr. Fatima re-checks it and the test is updated in the same PR.

| # | Key | English (signed 14 Dec) | AZ (draft) | AZ back-translation | JA (draft) | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| R1 | `pillar.smokeFree.why` | Not smoking is one of the habits most strongly linked to a longer, healthier life. Vapes count here too. After quitting, the points go up at 1, 5 and 15 years. | Tütün çəkməmək uzun və sağlam həyatla ən güclü əlaqəsi olan vərdişlərdən biridir. Burada elektron siqaret də nəzərə alınır. Tərk etdikdən 1, 5 və 15 il keçəndə xallar artır. | Not smoking tobacco is one of the habits with the strongest link to a long and healthy life. Electronic cigarettes are also taken into account here. When 1, 5 and 15 years have passed after quitting, the points go up. | たばこを吸わないことは、健康で長生きすることと最も強く関連している習慣のひとつです。電子たばこも、ここに含まれます。やめてから1年、5年、15年の節目に、点数が上がります。 | Not smoking is one of the habits most strongly linked to living a long, healthy life. E-cigarettes are also included here. At the milestones of 1, 5 and 15 years after quitting, the points go up. | HW, GL G11 | 1 |

Notes for Dr. Fatima:
- **"one of the habits most strongly linked":** AZ "ən güclü əlaqəsi olan vərdişlərdən biridir", JA 「最も強く関連している習慣のひとつです」. Both keep "one of", so neither says it is *the* strongest.
- **"Vapes count here too":** AZ "Burada elektron siqaret də nəzərə alınır" (e-cigarettes are also taken into account here); JA 「電子たばこも、ここに含まれます」 (are also included here). Like the English, both say the area covers vapes, not that vaping is fine. Tell me if you want it plainer, for example AZ "Elektron siqaret çəkmək də bu sahəyə aiddir" (vaping also belongs to this area).
- **Not added:** nicotine pouches or other products (RF-83), as in the signed English.
- **The third sentence** is word for word the current AZ/JA, which matches `risesEachYear`.
- **Heated tobacco (JA):** 「電子たばこ」 usually means liquid vapes only. **Answered by Dr. Fatima, 14 Dec:** 電子たばこ is right, because heated tobacco (加熱式たばこ) counts as smoking in scoring 6.3, and 「たばこ」 covers it.
- **Checked by Dr. Fatima, 14 Dec (#331): approved as written.** Applied word for word on 18 Dec.
- Length: EN 152, AZ about 185 (+22%), JA 82. Area detail body text; wraps.

## 6. Held for F7 parts 2 and 3 (keys not in `en.ts` yet)

The 12 Dec drafts for keys that `en.ts` doesn't have yet are kept here unchanged, so they aren't lost with the unmerged branch. They are **not** part of this batch. They go into the files, are re-checked against the English then and are sent in a later batch when Sulaman adds parts 2 and 3. HW rows also need Dr. Fatima's check.

**Old rows 22 to 35 are in [batch 29](native-review-batch-29.md) since 27 Dec 2026** (the readings list, 2c). Rows 23 and 31 have new texts there.

| Old # | Key | English (signed 12 Dec) | AZ (draft) | JA (draft) | Flags |
|---|---|---|---|---|---|
| 11 | `healthNumbers.when.otherDay` | Another day | Başqa gün | 別の日 | — |
| 12 | `healthNumbers.when.noTime` | No time | Saatsız | 時刻なし | — |
| 22 | `healthNumbers.list.fromLab` | From a lab report | Analiz cavabından | 検査結果の用紙から | — |
| 23 | `healthNumbers.list.helper` | Readings from the last 12 months count in your score. Older ones are kept here. | Balınızda son 12 ayın nəticələri nəzərə alınır. Daha köhnələri burada saxlanılır. | スコアに使われるのは、過去12か月の数値です。それより前の数値も、ここに残ります。 | HW |
| 24 | `healthNumbers.list.showOlder` | Show older | Köhnələri göstərin | 以前の数値を表示 | — |
| 25 | `healthNumbers.list.loadError` | Couldn't load your readings. Try again. | Nəticələrinizi yükləmək mümkün olmadı. Yenidən cəhd edin. | 数値を読み込めませんでした。もう一度お試しください。 | — |
| 26 | `healthNumbers.a11y.bp` | {top} over {bottom} | üst {top}, alt {bottom} | 上が{top}、下が{bottom} | A11Y, PH |
| 27 | `healthNumbers.edit.title` | Change reading | Nəticəni dəyişin | 数値を変更 | — |
| 28 | `healthNumbers.edit.delete` | Delete this reading | Bu nəticəni silin | この数値を削除する | — |
| 29 | `healthNumbers.edit.gone` | This reading was deleted. | Bu nəticə silinib. | この数値は削除されました。 | — |
| 30 | `healthNumbers.delete.title` | Delete this reading? | Bu nəticə silinsin? | この数値を削除しますか？ | — |
| 31 | `healthNumbers.delete.body` | It will be removed from your score and from all your phones. | O, balınızdan və bütün telefonlarınızdan silinəcək. | スコアからも、お使いのすべてのスマートフォンからも削除されます。 | HW, LEGAL |
| 32 | `healthNumbers.delete.keep` | Keep it | Saxlayın | 残す | — |
| 33 | `healthNumbers.delete.confirm` | Delete | Silin | 削除する | — |
| 34 | `healthNumbers.deletedToast` | Reading deleted. | Nəticə silindi. | 数値を削除しました。 | — |
| 35 | `pillar.healthNumbers.seeAll` | See all readings | Bütün nəticələrə baxın | すべての数値を見る | — |
| 36 | `healthNumbers.scan.open` | Scan a lab report | Analiz cavabını skan edin | 検査結果の用紙を読み取る | — |
| 37 | `healthNumbers.scan.title` | Scan a lab report | Analiz cavabını skan edin | 検査結果の用紙を読み取る | — |
| 38 | `healthNumbers.scan.aiLabel` | AI reads the report. You check it. | Analiz cavabını süni intellekt oxuyur, siz isə yoxlayırsınız. | AIが用紙を読み取ります。内容はご自身で確認してください。 | HW, LEGAL |
| 39 | `healthNumbers.scan.howTo` | Take a photo of the page with your results. Lay it flat, in good light. | Nəticələrinizin yazıldığı səhifənin şəklini çəkin. Onu düz yerə qoyun və yaxşı işıqda çəkin. | 結果が載っているページの写真を撮ってください。平らな場所に置いて、明るいところで撮影してください。 | — |
| 40 | `healthNumbers.scan.take` | Take a photo | Şəkil çəkin | 写真を撮る | — |
| 41 | `healthNumbers.scan.choose` | Choose a photo | Şəkil seçin | 写真を選ぶ | — |
| 42 | `healthNumbers.scan.retake` | Retake photo | Yenidən çəkin | 撮り直す | — |
| 43 | `healthNumbers.scan.reading` | Reading your report… | Analiz cavabınız oxunur… | 用紙を読み取っています… | — |
| 44 | `healthNumbers.scan.confirmed` | Confirmed | Təsdiqləndi | 確認済み | — |
| 45 | `healthNumbers.scan.removed` | Removed. Undo | Çıxarıldı. Geri qaytarın | 外しました。元に戻す | GL G114 |
| 46 | `healthNumbers.scan.bpHalf` | Add the other number from the report, or remove this one. | Analiz cavabından digər rəqəmi əlavə edin və ya bunu çıxarın. | 用紙からもう一方の数値を追加するか、この数値を外してください。 | HW |
| 47 | `healthNumbers.scan.needAnswer` | Answer the question for each number to save. | Yadda saxlamaq üçün hər göstərici üzrə suala cavab verin. | 保存するには、項目ごとに質問に答えてください。 | HW |
| 48 | `healthNumbers.scan.nothing` | Nothing to save from this photo. | Bu şəkildən yadda saxlanılacaq heç nə yoxdur. | この写真から保存するものはありません。 | — |
| 49 | `healthNumbers.scan.discardTitle` | Discard this report? | Bu analiz cavabı yadda saxlanılmasın? | この用紙の内容を保存せずに閉じますか？ | — |
| 50 | `healthNumbers.scan.discardBody` | Nothing from this photo will be saved. | Bu şəkildən heç nə yadda saxlanılmayacaq. | この写真の内容は、何も保存されません。 | LEGAL |
| 51 | `healthNumbers.scan.error` | Couldn't read this report. Try again in better light, or type the numbers. | Bu analiz cavabını oxumaq mümkün olmadı. Daha yaxşı işıqda yenidən cəhd edin və ya rəqəmləri özünüz yazın. | この用紙を読み取れませんでした。明るい場所でもう一度試すか、数値を入力してください。 | LEN |
| 52 | `healthNumbers.scan.offline` | Reading a report needs internet. You can type the numbers. | Analiz cavabını oxumaq üçün internet lazımdır. Rəqəmləri özünüz yaza bilərsiniz. | 用紙の読み取りには、インターネット接続が必要です。数値は入力できます。 | — |
| 53 | `pillar.healthNumbers.askDoctor` | Ask your doctor what your target is. | Already in `az.ts`, unchanged | Already in `ja.ts`, unchanged | HW |
| 54 | `pillar.healthNumbers.gapExpired` | Last added {monthYear}. Add a reading from the last 12 months. | Son əlavə: {monthYear}. Son 12 ayın nəticəsini əlavə edin. | 最後の追加：{monthYear}。過去12か月以内の数値を追加してください。 | HW, PH |

When these go in: the AZ "mümkün olmadı" lines (25, 51) change to "alınmadı" like row 45 above, and the back-translations come from the 12 Dec file.

## 7. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every **HW** row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

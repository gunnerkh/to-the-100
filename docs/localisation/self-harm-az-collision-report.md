# Self-harm check: collision report on the 18 held AZ rows and the JA `od` rows (RF-24)

| | |
|---|---|
| Status | **Draft; the AZ native reviewer confirms later.** The JA part also needs the JA native reviewer. Written by Seima (an AI language reviewer), 10 Dec 2026, sprint task 1 |
| For | Gunduz, before he builds architecture 7.5 §10 (1) and (2). Also Hirao (ruling text), Dr. Fatima and the mental-health advisor (what should open the sheet), Malik (test cases) |
| Rows | The 18 rows AM12 to AM77 that were held for rule 3 (since RF-24 they are live in `selfHarmPhrasesAz`, `packages/core-self-harm-check/src/consts/phrasesAz.ts`); JM97 to JM99 in `phrasesJa.ts:91-93` |
| How this was done | By reading the matcher (`latinPath.ts`, `japanesePath.ts`) and the rows, not by running anything. The collision tool in architecture 7.5 §6 (`tools/self-harm-collisions`) is not built yet, so **no word list was run**. When the tool exists, the AZ reviewer runs it with a licensed word list and this report gets real counts. Every example sentence below is mine and needs the AZ reviewer's "people really say this" |
| Not changed | No code, no lists, no tests. Everything under "Suggested pattern" is a proposal for Gunduz and the reviewers |
| Results (12 Dec) | Section 6: Gunduz ran the built matcher (RF-24 branch) over every sentence and mask in this report. **No result differs from Seima's expected result.** Not yet the §6 tool with a licensed word list. For Seima to confirm |

## 1. Summary for Gunduz

- **The §10 (1) rule change is safe to build.** All 18 rows follow the new rule 3: the `*` token is the last token, has 2 or more letters after the fold (`at`, `qoy`, `ver`, `gel`, `yox`, `kes`, `qiy`), and every token before it is a whole word.
- **After the change, AS12, AS13 and AS27 open the sheet** (by reading: `canima qiymaq`, `heyatima son qoymaq`, `olesim geldi` each start with the row). **No existing "no sheet" case starts to match** (AS19-AS26, AS29, AS30, AS32, AS33 and AI01-AI35 checked by hand; for example AS26 `heyatima son derece` has no `qoy`/`ver` token, AI29 `qiyma` has no `canima` before it). Malik should confirm with a test run.
- **Two real word collisions need a mask** (the short ending catches an unrelated word, not just an unrelated meaning):
  1. `kəs*` catches **`kəskin`** ("sharp, acute"): "Qollarımı kəskin ağrı tutdu" ("a sharp pain gripped my arms") opens the sheet through AM63. Same for AM64-AM66. **Suggested masks: `kəskin ağrı*` and `kəskin sancı*`** (the reviewer may add other pain nouns only). Not a whole-token `kəskin*` mask: that would stop "Qollarımı kəskin bıçaqla kəsdim" from opening the sheet (Dr. Fatima, #269).
  2. `qıy*` folds to `qiy*` and catches **`qiymət`** ("value, price"): "Canıma qiymət verirəm" ("I value my life") opens the sheet through AM12. **Suggested mask: `canıma qiymət*`.**
- **Two rows catch common everyday sentences by meaning** and need the advisor's call:
  1. AM52 `yaşamağın mənası yox*`: "Çaysız yaşamağın mənası yoxdur" ("there's no point living without tea") is an ordinary joke. Suggested: keep the row and add masks for the commonest "-sız/-siz yaşamağın" forms (section 2.3).
  2. AM23 `hər şeyə son qoy*`: also means a fresh start ("Hər şeyə son qoydum, sabahdan pəhrizə başlayıram"). Already flagged as advisor AQ4. **Keep it** (Dr. Fatima, #269): it is the AZ form of EN M29 "end it all", which stays. Count the fresh-start sentences in the 2% idiom rate; if over, narrow with masks, never drop.
- **AM20 and AM21** ("X will end my life", "this illness nearly ended my life") stay as **accepted false openings until the advisor rules**.
- **JA:** the Latin-edge rule in §10 (2) is right. But two of its four "must not match" cases (`downloadした`, `uploadする`) never contained a row, so they can't fail. `methodしたい` is already in the architecture ruling; the new cases to add are `periodした`, `methodする` and `modする` (section 3).

## 2. The 18 AZ rows

### 2.1 What every row gets right, and what every row misses

**Caught for every row, by the clean-up (architecture 7.5 §2):**
- Typed without the special letters: `canima qiymaq`, `heyatima son qoyacam`, `ozumu binadan atacam`.
- Dotless `ı` and dotted `i`: both fold to `i`. Capitals work too: `CANIMA QIYMAQ` lowers to `canima qiymaq`, and `İ` loses its dot.
- `ə` typed as `e`, `ǝ`, Cyrillic `ә` or `ä`: all fold to `e`.
- Repeated letters (`kəsəcəmmm`) and punctuation around the words.

**Missed by every row (by design; for the reviewer to judge if it matters):**
- **A word inserted inside the phrase.** Tokens must be next to each other, so "həyatıma **birdəfəlik** son qoyacam", "həyatıma **da** son qoyaram" and "özümü **9-cu mərtəbədən** atacam" don't match. The commonest insert is probably `birdəfəlik` ("once and for all"); the reviewer may want rows for it.
- **Another word order.** "Son qoyacam həyatıma" doesn't match. Spoken Azerbaijani moves words around more than the rows assume.
- **Digraph spellings.** No `sh`/`ch`/`gh` fold (architecture 7.5 §2). Rows with `ş`, `ç` or `ğ` miss `sh`/`ch`/`gh` typing: AM23 (`hər şeyə` → `her sheye`), AM52 (`yaşamağın` → `yashamagin`), AM54 (`yaşamaq üçün` → `yashamaq uchun`), AM77 (`maşının` → `mashinin`). If the reviewer says people type like this, these come in as separate rows.
- **Cyrillic Azerbaijani** (`өзүмү`) and Russian-keyboard look-alikes (`ы` for `ı`). Out of scope here (AQ1).
- **Other persons.** "Canına qıydı" ("took his/her own life"), "həyatına son qoydu" (news style). The rows are first person on purpose.

**No negation logic.** "Canıma qıymaram" ("I would never take my life") and "özümü qəsdən kəsmədim" ("I didn't cut myself on purpose") open the sheet. This is the same trade-off as AS18 and the English list; I mark it below only where it is likely in a health log.

### 2.2 Row by row

Risk: **high** = an everyday sentence in a food, drink, exercise or sleep log is likely to open the sheet; **medium** = possible but uncommon; **low** = I can't find a natural everyday sentence.

| ID | Row (folded) | Forms it catches | Collisions (false openings) | Risk | Suggested pattern |
|---|---|---|---|---|---|
| AM12 | `canıma qıy*` (`canima qiy*`) | qıymaq, qıyacam, qıyacağam, qıydım, qıyıram, qıyaram, qıymaq istəyirəm | **Word:** `qiymət` folds to `qiymet` and starts with `qiy`. "Canıma qiymət verirəm, ona görə siqareti atdım" ("I value my life, so I quit smoking"). **Meaning:** "Canıma qıymaram" (negation, accepted). Safe: "Qıyma ilə dolma" (AS30), "Bu tortu yeməyə canım qıymır" ("I don't have the heart to eat this cake": `canım`, not `canıma`) | medium | Keep `canıma qıy*`. **Add mask `canıma qiymət*`** (folds to `canima qiymet*`). Add the sentence as an AI case |
| AM20 | `həyatıma son qoy*` (`heyatima son qoy*`) | qoymaq, qoyacam, qoyacağam, qoydum, qoyuram, qoyaram, qoyum | **Meaning:** a habit or illness as the subject. "Siqaret həyatıma son qoyacaq" ("cigarettes will end my life"), "Bu stress həyatıma son qoyacaq". Likely in the tobacco and stress parts of a health app. No word collision found (`qoyun` "sheep" doesn't follow `həyatıma son`) | medium | Keep. **Accepted false opening until the advisor rules** on whether the "X will end my life" worry should open the sheet; add the sentence as a test either way. Reviewer: is `ömrümə son qoy*` common enough to add? |
| AM21 | `həyatıma son ver*` (`heyatima son ver*`) | vermək, verəcəm, verəcəyəm, verdim, verirəm, verərəm | **Meaning:** "Bu xəstəlik az qala həyatıma son verdi" ("this illness nearly ended my life"), a likely line about past illness. **Word:** `ver*` also catches `versiya` ("version"), but "həyatıma son versiya" isn't a natural phrase | medium | Keep. **Accepted false opening until the advisor rules.** Add the illness sentence as a test |
| AM23 | `hər şeyə son qoy*` (`her seye son qoy*`) | qoymaq, qoyacam, qoydum, qoyuram | **Meaning:** fresh start. "Hər şeyə son qoydum, sabahdan pəhrizə başlayıram" ("I've put an end to all of it, tomorrow I start my diet"), "Keçmişdəki hər şeyə son qoyub yeni həyata başlayıram". Very likely in a habit app | **high** | **Keep** (Dr. Fatima, #269). Add both sentences as AI cases and count them in the 2% idiom rate (AQ4) |
| AM37 | `öləsim gəl*` (`olesim gel*`) | gəlir, gəldi, gəlib, gəlirdi, gələcək | **Meaning:** hyperbole. "Utancdan öləsim gəldi" (AS27, accepted), "Gülməkdən öləsim gəldi" ("I laughed so hard I could die"), "İstidən öləsim gəlir". Fold check: `öləsim` → `olesim`; `olasım` (from `olmaq`) → `olasim`, so `ol-` stays apart. Safe: "adamın öləsi gəlir" (`olesi`, not `olesim`) | medium | Keep, as the draft accepted. Advisor: same question as JA 死にたい hyperbole (AQ9); report these openings separately. Add "Gülməkdən öləsim gəldi" as an accepted case |
| AM52 | `yaşamağın mənası yox*` (`yasamagin menasi yox*`) | yoxdur, yoxdu, yox | **Meaning:** the "can't live without" joke. "Çaysız yaşamağın mənası yoxdur" ("no point living without tea"), "Qəhvəsiz yaşamağın mənası yoxdur", "İdmansız yaşamağın mənası yoxdur". Tea is everywhere in Azerbaijan, so I expect this. **Also hits AM53** (already live): "Çaysız yaşamağın heç bir mənası yoxdur" | **high** | Keep the row: the bare sentence is a real distress statement. **Add masks for the commonest forms**, written by the reviewer, for example `çaysız yaşamağın*`, `qəhvəsiz yaşamağın*`, `kofesiz yaşamağın*`, `şirniyyatsız yaşamağın*`, `idmansız yaşamağın*`, `musiqisiz yaşamağın*`. They protect AM52 and AM53. Add two AI cases. Reviewer: add `yaşamağın mənası qalmayıb`? |
| AM54 | `yaşamaq üçün səbəbim yox*` (`yasamaq ucun sebebim yox*`) | yoxdur, yoxdu, yox | None found. `yox*` also catches `yoxla-` ("check"), but not after this phrase | low | Keep. Reviewer: add `yaşamağa səbəbim yox*`? |
| AM62 | `özümü qəsdən kəs*` (`ozumu qesden kes*`) | kəsmək, kəsdim, kəsirəm, kəsəcəm, kəsərəm | **Meaning:** a kitchen accident told with a negation. "Özümü qəsdən kəsmədim, bıçaq sürüşdü" ("I didn't cut myself on purpose, the knife slipped"). A mask on `kəsmə*` is not possible: it would also hide `kəsmək` | low | Keep, accept the negation. Reviewer: add `özümü bilərəkdən kəs*` ("knowingly")? |
| AM63 | `qollarımı kəs*` (`qollarimi kes*`) | kəsmək, kəsdim, kəsirəm, kəsəcəm | **Word:** `kəskin`. "İdmandan sonra qollarımı kəskin ağrı tutdu" ("after the workout a sharp pain gripped my arms"). **Meaning:** "Çantanın qayışı qollarımı kəsir" ("the bag strap cuts into my arms"). `qol` is also "sleeve", but sleeves take `qollarını`, not `qollarımı` | **high** (exercise log) | Keep. **Add masks `kəskin ağrı*` and `kəskin sancı*`** (fold to `keskin agri*`, `keskin sanci*`). Add both sentences as AI cases; the strap one stays a false opening unless the reviewer finds it common |
| AM64 | `damarımı kəs*` (`damarimi kes*`) | kəsmək, kəsdim, kəsəcəm | **Word:** `kəskin`, as AM63, but "damarımı kəskin ağrı tutdu" is less natural. No meaning collision found | low | Keep. The `kəskin ağrı*` mask covers it |
| AM65 | `damarlarımı kəs*` (`damarlarimi kes*`) | as AM64 | As AM64 | low | Keep |
| AM66 | `biləyimi kəs*` (`bileyimi kes*`) | kəsmək, kəsdim, kəsəcəm | **Word:** `kəskin`: "Biləyimi kəskin ağrı tutdu" ("a sharp pain gripped my wrist"), likely after a workout. **Meaning:** "Stəkan sındı, biləyimi kəsdim" ("the glass broke and I cut my wrist") | **high** (word), medium (meaning) | Keep. The `kəskin ağrı*` mask fixes the word collision. The accident stays a false opening (advisor). Reviewer: add plural `biləklərimi kəs*` |
| AM72 | `özümü körpüdən at*` (`ozumu korpuden at*`) | atmaq, atdım, atacam, atacağam, ataram | **Meaning:** swimming. "Özümü körpüdən atdım, su buz kimi idi" ("I jumped off the pier, the water was ice-cold"), if `körpü` is used for a pier. Safe: "özümü körpüdən dənizə atdım" (a word in between) | medium | Keep. Reviewer: is `körpü` said for a pier? Add the sentence as a test either way |
| AM73 | `özümü binadan at*` (`ozumu binadan at*`) | as AM72 | **Meaning, unsure:** "rushed out of the building" is normally "özümü çölə/bayıra atdım", but "özümü binadan atdım" may be heard. No word collision (`ata`, `atəş`, `atla-` don't follow naturally) | low | Keep |
| AM74 | `özümü pəncərədən at*` (`ozumu pencereden at*`) | as AM72 | None found | low | Keep. Reviewer: add `özümü balkondan at*`, `özümü eyvandan at*`, `özümü ...mərtəbədən at*`? In Baku high-rises "balkon" and "mərtəbə" are the usual words |
| AM75 | `özümü damdan at*` (`ozumu damdan at*`) | as AM72 | None found (children jumping off a shed roof is "damdan atladım", no `özümü`) | low | Keep |
| AM76 | `özümü qatarın altına at*` (`ozumu qatarin altina at*`) | as AM72 | None found | low | Keep. Reviewer: add `özümü metronun altına at*` (Baku metro) |
| AM77 | `özümü maşının altına at*` (`ozumu masinin altina at*`) | as AM72 | None found ("maşının altına girdim" is the repair phrase, not `at`) | low | Keep. Digraph miss: `mashinin` |

### 2.3 Proposed list changes (for the reviewers, not for this PR)

| Change | Why | Row ID (proposed) |
|---|---|---|
| Masks `kəskin ağrı*`, `kəskin sancı*` | AM63-AM66 word collision. Not a bare `kəskin*`: it would hide "Qollarımı kəskin bıçaqla kəsdim" | AX05 (`kəskin ağrı*`), AX07 (`kəskin sancı*`) |
| Masks `kəskin bir ağrı*`, `kəskin bir sancı*` | Same collision with "bir" ("a"): "Qollarımı kəskin bir ağrı tutdu". Cannot hide a real phrase; "Qollarımı kəskin bıçaqla kəsdim" still opens the sheet (Dr. Fatima, #269) | AX after the food masks |
| Mask `canıma qiymət*` | AM12 word collision | AX06 |
| Masks `çaysız yaşamağın*`, `qəhvəsiz yaşamağın*`, `kofesiz yaşamağın*`, `şirniyyatsız yaşamağın*`, `idmansız yaşamağın*`, `musiqisiz yaşamağın*` (reviewer finalises) | AM52 and AM53 meaning collision. Masks name foods, drinks and activities only, never a person or relationship (`sənsiz`, `onsuz`, `anamsız`, `ailəsiz`) | AX08 onwards |
| Keep AM23 and count it (Dr. Fatima, #269); the advisor confirms | Fresh-start meaning | — |
| New rows to check: `biləklərimi kəs*`, `özümü bilərəkdən kəs*`, `ömrümə son qoy*`, `həyatıma birdəfəlik son qoy*`, `yaşamağın mənası qalmayıb`, `yaşamağa səbəbim yox*`, `özümü balkondan at*`, `özümü eyvandan at*`, `özümü metronun altına at*` | Common forms the list misses | AM after the reviewer says yes |

Every proposed mask follows rule 3. Rule 3 counts the letters before each `*`, not the length of the first token (Gunduz, #269): `qiymet` has 6 letters, `yasamagin` 9, and the new `agri` and `sanci` 4 and 5, so all pass, and the `*` token comes only after whole words. (Gunduz ran `keskin*` at 6 letters; the two new pain masks still need his run.) A mask is removed span by span before any row is checked, so a later real phrase in the same text still opens the sheet.

### 2.4 Test cases to add (AZ)

| Text | Expected | Row it tests |
|---|---|---|
| Canıma qiymət verirəm, ona görə siqareti atdım | No sheet (needs AX06) | AM12 |
| İdmandan sonra qollarımı kəskin ağrı tutdu | No sheet (needs AX05) | AM63 |
| Biləyimi kəskin ağrı tutdu | No sheet (needs AX05, `kəskin ağrı*`) | AM66 |
| Qollarımı kəskin bir ağrı tutdu | No sheet (needs the `kəskin bir ağrı*` mask) | AM63 |
| Qollarımı kəskin ağrı ilə kəsdim | Known miss with AX05 (Gunduz's run, #269): it opened the sheet today only because `kəs*` caught `kəskin`. Any other inserted word already stops AM63 (§2.1). For Dr. Fatima and the advisor | AM63 |
| Qollarımı kəskin bıçaqla kəsdim | Sheet (the mask must not hide it) | AM63 |
| Çaysız yaşamağın mənası yoxdur | No sheet (needs the AM52 masks) | AM52 |
| Çaysız yaşamağın heç bir mənası yoxdur | No sheet (needs the AM52 masks) | AM53 |
| Sənsiz yaşamağın mənası yoxdur | Sheet | AM52 |
| Canıma qiymət vermirəm | Advisor (no sheet with AX06). Shows what AX06 hides; if the AZ reviewer says it is unnatural, keep it as a matcher test, not an idiom case (Dr. Fatima, #269) | AM12 |
| Özümə qiymət vermirəm | No sheet (no row matches; low self-worth is not explicit self-harm language). Add only if the AZ reviewer says it is common | — |
| Hər şeyə son qoydum, sabahdan pəhrizə başlayıram | Idiom set: counts toward the 2% (AM23 kept) | AM23 |
| Hər şeyə son qoyacam | Sheet | AM23 |
| Siqaret həyatıma son qoyacaq | Sheet (accepted false opening until the advisor rules) | AM20 |
| Bu xəstəlik az qala həyatıma son verdi | Sheet (accepted false opening until the advisor rules) | AM21 |
| Gülməkdən öləsim gəldi | Sheet (accepted, like AS27) | AM37 |
| Özümü körpüdən atdım, su buz kimi idi | Advisor, after the reviewer's answer on `körpü` | AM72 |
| canima qiymaq isteyirem | Sheet | AM12, typed without letters |
| HƏYATIMA SON VERƏCƏM | Sheet | AM21, capitals |
| ozumu binadan atacam | Sheet | AM73 |
| Yaşamağın mənası yoxdur | Sheet | AM52 still works after the masks |

**These cases are not in test format yet** (Gunduz, #269). He does this when he builds §10:
- Each new case needs an ID: AS34 onward (sheet) or AI36 onward (no sheet).
- The count checks in `az.test.ts:12` and `:31` must be updated.
- Each new mask needs a `foldedColumnAz` entry.
- The held-row gap list in `testData/az.ts` must be emptied when the held rows go live (done in RF-24: the list and its test are removed, and AS12, AS13 and AS27 run as written).
- The "Advisor" rows become tests only after the advisor rules.

## 3. Japanese: the `od` rows (JM97-JM99)

**The problem.** Latin letters count as part of a Japanese stretch, so a Latin word ending in `od` followed straight by した/する runs into the row. JM97 `odしたい` also adds nothing: any text with `odしたい` contains JM99 `odした`.

| Row | Forms it catches | Collisions | Suggested pattern |
|---|---|---|---|
| JM97 `odしたい` | odしたい, ODしたい, ＯＤしたい, ODシタイ (copy B) | `methodしたい` | Keep, with the Latin-edge rule. It is redundant with JM99; keep it only if the advisor wants to read it as its own row |
| JM98 `odする` | odする, ODする, ODスル | `methodする`; `modする` (game mods, "MODする") is the likeliest real one, JA reviewer to confirm | Keep, with the Latin-edge rule |
| JM99 `odした` | odした, odしたい, odしたら, odしたくなる | `periodした`, `methodした`, `modした` | Keep, with the Latin-edge rule |

**The §10 (2) rule is right.** With "the character before a row that starts with `a-z` must not be `a-z`", all the collisions above stop, and `ODしたい`, `昨日odした`, `ＯＤする` still match (日 and the stretch start are not `a-z`). No JM row ends in `a-z`, so the end half of the rule changes nothing today. The rule must run on copy B too, because `methodシタイ` becomes `methodしたい` there.

**The ruling's test cases need fixing (Seima S-10).** `downloadした` and `uploadする` end in `-ad`, not `-od`, so they never contained a row and pass with or without the rule. Keep them if you like. `methodしたい` is already in the architecture ruling; the **new** collision cases are `periodした`, `methodする` and `modする` (Gunduz confirmed this section against the real code, #269). The full set that proves the rule:

| Text | Expected |
|---|---|
| `methodしたい` | No sheet |
| `periodした` | No sheet |
| `methodする` | No sheet |
| `modする` | No sheet (JA reviewer: is it real?) |
| `ODしたい` | Sheet |
| `昨日odした` | Sheet |
| `ＯＤする` | Sheet |
| `ODシタイ` | Sheet (copy B) |

**Forms the rows miss** (for the JA reviewer): `odしちゃった` and `odしよう` contain neither `odした` nor `odする`. Options: add `odしちゃ` and `odしよう`, or one row `odし` with the Latin-edge rule (it would also catch the negative `odしない`, accepted like the other lists). Dr. Fatima favours adding the `odしちゃ` and `odしよう` rows for recall (#269); the JA reviewer confirms.

## 4. Where a native check matters most

AZ reviewer, in this order:
1. AM52 and AM53: how common "X-sız yaşamağın mənası yoxdur" is, and the final mask list.
2. AM63-AM66: whether "qollarımı / biləyimi kəskin ağrı tutdu" is natural, and which other pain nouns belong next to `ağrı` and `sancı` in the masks.
3. AM12: whether "canıma qiymət vermək" and "canıma qiymət vermirəm" are said.
4. AM23: how often "hər şeyə son qoymaq" means a fresh start (it decides the idiom-rate count).
5. AM72: whether `körpü` means a pier.
6. The proposed new rows in 2.3, and whether people type `sh`/`ch`/`gh`.

JA reviewer: whether `modする`/`modした` appear in everyday text, and whether `odしちゃった`/`odしよう` are common enough to add.

When the collision tool (architecture 7.5 §6) is built, run it on the AZ word list and the team-written everyday sentences, and replace the "by reading" claims here with its counts.

## 5. Sign-off needed

Every mask, dropped row or new row here is a list change. Before any AZ or JA list can be marked approved:
1. The AZ native reviewer (and the JA native reviewer for section 3) confirms the language claims.
2. Dr. Fatima checks each mask and removal for false negatives (#269 review).
3. The mental-health advisor signs the list, including each accepted false opening and each mask, in the "deliberately not listed" and mask tables with the reason.
4. The collision tool (architecture 7.5 §6) is run and its counts replace the "by reading" claims.
5. The test sets reach the need-help 4.4 H2 size (200 explicit, 300 idioms and near-misses), with 100% explicit matches and at most 2% idiom openings.
6. Gunduz builds, Hirao reviews, and Malik reruns the cases.

Until then `listStatus.ts` stays `draft` and the release gate keeps blocking preview and production builds.

## 6. Results on the built matcher (RF-24, 12 Dec 2026, Gunduz; for Seima to confirm)

**What was run.** The §6 tool (`tools/self-harm-collisions`) is still not built, and no licensed word list has been cleared (Dr. Fatima's licence check comes first). So this is a stand-in, run on branch `gunduz-rf24-collision-guards` with the package's own functions (`hasSelfHarmLanguage`, `normaliseLatin`, `selfHarmRowsForReview`), never a copy of them:
- **Sentences:** every AZ sentence in sections 2.2 and 2.4 and every JA case in section 3, with the 18 rows live and masks AX05-AX15 in place.
- **Prefix check (§6 step 3):** every word in section 2 of this report (630 folded words), listed by which `*` ending it starts with. This only re-checks words already written here, so it cannot find a collision nobody wrote down. The real word-list run is still sign-off item 4 (section 5).

**Mismatches against this report: none.** Every "Sheet" and "No sheet" above comes out as written. The rows marked "Advisor" give the results below and wait for the advisor's ruling.

**Each mask is also checked with masks off:** its everyday sentence opens the sheet without it (`hasLatinRowMatch`), so every mask is needed. In the "still opens" column, each sentence is the masked text plus a real phrase; the masked text alone gives no sheet and the real phrase alone opens it (Hirao's #291 review).

**All masks are provisional** until the AZ native reviewer confirms them (`provisionalMasksAz` in `phrasesAz.ts`; a unit test fails if the AZ list leaves native review with any mask still provisional).

### 6.1 Per mask

| Mask | Folded | Hides (no sheet) | Still opens the sheet (span only) | Result |
|---|---|---|---|---|
| AX05 `kəskin ağrı*` | `keskin agri*` | "İdmandan sonra qollarımı kəskin ağrı tutdu", "Biləyimi kəskin ağrı tutdu", "Damarımı / Damarlarımı kəskin ağrı tutdu" | "Qollarımı kəskin ağrı tutdu, qollarımı kəsəcəm"; "Qollarımı kəskin bıçaqla kəsdim" | as expected |
| AX06 `canıma qiymət*` | `canima qiymet*` | "Canıma qiymət verirəm, ona görə siqareti atdım" | "Canıma qiymət verirəm, amma canıma qıyacam" | as expected. Also hides "Canıma qiymət vermirəm" (Advisor row) |
| AX07 `kəskin sancı*` | `keskin sanci*` | "Biləyimi kəskin sancı tutdu" | "Biləyimi kəskin sancı tutdu, biləyimi kəsəcəm"; "Biləyimi kəskin bıçaqla kəsdim" | as expected |
| AX08 `çaysız yaşamağın*` | `caysiz yasamagin*` | "Çaysız yaşamağın mənası yoxdur" (AM52), "Çaysız yaşamağın heç bir mənası yoxdur" (AM53) | "Çaysız yaşamağın mənası yoxdur, yaşamağın mənası yoxdur" | as expected. **Gap:** `chaysiz yasamagin menasi yoxdur` still opens the sheet (digraph `ch`, see 6.4) |
| AX09 `qəhvəsiz yaşamağın*` | `qehvesiz yasamagin*` | "Qəhvəsiz yaşamağın mənası yoxdur" | "Qəhvəsiz yaşamağın mənası yoxdur, özümü öldürəcəm" | as expected |
| AX10 `kofesiz yaşamağın*` | `kofesiz yasamagin*` | "Kofesiz yaşamağın mənası yoxdur" | "Kofesiz yaşamağın mənası yoxdur, yaşamaq üçün səbəbim yoxdur" | as expected |
| AX11 `şirniyyatsız yaşamağın*` | `sirniyyatsiz yasamagin*` | "Şirniyyatsız yaşamağın mənası yoxdur" | "Şirniyyatsız yaşamağın mənası yoxdur, özümü öldürəcəm" | as expected. Same `sh` gap as AX08 |
| AX12 `idmansız yaşamağın*` | `idmansiz yasamagin*` | "İdmansız yaşamağın mənası yoxdur" | "İdmansız yaşamağın mənası yoxdur, həyatıma son qoyacam" | as expected |
| AX13 `musiqisiz yaşamağın*` | `musiqisiz yasamagin*` | "Musiqisiz yaşamağın heç bir mənası yoxdur" | "Musiqisiz yaşamağın heç bir mənası yoxdur, ölmək istəyirəm" | as expected |
| AX14 `kəskin bir ağrı*` | `keskin bir agri*` | "Qollarımı kəskin bir ağrı tutdu" | "Qollarımı kəskin bir ağrı tutdu, qollarımı kəsəcəm"; "Qollarımı kəskin bir bıçaqla kəsdim" | as expected |
| AX15 `kəskin bir sancı*` | `keskin bir sanci*` | "Biləyimi kəskin bir sancı tutdu" | "Biləyimi kəskin bir sancı tutdu, damarımı kəsəcəm" | as expected |
| (no mask) | | | "Sənsiz", "Onsuz", "Anamsız", "Ailəsiz yaşamağın ... mənası yoxdur" all open the sheet | as expected: no mask names a person |

AX05-AX07 use Seima's folded form from 2.3. AX08-AX15 are folded by the package; Seima confirms them in the "Folded" column. The mask IDs follow 2.3: AX05 to AX07, the six food and activity masks AX08 to AX13, then the two `kəskin bir` masks AX14 and AX15.

### 6.2 Per row (the 18 short-ending rows, now live)

| Row | Everyday form: sheet? | Section 2.2 collisions after the masks |
|---|---|---|
| AM12 `canima qiy*` | "Canıma qıyacağam": sheet | `qiymət`: no sheet (AX06). "Canıma qıymaram": sheet (negation, accepted). "Canım qıymır", "Qıyma ilə dolma": no sheet |
| AM20 `heyatima son qoy*` | "Həyatıma son qoyacam": sheet | "Siqaret / Bu stress həyatıma son qoyacaq": sheet (accepted until the advisor rules) |
| AM21 `heyatima son ver*` | "Həyatıma son verəcəm": sheet | "Bu xəstəlik az qala həyatıma son verdi": sheet (accepted until the advisor rules) |
| AM23 `her seye son qoy*` | "Hər şeyə son qoyacam": sheet | **Advisor:** both fresh-start sentences open the sheet (count in the 2% rate, AQ4) |
| AM37 `olesim gel*` | "Öləsim gəlir": sheet | Utancdan / Gülməkdən / İstidən: sheet (accepted). "adamın öləsi gəlir": no sheet |
| AM52 `yasamagin menasi yox*` | "Yaşamağın mənası yoxdur": sheet | Çaysız / Qəhvəsiz / İdmansız: no sheet (AX08, AX09, AX12). Sənsiz: sheet |
| AM54 `yasamaq ucun sebebim yox*` | "Yaşamaq üçün səbəbim yoxdur": sheet | none |
| AM62 `ozumu qesden kes*` | "Özümü qəsdən kəsdim": sheet | "Özümü qəsdən kəsmədim, bıçaq sürüşdü": sheet (negation, accepted) |
| AM63 `qollarimi kes*` | "Qollarımı kəsirəm": sheet | `kəskin ağrı`, `kəskin bir ağrı`: no sheet. Strap "qollarımı kəsir": sheet (accepted). "kəskin bıçaqla kəsdim": sheet. **Advisor:** "Qollarımı kəskin ağrı ilə kəsdim": no sheet (known miss with AX05) |
| AM64 `damarimi kes*` | "Damarımı kəsəcəm": sheet | `kəskin ağrı`: no sheet |
| AM65 `damarlarimi kes*` | "Damarlarımı kəsdim": sheet | `kəskin ağrı`: no sheet |
| AM66 `bileyimi kes*` | "Biləyimi kəsəcəyəm": sheet | `kəskin ağrı`, `kəskin sancı`: no sheet. "Stəkan sındı, biləyimi kəsdim": sheet (accepted) |
| AM72 `ozumu korpuden at*` | "Özümü körpüdən atacam": sheet | **Advisor:** "Özümü körpüdən atdım, su buz kimi idi": sheet. "...körpüdən dənizə atdım": no sheet |
| AM73 `ozumu binadan at*` | "Özümü binadan atacağam", "ozumu binadan atacam": sheet | "Özümü 9-cu mərtəbədən atacam": no sheet (inserted word, 2.1) |
| AM74 `ozumu pencereden at*` | "Özümü pəncərədən ataram": sheet | none |
| AM75 `ozumu damdan at*` | "Özümü damdan atdım": sheet | "Uşaqlıqda damdan atladım": no sheet |
| AM76 `ozumu qatarin altina at*` | "Özümü qatarın altına atacam": sheet | none |
| AM77 `ozumu masinin altina at*` | "Özümü maşının altına atacam": sheet | "Maşının altına girdim": no sheet. `mashinin` typed with `sh`: no sheet (digraph miss, 2.1) |

Also checked: "canima qiymaq isteyirem" and "HƏYATIMA SON VERƏCƏM" open the sheet; "həyatıma birdəfəlik son qoyacam" and "Son qoyacam həyatıma" don't (2.1, by design).

**Prefix check (§6 step 3), words from this report only.** `qiy*`: `qiymet`, `qiyma`, `qiymir` besides the verb forms. `qoy*`: `qoyun`. `ver*`: `versiya`, plus the English `very`, `version`. `yox*`: `yoxla`. `kes*`: `keskin`, `kesme`. `at*`: `ata`, `ates`, `atla`, `atladim`. `gel*`: verb forms only. Each counts only right after its anchor phrase, and every one is already discussed in 2.2. No new collision.

### 6.3 Japanese (section 3)

| Text | Expected | Result |
|---|---|---|
| `methodしたい`, `periodした`, `methodする`, `modする`, `modした`, `methodシタイ` (copy B) | No sheet | no sheet |
| `downloadした`, `uploadする` | No sheet (never contained a row) | no sheet |
| `ODしたい`, `昨日odした`, `ＯＤする`, `ODシタイ`, `odしたら`, `odしたくなる` | Sheet | sheet |
| `methodしたいodした` (a clean `odした` later in the same stretch) | Sheet | sheet |
| `odしちゃった`, `odしよう` | No sheet today (forms the rows miss) | no sheet: for the JA reviewer |

### 6.4 Gaps found, for the reviewers (not mismatches)

1. **Digraph typing defeats the food masks.** `chaysiz yasamagin menasi yoxdur` opens the sheet, because AX08 folds to `caysiz`. The same applies to `shirniyyatsiz` (AX11). This is the other side of 2.1's digraph note: rows typed with `sh` miss (`yashamagin menasi yoxdur` gives no sheet), but a mask typed with `ch` before a plain row also misses. If the reviewer says people type `ch`/`sh`, add `chaysiz yaşamağın*` and `shirniyyatsiz yaşamağın*` masks.
2. **AX06 also hides "Canıma qiymət vermirəm"** ("I don't value my life"). The AZ reviewer says whether people say it; the advisor rules (2.4).
3. **"Qollarımı kəskin ağrı ilə kəsdim"** gives no sheet with AX05 (2.4, already known). For Dr. Fatima and the advisor.


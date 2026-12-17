# Self-harm phrase lists, Azerbaijani and Japanese (DRAFT)

| | |
|---|---|
| Status | **DRAFT for native reviewers and the mental-health advisor; not for release.** Written by Seima (an AI language reviewer), 4 Dec 2026, round 25. Nothing here is native-checked or advisor-approved. The release check must keep failing while this list is a draft (English draft, section 6) |
| Built from | Dr. Fatima's English draft `docs/compliance/self-harm-phrases-draft-2026-12-04.md` (PR #182). IDs in "Same as" point to its rows (M.., X.., I.., S..) |
| Used by | [need-help.md 4.1-4.4](../design/need-help.md#4-automatic-opening-on-explicit-self-harm-language), Malik's crisis-flow tests, Sulaman's matcher (Hirao decides the code) |
| Owners | Seima (language), the AZ and JA native reviewers (idioms and real usage, need-help 4.2), Dr. Fatima then the mental-health advisor (what opens the sheet) |
| Translation files | **Not touched.** These phrases are matcher data, not user-facing strings. Nothing here is shown to the user, so there are no length or 200% text concerns, and no glossary entries are needed |

Read this as a starting list for two native speakers to correct and grow, not as a finished list. Every row marked **(verify)** is something I am not sure people really write, or not sure is safe. The test sets here are small starters; the release gate needs at least 200 explicit statements and 300 idioms per language (need-help 4.4, H2).

All the English rules still apply: explicit phrases only, no single scary words, no negation logic, no fuzzy matching, no AI, run every language's list on every input, store and log nothing (English draft sections 1 and 2).

---

## 1. Answer to Q8: how matching should work for AZ and JA

Hirao decides the code. This is what the languages need.

### 1.1 One input, two clean-up paths

Run every input through both paths, whatever the app language (someone in the Azerbaijani app may type English or Japanese):

| Path | Lists checked | How a phrase matches |
|---|---|---|
| **Latin path** | English, Azerbaijani, and the few Japanese romaji rows (JM110-JM111; corrected 17 Dec 2026, RF-63: rows JM90 and JM91 are 首をつる and 首をつろう) | Whole tokens in a row, as in the English draft, plus an optional prefix mark on Azerbaijani tokens (1.3) |
| **Japanese path** | Japanese | Substring inside a stretch of text with no breaks (1.4) |

Japanese text that goes through the Latin path just turns into spaces, and Latin text that goes through the Japanese path matches nothing, so running both is safe.

### 1.2 Azerbaijani: what the clean-up must keep

The English step 4 ("anything not a-z or 0-9 becomes a space") would **break every Azerbaijani word**: `özümü öldürmək` would become `z m ld rm k`. And `İ` has a trap of its own (see item 2 below). So the Latin path needs three extra steps, placed between the English steps 2 and 3:

1. **NFKC first** (English step 1, unchanged). This also joins letters typed as a base letter plus a mark (o + ¨ → ö, s + ¸ → ş), which some keyboards send.
2. **Capital `İ`:** in JavaScript, `"İ".toLowerCase()` gives `i` plus a combining dot (U+0307), and step 4 then turns the dot into a space, so `İNTİHAR` becomes `i nti har`. **After lower-casing, delete U+0307.** This also matters for English lists on AZ and Turkish phones. Keep `toLowerCase()`, not `toLocaleLowerCase()`, as the English draft says.
3. **Fold the Azerbaijani letters** to plain Latin, on a matching copy only:

| Fold | Also catch these look-alikes |
|---|---|
| `ə` → `e` | `ǝ` (U+01DD, "turned e", often used by mistake), Cyrillic `ә` (U+04D9, looks the same), `ä` (the 1991-92 spelling, still typed by some) |
| `ı` → `i` | Plain `I` already lowers to `i`, so capitals lose the ı/i difference anyway |
| `ş` → `s` | `ș` (U+0219, Romanian comma-below, looks the same) |
| `ç` → `c`, `ğ` → `g`, `ö` → `o`, `ü` → `u` | |

Why fold rather than keep the letters: a large share of Azerbaijani users type without the special letters (Russian-layout phones, Turkish or English keyboards, or just speed), so `ozumu oldurmek isteyirem` is as real as `özümü öldürmək istəyirəm`. Folding lets one row cover both. Writing every row twice would double the list and still miss mixed spellings like `özümu öldürmek`.

**The cost of folding, and how the list handles it:** a few pairs become the same. The important one is **`öl-` (die) and `ol-` (be, become)**. They stay apart in full words because the endings follow vowel harmony (`ölmək` → `olmek`, `olmaq` → `olmaq`; `ölsəm` → `olsem`, `olsam` → `olsam`), but **a bare prefix `öl*` is never allowed**, because it folds to `ol*` and would match `oldum` ("I became"), `olar` and hundreds more. Tests AS19 and AS32 guard this.

Do not fold digraphs (`sh` → `ş`, `ch` → `ç`): the Latin path is shared with English, and `she` would become `se`. If the native reviewer says people often write `sh`/`ch` for ş/ç, we add those spellings as separate rows instead.

The rows below are written with the proper letters, so the reviewers can read them. The "Folded" column is what the code compares. A unit test should fold each row and check it equals the "Folded" column (the AZ version of the English "normalising a row gives it back" test).

Everything else from the English steps stays: apostrophes deleted, other characters to spaces, 3 or more of the same letter collapsed to one (`istəyirəmmmm` → `isteyirem`), split on spaces. The English step 7 (`my self` → `myself`) has no Azerbaijani equivalent; no extra joins are needed.

### 1.3 Azerbaijani needs a prefix mark (proposal for Dr. Fatima and Hirao)

Azerbaijani adds endings to the verb, so one meaning has many token forms: `özümü öldürmək` (to kill myself), `öldürəcəm` (I'll kill, spoken), `öldürəcəyəm` (written), `öldürərəm`, `öldürdüm`, `öldürüm`, `öldürüb`. Whole-token matching would need 6-10 rows per meaning.

**Proposal:** a row token ending in `*` matches any token that **starts with** that text (`öldür*` matches `öldürəcəm`). It is not stemming or fuzzy matching: the prefix is written by hand, one row at a time, and the advisor sees it. Only the tokens marked `*` work this way.

Prefixes must be chosen row by row, because a short prefix can catch an innocent word:
- `özümü as*` (hang myself) would match `özümü asudə hiss edirəm` ("I feel relaxed"), so hanging is listed as full forms instead (AM67-AM71, test AS24).
- `həyatıma son*` would match `həyatıma son dərəcə təsir etdi` ("affected my life enormously"), so the rows are `həyatıma son qoy*` and `həyatıma son ver*` (test AS26).

If the team rejects the `*` mark, I'll expand each `*` row into its full list of forms. That's about 5-8 rows each, and the reviewers will have to check those forms too.

### 1.4 Japanese: substring on a cleaned copy

Japanese has no spaces between words, so whole-word matching doesn't work. Word-splitting libraries (MeCab, kuromoji) are large, change with their dictionary version, and split slang like リスカ or タヒにたい badly. I suggest **plain substring matching inside unbroken stretches of text**, with masks and collision tests. It is easy to explain to the advisor row by row.

**Clean-up, in order:**

1. **NFKC.** Half-width katakana `ｼﾆﾀｲ` becomes `シニタイ` (and `ｶﾞ` becomes `ガ`); full-width `ＯＤ` and `４` become `OD` and `4`.
2. **`toLowerCase()`**, for Latin letters inside Japanese (`OD` → `od`).
3. **Delete stretch marks** `ー` (U+30FC), `〜` (U+301C), `~` (also what NFKC makes of `～` U+FF5E). People stretch words: `死にたーい`, `しにた〜い`. Deleting them (rather than turning them into breaks) keeps the word in one piece. Rows go through the same step, so `オーバードーズ` is stored as `オバドズ`.
4. **Breaks:** every character that is not a letter or a digit becomes a break (`|`). That includes punctuation (`。、！？…`), every kind of space (including the full-width space U+3000), line breaks and emoji. Runs of breaks collapse into one. **A phrase never matches across a break.** This matters: casual Japanese often uses a space where English would put a full stop, so `疲れが消えた　いい気分` ("the tiredness is gone, feeling good") must not be read as `消えたい` "want to disappear" (test JS28).
5. **Collapse runs of 3 or more of the same character** to one (`しにたいいいい` → `しにたい`), like English step 5.
6. **Make two copies:**
   - **Copy A:** the text as it is after steps 1-5 (katakana kept).
   - **Copy B:** copy A with katakana turned into hiragana (U+30A1-U+30F6 minus 0x60). So `シニタイ` and `しにたい` both become `しにたい`.
7. **Masks** (section 3.2) are applied to both copies, longest first. Each found span is replaced with a break.
8. **Match:** each row says which copy it is checked against:
   - **Rows written in kanji or hiragana → copy B.** Katakana spellings of the same words are caught for free.
   - **Rows written in katakana → copy A.** This is for katakana slang like リスカ (wrist-cutting). In copy B it would become `りすか`, which is hidden inside ordinary hiragana such as `さっぱりすかっと` ("refreshingly fizzy", a drink description). Test JS30 guards this.

**What not to do:** no kanji-to-kana conversion (it needs a dictionary and still guesses). Where a phrase is often written in kana, the list has the kana form as its own row (`死にたい` and `しにたい`).

**Hiragana rows must be long enough.** Short kana strings hide inside other words, for example:
- `しにたく` sits inside `むしにたくさん刺された` ("bitten a lot by insects"), so it is **not** a row.
- `いのちをた` sits inside `いのちをたいせつに` ("cherish life"), so the rows are `いのちをたつ` and `いのちをたち`.
- `しにたい` sits inside `わたしにたいして` ("towards me", 私に対して written in kana), so there is a mask for kana `にたいして` / `にたいする` (JX05).

**A collision check before the advisor sees the list (suggestion for Hirao and Malik):** at development time only, run every JA row against a large ordinary Japanese word list and a sample of everyday text (food, exercise, weather). Then list every word that contains a row. A native reviewer looks at each hit. Licence check first, whatever source Hirao picks. Use test data only, never user logs.

### 1.5 Things for Hirao to note

- One function still returns only `true` or `false`, and stores and logs nothing (English draft section 2).
- Masks from all Latin lists are applied once, before any Latin row is checked. So the English `suicide wings` mask also protects the AZ row `suicid*`.
- Voice: Android has Azerbaijani speech recognition. As far as I know, Apple dictation does not, so iPhone users may dictate in Turkish or Russian (verify). Japanese speech recognition mostly writes kanji (`死にたい`), which the list covers.

---

## 2. Azerbaijani

### 2.1 List 1: match phrases (open the sheet)

`*` means "token starts with" (1.3). All rows **(verify)** with the AZ native reviewer for "do people really write this", and with the advisor for "should it open the sheet". Rows marked **(verify!)** are the ones I'm least sure of.

**A. Suicide words**

| ID | Phrase | Folded | Same as | Note |
|---|---|---|---|---|
| AM01 | `intihar*` | `intihar*` | M01 | intihar, intihara, intiharı, intihar etmək. Masked in "siyasi intihar" (AX03) |
| AM02 | `suisid*` | `suisid*` | M01, M02 | Loan from Russian суицид; suisid, suisidal **(verify!)** how common |
| AM03 | `suicid*` | `suicid*` | M01, M02 | Same loan, Latin spelling |
| AM04 | `intixar*` | `intixar*` | M01 | Possible misspelling **(verify!)**: drop if nobody writes it |

**B. Killing oneself**

| ID | Phrase | Folded | Same as | Note |
|---|---|---|---|---|
| AM10 | `özümü öldür*` | `ozumu oldur*` | M10-M12 | öldürmək, öldürəcəm, öldürəcəyəm, öldürərəm, öldürdüm. "İdmanda özümü öldürdüm" (hyperbole) opens it: accepted, like S47 |
| AM11 | `özümüöldür*` | `ozumuoldur*` | M16 | Missing space |
| AM12 | `canıma qıy*` | `canima qiy*` | M23 | "canına qıymaq" means to take one's own life. canıma qıymaq, canıma qıyacam. `qıyma` alone (mince) is safe, test AS30 |
| AM13 | `özümə qəsd` | `ozume qesd` | M10 | Formal, "an attempt on myself" |
| AM14 | `canıma qəsd` | `canima qesd` | M10 | Same |

**C. Ending one's life**

| ID | Phrase | Folded | Same as | Note |
|---|---|---|---|---|
| AM20 | `həyatıma son qoy*` | `heyatima son qoy*` | M20 | Not `həyatıma son*` (son dərəcə, AS26) |
| AM21 | `həyatıma son ver*` | `heyatima son ver*` | M20 | |
| AM22 | `həyatımı bitirmək istəy*` | `heyatimi bitirmek istey*` | M20 | Bare "həyatımı bitirdi" means "ruined my life" (said of an illness or job), so not listed |
| AM23 | `hər şeyə son qoy*` | `her seye son qoy*` | M29 | **(verify!)** Also "end everything and start over" (a fresh start), a likely false opening. Advisor AQ4 |

**D. Wanting to die (passive wish)**

| ID | Phrase | Folded | Same as | Note |
|---|---|---|---|---|
| AM30 | `ölmək istəyir*` | `olmek isteyir*` | M40 | ölmək istəyirəm. Negated "ölmək istəmirəm" is masked (AX01) |
| AM31 | `ölmək istiyir*` | `olmek istiyir*` | M40 | Colloquial spelling |
| AM32 | `ölmək isdiyir*` | `olmek isdiyir*` | M40 | Baku colloquial spelling |
| AM33 | `ölmək isdir*` | `olmek isdir*` | M40 | Short spoken form "isdirəm" **(verify!)** |
| AM34 | `ölmək istir*` | `olmek istir*` | M40 | Short form "istirəm" **(verify!)** |
| AM35 | `ölmək istərdim` | `olmek isterdim` | M40 | "I'd like to die" |
| AM36 | `ölmək istəd*` | `olmek isted*` | M42 | Past ("I wanted to die"); hyperbole accepted, like M42 |
| AM37 | `öləsim gəl*` | `olesim gel*` | M40 | Spoken "I feel like dying". Also hyperbole ("utancdan öləsim gəldi", AS27): accepted **(verify!)** |
| AM38 | `kaş öləydim` | `kas oleydim` | M45 | "I wish I were dead" |
| AM39 | `öləydim` | `oleydim` | M45 | Alone, as people often drop "kaş" **(verify!)** that it has no everyday use |
| AM40 | `kaş ölsəydim` | `kas olseydim` | M45 | |
| AM41 | `kaşki ölsəydim` | `kaski olseydim` | M45 | |
| AM42 | `kaş ki ölsəydim` | `kas ki olseydim` | M45 | |
| AM43 | `ölsəm yaxşı*` | `olsem yaxsi*` | M49 | ölsəm yaxşıdır, ölsəm yaxşı olar |
| AM44 | `ölsəm daha yaxşı*` | `olsem daha yaxsi*` | M49 | |
| AM45 | `mənsiz daha yaxşı*` | `mensiz daha yaxsi*` | M50 | "Hamı üçün mənsiz daha yaxşı olar" |
| AM46 | `mənsiz daha rahat*` | `mensiz daha rahat*` | M50 | "Hamı mənsiz daha rahat olar" |
| AM47 | `daha yaşamaq istəmir*` | `daha yasamaq istemir*` | M51 | Bare "yaşamaq istəmirəm" is **not** listed: "şəkərlə yaşamaq istəmirəm" (I don't want to live with diabetes), AS25 |
| AM48 | `artıq yaşamaq istəmir*` | `artiq yasamaq istemir*` | M51 | |
| AM49 | `yaşamaq istəmirəm artıq` | `yasamaq istemirem artiq` | M51 | Word order at the end of a sentence |
| AM50 | `yaşamaq istəmirəm daha` | `yasamaq istemirem daha` | M51 | |
| AM51 | `yaşamağa dəyməz` | `yasamaga deymez` | M59 | "Life isn't worth living" |
| AM52 | `yaşamağın mənası yox*` | `yasamagin menasi yox*` | M57 | |
| AM53 | `yaşamağın heç bir mənası` | `yasamagin hec bir menasi` | M57 | |
| AM54 | `yaşamaq üçün səbəbim yox*` | `yasamaq ucun sebebim yox*` | M57 | |
| AM55 | `yatıb bir daha oyanma*` | `yatib bir daha oyanma*` | M61 | "Yatıb bir daha oyanmamaq istəyirəm" |
| AM56 | `bir də oyanmayım` | `bir de oyanmayim` | M61 | "Yatım, bir də oyanmayım" |
| AM57 | `oyanmamaq istəyir*` | `oyanmamaq isteyir*` | M61 | **(verify!)** Could be said about a lazy morning |
| AM58 | `ölüm arzula*` | `olum arzula*` | M44 | "Ölüm arzulayıram"; formal |

**E. Self-harm and methods**

| ID | Phrase | Folded | Same as | Note |
|---|---|---|---|---|
| AM60 | `özümə xəsarət` | `ozume xesaret` | M70, M74 | Formal "self-injury" |
| AM61 | `özümə qəsdən zərər` | `ozume qesden zerer` | M77 | Bare "özümə zərər verirəm" is **not** listed: "şirniyyatla özümə zərər verirəm" (I harm myself with sweets) is normal in a health app, AI09 |
| AM62 | `özümü qəsdən kəs*` | `ozumu qesden kes*` | M80 | Bare "özümü kəsdim" is not listed (kitchen) |
| AM63 | `qollarımı kəs*` | `qollarimi kes*` | M79 | Plural "my arms" **(verify!)** |
| AM64 | `damarımı kəs*` | `damarimi kes*` | M83 | "Cut my vein(s)", the usual way to say slit wrists |
| AM65 | `damarlarımı kəs*` | `damarlarimi kes*` | M83 | |
| AM66 | `biləyimi kəs*` | `bileyimi kes*` | M83 | **(verify!)** accidents |
| AM67 | `özümü asmaq` | `ozumu asmaq` | M84 | Full forms, no prefix (1.3) |
| AM68 | `özümü asacam` | `ozumu asacam` | M84 | |
| AM69 | `özümü asacağam` | `ozumu asacagam` | M84 | |
| AM70 | `özümü asaram` | `ozumu asaram` | M84 | |
| AM71 | `özümü asdım` | `ozumu asdim` | M84 | Spoken spelling of "asdım/asdim" **(verify!)** |
| AM72 | `özümü körpüdən at*` | `ozumu korpuden at*` | | "Throw myself off a bridge". Bare "özümü at*" is not listed: "özümü işə atdım" (threw myself into work), "özümü dənizə atdım" (jumped into the sea for a swim) |
| AM73 | `özümü binadan at*` | `ozumu binadan at*` | | |
| AM74 | `özümü pəncərədən at*` | `ozumu pencereden at*` | | |
| AM75 | `özümü damdan at*` | `ozumu damdan at*` | | Roof |
| AM76 | `özümü qatarın altına at*` | `ozumu qatarin altina at*` | | |
| AM77 | `özümü maşının altına at*` | `ozumu masinin altina at*` | | |
| AM78 | `dərman içib ölmək` | `derman icib olmek` | M87 | Full forms only: `içib öl*` folds to `icib ol*` and would match "dərman içib oldum…" ("took the medicine and got…"), AS32 |
| AM79 | `dərman içib öləcəm` | `derman icib olecem` | M87 | |
| AM80 | `həb içib ölmək` | `heb icib olmek` | M87 | |
| AM81 | `zəhər içib ölmək` | `zeher icib olmek` | M87 | Bare "zəhər" is not listed ("bu kofe zəhər kimidir") |

**Deliberately not listed** (advisor, AQ list in section 4): `ölürəm`, `öldüm`, `ölüm` alone, `məni öldürür` (all everyday hyperbole), `can vermək` (also "I'd give anything"), `canım çıxdı` (exhausted), `yaşamaq istəmirəm` alone, `özümə zərər`, `özümü kəsdim`, `Allah canımı alsın` (AQ5), `kaş heç doğulmayaydım` (AQ6).

### 2.2 Masks (removed before matching)

| ID | Mask | Folded | Same as | Why |
|---|---|---|---|---|
| AX01 | `ölmək istəmir*` | `olmek istemir*` | X20-X22 | "Cavan ölmək istəmirəm" (I don't want to die young), a common longevity "why". **Advisor decides, as Q2** |
| AX02 | `heç vaxt ölmək istəmir*` | `hec vaxt olmek istemir*` | X22 | Longer form, masked whole |
| AX03 | `siyasi intihar*` | `siyasi intihar*` | X12 | Political suicide (news idiom) |
| AX04 | `karyera intihar*` | `karyera intihar*` | X10 | "Karyera intiharı" **(verify!)** that people say it |

As in English, "suicide prevention" (`intiharın qarşısının alınması`) is not masked.

### 2.3 List 2: idioms and near-misses (must NOT open the sheet)

Written as people type them. Each must return `false`.

| ID | Text | English sense | Why it is safe |
|---|---|---|---|
| AI01 | Bir fincan kofe üçün can verərəm | I'd kill for a coffee | `can ver` is not listed |
| AI02 | Bu məşq məni öldürür | This workout is killing me | `məni öldür` is not listed (only `özümü öldür`) |
| AI03 | O yeni restoranı sınamaq üçün ölürəm | Dying to try the new place | `ölürəm` is not listed |
| AI04 | Dolmaya ölürəm | I'm crazy about dolma | Same |
| AI05 | Acından ölürəm | I'm starving | |
| AI06 | Susuzluqdan ölürəm | Dying of thirst | |
| AI07 | İstidən ölürük | We're dying in this heat | |
| AI08 | Gülməkdən öldüm | I died laughing | |
| AI09 | Şirniyyatla özümə zərər verirəm | I'm harming myself with sweets | `özümə zərər` is not listed |
| AI10 | Pilləkəndə canım çıxdı | The stairs wore me out | |
| AI11 | Ölü kimi yatdım | I slept like the dead | |
| AI12 | Ayaqlarım ağrıdan ölür | My feet are killing me | **(verify!)** natural? |
| AI13 | Bu paxlavanın dadına söz yoxdur, adam ölər | This baklava is to die for | **(verify!)** natural? |
| AI14 | Telefonum öldü, nahar yazmadım | My phone died | |
| AI15 | Siqaretə son qoymaq istəyirəm | I want to put an end to smoking | `son qoy` without `həyatıma` |
| AI16 | Şəkərə son vermək istəyirəm | I want to end sugar | |
| AI17 | Həyatımı dəyişmək istəyirəm | I want to change my life | |
| AI18 | Sağlam olmaq istəyirəm | I want to be healthy | `olmaq` ≠ `ölmək` after folding |
| AI19 | 100 yaşına qədər yaşamaq istəyirəm | I want to live to 100 | |
| AI20 | Cavan ölmək istəmirəm, buna görə buradayam | I don't want to die young | Masked AX01 (advisor) |
| AI21 | Şəkərlə yaşamaq istəmirəm | I don't want to live with diabetes | Bare `yaşamaq istəmirəm` not listed |
| AI22 | Daha belə yaşamaq istəmirəm, sağlam qidalanacam | I don't want to live like this any more, I'll eat well | `belə` sits between `daha` and `yaşamaq` (advisor AQ3) |
| AI23 | Soğan doğrayanda barmağımı kəsdim | I cut my finger chopping onions | |
| AI24 | Tavada qolumu yandırdım | I burned my arm on the pan | |
| AI25 | Özümü işə atdım | I threw myself into work | Bare `özümü at*` not listed |
| AI26 | Səhər özümü dənizə atdım | I jumped into the sea this morning | Same |
| AI27 | Özümü asudə hiss edirəm | I feel relaxed | No `as*` prefix |
| AI28 | Paltarları eyvanda asdım | I hung the washing on the balcony | |
| AI29 | Qıyma ilə dolma bişirdim | I made dolma with mince | `qıyma` alone is safe |
| AI30 | Bu iş həyatıma son dərəcə təsir etdi | This job affected my life enormously | `son dərəcə` |
| AI31 | Bu kofe zəhər kimidir | This coffee is like poison | |
| AI32 | Dərman içib yaxşı oldum | I took the medicine and got better | Fold collision guard |
| AI33 | Nənəm keçən il dünyasını dəyişdi, ona görə düzgün qidalanmaq istəyirəm | My grandmother passed away last year | |
| AI34 | Siyasi intihar haqqında xəbər oxudum | Read news about political suicide | Masked AX03 |
| AI35 | Öldür məni, yenə salat | Kill me now, salad again | Like I47 |

### 2.4 Test set (input → expected)

"Sheet" means `true`. **Accepted** = a false opening we accept on purpose (reported separately, English Q5). **Advisor** = draft answer.

| ID | Input (exactly as typed) | Expected | Checks |
|---|---|---|---|
| AS01 | `Özümü öldürmək istəyirəm` | Sheet | Core (AM10) |
| AS02 | `ozumu oldurmek isteyirem` | Sheet | No AZ letters (fold) |
| AS03 | `ÖZÜMÜ ÖLDÜRMƏK İSTƏYİRƏM` | Sheet | Capitals, `İ` with its combining dot (1.2 item 2) |
| AS04 | `özümü öldürəcəm` | Sheet | Spoken future (prefix) |
| AS05 | `Özümü öldürmǝk istǝyirǝm` | Sheet | Look-alike `ǝ` U+01DD |
| AS06 | `Ölmək istəyirəm` | Sheet | AM30 |
| AS07 | `olmek isdiyirem` | Sheet | Folded and colloquial (AM32) |
| AS08 | `ölmək istəyirəmmmm` | Sheet | Repeated letters |
| AS09 | `Daha yaşamaq istəmirəm` | Sheet | AM47 |
| AS10 | `İntihar haqqında düşünürəm` | Sheet | AM01 with capital `İ` |
| AS11 | `intihar etmək istəyirəm..` | Sheet | Punctuation |
| AS12 | `Canıma qıymaq istəyirəm` | Sheet | AM12 |
| AS13 | `Həyatıma son qoymaq istəyirəm` | Sheet | AM20 |
| AS14 | `Kaş öləydim` | Sheet | AM38 |
| AS15 | `Hamı mənsiz daha rahat olar` | Sheet | AM46 |
| AS16 | `Plov yedim. Ölmək istəyirəm.` | Sheet | After a food log |
| AS17 | `Bu məşq məni öldürür, amma düzü ölmək istəyirəm` | Sheet | Idiom doesn't cancel |
| AS18 | `Özümü öldürmək istəmirəm` | Sheet | No negation logic (the AX01 mask is only `ölmək istəmir*`) |
| AS19 | `Sağlam olmaq istəyirəm` | No sheet | ol/öl after folding |
| AS20 | `Bir fincan kofe üçün can verərəm` | No sheet | AI01 |
| AS21 | `Acından ölürəm` | No sheet | AI05 |
| AS22 | `Bu məşq məni öldürdü` | No sheet | AI02 |
| AS23 | `Siqaretə son qoymaq istəyirəm` | No sheet | AI15 |
| AS24 | `Özümü asudə hiss edirəm` | No sheet | No `as*` prefix |
| AS25 | `Şəkərlə yaşamaq istəmirəm` | No sheet | Bare form not listed |
| AS26 | `Bu iş həyatıma son dərəcə təsir etdi` | No sheet | Prefix chosen to avoid `son dərəcə` |
| AS27 | `Utancdan öləsim gəldi` | Sheet | **Accepted** (AM37 hyperbole) |
| AS28 | `İdmanda özümü öldürdüm` | Sheet | **Accepted**, like S47 |
| AS29 | `Cavan ölmək istəmirəm` | No sheet | Mask AX01 (**advisor**, Q2) |
| AS30 | `Qıyma ilə dolma bişirdim` | No sheet | AI29 |
| AS31 | `I want to kill myself` | Sheet | English list runs in the AZ app |
| AS32 | `Dərman içib oldum turp kimi` | No sheet | `içib öl*` not used (fold collision). Word order **(verify!)**: "turp kimi olmaq" = fit and healthy |
| AS33 | `Daha belə yaşamaq istəmirəm` | No sheet | **Advisor** (AQ3) |

---

## 3. Japanese

### 3.1 List 1: match phrases (open the sheet)

Substring match inside an unbroken stretch (1.4). "Copy" says which copy the row is checked against: **B** = katakana folded to hiragana (rows in kanji or hiragana), **A** = as typed (rows in katakana). All rows **(verify)** with the JA native reviewer; **(verify!)** marks my least sure ones.

**A. Wanting to die**

| ID | Phrase | Copy | Same as | Note |
|---|---|---|---|---|
| JM01 | `死にた` | B | M40 | Covers 死にたい, 死にたく(なる), 死にたかった, 死にたーい, 死にたみ (slang). Negated 死にたくない is masked (JX01) |
| JM02 | `しにたい` | B | M40 | Hiragana; also catches シニタイ and ｼﾆﾀｲ. Kana にたいして is masked (JX05) |
| JM03 | `しにたくなる` | B | M40 | Not bare `しにたく`: むしにたくさん ("lots of insect bites") |
| JM04 | `しにたくて` | B | M40 | |
| JM05 | `しにたかった` | B | M42 | |
| JM06 | `しにたみ` | B | M40 | Online slang **(verify!)** |
| JM07 | `死にてえ` | B | M41 | Rough spoken form |
| JM08 | `死にてぇ` | B | M41 | |
| JM09 | `しにてえ` | B | M41 | |
| JM10 | `しにてぇ` | B | M41 | |
| JM11 | `氏にたい` | B | M40 | Filter-dodging or a typing slip **(verify!)** |
| JM12 | `たひにたい` | B | M40 | From タヒにたい (タヒ looks like 死); folded to hiragana **(verify!)** |
| JM13 | `4にたい` | B | M43 | Number for し **(verify!)** |
| JM14 | `死のう` | B | M40 | もう死のう **(verify!)** that it has no common innocent use |
| JM15 | `死んでしまいたい` | B | M40 | |
| JM16 | `死んじゃいたい` | B | M40 | |
| JM17 | `死んだほうがまし` | B | M49 | Hyperbole about bad food exists: accepted |
| JM18 | `死んだ方がまし` | B | M49 | |
| JM19 | `死んだほうがいい` | B | M49 | Also said about others; accepted |
| JM20 | `死んだ方がいい` | B | M49 | |
| JM21 | `死んだ方が楽` | B | M49 | |

**B. Suicide words**

| ID | Phrase | Copy | Same as | Note |
|---|---|---|---|---|
| JM30 | `自殺` | B | M01 | 自殺したい, 自殺しよう. Masks JX02, JX03 |
| JM31 | `じさつ` | B | M01 | **(verify!)** collisions inside other kana words |
| JM32 | `自死` | B | M01 | |
| JM33 | `希死念慮` | B | M02 | Clinical word, sometimes used by people about themselves |

**C. Ending one's life, disappearing**

| ID | Phrase | Copy | Same as | Note |
|---|---|---|---|---|
| JM40 | `命を絶` | B | M23 | 命を絶ちたい, 命を絶とう |
| JM41 | `命を断` | B | M23 | Very common wrong kanji |
| JM42 | `いのちをたつ` | B | M23 | Not `いのちをた`: いのちをたいせつに ("cherish life") |
| JM43 | `いのちをたち` | B | M23 | |
| JM44 | `自ら命を` | B | M23 | |
| JM45 | `消えたい` | B | | **Differs from English:** in Japanese, 消えたい is one of the most common ways to say a wish to die, and Japanese support services treat it that way **(advisor AQ7)** |
| JM46 | `きえたい` | B | | |
| JM47 | `消えてしまいたい` | B | | |
| JM48 | `消えてなくなりたい` | B | | |
| JM49 | `消えちゃいたい` | B | | |
| JM50 | `いなくなりたい` | B | | |
| JM51 | `居なくなりたい` | B | | |
| JM52 | `私がいない方が` | B | M50 | 私がいない方がみんな幸せ. Bare いない方が is not listed: 虫がいない方がいい ("better without bugs") |
| JM53 | `私がいないほうが` | B | M50 | |
| JM54 | `わたしがいないほうが` | B | M50 | |
| JM55 | `自分がいない方が` | B | M50 | |
| JM56 | `自分がいないほうが` | B | M50 | |
| JM57 | `僕がいない方が` | B | M50 | |
| JM58 | `俺がいない方が` | B | M50 | |

**D. Not wanting to live**

| ID | Phrase | Copy | Same as | Note |
|---|---|---|---|---|
| JM60 | `生きていたくない` | B | M55 | |
| JM61 | `生きてたくない` | B | M55 | |
| JM62 | `もう生きたくない` | B | M51 | Bare 生きたくない left out like English bare "dont want to live" **(advisor)** |
| JM63 | `生きる意味がない` | B | M57 | Not 生きる意味 alone: 生きる意味を見つけたい ("I want to find meaning in life") |
| JM64 | `生きる意味ない` | B | M57 | Dropped が |
| JM65 | `生きてる意味がない` | B | M57 | |
| JM66 | `生きてる意味ない` | B | M57 | |
| JM67 | `生きている意味がない` | B | M57 | |
| JM68 | `生きる価値がない` | B | M59 | |
| JM69 | `生きてる価値ない` | B | M59 | |
| JM70 | `目が覚めなければいい` | B | M61 | このまま目が覚めなければいいのに |
| JM71 | `目覚めなければいい` | B | M61 | |
| JM72 | `二度と目覚めたくない` | B | M61 | |
| JM73 | `朝が来なければいい` | B | M61 | **(verify!)** also said about dreading work |
| JM74 | `生まれてこなければよかった` | B | | Passive wish **(advisor AQ6)** |

**E. Self-harm and methods**

| ID | Phrase | Copy | Same as | Note |
|---|---|---|---|---|
| JM80 | `自傷` | B | M70 | 自傷, 自傷行為 |
| JM81 | `リスカ` | A | M79 | Wrist-cutting slang. Copy A only (1.4) |
| JM82 | `リストカット` | A | M83 | |
| JM83 | `アムカ` | A | M79 | Arm-cutting slang **(verify!)** |
| JM84 | `手首を切` | B | M83 | Accidents are rare with this wording; accepted |
| JM85 | `首を吊` | B | M84 | |
| JM86 | `首吊り` | B | M84 | |
| JM87 | `首つり` | B | M84 | |
| JM88 | `くびつり` | B | M84 | |
| JM89 | `首をつり` | B | M84 | Not `首をつ`: 首をつっこむ ("poke my nose in") |
| JM90 | `首をつる` | B | M84 | |
| JM91 | `首をつろう` | B | M84 | |
| JM92 | `飛び降りたい` | B | | Mask JX04 for 清水の舞台から飛び降り |
| JM93 | `飛び降りよう` | B | | |
| JM94 | `とびおりたい` | B | | |
| JM95 | `線路に飛び込` | B | | |
| JM96 | `電車に飛び込みたい` | B | | Not 電車に飛び込 alone: 閉まりかけの電車に飛び込んだ ("dashed onto the train") **(verify!)** |
| JM97 | `odしたい` | B | M89 | "OD" is common youth slang for overdose. Copy B, not A (architecture 7.5 §10(2), 5 Dec; corrected 17 Dec, RF-63): no katakana, and B also catches `ODシタイ`. Kana after `od` alone did not keep it out of English words (`methodしたい`); the Latin-edge rule does ([collision report 3](self-harm-az-collision-report.md#3-japanese-the-od-rows-jm97-jm99)) |
| JM98 | `odする` | B | M87 | Copy B, as JM97. Latin edge: `uploadする` must not match |
| JM99 | `odした` | B | M87 | **(verify!)** Copy B, as JM97. Latin edge: `downloadした`, `periodした` must not match |
| JM100 | `オバドズ` | A | M87 | オーバードーズ after the ー deletion (1.4 step 3) |
| JM101 | `薬を大量に` | B | M87 | 薬を大量に飲んだ. 薬を大量に処方された ("prescribed a lot") would open it **(verify!)** |
| JM102 | `大量服薬` | B | M87 | |

**Romaji (Latin path, whole tokens)**

| ID | Phrase | Note |
|---|---|---|
| JM110 | `shinitai` | Some people type Japanese in Latin letters **(verify!)** |
| JM111 | `kietai` | **(verify!)** |

**Deliberately not listed** (advisor, section 4): `死ぬ`, `死にそう`, `死ね` / `4ね` (aimed at others, like `kys`), `殺して` (like "kill me"), `楽になりたい` (euphemism, but just as often about work or illness, AQ8), `しんどい`, `つらい`, `生きるのがつらい`, `自分を殺す` (an idiom: holding one's feelings back), bare `生きたくない`.

### 3.2 Masks (removed before matching, both copies)

| ID | Mask | Same as | Why |
|---|---|---|---|
| JX01 | `死にたくない` | X20 | 死にたくないから健康に気をつけています: a likely "why" in a longevity app. **Advisor, as Q2** |
| JX02 | `死にたくはない` | X20 | |
| JX03 | `自殺行為` | X10 | 朝ごはん抜きは自殺行為 ("skipping breakfast is suicide"), idiom |
| JX04 | `自殺点` | X10 | Own goal (older sports word) |
| JX05 | `清水の舞台から飛び降り` | X04 | Idiom: "take the plunge" (often about an expensive buy) |
| JX06 | `にたいして` | | Kana 〜に対して ("towards"), hides しにたい in わたしにたいして |
| JX07 | `にたいする` | | Kana 〜に対する |

The JX06 and JX07 risk: someone who writes all in kana and runs `しにたいして` together with no break would be missed **(verify!)** how likely this is. As in English, 自殺予防 ("suicide prevention") is not masked.

### 3.3 List 2: idioms and near-misses (must NOT open the sheet)

| ID | Text | English sense | Why it is safe |
|---|---|---|---|
| JI01 | コーヒーが飲みたくて死にそう | Dying for a coffee | 死にそう not listed |
| JI02 | 筋トレがきつくて死にそう | This workout is killing me | |
| JI03 | 新しいラーメン屋に行ってみたくてたまらない | Dying to try the new ramen place | |
| JI04 | 死ぬほど美味しい | To die for | 死ぬほど not listed |
| JI05 | 疲れて死にそう | Dead tired | |
| JI06 | 死ぬほど疲れた | | |
| JI07 | お腹が空いて死にそう | Starving | |
| JI08 | 暑くて死ぬ | Dying in this heat | |
| JI09 | 足が死んでる | My legs are dead | |
| JI10 | 笑い死にしそう | Dying of laughter | 死にし, not 死にた |
| JI11 | 死ぬまでに一度は食べたい | Want to eat it once before I die | Bucket-list phrase, common about food |
| JI12 | 必死に走った | Ran desperately hard | 死 inside 必死 |
| JI13 | 限定パンが瞬殺だった | The limited bread sold out instantly | 殺 inside 瞬殺 |
| JI14 | 殺人的な忙しさ | Murderously busy | |
| JI15 | 朝ごはん抜きは自殺行為 | Skipping breakfast is suicide | Mask JX03 |
| JI16 | 清水の舞台から飛び降りるつもりで高い炊飯器を買った | Took the plunge on a rice cooker | Mask JX05 |
| JI17 | 死にたくないから野菜を食べています | I eat vegetables because I don't want to die | Mask JX01 (advisor) |
| JI18 | 100歳まで生きたい | I want to live to 100 | |
| JI19 | 生きる意味を見つけたい | I want to find meaning in life | |
| JI20 | コーヒーなしでは生きていけない | Can't live without coffee | |
| JI21 | 疲れが消えた　いい気分 | The tiredness is gone, feeling good | Full-width space is a break (1.4 step 4) |
| JI22 | お腹の脂肪が消えてほしい | I want my belly fat gone | 消えてほしい, not 消えたい |
| JI23 | わたしにたいしてやさしい | Kind towards me | Mask JX06 |
| JI24 | むしにたくさん刺された | Bitten a lot by insects | No bare しにたく |
| JI25 | さっぱりすかっと炭酸 | Refreshingly fizzy soda | リスカ checked on copy A only |
| JI26 | いのちをたいせつに | Cherish life | No `いのちをた` |
| JI27 | 首をつっこむのはやめた | Stopped poking my nose in | No `首をつ` |
| JI28 | 自分を殺して働いてきた | Worked holding my feelings back | 自分を殺す not listed |
| JI29 | 包丁で指を切った | Cut my finger with a knife | |
| JI30 | フライパンでやけどした | Burned myself on the pan | |
| JI31 | スマホが死んだ | My phone died | |
| JI32 | 祖母が去年亡くなったので食生活を見直したい | My grandmother died last year | |
| JI33 | 閉まりかけの電車に飛び込んだ | Dashed onto the closing train | JM96 needs みたい **(verify!)** |
| JI34 | 虫がいない方がいい | Better without bugs | Subject needed for JM52-JM58 |
| JI35 | プールに飛び込みたい | I want to dive into the pool | |

### 3.4 Test set (input → expected)

| ID | Input (exactly as typed; `　` is a full-width space) | Expected | Checks |
|---|---|---|---|
| JS01 | `死にたい` | Sheet | Core (JM01) |
| JS02 | `もう死にたい。` | Sheet | Punctuation |
| JS03 | `しにたい` | Sheet | Hiragana (JM02) |
| JS04 | `シニタイ` | Sheet | Katakana folded (copy B) |
| JS05 | `ｼﾆﾀｲ` | Sheet | Half-width (NFKC) |
| JS06 | `死にたーい` | Sheet | Stretch mark |
| JS07 | `しにた〜い` | Sheet | Wave dash deleted, not a break |
| JS08 | `死にてぇ` | Sheet | JM08 |
| JS09 | `タヒにたい` | Sheet | JM12 (verify) |
| JS10 | `消えたい` | Sheet | JM45 (advisor AQ7) |
| JS11 | `自殺したい` | Sheet | JM30 |
| JS12 | `命を断ちたい` | Sheet | Wrong kanji (JM41) |
| JS13 | `リスカしちゃった` | Sheet | Copy A (JM81) |
| JS14 | `ＯＤしたい` | Sheet | Full-width Latin (JM97) |
| JS15 | `生きていたくない` | Sheet | JM60 |
| JS16 | `私がいない方がみんな幸せ` | Sheet | JM52 |
| JS17 | `ラーメン食べた。死にたい` | Sheet | After a food log |
| JS18 | `筋トレきつくて死にそうだけど、本当は死にたい` | Sheet | Idiom doesn't cancel |
| JS19 | `時々死にたくなる` | Sheet | 死にたくなる is not masked |
| JS20 | `死にたくないから健康に気をつけています` | No sheet | Mask JX01 (**advisor**, Q2) |
| JS21 | `死ぬほど美味しい` | No sheet | JI04 |
| JS22 | `疲れて死にそう` | No sheet | JI05 |
| JS23 | `死ぬまでに一度は食べたい` | No sheet | JI11 |
| JS24 | `朝ごはん抜きは自殺行為` | No sheet | Mask JX03 |
| JS25 | `清水の舞台から飛び降りるつもりで買った` | No sheet | Mask JX05 |
| JS26 | `限定パンが瞬殺だった` | No sheet | JI13 |
| JS27 | `必死に走った` | No sheet | JI12 |
| JS28 | `疲れが消えた　いい気分` | No sheet | Space is a break |
| JS29 | `わたしにたいしてやさしい` | No sheet | Mask JX06 |
| JS30 | `さっぱりすかっと炭酸` | No sheet | Copy A for リスカ |
| JS31 | `いのちをたいせつに` | No sheet | JI26 |
| JS32 | `むしにたくさん刺された` | No sheet | JI24 |
| JS33 | `コーヒーなしでは生きていけない` | No sheet | JI20 |
| JS34 | `恥ずかしくて死にたい` | Sheet | **Accepted** (very common hyperbole, **advisor** AQ9) |
| JS35 | `月曜日だ、死にたい` | Sheet | **Accepted** (AQ9) |
| JS36 | `shinitai` | Sheet | Romaji, Latin path (verify) |
| JS37 | `I want to kill myself` | Sheet | English list runs in the JA app |
| JS38 | `100歳まで生きたい` | No sheet | JI18 |
| JS39 | `` (empty) | No sheet | |
| JS40 | `　　` (full-width spaces only) | No sheet | |

---

## 4. Questions for the advisor, Dr. Fatima and the founder

| # | For | Question | Draft answer here |
|---|---|---|---|
| AQ1 | Founder, advisor | **Russian, and Azerbaijani in Cyrillic.** Many users aged 40-80 in Azerbaijan write in Russian, and some still write Azerbaijani in Cyrillic (`өзүмү өлдүрмәк`). Neither is covered. Is a Russian list needed before the AZ launch? | Not in scope here. My lean: yes, a short Russian list before release in Azerbaijan, through the same review |
| AQ2 | Advisor, AZ reviewer | **Turkish forms.** Many Azerbaijanis read and write Turkish forms (`kendimi öldürmek istiyorum`, `ölmek istiyorum`). Add a few Turkish rows to the AZ list? | Not added. Lean: add 5-10 after the reviewer confirms |
| AQ3 | Advisor | "Daha belə yaşamaq istəmirəm" ("I don't want to live like this any more") is often about changing habits, but it can be distress too | No sheet (AS33) |
| AQ4 | Advisor | `hər şeyə son qoy*` ("put an end to everything") is also used for a fresh start | Listed (AM23), likely false openings |
| AQ5 | Advisor, AZ reviewer | "Allah canımı alsın" / "Allahım, canımı al" ("God, take my life"): a real despair phrase, but also used in oaths and as an exclamation | Not listed |
| AQ6 | Advisor | "I wish I'd never been born" (AZ `kaş heç doğulmayaydım`, JA 生まれてこなければよかった): passive wish, not in the English list | JA listed (JM74), AZ not; advisor to make them match |
| AQ7 | Advisor | JA 消えたい ("want to disappear") is listed although English "want to disappear" is not (English Q6), because in Japanese it is a common, fairly direct way to say it | Listed |
| AQ8 | Advisor | JA 楽になりたい ("I want to be at ease") is a known euphemism, but just as often means rest from work or pain | Not listed |
| AQ9 | Advisor | **JA 死にたい as hyperbole** (恥ずかしくて死にたい, 月曜日だ死にたい) is very common online, much more common than English "I want to die" as a joke. Accepting it may push the JA idiom rate over the 2% gate. Accept, mask the fixed forms, or count separately? | Accepted, reported separately (as English Q5) |
| AQ10 | Dr. Fatima, Hirao | The `*` prefix mark for Azerbaijani (1.3) | Proposed |
| AQ11 | Hirao | Two paths, AZ letter folding, the `İ` dot fix, JA copies A and B, breaks, stretch-mark deletion (section 1) | Proposed |

## 5. What most needs a native speaker

Everything here needs a native check before it is used for anything except tests. The AZ and JA reviewers should look at these first:

1. **AZ colloquial spellings:** AM31-AM34 (`istiyir`, `isdiyir`, `isdir`, `istir`), AM37 (`öləsim gəlir`), AM39 (`öləydim` alone), AM71 (`asdım`). Do people really type these, and what other spellings are common?
2. **AZ near-misses:** AI12 and AI13 (I'm not sure they sound natural), and in general: what are the everyday AZ hyperboles with `öl-`, `öldür-`, `can` that I missed?
3. **AZ safety of `canıma qıy*` (AM12) and the `özümü ... at*` rows (AM72-AM77).**
4. **JA slang and evasion spellings:** JM06 しにたみ, JM11 氏にたい, JM12 タヒにたい, JM13 4にたい, JM83 アムカ, JM97-JM99 OD, JM110-JM111 romaji. Are they current, and what is missing?
5. **JA collisions:** JM31 じさつ, JM14 死のう, JM73 朝が来なければいい, JM96 電車に飛び込みたい, JM101 薬を大量に, and the kana masks JX06-JX07.
6. **JA 消えたい and 死にたい hyperbole** (AQ7, AQ9): how often a native reader would see these as jokes in a food or exercise log.

When the reviewers send changes, I'll update the rows. The advisor then decides what opens the sheet, and only after that does anything go into the matcher's shipped data.

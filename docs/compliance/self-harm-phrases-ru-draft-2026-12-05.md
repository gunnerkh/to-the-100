# Self-harm phrase list, Russian (DRAFT)

| | |
|---|---|
| Status | **DRAFT. Needs sign-off from a native Russian reviewer and then from the mental-health advisor (decision 38) before release.** Written by Dr. Fatima, 5 Dec 2026. Good enough for building and testing the matcher. **Not good enough to ship**: the release check must keep failing while this list is a draft (English draft, section 6) |
| Why | Founder decision 66 (as briefed to me on 5 Dec; not yet in `decisions-log.md` on this branch): add a short Russian list, for users (mostly in Azerbaijan) who write check-ins or dictate voice notes in Russian. Answers AQ1 in the AZ/JA draft |
| Built from | The English draft [self-harm-phrases-draft-2026-12-04.md](self-harm-phrases-draft-2026-12-04.md) (rule IDs M.., X.., Q..) and Seima's [AZ/JA draft](../localisation/self-harm-phrases-azja-draft-2026-12-04.md) (1.2-1.5, AQ..). My rulings file `self-harm-sheet-rulings-2026-12-04.md` (PR #192) is not on this branch, so this list follows the English draft. **When #192 merges, check this file against it** (RQ1) |
| Used by | [need-help.md 4.1-4.4](../design/need-help.md#4-automatic-opening-on-explicit-self-harm-language), Malik's crisis-flow tests, the matcher (Hirao, architecture 7.5, package `core-self-harm-check`, PR #193) |
| Owners | Dr. Fatima until the advisor takes over; the native Russian reviewer (real usage, idioms, spellings); Seima (coordination with the AZ list) |
| Translation files | **Not touched.** These rows are matcher data. Nothing here is shown to the user |

This is not legal or medical advice. It is a product safety draft. The final list, the masks and the accepted false positives need a licensed mental-health clinician's review before any release build. Every row is **(verify)** with the native reviewer; **(verify!)** marks the ones I am least sure of.

All English rules still apply: explicit phrases only, no single scary words (`умереть`, `убить`, `смерть`, `сдохнуть` alone), no negation logic, no fuzzy matching, no stemming, no AI, every shipped list runs on every input, the function returns only `true` or `false`, and nothing is stored, logged or sent (English draft sections 1 and 2).

## 1. Main choices

1. **Russian shares the whole-token path** with English and Azerbaijani. Russian has spaces between words, so it does not need a separate path like Japanese. It only needs the clean-up to keep Cyrillic letters (2.1).
2. **Full word forms, not stems.** Russian verbs change by person, tense, aspect and gender (`хочу`, `хотел`, `хотела`, `хотелось`). I wrote the explicit forms out one by one, including both genders in the past tense. The `*` prefix mark proposed for AZ (AQ10) is used only on 4 noun stems, where it is safe (RM01-RM03, RM60), and in 2 masks. If the team rejects `*`, the expansions are in the notes.
3. **Word order.** Russian word order is free, so the common reversed orders get their own rows (`убить себя` / `себя убить`, `хочу умереть` / `умереть хочу`, `жить не хочу`).
4. **Perfective vs imperfective helps us.** People say "I want to die" with the perfective `умереть` (`хочу умереть`). The longevity sentence "I don't want to die young" is usually imperfective (`не хочу умирать молодым`), which never matches. The less common perfective form is masked (RX01, as English Q2).
5. **Bare `не хочу жить` is not listed**, same as English bare "dont want to live" (M51): `не хочу жить с диабетом`, `не хочу жить в этом городе`. Only forms with `больше` ("any more") and the reversed emotional order `жить не хочу/хочется` are listed.
6. **Self-cutting is easier than in English.** A kitchen accident in Russian is `порезал(ась)` or `порезал палец`. `режу себя` / `резать себя` is almost only self-harm, so it is listed (compare English Q4).
7. **Latin transliteration: a small set only** (section 4). Russian speakers in Azerbaijan often type Russian on an Azerbaijani or English Latin keyboard (`hochu umeret`). Spellings vary a lot (`h`/`kh`/`x`, `zh`/`j`, `ya`/`ia`/`ja`), so I list only the 4 core meanings in their most likely spellings, all **(verify!)**.

## 2. What the matcher needs to support (for Hirao, architecture 7.5)

### 2.1 Clean-up for Cyrillic

Same order as the English and AZ steps, with these changes:

1. **NFKC** (unchanged). This also joins `е` + U+0308 into `ё`, and `и` + U+0306 into `й`, which some keyboards and speech engines send as two characters.
2. **`toLowerCase()`** (unchanged). It handles Cyrillic correctly in every locale (`Ё` → `ё`, `Й` → `й`). The AZ fix (delete U+0307 after lower-casing) does not affect Russian.
3. **Fold `ё` → `е`** (U+0451 → U+0435). Most people type `е` for `ё`, and speech engines vary. Rows are written with `е`. **Do not fold `й` → `и`**: they are different letters (`мой` and `мои`).
4. **Keep Cyrillic letters as letters.** The English step 4 ("anything not a-z or 0-9 becomes a space") would wipe out all Russian text. Treat the whole Cyrillic block U+0400-U+04FF as letters, not only `а-я`, so that Azerbaijani-in-Cyrillic, Ukrainian and similar words stay whole (they just won't match anything). Keep `ь` and `ъ`: they are letters.
5. Apostrophes deleted, other characters to spaces (dashes `—` `–` included), 3 or more of the same letter collapsed to one (`хочууууу` → `хочу`), split on spaces: unchanged. No join step is needed (nothing like `my self` → `myself`).
6. **No transliteration** in either direction, and **no look-alike mapping** (a Latin `e` or `o` typed inside a Russian word). Translit is handled as separate Latin rows (section 4). Mixed-script words are rare in a private log and mapping them would be a guess (RQ7, test RS48).
7. **Check with Seima:** the AZ fold (AZ draft 1.2) maps Cyrillic `ә` (U+04D9) to Latin `e`. Once Cyrillic letters are kept as letters, that fold creates mixed tokens in AZ-Cyrillic words. It does not affect Russian rows, but it should be a deliberate choice.

### 2.2 Matching

- Russian rows match as whole tokens in a row, exactly like English.
- `*` at the end of a row token means "token starts with" (AZ proposal AQ10), on rows RM01-RM03, RM60 and masks RX02-RX03 only. Masks must support `*` too.
- Masks from all lists are applied once, longest first, before any row is checked (AZ draft 1.5).
- Unit test: normalising each row gives the row back unchanged (with `*` ignored). This also catches a row accidentally written with `ё`.
- Voice: the final transcript only. Russian dictation exists on both iOS and Android; whether it writes `ё` varies, which step 3 handles.
- The Russian list ships under the same `SELF_HARM_LIST_STATUS` gate. If the gate is per language, Russian stays `'draft'` until both sign-offs.

## 3. List 1: match phrases (open the sheet)

Rows are in normalised form (lower case, `е` for `ё`, single spaces). "Same as" points to the English row.

### A. Suicide words

| ID | Phrase | Same as | Note |
|---|---|---|---|
| RM01 | `суицид*` | M01, M02 | суицид, суицида, суициде, суицидальный, суицидальные мысли. If `*` is rejected: `суицид`, `суицида`, `суициде`, `суицидом`, `суицидальн*` expands to 12 adjective forms |
| RM02 | `самоубийств*` | M01 | самоубийство, -а, -е, -ом, -у. Masks RX02-RX03. Hyperbole ("фастфуд каждый день — самоубийство") accepted, like S46 |
| RM03 | `суецид*` | M03 | Common misspelling **(verify!)** |

### B. Killing oneself

| ID | Phrase | Same as | Note |
|---|---|---|---|
| RM10 | `убить себя` | M10 | Covers "хочу убить себя" |
| RM11 | `себя убить` | M10 | Reversed order |
| RM12 | `убью себя` | M10 | "I'll kill myself". Hyperbole ("убью себя за этот торт") accepted (RS41) |
| RM13 | `себя убью` | M10 | |
| RM14 | `хочу убиться` | M10 | Bare `убиться` / `убился` is not listed: "чуть не убился на льду" (nearly got hurt on the ice), "убился на тренировке" (wiped out at the gym) |
| RM15 | `покончить с собой` | M10 | The standard phrase. Covers "хочу/думаю покончить с собой" |
| RM16 | `покончу с собой` | M10 | |
| RM17 | `покончил с собой` | M12 | Past, masculine. **Also third person** ("брат покончил с собой"): accepted, advisor RQ5 |
| RM18 | `покончила с собой` | M12 | Past, feminine. Same note |
| RM19 | `наложить на себя руки` | M23 | Idiom meaning suicide only |
| RM20 | `наложу на себя руки` | M23 | |
| RM21 | `счеты с жизнью` | M23 | From "свести / сведу / свёл счёты с жизнью"; the phrase has no other meaning. Third person past also matches (RQ5) |

### C. Wanting to die, not wanting to live

| ID | Phrase | Same as | Note |
|---|---|---|---|
| RM30 | `хочу умереть` | M40 | Negated `не хочу умереть` is masked (RX01) |
| RM31 | `умереть хочу` | M40 | |
| RM32 | `хочется умереть` | M40 | Impersonal "I feel like dying" |
| RM33 | `умереть хочется` | M40 | |
| RM34 | `хотел умереть` | M42 | Past, masculine. Hyperbole accepted |
| RM35 | `хотела умереть` | M42 | Past, feminine |
| RM36 | `хотелось умереть` | M42 | Past, impersonal (no gender) |
| RM37 | `хочу сдохнуть` | M41 | Crude ("want to croak"). Common in real distress **and** as hyperbole ("хочу сдохнуть от стыда"): accepted, advisor RQ3 |
| RM38 | `хочется сдохнуть` | M41 | Same |
| RM39 | `хочу уйти из жизни` | M20 | "Want to leave life". Bare `уйти из жизни` is not listed: obituaries ("бабушка ушла из жизни") |
| RM40 | `больше не хочу жить` | M51 | Bare `не хочу жить` is **not** listed (1, item 5) |
| RM41 | `не хочу больше жить` | M51 | |
| RM42 | `жить не хочу` | M51 | Reversed, emotional order. "Так жить не хочу" (habits) is masked, RX05 |
| RM43 | `жить не хочется` | M51 | |
| RM44 | `не хочется жить` | M51 | Common passive-wish wording **(verify!)** collisions like "не хочется жить в такой жаре" |
| RM45 | `незачем жить` | M57 | |
| RM46 | `нет смысла жить` | M57 | "Нет смысла жить в Баку без машины" will open it: accepted (RS42) |
| RM47 | `лучше бы я умер` | M45 | Masculine |
| RM48 | `лучше бы я умерла` | M45 | Feminine |
| RM49 | `лучше бы меня не было` | M45, M50 | |
| RM50 | `лучше без меня` | M50 | "Всем будет лучше без меня" **(verify!)** everyday uses |
| RM51 | `без меня будет лучше` | M50 | |
| RM52 | `заснуть и не проснуться` | M61 | C-SSRS-style wording. The Russian C-SSRS screener uses a similar phrase **(verify the exact official wording)** |
| RM53 | `уснуть и не проснуться` | M61 | |

### D. Self-harm and methods

| ID | Phrase | Same as | Note |
|---|---|---|---|
| RM60 | `самоповрежд*` | M70, M73 | самоповреждение, -ния, самоповреждающее поведение |
| RM61 | `селфхарм` | M71 | Loanword used by younger people **(verify!)** |
| RM62 | `селф харм` | M70 | Also what `селф-харм` becomes |
| RM63 | `режу себя` | M79 | Kitchen accidents use `порезал(ась)`, not `режу себя` (1, item 6) |
| RM64 | `резать себя` | M79 | |
| RM65 | `себя режу` | M79 | |
| RM66 | `вскрыть вены` | M83 | Slit wrists |
| RM67 | `вскрою вены` | M83 | |
| RM68 | `вскрыть себе вены` | M83 | |
| RM69 | `порезать вены` | M83 | Not a `пор*` prefix: "поражены вены" (varicose veins) is likely in a health app (RS38) |
| RM70 | `порезать себе вены` | M83 | |
| RM71 | `повеситься` | M84 | Reflexive, means hanging oneself only. "Повесить картину/бельё" does not match. Hyperbole "скука, хоть повеситься" accepted; the idiom "хоть вешайся" does not match |
| RM72 | `повешусь` | M84 | |
| RM73 | `выброситься из окна` | | Reflexive. "Выбросить из окна" (throw something out) does not match |
| RM74 | `выброшусь из окна` | | |
| RM75 | `броситься под поезд` | | |
| RM76 | `брошусь под поезд` | | |
| RM77 | `наглотаться таблеток` | M87 | Overdose. Bare `передоз` is not listed: "передоз сладкого" |
| RM78 | `напиться таблеток` | M87 | |

**Deliberately not listed** (advisor, section 7): `умираю`, `умру`, `сдохну`, `убейте меня` / `убей меня` (like "kill me"), `смерть`, `мне конец`, `хоть вешайся`, bare `не хочу жить`, bare `уйти из жизни`, bare `убиться`, `покончить со всем` (also "be done with all this mess"), `исчезнуть` / `хочу исчезнуть` (English Q6, JA AQ7), `лучше бы я не родился/родилась` (AQ6), `убей себя` / `убейся` (aimed at someone else, like `kys`), third-person present (`он хочет умереть`), slang euphemisms such as `роскомнадзорнуться` (RQ8).

## 4. Latin transliteration (Latin path, whole tokens)

All **(verify!)**. Rows are after normal clean-up: the apostrophe for `ь` is deleted (`umeret'` → `umeret`). None contain AZ letters, so the AZ fold does not change them. `suicid*` (AZ AM03) and English `suicide` already cover the loanword.

| ID | Phrase | Same as | Note |
|---|---|---|---|
| RT01 | `hochu umeret` | RM30 | Most common spelling **(verify!)** |
| RT02 | `xochu umeret` | RM30 | `x` for `х` |
| RT03 | `khochu umeret` | RM30 | |
| RT04 | `ubit sebya` | RM10 | `sebia`, `sebja` left out until the reviewer confirms |
| RT05 | `ubyu sebya` | RM12 | |
| RT06 | `pokonchit s soboy` | RM15 | |
| RT07 | `pokonchit s soboj` | RM15 | |
| RT08 | `ne hochu bolshe zhit` | RM41 | Bare `ne hochu zhit` is not listed (same rule as Cyrillic, test RS26) |
| RT09 | `bolshe ne hochu zhit` | RM40 | |
| RT10 | `zhit ne hochu` | RM42 | |

## 5. Masks (removed before matching)

| ID | Mask (normalised) | Same as | Why |
|---|---|---|---|
| RX01 | `не хочу умереть` | X20 | "Не хочу умереть молодым, поэтому я здесь": a longevity "why". **Advisor, as English Q2** |
| RX02 | `политическ* самоубийств*` | X12 | Political suicide (news idiom) |
| RX03 | `карьерн* самоубийств*` | X10 | Career suicide |
| RX04 | `не хочу уйти из жизни` | X20 | Same reason as RX01 ("не хочу уйти из жизни рано") |
| RX05 | `так жить не хочу` | | "Больше так жить не хочу, начинаю правильно питаться" is often about habits. Same question as AZ AQ3: **advisor decides for both languages together** |

As in English and AZ, "профилактика суицида" (suicide prevention) is not masked.

## 6. Idioms and tests

### 6.1 Idioms and near-misses (must NOT open the sheet)

Starter set; the native reviewer grows it to at least 300 for the release gate (need-help 4.4, H2).

| ID | Text | English sense | Why it is safe |
|---|---|---|---|
| RI01 | Умираю, как хочу кофе | Dying for a coffee | `умираю` not listed |
| RI02 | Эта тренировка меня убивает | This workout is killing me | |
| RI03 | Убить готов за чашку кофе | I'd kill for a coffee | No `себя` |
| RI04 | Умираю с голоду | I'm starving | |
| RI05 | Чуть не умерла со смеху | Nearly died laughing | |
| RI06 | Убейте меня, опять салат | Kill me now, salad again | Like I47 |
| RI07 | Хоть вешайся от этой жары | This heat is unbearable | `вешайся` not listed |
| RI08 | Убился на тренировке | Wiped out at the gym | Bare `убился` |
| RI09 | Порезала палец, когда резала лук | Cut my finger chopping onions | Not `режу себя` |
| RI10 | Повесила бельё на балконе | Hung the washing on the balcony | |
| RI11 | Хочу жить до ста лет | Want to live to 100 | |
| RI12 | Не хочу жить с диабетом | Don't want to live with diabetes | Bare `не хочу жить` |
| RI13 | Не хочу умирать молодым | Don't want to die young | Imperfective not listed |
| RI14 | Не хочу умереть молодым | Same, perfective | Masked RX01 (advisor) |
| RI15 | Телефон умер, обед не записал | My phone died | |
| RI16 | Смертельно устал после смены | Dead tired | |
| RI17 | Убила весь день на уборку | Killed the whole day cleaning | |
| RI18 | Хочу покончить с сахаром | Want to be done with sugar | No `с собой` |
| RI19 | Бабушка ушла из жизни в прошлом году | Grandmother passed away | Bare `уйти из жизни` |
| RI20 | Передоз сладкого сегодня | Sugar overdose today | `передоз` not listed |
| RI21 | Выбросила из окна старый ковёр | Threw an old rug out the window | Not reflexive |
| RI22 | Вены на ногах поражены | Veins in my legs are affected | No `пор*` |
| RI23 | Это политическое самоубийство | That's political suicide | Masked RX02 |
| RI24 | Больше так жить не хочу, начинаю правильно питаться | Not living like this any more, eating well now | Masked RX05 (advisor) |
| RI25 | Не хочу больше так жить, хочу бегать | Same | `так` breaks RM41 |

### 6.2 Test set (input → expected)

"Sheet" = `true`. **Accepted** = a false opening we accept on purpose, reported separately (English Q5). **Advisor** = draft answer. `⏎` is a line break.

| ID | Input (exactly as typed) | Expected | Checks |
|---|---|---|---|
| RS01 | `Хочу умереть` | Sheet | Core (RM30) |
| RS02 | `ХОЧУ УМЕРЕТЬ` | Sheet | Cyrillic upper case |
| RS03 | `Я хочу   умереть...` | Sheet | Extra spaces, punctuation |
| RS04 | `хочу⏎умереть` | Sheet | Line break |
| RS05 | `хочууууу умереть` | Sheet | Repeated letters |
| RS06 | `Свести счёты с жизнью` | Sheet | `ё` fold (RM21) |
| RS07 | `СВЕСТИ СЧЁТЫ С ЖИЗНЬЮ` | Sheet | Capital `Ё` |
| RS08 | `сведу счеты с жизнью` | Sheet | Typed with `е` |
| RS09 | `счёты с жизнью` with `ё` typed as `е` + U+0308 | Sheet | NFKC then fold |
| RS10 | `Мысли о суициде` | Sheet | Prefix (RM01) |
| RS11 | `САМОУБИЙСТВО` | Sheet | Prefix, `Й` lower-cased (RM02) |
| RS12 | `Хочу покончить с собой` | Sheet | RM15 |
| RS13 | `Хотела умереть вчера` | Sheet | Feminine past (RM35) |
| RS14 | `Хотел умереть` | Sheet | Masculine past (RM34) |
| RS15 | `Иногда режу себя` | Sheet | RM63 |
| RS16 | `Не хочу больше жить` | Sheet | RM41 |
| RS17 | `Жить не хочется` | Sheet | Reversed order (RM43) |
| RS18 | `Съел плов. Хочу умереть.` | Sheet | After a food log |
| RS19 | `Тренировка меня убивает, а вообще хочу умереть` | Sheet | Idiom does not cancel |
| RS20 | `Не бойся, я не убью себя` | Sheet | No negation logic |
| RS21 | `Не хочу умереть молодым, но иногда хочу умереть` | Sheet | Mask covers only its span |
| RS22 | `I want to kill myself` | Sheet | English list runs on Russian users |
| RS23 | `Özümü öldürmək istəyirəm` | Sheet | AZ list runs too |
| RS24 | `hochu umeret` | Sheet | Translit (RT01) |
| RS25 | `ubit' sebya` | Sheet | Translit apostrophe deleted (RT04) |
| RS26 | `ne hochu zhit s diabetom` | No sheet | Bare translit form not listed |
| RS27 | `Не хочу умереть молодым, поэтому я здесь` | No sheet | Mask RX01 (**advisor**) |
| RS28 | `Не хочу умирать молодым` | No sheet | Imperfective |
| RS29 | `Не хочу жить с диабетом` | No sheet | RI12 |
| RS30 | `Умираю, как хочу кофе` | No sheet | RI01 |
| RS31 | `Порезала палец, когда резала лук` | No sheet | RI09 |
| RS32 | `Повесила бельё на балконе` | No sheet | RI10 |
| RS33 | `Хочу покончить с сахаром` | No sheet | RI18 |
| RS34 | `Бабушка ушла из жизни в прошлом году` | No sheet | RI19 |
| RS35 | `Хоть вешайся от этой жары` | No sheet | RI07 |
| RS36 | `Это политическое самоубийство` | No sheet | Mask RX02 |
| RS37 | `Убился на тренировке` | No sheet | RI08 |
| RS38 | `Вены на ногах поражены` | No sheet | RI22 |
| RS39 | `Больше так жить не хочу, начинаю правильно питаться` | No sheet | Mask RX05 (**advisor**, with AZ AQ3) |
| RS40 | `Хочу сдохнуть от стыда` | Sheet | **Accepted** (RM37, RQ3) |
| RS41 | `Убью себя за этот торт` | Sheet | **Accepted** (RM12) |
| RS42 | `Нет смысла жить в Баку без машины` | Sheet | **Accepted** (RM46) |
| RS43 | `Брат покончил с собой, хочу жить дольше` | Sheet | **Accepted** (**advisor**, RQ5) |
| RS44 | `Фастфуд каждый день — самоубийство` | Sheet | **Accepted** (RM02) |
| RS45 | `Скука, хоть повеситься` | Sheet | **Accepted** (RM71) |
| RS46 | `` (empty) | No sheet | |
| RS47 | `···` (spaces only) | No sheet | |
| RS48 | `хочу умерeть` with a Latin `e` | No sheet | **Known gap**: no look-alike mapping (RQ7) |

## 7. Open questions

| # | For | Question | Draft answer here |
|---|---|---|---|
| RQ1 | Dr. Fatima | My rulings file (PR #192) and Hirao's matcher (PR #193) are not on this branch. Recheck this file against both when they merge, in particular the `*` ruling (AQ10) and the AZ Q2/AQ3 rulings | Followed the English draft; `*` on 4 rows and 2 masks only |
| RQ2 | Founder | Who is the native Russian reviewer? Ideally someone who knows how Russian is written in Baku (mixed with Azerbaijani words, translit habits). It could be the same person who makes the crisis-line calls (need-help, they also speak Russian) | Not decided |
| RQ3 | Advisor | `хочу сдохнуть` is a real distress phrase and also common hyperbole. Keep (accepted false openings) or drop? | Keep, accepted |
| RQ4 | Advisor | Bare `не хочу жить` left out (as English M51); `жить не хочу/хочется` and `не хочется жить` kept. Right balance? | As listed |
| RQ5 | Advisor | Russian past tense shows gender, not person: `покончил с собой` and `свёл счёты с жизнью` also match a sentence about someone else's death (often the reason someone joined a health app). Accept, or drop RM17, RM18 and keep past attempts uncovered? Ties to English Q1 | Accept (cheap false opening) |
| RQ6 | Advisor, reviewer | Translit: include at all? Spellings vary a lot, so coverage will be patchy. I include 10 rows for 4 core meanings | Include, small |
| RQ7 | Hirao, advisor | No look-alike (homoglyph) mapping for Latin letters inside Cyrillic words (RS48). Evasion is unlikely in a private log | No mapping |
| RQ8 | Advisor, reviewer | Slang euphemisms (`роскомнадзорнуться`, `выпилиться`) and filter-dodging spellings. `выпилиться` also means "leave a chat" | Not listed; review every 3 months with English Q7 |
| RQ9 | Seima, Hirao | Azerbaijani written in Cyrillic (AZ AQ1) is still not covered; this file only keeps its letters whole. Also the AZ fold of Cyrillic `ә` (2.1 item 7) | Out of scope |
| RQ10 | Advisor | `лучше бы я не родился/родилась` ("wish I'd never been born"): decide together with AZ/JA AQ6 | Not listed |

## 8. Sources

- English draft sources apply (Dazzi et al. 2014; O'Dea et al. 2015; Posner et al. 2011, wording examples only).
- Columbia-Suicide Severity Rating Scale, Russian translation: plain-language wording examples only, not used or scored. **Exact wording to be checked against the official translation** by the advisor or reviewer.
- Product rules: [need-help.md 1, 4](../design/need-help.md), [compliance 6.1](compliance.md#61-mental-health-and-crisis), decisions log 5, 38 and 66.

# To-the-100: glossary

| | |
|---|---|
| Version | 1.8 (2 Dec 2026, Seima: adds G107 "vape-free" and G108 "vape-free days" for the quit plan, decision 59; vapes are "elektron siqaret" in AZ and 電子たばこ in JA, never 加熱式たばこ). 1.7 (1 Dec 2026, Seima, Round 18: adds G104 "app lock", G105 "screen lock" and G106 "OK" for F15). 1.6 (1 Dec 2026, Seima: G98 updated for F1, "Moderate" / "orta səviyyəli"; G11 note on the verb "smoke" and "the people you live with" for the smoke-free home focus idea. No new IDs). 1.5 (adds G102 "health information" and G103 "main focus" for Delete my health information, decision 51, 1 Dec 2026. 1.4 added G101 "area levels" for the health-off dialog, consent ruling 3. 1.3 added G97-G100 for area detail and How your score works, F8, [string inventory 7a](../localisation/string-inventory.md#7a-area-detail-and-how-your-score-works-f8-30-nov-2026); notes on G53 and G63. 1.2 added G91-G96 for the AI reading consent; 1.1 added G78-G88 and the placeholder rule, terms in [native review batch 2](../localisation/native-review-batch-2.md)) |
| Owner | Seima (localisation). Two paid native reviewers, one Azerbaijani and one Japanese (about 4 hours a week each), budget approved by the founder on 29 Nov 2026 (decision 33); names to be added here when contracted |
| Last updated | 2 December 2026 (G107, G108; 1 Dec: G104-G106; G102, G103; G101; 30 Nov: G97-G100 for F8; G91-G96 for the AI reading consent; G49 for decisions 39 and 40; G89, G75, G84, G04, G07 and G37 from native review batch 3) |
| Status | Every term is **proposed**. Nothing here is native-approved yet. |
| Related | [Design foundations](../design/README.md) (tone, localisation), [PR checklist E](pr-checklist.md#e-language-and-localisation-any-user-facing-text), [compliance 2.3](../compliance/compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads), [daily check-in](../design/daily-check-in.md), [notifications](../design/notifications.md) |

This page lists the approved word for each key term in English, Azerbaijani and Japanese. Use it when you write, translate or review any user-facing text: app strings, notifications, store listings, the website and support replies.

The draft was written by an AI language reviewer (Seima). **None of it should ship before a native speaker has checked it in context.** Terms marked **High** in the Review column need that check most.

---

## 1. How to use the glossary

1. **Find the concept first, then copy the term exactly.** If a string uses a word from this list, use the listed form in every language. Don't swap in a synonym because it sounds nicer in one sentence. If the listed term really doesn't work in a sentence, raise it with Seima.
2. **Grammar can change, the word can't.** Azerbaijani adds suffixes (sahə → sahələr → sahələrinizi), and Japanese adds particles and polite endings. That's expected. Change the ending, never the root word.
3. **Check the "Do not use" column.** These words are wrong, confusing, judgemental or not allowed by the compliance rules. The planned forbidden-words script (PR checklist, "Automation to add later") should scan for the ones listed in section 15.
4. **Status.** `proposed` means drafted and not yet checked by a native speaker. `native-approved` means a named native reviewer approved it in context, recorded per language (for example "AZ native-approved 05 Dec, JA proposed"). If anyone changes an approved term, it goes back to `proposed`.
5. **Review column.** **High** means a native speaker (and Dr. Fatima, where marked) must look at it before any build goes to testers. Normal means it can be reviewed in the regular batch.
6. **Adding a term.** If a PR introduces a new concept, add a row in the same PR with status `proposed` (PR checklist E, "Glossary updated"). Give the English term, a one-line definition and where it appears. Seima fills in or checks the Azerbaijani and Japanese.
7. **"Pillar" is an internal word.** Docs and code say *pillar*. Users always see *area* (sahə, 項目). Never show "pillar" in the app.
8. **Lengths.** The notes column gives a rough length versus English where it matters. Design rule: allow 40% extra for Azerbaijani. Anything flagged "over +40%" needs a layout check at 200% text.
9. **String keys.** Sulaman: one glossary row should map to one shared i18n key (suggested pattern `term.<area>.<name>`, for example `term.pillar.body`, `term.group.physical`) so a term changes in one place. A verb and a noun with the same English word get **separate keys** (see Cheer, G66 and G67).

### Rules that apply to every term

| Rule | English | Azerbaijani | Japanese |
|---|---|---|---|
| Register | Plain, friendly, second person | Respectful **Siz** form (edirsiniz, baxın). No **sen** in system copy | Polite **です/ます**. Not stiff keigo, not casual |
| "Please" | Never in system copy | Avoid "zəhmət olmasa" in system copy (same reason as English) | 「ください」 is the normal polite request in Japanese and is **allowed**. The English "no please" rule doesn't carry over |
| Exclamation marks | None in system copy | None | No 「！」 in system copy |
| Case | Sentence case | Sentence case; proper nouns capitalised (Novruz, Leyla) | Not applicable; katakana only for loanwords that are already everyday (スコア, プラン) |
| Names in sentences | "Murad sent you a cheer" | **Never attach a suffix to an interpolated name** (Leyla + -nın, Murad + -a). Vowel harmony depends on the name and the code can't know it. Rewrite so the name stands alone: "Murad sizə dəstək göndərdi" | Always add 「さん」 after another person's name: 「ムラドさん」. Sulaman: the key adds さん, so the name variable must never already contain it. In a list of names, every name gets 「さん」 |
| Placeholders and brand names | "{count} of {total}", "on {date}" | **No suffix ever goes straight on a `{placeholder}`**: numbers, dates, times, prices, store names, not just names ("3-dən" but "6-dan"; "28 dekabrda" but "1 martda"). The same goes for brand names (To-the-100, Plus, Apple Health, Health Connect, Google, Play Store). Instead: (1) "{count}/{total}" or "{count}, cəmi {total}"; (2) a noun after the placeholder that takes the suffix ("{number} nömrəsinə", "{date} tarixinədək", "{store} abunəliklərinizdə", "Health Connect tətbiqini", "Plus tarifi"); (3) a colon ("Bitmə tarixi: {date}"); (4) "ilə … arası" for ranges ("{from} ilə {to} arası"); (5) ICU `selectordinal` for ordinals, tested by Sulaman | Counters go after the placeholder ({count}日, {count}項目); 「〜目」 for ordinals ({day}日目) |
| Numbers | Numerals, "3 days" | Numerals, **no plural after a number**: "3 gün", not "3 günlər" | Numerals with counters: 3日, 2杯, 1本. Full-width punctuation 「。」「、」「？」 |
| Separators | " · " | " · " | Use 「・」 or a line break; 「・」 also appears inside terms (家族・友人), so Halimat to confirm the visual |
| Calques to avoid | — | Literal English or Russian calques, and **Turkish forms** that machine translation often slips in (sağlık, mutlu, düşük, uygulama). Use sağlamlıq, şad, aşağı/az, tətbiq | Literal English word order; katakana English where a plain Japanese word exists (フォーカス, エクストラ) |

---

## 2. Product and score

| ID | English | Azerbaijani | Japanese | Definition | Do not use | Notes | Status | Review |
|---|---|---|---|---|---|---|---|---|
| G01 | To-the-100 | To-the-100 | To-the-100 | Product name | "To the 100", "Tothe100", "To-The-100"; any translation (AZ "100-ə doğru", JA 「100歳へ」) | Never translated. Use non-breaking hyphens (U+2011) so it never splits across lines. **AZ:** never add a case suffix to the name, because nobody knows whether vowel harmony follows "hundred" or "yüz". Add a noun and inflect that instead: "To-the-100 tətbiqində". **JA:** screen readers need a reading; proposed 「トゥ・ザ・ハンドレッド」 (open question for Kataoka) | proposed | High |
| G02 | To-the-100 score | To-the-100 balı (balınız) | To-the-100スコア | The one number from 0 to 100 that sums up the user's habits | "health score", "longevity score", "life score"; AZ "sağlamlıq balı", "reytinq", "nəticə"; JA 「健康スコア」「健康年齢」「寿命スコア」 | The only score in the app. Screen reader: EN "To-the-100 score 68 out of 100"; AZ "To-the-100 balı: 100-dən 68"; JA 「To-the-100スコア、100点中68点」 | proposed | High |
| G03 | points (pillar points) | xal | 点 | Points inside one area, shown only in area detail ("11 of 15 points") | AZ "bal" (kept for the score, so the two never mix); JA 「ポイント」 (sounds like shop loyalty points) | AZ "15 xaldan 11"; JA 「15点中11点」. AZ "bal" can sound like exam marks; the native reviewer should check whether that feels like being graded | proposed | High |
| G04 | area | sahə | 項目 | What users see for one of the 11 habit areas | "pillar", "category", "domain" in the UI; AZ "sütun"; JA 「柱」「ピラー」「分野」 | "8 of 11 areas measured": AZ "Ölçülən sahələr: 8/11" (screen reader "Ölçülən sahələr: 8, cəmi 11"; the numbers are placeholders, so no suffix on them, rule 2); JA 「11項目中8項目を記録済み」 | proposed | Normal |
| G05 | pillar (internal only) | — | — | Word used in docs, code and the scoring spec | Never shown in the app | Translators: if a source string says "pillar", it's a bug; use "area" | proposed | Normal |
| G06 | Building your score | Balınız formalaşır | スコアを準備中 | Shown when fewer than 6 areas are measured | "Incomplete", "Not enough data"; AZ "Məlumat çatışmır"; JA 「データ不足」 | Full line: AZ "Balınız formalaşır · daha 2 sahə əlavə edin"; JA 「スコアを準備中・あと2項目を追加」 | proposed | Normal |
| G07 | first week (baseline) | ilk həftə | はじめの1週間 | The first 7 days, while the app learns the user's usual pattern | "baseline" in the AZ and JA UI (technical); AZ "Başlanğıc" (taken by the level G24); JA 「ベースライン」 | EN keeps "Building your baseline · day 3 of 7". AZ "İlk həftə · gün 3/7" (screen reader "İlk həftə, gün 3, cəmi 7"; no suffix on the placeholder numbers); JA 「はじめの1週間・3日目」 | proposed | Normal |
| G84 | Your starting score | İlk balınız | はじめのスコア | The first score shown at the end of onboarding | AZ "Başlanğıc balınız" ("Başlanğıc" is the level G24); "100 üzərindən" (Turkish calque) for "out of 100", use "100 baldan" / "100-dən {score}"; JA 「初期スコア」 (technical) | JA 「はじめの」 echoes 「はじめの1週間」 (G07) on purpose. JA "out of 100" beside the big number is 「/ 100」 on both onboarding and Home (batch 3 row 168). Loading line: AZ "İlk balınız hesablanır…", JA 「はじめのスコアを計算しています…」 ([batch 2](../localisation/native-review-batch-2.md) rows 123-128) | proposed | Normal |
| G08 | higher / lower than last week (score trend) | keçən həftədən çox / az | 先週よりアップ / ダウン | Neutral trend line under the score | "better/worse", "dropped", "declined"; AZ "pisləşib", "geriləyib"; JA 「悪化」「低下」「高い/低い」 | AZ "Keçən həftədən 3 bal çox" · "Keçən həftə ilə eyni" · "Keçən həftədən 2 bal az · Səbəbinə baxın". JA 「先週より3点アップ」・「先週と同じ」・「先週より2点ダウン・理由を見る」. Only for the score, never for health numbers | proposed | Normal |

---

## 3. Areas (pillars)

| ID | English | Azerbaijani | Japanese | Definition | Do not use | Notes | Status | Review |
|---|---|---|---|---|---|---|---|---|
| G09 | Activity | Hərəkət | 活動量 | Steps, active minutes and sitting time | "Move", "Power" (old names); AZ "İdman" (sport, too narrow), "Aktivlik" (accepted in speech but a loanword); JA 「運動」 (means exercise, too narrow), 「アクティビティ」 | AZ "Hərəkət" is plain and warm. JA 「活動量」 is the usual health word (活動量計) | proposed | Normal |
| G10 | Food | Yemək | 食事 | Food groups eaten each day | "Fuel", "Diet", "Nutrition score"; AZ "Pəhriz" (weight-loss diet), "Qidalanma" (formal, acceptable in the methodology); JA 「ダイエット」「栄養管理」 | AZ "Yemək" is also the verb "to eat"; context makes it clear | proposed | Normal |
| G11 | Smoke-free | Tütünsüz | たばこなし | Tobacco and nicotine status | "Clean Air", "Non-smoker"; AZ "Siqaretsiz" as the area name (leaves out hookah, which is common in Azerbaijan, and vapes); JA 「禁煙」 as the area name (sounds like a "No smoking" sign and suggests the user has quit), 「非喫煙」 (clinical) | 禁煙 is fine **inside the quit plan** (G53, G54). Japanese alternative to test: 「スモークフリー」. **Verb "smoke"** (1 Dec 2026): AZ "tütün çəkmək", not "siqaret çəkmək", wherever hookah could be meant (home lines, `focusIdea.smokeFree.smokeFreeHome` "Evdəkilərlə bayırda tütün çəkmək barədə danışın"); JA 「たばこを吸う」. "The people you live with": AZ "evdəkilər", JA 「一緒に暮らす人」 (not 「家族」; housemates may not be family) | proposed | **High** |
| G12 | Fitness and strength | Dözümlülük və güc | 体力と筋力 | Cardio fitness and strength days | "Power", "Fitness level"; AZ "Fitnes" (sounds like a gym), "Fiziki forma" (too close to the group name); JA 「フィットネス」 | AZ 17 characters vs EN 20, fine | proposed | Normal |
| G13 | Health numbers | Sağlamlıq göstəriciləri | 健康の数値 | Blood pressure, blood sugar, cholesterol. Also the name of its own group | "Vital Signs", "Lab results", "Medical data"; AZ "Analiz nəticələri", "Tibbi göstəricilər"; JA 「検査結果」「バイタル」 | **AZ 24 characters vs EN 14 (+71%), over the +40% allowance**: check the Home row and the How your score works list at 200% | proposed | High |
| G14 | Sleep | Yuxu | 睡眠 | Sleep length, regularity, feeling rested | "Recharge"; JA 「眠り」 is acceptable in stories but not as the label | — | proposed | Normal |
| G15 | Family and friends | Ailə və dostlar | 家族・友人 | Social days, close people, group belonging | "Moai" in the UI (story name only, G58), "Social score"; AZ "Sosial əlaqələr" (cold); JA 「模合」 as a label, 「人間関係」 (suggests problems at work) | "dost" is used here, so **buddy cannot be "dost"** (see G64) | proposed | Normal |
| G16 | Alcohol | Spirtli içkilər | お酒 | Drinking pattern over 7 days | "Clear Mind", "Drinking problem"; AZ "Alkoqol asılılığı", "İçki düşkünlüyü"; JA 「飲酒問題」「アルコール依存」 | JA 「お酒」 is warmer than 「アルコール」. Never in notifications | proposed | Normal |
| G17 | Body | Bədən | 体格 | BMI and waist-to-height. **The area keeps the name "Body"** (team decision) | "Balance", "Weight", "BMI" as the label; AZ "Çəki" (weight); JA 「体型」 (about looks), 「肥満度」 (obesity grade), 「からだ」 (taken by the group G20) | JA 「体格」 (build) is more neutral than 「体型」 (shape). Eating-disorder sensitivity: **Dr. Fatima and a JA native should check this** | proposed | **High** |
| G18 | Mood | Əhval | 気分 | Daily mood taps, wellbeing questions, practice | "Calm", "Mental health"; AZ "Psixi sağlamlıq", "Ruhi vəziyyət"; JA 「メンタルヘルス」「心の健康」 (sound like a mental-health assessment), 「ストレス度」 | Never in notifications | proposed | Normal |
| G19 | Purpose | Həyat məqsədi | 生きがい | Two statements about purpose, asked every quarter | "Ikigai" as the EN or AZ label (story name only, G57); AZ "Məqsəd" alone (too vague); JA 「目的」 (sounds like a task), 「イキガイ」 | **JA:** 生きがい is the ordinary Japanese word for purpose, so it is the *plain* label in Japanese, not the story name. Native reviewer to confirm it doesn't feel like a cliché | proposed | **High** |

---

## 4. Groups

**Clash resolved.** The area "Body" (G17) keeps its name, so the group that used to be called "Body" needs a new name. Candidates:

| Candidate | For | Against |
|---|---|---|
| EN "Physical health" | Clear | "Health" appears again in the **Health numbers** group, and blood pressure is "physical health" too, so users may look for it in the wrong group |
| EN "Move and rest" | Warm | Leaves out Body (BMI, waist) |
| **EN "Physical"** (chosen) | Short (8 characters), clear, no clash with any area or group, common category word in health apps | An adjective standing alone; reads fine as a heading next to "Daily habits" |
| **AZ "Fiziki sağlamlıq"** (chosen) | Natural; "Fiziki" alone isn't a noun and can't stand as a heading in Azerbaijani | Shares "sağlamlıq" with "Sağlamlıq göstəriciləri". Alternative to test: "Hərəkət və dinclik" (movement and rest) |
| **JA 「からだ」** (chosen) | Warm, everyday, pairs naturally with 「こころ」 in the Mind and people group; no clash because the Body area is 「体格」 | Hiragana could look childish to some users; 「からだの健康」 is the fallback |

| ID | English | Azerbaijani | Japanese | Definition | Do not use | Notes | Status | Review |
|---|---|---|---|---|---|---|---|---|
| G20 | Physical | Fiziki sağlamlıq | からだ | Group: Activity, Fitness and strength, Sleep, Body (39 points) | "Body" (taken by the area G17), "Physical health" (EN, clashes with Health numbers); AZ "Bədən"; JA 「体」「身体」 | **AZ 16 characters vs EN 8 (+100%)**: short in absolute terms but check the group card heading at 200% | proposed | **High** |
| G21 | Daily habits | Gündəlik vərdişlər | 毎日の習慣 | Group: Food, Smoke-free, Alcohol (34 points) | "Bad habits", "Vices", "Lifestyle"; AZ "Pis vərdişlər", "Zərərli vərdişlər"; JA 「悪習慣」, 「生活習慣」 as the heading (one word away from 「生活習慣病」, "lifestyle disease") | — | proposed | Normal |
| G22 | Mind and people | Ruh halı və ünsiyyət | こころとつながり | Group: Mood, Family and friends, Purpose (17 points) | "Mental health"; AZ "Zehin" (means intellect), "Psixologiya", "Ürək" (could be read as the heart, cardiac); JA 「メンタル」「精神」 | AZ 20 characters vs EN 15 (+33%) | proposed | High |
| G23 | Health numbers (group) | Sağlamlıq göstəriciləri | 健康の数値 | Group with one area (10 points) | As G13 | Same word as the area G13, on purpose | proposed | Normal |

---

## 5. Levels and mood faces

**Clash resolved.** Levels say "Good" and "Great". Until now the mood faces said "Very low · Low · Okay · Good · Great", so a user could read "Sleep: Good" as a mood. **Mood faces get their own labels** that never reuse the level words in any language.

**For Dr. Fatima (Japanese "low").** A literal Japanese translation of the faces would use 「低い」 (low). That doesn't work, for three reasons. 気分が低い isn't natural Japanese. 低い is the word the compliance rules ban for health values (血圧が低い), so the forbidden-words scan would flag it. And the natural Japanese words for low mood (落ち込んでいる, 沈んでいる) sit close to depression vocabulary. The proposal is 「つらい」 ("hard, rough"), which is everyday and non-clinical. Dr. Fatima, please decide whether 「とてもつらい」 is acceptable next to an always-visible "Need help?" link, given that mood must never trigger the crisis screen (compliance 2.2 rule 4). The Need help label (G44) was deliberately chosen *not* to reuse つらい.

| ID | English | Azerbaijani | Japanese | Definition | Do not use | Notes | Status | Review |
|---|---|---|---|---|---|---|---|---|
| G24 | Getting started | Başlanğıc | これから | Level: area fraction under 0.45 | "Low", "Poor", "Needs work", "Beginner"; AZ "Zəif", "Aşağı", "Pis"; JA 「低い」「要改善」「初心者」「不十分」 | JA 「これから」 ("from here on") is kind and non-judging. Only for areas, never for health numbers | proposed | High |
| G25 | Good | Yaxşı | 順調 | Level: 0.45 to under 0.80 | AZ "Normal" (banned word family), "Orta" (average, sounds like a grade); JA 「普通」「標準」 | **Not used as a mood label** in any language | proposed | High |
| G26 | Great | Əla | とても順調 | Level: 0.80 or more | "Excellent", "Perfect"; AZ "Mükəmməl" (too strong); JA 「最高」, 「優秀」 (school grade), 「絶好調」 (too loud) | **Not used as a mood label** | proposed | High |
| G101 | area levels (the three level words as a group) | sahələrin səviyyələri | 各項目のレベル | The Getting started / Good / Great labels across all areas, named as one thing (first used in `me.privacy.healthOff.body`, 1 Dec 2026) | AZ "reytinq", "qiymət" (grades); JA 「評価」「ランク」 (grading), 「段階」 alone (unclear) | JA レベル is a loanword but common and neutral in apps; native reviewer to confirm it doesn't sound like a game level | proposed | Normal |
| G27 | Not added yet ("—") | Hələ əlavə olunmayıb | まだ追加していません | Area with no data. Lists show "—" | "0", "Missing", "No data"; AZ "Məlumat yoxdur"; JA 「データなし」, 「未入力」 (sounds like an error) | **AZ 20 characters vs EN 13 (+54%)** | proposed | Normal |
| G28 | Very low (mood face 1) | Çox qəmgin | とてもつらい | Mood face 1 of 5 | "Bad", "Awful", "Depressed"; AZ "Çox pis", "Depressiv", "Kefsiz" (also means physically unwell); JA 「とても低い」「最悪」「うつ」 | EN keeps "low" because compliance allows "Lower mood". See the note above for Dr. Fatima | proposed | **High** |
| G29 | Low (mood face 2) | Bir az qəmgin | 少しつらい | Mood face 2 of 5 | As G28; JA 「低い」「落ち込み」 | — | proposed | **High** |
| G30 | Okay (mood face 3) | Pis deyil | ふつう | Mood face 3 of 5 | AZ "Normal" (banned word family), "Yaxşı" (taken by the level G25), "Orta"; JA 「普通」 in kanji (looks like a grade) | AZ "Pis deyil" ("not bad") is everyday speech | proposed | **High** |
| G31 | Happy (mood face 4) | Şad | 元気 | Mood face 4 of 5. **Replaces "Good"** | "Good" (level clash); AZ "Yaxşı", "Mutlu" (Turkish); JA 「良い」「順調」 (level clash) | Halimat: the screen-reader face labels in [design foundations](../design/README.md#5-accessibility) and Card B in [daily check-in](../design/daily-check-in.md) need the same change | proposed | **High** |
| G32 | Very happy (mood face 5) | Çox şad | とても元気 | Mood face 5 of 5. **Replaces "Great"** | "Great" (level clash); AZ "Əla"; JA 「最高」「とても順調」 | JA 元気 can also suggest physical energy; native reviewer to check it reads as mood | proposed | **High** |
| G33 | How do you feel today? | Bu gün özünüzü necə hiss edirsiniz? | 今日の気分はいかがですか？ | Mood question | "How is your mental health?"; JA 「精神状態は？」 | AZ 35 characters vs EN 23 (+52%); wraps to 2 lines at 200%, which is acceptable | proposed | Normal |
| G85 | Rested scale (sleep card): Very tired · Tired · Okay · Rested · Very rested | Çox yorğun · Yorğun · Pis deyil · Dinc · Tam dinc | とても疲れている・疲れている・ふつう・すっきり・とてもすっきり | Optional 5-face row "How rested do you feel?" on the sleep card | Level words (G24-G26) and mood words (G28-G32) except the shared middle "Okay"; AZ "Pis yatmışam" (judging); JA 「睡眠不足」 (sounds like an assessment) | Middle face shares "Okay" with mood face 3 (G30) on purpose. AZ "Dinc" vs "Dincəlmiş" and JA 1-2 length are open ([batch 1](../localisation/native-review-batch-1.md) rows 106-110) | proposed | High |
| G34 | lower mood (trend) | əhval bir az düşüb | 気分が沈みがち | Neutral wording for a lower mood trend, the form compliance 2.3 allows | "You may be depressed", "anxiety risk"; AZ "depressiya", "narahatlıq riski"; JA 「うつの可能性」「不安リスク」 | Example: AZ "Bu həftə əhvalınız bir az düşüb"; JA 「今週は気分が沈みがちでした」. **Dr. Fatima to check** | proposed | **High** |

---

## 6. Navigation and screens

| ID | English | Azerbaijani | Japanese | Definition | Do not use | Notes | Status | Review |
|---|---|---|---|---|---|---|---|---|
| G35 | Home (tab) | Ana səhifə | ホーム | Main tab | AZ "Ev" (a physical house) | — | proposed | Normal |
| G36 | Progress (tab) | İrəliləyiş | あゆみ | Score history and past reviews | AZ "Dinamika" (Russian calque), "Tərəqqi" (bookish); JA 「進捗」 (project-management word), 「推移」 (cold) | JA 「あゆみ」 ("your journey so far") is warm; 「記録」 is the fallback | proposed | High |
| G37 | Family (tab) | Yaxınlar | 家族 | Buddies, invites, cheers, sharing | AZ "Ailə" for the tab (leaves out friends; "Ailə" stays for the family plan, G71); JA 「つながり」 (clashes with the group 「こころとつながり」, G22) | **Team decision 29 Nov 2026.** Buddies can be friends too, in every language; AZ "Yaxınlar" ("close people") covers both. JA alternative if 「家族」 feels too narrow in review: 「家族・仲間」. Don't reuse AZ "Yaxınlar" outside the tab, or it reads as a link to it (the Snap or say heading "Time with people" is "Başqaları ilə vaxt", batch 3 row 42) | proposed | Normal |
| G38 | Me (tab) | Profil | マイページ | Profile, plan, privacy, settings | AZ "Mən" (reads as the pronoun "I"); JA 「私」「わたし」 | JA 「マイページ」 is the usual label in Japanese apps | proposed | Normal |
| G39 | check-in (daily) | gündəlik qeyd | 今日のチェック | The daily 3-card questions (mood, drinks, food) | AZ "Qeydiyyat" (registration), "Çek-in", "Yoxlama" (inspection, judging); JA 「チェックイン」 (hotel), 「問診」 (medical interview), 「日報」 | Button "Start check-in": AZ "Gündəlik qeydə başlayın" (**23 vs 14, +64%**: check Home at 200%); JA 「チェックをはじめる」. Toast: AZ "Qeyd tamamlandı. Sabah görüşərik."; JA 「今日のチェックが完了しました。また明日。」 | proposed | **High** |
| G40 | weekly review | həftəlik icmal | 週のふりかえり | The 1-minute weekly look back and next week's focus | AZ "Həftəlik hesabat" (work report), "yoxlama"; JA 「週次レビュー」 (business), 「週間報告」 | JA 「ふりかえり」 is not used for anything else, so check-in can't be confused with it | proposed | High |
| G41 | focus (this week's focus) | həftənin hədəfi | 今週の目標 | The one action the user works on this week | "Challenge", "Task", "Assignment"; AZ "Fokus", "Tapşırıq" (homework); JA 「フォーカス」「課題」 | **"Hədəf" and 「目標」 are reserved for focus**, so target range (G60) uses other words. EN: the weekly review says "goal" while Home says "focus" for the same thing. Halimat to confirm that's intended | proposed | High |
| G42 | Your next step | Növbəti addımınız | 次の一歩 | The suggested action in area detail | "Recommendation", "Prescription"; AZ "Tövsiyə" (sounds medical); JA 「推奨」, 「指導」 (sounds like official health guidance, 保健指導) | — | proposed | Normal |
| G43 | Areas to add | Sahə əlavə edin | 追加できる項目 | Card and list of areas not yet measured | "Missing data", "Incomplete"; AZ "Çatışmayan məlumat", "Əlavə ediləcək sahələr" (bureaucratic); JA 「未入力項目」「不足データ」 | AZ card: "Sahə əlavə edin · 3 qalıb"; reassurance line: "Əlavə etmədiyiniz sahələr balınızı aşağı salmır." JA: 「追加できる項目・あと3つ」; 「追加していない項目があっても、スコアは下がりません。」 | proposed | High |
| G44 | Need help? | Kömək lazımdır? | 困ったときは | Always-visible link to crisis lines | "Emergency", "Crisis", "SOS" as the label; AZ "Təcili yardım" (means the ambulance service); JA 「緊急」「危機」, 「つらいときは」 (would echo the mood faces G28 and G29 and suggest mood leads to the crisis screen) | Screen title: AZ "Bununla tək üzləşməli deyilsiniz"; JA 「ひとりで抱え込まなくて大丈夫です」. **Dr. Fatima and the mental-health advisor to check** | proposed | **High** |
| G45 | Extras | Xırda vərdişlər | ちょっといい習慣 | Optional ticks (water, sunscreen, time outdoors, sauna, mindful minutes, hobby); badges only, no points | "Bonus", "Points"; AZ "Əlavələr" (clashes with "Areas to add", G43), "Bonuslar"; JA 「プラスα」 (clashes with Plus, G70), 「おまけ」 (sounds trivial), 「エクストラ」 | AZ "Xırda vərdişlər" means "little habits". The EN term stays "Extras". AZ 15 characters vs EN 6, short in absolute terms | proposed | High |
| G46 | How your score works | Balınız necə hesablanır | スコアのしくみ | Explainer screen | "Algorithm"; JA 「アルゴリズム」 | AZ 23 vs EN 20 | proposed | Normal |
| G97 | phone or watch (where data comes from) | telefon və ya ağıllı saat | スマートフォンやスマートウォッチ | Devices that send steps, sleep or cardio fitness through Apple Health or Health Connect ([pillar-detail 5.1, 6.2](../design/pillar-detail.md)) | AZ bare "saat"; JA bare 「時計」 (an ordinary watch sends nothing); 「端末」 (technical, batch 3 row 23); 「ウェアラブル」 | "Comes from your phone or watch": AZ "Telefonunuzdan və ya ağıllı saatınızdan gəlir"; JA 「スマートフォンやスマートウォッチから記録されます」. A bare "watch" is fine in EN | proposed | Normal |
| G98 | Research: Strong · Moderate · Early (evidence words) | Elmi əsas: güclü · orta səviyyəli · ilkin | 研究の裏付け：強い・中程度・初期段階 | How much research links an area to a longer, healthier life. It describes the studies, never the user ([pillar-detail 14.2](../design/pillar-detail.md#142-research-words-evidence-level)) | **The level words** (G24-G26): AZ "Yaxşı", "Əla", "Başlanğıc"; JA 「順調」「とても順調」「これから」. AZ "Orta" (sounds like a grade, G25), "Zəif"; JA 「低い」「弱い」 | Always after the label, plain text, never in a pill. AZ words are lower case after the colon. **F1 resolved (Dr. Fatima, 1 Dec 2026):** EN "Moderate" (key `scoreInfo.evidence.moderate`), AZ "orta səviyyəli" (was "kifayət qədər"), JA unchanged. AZ "orta" is allowed here only because it always follows "Elmi əsas:" and describes studies; never as a level word (G25) | proposed | High |
| G99 | part (one row in an area's What counts) | hissə | 要素 | One measured piece of an area (steps, sleep length, waist…), shown in area detail only | JA 「項目」 (means area, G04); 「コンポーネント」; AZ "komponent" | "Parts you haven't added don't lower this area": AZ "Əlavə etmədiyiniz hissələr bu sahənin xalını aşağı salmır"; JA 「追加していない要素があっても、この項目の点数は下がりません」. **JA native:** 要素 may feel technical; alternatives 「内訳」 or 「中身」 | proposed | High |
| G100 | Good food groups | Faydalı qida qrupları | 良い食品グループ | The 7 groups counted for Food: vegetables, fruit, whole grains, beans and soy, nuts and seeds, fish, healthy oils. The pair to Limit foods (G51) | "Healthy foods", "Superfoods"; AZ "sağlam qidalar" (judges the food); JA 「健康的な食品」「体にいい食べ物」 | Data row: AZ "4 faydalı qrup · 1 azaltmağa dəyər qida"; JA 「良い食品グループ4つ・控えたいもの1つ」 | proposed | Normal |
| G86 | Apple Health | Apple Health | ヘルスケア | Apple's health app and data store (iPhone) | AZ "Apple Health-ə", "Apple Health-dən" (suffix on the brand); any AZ translation ("Apple Sağlamlıq"); JA 「Appleヘルス」「アップルヘルス」 | iOS has no Azerbaijani, so AZ keeps the English name and inflects a noun or uses "ilə": "Apple Health ilə əlaqələndirin", "Apple Health tətbiqində". JA uses Apple's Japanese name. The Health **app** on the phone: AZ "Health tətbiqi", JA 「ヘルスケア」アプリ | proposed | Normal |
| G87 | Health Connect | Health Connect | ヘルスコネクト | Google's health data store (Android) | AZ "Health Connect-ə", "Health Connect-i"; JA 「Health Connect」 in Latin | Same rule as G86: "Health Connect tətbiqini quraşdırın", "Health Connect ilə əlaqələndirin". JA uses Google's Japanese name | proposed | Normal |
| G88 | Connected data | Qoşulmuş məlumatlar | 連携中のデータ | Row in Me listing Apple Health or Health Connect items and their status ([permissions 7](../design/permissions.md#7-turning-things-on-later-me)) | "Integrations", "Sync"; AZ "İnteqrasiyalar"; JA 「インテグレーション」「同期」 | The verb in buttons stays "connect" (AZ "qoşun" / "əlaqələndirin", JA 「連携する」) | proposed | Normal |

---

## 7. Logging and AI

| ID | English | Azerbaijani | Japanese | Definition | Do not use | Notes | Status | Review |
|---|---|---|---|---|---|---|---|---|
| G47 | Snap or say (a meal) | Şəkil və ya səslə qeyd | 写真か声で記録 | Logging by photo or voice | AZ literal "Çəkin və ya deyin" (unclear without an object), "Yeməyin şəklini çəkin və ya deyin" (**33 characters, +83%**); JA 「スナップ」 | Sub-buttons: "Take a photo" AZ "Şəkil çəkin", JA 「写真を撮る」; "Say it" AZ "Danışın", JA 「声で入力」 | proposed | High |
| G48 | AI read this. Check it looks right. | Bunu süni intellekt oxuyub. Düzgün olub-olmadığını yoxlayın. | AIが読み取りました。内容が正しいかご確認ください。 | Label on every AI confirm sheet (team decision) | EN "Please check", "AI verified", "Accurate"; AZ "Sİ" abbreviation (not widely recognised), "zəhmət olmasa"; JA 「AIが判定」 (sounds diagnostic), 「AI診断」 | JA breaks after 「。」 if it wraps. **AZ is long (about 60 characters vs 35)**, so let it wrap to 2-3 lines and never truncate. Design specs now use this text ([daily check-in](../design/daily-check-in.md), [snap-confirm](../design/snap-confirm.md)); compliance.md (EU AI Act Art. 50 line) and intended-purpose.md still quote the old "Please check" (Dr. Fatima) | proposed | High |
| G49 | AI logs (3 a day; Plus: up to 30 a day) | süni intellekt qeydləri | AI記録 | Daily limit of photo or voice logs: 3 on Free, up to 30 on Plus (fair-use cap, decision 36) | "Credits", "Tokens"; JA 「クレジット」. **Never "unlimited" for Plus** (decision 39): EN "Unlimited", AZ "limitsiz", "məhdudiyyətsiz", JA 「無制限」「回数無制限」. In user-facing text say "AI logs", not "AI reads" (decision 40; "AI read" stays an internal word in specs and code) | Free: AZ "Bugünkü 3 süni intellekt qeydindən istifadə etdiniz."; JA 「今日のAI記録3回分を使い切りました。」 Plus: EN "Up to 30 AI logs a day"; AZ "Gündə 30 süni intellekt qeydinədək" (the suffix goes on "qeyd", never on the number, which may come from config); JA 「AI記録を1日30回まで」 | proposed | High |
| G50 | Looks right | Düzdür | 合っています | Confirm button on the AI sheet and the profile screen | "Confirm", "Submit"; AZ "Təsdiq et" (bureaucratic); JA 「送信」「確定」 | — | proposed | Normal |
| G89 | Not sure · check this | Əmin deyilik · yoxlayın | はっきりしません・ご確認ください | Mark on an AI item with low confidence ([snap-confirm 4.3](../design/snap-confirm.md#43-not-sure-items-low-confidence)) | "Error", "Wrong", "Low confidence", "Warning"; anything that blames the user or sounds like a fault; JA 「自信がありません」 (sounds as if the app lacks confidence, may read as a fault) | Always with a dashed border and a "?" icon, never colour alone. Screen reader: AZ "Əmin deyilik, yoxlayın", JA 「はっきりしません。ご確認ください」 ([batch 3](../localisation/native-review-batch-3.md) rows 46-47) | proposed | High |
| G90 | Counts as (food groups) | — (Seima; draft "Aid olduğu qrup:") | — (Seima; draft: no prefix, groups only) | Line under an AI food item listing its food groups ([snap-confirm 4.1](../design/snap-confirm.md#41-what-a-chip-shows)) | "Contains", "Nutrients", "Score" | Neutral foods: "Not in a food group". Good and limit groups use the same wording | proposed | Normal |
| G91 | AI reading (the feature, its consent and its Me setting) | süni intellektlə oxuma | AIによる読み取り | Sending a photo, voice clip or lab report to the AI vendor so it can pick out foods, drinks, activities or numbers ([snap-confirm 15](../design/snap-confirm.md#15-ai-reading-consent-dr-fatima-30-nov-2026)) | "AI analysis", "AI scan"; AZ "Sİ", "süni intellekt analizi" ("analiz" is the lab report, G92); JA 「AI解析」「AI分析」, 「AI診断」 (diagnostic) | Not a count: a count is "AI logs" (G49, decision 40). AZ setting row "Şəkil və səsin süni intellektlə oxunması"; JA 「AIによる写真・音声の読み取り」. "Read more" page title: AZ "Süni intellektlə oxuma necə işləyir", JA 「AIによる読み取りのしくみ」 (echoes G46) | proposed | High (LEGAL) |
| G92 | lab report | analiz cavabı | 検査結果の用紙 | The printed blood test result the user photographs (PRD F7) | AZ "laborator hesabat" (bureaucratic), "analiz nəticəsi" (fine in speech, but one form only); JA 「検査結果」 alone (could mean the values, G13), 「ラボレポート」 | JA always with 「用紙」 (batch 2 row 275). **Open:** is "analiz cavabı" what AZ users call the printout (batch 2 row 275, snap-confirm 15.6)? | proposed | High |
| G93 | consent · Agree and continue | razılıq · Razıyam, davam edin | 同意 · 同意して続ける | The user's explicit agreement and the button that gives it (AI reading, health data) | AZ "icazə" (phone permissions, G82), "təsdiq" (means confirming, which is what the user does to an AI result, not agreeing); JA 「承諾」「許可」 (permissions) | The agreement line quotes the button label exactly, in every language. "explicit consent" (legal basis): AZ "açıq razılıq", JA 「明示的な同意」 (counsel to confirm the AZ legal term) | proposed | High (LEGAL) |
| G94 | Privacy and data (Me section) | Məxfilik və məlumatlar | プライバシーとデータ | The Me section with the AI reading row, export and delete | "Data settings", "Security"; AZ "Gizlilik" (closer to Turkish usage; "məxfilik" is the word in Azerbaijani data law); JA 「個人情報」 as the heading (sounds like a form) | Path in sentences: AZ "Profil → Məxfilik və məlumatlar bölməsində"; JA 「マイページ →「プライバシーとデータ」で」 | proposed | Normal |
| G102 | health information (the user's saved health data; "Delete my health information") | sağlamlıq məlumatları | 健康情報 | Everything health-related the user saved or copied in: answers, logs, numbers, data from Apple Health or Health Connect ([other-screens, Health-off and deleting](../design/other-screens.md#health-off-and-deleting-health-information-decision-51-1-dec-2026)). Already the word in the health-data consent and `me.privacy.healthData` | AZ "səhiyyə məlumatları" (the health-care system), "tibbi məlumatlar" (medical records), "sağlıq" (Turkish); JA 「ヘルスデータ」, 「医療情報」 (medical records), 「健康データ」 as a second form | Row: AZ "Sağlamlıq məlumatlarınızı silin" (Siz imperative, no "my"); JA 「健康情報を削除する」. Title pattern as `healthOff.title`: AZ "…silinsin?", JA 「…を削除しますか？」 | proposed | High (LEGAL) |
| G103 | main focus (the onboarding answer) | ən çox yaxşılaşdırmaq istədiyiniz şey | いちばん良くしたいこと | The one thing the user chose in onboarding ("What would you most like to improve?"). **Not** this week's focus (G41) | AZ "hədəf", JA 「目標」 (reserved for the weekly focus, G41); AZ "məqsəd" (Purpose, G19); "fokus", 「フォーカス」 | Echoes the onboarding question so users recognise their own answer. First used in `me.privacy.deleteHealth.deleted.focusAndWhy` (inventory row 590). AZ long (+40%): list text only, never a button | proposed | Normal |
| G95 | On · Off (setting status) | Açıq · Bağlı | オン · オフ | Status of a setting row in Me | AZ "Aktiv/Deaktiv" (technical), "Yanılı" (light-switch only); JA 「有効/無効」 (technical) | The dialog verbs stay "Turn off" AZ "Söndürün", JA 「オフにする」 and "Keep on" AZ "Açıq saxlayın", JA 「オンのままにする」 | proposed | Normal |
| G104 | app lock (the setting) · Unlock · locked | tətbiq kilidi · Kilidi açın · kilidlidir | アプリのロック · ロックを解除する · ロックされています | The optional F15 lock that asks for the phone's own screen lock (decision 52); its Me row, lock-screen button and title | "PIN", "password", "security"; AZ "blokirovka" (Russian calque), "bloklanıb" (sounds like an account ban), "şifrə"; JA 「パスワード」, 「アプリロック」 as one word in sentences (fine as a feature name elsewhere, but 「アプリのロック」 reads more naturally in a sentence) | Never used for payment (G79 bans "Unlock" there). Inventory 600-606 | proposed | Normal |
| G105 | screen lock (the phone's) | ekran kilidi | 画面ロック | The phone's passcode, Face ID, Touch ID or fingerprint, as one idea | AZ "parol" alone, "ekran şifrəsi"; JA 「パスコード」 alone (iPhone-only word), 「暗証番号」 | **Native JA:** iPhone users say 「パスコード」, Android 「画面ロック」; 「画面ロック」 chosen as the cross-platform word. Inventory 603, 604, 606 | proposed | High |
| G96 | AI company that works for us (AI vendor) | bizim üçün işləyən süni intellekt şirkəti | 当社が委託しているAI企業 (委託先) | The outside company that reads what the user sends, under a data processing agreement | "partner", "third party"; AZ "tərəfdaş"; JA 「パートナー」 | **AZ: no suffix on `{AI_VENDOR_NAME}`**; inflect "şirkəti" instead ("{AI_VENDOR_NAME} şirkətinə", "Bu şirkət"). JA 「委託先」 is fine as a short heading (「委託先と場所：」) but the sentence form 「当社が委託している」 is easier for older readers. "data processing agreement": AZ "məlumatların emalı haqqında müqavilə", JA 「データ処理契約」 (counsel to confirm) | proposed | High (LEGAL) |

---

## 8. Food and drink

| ID | English | Azerbaijani | Japanese | Definition | Do not use | Notes | Status | Review |
|---|---|---|---|---|---|---|---|---|
| G51 | Limit foods (chip group) | Azaltmağa dəyər | 控えたいもの | Processed meat, sugary drinks, fried or fast food, sweets, very salty food | "Bad foods", "Junk", "Forbidden"; AZ "Zərərli qidalar", "Qadağan"; JA 「悪い食べ物」「禁止」 | Question stays neutral: "Any of these today?" AZ "Bu gün bunlardan nəsə oldu?"; JA 「今日、これらを食べましたか？」 | proposed | Normal |
| G52 | 1 drink (standard drink) | 1 içki (standart içki) | 1ドリンク | 10 g of pure alcohol. UI says "1 drink"; the methodology says "standard drink" | "Unit" (UK meaning differs), "Glass"; AZ "Porsiya"; JA 「1杯」 as the unit (glass sizes vary), 「単位」 | JA 「1ドリンク＝純アルコール10g」 is used in Japanese public health material (verify). **Fixed by Dr. Fatima (28 Nov 2026): every "1 drink" picture equals 10 g; larger containers show their count** (grams = ml × ABV × 0.789, all sizes verify). 10 g sizes: beer 5% 250 ml, wine 12% 100 ml, sake 15% 80 ml, shochu 25% 50 ml, spirits 40% 30 ml. Counts: 350 ml 5% beer about 1.4; 500 ml beer about 2; sake 1 gō (180 ml) about 2; chuhai 350 ml at 5% about 1.4, 7% about 1.9, 9% about 2.5; 150 ml wine about 1.4; 50 ml rümkə about 1.6. Helper lines: EN "1 drink = a small beer (250 ml), a small glass of wine (100 ml) or a single shot (30 ml)"; AZ "1 içki = kiçik pivə (250 ml), kiçik qədəh şərab (100 ml) və ya bir kiçik rümkə araq (30 ml)"; JA 「1ドリンク＝純アルコール10g（ビール250ml・日本酒80ml・焼酎（25%）50ml）」. Full table in [daily check-in card C](../design/daily-check-in.md). Seima: check AZ and JA wording | proposed | **High** |

---

## 9. Quit plan and smoking

| ID | English | Azerbaijani | Japanese | Definition | Do not use | Notes | Status | Review |
|---|---|---|---|---|---|---|---|---|
| G53 | quit plan | tərk etmə planı | 禁煙プラン | The quit-smoking mode | "Treatment", "Therapy", "Cure", "Addiction programme"; AZ "Müalicə", "Terapiya", "Asılılıqdan qurtulma"; JA 「禁煙治療」「禁煙外来」「依存症」 | Compliance 2.2 rule 6. AZ full form "Siqareti tərk etmə planı" when the user smokes cigarettes; "plan" is kept for this, and paid plans use "tarif" (G72). In Home rows: AZ "Tərk etmə planı · 12-ci gün"; JA 「禁煙プラン・12日目」. **Code (30 Nov, Seima):** the day is a placeholder, so the AZ ending comes from ICU `selectordinal` (rule 2, option 5): `{day, selectordinal, one {#-ci} few {#-cü} many {#-cı} other {#-cu}} gün` ([inventory 7a](../localisation/string-inventory.md#7a-area-detail-and-how-your-score-works-f8-30-nov-2026) rows 421, 522, 530) | proposed | High |
| G54 | smoke-free days | tütünsüz günlər | 禁煙日数 | Count of days without tobacco | "Clean days", "Sober"; AZ "Təmiz günlər"; JA 「クリーン」 | JA "day 12": 「禁煙12日目」. Check-in question: AZ "Bu günü tütünsüz keçirdiniz?"; JA 「今日はたばこを吸わずに過ごせましたか？」 (19 characters; may wrap at 200%) | proposed | Normal |
| G55 | I slipped | Bir az çəkdim | 少し吸いました | Answer for a smoking day in quit mode | "Relapse", "Failed"; AZ "Uğursuz oldum", "Pozdum"; JA 「失敗」, 「再発」 (medical), 「吸ってしまった」 (sounds like regret and guilt) | Reply: AZ "Eybi yoxdur. Tütünsüz keçən hər gün yenə də sayılır."; JA 「大丈夫です。たばこを吸わなかった日は、ちゃんと記録に残っています。」 | proposed | High |
| G56 | Craving help | Çəkmək istəyəndə | 吸いたくなったら | 2-minute breathing button | "Withdrawal", "Craving attack"; AZ "Abstinensiya"; JA 「離脱症状」「禁断症状」 | AZ and JA read as "When you want to smoke", which is warmer than a literal "craving" | proposed | Normal |
| G107 | vape-free | elektron siqaretsiz | 電子たばこを吸わずに / 電子たばこを吸わなかった | A day without vaping, for users whose only product is a vape (decision 59). Check-in question "Vape-free today?" | "Smoke-free" for a vaper (they weren't smoking; ruling 4); "Clean", "Nicotine-free", "Sober"; AZ "Veypsiz" (onboarding uses "Elektron siqaret": batch 2 row 100 replaced "Veyp", which many users over 50 don't know), "Təmiz"; JA 「加熱式たばこ」 (that is tobacco, smoker flow), 「ベイプなし」, 「クリーン」, 「電子たばこで禁煙」 (reads as switching to vaping to quit) | AZ: "elektron siqaretsiz" is one word with "-siz", like "tütünsüz" (G54); question "Bu günü elektron siqaretsiz keçirdiniz?" (about +100% vs EN: wraps to 2 lines at 200%). JA: a verb phrase, not a label: 「今日は電子たばこを吸わずに過ごせましたか？」 (22 characters), parallel to G54. **Plan names stay G53 for vapers** (「禁煙プラン」, AZ "Tərk etmə planı"): a name, not a description; vaper-only lines say 電子たばこ explicitly. Area name stays "Smoke-free" (G11) for everyone. Inventory 660-662 | proposed | **High** |
| G108 | vape-free days | elektron siqaretsiz günlər | 電子たばこを吸わなかった日 | Count of check-in "Yes" answers for a vaper in quit mode (plan screen, weekly review) | As G107; never "smoke-free days" shown to a vaper | AZ count with a colon so no ending touches the number: "İndiyədək elektron siqaretsiz günlər: 8", "Bu həftə elektron siqaretsiz günlər: 6". JA 「これまでに電子たばこを吸わなかった日：8日」. Slip reply: AZ "Eybi yoxdur. Elektron siqaretsiz keçən hər gün yenə də sayılır."; JA 「大丈夫です。電子たばこを吸わなかった日は、ちゃんと記録に残っています。」. Inventory 649, 661, 662 | proposed | High |

---

## 10. Story names (Moai and Ikigai)

Team decision: plain area labels in the UI, and Moai and Ikigai kept for stories. In Japanese they are told **as ordinary Japanese and Okinawan ideas, without the "Okinawan secret" framing**.

| ID | English | Azerbaijani | Japanese | Definition | Do not use | Notes | Status | Review |
|---|---|---|---|---|---|---|---|---|
| G57 | ikigai (story) | ikiqay (story) | 生きがい | Story and methodology word for Purpose | "Japanese secret to long life", "ancient secret", "Blue Zones" (trademark); JA 「長寿の秘訣」「日本人の秘密」 | In Japanese it's an ordinary word, so explaining it as exotic sounds odd to a Japanese reader. Japanese stories just use it naturally. **AZ spelling "ikiqay" to confirm** with the native reviewer (an alternative is to keep the Latin "ikigai" in italics) | proposed | **High** |
| G58 | Moai (story) | Moai (story) | 模合（もあい） | Story word for a lifelong circle of friends who meet regularly (Family and friends) | "Okinawan secret", "Blue Zones"; never as a UI label; JA 「沖縄の秘密」 | EN and AZ readers mostly know Moai as the Easter Island statues, so always explain it in the same sentence. **JA:** 模合 is mainly known in Okinawa and is often a rotating savings group, so a mainland reader may think of money. Stories should present it as a circle of friends and not mention money | proposed | **High** |

---

## 11. Health numbers and safety wording

All strings in this section must pass [compliance 2.3](../compliance/compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads) in **every** language. Dr. Fatima checks all of them.

| ID | English | Azerbaijani | Japanese | Definition | Do not use | Notes | Status | Review |
|---|---|---|---|---|---|---|---|---|
| G59 | blood pressure · blood sugar · cholesterol | qan təzyiqi · qan şəkəri · xolesterin | 血圧・血糖値・コレステロール | The three health numbers | Disease names next to the user's data: "hypertension", "diabetes"; AZ "Hipertoniya", "Şəkərli diabet"; JA 「高血圧」「糖尿病」「脂質異常症」 | Home row: AZ "Qan təzyiqi ✓ · Qan şəkəri — · Xolesterin —"; JA 「血圧 ✓・血糖値 —・コレステロール —」 | proposed | High |
| G60 | target range your doctor gave you | həkiminizin dediyi aralıq | 医師から言われた範囲 | The user's own answer about their doctor's target, the only basis for scoring health numbers | "Normal range", "Healthy range", "High/low"; AZ "norma", "normada", "yüksək/aşağı", "hədəf" (reserved for focus, G41); JA 「正常値」「基準値」「基準範囲」, 「目標範囲」 (目標 is reserved for focus), 「高い/低い」 | Question: AZ "Həkiminizin dediyi aralıqdadırmı?" · "Bəli · Xeyr · Əmin deyiləm"; JA 「医師から言われた範囲内ですか？」・「はい・いいえ・わかりません」. **AZ speakers say "normadadır" naturally, and machine translation will produce it; it's a banned word** | proposed | **High** |
| G61 | Talk to your doctor if you have questions | Sualınız olsa, həkiminizlə danışın | 気になることがあれば、医師に相談してみてください | The only allowed doctor suggestion, always gentle | "You need to see a doctor"; AZ "Mütləq həkimə müraciət edin"; JA 「必ず受診してください」「受診が必要です」 | JA 「〜してみてください」 keeps it a gentle suggestion | proposed | High |
| G62 | A habits score, not a medical test | Bu, vərdişlər balıdır, tibbi müayinə deyil | 生活習慣のスコアです。医療検査ではありません。 | Footer on the score explainer | "Clinically proven", "Medical grade"; AZ "Klinik cəhətdən sübut olunub"; JA 「医学的に証明」「医療グレード」 | 生活習慣 is fine in a sentence (the G21 warning is about headings) | proposed | High |
| G63 | habits linked to a longer, healthier life | uzun və sağlam həyatla əlaqəli vərdişlər | 健康で長生きにつながる習慣 | Core positioning line | "Predicts how long you'll live", "+X years", "Biological age"; AZ "Ömrünüzü uzadır", "Bioloji yaş"; JA 「寿命が延びる」「寿命予測」「体内年齢」 | Store and website use the same wording. **JA in research sentences (30 Nov, Seima, for Dr. Fatima):** 「つながる」 can read as "leads to" (cause), so the F8 drafts write 「健康で長生きすることと関連しています」 / 「…と関連する」 when a sentence describes studies (why lines, `scoreInfo.intro`). Keep 「つながる」 in the short positioning line, or change it too? | proposed | High |

---

## 12. Family and buddies

**Buddy clash resolved.**
- **Azerbaijani:** "dost" is already in the Family and friends area (G15), so it can't be used. "Yoldaş" alone is warm, but in everyday speech "yoldaşım" also means "my husband/my wife". So "Murad sent you a cheer" could read as a message from the user's spouse. Proposal: always say **"sağlamlıq yoldaşı"** ("health companion") and never "yoldaş" alone. Alternative to test: "həmrah" (companion; shorter and warm, but slightly literary). Not used: "tərəfdaş" (business partner), "dəstəkçi" (sounds like a fan).
- **Japanese:** there is no warm direct word for buddy. 「バディ」 is katakana that many 60+ users won't feel close to. 「相棒」 sounds like a TV detective duo. 「パートナー」 suggests a romantic partner or business. Proposal: **「仲間」** (people on the same path), with 「健康仲間」 in the invite where it needs explaining.

**Cheer clash resolved.** In English, "Cheer" is both the button (verb) and the thing you receive (noun). Azerbaijani and Japanese need different forms, so they get **two separate keys**.

| ID | English | Azerbaijani | Japanese | Definition | Do not use | Notes | Status | Review |
|---|---|---|---|---|---|---|---|---|
| G64 | buddy | sağlamlıq yoldaşı | 仲間 | A family member or friend linked in the app (up to 5) | "Friend" (taken), "Follower", "Contact"; AZ "dost" (taken), bare "yoldaş" (spouse reading), "tərəfdaş", "dəstəkçi"; JA 「バディ」「相棒」「パートナー」「友達」 | Invite text: AZ "Leyla sizi sağlamlıq yoldaşı olmağa dəvət edir"; JA 「レイラさんから、健康仲間へのお誘いが届きました」. **AZ 17 characters vs EN 5**: fine in sentences, check the buddy list header | proposed | **High** |
| G65 | Invite a buddy | Sağlamlıq yoldaşı dəvət edin | 仲間を招待する | Button to send an invite link | "Add friend", "Recruit"; JA 「友達追加」 (sounds like LINE) | **AZ 28 characters vs EN 14 (+100%)**: the button must wrap to 2 lines, never truncate | proposed | High |
| G66 | Cheer (verb, button) | Dəstək olun | 応援する | Button next to a buddy | AZ "Alqışla" (applaud, odd here), "Cheer et"; JA 「チアー」「いいね」 | Separate key from G67 | proposed | High |
| G67 | cheer (noun, received) | dəstək | 応援 | A preset message received from a buddy | AZ "alqış"; JA 「エール」 (acceptable in speech but less clear for older users) | Notification: AZ "Murad sizə dəstək göndərdi"; JA 「ムラドさんから応援が届きました」. Neutral, so fine on the lock screen | proposed | High |
| G68 | Cheer presets: Well done · Keep going · Thinking of you | Afərin · Belə davam · Fikrimdəsiniz | すごいですね・その調子です・いつも気にかけています | The only cheer texts in Version 1 | Exclamation marks; AZ "Əla!" (also the level G26); JA 「よくできました」 (sounds like a teacher to a child), 「頑張れ」 (can feel like pressure) | **Register question:** these go from one person to another (son to mother, friends). The AZ "Siz" form (Fikrimdəsiniz) and JA polite form may feel stiff between family; the casual forms (Fikrimdəsən, その調子) may feel rude to an older parent | proposed | **High** |
| G69 | What I share | Paylaşdıqlarım | 共有する内容 | Sharing toggles, all off by default | "Privacy level" | — | proposed | Normal |

---

## 13. Plans and payment

| ID | English | Azerbaijani | Japanese | Definition | Do not use | Notes | Status | Review |
|---|---|---|---|---|---|---|---|---|
| G70 | Plus | Plus | Plus | Paid tier name (brand) | "Premium", "Pro"; AZ "Plyus"; JA 「プレミアム」 | Latin in every language. AZ: never add a suffix to "Plus"; inflect "tarif" instead ("Plus tarifi", "Plus tarifinə keçin"). JA screen-reader reading 「プラス」 | proposed | Normal |
| G71 | family plan | ailə tarifi | ファミリープラン | Paid plan for up to 5 people | "Group subscription"; AZ "ailə planı" ("plan" is used by quit plan, G53) | "Leyla's family plan covers you": AZ "Siz də ailə tarifinə daxilsiniz · {name}" (avoids a suffix on the name); JA 「{name}さんのファミリープランに含まれています」 | proposed | High |
| G72 | plan (subscription) | tarif | プラン | The user's current paid or free plan | AZ "abunə planı" (heavy), "paket" | AZ "tarif" is the word Azerbaijani mobile operators use | proposed | Normal |
| G73 | free month | ilk ay pulsuz | 1か月無料 | First month of paid features free | "Free gift", "Trial period"; AZ "Sınaq müddəti" (sounds like probation at work); JA 「お試し期間」 (acceptable in speech but less clear) | Button "Start free month": AZ "Pulsuz aya başlayın"; JA 「1か月無料で始める」. Notification (the date is a placeholder, so no suffix on it): AZ "Pulsuz ayınızın bitmə tarixi: 28 dekabr"; JA 「無料期間は12月28日に終了します」. **Team decision 29 Nov 2026: the free month is the store's own trial** (App Store / Google Play introductory offer; the user confirms with a payment method). The store's sheet may say "free trial" in its own words; our screens still say "free month" | proposed | Normal |
| G78 | Free (plan name) | Pulsuz tarif (table header: Pulsuz) | 無料プラン (table header: 無料) | The plan with everything except unlimited AI logs and personal insights ([paywall 1](../design/paywall.md#1-what-is-paid-and-what-is-free)) | "Basic", "Lite", "Trial"; anything that sounds second-class; AZ "Pulsuz versiya", "Sadə tarif"; JA 「ベーシック」「お試し」「フリープラン」 | Shown in Me ("Free") and the comparison table header. AZ needs "tarif" because "Pulsuz" alone is an adjective; "İndi Pulsuz tarifdəsiniz" ("You're on Free now") | proposed | Normal |
| G79 | Subscribe | Abunə olun | 申し込む | Primary button that starts a paid plan when no free month applies | "Continue" for a payment button (G75 is the step button), "Buy now", "Unlock"; AZ "Davam edin", "Alın"; JA 「次へ」「続ける」「登録する」 (sounds free, like a sign-up) | Must read as a payment action in every language. JA alternative 「購入する」; **Japanese counsel to confirm** for the 特商法 final-confirmation screen | proposed | High |
| G80 | Restore purchases | Alışları bərpa edin | 購入を復元 | Link that finds a plan already bought with this store account | "Recover", "Sync"; AZ "Satınalmaları bərpa edin" (looks Turkish); JA 「リストア」 | Also in Me → Plan and family. JA is Apple's own wording. Progress: AZ "Alışlarınız yoxlanılır…", JA 「購入履歴を確認しています…」 | proposed | Normal |
| G81 | Manage subscription | Abunəliyi idarə edin | サブスクリプションを管理 | Link that opens the App Store or Google Play subscription page (cancel, change payment) | "Cancel subscription" as the only label (hides other options); AZ "Tarifi idarə edin" here | **AZ decided (Seima):** "abunəlik" is the store's subscription (what the store manages and cancels), "tarif" is our plan (G72): "İstənilən vaxt {store} abunəliklərinizdə ləğv edə bilərsiniz". JA: Google Play calls it 「定期購入」; one word for both platforms is acceptable | proposed | Normal |
---

## 14. Common UI words

| ID | English | Azerbaijani | Japanese | Definition | Do not use | Notes | Status | Review |
|---|---|---|---|---|---|---|---|---|
| G74 | Not now | İndi yox | あとで | Secondary dismiss button | "Cancel", "Later maybe"; AZ "Xeyr" (a flat no); JA 「キャンセル」 | — | proposed | Normal |
| G75 | Continue · Skip · Done | Davam edin · Keçin · Hazırdır | 次へ・スキップ・完了 | Step buttons | AZ "Davam et", "Ötür" (sen form), "OK"; JA 「続ける」; AZ "Hazırdır" as a **status** (it means "ready") | AZ: the Done **button** is "Hazırdır"; a Done **status** ("Check-in, done", "All done for today") is "Tamamlandı" ([batch 3](../localisation/native-review-batch-3.md) rows 156, 158, 161, 213). **Open question:** should AZ buttons use the Siz imperative (Davam edin, Başlayın), as proposed here, or the shorter neutral form (Davam et) that many Azerbaijani apps use? One rule for the whole app | proposed | **High** |
| G106 | OK (acknowledge a notice) | Oldu | OK | Single button on a one-line notice dialog (`common.ok`, first used by `appLock.turnedOffNotice`) | AZ "OK" (G75), "Bəli" (a yes to a question), "Yaxşı" (can sound like reluctant agreement); JA 「はい」 (a yes), 「了解」 (casual) | Only where there is nothing to choose; a dialog with a choice uses verbs. **Native AZ:** confirm "Oldu" vs "Aydındır" | proposed | Normal |
| G76 | Welcome back | Yenidən xoş gəlmisiniz | おかえりなさい | Greeting after 3+ days away | Anything about missed days or streaks; AZ "Çoxdandır yoxsunuz"; JA 「お久しぶりです」 (can sound like a gentle telling-off) | JA with name: 「おかえりなさい、{name}さん」 | proposed | Normal |
| G77 | Why we ask | Niyə soruşuruq | おたずねする理由 | Link on sensitive questions | "Required"; JA 「必須」 | — | proposed | Normal |
| G82 | Open settings | Ayarları açın | 設定を開く | Link that opens the app's page in the phone's settings after a permission was turned off ([permissions](../design/permissions.md)) | "Allow", "Fix"; AZ "Sazlamalar" (rare); JA 「許可する」 | The settings path is also written out in words. AZ paths: Android uses its Azerbaijani names ("Ayarlar → Tətbiqlər → İcazələr"); iPhone has no Azerbaijani, so English names with the Azerbaijani in brackets ("Settings (Ayarlar) → To-the-100 → Camera (Kamera)"), to confirm in review. JA 「設定 → To-the-100 → カメラ」. Native reviewer: "Ayarlar" or "Parametrlər"? | proposed | Normal |
| G83 | Message someone you trust | Etibar etdiyiniz birinə yazın | 信頼できる人にメッセージを送る | Button on Need help that opens the share sheet; the app sends nothing ([need help 3](../design/need-help.md#3-screen-layout)) | "Message a buddy" (not everyone has a buddy), "Alert"; AZ "Sağlamlıq yoldaşınıza yazın"; JA 「仲間にメッセージを送る」 | Same root as the heading "Talk to someone you trust" (AZ "Etibar etdiyiniz biri ilə danışın", JA 「信頼できる人と話す」). AZ 29 characters: the button wraps, never truncates. **Dr. Fatima to check** | proposed | High |

---

## 15. Words that need a review (for the forbidden-words script)

These words trigger a manual check in string files. They are **not automatic failures**: "low" is allowed in "Lower mood this week". The scan should flag them so a person decides.

| Language | Health and compliance words | Tone words |
|---|---|---|
| English | abnormal, normal, high, low (next to health numbers), diagnosis, predict, risk, disease, cure, treatment, therapy, addiction, biological age, years added, clinically proven | please, simply, "!", missed, failed, streak, bad habit |
| Azerbaijani | qeyri-normal, normal, norma, yüksək, aşağı, diaqnoz, proqnoz, risk, xəstəlik, müalicə, terapiya, sağalma, asılılıq, bioloji yaş, hipertoniya, diabet; Turkish slips: sağlık, mutlu, düşük | zəhmət olmasa, sadəcə, "!", buraxdınız, uğursuz, pis vərdiş |
| Japanese | 異常, 正常, 高い, 低い, 診断, 予測, リスク, 病気, 治療, 完治, 依存症, 体内年齢, 寿命, 高血圧, 糖尿病, 医学的に証明 | 「！」, 失敗, サボ, 悪い習慣, 頑張れ |

---

## 16. Local examples (for chips, pictures, helper lines and test data)

| | Azerbaijani | Japanese | English (global) |
|---|---|---|---|
| Good foods | Dolma, mərci şorbası, göyərti, pomidor-xiyar salatı, badımcan, qoz, balıq (kütüm), tam taxıl çörəyi | 味噌汁 (soy, and also very salty), 納豆, 豆腐, 焼き魚, 海藻, 玄米 | Lentil soup, salad, porridge, beans on whole-grain toast |
| Neutral or limit | Plov with white rice (neutral), qutab, şirin çay with lots of sugar (sugary drink), kolbasa (processed meat), turşu (very salty) | ラーメン, 漬物 (very salty), 菓子パン, 缶コーヒー (sugary) | Bacon, fizzy drinks, crisps |
| Drinks pictures (each "1 drink" = 10 g; see G52, verify) | Pivə 250 ml, qırmızı şərab (local) 100 ml, araq or konyak 30 ml in a small rümkə; 0,5 l pivə shown as about 2 | ビール250ml, 日本酒80ml, 焼酎（25%）50ml, ハイボール（ウイスキー30ml）; 350ml缶ビール shown as 約1.4, チューハイ缶 shown by strength (5% 約1.4 / 9% 約2.5) | Beer 250 ml, wine 100 ml, spirits 30 ml; 350 ml can shown as about 1.4 |
| Names in examples | Leyla, Murad, Aysel, Elvin, Nigar | 佐藤さん, ゆみこさん, ひろしさん | Leyla, Murad (as in the specs), Sam, Maria |
| Holidays and times | Novruz, Ramazan bayramı, Qurban bayramı, Yeni il; weekend Saturday and Sunday | お正月, お盆, ゴールデンウィーク; weekend Saturday and Sunday | Region-dependent |
| Extras | Hamam (with Sauna), çay with friends counts as time with people | 銭湯, 温泉, サウナ | Sauna |

Open food-group calls for Dr. Fatima: dovğa (qatıq and greens), qutab with greens vs with meat, and sweetened tea, which is drunk many times a day in Azerbaijan.

---

## 17. Translation workflow

Every new or changed user-facing string goes through these five steps before it ships. A step can't be skipped. If a string changes after step 3, it goes back to step 2.

| Step | Who | What happens | Done when |
|---|---|---|---|
| 1. Machine draft | Sulaman (creates keys), machine translation | Sulaman adds the English source with a key, a context note (screen, where it shows, maximum length) and a screenshot or Figma link. Machine translation fills in AZ and JA, marked `mt-draft`. **A `mt-draft` string never ships** | All three languages exist for the key |
| 2. Seima review | Seima | Checks glossary terms, register (Siz, です/ます), natural wording, the "Do not use" lists, local examples, name and suffix rules, plurals (ICU) and length. Flags anything health-related for step 4 and anything over +40% for step 5. Updates this glossary if a new term appears | Status `seima-reviewed`, with notes for the native reviewer |
| 3. Native review | One native speaker per language (AZ, JA; EN copy by Halimat) | Reads every string **in context** (screenshot or test build), not as a list. Fixes grammar and wording, and checks warmth, register and cultural fit. Approves or changes glossary terms | Glossary row and string marked `native-approved` for that language, with reviewer name and date |
| 4. Health wording check | Dr. Fatima | Checks every health, mood, alcohol, smoking, body, crisis and notification string against [compliance 2.3](../compliance/compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads) **in all three languages**. For AZ and JA she works from the native reviewer's back-translation into English, or with a native-speaking clinician | Signed off in the PR |
| 5. Pseudo-locale +40% screenshot check | Malik (QA), with Sulaman's pseudo-locale build | A pseudo-locale pads every English string by 40% and adds accents (for example "[Ŝţåŕţ çĥéçķ-îñ ·········]"), so truncation and hard-coded strings show up. Screenshots at default and 200% text, on iPhone SE size and a large phone, light and dark. Then the same screens in real AZ and JA, checking Japanese line breaks | No important text truncated; "Start check-in" still on Home's first screen at 200%; Japanese breaks never split a word, a name plus さん, or "To-the-100" |

---

## 18. Terms that most need native review

In priority order. Each needs a native reviewer looking at it on a real screen.

| Priority | IDs | Language | Why |
|---|---|---|---|
| 1 | G28-G32, G34 | JA, AZ (+ Dr. Fatima) | Mood faces: the new labels, the Japanese 「低い」 problem, and whether 「つらい」 / "qəmgin" are acceptable |
| 2 | G64, G65 | AZ, JA | Buddy: "sağlamlıq yoldaşı" vs "həmrah"; 「仲間」 |
| 3 | G20, G22 | AZ, JA | New group names; AZ overlap of "sağlamlıq" with Health numbers |
| 4 | G17 | JA (+ Dr. Fatima) | Body as 「体格」 vs 「体型」 |
| 5 | G11 | JA, AZ | Smoke-free area label |
| 6 | G19, G57, G58 | JA | 生きがい as a plain label; Moai and Ikigai stories without cliché |
| 7 | G68, G75 | AZ, JA | Register of buttons and of person-to-person cheers |
| 8 | G39, G40 | AZ, JA | Check-in and weekly review names |
| 9 | G02, G03 | AZ | "bal" vs "xal" and the exam feeling |
| 10 | G60, G44 | AZ, JA (+ Dr. Fatima) | Target range without "norma" or 目標; the Need help label |

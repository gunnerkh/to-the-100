# To-the-100: native review, batch 9 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.2 (18 Dec 2026, Seima, RF-112, #405: row 30 `smokeFree.tellSomeone` closed, idea dropped, so 60 rows go out (row 1 moved to batch 12 on 14 Dec); row 29 `cravingPlan` AZ now the G56 wording in `az.ts`). 0.1 (6 Dec 2026, review sprint RF-47, RF-14). **Being prepared, not ready to send** |
| Owner | Seima (localisation). Health wording also goes to Dr. Fatima; English questions to Halimat; dish groups to Dr. Fatima and Gunduz; locale-file changes to Seima; `snap.ts` (dish list) to Sulaman |
| Last updated | 18 December 2026 |
| Strings | **62 rows.** Section 3: the alcohol safety note (row 1, priority 1). Section 4: 29 focus idea labels that no batch has covered (rows 2-30; row 30 retired 18 Dec, RF-112). Section 5: the "Add an item" dish lists in app code, 20 AZ and 19 JA food names and the AZ/JA drinks (rows 31-61, grouped). Section 6: the iOS tab label (row 62) |
| English | **Not signed for most rows. That's why this batch can't go yet.** Row 1: Dr. Fatima's own draft, waiting for the physician advisor (advisor brief D4; [rulings 5.4](../compliance/self-harm-sheet-rulings-2026-12-04.md#54-question-2-an-alcohol-free-day-for-someone-who-drinks-a-lot-every-day) item 3). Rows 2-30: `en.ts` says "Draft ideas until core-content exists; Halimat and Dr. Fatima to review"; only `activity.steps`, `alcohol.oneMoreFreeDay` (batch 8) and `smokeFree.smokeFreeHome` (batch 4) are signed, and they aren't repeated here. Rows 31-61 are dish names written in each language, not translations; their food groups follow Dr. Fatima's [ruling 4.1](../compliance/review-sprint-rulings-2026-12-06.md#41-paxlava-and-şəkərbura-sweetspastries-only) and wait for the physician on per-market food examples (scoring spec open item 6). Row 62 has no sign-off on record |
| Status | **Seima's review notes only. Nothing changed in `az.ts` / `ja.ts` for this batch, except row 29 AZ (G56, Dr. Fatima's RF-112 ruling, 18 Dec). Row 30 closed: idea dropped (RF-112, #405).** The notes name each problem and, where it helps, a candidate wording; the final "Proposed" AZ/JA with back-translations comes once each row's English is signed (team rule: Seima translates only after Dr. Fatima signs the English). The texts below are what the app shows today (Sulaman's drafts). **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Related | [Batch 1](native-review-batch-1.md) (reviewer brief), [batch 4](native-review-batch-4.md) (`smokeFreeHome`), [batch 8](native-review-batch-8.md) (focus detail, `steps`, `oneMoreFreeDay`), [glossary](../process/glossary.md) G11, G15, G16, G41, G54, G56, G113, [focus detail 10.2](../design/focus-detail.md#102-targets-idea-by-idea), [labelling guide](../ai/labelling-guide.md), [compliance 2.3, 6.3, 6.4](../compliance/compliance.md), [review findings](../process/review-findings-2026-12-05.md) RF-14, RF-47 |

This is the ninth set of strings for our two native reviewers. It collects text that is already in the app but that no batch has covered: the focus ideas people pick each week, the everyday dishes offered under "Type it" when logging a meal, and one screen-reader label. It also holds the place for the alcohol safety note, which goes first once its English is final.

The Azerbaijani and Japanese now in the app are Sulaman's drafts. My notes say what I'd change and why. **A native speaker has to check all of it before anything ships to users.**

---

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | ~~The physician advisor confirms the safety note wording (D4), and Dr. Fatima signs the final English~~ Done for the team English (Dr. Fatima, 12 Dec, rulings 5.5; physician still to confirm). Row 1 moved to [batch 12](native-review-batch-12.md) on 14 Dec | Dr. Fatima, physician advisor | Row 1 (now batch 12) |
| 2 | One-line sign-off of the focus idea English in `en.ts` (or the changes she wants), as she did for section 9 of focus detail | Dr. Fatima, Halimat | Rows 2-30 |
| 3 | Physician view on the food examples per market (scoring spec open item 6), and Gunduz on the group mapping | Dr. Fatima, physician advisor, Gunduz | Rows 31-61 (groups; names can be reviewed now) |
| 4 | Seima writes the "Proposed" AZ/JA with back-translations for every changed HW row, then Dr. Fatima checks AZ/JA | Seima, Dr. Fatima | Sending |
| 5 | Founder sends the batch | Founder | Answers |

Rows 31-61 (dish **names** only) and row 62 could go out earlier as a small part if the founder wants: they are not health wording.

---

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary, no suffix on placeholders). New in this batch:

1. **Focus ideas are small, kind suggestions.** They appear on Home, in the weekly review, in area detail and on focus detail next to "Bu gün etdim" / 「今日やりました」 and "Günlər: 0/5" / 「5日中0日」. They must read right with those. No "should", "must", "goal", "challenge", praise or exclamation marks. AZ ideas mix short noun phrases and Siz imperatives; JA ideas are short verb phrases (「夕食後に10分歩く」). One style per language would be better: tell us which.
2. **Dish names** are what people type and pick in "Add an item". They should be the everyday name a person of 60 would type, in the usual spelling. Tell us about common dishes that are missing.
3. **Glossary words:** alcohol "spirtli içki" / 「お酒」 (G16); smoke-free "tütünsüz" / 「たばこを吸わない」 (G11, G54); "someone you care about" "əziz bildiyiniz biri" (G15, as the weekly review question); this week's focus "həftənin hədəfi" / 「今週の目標」 (G41).

---

## 3. Priority 1: the alcohol safety note (RF-14)

| # | Key | English (draft) | AZ in the app | JA in the app | Seima's notes | Context | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 1 | `focusDetail.alcoholCaution` | **Signed 12 Dec 2026 ([rulings 5.5](../compliance/self-harm-sheet-rulings-2026-12-04.md#55-sign-off-the-alcohol-safety-note-english-d4-english-rf-14-12-dec-2026)):** If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day. (Old draft: "If you drink every day, talk to a doctor or pharmacist before cutting out alcohol completely.") | Replaced 14 Dec by Seima's draft, see [batch 12](native-review-batch-12.md). Old: Hər gün içirsinizsə, alkoqolu tamamilə buraxmazdan əvvəl həkim və ya əczaçı ilə danışın. | Replaced 14 Dec, see batch 12. Old: 毎日お酒を飲む場合は、完全にやめる前に医師か薬剤師に相談してください。 | **14 Dec: moved to [batch 12](native-review-batch-12.md)** (AZ/JA drafts with back-translations, waiting for Dr. Fatima's check). Skip this row when batch 9 is sent. Notes from 6 Dec, kept for the record: **Waiting for the English (D4).** Marked `HW-UNCHECKED` in both files. Known problems in the AZ draft: "alkoqol" breaks G16; "buraxmaq" for stopping a drink is colloquial. In the JA draft, 「完全にやめる」 is clear, but the reviewer should check that it doesn't sound like 断酒 (treatment). When the English is final, I write both with back-translations for Dr. Fatima. Rules from rulings 5.4: plain text, never "heavy", "dependent", "addiction" or "withdrawal" about the person | Plain line under the action on focus detail and in Alcohol area detail, only for the daily-drinking group | HW, NR, GL G16 | 1 |

---

## 4. Focus ideas (rows 2-30)

`focusIdea.<area>.<id>`. Ids are stored, never the text, so wording can change freely. Targets from [focus detail 10.2](../design/focus-detail.md#102-targets-idea-by-idea). "One-off" ideas show "Bu gün etdim" once and are done. `healthNumbers.bloodPressure` and `.writeDown` are held until F7 and not shown, so they are left out.

| # | Key | English | AZ in the app | JA in the app | Seima's notes (proposal after the EN sign-off) | Target | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 2 | `activity.walkAfterDinner` | A 10-minute walk after dinner | Şam yeməyindən sonra 10 dəqiqəlik gəzinti | 夕食後に10分歩く | Both fine | 5 | — | 3 |
| 3 | `activity.walkAfterLunch` | Walk 20 minutes after lunch | Nahardan sonra 20 dəqiqə gəzinti | 昼食後に20分歩く | AZ: "20 dəqiqə gəzinti" lacks the "-lik" of row 2; "20 dəqiqəlik gəzinti" reads as a phrase. JA fine | 5 | — | 3 |
| 4 | `activity.moveEveryHour` | Get up and move for a few minutes every hour | Hər saat bir neçə dəqiqə qalxıb hərəkət edin | 1時間ごとに数分立って体を動かす | Both fine. JA: 「数分、立って」 with a comma may read more easily | 5 | — | 3 |
| 5 | `food.vegetablesTwice` | Vegetables at two meals a day | Gündə iki yeməkdə tərəvəz | 1日2食で野菜を食べる | JA 「2食で」 is compressed; 「1日2回、食事で野菜を食べる」 or 「1日2食は野菜を食べる」 (reviewer). AZ fine | 3 | — | 2 |
| 6 | `food.fruitSnack` | Fruit instead of a sweet snack | Şirniyyat əvəzinə meyvə | 甘いおやつの代わりに果物 | Both fine | 3 | — | 3 |
| 7 | `food.waterNotSugary` | Water or tea instead of a sugary drink | Şirin içki əvəzinə su və ya çay | 甘い飲み物の代わりに水やお茶 | AZ: "şirin içki" is right here, but "içki" alone often means alcohol in speech; "şirin içkilər" (G51 chip "Şirin içkilər") or "şirin sərinləşdirici içki" is clearer (reviewer). JA fine | 3 | GL | 2 |
| 8 | `fitness.strengthTwice` | Strength exercise on 2 days | 2 gün güc məşqi | 2日、筋トレをする | Both are terse and read as "2 days strength training". With "Günlər: 0/2" next to it, "Güc məşqi" / 「筋トレをする」 alone may be enough; the reviewer should say if the number helps | 2 | — | 2 |
| 9 | `fitness.chairStands` | 10 sit-to-stands from a chair each morning | Hər səhər stuldan 10 dəfə qalxıb oturun | 毎朝、いすから10回立ち上がる | Both fine and clear for older users | 5 | — | 3 |
| 10 | `fitness.gardening` | Heavy gardening or digging on 2 days | 2 gün ağır bağ işi və ya torpaq qazmaq | 2日、畑仕事や土を掘る作業をする | AZ mixes a noun ("bağ işi") and an infinitive ("qazmaq"); "ağır bağ işi və ya torpaq qazma" keeps both nouns. JA: 「畑仕事や土掘り」 is shorter | 2 | — | 3 |
| 11 | `sleep.sameBedtime` | Go to bed at about the same time each night | Hər gecə təxminən eyni vaxtda yatın | 毎晩だいたい同じ時間に寝る | Both fine | 5 | — | 3 |
| 12 | `sleep.screensOff` | No screens for 30 minutes before bed | Yatmazdan 30 dəqiqə əvvəl ekransız | 寝る前30分は画面を見ない | AZ "ekransız" alone is a fragment; "…əvvəl ekrana baxmayın" is plainer (reviewer). JA fine | 5 | — | 2 |
| 13 | `sleep.morningLight` | 10 minutes outside in the morning | Səhər 10 dəqiqə açıq havada | 朝10分、外に出る | Both fine | 5 | — | 3 |
| 14 | `familyFriends.callSomeone` | Call someone you care about | Əziz bildiyiniz birinə zəng edin | 大切な人に電話する | Both fine; same words as the weekly review question (G15) | 2 | GL | 3 |
| 15 | `familyFriends.meetSomeone` | Meet a friend or relative in person | Bir dost və ya qohumla üz-üzə görüşün | 友人や家族と会う | JA drops "in person" and says 家族 (family) for "relative"; 「友人や親せきと直接会う」 keeps both. AZ fine | 2 | — | 2 |
| 16 | `familyFriends.trySomething` | Try a club, class or group | Bir klub, kurs və ya qrupu sınayın | クラブや教室、サークルに参加してみる | Both fine. One-off | 1 | — | 3 |
| 17 | `alcohol.smallerGlass` | Choose a smaller glass | Daha kiçik stəkan seçin | 小さめのグラスを選ぶ | AZ "stəkan" is the tea or water glass; for wine it's "qədəh", for spirits "rümkə" (G52 helper uses both). "Daha kiçik qədəh seçin" or a neutral "Daha kiçik ölçü seçin" (reviewer). JA fine | 3 | HW, GL G16 | 1 |
| 18 | `alcohol.waterBetween` | A glass of water between drinks | İçkilər arasında bir stəkan su | お酒の合間に水を1杯 | AZ "İçkilər" is fine in the Alcohol area, but G16 prefers "spirtli içkilər": "Spirtli içkilər arasında bir stəkan su" (+10 characters). JA fine | 3 | HW, GL G16 | 1 |
| 19 | `body.halfPlateVegetables` | Fill half your plate with vegetables | Boşqabınızın yarısını tərəvəzlə doldurun | お皿の半分を野菜にする | Both fine. Body area: never shown to the low-BMI group (compliance 6.3, RF-02) | 5 | HW | 2 |
| 20 | `body.eatSlowly` | Eat slowly, away from screens | Ekransız, yavaş-yavaş yeyin | 画面を見ずに、ゆっくり食べる | AZ "Ekransız" again (row 12): "Ekrana baxmadan, yavaş-yavaş yeyin". JA fine | 5 | HW | 2 |
| 21 | `body.walkAfterMeal` | A short walk after your main meal | Əsas yeməkdən sonra qısa gəzinti | いちばん大きな食事のあとに少し歩く | JA 「いちばん大きな食事」 is a literal "biggest meal"; 「しっかり食べた食事のあとに少し歩く」 or 「主な食事のあとに少し歩く」 (reviewer). AZ fine | 5 | HW | 2 |
| 22 | `mood.quietMinutes` | Five quiet minutes for yourself each day | Hər gün özünüz üçün beş sakit dəqiqə | 毎日5分、自分のための静かな時間 | Both fine | 5 | — | 3 |
| 23 | `mood.outdoors` | Some time outdoors every day | Hər gün bir az açıq havada vaxt | 毎日少し外で過ごす | AZ: "vaxt" at the end is weak; "Hər gün bir az açıq havada olun" (reviewer). JA fine | 5 | — | 3 |
| 24 | `mood.goodThing` | Write down one good thing each evening | Hər axşam bir yaxşı şeyi yazın | 毎晩、よかったことを1つ書く | AZ: an indefinite object takes no "-i": "Hər axşam bir yaxşı şey yazın" (or "…yaxşı bir şey yazın"). JA fine | 5 | — | 2 |
| 25 | `purpose.enjoyTime` | Time for something you enjoy | Sevdiyiniz bir işə vaxt ayırın | 好きなことをする時間をつくる | Both fine | 3 | — | 3 |
| 26 | `purpose.helpSomeone` | Do something kind for someone | Kimə isə bir yaxşılıq edin | 誰かに親切なことをする | AZ spelling: "Kiməsə" is one word. JA fine | 2 | — | 2 |
| 27 | `purpose.lookForward` | Plan one thing to look forward to | Səbirsizliklə gözləyəcəyiniz bir şey planlaşdırın | 楽しみな予定を1つ立てる | AZ is a calque and long ("impatiently await"): "Sevinclə gözləyəcəyiniz bir plan qurun" or "Sizi sevindirəcək bir şey planlaşdırın" (reviewer). One-off. JA natural | 1 | LEN | 2 |
| 28 | `healthNumbers.bookCheck` | Book a check with your doctor or nurse | Həkim və ya tibb bacısı ilə yoxlamaya yazılın | 医師や看護師のチェックを予約する | JA 「チェックを予約」 is a calque; 「医師や看護師に診てもらう予約をする」 or 「健康チェックの予約をする」. AZ: "yoxlama" can sound like an inspection (G39 note); "müayinəyə yazılın" is the usual word for a doctor's check, but "müayinə" is also "medical test" (G62): reviewer and Dr. Fatima. One-off, kept out of the picker until F7 | 1 | HW | 2 |
| 29 | `smokeFree.cravingPlan` | Plan what to do when a craving comes | Çəkmək istəyəndə nə edəcəyinizi əvvəlcədən planlaşdırın (in `az.ts` since 18 Dec, RF-112; was "Siqaret istəyi gələndə nə edəcəyinizi planlaşdırın") | 吸いたくなったときにすることを決めておく | AZ "Siqaret" leaves out hookah and other tobacco (G11 note); G56 already has "Çəkmək istəyəndə": "Çəkmək istəyəndə nə edəcəyinizi əvvəlcədən planlaşdırın". JA matches G56. One-off. **18 Dec 2026 (RF-112, #405):** Dr. Fatima ruled "Siqaret istəyi" wrong for vapers, who see this idea (offered only to vape-only and former users), and asked for the G56 wording; applied word for word. Reviewer: does "əvvəlcədən" read naturally here, and does "çəkmək" fit a vaper ("elektron siqaret çəkmək" is the everyday phrase)? **Reviewer note (Dr. Fatima, 18 Dec):** keep the generic "çəkmək", not "elektron siqaret çəkmək": former smokers and hookah users see this idea too, so the wording must cover every tobacco and nicotine product. | 1 | HW, GL G11, G56 | 1 |
| 30 | ~~`smokeFree.tellSomeone`~~ | ~~Tell someone you're staying smoke-free~~ | ~~Tüstüsüz qaldığınızı kiməsə deyin~~ | ~~たばこを吸わないでいることを誰かに伝える~~ | **Closed 18 Dec 2026: idea dropped (RF-112, #405).** Dr. Fatima dropped the idea for every group: a social prompt about quitting (decision 62; [weekly review 8.2](../design/weekly-review.md#82-smokefreetellsomeone-dropped-signed-by-dr-fatima-18-dec-2026-405-rf-112)). The AZ "Tüstüsüz" question and the vaper-version question fall away. Skip this row when the batch is sent; the key leaves all three files in Sulaman's RF-112 PR. (Old note: AZ "Tüstüsüz" broke G54; wrong for vapers, G107; JA 「たばこをやめていることを」 more natural) | — | RETIRED | — |

---

## 5. "Add an item" dish lists (rows 31-61)

In `apps/mobile/src/consts/snap.ts` (`dishList`), not in `core-i18n`, so no string check sees them (RF-47: move them into a reviewed content file later). Each language has its own list; these are not translations of the English list. Groups as in the code. Paxlava and Şəkərbura are `sweetsPastries` only since ruling 4.1.

### 5.1 Azerbaijani

| # | Name | Groups now | Seima's notes |
|---|---|---|---|
| 31 | Mərci şorbası | beans, vegetables | Fine |
| 32 | Dolma | vegetables | Which dolma? Yarpaq (vine leaf) and kələm dolması are meat and rice in leaves; bibər/badımcan dolması add vegetables. Physician item 6: does "Dolma" alone count as vegetables? |
| 33 | Salat | vegetables | Fine |
| 34 | Göyərti | vegetables | Fine (fresh herbs, eaten with most meals) |
| 35 | Çoban salatı | vegetables, healthy oils | Usually dressed with sunflower or olive oil, sometimes with none. Gunduz: labelling guide rule for oil in salads |
| 36 | Plov | — | Fine (white rice; glossary 16 "neutral") |
| 37 | Çörək | — | Fine. People also type "tendir çörəyi", "lavaş", "qara çörək" (dark bread): add? "Qara çörək" might be `wholeGrains` (physician) |
| 38 | Qutab | — | Open food-group call already in glossary 16 (göyərti qutabı vs ət qutabı). Perhaps two entries: "Göyərtili qutab", "Ətli qutab" |
| 39 | Düşbərə | — | Fine |
| 40 | Kabab | — | Fine |
| 41 | Pendir | — | Fine. Very salty? (brined white cheese): physician |
| 42 | Yumurta | — | Fine |
| 43 | Balıq | fish | Fine |
| 44 | Qoz-fındıq | nuts | Fine; everyday word for "nuts" |
| 45 | Meyvə, Alma | fruit | Fine |
| 46 | Kolbasa | processed meat | Fine. Also "sosiska" (very common): add? |
| 47 | Paxlava, Şəkərbura | sweets | Fine (ruling 4.1). Spelling: both forms "paxlava"/"pakhlava" are typed; the list matches what people type, so the AZ spelling "Paxlava" is right |
| 48 | Kartof qızartması | fried or fast food | Fine |
| 49 | Drinks: Çay, Ayran, Su, Kompot, Pivə, Şərab, Araq | — | "Kompot" as `sugaryDrink` is right for home kompot with sugar. "Şirin çay" (tea with lots of sugar) is a glossary 16 open call: physician. Missing: "Konyak" (spirits, G52 pictures name it), "Qəhvə" (coffee) |
| 50 | Missing dishes to consider | — | Dovğa (glossary 16 open call), Lobya (beans, `beansLentilsSoy`), Badımcan (vegetables), Sıyıq / yulaf sıyığı (porridge, `wholeGrains`), Qatıq (yogurt). Halimat and the reviewer to choose; physician for the groups |

### 5.2 Japanese

| # | Name | Groups now | Seima's notes |
|---|---|---|---|
| 51 | 味噌汁 | beans and soy | Glossary 16 notes miso soup is also very salty. Should it carry `verySalty` too (as 漬物 does)? Physician item 6 |
| 52 | 納豆, 豆腐 | beans and soy | Fine |
| 53 | ご飯, 玄米 | —, whole grains | Fine |
| 54 | 焼き魚, 刺身 | fish | Fine |
| 55 | サラダ, 野菜炒め, おひたし | vegetables | Fine |
| 56 | 果物, みかん | fruit | Fine |
| 57 | ナッツ | nuts | Fine |
| 58 | 卵焼き | — | Fine (often sweetened; no group is right) |
| 59 | 唐揚げ, ラーメン, 漬物, ハム, 菓子パン | fried, salty, vegetables + salty, processed meat, sweets | Fine. ラーメン: salty only, or also fried or fast food? (physician) |
| 60 | Drinks: 緑茶, コーヒー, 水, ジュース, ビール, 日本酒, 焼酎, チューハイ | — | 「ジュース」 is `fruitJuice`, but in Japan it often means any sweet soft drink. 「果汁100%ジュース」 and 「炭酸飲料」 (or 「清涼飲料水」) as two entries would be clearer. Missing: 「ハイボール」 (G52 pictures), 「ワイン」, 「缶コーヒー」 (glossary 16: sugary) |
| 61 | Missing dishes to consider | — | 焼きそば, うどん, そば (そば could be `wholeGrains`: physician), おにぎり, 煮物 (vegetables), 牛乳, ヨーグルト |

---

## 6. Screen-reader tab label (row 62)

| # | Key | English | AZ in the app | JA in the app | Seima's notes | Context | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 62 | `tabs.a11y.label` | {label}, tab, {position} of {count} | {label}, bölmə {position}, cəmi {count} | {label}、タブ、{count}個中{position}個目 | Spoken by VoiceOver on iOS (it adds "button" and "selected" itself). AZ: "bölmə" (section) instead of "tab" is good; the pattern follows glossary rule 2 (no suffix on numbers). JA: Japanese VoiceOver reads tab positions as 「4個中1個目」 on its own tab bars; the reviewer should confirm on an iPhone in Japanese that ours sounds the same. Not health wording | iOS screen reader, bottom tabs | PZ | 3 |

---

## 7. Strings that most need the native reviewer

1. **Row 1, both languages:** the safety note for daily drinkers, once its English is final.
2. **Rows 17, 18, 29, 30 (AZ):** alcohol and smoking ideas that break glossary words now (G16, G54).
3. **Rows 32, 38, 49, 51, 60:** dishes whose food group depends on how they're usually made (physician too).
4. **Row 27 (AZ), rows 5, 21, 28 (JA):** calques that sound translated.

## 8. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every **HW** row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

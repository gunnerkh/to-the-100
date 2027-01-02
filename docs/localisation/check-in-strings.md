# To-the-100: daily check-in strings (EN, AZ, JA)

| | |
|---|---|
| Version | 1 (draft for Sulaman's check-in screens) |
| Owner | Seima (localisation). Health rows go to Dr. Fatima; English fixes to Halimat; keys to Sulaman |
| Last updated | 29 November 2026 |
| Strings | **98 new** (rows 1-96 and the two "Why we ask" texts in section 10), plus **18 keys reused** from the app or earlier batches (section 2) |
| Status | Everything is `seima-reviewed` at most. **Nothing is native-approved.** This file becomes native review batch 3 once the screens exist in a test build |
| Related | [Daily check-in spec](../design/daily-check-in.md), [glossary](../process/glossary.md), [string inventory 5](string-inventory.md), [batch 1 section 7](native-review-batch-1.md#7-proposals-daily-check-in-and-home), [batch 2 section 4](native-review-batch-2.md#4-in-the-app-now-shared-buttons-areas-and-the-drinks-card), [compliance 2.3](../compliance/compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads) |

This file lists every string the daily check-in sheet needs, card by card, in the order of [the spec](../design/daily-check-in.md): sleep, mood, drinks, food, smoke-free, Extras, Done and after. Section 10 has the onboarding "Why we ask" texts for tobacco and alcohol.

**For Sulaman:** add the keys from the tables below. I haven't edited `en.ts`, `az.ts` or `ja.ts`. The **AZ** and **JA** columns are the text to put in the locale files, marked `NEEDS NATIVE REVIEW` like the rest. Where a row says **Fix**, the key is already in the app and the text should change.

---

## 1. Rules used in this file

| Rule | What it means here |
|---|---|
| Register | AZ: **Siz** form (yatdınız, seçin). JA: です/ます in questions and sentences; short noun forms on chips and buttons; first-person plain forms are fine for answers (「少し吸いました」 is polite because the user is "speaking") |
| AZ placeholders | **No suffix ever goes straight on a `{placeholder}`** (glossary 1). Times use "{start} ilə {end} arası"; counts use "{answered}/{total}" or ", cəmi {total}"; no plural after a number ("2 içki") |
| JA counters | Counter after the placeholder: drinks 「{count}ドリンク」 (never 杯, glass sizes vary, G52), questions 「{count}問」, face position 「{total}段階中{position}番目」, sake 「1合」. Strength: 「%」 for beer and chuhai, 「度」 for sake, shochu and whisky (how Japanese labels write it) |
| Decimals | Drink counts come from config and are formatted with `Intl.NumberFormat(locale, { maximumFractionDigits: 1 })`: EN and JA "1.4", AZ "1,4". Never hard-code the number in a string |
| "About" | Every container count says "about" (AZ "təxminən", JA 「約」) and never implies precision |
| Length | **Max** = English characters (from the [string inventory](string-inventory.md) or my proposal). **Len** = rough AZ / JA characters. **200%** = layout risk at 200% text: Low (fits), Med (wraps to 2 lines, fine if nothing truncates), High (3+ lines or a fixed-width spot; Malik to screenshot) |
| Flags | HW = health wording (Dr. Fatima), GL = glossary term, LEN = length risk, LOC = local examples, A11Y = heard only, N = could reach the lock screen, NEW = not in the spec text, my proposal |

**One key set for every language.** `core-i18n` needs the same keys in every locale, but the drink pictures differ by language (AZ shows araq and rümkə, JA shows sake, shochu and chuhai). So every picture and container has a key in all three languages, and a **per-language list in code** decides which ones are shown (section 5.2). Open question for Halimat and Sulaman: should the picture set follow the app language or the region? A Japanese-language user living in Baku is rare, so language is fine for v1.

---

## 2. Keys already in the app or in earlier batches (reuse, don't duplicate)

| Key | EN | AZ | JA | Where in the check-in | Note |
|---|---|---|---|---|---|
| `term.mood.question` | How do you feel today? | Bu gün özünüzü necə hiss edirsiniz? | 今日の気分はいかがですか？ | Card B question | G33. AZ +52%, wraps at 200% |
| `term.mood.veryLow` … `veryHappy` (5) | Very low · Low · Okay · Happy · Very happy | Çox qəmgin · Bir az qəmgin · Pis deyil · Şad · Çox şad | とてもつらい・少しつらい・ふつう・元気・とても元気 | Card B faces | G28-G32. Never the level words |
| `common.yes`, `common.no` | Yes · No | Bəli · Xeyr | はい・いいえ | Card A "Yes", Card D question 2, Card E "Yes" | |
| `common.needHelp` | Need help? | Kömək lazımdır? | 困ったときは | Card B link | Batch 1 row 142, G44. Not in `en.ts` yet |
| `common.stepper.decrease` / `increase` / `notSet` (3) | Less: {label} · More: {label} · Not set | | | Drinks stepper | In the app |
| `checkIn.drinks.title` | Drinks today (alcohol) | Bugünkü spirtli içkilər | 今日のお酒 | Card C heading | In the app. EN: Halimat may prefer "Alcohol today" (shorter, no brackets) |
| `checkIn.drinks.none` | None | Heç | なし | Card C answer | In the app. Row 22 gives it a clearer screen-reader label |
| `checkIn.drinks.threeOrMore` | 3 or more | 3 və ya daha çox | 3ドリンク以上 | Card C answer | In the app |
| `checkIn.drinks.helper` | 1 drink = a small beer (250 ml), a small glass of wine (100 ml) or a single shot (30 ml) | **Fix:** 1 içki = kiçik pivə (250 ml), kiçik qədəh şərab (100 ml) və ya kiçik bir rümkə araq (30 ml) | 1ドリンク＝純アルコール10g。ビール250ml、日本酒80ml、焼酎（25度）50mlが目安です。 | Card C helper | **AZ Fix:** "bir kiçik rümkə" → "kiçik bir rümkə" (natural word order, same fix as batch 2 row 35). HW, G52 |
| `checkIn.drinks.countLabel` | Number of drinks | İçki sayı | ドリンク数 | Stepper label | In the app |
| `onboarding.checkIn.faceA11yLabel` | {mood}, {position} of {total} | {mood}, {position}, cəmi {total} | {mood}、{total}段階中{position}番目 | Screen reader for faces | Row 82 proposes a shared check-in version |

---

## 3. Sheet

| # | Key | EN | AZ | JA | Max | Len AZ / JA | 200% | Notes | Flags |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `checkIn.sheet.title` | Today's check-in | Gündəlik qeyd | 今日のチェック | 30 | 13 / 7 | Low | Sheet title. G39 in all three | GL G39, NEW |
| 2 | `checkIn.sheet.closeA11yLabel` | Close check-in | Gündəlik qeydi bağlayın | 今日のチェックを閉じる | — | 23 / 11 | — | Screen reader for ✕. Halimat: are answers kept when the sheet is closed without Done? I assume yes (each answer saves as it's given) | A11Y, NEW |

---

## 4. Card A: Sleep confirm (only when no sleep data arrived)

| # | Key | EN | AZ | JA | Max | Len AZ / JA | 200% | Notes | Flags |
|---|---|---|---|---|---|---|---|---|---|
| 3 | `checkIn.sleep.title` | Last night | Ötən gecə | 昨夜の睡眠 | 24 | 9 / 5 | Low | JA adds 「の睡眠」: 「昨夜」 alone can read さくや or ゆうべ and feels like a fragment as a heading | — |
| 4 | `checkIn.sleep.confirm` | Did you sleep from about {start} to {end}? | Təxminən {start} ilə {end} arası yatdınız? | だいたい{start}から{end}まで寝ていましたか？ | 40 | 40 / 26 (with "23:30", "07:00") | Med | **Changed AZ** from batch 1 row 104 ("Yuxu vaxtınız təxminən {start} – {end} idi?", which reads like a form). Uses the glossary range pattern "ilə … arası", so no suffix on the times. Times come from `Intl` in 24-hour format | — |
| 5 | `checkIn.sleep.change` | Change | Dəyişin | 変更する | 12 | 7 / 4 | Low | Button next to "Yes" | — |
| 6 | `checkIn.sleep.fellAsleep` | Fell asleep | Yatma vaxtı | 寝た時間 | 20 | 11 / 4 | Low | Time picker label. AZ "Yatma vaxtı" (bedtime) is what people say; "Yuxuya getmə vaxtı" is exact but long (19). Fine for a self-estimate? | — |
| 7 | `checkIn.sleep.wokeUp` | Woke up | Oyanma vaxtı | 起きた時間 | 20 | 12 / 5 | Low | Pair with row 6 | — |
| 8 | `checkIn.sleep.timeA11yLabel` | {label}: {time} | {label}: {time} | {label}：{time} | — | — | — | Screen reader for each picker ("Fell asleep: 23:30") | A11Y, NEW |
| 9 | `checkIn.sleep.rested` | How rested do you feel? | Nə qədər dincəlmisiniz? | どのくらい疲れがとれていますか？ | 40 | 23 / 16 | Low | **Changed AZ** from batch 1 row 105 ("Özünüzü nə qədər dincəlmiş hiss edirsiniz?", a calque of "feel rested"). "Nə qədər dincəlmisiniz?" (how well have you rested?) is everyday speech | — |
| 10-14 | `checkIn.sleep.rested1` … `rested5` | Very tired · Tired · Okay · Rested · Very rested | Çox yorğun · Yorğun · Pis deyil · Dinc · Tam dinc | とても疲れている・疲れている・ふつう・すっきり・とてもすっきり | 12 each | max 10 / 8 | Med (JA) | 5 strings. G85. Faces wrap to 2 lines; at 150%+ they become a vertical list. JA 1 and 2 are long under a face; 「とても疲れた」「疲れた」 is the shorter option (open in G85) | GL G85 |

---

## 5. Card B: Mood (always)

Question, faces and "Need help?" are reused keys (section 2).

| # | Key | EN | AZ | JA | Max | Len AZ / JA | 200% | Notes | Flags |
|---|---|---|---|---|---|---|---|---|---|
| 15 | `checkIn.mood.affectingQuestion` | What's affecting your mood? | Əhvalınıza nə təsir edir? | 気分に影響していることは？ | 30 | 25 / 13 | Low | Link that opens the chips. EN is the inventory fix ("it" had no referent). JA as a short link prompt; full form 「気分に影響していることはありますか？」 if the link can take 2 lines | — |
| 16 | `checkIn.mood.affectingA11yHint` | Shows topics you can choose | Seçə biləcəyiniz mövzuları göstərir | 選択肢を表示します | — | 35 / 9 | — | JA avoids 「項目」, which is the glossary word for **area** (G04) | A11Y, NEW |
| 17 | `checkIn.mood.work` | Work | İş | 仕事 | 14 | 2 / 2 | Low | Chip | — |
| 18 | `checkIn.mood.sleep` | Sleep | Yuxu | 睡眠 | 14 | 4 / 2 | Low | Chip; separate key from the area name | — |
| 19 | `checkIn.mood.family` | Family | Ailə | 家族 | 14 | 4 / 2 | Low | Chip. JA is also the tab name; fine in context | — |
| 20 | `checkIn.mood.health` | Health | Səhhət | 体調 | 14 | 6 / 2 | Low | AZ "Səhhət" and JA 「体調」 mean "how I'm keeping physically", which is what "health affects my mood" means. They also keep the chip apart from "Sağlamlıq" / 「健康」 in Health numbers (G13) | HW |
| 21 | `checkIn.mood.money` | Money | Pul | お金 | 14 | 3 / 2 | Low | AZ "Pul" is plain; "Maddi vəziyyət" is formal. Native: too blunt? | — |
| 22 | `checkIn.mood.other` | Other | Başqa | その他 | 14 | 5 / 3 | Low | **In the spec, missing from the inventory.** AZ "Başqa" matches onboarding "Başqa bir şey"; "Digər" is the form-style word | NEW |
| 23 | `checkIn.needHelpA11yHint` | Opens help lines | Kömək xətlərini açır | 相談窓口を表示します | — | 20 / 10 | — | Screen-reader hint on "Need help?". Must not depend on the face chosen. Dr. Fatima: is "help lines" the right word next to [need-help](../design/need-help.md)? | A11Y, HW, NEW |

---

## 6. Card C: Drinks (drinkers only)

### 6.1 Answers and screen-reader labels

| # | Key | EN | AZ | JA | Max | Len AZ / JA | 200% | Notes | Flags |
|---|---|---|---|---|---|---|---|---|---|
| 24 | `checkIn.drinks.noneA11yLabel` | No drinks | Heç bir içki | お酒なし | — | 12 / 4 | — | Read instead of the bare "None". AZ "Heç bir içki" is also a candidate for the visible button if natives find "Heç" too curt (batch 2 row 26) | A11Y, NEW |
| 25 | `checkIn.drinks.countA11yLabel` | {count, plural, one {# drink} other {# drinks}} | {count, plural, other {# içki}} | {count, plural, other {#ドリンク}} | — | — | — | Buttons "1" and "2" and the stepper value. AZ: no plural after a number. JA: counter ドリンク, not 杯 | A11Y, GL G52 |
| 26 | `checkIn.drinks.threeOrMoreA11yHint` | Opens a number picker | Say seçimi açılır | 数を選べます | — | 17 / 6 | — | Hint on "3 or more" | A11Y, NEW |
| 27 | `checkIn.drinks.voiceA11yLabel` | Say your drinks | İçkiləri səslə qeyd edin | お酒を声で記録 | — | 24 / 7 | — | Microphone icon inside the card (inventory row 159) | A11Y |

### 6.2 "1 drink" pictures (each = 10 g of pure alcohol) and common containers

**Every picture labelled "1 drink" must hold 10 g** (G52; grams = ml × ABV × 0.789). All sizes **(verify)**, Dr. Fatima set them on 28 Nov 2026. Shown per language (code list, not strings):
- **EN:** beer, wine, spirits; containers: 330 ml can, 500 ml beer, 150 ml wine.
- **AZ:** beer, wine, spirits (araq or konyak); containers: 0,5 l beer, 150 ml wine, 50 ml rümkə.
- **JA:** beer, sake, shochu, whisky (highball); containers: 350 ml can, 500 ml can, sake 1合, chuhai 350 ml at 5%, 7%, 9%.

| # | Key | EN | AZ | JA | Max | Len AZ / JA | 200% | Notes | Flags |
|---|---|---|---|---|---|---|---|---|---|
| 28 | `checkIn.drinks.oneDrinkBadge` | 1 drink | 1 içki | 1ドリンク | 10 | 6 / 6 | Low | Badge on every 10 g picture | GL G52, HW |
| 29 | `checkIn.drinks.picture.beer` | Beer 5%, 250 ml | Pivə 5%, 250 ml | ビール（5%）250ml | 20 | 15 / 12 | Low | 250 × 0.05 × 0.789 = 9.9 g. **AZ percent sign: "5%" or "%5"?** Turkish puts it first; I believe modern Azerbaijani print uses "5%", native to confirm | LOC, HW |
| 30 | `checkIn.drinks.picture.wine` | Wine 12%, 100 ml | Şərab 12%, 100 ml | ワイン（12%）100ml | 20 | 17 / 13 | Low | 9.5 g. Not in the JA set, but the key needs JA | LOC, HW |
| 31 | `checkIn.drinks.picture.spirits` | Spirits 40%, 30 ml | Araq və ya konyak 40%, 30 ml | ウイスキー（40度）30ml・ハイボール1杯分 | 20 | 28 / 21 | **High** | 9.5 g. AZ names what people drink (+40% over); JA is whisky, the spirit people actually measure, with the highball it makes. **Verify the highball:** many bar and canned highballs hold more than 30 ml; 「1杯分」 means "the amount in one" and Dr. Fatima should confirm | LOC, HW, LEN |
| 32 | `checkIn.drinks.picture.sake` | Sake 15%, 80 ml | Sake 15%, 80 ml | 日本酒（15度）80ml | 20 | 15 / 11 | Low | 9.5 g. JA set only | LOC, HW |
| 33 | `checkIn.drinks.picture.shochu` | Shochu 25%, 50 ml | Şoçu 25%, 50 ml | 焼酎（25度）50ml | 20 | 15 / 10 | Low | 9.9 g. JA set only. 25度 matches the helper line | LOC, HW |
| 34 | `checkIn.drinks.pictureA11yLabel` | {name}: 1 drink | {name}: 1 içki | {name}：1ドリンク | — | — | — | Screen reader for each 10 g picture, `{name}` = rows 29-33 | A11Y |
| 35 | `checkIn.drinks.container.beerCan330` | 330 ml can of beer | Pivə bankası, 330 ml | 缶ビール330ml | 24 | 20 / 9 | Low | about 1.3. EN set | LOC |
| 36 | `checkIn.drinks.container.beerCan350` | 350 ml can of beer | Pivə bankası, 350 ml | 350ml缶ビール | 24 | 20 / 9 | Low | about 1.4. JA set. JA follows the spec's order (size first, as on Japanese shop labels) | LOC |
| 37 | `checkIn.drinks.container.beer500` | 500 ml beer | 0,5 l pivə | 500ml缶ビール | 24 | 10 / 9 | Low | about 2. AZ "0,5 l" with a decimal comma, as people order it | LOC |
| 38 | `checkIn.drinks.container.wine150` | 150 ml glass of wine | Bir qədəh şərab, 150 ml | ワイン1杯（150ml） | 24 | 23 / 12 | Low | about 1.4. 杯 is fine here: it names a glass, it isn't the unit | LOC |
| 39 | `checkIn.drinks.container.rumka50` | 50 ml shot of vodka | Bir rümkə araq, 50 ml | ウォッカ50ml | 24 | 21 / 8 | Low | about 1.6. AZ set (a standard rümkə is 50 ml, which is why the 10 g picture says "kiçik rümkə, 30 ml") | LOC |
| 40 | `checkIn.drinks.container.sake1go` | Sake, 1 gō (180 ml) | Sake, 180 ml | 日本酒1合（180ml） | 24 | 12 / 11 | Low | about 2.3 by the formula (180 × 0.15 × 0.789 = 21.3 g); the spec rounds to "about 2". **Dr. Fatima: show 2 or 2.1?** The number comes from config, so the string doesn't change | LOC, HW |
| 41 | `checkIn.drinks.container.chuhai350` | 350 ml can of chuhai, {abv}% | Çuhay bankası, 350 ml, {abv}% | チューハイ350ml缶（{abv}%） | 28 | 28 / 15 | Med | One key, 3 pictures (5%: about 1.4; 7%: about 2, rounded as the app does (Dr. Fatima, 27 Dec 2026); 9%: about 2.5). `{abv}` is a plain number. Strong chuhai (9%) is the one most often under-counted | LOC, HW |
| 42 | `checkIn.drinks.containerLine` | {container}: about {count} drinks | {container}: təxminən {count} içki | {container}：約{count}ドリンク | 40 | ~35 / ~20 | Med | Caption and screen-reader label for every container. `{count}` is pre-formatted (AZ "1,4"). EN uses "drinks" for every count, because containers are always more than 1. If a container is ever exactly 1, switch EN to ICU plural | GL G52, HW |

**JA line breaks:** 「250ml」「約1.4ドリンク」「1合（180ml）」 must never split. Malik: add these to the pseudo-locale and JA screenshot checks (glossary workflow step 5).

---

## 7. Card D: Food (always)

### 7.1 Question 1: food groups

| # | Key | EN | AZ | JA | Max | Len AZ / JA | 200% | Notes | Flags |
|---|---|---|---|---|---|---|---|---|---|
| 43 | `checkIn.food.question` | What did you eat today? | Bu gün nə yediniz? | 今日は何を食べましたか？ | 30 | 18 / 12 | Low | EN is the inventory fix ("have" is vague in AZ and JA) | — |
| 44 | `checkIn.food.chooseAllHint` | Choose all that apply | Uyğun olanların hamısını seçin | 当てはまるものをすべて選んでください | 30 | 30 / 18 | Med | Helper under the question, also the screen-reader hint. JA 「ください」 is allowed | NEW |
| 45 | `checkIn.food.vegetables` | Vegetables | Tərəvəz | 野菜 | 18 | 7 / 2 | Low | Chip | LOC, GL (G91) |
| 46 | `checkIn.food.fruit` | Fruit | Meyvə | 果物 | 18 | 5 / 2 | Low | Chip | LOC, GL (G91) |
| 47 | `checkIn.food.wholeGrains` | Whole grains | Tam taxıl | 玄米・雑穀など | 18 | 9 / 7 | Low | JA 「全粒穀物」 is a nutrition-textbook word; 「玄米・雑穀など」 (brown rice, mixed grains) is what people recognise. AZ "Tam taxıl" is known from "tam taxıl çörəyi"; the example line (row 59) helps | LOC, GL (G91) |
| 48 | `checkIn.food.beansSoy` | Beans or soy | Paxlalılar | 豆・大豆製品 | 18 | 10 / 6 | Low | AZ "Paxlalılar" (legumes: mərci, lobya, noxud) covers soy without naming it; soy is rare in Azerbaijani food. JA covers natto, tofu, miso | LOC, GL (G91) |
| 49 | `checkIn.food.nutsSeeds` | Nuts or seeds | Qoz-fındıq, tum | ナッツ・ごまなど | 18 | 15 / 8 | Low | AZ "qoz-fındıq" is the everyday word for nuts; "tum" (sunflower and pumpkin seeds) is what people snack on. JA ごま is the everyday seed | LOC, GL (G91) |
| 50 | `checkIn.food.fish` | Fish | Balıq | 魚 | 18 | 5 / 1 | Low | Chip | LOC, GL (G91) |
| 51 | `checkIn.food.healthyOils` | Olive or other plant oils | Zeytun və ya bitki yağı | オリーブ油・植物油 | 18 | 23 / 9 | Med | EN is the inventory fix (25, over the 18 max; chips wrap, so OK). **Dr. Fatima:** in Azerbaijan the everyday cooking fat is sunflower oil (günəbaxan yağı), often for frying, and butter (kərə yağı) is common. Does sunflower oil count? Does frying in it also count as "Fried"? | HW, LOC, GL (G91) |
| 52 | `checkIn.food.noneOfThese` | None of these | Bunların heç biri | どれも食べていない | 18 | 17 / 9 | Low | Explicit "none" answer, so the card isn't blank (spec rule). JA as a plain first-person answer, like 「まだわからない」 in onboarding | GL (G91) |

### 7.2 Question 2: limit foods

| # | Key | EN | AZ | JA | Max | Len AZ / JA | 200% | Notes | Flags |
|---|---|---|---|---|---|---|---|---|---|
| 53 | `checkIn.food.limitQuestion` | Any of these today? | Bu gün bunlardan nəsə yeyib-içdiniz? | 今日、この中に当てはまるものはありましたか？ | 30 | 36 / 22 | Med | **Changed AZ** from batch 1 row 113 (46 characters, "yediniz və ya içdiniz"). "Yeyib-içmək" is the natural Azerbaijani pair for "eat and drink". Still +89%, wraps to 2 lines. Must not sound like a telling-off | GL G51, LEN |
| 54 | `checkIn.food.limitHelper` | Processed meat, sugary drinks, fried or fast food, sweets or very salty food | Kolbasa və sosiska, şirin içkilər, qızartma və fast-fud, şirniyyat, çox duzlu yeməklər | ハム・ソーセージ、甘い飲み物、揚げ物やファストフード、甘いお菓子、塩分の多いもの | wrap | 86 / 40 | Med | Shown **before** Yes/No so "these" is clear (spec). Uses the same words as the chips | GL G51, LOC |
| 55 | `checkIn.food.processedMeat` | Processed meat | Kolbasa, sosiska | ハム・ソーセージ | 20 | 16 / 8 | Low | Named by the foods people buy; "emal olunmuş ət" is a calque nobody says. Alternative "Hazır ət məhsulları" (19). Ham and bacon are rare in Azerbaijan | LOC, GL (G92) |
| 56 | `checkIn.food.sugaryDrinks` | Sugary drinks | Şirin içkilər | 甘い飲み物 | 20 | 13 / 5 | Low | **Open call for Dr. Fatima (glossary 16):** sweetened tea, drunk many times a day in Azerbaijan; and sweet kompot. JA: 缶コーヒー and juice count (example row 61) | HW, LOC, GL (G92) |
| 57 | `checkIn.food.friedFast` | Fried or fast food | Qızartma, fast-fud | 揚げ物・ファストフード | 20 | 18 / 11 | Low | AZ: native to pick the spelling ("fast-fud", "fastfud" or "fast food"); all are seen | LOC, GL (G92) |
| 58 | `checkIn.food.sweets` | Sweets | Şirniyyat | 甘いお菓子 | 20 | 9 / 5 | Low | JA 「お菓子」 alone includes salty snacks; 「甘い」 keeps it apart from "very salty" | LOC, GL (G92) |
| 59 | `checkIn.food.verySalty` | Very salty food | Çox duzlu yemək | 塩分の多いもの | 20 | 15 / 7 | Low | JA avoids 「塩辛いもの」, which can mean the dish 塩辛 | LOC, GL (G92) |
| 60 | `checkIn.food.fromLogged` | From the meals you logged | Qeyd etdiyiniz yeməklərdən | 記録した食事から | 30 | 26 / 8 | Low | Note on pre-selected chips. EN is the inventory fix (voice logs too, not just photos) | — |
| 61 | `checkIn.food.snapOrSay` | Snap or say a meal | Şəkil və ya səslə qeyd | 写真か声で記録 | 24 | 22 / 7 | Med | Button in the card. G47 (the AZ long form was rejected at 33) | GL G47, LEN |

### 7.3 Local examples (optional)

For a "What counts?" sheet, a long-press on a chip, or the chip's screen-reader hint: Halimat to decide where they appear. They also tell the native reviewers and the AI test set which dishes we mean.

| # | Key | EN | AZ | JA | Max | Len AZ / JA | 200% | Notes | Flags |
|---|---|---|---|---|---|---|---|---|---|
| 62 | `checkIn.food.example.vegetables` | For example salad, cooked greens or vegetable soup | Məsələn, dolma, göyərti, pomidor-xiyar salatı | サラダ、おひたし、野菜炒めなど | wrap | 45 / 15 | Low | AZ dolma counts as vegetables (spec) | LOC |
| 63 | `checkIn.food.example.wholeGrains` | For example oats, brown rice or whole-grain bread | Məsələn, yulaf, qarabaşaq, tam taxıl çörəyi | 玄米、雑穀ごはん、オートミール、全粒粉パンなど | wrap | 43 / 23 | Low | AZ qarabaşaq (buckwheat) is everyday. Plov with white rice is neutral and not listed | LOC, HW |
| 64 | `checkIn.food.example.beansSoy` | For example lentils, beans, chickpeas or tofu | Məsələn, mərci şorbası, lobya, noxud | 納豆、豆腐、味噌汁など | wrap | 35 / 11 | Low | JA miso soup counts as soy **and** as very salty (spec) | LOC |
| 65 | `checkIn.food.example.processedMeat` | For example sausages, ham or bacon | Məsələn, kolbasa, sosiska, vetçina | ハム、ソーセージ、ベーコンなど | wrap | 34 / 15 | Low | | LOC |
| 66 | `checkIn.food.example.sugaryDrinks` | For example fizzy drinks, juice or tea with sugar | Məsələn, qazlı içkilər, şirin kompot, şəkərli çay | 清涼飲料水、缶コーヒー、甘いジュースなど | wrap | 50 / 19 | Low | **Waits for Dr. Fatima's call on sweet tea** (row 56); remove "şəkərli çay" / "tea with sugar" if it doesn't count | LOC, HW |
| 67 | `checkIn.food.example.verySalty` | For example pickles, salty snacks or instant noodles | Məsələn, turşu, duzlu pendir, çips | 漬物、ラーメン、味噌汁など | wrap | 34 / 12 | Low | **Dr. Fatima:** does brined white cheese (duzlu pendir), eaten at most Azerbaijani breakfasts, count as very salty? | LOC, HW |

---

## 8. Card E: Smoke-free (quit mode only)

"Yes" is `common.yes`.

| # | Key | EN | AZ | JA | Max | Len AZ / JA | 200% | Notes | Flags |
|---|---|---|---|---|---|---|---|---|---|
| 68 | `checkIn.smokeFree.question` | Smoke-free today? | Bu günü tütünsüz keçirdiniz? | 今日はたばこを吸わずに過ごせましたか？ | 30 | 28 / 19 | Med | G54. JA 「過ごせましたか」 ("were you able to") is warm but hints at achievement; neutral option 「今日はたばこを吸いませんでしたか？」 is a negative question and harder to answer "Yes" to. Kept the glossary form | GL G54, HW |
| 69 | `checkIn.smokeFree.slipped` | I slipped | Bir az çəkdim | 少し吸いました | 16 | 13 / 7 | Low | G55. AZ "çəkmək" and JA 「吸う」 also work for hookah, vape and heated tobacco | GL G55, HW |
| 70 | `checkIn.smokeFree.slippedReply` | That's okay. Every smoke-free day still counts. | Eybi yoxdur. Tütünsüz keçən hər gün yenə də sayılır. | 大丈夫です。たばこを吸わなかった日は、ちゃんと記録に残っています。 | wrap | 52 / 32 | Med | G55. No guilt words in any language | GL G55, HW |

---

## 9. Extras row, Done, toast and edit after Done

### 9.1 Extras (Sundays, or days the user turned Extras on)

| # | Key | EN | AZ | JA | Max | Len AZ / JA | 200% | Notes | Flags |
|---|---|---|---|---|---|---|---|---|---|
| 71 | `checkIn.extras.question` | Anything extra today? | Bu gün daha nə etdiniz? | 今日はほかに何かしましたか？ | 30 | 23 / 13 | Low | AZ "what else did you do today?" A literal "əlavə" would clash with "Areas to add" (G43). JA avoids 「できたこと」 (sounds like a test) | GL G45 |
| 72 | `checkIn.extras.label` | Extras | Xırda vərdişlər | ちょっといい習慣 | 20 | 15 / 8 | Low | Row heading and screen-reader group label. G45 | GL G45 |
| 73 | `checkIn.extras.optional` | Optional | İstəyə bağlı | 任意 | 14 | 12 / 2 | Low | Small label next to the heading. JA 「任意」 is the usual form word; 「お好みで」 is warmer if Halimat wants softer | NEW |
| 74 | `checkIn.extras.water` | Water goal | Gündəlik su | 水分補給 | 18 | 11 / 4 | Low | **AZ and JA can't say "goal":** "hədəf" and 「目標」 are reserved for this week's focus (G41), and "su norması" uses a banned word. AZ "daily water", JA "staying hydrated". English keeps "goal" (design README 4) | GL (G93), HW |
| 75 | `checkIn.extras.sunscreen` | Sunscreen | Günəş kremi | 日焼け止め | 18 | 11 / 5 | Low | AZ "Günəşdən qoruyucu krem" is exact but 22. "Günəş kremi" is the everyday name and the only one in the app, also in `scoreInfo.extras` (2 Jan 2027) | GL (G93) |
| 76 | `checkIn.extras.outdoors` | Time outdoors | Təmiz havada | 外で過ごす時間 | 18 | 12 / 7 | Low | AZ "təmiz havada olmaq" (being in the fresh air) is the everyday phrase | LOC, GL (G93) |
| 77 | `checkIn.extras.sauna` | Sauna | Sauna və ya hamam | サウナ・温泉 | 18 | 17 / 6 | Low | Local: hamam (AZ), 温泉 (JA). **Dr. Fatima:** do 銭湯 and a hot bath at home count? If yes, JA 「サウナ・お風呂」 | LOC, GL (G93) |
| 78 | `checkIn.extras.mindful` | Mindful minutes | Meditasiya | マインドフルネス | 18 | 10 / 8 | Low | Same root as the Health permission list (batch 2 row 230). JA is Apple's term **(verify)** | GL (G93) |
| 79 | `checkIn.extras.hobby` | Time for a hobby | Hobbi üçün vaxt | 趣味の時間 | 18 | 15 / 5 | Low | EN is the inventory fix | GL (G93) |
| 79a | `checkIn.extras.adventures` | A small adventure | Yeni təəssürat | 小さな冒険 | 18 | 14 / 5 | Low | Decision 109, 2 Jan 2027. English signed by Dr. Fatima. AZ and JA are Seima's drafts; Dr. Fatima approved their meaning for team builds, 2 Jan 2027. NEEDS NATIVE REVIEW (batch 53). Something new or out of the ordinary that day, not dangerous and not a long journey. AZ "a new impression": "macəra" can also mean a love affair or trouble; the reviewer may compare "Kiçik macəra". JA is word for word and common for a small first try. Breaks as "Yeni / təəssürat" and 「小さな / 冒険」. Also the name under the badge | GL G45, NEW |

### 9.2 Done and the answered line

| # | Key | EN | AZ | JA | Max | Len AZ / JA | 200% | Notes | Flags |
|---|---|---|---|---|---|---|---|---|---|
| 80 | `checkIn.done` | Done | Hazırdır | 完了 | 16 | 8 / 2 | Low | Sticky button. G75; the AZ button form (Siz imperative or not) is still open in batch 1 row 77. If natives prefer a verb: "Bitirin" | GL G75 |
| 81 | `checkIn.doneDisabledA11yHint` | Answer one question to finish | Bitirmək üçün bir suala cavab verin | 1問以上答えると完了できます | — | 35 / 13 | — | Read while Done is inactive | A11Y, NEW |
| 82 | `checkIn.faceA11yLabel` | {label}, {position} of {total} | {label}, {position}, cəmi {total} | {label}、{total}段階中{position}番目 | — | — | — | Shared by the mood and rested faces ("Very tired, 1 of 5"). Same text as `onboarding.checkIn.faceA11yLabel`; Sulaman can point onboarding at this key | A11Y, GL G28-G32, G85 |
| 83 | `checkIn.progress` | {answered} of {total} answered | Cavablanıb: {answered}/{total} | {total}問中{answered}問に回答済み | 24 | ~17 / ~13 | Low | Line under Done ("2 of 3 answered"). AZ: colon + slash, no suffix on the numbers | — |
| 84 | `checkIn.progressA11yLabel` | {answered} of {total} questions answered | Cavab verilən suallar: {answered}, cəmi {total} | {total}問中{answered}問に回答済み | — | — | — | Read aloud, "2/3" would be "2 slash 3" | A11Y |

### 9.3 Toast and edit after Done

| # | Key | EN | AZ | JA | Max | Len AZ / JA | 200% | Notes | Flags |
|---|---|---|---|---|---|---|---|---|---|
| 85 | `checkIn.done.toast` | Check-in done. See you tomorrow. | Qeyd tamamlandı. Sabah görüşərik. | 今日のチェックが完了しました。また明日。 | 40 | 33 / 20 | Low | G39. No confetti, no sensitive words (spec acceptance). JA 「また明日。」: friendly or too casual (batch 1 row 116)? | GL G39, N |
| 86 | `checkIn.edit.open` | Change today's check-in | Bugünkü qeydi dəyişin | 今日のチェックを変更 | 24 | 21 / 10 | Low | Home Today card after Done (replaces "Start check-in" until midnight). Halimat to confirm the placement; `home.today.editCheckIn` would also be a fine key | GL G39, NEW |
| 87 | `checkIn.edit.note` | You can change your answers until midnight. | Cavablarınızı gecə yarısına qədər dəyişə bilərsiniz. | 回答は日付が変わるまで変更できます。 | wrap | 51 / 17 | Med | Top of the reopened sheet. JA 「日付が変わるまで」 (until the date changes) avoids the 0時/24時/12時 confusion | NEW |
| 88 | `checkIn.edit.saved` | Changes saved. | Dəyişikliklər yadda saxlanıldı. | 変更を保存しました。 | 40 | 31 / 10 | Low | Toast after Done on a reopened check-in, so the user doesn't get "See you tomorrow" twice | NEW |
| 89 | `checkIn.clearAnswer` | Clear answer | Cavabı silin | 回答を取り消す | 16 | 12 / 7 | Low | **Proposal.** A blank card is "not answered" (spec rule), so an edit needs a way back to blank. Without it, a wrong tap on "Yes" can only be changed to "No". Halimat to decide | NEW |

### 9.4 Food groups and Extras for the screen reader

| # | Key | EN | AZ | JA | Max | Len AZ / JA | 200% | Notes | Flags |
|---|---|---|---|---|---|---|---|---|---|
| 90 | `checkIn.food.groupA11yLabel` | Food groups | Qida qrupları | 食品グループ | — | 13 / 6 | — | Group label for question 1 chips. Same words as the confirm-sheet heading (inventory row 200) | A11Y |
| 91 | `checkIn.food.limitGroupA11yLabel` | Foods to limit | Azaltmağa dəyər | 控えたいもの | — | 15 / 6 | — | Group label for question 2 chips. G51 | A11Y, GL G51 |
| 92 | `checkIn.mood.chipsA11yLabel` | Things affecting your mood | Əhvalınıza təsir edənlər | 気分に影響していること | — | 24 / 11 | — | Group label for the mood chips | A11Y |
| 93 | `checkIn.cardA11yLabel` | {title}, question {position} of {total} | {title}, sual {position}, cəmi {total} | {title}、{total}問中{position}問目 | — | — | — | Card heading as read aloud, so users know how far they are. "sual {position}": the number stands after the noun, no suffix | A11Y, NEW |
| 94 | `checkIn.answeredA11yValue` | Answered | Cavablanıb | 回答済み | — | 10 / 4 | — | Read after a card heading once it has an answer | A11Y, NEW |
| 95 | `checkIn.notAnsweredA11yValue` | Not answered | Cavablanmayıb | 未回答 | — | 13 / 3 | — | Blank card. Never "No" (spec rule) | A11Y, NEW |
| 96 | `checkIn.extras.groupA11yHint` | Optional. Choose any you did today | İstəyə bağlıdır. Bu gün etdiklərinizi seçin | 任意です。今日したものを選んでください | — | 43 / 18 | — | Hint on the Extras row | A11Y, NEW |

---

## 10. Onboarding: Why we ask

With Dr. Fatima. These are the texts behind the "Why we ask" link on onboarding screens 5 (tobacco) and 6 (alcohol), keys `onboarding.tobacco.whyWeAskBody` and `onboarding.alcohol.whyWeAskBody` (batch 2 rows 90 and 110). They replace the texts in the app now. **Dr. Fatima has the final word on the English; the AZ and JA follow whichever English she picks.**

### 10.1 What I changed in the English, and why

1. **Tobacco: keep "Being smoke-free", drop "most strongly".** The app says "one of the habits **most strongly** linked to". That's a comparative claim, and the compliance table only lists "linked to". The shorter version matches the alcohol text and the core line G63. Dr. Fatima may keep "most strongly" if she's happy the evidence supports it; the AZ and JA for both are below.
2. **Alcohol: say which way it points.** "How much you drink is one of the habits linked to…" has two problems:
   - In Azerbaijani and Japanese it turns into "**the amount** is a habit" (AZ "içdiyinizin miqdarı… vərdişdir", JA 「お酒の量は…習慣のひとつです」). An amount isn't a habit, so the sentence doesn't hold together, and a reader can't tell whether more or less is linked to a longer life.
   - "drink" alone can mean any drink.
   
   **Proposal: "Drinking little or no alcohol is one of the habits linked to a longer, healthier life."** It points the same way as "Being smoke-free", it fits non-drinkers (who see this screen too), and it doesn't suggest that some drinking is good for you. The current proposal ("How much you drink…") is kept below, with "alcohol" added, as option A in case Dr. Fatima prefers no direction.
3. **"Stays private" may not be true.** Buddies can be given areas through the sharing toggles ("What I share", G69; off by default). If a user shares Smoke-free or Alcohol, "stays private" and the current AZ "başqalarına görünmür" / JA 「ほかの人には見えません」 ("others can't see it") would be wrong. **Proposal: "…and it isn't shared unless you choose to."** Dr. Fatima and Halimat to confirm against [other-screens](../design/other-screens.md) sharing rules.

### 10.2 Texts

| # | Key | Option | EN | AZ | JA | Notes | Flags |
|---|---|---|---|---|---|---|---|
| W1 | `onboarding.tobacco.whyWeAskBody` | **Recommended** | Being smoke-free is one of the habits linked to a longer, healthier life. Your answer is used for your Smoke-free area, and it isn't shared unless you choose to. | Tütündən uzaq durmaq uzun və sağlam həyatla əlaqəli vərdişlərdən biridir. Cavabınızdan «Tütünsüz» sahəsi üçün istifadə edirik. Siz istəməsəniz, onu heç kimlə paylaşmırıq. | たばこを吸わないことは、健康で長生きにつながるとされる習慣のひとつです。回答は「たばこなし」の項目に使われます。ご自身で選ばない限り、ほかの人に共有されることはありません。 | AZ ~170, JA ~90 characters: wraps to 5-6 lines at 200% in AZ, fine for body text. AZ "Tütündən uzaq durmaq" (staying away from tobacco) covers vapes and hookah better than "siqaret çəkməmək". JA 「吸わない」 is more natural than the app's 「使わない」 and still fits vapes and heated tobacco | HW, GL G11, G63 |
| | | Back-translation | | Staying away from tobacco is one of the habits linked to a long and healthy life. We use your answer for the "Smoke-free" area. Unless you want to, we don't share it with anyone. | Not smoking is one of the habits said to lead to living long in good health. Your answer is used for the "Smoke-free" area. Unless you choose to, it isn't shared with other people. | For Dr. Fatima | |
| | | If "most strongly" stays | Being smoke-free is one of the habits most strongly linked to a longer, healthier life. … | Tütündən uzaq durmaq uzun və sağlam həyatla ən çox əlaqələndirilən vərdişlərdəndir. … | たばこを吸わないことは、健康で長生きにつながるとされる習慣の中でも、特に関係が深いもののひとつです。… | Second sentence as above | HW |
| W2 | `onboarding.alcohol.whyWeAskBody` | **Recommended (B)** | Drinking little or no alcohol is one of the habits linked to a longer, healthier life. Your answer is used for your Alcohol area, and it isn't shared unless you choose to. | Spirtli içkini az içmək və ya heç içməmək uzun və sağlam həyatla əlaqəli vərdişlərdən biridir. Cavabınızdan «Spirtli içkilər» sahəsi üçün istifadə edirik. Siz istəməsəniz, onu heç kimlə paylaşmırıq. | お酒を飲まない、または少量にとどめることは、健康で長生きにつながるとされる習慣のひとつです。回答は「お酒」の項目に使われます。ご自身で選ばない限り、ほかの人に共有されることはありません。 | AZ ~195, JA ~95. JA 「少量にとどめる」 (keep it to a small amount) rather than 「控えめ」, which can read as "moderate drinking is fine". Lists "not drinking" first in JA so non-drinkers see themselves first | HW, GL G16, G63 |
| | | Back-translation | | Drinking alcohol a little, or not at all, is one of the habits linked to a long and healthy life. We use your answer for the "Alcohol" area. Unless you want to, we don't share it with anyone. | Not drinking alcohol, or keeping it to a small amount, is one of the habits said to lead to living long in good health. Your answer is used for the "Alcohol" area. Unless you choose to, it isn't shared with other people. | For Dr. Fatima | |
| | | Option A (no direction) | How much alcohol you drink is one of the habits linked to a longer, healthier life. … | İçdiyiniz spirtli içkinin miqdarı uzun və sağlam həyatla əlaqəli vərdişlərdən biridir. … | お酒との付き合い方は、健康で長生きにつながるとされる習慣のひとつです。… | Added "alcohol" to the EN. AZ still reads "the amount is a habit". JA uses 「お酒との付き合い方」 ("how you are with alcohol"), a common phrase, because 「お酒の量は…習慣」 doesn't work | HW |

**Glossary:** both use G63 "habits linked to a longer, healthier life" (AZ "uzun və sağlam həyatla əlaqəli vərdişlər", JA 「健康で長生きにつながる習慣」). JA adds 「とされる」 ("is said to"), which hedges the claim and suits a "Why we ask" text. Area names are in quotes, as in batch 2 row 258.

**For Sulaman, once Dr. Fatima picks:** change both keys in all three locale files in one PR; the English in `en.ts` changes too.

**Superseded:** the founder picked Dr. Fatima's English (decision 35). W1 and W2 above are kept only for history; use section 10.3.

### 10.3 Decision 35: Why we ask, final

The founder chose Dr. Fatima's English from [compliance follow-up 6.3](../compliance/crisis-and-paywall-review.md#63-tobacco-and-alcohol-why-we-ask-with-seima-batch-2-rows-90-and-110). The AZ and JA below follow it and start from her drafts. Status: `seima-reviewed`, **NEEDS NATIVE REVIEW**. Neither text has a placeholder, so the AZ suffix rule doesn't apply.

**In the app (6 Dec 2026, review fix RF-03):** the EN, AZ and JA below are now in `en.ts`, `az.ts` and `ja.ts`. **Dr. Fatima re-checked and signed the AZ and JA on 6 Dec 2026 (decision 35), with no wording changes**: the JA order (飲まない first), 少量にとどめる and とされる are approved, and so is the AZ active voice. **Still open: the native reviewers.** The AZ and JA stay marked `NEEDS NATIVE REVIEW` in the code and here until they sign.

| # | Key | EN (final) | AZ (final) | JA (final) |
|---|---|---|---|---|
| W1 | `onboarding.tobacco.whyWeAskBody` | Not using tobacco or nicotine is one of the habits linked to a longer, healthier life. Your answer sets your Smoke-free area and is never shared with your buddies or family. | Tütün və nikotinli məhsullardan istifadə etməmək uzun və sağlam həyatla əlaqəli vərdişlərdən biridir. Cavabınız "Tütünsüz" sahənizi müəyyən edir. Onu heç vaxt sağlamlıq yoldaşlarınızla və ya ailənizlə paylaşmırıq. | たばこやニコチン製品を使わないことは、健康で長生きにつながるとされる習慣のひとつです。回答は「たばこなし」の項目に使われ、家族や仲間に共有されることはありません。 |
| | Back-translation | | Not using tobacco and nicotine products is one of the habits linked to a long and healthy life. Your answer sets your "Smoke-free" area. We never share it with your health companions or your family. | Not using tobacco or nicotine products is one of the habits said to lead to living long in good health. Your answer is used for the "Smoke-free" item, and it is never shared with your family or companions. |
| W2 | `onboarding.alcohol.whyWeAskBody` | Drinking little or no alcohol is one of the habits linked to a longer, healthier life. Your answer sets your Alcohol area and is never shared with your buddies or family. | Spirtli içkini az içmək və ya heç içməmək uzun və sağlam həyatla əlaqəli vərdişlərdən biridir. Cavabınız "Spirtli içkilər" sahənizi müəyyən edir. Onu heç vaxt sağlamlıq yoldaşlarınızla və ya ailənizlə paylaşmırıq. | お酒を飲まない、または少量にとどめることは、健康で長生きにつながるとされる習慣のひとつです。回答は「お酒」の項目に使われ、家族や仲間に共有されることはありません。 |
| | Back-translation | | Drinking alcohol a little, or not at all, is one of the habits linked to a long and healthy life. Your answer sets your "Alcohol" area. We never share it with your health companions or your family. | Not drinking alcohol, or keeping it to a small amount, is one of the habits said to lead to living long in good health. Your answer is used for the "Alcohol" item, and it is never shared with your family or companions. |

**What I changed from Dr. Fatima's drafts, and why**
1. **AZ, both: the last part is now its own sentence, in the active voice.** Her draft "…və sağlamlıq yoldaşlarınız və ailənizlə heç vaxt paylaşılmır" has three "və" in one sentence and reads like a form. "Onu heç vaxt … paylaşmırıq" ("we never share it") is warmer, and it's how a person would say it. I didn't use her "nə …, nə də … göstərilmir" option: with "nə … nə" the verb is normally positive in Azerbaijani, so the negative "göstərilmir" is a double negative that editors would flag, and "göstərilmir" (isn't shown) is a different promise from "isn't shared". "paylaşmaq" also matches G69 "Paylaşdıqlarım".
2. **AZ tobacco: "Tütün və nikotinli məhsullardan"** instead of "Tütün və nikotin məhsullarından". This matches the onboarding question already in the app ("Tütün və ya nikotinli məhsullardan istifadə edirsiniz?"). "və" rather than "və ya" because the verb is negative: "using neither".
3. **AZ, both: "vərdişlərdən biridir"** instead of "vərdişlərdəndir". It means the same thing, sounds more like everyday speech and matches the W1/W2 drafts and G63.
4. **AZ, both: the area name is in quotes and uses "sahənizi" ("your area")**, so "Tütünsüz sahə" can't be read as a tobacco-free place. Straight quotes, as in the one AZ string in the app that quotes a label (`auth` "Davam edin").
5. **JA tobacco: no change.** 「使わない」 now fits better than my old 「吸わない」, because the English covers nicotine products that aren't smoked, and it matches the question 「たばこやニコチン製品を使っていますか？」.
6. **JA alcohol: 「お酒を飲まない、または少量にとどめること」** instead of 「お酒を飲む量が少ない、または飲まないこと」. Her version joins an adjective phrase and a verb phrase with 「または」, which sounds a bit stiff. Mine puts not drinking first, so non-drinkers see themselves first. 「少量にとどめる」 means keeping it small, which is not the same as 「控えめ」 ("moderate"). **The order is the other way round from the English.** Dr. Fatima to confirm.
7. **Glossary:** buddies = G64 (AZ "sağlamlıq yoldaşları", JA 「仲間」). Family = AZ "ailə" (as in G71, family plan; not the tab name "Yaxınlar", G37), JA 「家族」 (G37). Areas = G11 and G16. The first sentence is G63, with JA 「とされる」 as before.

**Length at 200% text** (about, counted by hand)

| Key | EN | AZ | JA | 200% |
|---|---|---|---|---|
| W1 tobacco | ~174 | ~216 (+24%) | ~82 | **Med**: AZ is about 11-12 lines on a 360 dp phone at 200%, EN about 9-10 |
| W2 alcohol | ~171 | ~215 (+26%) | ~82 | **Med**: same as W1 |

The onboarding spec doesn't say what "Why we ask" opens (inline text, tooltip or bottom sheet). **Halimat and Sulaman:** it has to be a container that scrolls and never cuts text off. A fixed-height tooltip would make both rows **High**. **Malik:** screenshot both in AZ at 200%, and in JA check that 「たばこなし」 and 「お酒」 don't break inside the brackets and that no line starts with 「、」 or 「。」.

**For Sulaman (done in RF-03, 6 Dec 2026; kept for the record).** Replace the value only, in the existing `onboarding.tobacco` and `onboarding.alcohol` blocks. All other keys stay as they are.

`packages/core-i18n/src/consts/en.ts`
```ts
    tobacco: {
      // HW: "Why we ask" text, decision 35
      whyWeAskBody: 'Not using tobacco or nicotine is one of the habits linked to a longer, healthier life. Your answer sets your Smoke-free area and is never shared with your buddies or family.',
    },
    alcohol: {
      // HW: "Why we ask" text, decision 35
      whyWeAskBody: 'Drinking little or no alcohol is one of the habits linked to a longer, healthier life. Your answer sets your Alcohol area and is never shared with your buddies or family.',
    },
```

`packages/core-i18n/src/consts/az.ts`
```ts
    tobacco: {
      // NEEDS NATIVE REVIEW. HW, decision 35
      whyWeAskBody: 'Tütün və nikotinli məhsullardan istifadə etməmək uzun və sağlam həyatla əlaqəli vərdişlərdən biridir. Cavabınız "Tütünsüz" sahənizi müəyyən edir. Onu heç vaxt sağlamlıq yoldaşlarınızla və ya ailənizlə paylaşmırıq.',
    },
    alcohol: {
      // NEEDS NATIVE REVIEW. HW, decision 35
      whyWeAskBody: 'Spirtli içkini az içmək və ya heç içməmək uzun və sağlam həyatla əlaqəli vərdişlərdən biridir. Cavabınız "Spirtli içkilər" sahənizi müəyyən edir. Onu heç vaxt sağlamlıq yoldaşlarınızla və ya ailənizlə paylaşmırıq.',
    },
```

`packages/core-i18n/src/consts/ja.ts`
```ts
    tobacco: {
      // NEEDS NATIVE REVIEW. HW, decision 35
      whyWeAskBody: 'たばこやニコチン製品を使わないことは、健康で長生きにつながるとされる習慣のひとつです。回答は「たばこなし」の項目に使われ、家族や仲間に共有されることはありません。',
    },
    alcohol: {
      // NEEDS NATIVE REVIEW. HW, decision 35
      whyWeAskBody: 'お酒を飲まない、または少量にとどめることは、健康で長生きにつながるとされる習慣のひとつです。回答は「お酒」の項目に使われ、家族や仲間に共有されることはありません。',
    },
```

Malik's health-word check should pass. None of the strings use "most strongly", a lifespan claim or a disease name. Run it after pasting anyway.

**For Dr. Fatima to check again**
1. JA alcohol: the order is reversed (「飲まない」 first) and it uses 「少量にとどめる」 instead of her 「飲む量が少ない」 (point 6).
2. AZ, both: "we never share it" (active) instead of "is never shared". The promise is the same, but now it comes from "we".
3. **"Never shared" has to be true in the product.** My old W1/W2 said "unless you choose to", because "What I share" (G69) might list these areas. Her 6.3 says Alcohol and Smoke-free can never be shared. Halimat and Sulaman need to confirm that the "What I share" toggles leave out both areas, in every build, before this text ships.
4. AZ "nikotinli məhsullar" and JA 「ニコチン製品」 should be read as covering vapes, heated tobacco, hookah and nicotine pouches. That's how I read them, but she should confirm the scoring scope matches.
5. JA 「とされる」 ("is said to") is still a hedge that isn't in the English. I think it's right for this text.

**Strings that most need the native reviewer:** AZ W2 "Spirtli içkini az içmək" (the object form of a general statement; "Spirtli içkidən az içmək" is the other option), the AZ quote style (straight quotes or «»), and JA W2 「少量にとどめる」 (it should read as a habit, not an instruction).

---

## 11. Proposed glossary entries

I'll add these to the [glossary](../process/glossary.md) as `proposed` in the next glossary update, after Halimat confirms the English chip names.

| ID | English | AZ | JA | Why it needs to be a term |
|---|---|---|---|---|
| G91 | Food groups: Vegetables · Fruit · Whole grains · Beans or soy · Nuts or seeds · Fish · Olive or other plant oils · None of these | Tərəvəz · Meyvə · Tam taxıl · Paxlalılar · Qoz-fındıq, tum · Balıq · Zeytun və ya bitki yağı · Bunların heç biri | 野菜・果物・玄米・雑穀など・豆・大豆製品・ナッツ・ごまなど・魚・オリーブ油・植物油・どれも食べていない | Same words on the check-in chips, the AI confirm sheet ("Counts as", G90), the weekly review and the AI labelling guide. JA chip names contain 「・」, so the list separator for JA needs a line break or Halimat's visual (glossary 1, "Separators") |
| G92 | Limit foods: Processed meat · Sugary drinks · Fried or fast food · Sweets · Very salty food | Kolbasa, sosiska · Şirin içkilər · Qızartma, fast-fud · Şirniyyat · Çox duzlu yemək | ハム・ソーセージ・甘い飲み物・揚げ物・ファストフード・甘いお菓子・塩分の多いもの | Extends G51 (the group name) with the items. Do not use: AZ "emal olunmuş ət", "zərərli"; JA 「加工肉」 (a technical, cancer-news word), 「塩辛いもの」 |
| G93 | Extras items: Water goal · Sunscreen · Time outdoors · Sauna · Mindful minutes · Time for a hobby | Gündəlik su · Günəş kremi · Təmiz havada · Sauna və ya hamam · Meditasiya · Hobbi üçün vaxt | 水分補給・日焼け止め・外で過ごす時間・サウナ・温泉・マインドフルネス・趣味の時間 | Do not use: AZ "Su hədəfi", "su norması"; JA 「水の目標」 (hədəf and 目標 are reserved for focus, G41; "norma" is banned) |

---

## 12. Open questions

| # | For | Question |
|---|---|---|
| Q1 | Halimat, Kataoka | **Morning check-ins.** Onboarding offers a morning time. At 08:00, "Drinks today", "What did you eat today?" and "Smoke-free today?" ask about a day that has barely started. In JA 「過ごせましたか」 is past tense and sounds odd at breakfast. Do morning users answer for yesterday? If so, every card question needs a "yesterday" version in all three languages |
| Q2 | Dr. Fatima | Sweet tea and kompot (row 56), brined cheese (row 67), sunflower oil and butter (row 51), home bath and 銭湯 (row 77), sake 1合 shown as 2 or 2.1 (row 40), highball size (row 31) |
| Q3 | Halimat | "Clear answer" (row 89), the edit button placement (row 86), where the food examples appear (7.3), and whether answers are kept if the sheet is closed without Done (row 2) |
| Q4 | Sulaman | Picture set by language or by region (section 1). Pre-format `{count}` with `Intl.NumberFormat` (row 42). Point `onboarding.checkIn.faceA11yLabel` at `checkIn.faceA11yLabel` (row 82). Apply the AZ helper word-order fix (section 2) |
| Q5 | Native reviewers | AZ percent sign "5%" or "%5" (row 29); "fast-fud" spelling (row 57); "Yatma vaxtı" for "fell asleep" (row 6) |

---

## 13. Strings that most need the native reviewer

1. **Health wording, with Dr. Fatima:** W1 and W2 (final in section 10.3), rows 28-42 (drink pictures and counts), 51, 56, 66-70.
2. **Words people really use for food in each country:** rows 47-49, 55-59 (AZ "Kolbasa, sosiska", "Qoz-fındıq, tum", "fast-fud"; JA 「玄米・雑穀など」「塩分の多いもの」).
3. **Replacing "goal" without hədəf / 目標:** row 74 (AZ "Gündəlik su", JA 「水分補給」).
4. **AZ placeholder grammar:** rows 4, 83, 84, 93 (no suffix on times and counts).
5. **Register and warmth:** rows 9 and 53 (AZ rewrites of batch 1 calques), 68-70 (quit mode, no guilt), 85 (JA 「また明日。」).
6. **Longest AZ strings at 200% text:** rows 31 ("Araq və ya konyak 40%, 30 ml", the only **High**), 53, 54, 61, 87, and W1 and W2. Malik: screenshot Card C and Card D at 200% on a 360 x 800 phone in AZ, and Card C in JA for the line breaks in section 6.2.

**Count:** rows 1-96 are 96 strings (rows 10-14 share one table row because they are the 5 labels of one scale), and W1 and W2 are 2 more, so **98 new strings**. Section 2 lists 18 reused keys (1 question, 5 faces, 2 answers, Need help, 3 stepper, 5 drinks keys including one AZ fix, and the onboarding face label).

# Step 2: our three alcohol questions (2f), Azerbaijani and Japanese

| | |
|---|---|
| Version | 0.1, 27 December 2026. **NEEDS NATIVE REVIEW.** Meaning approved by Dr. Fatima, 27 December 2026, with her changes in row 26 and two wine lines in Japanese (section 4). **Team builds only,** as the English |
| Owner | Seima (localisation) |
| English from | [Dr. Fatima, 27 Dec](../compliance/alcohol-questions-2026-12-27.md), sections 1, 2 and 4. Signed for team builds |
| Lengths | Compared by reading with [alcohol-fit-check.html](../design/step2-2026-12-27/alcohol-fit-check.html). **Nothing was rendered.** That page still has Halimat's stand-ins: put these texts in and look again |

- Keys with \* are names I propose. `\u00A0` is a no-break space.
- **Length limits (360 wide, 100% text):** a title line holds about 20 Latin or 11 Japanese characters. A half-width answer has about 106 pt for its text, so one word may have about 12 Latin letters or 6 Japanese characters. At 200% everything is one column.
- All sizes and amounts are neutral: no "only", "too much", "moderate" or "risk".

## 1. The questions

| # | Key\* | English | AZ | Back-translation | JA | Back-translation | Where | Length |
|---|---|---|---|---|---|---|---|---|
| 1 | `alcoholQuestions.intro` | These answers don't change your score. They help us leave out ideas that may not suit you. You can skip any question. | Bu cavablar balınızı dəyişmir. Onlar sizə uyğun olmaya biləcək təklifləri göstərməməyimizə kömək edir. İstənilən sualı keçə bilərsiniz. | These answers don't change your score. They help us not to show suggestions that may not suit you. You can skip any question. | この回答でスコアが変わることはありません。合わないかもしれない提案を表示しないために使います。どの質問もスキップできます。 | Your score doesn't change with these answers. We use them so as not to show suggestions that may not suit you. You can skip any question. | Above the questions | As the stand-in |
| 2 | `alcoholQuestions.days.title` | In a usual week, on how many days do you drink alcohol? | Adi bir həftədə neçə gün spirtli içki içirsiniz? | In an ordinary week, how many days do you drink alcohol? | ふだんの1週間で、お酒を飲む日は何日ありますか？ | In your usual week, how many days are there when you drink alcohol? | Question 1 | 3 lines |
| 3 | `alcoholQuestions.usual.title` | On a day with alcohol, about how much do you have? | Spirtli içki içdiyiniz gündə təxminən nə qədər içirsiniz? | On a day when you drink alcohol, about how much do you drink? | お酒を飲む日は、だいたいどのくらい飲みますか？ | On days you drink alcohol, about how much do you drink? | Question 2 | 3 lines |
| 4 | `alcoholQuestions.most.title` | In the last 4 weeks, what was the most you had in one day? | Son 4 həftədə bir gündə ən çox nə qədər spirtli içki içmisiniz? | In the last 4 weeks, what is the most alcohol you drank in one day? | 過去4週間で、1日に飲んだお酒の量は、最大でどのくらいですか？ | In the past 4 weeks, what is the largest amount of alcohol you drank in one day? | Question 3 | AZ 4 lines, one more than the stand-in; JA 3. **Look at it with the bar at the bottom** |
| 5 | `alcoholQuestions.chooseHigher` | If you're between two answers, choose the higher one. | İki cavab arasında qalsanız, daha böyük olanı seçin. | If you stay between two answers, choose the bigger one. | 2つの答えで迷ったときは、多いほうを選んでください。 | When you can't decide between two answers, choose the larger one. | Questions 2 and 3 | 2 lines |
| 6 | `focusDetail.alcoholCaution` | (safety note) | In the app, unchanged | | In the app, unchanged | | All three | |

## 2. The answers

| # | Key\* | English | AZ | Back-translation | JA | Back-translation | Length |
|---|---|---|---|---|---|---|---|
| 7 | `alcoholQuestions.answer.lessThan1` | Less than 1 | 1 gündən az | Less than 1 day | 週に1日未満 | Less than 1 day a week | Full width, fits. JA says "a week": 「1日未満」 alone can mean "for less than a day" |
| 8 | (numbers) | 1 to 7 | 1 to 7 | | 1 to 7 | | No text needed |
| 9 | `alcoholQuestions.answer.none` | No alcohol | İçməmişəm | I haven't drunk | 飲んでいない | Haven't drunk | Half width. JA is 6 characters: the limit |
| 10 | `alcoholQuestions.answer.upTo1` | 1 drink or less | 1 içki və ya daha az | 1 drink or less | 1ドリンク以下 | 1 drink or less | 2 lines. JA breaks 「1ドリンク / 以下」 |
| 11 | `alcoholQuestions.answer.two` | 2 drinks | 2 içki | 2 drinks | 2ドリンク | 2 drinks | Fits |
| 12 | `alcoholQuestions.answer.three` | 3 drinks | 3 içki | 3 drinks | 3ドリンク | 3 drinks | Fits |
| 13 | `alcoholQuestions.answer.fourTo5` | 4 or 5 drinks | 4 və ya 5 içki | 4 or 5 drinks | 4〜5ドリンク | 4 to 5 drinks | JA breaks 「4〜5 / ドリンク」 |
| 14 | `alcoholQuestions.answer.sixPlus` | 6 or more drinks | 6 içki və ya daha çox | 6 drinks or more | 6ドリンク以上 | 6 drinks or more | 2 lines. JA breaks 「6ドリンク / 以上」. 「以上」 includes 6 |
| 15 | the app's own `notSure` (top of the text files) | Not sure | Əmin deyiləm | I'm not sure | わかりません | I don't know | In the app. JA 6 characters: the limit |

## 3. Drink sizes

**Unchanged:** `checkIn.drinks.sizesLink`, `.oneDrinkTitle`, `.containersTitle`.

| # | Key | English | AZ | Back-translation | JA | Back-translation | Length |
|---|---|---|---|---|---|---|---|
| 16 | `checkIn.drinks.helper` | 1 drink is about a small beer (250 ml), a small glass of wine (100 ml) or a small shot of spirits (30 ml). | 1 içki təxminən bir kiçik pivə (250\u00A0ml), bir kiçik qədəh şərab (100\u00A0ml) və ya bir kiçik rümkə araqdır (30\u00A0ml). | 1 drink is about one small beer (250 ml), one small glass of wine (100 ml) or one small shot of vodka (30 ml). | 1ドリンクの目安は、ビール250ml、日本酒80ml、焼酎（25%）50mlのいずれかです。 | 1 drink is about any one of these: beer 250 ml, sake 80 ml, shochu (25%) 50 ml. | 2 to 3 lines. JA 「いずれか」 (any one), so nobody adds the three together |
| 17 | `checkIn.drinks.strongerDrinks`\* | Stronger drinks count for more. A cocktail can be more than 1 drink. | İçki nə qədər tünddürsə, bir o qədər çox sayılır. Bir kokteyl 1 içkidən çox ola bilər. | The stronger a drink is, the more it counts. One cocktail can be more than 1 drink. | アルコール度数が高いお酒ほど、ドリンク数は多くなります。カクテルは、1杯で1ドリンクを超えることがあります。 | The higher the alcohol strength, the larger the number of drinks. One glass of a cocktail can be more than 1 drink. | Wraps |

**One line for each size,** drink at the start, amount at the end. Each language has its own drinks, so these are lists, not translations of each other. Grams = ml × strength × 0.789.

### 1 drink (about 10 g of alcohol)

| # | English | AZ: drink | AZ: amount | JA: drink | JA: amount | Grams |
|---|---|---|---|---|---|---|
| 18 | Beer (5%): 250 ml | Pivə (5%) | 250\u00A0ml | ビール（5%） | 250ml | 9.9 |
| 19 | Wine (12%): 100 ml | Şərab (12%) | 100\u00A0ml | 日本酒（15%） | 80ml | 9.5 / JA 9.5 |
| 20 | Spirits (40%), such as vodka or whisky: 30 ml | Araq, konyak və ya viski (40%) | 30\u00A0ml | 焼酎（25%） | 50ml | 9.5 / JA 9.9 |
| 21 | none | none | none | ウイスキー（40%） | 30ml（シングル） | JA 9.5 |
| 21a | none | none | none | ワイン（12%） | 100ml | JA 9.5 |

Back-translations. AZ: beer; wine; vodka, cognac or whisky. JA: beer; sake; shochu; whisky, "a single"; wine.

### Common sizes

| # | English | AZ: drink | AZ: amount | JA: drink | JA: amount |
|---|---|---|---|---|---|
| 22 | Can of beer (330 ml): about 1.3 drinks | Bir banka pivə (330\u00A0ml) | təxminən 1,3 içki | 缶ビール（350ml） | 約1.4ドリンク |
| 23 | Large beer (500 ml): about 2 drinks | Böyük pivə (0,5\u00A0l) | təxminən 2 içki | 缶ビール（500ml） | 約2ドリンク |
| 24 | Glass of wine (150 ml): about 1.4 drinks | Bir qədəh şərab (150\u00A0ml) | təxminən 1,4 içki | 日本酒1合（180ml） | 約2ドリンク |
| 25 | Bottle of wine (750 ml): about 7 drinks | Bir şüşə şərab (750\u00A0ml) | təxminən 7 içki | 缶チューハイ（5%、350ml） | 約1.4ドリンク |
| 26 | Large shot of spirits (50 ml): about 1.6 drinks | Bir rümkə araq (50\u00A0ml) | təxminən 1,6 içki | 缶チューハイ（7%、350ml） | 約2ドリンク |
| 27 | none | none | none | 缶チューハイ（9%、350ml） | 約2.5ドリンク |
| 27a | none | none | none | グラスワイン（150ml） | 約1.4ドリンク |

Back-translations. AZ: a can of beer; large beer; a glass of wine; a bottle of wine; a shot of vodka. JA: canned beer 350 ml; canned beer 500 ml; one gō of sake; canned chuhai at 5%, 7% and 9%; a glass of wine. The wine lines (21a, 27a) are natural Japanese, and the sizes are right: 9.5 g and 14.2 g (Seima, 27 Dec).

## 4. For Dr. Fatima

1. **AZ, rows 22 and 25 are new in the Azerbaijani list** (can of beer, bottle of wine). The numbers are from your signed English. Row 26 says "a shot", not "a large shot": 50 ml is the usual rümkə.
2. **AZ, row 20:** "viski" is new next to "araq" and "konyak". Same strength and size.
3. **JA, row 21:** the app says 「ハイボール1杯」 (one highball) for 30 ml of whisky. Many highballs have more, and the new line says that a cocktail can be more than 1 drink. I wrote 「シングル」 (a single), which is exact.
4. **JA, row 26:** 350 ml at 7% is 1.93, and glossary G52 says 1.9. By the display rule in snap-confirm 5.1 ("within 0.1 of a whole number") a logged can could show "about 2". I kept 1.9. Which one is right?
5. **JA has no wine.** If you want it, the signed English sizes can be used: ワイン（12%） 100ml, and グラスワイン（150ml） 約1.4ドリンク.
6. **"1 drink or less" and "No alcohol" (question 3)** overlap in the English: someone who drank nothing fits both. "No alcohol" comes first, so most people will choose it. No change needed from my side.

**Dr. Fatima's answers, 27 December 2026**
- **1 and 2:** fine.
- **3:** yes, 「シングル」.
- **4: "about 2" (約2ドリンク).** The app's own rule (`displayDrinkCount` in `snapDrinks.ts`) shows 2 for a logged can, and the same can must show the same amount everywhere. Row 26 is changed. The old 約1.9 also goes from `ja.ts`, [the check-in design](../design/daily-check-in.md) and G52.
- **5:** yes, add wine. Rows 21a and 27a are new, with the signed English sizes. The helper (row 16) stays without wine.
- **6:** agreed.

## 5. For Sulaman and Halimat

**The lists have different lengths:** 3 and 5 lines in English and Azerbaijani, 5 and 7 in Japanese. The text checks refuse an empty text and need the same keys in every language, so "one key for each line" doesn't work as it stands. Leaving out lines isn't an answer: the Japanese sizes are fixed in G52. Two ways: a list for each language outside the shared keys, or one text for each list, split into lines by the app. Sulaman decides.

## 6. For the native reviewers

Everything needs review. First:
- **AZ:** 1, 4, 9 ("İçməmişəm"), 10 and 14 ("1 içki" as a measure), 17 ("tünd").
- **JA:** 4 (「最大で」 neutral enough?), 7, 13, 16, 17.
- **Both:** does any line sound like a judgement or a test?

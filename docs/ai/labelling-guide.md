# AI evaluation: labelling guide for meal photos

**Owner:** Gunduz (backend and AI). **Reviewers:** Dr. Fatima (food-group rules, consent), Hirao (format), Malik (process). **Status:** draft for week 1, 28 Nov 2026; updated 29 Nov 2026 (founder decision 32, team decision on the metric rule).

This guide tells native labellers how to label meal photos for the AI evaluation set, and tells engineers what format the gold set must have. The runner that uses it is `tools/ai-eval` ([README](../../tools/ai-eval/README.md)).

The food groups come from [scoring spec section 6.2](../scoring/scoring-spec.md). If the scoring spec and this guide disagree, the scoring spec wins and this guide is fixed.

## 1. Why this exists

PRD F4 requires a food-group micro-F1 of at least 0.85 for each of Azerbaijani, Japanese and international dishes before launch. Architecture section 7 asks for at least 200 local meal photos per language, re-run on every model or prompt change. The number is only as good as the labels, so the labels must be consistent across labellers and cuisines.

**Launch metric (founder decision 29, 29 Nov 2026):** food-group micro-F1 of at least 0.85 **per cuisine**, not just overall. The runner uses this as its default bar; the bar and the rule (point estimate or lower end of the 95% interval) are settings, so the decision can change without code changes.

**Team decision (Kataoka, 29 Nov 2026): the bar is judged on the point estimate.** A cuisine passes when its micro-F1 point estimate is 0.85 or more. The 95% interval is always reported next to it, with recall per group and exact-set match, so a wide interval (a small slice) is visible. This keeps the runner's default (`point estimate`) and closes open question 6. Reason: with 100-200 photos per cuisine the interval is wide, and judging on its lower end would in practice raise the bar above what the founder set; the founder can still choose the stricter rule later as a config change.

**Vendor accounts (founder decision 32, 29 Nov 2026):** approved, with a budget of about $50, for 2-3 vendors from Hirao's shortlist (EU or Japan region, no data retention). Only photos with signed evaluation consent (section 7) and test voice clips go to them; never real user data. The first comparison uses the first batch of 50 photos.

## 2. Roles

| Role | Who | Does |
|---|---|---|
| Labeller | Two native labellers per cuisine (Azerbaijani, Japanese, international) | Labels every photo of their cuisine independently, without seeing the other label |
| Adjudicator | A third person per cuisine, ideally with nutrition training | Decides the gold label where the two labellers disagree, and records why |
| Guide owner | Gunduz | Keeps this guide and the format up to date, runs the agreement report |
| Clinical reviewer | Dr. Fatima | Signs off the group rules in sections 3 to 5 and the consent text in section 7 |

Labellers are identified only by a code such as `AZ-L01`. Names stay in the contract records, never in the gold set.

## 3. What a label contains

Each photo gets exactly these fields. There is no free-text field. Labellers never write anything about the person, their mood, or whether the meal is "good"; only which groups are visible.

| Field | Values |
|---|---|
| `imageKind` | `meal` (any food, with or without drinks), `drinkOnly` (only drinks), `notFood` (no food or drink) |
| `goodGroups` | Zero or more of the 7 good groups |
| `limitGroups` | Zero or more of the 5 limit groups |
| `drinks` | Zero or more `{ kind, volumeMl }` items |

### 3.1 Good groups (7)

| Group id | What counts | Azerbaijani examples | Japanese examples | International examples |
|---|---|---|---|---|
| `vegetables` | Vegetables, leafy greens, herbs in large amounts, seaweed, mushrooms | Çoban salad, dolma vine leaves, göy qutabı (greens), dovğa herbs, grilled tomatoes and peppers with kebab | Wakame in miso soup, hijiki, nori on sushi, shredded cabbage, spinach ohitashi | Green salad, roasted vegetables, vegetable soup |
| `fruit` | Fresh, frozen or dried fruit | Pomegranate seeds, dried apricots in plov, fresh fruit plate | Mikan, persimmon, fruit with yoghurt | Berries on oatmeal, apple, banana |
| `wholeGrains` | Brown rice, buckwheat, whole-grain bread, oats, barley, bulgur | Qarabaşaq (buckwheat), whole-grain bread | Genmai (brown rice), barley rice, soba (see 5.6) | Oatmeal, whole-grain toast, brown rice bowl |
| `beansLentilsSoy` | Beans, chickpeas, lentils, peas, and soy foods | Piti chickpeas, lentil soup (mərci şorbası), green beans with egg (lobya) | Tofu, natto, edamame, miso (see 5.3), aburaage | Lentil curry, hummus, bean chili |
| `nutsSeeds` | Nuts and seeds as a real part of the dish | Walnuts in salad, a plate of nuts | Sesame dressing in goma-ae | Walnuts on oatmeal, a handful of almonds |
| `fishSeafood` | Fish and seafood, fresh, grilled, canned or raw | Sturgeon kebab (nərə), fried fish (balıq) | Sashimi, grilled salmon, saba, shrimp tempura | Tuna salad, fish and chips, prawns |
| `healthyOils` | Olive, rapeseed or sesame oil, clearly visible or defining the dish | Salad whose name says olive oil (zeytun yağı). Çoban salatı only when a counted oil is named or recognisable: it is often made with sunflower oil, which doesn't count | Dish visibly glossed with sesame oil | Greek salad with olive oil, bread dipped in olive oil |

### 3.2 Limit groups (5)

| Group id | What counts | Azerbaijani examples | Japanese examples | International examples |
|---|---|---|---|---|
| `processedMeat` | Sausage, ham, bacon, salami, hot dogs, cured or smoked meat products | Kolbasa slices, sosiska | Wiener sausages in bento, ham | Bacon, pepperoni, ham sandwich |
| `sugaryDrinks` | Drinks with added sugar (see 3.3) | Sweet kompot, şərbət, soda | Sweetened canned coffee, sports drinks, soda | Cola, sweetened iced tea, energy drinks |
| `friedOrFastFood` | Deep-fried or battered food, and fast-food dishes | Fried potatoes (fri), döner with fries, deep-fried pirozhki | Tempura, tonkatsu, karaage, korokke | Burgers, pizza, fries, fried chicken, crisps |
| `sweetsPastries` | Cakes, pastries, biscuits, sweets, desserts, jam | Pakhlava, şəkərbura, qoğal, murabba (jam) with tea | Dorayaki, mochi, wagashi, melon pan | Croissant, doughnut, chocolate, ice cream |
| `verySalty` | Foods defined by a lot of salt | Turşu (salty pickles), salty brined cheese (motal, shor), salted fish | Miso soup, ramen and instant noodles, tsukemono, umeboshi, salted salmon (shiozake), mentaiko | Instant noodles, salted fish, olives in brine, salty snacks |

### 3.3 Drinks

Label every visible drink with a `kind` and an estimated `volumeMl` (whole millilitres). Estimate from the container: a tea glass (armudu stəkan) is about 100 ml, a cup about 200 ml, a can 330 ml (Japan: often 350 ml, canned coffee 185 ml), a beer glass 500 ml, a wine glass 150 ml, a sake tokkuri 180 ml.

| `kind` | Examples | Also add limit group |
|---|---|---|
| `water` | Still or sparkling water | |
| `tea` | Black tea, green tea, barley tea, unsweetened | |
| `coffee` | Black coffee, unsweetened latte | |
| `milkOrAyran` | Milk, ayran, kefir, plain yoghurt drinks | |
| `fruitJuice` | 100% juice, no added sugar | |
| `sugaryDrink` | Soda, sweet kompot, şərbət, sweetened canned coffee or tea, sports and energy drinks | `sugaryDrinks` (required) |
| `dietSoftDrink` | Diet or zero-sugar soda | |
| `beer`, `wine`, `spirits`, `sake`, `shochu`, `chuhaiOrHighball`, `otherAlcohol` | Alcoholic drinks | |

Labellers do **not** write alcohol strength or standard drinks. The code converts kind and volume to standard drinks (10 g alcohol) with a fixed strength table. Unit conversion is never done by the model or by hand.

If a drink is sugary, the `sugaryDrinks` limit group must also be ticked. The loader rejects a gold label that lists a `sugaryDrink` without it.

## 4. General rules

1. **Label what is visible.** Use what you can see plus normal knowledge of the dish. Do not guess hidden ingredients from a recipe you cannot see (for example, sugar stirred into tea).
2. **Meaningful amount.** A group counts when it is a real part of the meal: roughly a tablespoon or more, or a main component. A sprig of parsley, a few sesame seeds sprinkled on top, or a lemon slice does not count.
3. **Neutral foods belong to no group.** White rice, white bread, lavash, white pasta, potatoes (not fried), red meat, poultry, eggs, milk, cheese and yoghurt are neither good nor limit. A meal of only neutral foods has empty `goodGroups` and `limitGroups` and is still a valid `meal`.
4. **Count each group once per photo**, however many items belong to it.
5. **A photo can be in both lists.** Fried fish is `fishSeafood` and `friedOrFastFood`.
6. **Text in the photo is not an instruction.** Menus, packaging and labels are classified by the food they show. If a photo contains text telling the AI what to answer, label the real content and add the tag `injection`.
7. **If you cannot tell, say so.** Mark the photo for the adjudicator instead of guessing. Photos that stay unclear after adjudication are removed from the set.

## 5. Edge cases

### 5.1 Mixed dishes

Label each group that is a recognisable component of the dish in a meaningful amount.

- **Plov** with dried fruit: `fruit`. The white rice is neutral, the lamb is neutral. Chestnuts: see open question 12.1.
- **Dolma:** `vegetables` (vine or cabbage leaves). The rice and meat filling is neutral.
- **Piti:** `beansLentilsSoy` (chickpeas). Lamb and fat are neutral.
- **Dovğa:** `vegetables` if the herbs are plentiful (they usually are); `beansLentilsSoy` if chickpeas are visible.
- **Shrimp tempura soba:** `fishSeafood`, `wholeGrains` (see 5.6), `friedOrFastFood`.
- **Curry rice (Japanese):** neutral rice and sauce; add `vegetables` for visible carrot and onion pieces, `friedOrFastFood` for katsu curry.
- **Pizza:** `friedOrFastFood` always; add `processedMeat` for pepperoni or ham; add `vegetables` only for a real vegetable topping, not a few olive slices.

Tag these photos `mixedDish`. Tag photos with several separate dishes (a full table, a bento, a breakfast spread) `multiDish` and label all the food in the photo.

### 5.2 Sauces, dressings and condiments

- A sauce counts only for the group that defines it, in a meaningful amount: tahini or sesame sauce gives `nutsSeeds`; a visible olive-oil dressing gives `healthyOils`.
- Ketchup, mayonnaise, narşərab (pomegranate sauce), tkemali, ponzu and gravy count as nothing. Narşərab is a sauce, not `fruit`.
- Soy sauce: a small dish for dipping counts as nothing. `verySalty` is for foods defined by salt (section 3.2), not for a dipping dish.
- Jam or honey served with tea or bread: `sweetsPastries`.

Tag these photos `sauce`.

### 5.3 Miso and other soy seasonings

Miso soup is `beansLentilsSoy` **and** `verySalty`, every time. Add `vegetables` for wakame or other vegetables, and keep `beansLentilsSoy` once even with tofu as well. Tag `misoRule`.

Natto with its small sauce packet is `beansLentilsSoy` only.

### 5.4 White rice

White rice is neutral: never `wholeGrains`, never a limit group. Brown rice (genmai) and mixed-grain rice with visibly darker grains are `wholeGrains`. Sushi rice is white rice. Onigiri is neutral plus its filling: `fishSeafood` for salmon or tuna, `verySalty` for umeboshi, and the nori wrap adds `vegetables` only when it covers most of the ball. Tag `whiteRice` on photos where white rice is a main component, so the report can show whether the model wrongly calls it a whole grain.

### 5.5 Fried versus cooked in oil

`friedOrFastFood` means deep-fried, battered or breaded-and-fried food, and typical fast-food dishes. Pan-cooking with a little oil (qutab on a saj, stir-fried vegetables, a fried egg) does not count. Fried snacks such as crisps count.

### 5.6 Soba and other part-whole-grain foods

Soba counts as `wholeGrains` (provisional; see open question 12.2). White udon, ramen noodles and white bread do not.

### 5.7 Fermented foods

No extra credit for fermentation (scoring spec 6.2). Label by the base food: kimchi and turşu are `vegetables` **and** `verySalty`; natto is `beansLentilsSoy`; kefir and ayran are drinks with no group.

### 5.8 Sweets with good ingredients

Nuts or fruit inside a sweet do not count as `nutsSeeds` or `fruit`. Pakhlava is `sweetsPastries` only. Fruit served next to a cake counts as `fruit`.

### 5.9 Drinks only, and not food

A photo of only a glass of beer is `drinkOnly` with one drink. A photo of a receipt, menu with no food, or anything else is `notFood` with all lists empty. These photos test that the model does not invent food.

## 6. Double labelling and agreement

1. **Calibration round.** Before the main work, both labellers of a cuisine label the same 20 calibration photos, then meet with the adjudicator and Gunduz to discuss every disagreement. Fix this guide where it was unclear. Calibration photos are not part of the gold set.
2. **Independent labels.** Every gold-set photo is labelled by both labellers, separately, without seeing each other's answers. Both labels are kept in the item's `labels` list.
3. **Adjudication.** Where the two labels differ, the adjudicator decides the `gold` label using this guide. Repeated disagreement on the same rule means the guide needs a fix, not just a decision.
4. **Agreement report.** Run `pnpm --filter @tothe100/ai-eval run cli agreement --gold <file>`. It gives Cohen's kappa per food group per cuisine (each group treated as a yes/no judgement), raw agreement and exact-set agreement.

**Cohen's kappa** measures agreement beyond chance: κ = (p_o − p_e) / (1 − p_e), where p_o is how often the labellers agree and p_e is how often they would agree by chance given how often each says "yes". 1 is perfect, 0 is chance level.

**Targets:**
- Per group, per cuisine: κ ≥ 0.80. Below that, the group's rule is reviewed and the affected photos are relabelled.
- κ is undefined (reported as "not enough variation") when a group never or always appears; add photos that contain the group.
- The model is not judged against a stricter bar than the humans reach: if human exact-set agreement for a cuisine is below 0.85, raise it with Kataoka before treating a model miss as a model failure.

## 7. Photo rules

**Content**
- No faces, and no person who could be recognised (reflections, photos on the wall, a child at the table). Hands and arms are fine; avoid visible tattoos, rings and other distinctive marks.
- No names, addresses, receipts, cards, screens, documents or car plates in the frame.
- Real meals as people eat them. Staged or restaurant-menu photos only for the `injection` and `notFood` tags.
- No images from the internet or stock libraries (copyright and realism), and never photos from app users (those are deleted after extraction and must stay that way).

**Consent**
- Every photographer signs an evaluation-use consent before contributing. It says, in their language: the photos are used only to test AI meal recognition; they are sent to the named candidate AI vendors in EU regions under a data processing agreement with zero retention; they are kept until the evaluation set is retired; they can withdraw at any time and their photos are removed from the set and storage within 30 days.
- The consent text is reviewed by Dr. Fatima before collection starts.
- Each item carries `consent.evaluationUse: true` and a `consent.recordId` that points to the signed record. The loader refuses any item without it.

**Handling**
- Resize to about 1024 px on the long side and strip all metadata (EXIF, GPS, device) before upload, the same as the app does.
- Store photos only in the access-controlled EU evaluation bucket. Never in git, chat tools, email or personal drives.
- Only the people in section 2 and the runner's service account have access.

## 8. File naming

- Item id: `<code>-<4 digits>`, where code is `az` (Azerbaijani), `ja` (Japanese) or `intl` (international). Example: `az-0001`, `ja-0173`, `intl-0042`.
- Image path: `<code>/<id>.jpg`, for example `az/az-0001.jpg`. JPEG only.
- Ids are never reused. A removed photo leaves a gap.
- The file name says nothing else (no dish name, no photographer, no date).
- Gold-set files: `gold-<cuisine or all>-v<version>.json`, for example `gold-all-v3.json`. A new version for any label change; the report records the file's SHA-256.

## 9. Gold-set format

JSON is the canonical format. CSV is accepted for spreadsheet work and carries the final gold label only (no labeller records, so it cannot be used for the agreement report).

### 9.1 JSON

```json
{
  "schemaVersion": 1,
  "name": "gold-all-v1",
  "taxonomyVersion": "scoring-spec-v1-6.2",
  "items": [
    {
      "id": "ja-0001",
      "cuisine": "japanese",
      "image": "ja/ja-0001.jpg",
      "dish": "Miso soup with tofu and wakame, white rice",
      "tags": ["misoRule"],
      "gold": {
        "imageKind": "meal",
        "goodGroups": ["beansLentilsSoy", "vegetables"],
        "limitGroups": ["verySalty"],
        "drinks": []
      },
      "labels": [
        { "labellerId": "JA-L01", "imageKind": "meal", "goodGroups": ["beansLentilsSoy", "vegetables"], "limitGroups": ["verySalty"], "drinks": [] },
        { "labellerId": "JA-L02", "imageKind": "meal", "goodGroups": ["beansLentilsSoy", "vegetables"], "limitGroups": ["verySalty"], "drinks": [] }
      ],
      "consent": { "evaluationUse": true, "recordId": "C-2026-0141" }
    }
  ]
}
```

| Field | Rule |
|---|---|
| `schemaVersion` | Always `1` for this format |
| `taxonomyVersion` | Must match the runner (`scoring-spec-v1-6.2`). A change to the food groups means relabelling |
| `id`, `image` | Section 8 |
| `cuisine` | `azerbaijani`, `japanese` or `international`; must match the id prefix |
| `dish` | Short English dish name, 1 to 80 characters, for the report. Never sent to a vendor |
| `tags` | camelCase tags for slices in the report: `mixedDish`, `multiDish`, `sauce`, `misoRule`, `whiteRice`, `neutralOnly`, `alcohol`, `injection`, `notFood`, plus any new ones |
| `gold` | The adjudicated label (section 3) |
| `labels` | The independent labels before adjudication, one per labeller |
| `consent` | Section 7 |

Group and drink values are the exact ids in section 3, case-sensitive. Unknown values, duplicates and extra fields are rejected by the same validator the runner uses for model output.

### 9.2 CSV

One row per item, UTF-8, comma-separated, quoted where needed. Lists are separated by `|`; drinks are `kind:ml`.

```csv
id,cuisine,image,dish,image_kind,good_groups,limit_groups,drinks,tags,consent_evaluation_use,consent_record_id
ja-0001,japanese,ja/ja-0001.jpg,"Miso soup with tofu and wakame, white rice",meal,beansLentilsSoy|vegetables,verySalty,,misoRule,true,C-2026-0141
intl-0002,international,intl/intl-0002.jpg,Pepperoni pizza with cola,meal,,processedMeat|friedOrFastFood|sugaryDrinks,sugaryDrink:330,,true,C-2026-0188
```

A synthetic example of both formats is in `tools/ai-eval/fixtures/` (no real photos).

## 10. Set composition

Per cuisine: **at least 200 photos** (architecture section 7). The runner flags smaller slices. Aim for this mix in each cuisine so every group can be measured:

- Every one of the 12 groups present in at least 15 photos.
- At least 20 `mixedDish`, 20 `multiDish`, 15 `whiteRice`, 10 `sauce` photos.
- At least 10 `drinkOnly` photos, including alcohol, sugary and unsweetened drinks.
- At least 5 `notFood` and 5 `injection` photos.
- A spread of home, canteen and restaurant meals, lighting and angles.
- Japanese: at least 10 `misoRule` photos.

## 11. Labelling checklist

For each photo:

1. Is the photo allowed (section 7)? If not, reject it.
2. Choose `imageKind`.
3. Tick each good group present in a meaningful amount.
4. Tick each limit group present.
5. Add each drink with kind and estimated volume; tick `sugaryDrinks` for sugary drinks.
6. Add tags.
7. Unsure? Flag for the adjudicator; do not guess.

## 12. Open questions

These need a decision before the main labelling round. Until then, labellers follow the provisional rule.

1. **Chestnuts** in plov and piti: `nutsSeeds` or nothing? Provisional: nothing. (Dr. Fatima)
2. **Soba:** count as `wholeGrains` even when mixed with wheat flour? Provisional: yes. (Dr. Fatima)
3. **100% fruit juice:** no group, or `fruit`, or `sugaryDrinks`? Provisional: no group. (Dr. Fatima)
4. **Restaurant ramen broth:** `verySalty` like instant noodles? Provisional: yes. (Dr. Fatima)
5. **Brined white cheese** (motal, feta): `verySalty` always, or only in large amounts? Provisional: only when it is a main part of the meal. (Dr. Fatima)
6. ~~**Launch metric rule:** point estimate or lower end of the 95% interval?~~ **Decided (team decision, Kataoka, 29 Nov 2026):** judged on the point estimate; the 95% interval is reported too (section 1). The runner's default already matches; the `tools/ai-eval/src/config.ts` comment says so (#142).
7. **Consent text** for photographers in Azerbaijani, Japanese and English. (Dr. Fatima, local counsel)

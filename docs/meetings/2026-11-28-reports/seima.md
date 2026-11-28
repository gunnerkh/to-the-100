## Seima (localisation)

### Done and how good it is
- The rules are good: tone rules, the 40% length allowance, start/end layout, region formats, polite register (Siz, です/ます), and checklist E (native review, glossary, 200% text). The architecture already plans `core-i18n` with i18next and ICU plurals.
- There are some food localisation hints (dolma, plov, miso soup, natto) and a Japanese drink picture.
- Nothing has been made yet: no glossary, no string inventory, no keys, no translations, no reviewers. We are ready on paper only.

### Risks and gaps
1. **English copy breaks its own rules:** "AI read this. Please check." Suggested fix: "AI read this. Check it looks right."
2. **Phrases that will translate badly:** "Snap or say" (wordplay), "I slipped", "fits nicely into today", "winding down", "Cheer" (used as both noun and verb), "buddy" (Azerbaijani "dost" clashes with "Friends", and Japanese has no warm direct word for it).
3. **Strings built from pieces:** "Mum reached her step goal", "2 lower than last week · See why", "3 of 5 days". These need whole-sentence keys with placeholders. Azerbaijani nouns stay singular after numbers ("3 gün").
4. **Term clashes:** the pillar "Body" has the same name as the group "Body". "Good" and "Great" are used both as levels and as mood faces.
5. **Mood faces "Very low / Low":** 低い sounds clinical and unnatural for mood in Japanese. This needs Dr. Fatima's input.
6. **Drink equivalents:** a 350 ml can of 5% beer is about 14 g of alcohol, but Japan's guidance counts in grams (verify). Strong chuhai (9%) is common. In Azerbaijan, beer, wine, vodka/araq and konyak are typical.
7. **Moai and Ikigai for Japanese users:** in everyday Japanese, 模合 usually means a savings circle, and 生きがい is a normal word. Selling them as an "Okinawan secret" can feel exoticising.
8. **Brand in translation:** "To-the-100" rendered as 100歳まで / 100 yaşa must not read as a lifespan promise (compliance 2.3).
9. **Local examples:** notification names (Murad) and dates ("28 Dec") need per-language versions. For food: Azerbaijani tea is usually served with jam or sugar (Sweets), turşu and pendir are very salty, and qutab, mərci şorbası and dovğa should be covered. For Japan: tsukemono, umeboshi and ramen soup are very salty, karaage is fried, edamame and tofu count as soy.

### Sample: proposed AZ and JA labels
(*) means this most needs a native speaker's check.

| English | Azerbaijani | Japanese |
|---|---|---|
| Activity | Hərəkət | 活動 (*) |
| Fitness and strength | Fiziki forma və güc (*) | 体力・筋力 |
| Sleep | Yuxu | 睡眠 |
| Body | Bədən (*, group clash) | からだ (*, clash; option 体型 may feel judging) |
| Food | Qidalanma | 食事 |
| Smoke-free | Siqaretsiz (*) | たばこなし (*, must cover heated tobacco) |
| Alcohol | Alkoqol | お酒 |
| Mood | Əhval | 気分 |
| Family and friends | Ailə və dostlar | 家族・友人 |
| Purpose | Həyat məqsədi (*) | 生きがい (*, overlaps Ikigai story) |
| Health numbers | Sağlamlıq göstəriciləri (*, long) | 健康の数値 |
| Getting started | Başlanğıc | これから (*) |
| Good | Yaxşı | 良い |
| Great | Əla | とても良い (*) |
| Tab: Home | Ana səhifə | ホーム |
| Tab: Progress | İrəliləyiş (*) | あゆみ (*, option 記録) |
| Tab: Family | Yaxınlar (*, covers buddies) | つながり (*, option 家族) |
| Tab: Me | Profil ("Mən" sounds odd) | マイページ |

"Sağlamlıq göstəriciləri", "Fiziki forma və güc" and "Ana səhifə" may not fit on the tab bar or a pillar row at 200% text.

### My top 3 priorities for the next 2 weeks
1. **Glossary v1** (`docs/process/glossary.md`)
   - Why: every later string depends on it.
   - Done means: about 60 terms, each with EN/AZ/JA, a definition, "do not use" alternatives and a status (proposed or native-approved), with the Body and buddy clashes resolved together with Halimat.
   - Effort: 2 days, plus native review.
2. **English source-copy pass and string inventory**
   - Why: fixing English now is cheaper than fixing three languages later.
   - Done means: every quoted string in docs/design has a proposed key (with Sulaman), context, a max length, plural or placeholder notes, and flags for idioms, rule breaks and health wording.
   - Effort: 3 days.
3. **Localised food and drink catalogue, plus the review workflow**
   - Why: the AI test set and the check-in depend on it, and so does user trust.
   - Done means: top 50 dishes per language mapped to food groups, drink equivalents checked by Dr. Fatima, local example names and holidays (Novruz, Ramadan, お正月, お盆), and a written workflow (machine draft, then my review, then native review, then a health check, then a pseudo-locale +40% screenshot check by Malik).
   - Effort: 4 days.

### What I need
- **Founder:** 2 paid native reviewers (Azerbaijani, Japanese), ideally one aged 50+, about 4 hours a week each. Also a decision on how the brand name is rendered in AZ and JA.
- **Halimat:** agreement to fix the English source strings and the term clashes.
- **Sulaman:** the key naming convention and a pseudo-locale build.
- **Dr. Fatima:** drink equivalents per country, mood face wording, and the 2.3 wording table approved in AZ and JA.
- **Malik:** 200% text plus pseudo-locale checks in the QA plan.
- **Kataoka:** a localisation milestone before the copy freeze.

Note: these are AI proposals. A native speaker must check everything above before release, especially the starred labels, the mood faces, Smoke-free, Purpose, the tab names and all notification text.

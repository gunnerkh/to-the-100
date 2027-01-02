# To-the-100: native review, batch 1 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 1 |
| Owner | Seima (localisation). Health rows also go to Dr. Fatima; English fixes to Halimat; keys to Sulaman |
| Last updated | 29 November 2026 |
| Strings | **158** (56 already in the app's locale files: app name, 4 tabs and 51 health data check strings; 102 proposals for screens being built now) |
| Status | Everything here is `seima-reviewed` at most. **Nothing is native-approved.** Budget for the two paid native reviewers (AZ, JA) approved on 29 Nov 2026 ([decision 33](../product/decisions-log.md)); review starts when they are contracted |
| Related | [Glossary](../process/glossary.md), [string inventory](string-inventory.md), [design foundations 4 and 6](../design/README.md), [PR checklist E and F](../process/pr-checklist.md), [compliance 2.3](../compliance/compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads), [notifications](../design/notifications.md) |

This is the first set of strings for our two native reviewers (one for Azerbaijani, one for Japanese). It covers the screens people see first and the screens where wrong wording does the most harm: onboarding, health permissions, the daily check-in, the Home score, the paywall and free month, Need help, notifications, and all the Azerbaijani and Japanese text currently in the app (tab names and the health data check screen).

The Azerbaijani and Japanese text was written by an AI language reviewer (Seima). It has to be checked by a native speaker before anything ships to users.

---

## 1. Brief for the reviewers

**Thank you for helping.** You are the person who decides whether this sounds right. If something reads like a translation, it's wrong, even if the grammar is fine.

### Who the users are
- Adults aged **40 to 70** in Azerbaijan and Japan, many of them new to health apps. Some will use large text (up to 200%).
- The app helps with everyday habits: walking, sleep, food, alcohol, smoking, mood, time with family and friends. It gives **one score out of 100** and one small step each week.
- It is a **wellness app, not a medical app**. It never diagnoses, never says a value is "high", "low" or "normal", never names a disease next to the user's data, and never predicts how long someone will live. If a string sounds medical, clinical or judging to you, tell us.

### Register
| | Azerbaijani | Japanese |
|---|---|---|
| Address | Polite **Siz** form everywhere (edirsiniz, baxın). Never **sen** in app text | Polite **です/ます**. Plain and warm, like a kind pharmacist or a good neighbour. Not stiff keigo, not casual |
| Requests | Avoid "zəhmət olmasa" in app text | 「ください」 is fine. 「〜してみてください」 for gentle suggestions |
| Exclamation marks | None | No 「！」 |
| Numbers | Numerals, no plural after a number ("3 gün") | Numerals with counters (3日, 2杯, 1本); full-width 「。」「、」「？」 |
| Loanwords | Avoid Turkish forms (sağlık, mutlu, düşük, uygulama) and Russian calques | Katakana only for words already everyday (スコア, プラン, ホーム) |
| Tone | Kind, never judging. No guilt about missed days, no "bad habits" | Same. No 「頑張れ」, no 「失敗」 |

### Glossary rules
1. Key terms come from the [glossary](../process/glossary.md) (IDs like G39). **Use the listed word.** If it feels wrong in a sentence, say so in your comment and suggest a better word; don't change it silently in one place, because it changes everywhere.
2. **Suffixes can change, the root word can't** (sahə → sahələr → sahələrinizi).
3. **Names and placeholders.** Text in `{curly brackets}` is filled in by the app (a name, a number, a date). Don't translate or remove it.
   - **Azerbaijani:** never put a suffix directly on a `{placeholder}` or a brand name (To-the-100, Plus, Apple Health, Health Connect). The app can't know the right vowel harmony. Add a noun and inflect that instead ("To-the-100 tətbiqində", "Plus tarifi").
   - **Japanese:** the app adds 「さん」 after names; the name itself never contains it.
4. Words on the "Do not use" lists in the glossary (for example AZ "norma", "tövsiyə"; JA 「正常」「目標範囲」) must not appear.

### What to look at in each row
1. Does it sound like a person talking? Would your parent understand it the first time?
2. Is the register right (Siz; です/ます)?
3. Is the glossary term used, and does it work here?
4. Will it fit? The **Max** in the context column is the English length in characters. Azerbaijani can be about 40% longer; tell us if it can't be shortened and will need 2 lines.
5. For rows marked **HW** (health wording): would a reader take this as medical advice, a diagnosis or a judgement?

### How to return comments
- Work in a copy of this file or the shared review sheet Kataoka sends you. Add your answer in the **AZ native** or **JA native** column of [section 9](#9-comment-sheet) (or the same columns in the sheet) using the row number:
  - `OK` if it's right as written;
  - `→ new text` with a short reason if you'd change it;
  - `?` with your question if the context isn't clear enough to decide.
- For every row marked **HW**, add a one-line **English back-translation** of your final wording, so Dr. Fatima can check it without reading Azerbaijani or Japanese.
- If a glossary term is wrong, say so once in the comment sheet with the glossary ID; we'll update every string that uses it.
- Send it back to Seima through Kataoka. Please give us your name and the date so we can record "native-approved" in the glossary.
- **This batch is a list review.** Most screens aren't built yet. When Sulaman's test build has the onboarding and Home screens, we'll ask you for a short second pass on the real screens (glossary workflow step 3), especially the rows marked **LEN**.

---

## 2. How to read the tables

- **#**: row number for your comments.
- **Key**: the string key in the app (for developers; you can ignore it).
- **English**: the source. Where the [string inventory](string-inventory.md) proposes a fixed English version, the fixed version is shown.
- **AZ / JA**: the current text. Sections 3 and 4 are **in the app now** (`packages/core-i18n/src/consts/az.ts` and `ja.ts`). Sections 5 to 8 are **Seima's proposals** for screens being built; they are not in the app yet.
- **Context**: where it appears, Max (English characters; "wrap" means body text that may run to several lines), tone.
- **Seima's review**: my own check and the question I most want you to answer. **Fixed** means I changed the text in this pass (old text given).
- **Flags**: HW = health wording (Dr. Fatima), N = shown on the lock screen (must stay neutral), LEN = length risk, NAME = contains a name, LEGAL = needs legal review per market, LIC = official platform name, GL = glossary term.
- **Pri**: 1 = check first, 2 = normal, 3 = developer screen only, quick check.

---

## 3. In the app now: app name and tabs

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 1 | `app.name` | To-the-100 | To-the-100 | To-the-100 | Product name everywhere. Never translated | Correct. JA: how should a screen reader say it? Proposal 「トゥ・ザ・ハンドレッド」. Founder is still deciding how the brand reads in AZ and JA | GL G01 | 2 |
| 2 | `tabs.home` | Home | Ana səhifə | ホーム | Tab bar, max 10 | Natural, matches glossary. AZ 10 characters: check it fits under the icon at 200% | GL G35, LEN | 2 |
| 3 | `tabs.progress` | Progress | İrəliləyiş | あゆみ | Tab bar, max 10. Score history and past weekly reviews | Matches glossary. JA: is 「あゆみ」 warm and clear, or too vague for a tab? Fallback 「記録」 | GL G36 | 1 |
| 4 | `tabs.family` | Family | Yaxınlar | つながり | Tab bar, max 10. Buddies (family **or friends**), invites, cheers | **Glossary conflict.** The glossary (G37) says AZ "Ailə", JA 「家族」; the app says "Yaxınlar" / 「つながり」 (from my 28 Nov proposal). I prefer AZ "Yaxınlar" (covers friends too). JA 「つながり」 clashes with the group name 「こころとつながり」 (G22), so I'd move away from it: options 「家族」 or 「家族・仲間」. Not changed yet because a mobile test pins the text; decision needed (see 10.1) | GL G37, G22 | 1 |
| 5 | `tabs.me` | Me | Profil | マイページ | Tab bar, max 10. Profile, plan, settings, Need help | Natural, matches glossary | GL G38 | 2 |

---

## 4. In the app now: health data check (developer screen)

A screen only in **test builds**, used by the team to check that steps and sleep are read correctly from Apple Health or Health Connect. Users won't see it, but the same words (connect, access, install Health Connect) will be reused on the real permission screens, so we want them right. Tone: plain, factual. Most are short labels.

| # | Key | English | AZ | JA | Context | Seima's review | Pri |
|---|---|---|---|---|---|---|---|
| 6 | `debugHealth.title` | Health data check | Sağlamlıq məlumatlarının yoxlanışı | ヘルスデータの確認 | Screen title, max 30 | Fine. AZ 34 characters wraps at 200%; acceptable on a test screen | 3 |
| 7 | `debugHealth.openLink` | Health data check (testing) | Sağlamlıq məlumatlarının yoxlanışı (test) | ヘルスデータの確認（テスト用） | Link in Me, test builds only | Fine | 3 |
| 8 | `debugHealth.intro` | For device testing only. Health data stays on this phone unless you share the summary. | Yalnız cihaz testləri üçündür. Xülasəni paylaşmasanız, sağlamlıq məlumatları bu telefonda qalır. | 端末テスト専用です。概要を共有しない限り、ヘルスデータはこの端末の外に出ません。 | Intro, wrap | Natural in both | 3 |
| 9 | `debugHealth.loading` | Reading health data… | Sağlamlıq məlumatları oxunur… | ヘルスデータを読み込んでいます… | Loading line | Fine | 3 |
| 10 | `debugHealth.errorTitle` | Health data could not be read | Sağlamlıq məlumatlarını oxumaq mümkün olmadı | ヘルスデータを読み込めませんでした | Error title | Fine | 3 |
| 11 | `debugHealth.errorBody` | Try again. If it happens again, write down the steps on the device test sheet. | Yenidən cəhd edin. Xəta təkrarlansa, nə etdiyinizi ardıcıllıqla cihaz test vərəqində yazın. | もう一度お試しください。繰り返し起きる場合は、端末テストシートに手順を記録してください。 | Error body, wrap | **Fixed AZ.** Was "…addımları … qeyd edin": on a screen about step counts, "addımlar" reads as "steps walked", not "what you did". JA 手順 is unambiguous | 2 |
| 12 | `debugHealth.buttons.connect` | Connect health data | Sağlamlıq məlumatlarını qoşun | ヘルスデータを連携する | Button, max 24 | AZ: is "məlumatları qoşun" natural, or is "…məlumatlarına giriş verin" (give access) clearer? The same verb will be used on the real permission screen | 1 |
| 13 | `debugHealth.buttons.install` | Install Health Connect | Health Connect tətbiqini quraşdırın | ヘルスコネクトをインストール | Button, max 24 | **Fixed AZ.** Was "Health Connect-i": suffix on a brand name. Now brand + "tətbiqi" (rule 3 above). AZ 34 characters: wraps. JA uses Google's official name 「ヘルスコネクト」 | 2 |
| 14 | `debugHealth.buttons.openSettings` | Open settings | Ayarları açın | 設定を開く | Button | Fine. AZ: "Ayarlar" or "Parametrlər" on your phone? | 3 |
| 15 | `debugHealth.buttons.retry` | Try again | Yenidən cəhd edin | もう一度試す | Button | Fine | 3 |
| 16 | `debugHealth.buttons.reload` | Read again | Yenidən oxuyun | もう一度読み込む | Button | Fine | 3 |
| 17 | `debugHealth.buttons.share` | Share summary | Xülasəni paylaşın | 概要を共有 | Button | Fine. JA buttons mix 「〜する」 and noun forms (概要を共有, インストール); both are common. Tell us if one style should win | 3 |
| 18 | `debugHealth.sections.access` | Access | İcazələr | アクセス | Section heading over "Steps: allowed" | **Fixed AZ.** Was "Giriş", which usually means "login" or "introduction". "İcazələr" (permissions) is what Android shows | 2 |
| 19 | `debugHealth.sections.steps` | Steps, last {days} days | Addımlar, son {days} gün | 歩数（過去{days}日） | Section heading | Fine | 3 |
| 20 | `debugHealth.sections.sleep` | Sleep, last {days} nights | Yuxu, son {days} gecə | 睡眠（過去{days}日間） | Section heading | **Fixed JA.** Was 「過去{days}夜」: 夜 isn't a natural counter here | 3 |
| 21 | `debugHealth.sections.sources` | Data sources | Məlumat mənbələri | データの提供元 | Section heading | Fine | 3 |
| 22 | `debugHealth.sections.details` | Details | Təfərrüatlar | 詳細 | Section heading | Fine | 3 |
| 23 | `debugHealth.state.granted` | Connected | Qoşulub | 連携済み | Status | Fine | 3 |
| 24 | `debugHealth.state.deniedOrUnknownIos` | Not connected, or nothing recorded yet | Qoşulmayıb və ya hələ heç nə qeyd olunmayıb | 連携されていないか、まだ記録がありません | Status (iPhone can't tell which) | **Fixed JA.** Was 「未連携、またはまだ記録がありません」, which mixed a noun with a sentence ending | 3 |
| 25 | `debugHealth.state.deniedOrUnknownAndroid` | Not connected | Qoşulmayıb | 未連携 | Status | Fine as a short status label | 3 |
| 26 | `debugHealth.state.notInstalled` | Health Connect is not installed | Health Connect tətbiqi quraşdırılmayıb | ヘルスコネクトがインストールされていません | Status | **Fixed AZ** to match row 13 (brand + "tətbiqi") | 3 |
| 27 | `debugHealth.state.unsupported` | Not available on this phone | Bu telefonda mövcud deyil | この端末では利用できません | Status | AZ: "mövcud deyil" is standard UI; is "Bu telefonda işləmir" more natural? | 3 |
| 28 | `debugHealth.hints.settings` | You can change access in the phone settings. | İcazələri telefonun ayarlarında dəyişə bilərsiniz. | アクセスは端末の設定で変更できます。 | Hint | **Fixed AZ** to match row 18 | 3 |
| 29 | `debugHealth.hints.iosPrivacy` | iPhone does not tell apps whether access is off, so this also shows when nothing is recorded. | iPhone icazənin bağlı olub-olmadığını tətbiqlərə bildirmir. Buna görə heç nə qeyd olunmayanda da bu yazı görünür. | iPhoneはアクセスがオフかどうかをアプリに知らせないため、記録がない場合もこの表示になります。 | Hint, wrap | **Fixed AZ.** Was one long sentence with an unclear "bu, … göstərilir"; now two sentences and "bu yazı" (this message) | 2 |
| 30 | `debugHealth.hints.install` | Install Health Connect from Google Play, then come back to this screen. | Health Connect tətbiqini Google Play mağazasından quraşdırın, sonra bu ekrana qayıdın. | Google Playからヘルスコネクトをインストールして、この画面に戻ってください。 | Hint | **Fixed AZ.** Was "Health Connect-i Google Play-dən": two brand suffixes | 3 |
| 31 | `debugHealth.access.stepsAllowed` | Steps: allowed | Addımlar: icazə verilib | 歩数：許可済み | Row | Fine | 3 |
| 32 | `debugHealth.access.stepsNotAllowed` | Steps: not allowed | Addımlar: icazə verilməyib | 歩数：未許可 | Row | Fine | 3 |
| 33 | `debugHealth.access.sleepAllowed` | Sleep: allowed | Yuxu: icazə verilib | 睡眠：許可済み | Row | Fine | 3 |
| 34 | `debugHealth.access.sleepNotAllowed` | Sleep: not allowed | Yuxu: icazə verilməyib | 睡眠：未許可 | Row | Fine | 3 |
| 35 | `debugHealth.coverage.daysWithSteps` | Days with any steps: {count} of {total} ({percent}%) | Addım qeyd olunan günlər: {count}/{total} ({percent}%) | 歩数の記録がある日：{total}日中{count}日（{percent}%） | Coverage line | **Fixed both.** AZ was "{total} gündən {count}": "30 gündən 21" needs a suffix on the number (21-i, 20-si), which a placeholder can't carry; "21/30" avoids it. JA 「歩数がある日」 → 「歩数の記録がある日」 (more natural). AZ: should the percent sign come first ("%70")? | 2 |
| 36 | `debugHealth.coverage.daysAtLeast` | Days with {threshold} steps or more: {count} of {total} ({percent}%) | {threshold} və daha çox addım olan günlər: {count}/{total} ({percent}%) | {threshold}歩以上の日：{total}日中{count}日（{percent}%） | Coverage line | **Fixed AZ** as row 35 | 3 |
| 37 | `debugHealth.coverage.nightsWithSleep` | Nights with sleep: {count} of {total} ({percent}%) | Yuxu qeyd olunan gecələr: {count}/{total} ({percent}%) | 睡眠の記録がある日：{total}日中{count}日（{percent}%） | Coverage line | **Fixed both.** AZ as row 35. JA was 「睡眠がある夜：{total}夜中{count}夜」, which isn't natural | 2 |
| 38 | `debugHealth.day.steps` | {date}: {steps, plural, one {# step} other {# steps}} | {date}: {steps, plural, other {# addım}} | {date}：{steps, plural, other {#歩}} | Per-day line | Correct ICU; no plural after a number in AZ | 3 |
| 39 | `debugHealth.day.nothing` | {date}: nothing recorded | {date}: heç nə qeyd olunmayıb | {date}：記録なし | Per-day line | Fine | 3 |
| 40 | `debugHealth.night.asleep` | {date}: {hours} h {minutes} min asleep | {date}: {hours} saat {minutes} dəq yuxu | {date}：睡眠{hours}時間{minutes}分 | Per-night line | Fine. AZ "dəq" is the usual short form | 3 |
| 41 | `debugHealth.night.inBed` | {date}: {hours} h {minutes} min in bed | {date}: {hours} saat {minutes} dəq yataqda | {date}：ベッドで{hours}時間{minutes}分 | Per-night line | **Fixed JA.** Was 就床 (clinical); Apple's Japanese Health uses 「ベッドにいる時間」, so plain 「ベッドで」. JA native: natural? | 3 |
| 42 | `debugHealth.night.nothing` | {date}: no sleep recorded | {date}: yuxu qeyd olunmayıb | {date}：睡眠の記録なし | Per-night line | Fine | 3 |
| 43 | `debugHealth.sources.steps` | Steps | Addımlar | 歩数 | Label | Fine | 3 |
| 44 | `debugHealth.sources.sleep` | Sleep | Yuxu | 睡眠 | Label | Fine | 3 |
| 45 | `debugHealth.sources.stepsLine` | Steps: {names} | Addımlar: {names} | 歩数：{names} | List of app names | Fine | 3 |
| 46 | `debugHealth.sources.sleepLine` | Sleep: {names} | Yuxu: {names} | 睡眠：{names} | List of app names | Fine | 3 |
| 47 | `debugHealth.sources.none` | None found | Tapılmadı | 見つかりません | Label | Fine | 3 |
| 48 | `debugHealth.sources.builtInDevice` | Apple device (built-in sensor) | Apple cihazı (daxili sensor) | Apple端末（内蔵センサー） | Source name | Fine | 3 |
| 49 | `debugHealth.details.platformIos` | Platform: iOS (Apple Health) | Platforma: iOS (Apple Health) | プラットフォーム：iOS（ヘルスケア） | Detail | Fine. JA uses Apple's name 「ヘルスケア」; iOS has no AZ interface, so AZ keeps "Apple Health" | 3 |
| 50 | `debugHealth.details.platformAndroid` | Platform: Android (Health Connect) | Platforma: Android (Health Connect) | プラットフォーム：Android（ヘルスコネクト） | Detail | Fine | 3 |
| 51 | `debugHealth.details.osVersion` | System version: {version} | Sistem versiyası: {version} | システムのバージョン：{version} | Detail | Fine | 3 |
| 52 | `debugHealth.details.appVersion` | App version: {version} | Tətbiq versiyası: {version} | アプリのバージョン：{version} | Detail | Fine | 3 |
| 53 | `debugHealth.details.timeZone` | Time zone: {timeZone} | Saat qurşağı: {timeZone} | タイムゾーン：{timeZone} | Detail | Fine | 3 |
| 54 | `debugHealth.details.readAt` | Read at: {time} | Oxunma vaxtı: {time} | 読み込み日時：{time} | Detail | Fine | 3 |
| 55 | `debugHealth.export.title` | To-the-100 health data check | To-the-100: sağlamlıq məlumatlarının yoxlanışı | To-the-100 ヘルスデータの確認 | Title of the shared summary | Fine; the AZ colon avoids a suffix on the brand | 3 |
| 56 | `debugHealth.export.noDailyValues` | Per-day values are not included. | Günlük dəyərlər daxil edilməyib. | 日ごとの値は含まれていません。 | Line in the shared summary | Fine | 3 |

---

## 5. Proposals: score words used on Home

These words appear on Home, in the check-in and in How your score works. They are glossary terms, so a change here changes the whole app. **Not in the app yet.**

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 57 | `term.score.name` | To-the-100 score | To-the-100 balı | To-the-100スコア | Score card label, max 20 | AZ: does "bal" feel like being graded at school? (Points inside one area use "xal", G03, so the two never mix) | GL G02 | 1 |
| 58 | `term.pillar.activity` | Activity | Hərəkət | 活動量 | Area name, max 22 | Natural in both | GL G09 | 2 |
| 59 | `term.pillar.body` | Body | Bədən | 体格 | Area name (BMI and waist), max 22 | JA: 体格 (build) chosen over 体型 (shape, about looks). Does 体格 feel neutral to someone worried about their weight? | GL G17, HW | 1 |
| 60 | `term.pillar.smokeFree` | Smoke-free | Tütünsüz | たばこなし | Area name, max 22 | JA: 「たばこなし」 can read like a product label. Alternative 「スモークフリー」. 禁煙 is avoided because it sounds like a "No smoking" sign. AZ "Tütünsüz" covers hookah and vapes; natural as a label? | GL G11 | 1 |
| 61 | `term.pillar.alcohol` | Alcohol | Spirtli içkilər | お酒 | Area name, max 22. Never in notifications | Natural in both | GL G16, HW | 2 |
| 62 | `term.pillar.mood` | Mood | Əhval | 気分 | Area name, max 22. Never in notifications | Natural in both | GL G18, HW | 2 |
| 63 | `term.pillar.purpose` | Purpose | Həyat məqsədi | 生きがい | Area name, max 22 | JA: 生きがい is the plain Japanese word. Does it feel like a cliché in an app? | GL G19 | 1 |
| 64 | `term.pillar.healthNumbers` | Health numbers | Sağlamlıq göstəriciləri | 健康の数値 | Area and group name, max 22 | AZ 24 characters vs EN 14 (+71%): too long for an area row at 200%? A shorter natural label? | GL G13, HW, LEN | 1 |
| 65 | `term.group.physical` | Physical | Fiziki sağlamlıq | からだ | Group card heading, max 20 | AZ repeats "sağlamlıq" from Health numbers; alternative "Hərəkət və dinclik". JA: does 「からだ」 in hiragana look childish? Fallback 「からだの健康」 | GL G20, LEN | 1 |
| 66 | `term.group.mindPeople` | Mind and people | Ruh halı və ünsiyyət | こころとつながり | Group card heading, max 20 | Warm? JA: see row 4 (つながり also used for the tab) | GL G22 | 1 |
| 67 | `term.level.gettingStarted` | Getting started | Başlanğıc | これから | Level on an area row, max 16 | Must never sound like "poor". JA 「これから」: kind, or unclear on its own? | GL G24 | 1 |
| 68 | `term.level.good` | Good | Yaxşı | 順調 | Level, max 16 | Fine | GL G25 | 2 |
| 69 | `term.level.great` | Great | Əla | とても順調 | Level, max 16 | AZ "Əla" can sound like a school mark (5). Acceptable? | GL G26 | 2 |
| 70 | `term.level.notAddedA11yLabel` | Not added yet | Hələ əlavə olunmayıb | まだ追加していません | Screen reader for "—" | AZ +54%, read aloud only, fine | GL G27 | 2 |
| 71 | `term.mood.veryLow` | Very low | Çox qəmgin | とてもつらい | Mood face 1 of 5, max 12 | AZ "qəmgin" = sad; too strong, or right? JA: is 「とてもつらい」 acceptable next to an always-visible Need help link? Dr. Fatima decides with your back-translation | GL G28, HW | 1 |
| 72 | `term.mood.low` | Low | Bir az qəmgin | 少しつらい | Mood face 2 | As row 71 | GL G29, HW | 1 |
| 73 | `term.mood.okay` | Okay | Pis deyil | ふつう | Mood face 3 | AZ "Pis deyil" (not bad) is everyday speech. JA in hiragana so it doesn't look like a grade | GL G30 | 1 |
| 74 | `term.mood.happy` | Happy | Şad | 元気 | Mood face 4 | JA 元気 can mean physically well: does it read as mood here? | GL G31 | 1 |
| 75 | `term.mood.veryHappy` | Very happy | Çox şad | とても元気 | Mood face 5 | As row 74 | GL G32 | 1 |
| 76 | `term.mood.question` | How do you feel today? | Bu gün özünüzü necə hiss edirsiniz? | 今日の気分はいかがですか？ | Check-in mood card, max 30 | AZ can also be read as "how do you feel physically". Shorter option that uses the area word: "Bu gün əhvalınız necədir?" Which is more natural? | GL G33, LEN | 1 |
| 77 | `common.continue` | Continue | Davam edin | 次へ | Step button, max 16 | **One rule for the whole app:** AZ Siz imperative ("Davam edin") or the short form many apps use ("Davam et")? | GL G75 | 1 |
| 78 | `common.notNow` | Not now | İndi yox | あとで | Dismiss button, max 14 | Fine | GL G74 | 2 |

---

## 6. Proposals: onboarding and health permissions

Shown in the first 5 minutes. Tone: warm, short, reassuring. **Not in the app yet** (Sulaman is building these screens).

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 79 | `onboarding.welcome.title` | Habits for a longer, healthier life | Uzun və sağlam həyat üçün vərdişlər | 健康で長生きするための習慣 | First screen title, max 40 | "üçün / ための" may sound like a promise. The core line (G63) is "linked to". Dr. Fatima to confirm the title is fine | GL G63, HW | 1 |
| 80 | `onboarding.welcome.body` | One score out of 100 for habits that research links to a longer, healthier life, and one small step each week. | Elmi araşdırmaların uzun və sağlam həyatla əlaqələndirdiyi vərdişləriniz üçün 0-dan 100-ə qədər bir bal və hər həftə kiçik bir addım. | 研究で健康と長生きにつながるとされる習慣を、100点満点のスコアひとつで。そして毎週、小さな一歩をひとつ。 | Body, wrap | AZ: I avoided "100 üzərindən" (Turkish calque). Does the long participle chain read easily? JA: two fragments on purpose; too poster-like? | HW | 1 |
| 81 | `onboarding.why.question` | What do you want to stay healthy for? | Sağlam qalmaq sizin üçün nəyə görə vacibdir? | 何のために健康でいたいですか？ | Multi-select question, max 50 | AZ rephrased ("why is staying healthy important to you?"); the English ends on a preposition | — | 2 |
| 82 | `onboarding.mainFocus.drinkLess` | Drink less alcohol | Spirtli içkini azaltmaq | お酒を減らす | Answer button, max 24 | Fine | HW | 2 |
| 83 | `onboarding.consent.title` | Your health data belongs to you | Sağlamlıq məlumatlarınız sizə məxsusdur | 健康データは、あなたのものです | Consent screen title, max 40 | JA: 「あなた」 can feel direct. Is there a more natural way to say this? | — | 1 |
| 84 | `onboarding.consent.pointUse` | We use it only to build your score and suggestions. | Bu məlumatlardan yalnız balınızı hesablamaq və sizə təkliflər hazırlamaq üçün istifadə edirik. | スコアの計算と、あなたへの提案にだけ使います。 | Point with icon, wrap | AZ uses "təklif", not "tövsiyə" (sounds medical, G42) | LEGAL | 1 |
| 85 | `onboarding.consent.pointAds` | We never use it for ads, and we never sell it. | Onlardan heç vaxt reklam üçün istifadə etmirik və onları heç vaxt satmırıq. | 広告には一切使わず、販売することもありません。 | Point with icon, wrap | Natural? | LEGAL | 1 |
| 86 | `onboarding.consent.checkbox` | I agree that To-the-100 may process my health information to calculate my score. | To-the-100 tətbiqinin balımı hesablamaq üçün sağlamlıq məlumatlarımı emal etməsinə razıyam. | スコアを計算するために、To-the-100が私の健康情報を取り扱うことに同意します。 | Consent checkbox, wrap. **Wording per market comes from the lawyer** | Your job: is it understandable to a 65-year-old? Legal wording may change. AZ "emal etmək" (process) is the legal term; is it too formal? JA: 「取り扱う」 vs 「利用する」 | LEGAL, GL G01 | 1 |
| 87 | `onboarding.consent.connectAppleHealth` | Connect Apple Health | Apple Health ilə əlaqələndirin | ヘルスケアと連携する | Primary button (iPhone), max 28 | AZ "ilə" avoids a suffix on the brand. JA uses Apple's Japanese name | LIC | 1 |
| 88 | `onboarding.consent.connectHealthConnect` | Connect to Health Connect | Health Connect ilə əlaqələndirin | ヘルスコネクトと連携する | Primary button (Android), max 28 | As row 87 | LIC | 1 |
| 89 | `onboarding.consent.installHealthConnect` | Install Health Connect to add your steps automatically | Addımlarınızın avtomatik əlavə olunması üçün Health Connect tətbiqini quraşdırın | 歩数を自動で取り込むには、ヘルスコネクトをインストールしてください | State: Health Connect missing, wrap | AZ is long (78 characters); shorter version welcome | LIC, LEN | 2 |
| 90 | `onboarding.consent.permissionDenied` | No problem. You can add things yourself and connect later in Me. | Problem deyil. Məlumatları özünüz əlavə edə, sonra isə Profil bölməsində qoşula bilərsiniz. | 大丈夫です。ご自身で入力することもできますし、あとからマイページで連携することもできます。 | State: permission denied, wrap | "Me" must match the tab name (row 5). JA is long; too wordy? | GL G38 | 1 |
| 91 | `onboarding.consent.noConsent` | You can turn this on later in Me. | Bunu sonra Profil bölməsində aça bilərsiniz. | あとからマイページでオンにできます。 | State: no consent, wrap | Fine | GL G38 | 2 |
| 92 | `onboarding.consent.tickBoxError` | Tick the box to connect your health data. | Qoşulmaq üçün əvvəlcə xanaya işarə qoyun. | 連携するには、チェックボックスにチェックを入れてください。 | Error under the checkbox, wrap | English changed from "connect Health" (unclear); Halimat to confirm. JA チェック twice: a smoother way? | — | 2 |
| 93 | `onboarding.profile.hideWeight` | Hide my weight numbers | Çəki rəqəmlərini gizlətmək | 体重の数値を表示しない | Toggle, max 36 | AZ toggle as a noun phrase to avoid "gizlət" (sen form). Natural for a switch? | HW | 2 |
| 94 | `onboarding.tobacco.title` | Do you use tobacco or nicotine? | Tütün və ya nikotinli məhsullardan istifadə edirsiniz? | たばこやニコチン製品を使っていますか？ | Screen title, max 50 | Should feel like a neutral question, not a judgement | HW | 2 |
| 95 | `onboarding.alcohol.title` | Do you drink alcohol? | Spirtli içki içirsiniz? | お酒は飲みますか？ | Screen title, max 40 | Neutral? | HW | 2 |
| 96 | `onboarding.baseline.closePeople` | If you needed help, how many people could you call? | Köməyə ehtiyacınız olsa, neçə nəfərə zəng edə bilərsiniz? | 助けが必要なとき、電話で相談できる人は何人いますか？ | Baseline question, wrap. Feeds the score | JA avoids 「困ったとき」 because that is the Need help label (G44). Does "call" (zəng, 電話) sound too narrow? | HW | 1 |
| 97 | `onboarding.baseline.bloodPressure` | **Removed from the app, don't check** (2 Jan 2027). Do you know your blood pressure reading from the last 12 months? | Son 12 ayda ölçülmüş qan təzyiqinizi bilirsiniz? | この12か月以内に測った血圧の数値をご存じですか？ | Baseline question, wrap | Clear what is asked? | HW | 1 |
| 98 | `onboarding.firstScore.label` | Your starting score | İlk balınız | 最初のスコア | Score label on the first reveal, max 24 | AZ "Başlanğıc balınız" would reuse the level word "Başlanğıc" (G24), so "İlk balınız" | GL (new G78) | 2 |
| 99 | `onboarding.firstScore.expectation` | This is where you start. Over the next {days} days we'll build your baseline. | Buradan başlayırsınız. Növbəti {days} gündə vərdişlərinizi daha yaxşı tanıyacağıq. | ここがスタートです。これから{days}日間で、ふだんのペースをつかみます。 | Under the first score, wrap | AZ and JA don't say "baseline" (G07); they say "we'll get to know your habits" / "your usual pace". Warm? | GL G07 | 1 |
| 100 | `onboarding.firstScore.buildingHint` | {count, plural, one {Add # more area to see your number.} other {Add # more areas to see your number.}} Areas you haven't added don't lower your score. | Balınızı görmək üçün daha {count} sahə əlavə edin. Əlavə etmədiyiniz sahələr balınızı aşağı salmır. | スコアを表示するには、あと{count}項目を追加してください。追加していない項目があっても、スコアは下がりません。 | First reveal when fewer than 6 areas, wrap | Reassuring, not pushy? | GL G43 | 1 |
| 101 | `onboarding.rhythm.checkInTime` | When would you like your daily check-in? | Gündəlik qeydi nə vaxt etmək istəyirsiniz? | 今日のチェックは何時ごろにしますか？ | Question, max 40 | JA: the term 「今日のチェック」 (G39) reads oddly when choosing a daily time. Is 「毎日のチェック」 better here, or should the term itself change? | GL G39 | 1 |
| 102 | `onboarding.rhythm.notificationsPrimer` | At most 1 gentle reminder a day. The text stays neutral, with nothing personal on your lock screen. | Gündə ən çox 1 yumşaq xatırlatma. Mətn neytral qalır, kilid ekranınızda şəxsi heç nə görünmür. | お知らせは1日1回まで。表示は控えめな内容にして、ロック画面に個人的な情報は出しません。 | Above the system notification prompt, wrap | AZ "neytral" is a loanword: is there a warmer word? | N | 1 |
| 103 | `onboarding.save.storageNote` | Your data is stored in the EU and encrypted. | Məlumatlarınız Aİ-də şifrələnmiş şəkildə saxlanılır. | データは暗号化され、EU内に保管されます。 | Small text, wrap | **Content not final**: the founder decides hosting after the Azerbaijani lawyer. Check the language only. AZ "Aİ" (EU): recognised by older users, or write "Avropa İttifaqında"? | LEGAL | 2 |

**Not in this batch:** the Android "why we need Health Connect" rationale screen (Android 13 and older) and the full permission screen copy. Halimat is writing that spec now; it goes in batch 2.

---

## 7. Proposals: daily check-in and Home

**Not in the app yet.** Check-in tone: quick and light, the whole thing takes 20 seconds. Home tone: calm, neutral; the score never judges.

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 104 | `checkIn.sleep.confirm` | Did you sleep from about {start} to {end}? | Yuxu vaxtınız təxminən {start} – {end} idi? | だいたい{start}から{end}まで寝ていましたか？ | Sleep card, pre-filled times, max 40 | AZ avoids "{start}-dan" (suffix on a time). Natural? | — | 1 |
| 105 | `checkIn.sleep.rested` | How rested do you feel? | Özünüzü nə qədər dincəlmiş hiss edirsiniz? | どのくらい疲れがとれていますか？ | Optional row with 5 faces, max 40 | AZ sounds like a calque to me; a more natural way? | — | 1 |
| 106-110 | `checkIn.sleep.rested1`…`rested5` | Very tired · Tired · Okay · Rested · Very rested | Çox yorğun · Yorğun · Pis deyil · Dinc · Tam dinc | とても疲れている · 疲れている · ふつう · すっきり · とてもすっきり | 5 face labels, max 12 each, wrap to 2 lines under the face | 5 strings. AZ "Dinc" for "rested": right word, or "Dincəlmiş"? JA labels 1 and 2 are long for a face; 「とても疲れた」? | GL (new G80) | 1 |
| 111 | `checkIn.drinks.title` | Drinks today (alcohol) | Bu gün spirtli içki | 今日のお酒 | Drinks card heading, max 24 | Clear that this is alcohol, not tea? | HW, GL G16 | 1 |
| 112 | `checkIn.drinks.helper` | 1 drink = a small beer (250 ml), a small glass of wine (100 ml) or a single shot (30 ml) | 1 içki = kiçik pivə (250 ml), kiçik qədəh şərab (100 ml) və ya bir kiçik rümkə araq (30 ml) | 1ドリンク＝純アルコール10g。ビール250ml、日本酒80ml、焼酎（25度）50mlが目安です。 | Helper line under local pictures, wrap. Sizes fixed by Dr. Fatima (each = 10 g) | JA changed from the glossary's nested brackets to two sentences, and 25% → 25度 (how shochu strength is usually written). Is 1ドリンク familiar to older readers? | HW, GL G52 | 1 |
| 113 | `checkIn.food.limitQuestion` | Any of these today? | Bu gün bunlardan nə isə yediniz və ya içdiniz? | 今日、この中に当てはまるものはありましたか？ | Second food question (processed meat, sweet drinks, sweets…), max 30 | Must not sound like a telling-off. AZ is long (46): shorter? Glossary G51 had "…nəsə oldu?", which I found unnatural | GL G51, LEN | 1 |
| 114 | `checkIn.smokeFree.slipped` | I slipped | Bir az çəkdim | 少し吸いました | Answer in quit mode, max 16 | Both say "I smoked a little", which assumes the amount. Kind, with no guilt? Better option? | GL G55, HW | 1 |
| 115 | `checkIn.smokeFree.slippedReply` | That's okay. Every smoke-free day still counts. | Eybi yoxdur. Tütünsüz keçən hər gün yenə də sayılır. | 大丈夫です。たばこを吸わなかった日は、ちゃんと記録に残っています。 | Reply after "I slipped", wrap | JA says "your smoke-free days are still on record". Warm? | GL G55, HW | 1 |
| 116 | `checkIn.done.toast` | Check-in done. See you tomorrow. | Qeyd tamamlandı. Sabah görüşərik. | 今日のチェックが完了しました。また明日。 | Toast, max 40 | JA 「また明日。」: friendly or too casual? | GL G39 | 2 |
| 117 | `checkIn.confirm.aiLabel` | AI read this. Check it looks right. | Bunu süni intellekt oxuyub. Düzgün olub-olmadığını yoxlayın. | AIが読み取りました。内容が正しいかご確認ください。 | Label on every AI result sheet, wrap, never truncated | AZ is 60 characters. Shorter option: "Süni intellekt oxudu. Düzgün olduğunu yoxlayın." Do older AZ users know "süni intellekt"? | GL G48, LEN | 1 |
| 118 | `checkIn.snap.limitReached` | You've used today's {count} AI logs. Choose the foods instead, or get unlimited logs with Plus. | Bugünkü {count} süni intellekt qeydindən istifadə etdiniz. Yeməkləri özünüz seçin və ya Plus tarifi ilə limitsiz qeyd edin. | 今日のAI記録{count}回分を使い切りました。食べたものを選んで記録するか、Plusなら回数無制限で使えます。 | Sheet after the 3rd photo log on the free plan, wrap | Must not feel like a sales push. **Changed 25 Dec (RF-192):** the text no longer offers Plus. EN "You've used today's {count} AI logs. You can still choose the foods yourself." Seima confirmed the AZ and JA meaning. Review it in [batch 3, row 130](native-review-batch-3.md), not here | GL G49, G70 | 1 |
| 119 | `home.greeting.evening` | Good evening, {name} | Axşamınız xeyir, {name} | こんばんは、{name}さん | Home header, max 30 | Name with no suffix (AZ) and さん (JA). Morning and afternoon versions come later | NAME | 2 |
| 120 | `home.greeting.welcomeBack` | Welcome back, {name} | Yenidən xoş gəlmisiniz, {name} | おかえりなさい、{name}さん | Header after 3+ days away, max 30 | Must not hint at "you were away too long" | NAME, GL G76 | 2 |
| 121 | `term.trend.higher` | {count} higher than last week | Keçən həftədən {count} bal çox | 先週より{count}点アップ | Score trend, max 34 | Neutral, no praise words | GL G08 | 1 |
| 122 | `term.trend.same` | Same as last week | Keçən həftə ilə eyni | 先週と同じ | Score trend | Fine | GL G08 | 2 |
| 123 | `term.trend.lower` | {count} lower than last week · See why | Keçən həftədən {count} bal az · Səbəbinə baxın | 先週より{count}点ダウン・理由を見る | Score trend, max 40 | Must not sound like a failure. JA ダウン: neutral? | GL G08 | 1 |
| 124 | `home.score.baseline` | Building your baseline · day {day} of {total} | İlk həftə · {total} gündən {day, selectordinal, one {#-ci} few {#-cü} many {#-cı} other {#-cu}} gün | はじめの1週間・{day}日目 | Status line, days 1-7, max 40 | **AZ problem:** the glossary example "7 gündən 3-cü gün" puts an ordinal suffix on a number the app fills in. Proposal: ICU `selectordinal`, which picks -ci/-cü/-cı/-cu from Azerbaijani number rules (Sulaman to test it for 1-7). Or the simpler "İlk həftə · gün {day}/{total}". Which reads better? | GL G07, LEN | 1 |
| 125 | `home.score.building` | Building your score · {count, plural, one {Add # more area} other {Add # more areas}} | Balınız formalaşır · daha {count} sahə əlavə edin | スコアを準備中・あと{count}項目を追加 | Status line when fewer than 6 areas, max 40 | AZ "formalaşır" (is taking shape): natural? | GL G06 | 1 |
| 126 | `home.score.areasLine` | {count} of 11 areas · How it works | {count}/11 sahə · Necə hesablanır | 11項目中{count}項目・しくみを見る | Score card third line, max 34 | AZ uses "8/11" to avoid "11 sahədən 8-i" (suffix on the number). Clear? | GL G04, G46, LEN | 1 |
| 127 | `home.score.a11yLabel` | To-the-100 score {score} out of 100 | To-the-100 balı: 100-dən {score} | To-the-100スコア、100点中{score}点 | Screen reader | Natural when read aloud? | GL G02 | 2 |
| 128 | `home.today.startCheckIn` | Start check-in | Gündəlik qeydə başlayın | チェックをはじめる | Main button on Home, max 24. **Must stay on the first screen at 200% text** | AZ 23 vs EN 14 (+64%). Shorter natural option? ("Qeydə başlayın"?) | GL G39, LEN | 1 |
| 129 | `home.areasToAdd.reassure` | Areas you haven't added don't lower your score. | Əlavə etmədiyiniz sahələr balınızı aşağı salmır. | 追加していない項目があっても、スコアは下がりません。 | Card line, wrap | Fine | GL G43 | 2 |
| 130 | `home.healthNumbers.row` | Blood pressure ✓ · Blood sugar — · Cholesterol — | Qan təzyiqi ✓ · Qan şəkəri — · Xolesterin — | 血圧 ✓・血糖値 —・コレステロール — | Health numbers card, max 50 | No disease names. AZ wraps to 2 lines | GL G59, HW, LEN | 2 |
| 131 | `pillar.healthNumbers.targetRange` | Is it in the target range your doctor gave you? | Həkiminizin dediyi aralıqdadırmı? | 医師から言われた範囲内ですか？ | Health numbers question; answers Yes / No / Not sure | **Must not say "norma" / 正常 / 基準値 / 目標.** AZ: is "aralıq" natural, or what would people really say (without "norma")? | GL G60, HW | 1 |
| 132 | `scoreInfo.footer` | A habits score, not a medical test. | Bu, vərdişlər balıdır, tibbi müayinə deyil. | 生活習慣のスコアです。医療検査ではありません。 | Footer on How your score works, wrap | Clear and calm? | GL G62, HW | 1 |

---

## 8. Proposals: paywall, Need help and notifications

**Not in the app yet.**

### Paywall and free month
Tone: plain and honest, never pushy. Store rules: no countdowns, no fake discounts, "Not now" always visible. Prices come from the store.

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 133 | `paywall.title` | Get more from To-the-100 | To-the-100 tətbiqindən daha çox yararlanın | To-the-100をもっと便利に | Paywall title, max 34 | Not salesy? | GL G01 | 1 |
| 134 | `paywall.benefit.unlimitedLogs` | Unlimited photo and voice logging | Limitsiz şəkil və səs qeydləri | 写真と声で、回数無制限に記録 | Benefit, wrap | AZ "limitsiz": natural, or "məhdudiyyətsiz"? | GL G49 | 2 |
| 135 | `paywall.benefit.insights` | Personal insights in your weekly review | Həftəlik icmalda sizə özəl müşahidələr | 週のふりかえりで、あなたに合った気づき | Benefit, wrap | "Insights" is hard. Does "müşahidələr" (observations) / 「気づき」 make sense? | GL G40 | 1 |
| 136 | `paywall.benefit.familyPlan` | Family plan for up to {count} people | {count} nəfərədək ailə tarifi | {count}人まで使えるファミリープラン | Benefit (family plan only), wrap | AZ suffix is on "nəfər", not on the number, so it's safe | GL G71 | 2 |
| 137 | `paywall.staysFree` | Your score, check-ins and buddies stay free. | Balınız, gündəlik qeydlər və sağlamlıq yoldaşlarınız pulsuz qalır. | スコア、今日のチェック、仲間の機能は、無料のままです。 | Plain line, wrap | Avoided 「ずっと無料」 (sounds like a promise forever). AZ "sağlamlıq yoldaşı" for buddy (G64): natural? | GL G64, LEGAL | 1 |
| 138 | `paywall.plan.yearly` | Yearly | İllik | 年額 | Plan option, max 20 | Fine | GL G72 | 2 |
| 139 | `paywall.plan.perMonth` | {price} a month | Ayda {price} | 月あたり{price} | Under the yearly price | Fine | LIC | 2 |
| 140 | `paywall.plan.familyYearly` | Family yearly | Ailə tarifi · illik | ファミリー・年額 | Plan option, max 20. Monthly versions follow the same pattern | Fine? | GL G71 | 2 |
| 141 | `paywall.startFreeMonth` | Start your free month | Pulsuz aya başlayın | 1か月無料で始める | Main button, max 24 | Clear that payment starts after the month? (The small print explains; that text comes in batch 2.) JA: 特商法 final-confirmation rules apply, legal to check | GL G73, LEGAL | 1 |

### Need help
Tone: calm, direct, no medical words. Dr. Fatima and the mental-health advisor check every row. Emergency numbers are filled in per country and verified separately.

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 142 | `common.needHelp` | Need help? | Kömək lazımdır? | 困ったときは | Always-visible link, max 18 | AZ avoids "Təcili yardım" (the ambulance). JA avoids 「つらいときは」 (would echo the mood faces) | GL G44, HW | 1 |
| 143 | `needHelp.title` | You don't have to go through this alone | Bununla tək üzləşməli deyilsiniz | ひとりで抱え込まなくて大丈夫です | Screen title, wrap | Warm and not dramatic? | GL G44, HW | 1 |
| 144 | `needHelp.danger` | If you're in danger now, call {number}. | Hazırda təhlükədəsinizsə, {number} nömrəsinə zəng edin. | いま危険な状況にある場合は、{number}に電話してください。 | Above the large call button, wrap | Clear enough in a hurry? AZ "nömrəsinə" keeps the suffix off the number | HW | 1 |
| 145 | `needHelp.trustTitle` | Talk to someone you trust | Etibar etdiyiniz biri ilə danışın | 信頼できる人と話す | Section heading, wrap | JA as a heading (no ます). Too cold? 「信頼できる人に話してみませんか」? | HW | 1 |
| 146 | `needHelp.messageBuddy` | Message a buddy | Sağlamlıq yoldaşınıza yazın | 仲間にメッセージを送る | Button, max 24 | "Sağlamlıq yoldaşı" (health companion) may feel odd in a crisis. Is plain "Yaxınınıza yazın" better here? | GL G64, HW, LEN | 1 |
| 147 | `needHelp.disclaimer` | To-the-100 is not a medical or emergency service. | To-the-100 tibbi və ya təcili yardım xidməti deyil. | To-the-100は、医療サービスや緊急サービスではありません。 | Small text, wrap | Fine | HW, LEGAL | 1 |

### Notifications
All show on the **lock screen**. Rule: neutral in every language, so no alcohol, smoking, weight, mood or health-number words. Max 60 characters; AZ may wrap to 2 lines.

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 148 | `notifications.checkIn.body` | Your {seconds}-second check-in is ready | {seconds} saniyəlik gündəlik qeydiniz hazırdır | 今日のチェックの時間です。{seconds}秒ほどで終わります。 | Daily reminder | Inviting, not nagging? | N, GL G39 | 1 |
| 149 | `notifications.weeklyReview.body` | Your weekly review is ready | Həftəlik icmalınız hazırdır | 週のふりかえりの準備ができました | Weekly reminder | Fine | N, GL G40 | 1 |
| 150 | `notifications.focus.body` | A small step for this week's focus | Bu həftənin hədəfi üçün kiçik bir addım | 今週の目標に向けて、小さな一歩を | Focus nudge | Fragment on purpose. Natural as a notification? | N, GL G41 | 1 |
| 151 | `notifications.move.body` | There's time for a short walk today | Bu gün qısa gəzinti üçün vaxt var | 今日は少し歩く時間がありそうです | Walk nudge | JA 「ありそうです」 (it looks like you have time): presumptuous? | N | 1 |
| 152 | `notifications.windDown.body` | Time to start getting ready for bed | Yatmağa hazırlaşmaq vaxtıdır | そろそろ寝る準備の時間です | Optional, user-set | Fine | N | 2 |
| 153 | `notifications.quitPlan.body` | Your plan check-in is ready | Planınız üzrə qeyd vaxtıdır | プランのチェックの時間です | Quit plan reminder. **No "quit" or "smoking" on purpose** | Neutral enough that a family member reading the phone learns nothing? | N, HW | 1 |
| 154 | `notifications.cheer.body` | {name} sent you a cheer | {name} sizə dəstək göndərdi | {name}さんから応援が届きました | Buddy cheer | Name without suffix (AZ) and さん (JA) | N, NAME, GL G67 | 1 |
| 155 | `notifications.cheer.bundled` | {count, plural, one {# new cheer from your buddies} other {# new cheers from your buddies}} | Sağlamlıq yoldaşlarınızdan {count} yeni dəstək | 仲間から{count}件の応援が届きました | After 2 cheers a day | AZ "{count} yeni dəstək": natural with a number? | N, GL G67 | 2 |
| 156 | `notifications.areaToAdd.body` | One quick thing to make your score more complete | Balınızı daha tam etmək üçün kiçik bir addım | スコアに項目をひとつ追加してみませんか | At most every 2 weeks | JA rephrased ("Why not add one more area to your score?"). AZ "daha tam": natural? | N | 2 |
| 157 | `notifications.plan.freeMonthEnds` | Your free month ends on {date} | Pulsuz ayınızın bitmə tarixi: {date} | 無料期間は{date}に終了します | 3 days before the free month ends | AZ avoids "{date}-da" (suffix on a date). Natural? | N, GL G73 | 1 |
| 158 | `settings.notifications.showDetails` | Show details in notifications | Bildirişlərdə təfərrüatları göstərmək | 通知に詳細を表示する | Toggle in Me, max 36 | AZ noun form for a switch (as row 93) | N, HW | 2 |

**Count:** every number from 1 to 158 is one string (rows 106-110 share one table row because they are the five labels of one scale). Rows 1-56 are in the app now; rows 57-158 are proposals. Rows marked Pri 3 (developer screen) should take a reviewer only a few minutes.

---

## 9. Comment sheet

Copy this table (or use Kataoka's spreadsheet) and fill one line per row you want to comment on. Rows not listed are taken as `OK`.

| # | AZ native | AZ back-translation (HW rows) | JA native | JA back-translation (HW rows) |
|---|---|---|---|---|
| | | | | |

---

## 10. For the team

### 10.1 Decisions needed before review starts
1. **Family tab name (row 4).** **Decided (Kataoka, 29 Nov 2026):** AZ "Yaxınlar", JA 「家族」; glossary G37 updated ([Home team decisions](../design/home-and-pillars.md#team-decisions)). Original note: glossary G37 and the app disagree. My recommendation: AZ "Yaxınlar" (keep), JA 「家族」 or 「家族・仲間」 instead of 「つながり」, to avoid the clash with the group 「こころとつながり」. Once agreed I update the glossary, and Sulaman updates `ja.ts` and the pinned value in `apps/mobile/src/components/PlaceholderScreen/PlaceholderScreen.test.tsx`.
2. **AZ button form (row 77).** Siz imperative or short form: the native reviewer should decide once for the whole app.
3. **Storage note (row 103).** English content depends on the hosting decision.

### 10.2 Fixes made in this pass (`az.ts`, `ja.ts`, developer screen only)
- AZ: rows 11, 13, 18, 26, 28, 29, 30, 35, 36, 37 (wrong word "addımlar", "Giriş" read as login, suffixes on brand names and on numbers in placeholders, one unclear sentence).
- JA: rows 20, 24, 35, 37, 41 (unnatural 夜 counter, noun-plus-sentence mix, clinical 就床).
- No keys added or removed; placeholders unchanged.

### 10.3 Proposed glossary additions (next glossary update)
- **G78** Your starting score: AZ "İlk balınız", JA 「最初のスコア」 (not "Başlanğıc", which is the level G24).
- **G80** rested scale: AZ "Çox yorğun · Yorğun · Pis deyil · Dinc · Tam dinc", JA 「とても疲れている・疲れている・ふつう・すっきり・とてもすっきり」.
- **G82** Apple Health: AZ "Apple Health" (never with a suffix; use "Apple Health ilə", "Apple Health tətbiqi"), JA 「ヘルスケア」 (Apple's name).
- **G83** Health Connect: AZ "Health Connect" (same rule, "Health Connect tətbiqi"), JA 「ヘルスコネクト」 (Google's name).
- Rule addition to glossary 1 ("Names in sentences"): the AZ no-suffix rule covers **every placeholder** (numbers, dates, times), not just names. Use "{count}/{total}", a noun after the placeholder ("{number} nömrəsinə"), or ICU `selectordinal` for ordinals.
- Fix glossary G07 example ("7 gündən 3-cü gün") and G51 example ("…nəsə oldu?") to match rows 124 and 113 once the reviewer agrees.

### 10.4 Strings that most need the native reviewer
1. Mood faces and the rested scale (71-76, 105-110), with Dr. Fatima.
2. Need help (142-147), with Dr. Fatima and the mental-health advisor.
3. Drinks and smoking (111, 112, 114, 115), with Dr. Fatima.
4. Target range and health numbers (131, 64, 97).
5. Consent and paywall (84-86, 137, 141), with legal.
6. Placeholder grammar in AZ (124, 126, 157).
7. Lock-screen notifications (148-157).
8. Longest AZ labels at 200% text (128, 64, 65, 117).

# To-the-100: native review, batch 2 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 1 |
| Owner | Seima (localisation). Health rows also go to Dr. Fatima; English fixes to Halimat; keys and locale-file fixes to Sulaman |
| Last updated | 23 December 2026 (rows 249-251 replaced by [batch 20](native-review-batch-20.md)); 29 November 2026 |
| Strings | **311** (149 already in the app's locale files from the onboarding PR #29; 162 proposals for the paywall, permission screens, Need help and the glossary) |
| Status | Everything here is `seima-reviewed` at most. **Nothing is native-approved.** Reviewer budget approved on 29 Nov 2026 ([decision 33](../product/decisions-log.md)). Alcohol rows: Japan keeps our stricter limits and grams with Japanese drink pictures ([decision 31](../product/decisions-log.md)), so no JA string should cite MHLW's 40 g / 20 g. The app language is chosen in the app first ([onboarding T7](../design/onboarding.md#team-decisions)) |
| Related | [Batch 1](native-review-batch-1.md) (reviewer brief, rows 1-158), [glossary](../process/glossary.md), [string inventory](string-inventory.md), [onboarding](../design/onboarding.md), [paywall](../design/paywall.md), [permissions](../design/permissions.md), [need help](../design/need-help.md), [compliance 2.3](../compliance/compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads) |

This is the second set of strings for our two native reviewers. It covers:
- every onboarding string now in the app (Sulaman's PR #29, `packages/core-i18n/src/consts/az.ts` and `ja.ts`), plus the new shared buttons and the drinks card;
- the paywall, plans and subscription states ([paywall](../design/paywall.md)), for the **store-managed free month** the team chose;
- the permission screens, the Health Connect rationale screen and the iPhone permission prompts ([permissions](../design/permissions.md));
- the decisions made since batch 1 (Family tab name, "Message someone you trust");
- the new glossary terms G78-G83 (Free, Subscribe, Restore purchases, Manage subscription, Open settings, Message someone you trust).

The Azerbaijani and Japanese text was written by an AI language reviewer (Seima) and, for onboarding, first drafted by Sulaman. A native speaker has to check it before anything ships to users.

---

## 1. Brief for the reviewers

**The brief from [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies.** It covers who the users are, register (Siz; です/ます), glossary rules, the no-suffix rule for names and brands, and how to send comments back. Read it first if you haven't seen it.

What's new in this batch:

1. **A lot of this is already on screen.** Rows 1 and 5-152 are in the test build. If you have Sulaman's build, read onboarding **on the phone** (glossary workflow step 3), not just in this list. Rows marked **LEN** matter most there.
2. **Money screens (section 6).** Payment wording has to be clear and honest, and it must never sound pushy. Check two things for each row: would a 65-year-old know **what they'll pay and when**, and could they **find out how to stop**? Japan's consumer law (特商法) also applies to the terms text; counsel checks the law, you check that it reads clearly.
3. **Permission screens (section 7).** These explain why we ask for health data, the camera, the microphone and notifications. Many Azerbaijani users run their phone in Russian or English, so their system screens won't be in Azerbaijani. That is why we never name the system's own buttons.
4. **Placeholders now include prices, dates and store names** (`{price}`, `{renewDate}`, `{store}`). **Azerbaijani:** no suffix ever goes straight on a placeholder. Put a noun after it and inflect that noun ("{date} tarixinədək", "{store} abunəliklərinizdə"). This is now a glossary rule ([glossary 1](../process/glossary.md#rules-that-apply-to-every-term)).

---

## 2. How to read the tables

Same columns as batch 1, with one difference:

- **AZ / JA** show the text **I want you to review**. Where it differs from what's in the app now, the review column says **Fix** and gives the current app text. Sulaman will make the change (section 10.1). Treat the AZ/JA column as the candidate.
- **Flags:** HW = health wording (Dr. Fatima), N = lock screen, LEN = length risk, NAME = contains a name, LEGAL = counsel per market, LIC = official platform or store name, GL = glossary term, A11Y = screen reader only (heard, not seen).
- **Pri:** 1 = check first, 2 = normal, 3 = quick check.
- **Max** is the English length in characters from the [string inventory](string-inventory.md); "wrap" means body text.

---

## 3. Decisions since batch 1

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 1 | `tabs.family` | Family | Yaxınlar | 家族 | Tab bar, max 10 | **Decided (29 Nov).** AZ "Yaxınlar" stays (it covers friends too). **Fix JA** (app now 「つながり」, which clashed with the group 「こころとつながり」). Glossary G37 updated. JA: does 「家族」 still feel right when your buddy is a friend? | GL G37 | 1 |
| 2 | `needHelp.messageTrusted` | Message someone you trust | Etibar etdiyiniz birinə yazın | 信頼できる人にメッセージを送る | Need help button, max 24. Opens the phone's share sheet; the app sends nothing. **Replaces** `needHelp.messageBuddy` (batch 1 row 146) | New term G83. Same root as the heading "Etibar etdiyiniz biri ilə danışın" / 「信頼できる人と話す」 (batch 1 row 145), on purpose. AZ 29 characters, JA 15: AZ wraps to 2 lines at 200%, which is fine for a button that never truncates | GL G83, HW, LEN | 1 |
| 3 | `needHelp.shareMessage` | Can you call me when you have a moment? | Vaxtınız olanda mənə zəng edə bilərsiniz? | 時間があるときに、電話をもらえますか？ | Pre-filled, **editable** text in the share sheet, sent by the user to someone they choose | Person to person, like the cheers (G68). AZ "Siz" may feel stiff to one's own child; the user can edit it. Would people really write this, or something like "Vaxtın olanda mənə zəng edərsən?" JA: natural, or 「お時間あるときに電話してくれますか？」? | HW | 1 |
| 4 | `paywall.startFreeMonth` | Start free month | Pulsuz aya başlayın | 1か月無料で始める | Main paywall button, max 24 (batch 1 row 141) | **Free month = the store's own trial** (decided). Tapping it opens the App Store or Google Play sheet, which asks for payment details. The button must not suggest that nothing will ever be charged; the line under it (rows 170-171) says when payment starts. EN: paywall spec says "Start free month", batch 1 said "Start your free month"; Halimat to pick one | GL G73, LEGAL | 1 |

---

## 4. In the app now: shared buttons, areas and the drinks card

These keys came in with PR #29. The level words, mood faces, "Continue" and "Not now" are already in batch 1 (rows 57-78) and the app text matches, so they aren't repeated.

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 5 | `common.skip` | Skip | Keçin | スキップ | Step button, max 12 | AZ: "Keçin" or "Ötürün" for skipping a question? Batch 1 row 77 decides the button form for the whole app | GL G75 | 2 |
| 6 | `common.looksRight` | Looks right | Düzdür | 合っています | Confirm button, max 16 | Fine | GL G50 | 2 |
| 7 | `common.whyWeAsk` | Why we ask | Niyə soruşuruq | おたずねする理由 | Link on sensitive questions, max 20 | Fine. JA: humble 「おたずねする」 is right for a question about health; not too formal? | GL G77 | 2 |
| 8 | `common.yes` | Yes | Bəli | はい | Answer | Fine | — | 3 |
| 9 | `common.no` | No | Xeyr | いいえ | Answer | Fine | — | 3 |
| 10 | `common.notSure` | Not sure | Əmin deyiləm | わかりません | Answer, max 14 | **Fix JA** (app now 「わからない」): glossary G60 lists 「はい・いいえ・わかりません」, and the polite form matches はい/いいえ | GL G60 | 2 |
| 11 | `common.readMore` | Read more | Ətraflı | 詳しく見る | Link, max 16 | Fine | — | 3 |
| 12 | `common.saved` | Saved | Yadda saxlanıldı | 保存しました | Toast | Fine | — | 3 |
| 13 | `common.pickTime` | Choose a time | Vaxt seçin | 時間を選ぶ | Option, max 20 | Fine | — | 3 |
| 14 | `common.makeItMyFocus` | Make it my focus | Həftənin hədəfi olsun | 今週の目標にする | Button under the first step, max 24 | **Fix AZ** (app now "Həftənin hədəfi edin", which has no object and reads as broken). "…olsun" = "let it be this week's focus". Natural on a button? | GL G41 | 1 |
| 15 | `common.back` | Back | Geri | 戻る | Back button | Fine | — | 3 |
| 16 | `common.tryAgain` | Try again | Yenidən cəhd edin | もう一度試す | Error button | Fine | — | 3 |
| 17 | `common.loading` | Loading… | Yüklənir… | 読み込み中… | Loading text | Fine | — | 3 |
| 18 | `common.stepper.decrease` | Less: {label} | Azaldın: {label} | 減らす：{label} | Screen reader for the − button ("Less: Height") | Fine | A11Y | 3 |
| 19 | `common.stepper.increase` | More: {label} | Artırın: {label} | 増やす：{label} | Screen reader for the + button | Fine | A11Y | 3 |
| 20 | `common.stepper.notSet` | Not set | Seçilməyib | 未設定 | Empty stepper value | Fine | — | 3 |
| 21 | `term.pillar.fitness` | Fitness and strength | Dözümlülük və güc | 体力と筋力 | Area name, max 22 | Matches glossary | GL G12 | 2 |
| 22 | `term.pillar.sleep` | Sleep | Yuxu | 睡眠 | Area name | Matches glossary | GL G14 | 3 |
| 23 | `term.pillar.food` | Food | Yemək | 食事 | Area name | Matches glossary | GL G10 | 3 |
| 24 | `term.pillar.familyFriends` | Family and friends | Ailə və dostlar | 家族・友人 | Area name, max 22 | Matches glossary. JA: with the tab now 「家族」, does 「家族・友人」 still read as its own area? | GL G15 | 2 |
| 25 | `checkIn.drinks.title` | Drinks today (alcohol) | Bugünkü spirtli içkilər | 今日のお酒 | Drinks card heading, max 24 | **Fix AZ** (app now "Bu gün spirtli içkilər", which reads like "today alcoholic drinks"). "Bugünkü" (today's, written as one word) is the adjective form | HW, GL G16 | 1 |
| 26 | `checkIn.drinks.none` | None | Heç | なし | Answer, max 10 | AZ: "Heç" is what people say aloud ("Neçə? — Heç."). On a button, is "Heç" fine, or is "İçmədim" / "Yoxdur" better? | — | 2 |
| 27 | `checkIn.drinks.threeOrMore` | 3 or more | 3 və ya daha çox | 3ドリンク以上 | Answer, max 12; opens a stepper | **Fix JA** (app now 「3杯以上」). The unit is 1ドリンク (10 g); 杯 is a glass, and glass sizes vary (G52) | GL G52 | 1 |
| 28 | `checkIn.drinks.helper` | 1 drink = a small beer (250 ml), a small glass of wine (100 ml) or a single shot (30 ml) | 1 içki = kiçik pivə (250 ml), kiçik qədəh şərab (100 ml) və ya bir kiçik rümkə araq (30 ml) | 1ドリンク＝純アルコール10g。ビール250ml、日本酒80ml、焼酎（25度）50mlが目安です。 | Helper under the drink pictures, wrap | **Fix both** to the sizes Dr. Fatima set (G52, batch 1 row 112). The app now says AZ "bir qədəh araq" (**a glass of vodka**, far more than 10 g) and JA 「ビール小1缶」 (a small can can be 250 or 350 ml, about 1.4 drinks). EN in the app also lost the ml; Halimat to restore it | HW, GL G52 | 1 |
| 29 | `checkIn.drinks.countLabel` | Number of drinks | İçki sayı | ドリンク数 | Stepper label after "3 or more", max 20 | **Fix both.** AZ was "İçkilərin sayı" (correct but heavy; "İçki sayı" is the usual label form). JA was 「お酒の杯数」 (杯 again). Is 「ドリンク数」 clear right under the 1ドリンク line? | GL G52 | 2 |

---

## 5. In the app now: onboarding (9 screens)

Tone: warm, short and reassuring. These are the first 2 minutes. Batch 1 rows 79-103 were my first proposals for some of these keys. Where Sulaman's draft is better, I've kept it and said so.

### 5.1 Across all screens

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 30 | `onboarding.progress` | Step {step} of {total} | Addım {step}/{total} | ステップ{step}/{total} | Progress text (screens 1-2) and screen-reader value | **Fix JA** (removed the space before the placeholder). Read aloud, "3/9" becomes "3 slash 9", so I've asked Sulaman for a separate screen-reader key (10.1). AZ: "Addım" is also "steps walked"; is "Mərhələ" better here? | A11Y | 2 |
| 31 | `onboarding.storageError.title` | Your answers can't be opened right now | Cavablarınızı indi açmaq mümkün olmadı | 回答を読み込めませんでした | Error title, max 40 | **Fix JA** (app now 「回答を開けませんでした」; you don't 開く answers) | — | 2 |
| 32 | `onboarding.storageError.body` | They are still on this phone. Try again, or close the app and open it again. | Cavablarınız hələ də bu telefondadır. Yenidən cəhd edin və ya tətbiqi bağlayıb yenidən açın. | 回答はこのスマートフォンに残っています。もう一度試すか、アプリを閉じてから開き直してください。 | Error body, wrap | **Fix AZ** (app now "Onlar hələ də…"; "onlar" for things is a calque from English "they") | — | 2 |
| 33 | `onboarding.saveError` | Your last answer wasn't saved. Try again. | Son cavabınız yadda saxlanılmadı. Yenidən cəhd edin. | 最後の回答を保存できませんでした。もう一度お試しください。 | Inline error, wrap | Fine | — | 3 |

### 5.2 Screen 1: welcome and your why

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 34 | `onboarding.welcome.title` | Habits for a longer, healthier life | Uzun və sağlam həyatla əlaqəli vərdişlər | 健康で長生きにつながる習慣 | First title, max 40 | **Sulaman's draft kept.** It's word for word the core line G63 ("linked to"), safer than my batch 1 "üçün" (which sounded like a promise). Replaces batch 1 row 79 | GL G63, HW | 1 |
| 35 | `onboarding.welcome.body` | One score out of 100 for habits that research links to a longer, healthier life, and one small step each week. | Araşdırmaların uzun və sağlam həyatla əlaqələndirdiyi vərdişlər üçün 0-dan 100-ə qədər bir bal və hər həftə kiçik bir addım. | 研究で健康と長生きにつながるとされる習慣を、100点満点のスコアひとつで。そして毎週、小さな一歩をひとつ。 | Body, wrap | **Fix both.** AZ app has "100 üzərindən" (Turkish calque) and "bir kiçik addım" (unnatural order). JA app has 「研究で健康で長生き」 (two で in a row). Both now follow batch 1 row 80 | HW | 1 |
| 36 | `onboarding.welcome.signInLink` | I already have an account | Artıq hesabım var | アカウントをお持ちの方 | Text link, max 30 | Fine. JA 「〜をお持ちの方」 is the usual Japanese login link | — | 2 |
| 37 | `onboarding.why.question` | What do you want to stay healthy for? | Sağlam qalmaq sizin üçün nəyə görə vacibdir? | 何のために健康でいたいですか？ | Multi-select question, max 50 | Fine (as batch 1 row 81) | — | 2 |
| 38 | `onboarding.why.grandchildren` | See my grandchildren grow up | Nəvələrimin böyüdüyünü görmək | 孫の成長を見守りたい | Chip, max 30 | Warm in both | — | 2 |
| 39 | `onboarding.why.independent` | Stay independent | Müstəqil qalmaq | 自分のことは自分でしたい | Chip | AZ: "Müstəqil qalmaq" can sound political or financial. Is "Heç kimdən asılı olmamaq" warmer for a 65-year-old? JA is lovely | — | 1 |
| 40 | `onboarding.why.travel` | Travel | Səyahət etmək | 旅行を楽しみたい | Chip | Fine | — | 3 |
| 41 | `onboarding.why.energy` | More energy | Daha çox enerji | もっと元気に過ごしたい | Chip | JA: 元気 is also mood face 4 (G31). Different screen and role, so I think it's fine. Agree? | GL G31 | 2 |
| 42 | `onboarding.why.family` | Be there for my family | Ailəmə dayaq olmaq | 家族の支えでいたい | Chip | **Fix AZ** (app now "Ailəmin yanında olmaq" = "be physically next to my family"; "be there for" means support). "Dayaq olmaq" = be a support. Natural? | — | 1 |
| 43 | `onboarding.why.other` | Something else | Başqa bir şey | その他 | Chip; opens a text field | JA: 「その他」 is standard but cold next to the other chips. 「ほかの理由」? | — | 3 |
| 44 | `onboarding.why.otherInputLabel` | Your reason | Səbəbiniz | 理由 | Text field label | **Fix JA** (app now 「あなたの理由」; 「あなた」 is too direct in a label) | — | 3 |

### 5.3 Screen 2: main focus

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 45 | `onboarding.mainFocus.title` | What would you most like to improve? | Ən çox nəyi yaxşılaşdırmaq istərdiniz? | いちばん良くしたいことは何ですか？ | Title, max 50 | **Fix JA** (app now 「いちばん改善したいことは何ですか？」). 改善 is a work or medical word ("improvement plan"); 良くしたい is everyday | — | 2 |
| 46 | `onboarding.mainFocus.energy` | More energy | Daha çox enerji | もっと元気になりたい | Answer button, max 24 | **Fix JA, rows 46-52 together** (the app mixes 「もっと元気に」「体力と筋力」「よい食事」 with 〜たい forms). All JA answers now end in 〜たい, like the why chips | — | 2 |
| 47 | `onboarding.mainFocus.sleep` | Better sleep | Daha yaxşı yuxu | よく眠りたい | Answer | As row 46 | — | 3 |
| 48 | `onboarding.mainFocus.stress` | Less stress | Daha az stress | ストレスを減らしたい | Answer | Fine. Not a mental-health claim | HW | 3 |
| 49 | `onboarding.mainFocus.fitness` | Fitness and strength | Dözümlülük və güc | 体力と筋力をつけたい | Answer; matches the area name | JA keeps the glossary root 体力と筋力 (G12) and adds the verb | GL G12 | 2 |
| 50 | `onboarding.mainFocus.eating` | Eating well | Sağlam qidalanma | 食事を整えたい | Answer | **Fix both.** AZ was "Düzgün qidalanma" ("correct eating", which sounds judging); JA was 「よい食事」. AZ: is "Sağlam qidalanma" natural, or too much like a slogan? | — | 1 |
| 51 | `onboarding.mainFocus.quitSmoking` | Quit smoking | Siqareti tərk etmək | たばこをやめたい | Answer | Fine. Tobacco users also choose this for hookah; AZ "siqaret" fits "smoking" in everyday speech | GL G53 | 2 |
| 52 | `onboarding.mainFocus.drinkLess` | Drink less alcohol | Daha az spirtli içki | お酒を減らしたい | Answer | **Sulaman's AZ kept** (it matches the other noun answers); replaces batch 1 row 82 | HW | 2 |
| 53 | `onboarding.mainFocus.notSure` | Not sure yet | Hələ bilmirəm | まだわからない | Answer | Fine (a first-person answer, so the plain form is right here) | — | 3 |

### 5.4 Screen 3: your data, your choice

**Consent wording is legal text.** The four checkbox keys (rows 58-61) are the same for now; each market's lawyer will replace them. Your job is to check that a 65-year-old would understand them.

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 54 | `onboarding.consent.title` | Your health data belongs to you | Sağlamlıq məlumatlarınız sizə məxsusdur | 健康データは、あなたのものです | Title, max 40 | **Fix JA** (app now 「あなたの健康データは、あなたのものです」, with あなた twice). Even once, is あなた too direct? Option 「健康データは、ご自身のものです」 | — | 1 |
| 55 | `onboarding.consent.pointUse` | We use it only to build your score and suggestions. | Bu məlumatlardan yalnız balınızı hesablamaq və sizə təkliflər hazırlamaq üçün istifadə edirik. | スコアと提案をつくるためだけに使います。 | Point with icon, wrap | **Fix AZ** (app now "…balınızı və **tövsiyələrinizi** hazırlamaq…"). "Tövsiyə" is on the Do-not-use list (G42; it sounds medical). Back to batch 1 row 84 | LEGAL, GL G42 | 1 |
| 56 | `onboarding.consent.pointAds` | We never use it for ads, and we never sell it. | Məlumatlarınızı heç vaxt reklam üçün istifadə etmirik və satmırıq. | 広告には使いません。販売することもありません。 | Point, wrap | **Fix AZ** (app now "Onlardan heç vaxt … onları heç vaxt…"; "onlar" for data and two "heç vaxt" read like a translation) | LEGAL | 1 |
| 57 | `onboarding.consent.pointDelete` | You can delete everything at any time. | İstənilən vaxt hər şeyi silə bilərsiniz. | いつでもすべて削除できます。 | Point, wrap | Fine | LEGAL | 2 |
| 58-61 | `onboarding.consent.checkbox.default` · `.eu` · `.jp` · `.az` | I agree that To-the-100 may process my health information to calculate my score. | Balımı hesablamaq üçün To-the-100 tətbiqinin sağlamlıq məlumatlarımı emal etməsinə razıyam. | スコアの計算のために、To-the-100が私の健康情報を取り扱うことに同意します。 | Consent checkbox, wrap. 4 keys, same text until counsel | Fine as placeholder legal text. AZ: "emal etmək" (process) is the legal word; would your parent understand it? JA: 「取り扱う」 or 「利用する」? | LEGAL, GL G01 | 1 |
| 62 | `onboarding.consent.details.what` | What we use: the answers you give in this app, and the health data you allow us to read. | Nədən istifadə edirik: bu tətbiqdə verdiyiniz cavablar və oxumağa icazə verdiyiniz sağlamlıq məlumatları. | 使うもの：このアプリでの回答と、読み取りを許可した健康データ。 | "Read more" text, wrap | **Fix JA** (removed 「あなたの」) | LEGAL | 2 |
| 63 | `onboarding.consent.details.where` | Where it is kept: encrypted on this phone. Nothing leaves the phone until you sign in. | Harada saxlanılır: bu telefonda, şifrələnmiş şəkildə. Hesabınıza daxil olana qədər heç nə telefondan çıxmır. | 保存場所：このスマートフォンに暗号化して保存します。サインインするまで、スマートフォンの外には出ません。 | "Read more", wrap | **Fix AZ** (app now "Daxil olana qədər" = "until you enter"; it needs "hesabınıza", your account) | LEGAL | 2 |
| 64 | `onboarding.consent.details.howLong` | How long: until you delete it. | Nə qədər: siz silənə qədər. | 保存期間：ご自身で削除するまで。 | "Read more" | **Fix JA** (app now 「あなたが削除するまで」) | LEGAL | 2 |
| 65 | `onboarding.consent.details.rights` | Your choice: you can turn this off, export your data or delete it at any time in Me. | Seçim sizindir: Profil bölməsində istənilən vaxt bunu söndürə, məlumatlarınızı ixrac edə və ya silə bilərsiniz. | あなたが選べます：マイページでいつでもオフにしたり、データを書き出したり、削除したりできます。 | "Read more", wrap | AZ: "ixrac etmək" (export) is also the trade word; is "yükləyə" (download) clearer for data? "Me" = Profil / マイページ (G38) | LEGAL, GL G38 | 2 |
| 66 | `onboarding.consent.connectAppleHealth` | Connect Apple Health | Apple Health ilə əlaqələndirin | ヘルスケアと連携する | Primary (iPhone), max 28 | **Fix AZ** (app now "Apple Health-ə qoşulun": a suffix on the brand). Batch 1 row 87 form | LIC, GL G86 | 1 |
| 67 | `onboarding.consent.connectHealthConnect` | Connect to Health Connect | Health Connect ilə əlaqələndirin | ヘルスコネクトと連携する | Primary (Android), max 28 | **Fix AZ** (app now "Health Connect-ə qoşulun") | LIC, GL G87 | 1 |
| 68 | `onboarding.consent.installHealthConnect` | Install Health Connect to add your steps automatically | Addımlarınızın avtomatik əlavə olunması üçün Health Connect tətbiqini quraşdırın | 歩数を自動で取り込むには、ヘルスコネクトをインストールしてください | State: Health Connect missing, wrap | **Fix AZ** (app now "Health Connect-i"). AZ 78 characters: a shorter natural version is welcome | LIC, LEN, GL G87 | 2 |
| 69 | `onboarding.consent.installBody` | It's a free Google app. After installing, come back here and we'll connect it. | Bu, Google tərəfindən hazırlanmış pulsuz tətbiqdir. Quraşdırdıqdan sonra bura qayıdın, onu birlikdə qoşacağıq. | Googleの無料アプリです。インストールしたら、この画面に戻ってきてください。続けて連携します。 | Body under the install state, wrap | **Fix both.** AZ app has "Google-un" (a suffix on a brand; avoided with "Google tərəfindən"). JA app ends with a bare 「連携します。」, which feels abrupt | LIC | 2 |
| 70 | `onboarding.consent.openPlayStore` | Open Play Store | Google Play mağazasını açın | Google Playを開く | Button, max 24 | **Fix both.** AZ was "Play Store-u" (suffix). JA was 「Playストア」; Google's Japanese name is 「Google Play ストア」, shortened to 「Google Play」 (as in batch 1 row 30) | LIC | 2 |
| 71 | `onboarding.consent.permissionDenied` | No problem. You can add things yourself and connect later in Me. | Eybi yoxdur. Məlumatları özünüz əlavə edə, sonra isə Profil bölməsində qoşa bilərsiniz. | 大丈夫です。ご自分で記録でき、あとでマイページから連携することもできます。 | State: permission denied, wrap | **Fix AZ** (app now "Problem deyil… qoşula bilərsiniz"). "Problem deyil" is a calque of "No problem"; "Eybi yoxdur" is what people say, and the quit-plan reply (G55) uses it too. "qoşula" (be connected) → "qoşa" (connect it). JA: Sulaman's shorter draft kept | GL G38 | 1 |
| 72 | `onboarding.consent.noConsent` | You can turn this on later in Me. | Bunu sonra Profil bölməsində aça bilərsiniz. | あとでマイページからオンにできます。 | State: no consent, wrap | Fine | GL G38 | 2 |
| 73 | `onboarding.consent.tickBoxError` | Tick the box to connect your health data. | Sağlamlıq məlumatlarını qoşmaq üçün xanaya işarə qoyun. | 健康データと連携するには、チェックを入れてください。 | Error under the checkbox, wrap | **Fix AZ** (app now "qutunu işarələyin"; "qutu" is a physical box, and a form checkbox is "xana"). JA: Sulaman's draft is smoother than my batch 1 one; kept. EN in the app still says "connect Health": Halimat | — | 2 |
| 74 | `onboarding.consent.unsupported` | This phone can't share health data with apps. You can add things yourself instead. | Bu telefon sağlamlıq məlumatlarını tətbiqlərlə paylaşa bilmir. Əvəzində məlumatları özünüz əlavə edə bilərsiniz. | このスマートフォンでは健康データをアプリと共有できません。代わりにご自分で記録できます。 | State: no Health on this phone, wrap | Fine. EN differs from the permission spec (row 247); Halimat to use one sentence | — | 2 |

### 5.5 Screen 4: your details

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 75 | `onboarding.profile.title` | Check your details | Məlumatlarınızı yoxlayın | プロフィールの確認 | Title, max 40 | Fine | — | 2 |
| 76 | `onboarding.profile.note` | We use these to set fair targets for your age. | Bu məlumatlarla balınızı yaşınıza uyğun və ədalətli hesablayırıq. | 年齢に合わせて、公平にスコアを計算するために使います。 | Short note, wrap | **Fix both.** The app uses AZ "hədəf" and JA 「目標」, which are **reserved for this week's focus** (G41). Now: "we use these to calculate your score fairly for your age". Halimat: the EN "targets" may confuse too | GL G41 | 1 |
| 77 | `onboarding.profile.birthYear` | Birth year | Doğum ili | 生まれた年 | Field label | Fine | — | 3 |
| 78 | `onboarding.profile.sex` | Sex | Cins | 性別 | Field label | AZ: "Cins" or "Cinsiyyət" on forms? | — | 2 |
| 79 | `onboarding.profile.sexFemale` | Female | Qadın | 女性 | Option, max 20 | Fine | — | 3 |
| 80 | `onboarding.profile.sexMale` | Male | Kişi | 男性 | Option | Fine | — | 3 |
| 81 | `onboarding.profile.sexNotSay` | Prefer not to say | Demək istəmirəm | 答えたくない | Option, max 20 | **Fix both.** AZ app "Deməmək üstünlüyü" is a word-for-word calque ("preference of not saying"). JA app 「答えない」 sounds blunt; 「答えたくない」 is a soft first-person answer | LEN | 1 |
| 82 | `onboarding.profile.sexNotSayHint` | We'll use averages to set your targets. | Onda hesablamada orta dəyərlərdən istifadə edəcəyik. | 平均的な値をもとに計算します。 | Helper, wrap | **Fix both** (same "hədəf" / 「目標」 clash as row 76) | GL G41 | 2 |
| 83 | `onboarding.profile.height` | Height | Boy | 身長 | Field label | Fine | — | 3 |
| 84 | `onboarding.profile.heightValue` | {value} cm | {value} sm | {value} cm | Value | Fine. AZ writes the abbreviation "sm" | — | 3 |
| 85 | `onboarding.profile.weight` | Weight | Çəki | 体重 | Field label | Fine | HW | 3 |
| 86 | `onboarding.profile.weightValue` | {value} kg | {value} kq | {value} kg | Value | Fine (AZ "kq") | — | 3 |
| 87 | `onboarding.profile.wheelchair` | Do you use a wheelchair? | Təkərli kreslodan istifadə edirsiniz? | 車いすを使っていますか？ | Question, wrap | AZ: the app says "Əlil arabasından"; "əlil" (disabled) can feel labelling, and "təkərli kreslo" is the newer neutral word. Which would you use when talking to someone who uses one? **Note, 31 Dec 2026:** the app now says "təkərli kreslo" everywhere; answer in [batch 37](native-review-batch-37.md) | — | 1 |
| 88 | `onboarding.profile.hideWeight` | Hide my weight numbers | Çəki rəqəmlərini gizlətmək | 体重の数値を表示しない | Toggle, max 36 | **Fix AZ** (app now "Çəki rəqəmlərimi gizlət", which is the **sen** form). Noun form for a switch, as in batch 1 row 93 | HW | 1 |

### 5.6 Screen 5: tobacco

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 89 | `onboarding.tobacco.title` | Do you use tobacco or nicotine? | Tütün və ya nikotinli məhsullardan istifadə edirsiniz? | たばこやニコチン製品を使っていますか？ | Title, max 50 | **Fix AZ** (app now "Tütün və ya nikotin istifadə edirsiniz?"; "istifadə etmək" needs "-dan/-dən", and "nikotinli məhsullar" says what is meant) | HW | 1 |
| 90 | `onboarding.tobacco.whyWeAskBody` | Being smoke-free is one of the habits most strongly linked to a longer, healthier life. Your answer sets your Smoke-free area and stays private. | Tütündən uzaq durmaq uzun və sağlam həyatla ən çox əlaqələndirilən vərdişlərdəndir. Cavabınız Tütünsüz sahəsini müəyyən edir və başqalarına görünmür. | たばこを使わないことは、健康で長生きにつながるとされる習慣の中でも、特に関係が深いもののひとつです。回答は「たばこなし」の項目に使われ、ほかの人には見えません。 | "Why we ask" text, wrap | **Superseded (6 Dec 2026, RF-03): the text in this row is old. Review the decision 35 text in [check-in-strings 10.3](check-in-strings.md#103-decision-35-why-we-ask-final) row W1 instead, which is now in the app. Dr. Fatima re-checks the AZ and JA first.** Old note: **Fix all three (HW).** The app says, in every language, "**Tobacco** is one of the habits most linked to a longer, healthier life", which reads as if tobacco helps. Now "being smoke-free". AZ "gizli qalır" (stays secret) → "başqalarına görünmür" (others can't see it), the same as JA. Dr. Fatima and Halimat to confirm the English | HW, GL G11 | 1 |
| 91 | `onboarding.tobacco.never` | Never | Heç vaxt | 使ったことがない | Answer, max 16 | Fine | — | 2 |
| 92 | `onboarding.tobacco.usedTo` | I used to | Tərgitmişəm | 以前は使っていた | Answer, max 16 | **Fix AZ** (app now "Əvvəllər istifadə edirdim", 25 characters, over max). "Tərgitmişəm" (I've given it up) is short and everyday. Too colloquial? | LEN | 1 |
| 93 | `onboarding.tobacco.whenStopped` | When did you stop? | Nə vaxt tərk etdiniz? | いつやめましたか？ | Follow-up, max 40 | Fine | — | 2 |
| 94 | `onboarding.tobacco.stoppedUnder1` | Less than 1 year ago | 1 ildən az əvvəl | 1年以内 | Answer, max 24 | **Fix JA** (app now 「1年未満前」, which isn't natural) | — | 2 |
| 95 | `onboarding.tobacco.stopped1to5` | 1 to 5 years ago | 1-5 il əvvəl | 1〜5年前 | Answer | Fine. Boundary (is 5 in both ranges?) is for the scoring spec, not you | — | 3 |
| 96 | `onboarding.tobacco.stopped5to15` | 5 to 15 years ago | 5-15 il əvvəl | 5〜15年前 | Answer | Fine | — | 3 |
| 97 | `onboarding.tobacco.stoppedOver15` | More than 15 years ago | 15 ildən çox əvvəl | 15年より前 | Answer | **Fix JA** (app now 「15年以上前」; 以上 includes 15, which row 96 already covers) | — | 3 |
| 98 | `onboarding.tobacco.whichOnes` | What do you use? | Nədən istifadə edirsiniz? | 何を使っていますか？ | Multi-select follow-up, max 30 | Fine | — | 2 |
| 99 | `onboarding.tobacco.cigarettes` | Cigarettes | Siqaret | 紙巻きたばこ | Chip, max 20 | Fine | — | 3 |
| 100 | `onboarding.tobacco.vape` | Vape | Elektron siqaret | 電子たばこ（ベイプ） | Chip, max 20 | **Fix AZ** (app now "Veyp"; many users over 50 won't know it). 16 characters, fits | — | 2 |
| 101 | `onboarding.tobacco.hookah` | Hookah | Qəlyan | 水たばこ（シーシャ） | Chip | Fine; qəlyan is common in Azerbaijan | — | 3 |
| 102 | `onboarding.tobacco.heated` | Heated tobacco | Qızdırılan tütün | 加熱式たばこ | Chip | AZ: is there a word people use (or do they just say "IQOS")? | — | 2 |
| 103 | `onboarding.tobacco.cigarsPipe` | Cigars or pipe | Siqar və ya çubuq | 葉巻・パイプ | Chip | AZ: "çubuq" for a pipe is old-fashioned; do people say "trubka"? | — | 2 |
| 104 | `onboarding.tobacco.howMany` | About how many a day? | Gündə təxminən neçə dəfə? | 1日におよそどのくらい使いますか？ | Stepper question, max 40 | Temporary: one key for all products. For cigarettes the real question is "how many cigarettes" (AZ "neçə siqaret", JA 「何本」); Sulaman to split per product (10.1). AZ "neçə dəfə" (how many times) works for vape and hookah | — | 2 |
| 105 | `onboarding.tobacco.quitOffer` | Want to try a quit plan later? We can help. | Sonra tərk etmə planını sınamaq istəyirsiniz? Kömək edə bilərik. | あとで禁煙プランを試してみませんか？お手伝いします。 | Gentle offer, wrap | Fine. Should feel optional, not pushy | GL G53, HW | 1 |
| 106 | `onboarding.tobacco.quitOfferYes` | Yes, later | Bəli, sonra | はい、あとで | Button, max 16 | Fine | — | 3 |
| 107 | `onboarding.tobacco.quitOfferNo` | No, thanks | Xeyr, sağ olun | いいえ、けっこうです | Button, max 16 | JA: 「けっこうです」 is polite but can sound cold. Softer: 「今はやめておきます」? | — | 2 |
| 108 | `onboarding.tobacco.smokeAtHome` | Does anyone smoke inside your home? | Evinizin içində kimsə siqaret və ya qəlyan çəkir? | 家の中でたばこを吸う人はいますか？ | Question for everyone, wrap | **Fix AZ** (added "və ya qəlyan"). Hookah indoors is common in Azerbaijan, and "siqaret çəkir" alone leaves it out. Dr. Fatima to confirm that hookah counts here | HW | 1 |

### 5.7 Screen 6: alcohol

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 109 | `onboarding.alcohol.title` | Do you drink alcohol? | Spirtli içki içirsiniz? | お酒は飲みますか？ | Title, max 40 | **Fix JA** (app now 「お酒を飲みますか？」). は is softer and more natural in this question (batch 1 row 95) | HW | 2 |
| 110 | `onboarding.alcohol.whyWeAskBody` | How much you drink is one of the habits linked to a longer, healthier life. Your answer sets your Alcohol area and stays private. | Nə qədər spirtli içki içməyiniz uzun və sağlam həyatla əlaqəli vərdişlərdəndir. Cavabınız Spirtli içkilər sahəsini müəyyən edir və başqalarına görünmür. | お酒の量は、健康で長生きにつながるとされる習慣のひとつです。回答は「お酒」の項目に使われ、ほかの人には見えません。 | "Why we ask", wrap | **Superseded (6 Dec 2026, RF-03): the text in this row is old. Review the decision 35 text in [check-in-strings 10.3](check-in-strings.md#103-decision-35-why-we-ask-final) row W2 instead, which is now in the app. Dr. Fatima re-checks the AZ and JA first.** Old note: **Fix all three (HW).** The app says "**Alcohol** is one of the habits linked to a longer, healthier life", which can read as "drinking is good for you". Now "how much you drink". Dr. Fatima and Halimat to confirm the English | HW, GL G16 | 1 |
| 111 | `onboarding.alcohol.noOrRarely` | No or rarely | Xeyr və ya nadirən | 飲まない・ほとんど飲まない | Answer, max 20 | **Fix AZ** (app now "Xeyr və ya nadir hallarda", 24 characters, over max). "nadirən" is the short standard adverb | LEN | 2 |

### 5.8 Screen 7: 2 quick questions

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 112 | `onboarding.baseline.title` | 2 quick questions | 2 qısa sual | 2つのかんたんな質問 | Title, max 30 | Fine. **Changed 2 Jan 2027:** two questions were removed, so 4 became 2 | — | 3 |
| 113 | `onboarding.baseline.vegDays` | **Removed from the app, don't check** (2 Jan 2027). On how many days a week do you eat vegetables? | Həftədə neçə gün tərəvəz yeyirsiniz? | 野菜を食べるのは週に何日ですか？ | Question, wrap | Fine | — | 2 |
| 114 | `onboarding.baseline.closePeople` | If you needed help, how many people could you call? | Köməyə ehtiyacınız olsa, neçə nəfərə zəng edə bilərsiniz? | 助けが必要なとき、電話できる人は何人いますか？ | Question, wrap. Feeds the score | JA: Sulaman's shorter draft kept (batch 1 row 96 had 「電話で相談できる」). Still avoids 「困ったとき」 (the Need help label G44) | HW | 1 |
| 115 | `onboarding.baseline.strengthDays` | On how many days a week do you do strength exercise? | Həftədə neçə gün güc məşqi edirsiniz? | 筋力トレーニングをするのは週に何日ですか？ | Question, wrap | AZ: "güc məşqi" clear to older users, or does it sound like the gym? | — | 2 |
| 116 | `onboarding.baseline.bloodPressure` | **Removed from the app, don't check** (2 Jan 2027). Do you know your blood pressure reading from the last 12 months? | Son 12 ayda ölçülmüş qan təzyiqinizi bilirsiniz? | この12か月以内に測った血圧の値をご存じですか？ | Question, wrap | **Fix JA** (app now 「知っていますか」; 「ご存じですか」 is kinder to an older reader, and the answers stay plain) | HW | 1 |
| 117 | `onboarding.baseline.roughly` | **Removed from the app, don't check** (2 Jan 2027). Roughly | Təxminən | だいたい知っている | Answer, max 14 | Fine | — | 3 |
| 118 | `onboarding.baseline.range` | {from}-{to} | {from}-{to} | {from}〜{to} | Answer chip ("3-5") | Fine | — | 3 |
| 119 | `onboarding.baseline.rangeA11yLabel` | {from} to {to} | {from} ilə {to} arası | {from}から{to} | Screen reader for the chip | **Fix AZ** (app now "{from}-dən {to}-dək": suffixes straight on placeholders, which are wrong for some numbers, e.g. "3-dən" vs "6-dan"). "3 ilə 5 arası" needs none | A11Y | 1 |
| 120 | `onboarding.baseline.orMore` | {count}+ | {count}+ | {count}以上 | Answer chip ("6+") | Fine | — | 3 |
| 121 | `onboarding.baseline.orMoreA11yLabel` | {count} or more | {count} və ya daha çox | {count}以上 | Screen reader | Fine | A11Y | 3 |

### 5.9 Screen 8: first check-in and first score

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 122 | `onboarding.checkIn.faceA11yLabel` | {mood}, {position} of {total} | {mood}, {position}, cəmi {total} | {mood}、{total}段階中{position}番目 | Screen reader for a mood face ("Very low, 1 of 5") | **Fix both.** AZ app "{total} üzərindən {position}" is the Turkish calque "üzerinden". JA app 「5段階中1」 lacks a counter. AZ: how would you naturally say "1 of 5" aloud without a suffix on the number? | A11Y, GL G28-G32 | 2 |
| 123 | `onboarding.firstScore.loading` | Calculating your starting score… | İlk balınız hesablanır… | はじめのスコアを計算しています… | Loading line | **Fix AZ** (app now "Başlanğıc balınız": "Başlanğıc" is the level word G24 "Getting started") | GL G84 | 2 |
| 124 | `onboarding.firstScore.label` | Your starting score | İlk balınız | はじめのスコア | Score label, max 24 | **Fix AZ** as row 123. JA: Sulaman's 「はじめのスコア」 kept over my 「最初のスコア」; it's softer and echoes 「はじめの1週間」 (G07). New glossary term G84 | GL G84, G24 | 1 |
| 125 | `onboarding.firstScore.outOf100` | out of 100 | 100 baldan | / 100 | Beside the big number, max 14 | **Fix AZ** (app now "100 üzərindən", the Turkish calque). JA 「/ 100」 is fine visually; the screen reader uses row 128 | GL G02 | 1 |
| 126 | `onboarding.firstScore.areasLine` | {count} of {total} areas measured | Ölçülən sahələr: {count}/{total} | {total}項目中{count}項目を記録済み | Line under the card, max 50 | **Fix JA** (app now 「…を計測」; 計測 sounds like a lab measurement, and glossary G04 uses 記録済み). AZ "8/11" avoids a suffix on the number | GL G04 | 2 |
| 127 | `onboarding.firstScore.expectation` | This is where you start. Over the next {days} days we'll build your baseline. | Buradan başlayırsınız. Növbəti {days} gündə vərdişlərinizi daha yaxşı tanıyacağıq. | ここがスタートです。これから{days}日間で、ふだんのペースをつかみます。 | Under the first score, wrap | **Fix both** (back to batch 1 row 99). AZ app "ilk həftənizin nəticəsini hazırlayacağıq" ("we'll prepare your first week's **result**") sounds like a test. JA app 「はじめの1週間の記録をつくります」 repeats the week and fails if {days} isn't 7 | GL G07 | 1 |
| 128 | `onboarding.firstScore.a11yLabel` | Your starting score, {score} out of 100. {count} of {total} areas measured. | İlk balınız: 100-dən {score}. Ölçülən sahələr: {count}, cəmi {total}. | はじめのスコア、100点中{score}点。{total}項目中{count}項目を記録済み。 | Screen reader | **Fix both.** AZ: "100-dən {score}" follows the G02 pattern; ", cəmi {total}" reads better aloud than "8/11". JA as row 126 | A11Y, GL G02 | 2 |
| 129 | `onboarding.firstScore.buildingLine` | Building your score | Balınız formalaşır | スコアを準備中 | Fewer than 6 areas, max 50 | Matches glossary | GL G06 | 2 |
| 130 | `onboarding.firstScore.buildingRing` | {count} of {total} | {count}/{total} | {count}/{total} | Text inside the ring | Fine | — | 3 |
| 131 | `onboarding.firstScore.buildingHint` | Add {missing, plural, one {# more area} other {# more areas}} to see your number. Areas you haven't added don't lower your score. | Balınızı görmək üçün daha {missing, plural, other {# sahə}} əlavə edin. Əlavə etmədiyiniz sahələr balınızı azaltmır. | スコアを表示するには、あと{missing, plural, other {#項目}}追加してください。追加していない項目があっても、スコアは下がりません。 | Reveal hint, wrap | **Fix both.** AZ "Rəqəmi" (the number) → "Balınızı". JA second sentence → the glossary G43 wording. AZ keeps Sulaman's "azaltmır" rather than the glossary's "aşağı salmır": shorter, and "aşağı" is a flagged word. I've proposed changing G43 to match (10.4) | GL G43 | 1 |
| 132 | `onboarding.firstScore.buildingA11yLabel` | Score not shown yet. {count} of {total} areas measured. Add {missing, plural, one {# more area} other {# more areas}} to see your score. | Bal hələ göstərilmir. Ölçülən sahələr: {count}, cəmi {total}. Balınızı görmək üçün daha {missing, plural, other {# sahə}} əlavə edin. | スコアはまだ表示されません。{total}項目中{count}項目を記録済み。スコアを表示するには、あと{missing, plural, other {#項目}}追加してください。 | Screen reader | **Fix both** as rows 128 and 131 | A11Y | 3 |
| 133 | `onboarding.firstScore.knownTitle` | What we know so far | İndiyə qədər bildiklərimiz | これまでにわかったこと | Heading, max 30 | Fine | — | 2 |
| 134 | `onboarding.firstScore.knownLevel` | {area}: {level} | {area}: {level} | {area}：{level} | "Smoke-free: Great" | Fine | — | 3 |
| 135 | `onboarding.firstScore.knownFromSteps` | {area}: based on your steps | {area}: addımlarınıza əsasən | {area}：歩数から | Line, max 40 | Fine | — | 3 |
| 136 | `onboarding.firstScore.firstStepTitle` | Your first step this week | Bu həftəki ilk addımınız | 今週の最初の一歩 | Heading, max 30 | **Fix AZ** (app now "Bu həftə ilk addımınız"; "bu həftəki" is the adjective form) | GL G42 | 2 |
| 137 | `onboarding.firstScore.chooseLater` | Choose later | Sonra seçin | あとで選ぶ | Text link, max 16 | **Fix AZ** (app now "Sonra seçərəm", first person). Siz imperative like the other buttons; follows the batch 1 row 77 decision | GL G75 | 2 |
| 138 | `onboarding.firstScore.noConsentBody` | Your score needs your agreement to use your health information. You can turn this on later in Me. | Balınızı hesablamaq üçün sağlamlıq məlumatlarınızdan istifadəyə razılığınız lazımdır. Bunu sonra Profil bölməsində aça bilərsiniz. | スコアの計算には、健康情報の取り扱いへの同意が必要です。あとでマイページからオンにできます。 | No consent on screen 3, wrap | **Fix AZ** ("Balınız üçün" → "Balınızı hesablamaq üçün", clearer) | GL G38 | 2 |

### 5.10 Screen 9: your rhythm and save your score

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 139 | `onboarding.rhythm.title` | Your rhythm | Gündəlik ritminiz | 毎日のリズム | Title, max 30 | Fine | — | 2 |
| 140 | `onboarding.rhythm.checkInTime` | When would you like your daily check-in? | Gündəlik qeydi nə vaxt etmək istərdiniz? | 毎日のチェックは何時ごろにしますか？ | Question, max 40 | **Fix JA** (app now 「今日のチェック」, which sounds odd when choosing a time for every day). Proposed glossary note on G39: the name is 「今日のチェック」, but say 「毎日のチェック」 when talking about the schedule. Agree? | GL G39 | 1 |
| 141 | `onboarding.rhythm.morning` | Morning ({time}) | Səhər ({time}) | 朝（{time}） | Option, max 20 | Fine | — | 3 |
| 142 | `onboarding.rhythm.evening` | Evening ({time}) | Axşam ({time}) | 夜（{time}） | Option | Fine | — | 3 |
| 143 | `onboarding.rhythm.pickedTimeLabel` | Check-in time | Gündəlik qeyd vaxtı | チェックの時間 | Stepper label | Fine | GL G39 | 3 |
| 144 | `onboarding.rhythm.reviewDay` | Which day for your weekly review? | Həftəlik icmal hansı gün olsun? | 週のふりかえりは何曜日にしますか？ | Question, max 30 | Natural in both | GL G40 | 2 |
| 145 | `onboarding.rhythm.lockApp` | Lock the app with Face ID, fingerprint or PIN? | Tətbiqi Face ID, barmaq izi və ya PIN ilə kilidləyək? | Face ID、指紋、またはPINでアプリをロックしますか？ | Toggle, max 30 | AZ "kilidləyək?" ("shall we lock") is friendly; OK? Android has no Face ID: Sulaman to show only the phone's own methods (10.1) | LIC | 2 |
| 146 | `onboarding.rhythm.notificationsPrimer` | At most 1 gentle reminder a day. The text stays neutral, with nothing personal on your lock screen. | Gündə ən çox 1 yumşaq xatırlatma. Mətn neytral qalır, kilid ekranınızda şəxsi heç nə görünmür. | お知らせは1日1回まで。文面は控えめで、ロック画面に個人的な内容は表示されません。 | Above the notification prompt, wrap | **Fix AZ** (app now "ən çoxu", colloquial). JA: Sulaman's draft is better than mine; kept | N | 1 |
| 147 | `onboarding.save.title` | Save your score | Balınızı yadda saxlayın | スコアを保存する | Title, max 30 | Fine | — | 2 |
| 148 | `onboarding.save.body` | So it's safe if you change or lose your phone. | Telefonunuzu dəyişsəniz və ya itirsəniz də, balınız qorunacaq. | スマートフォンを変えたりなくしたりしても安心です。 | Body, wrap | Natural in both | — | 2 |
| 149 | `onboarding.save.apple` | Continue with Apple | Apple ilə davam edin | Appleで続ける | Sign-in button | Apple supplies its own localised button where it can; iOS has no Azerbaijani, so Apple's button follows the phone language | LIC | 3 |
| 150 | `onboarding.save.google` | Continue with Google | Google ilə davam edin | Googleで続ける | Sign-in button | As row 149 (Google's branding rules) | LIC | 3 |
| 151 | `onboarding.save.email` | Continue with email | E-poçt ilə davam edin | メールアドレスで続ける | Sign-in button, max 24 | Fine | — | 3 |
| 152 | `onboarding.save.storageNote` | Your data is stored in the EU and encrypted. | Məlumatlarınız Aİ-də şifrələnmiş şəkildə saxlanılır. | データはEU内で暗号化して保存されます。 | Small text, wrap | **Content not final** (hosting decision). AZ: does an older reader know "Aİ"? (batch 1 row 103) | LEGAL | 2 |

---

## 6. Proposals: paywall, plans and the family plan

**Not in the app yet.** Tone: plain and honest, never pushy. Store rules: no countdowns, no fake discounts, "Not now" always visible. Prices and currencies come from the store (`{price}`, for example "9,99 ₼", "¥800").

**Free month = the store's own trial** (decided). Only the "S" wording from [paywall 4.1](../design/paywall.md#41-button-and-terms-wording) is here. The app-granted strings ("Choose a plan" during the free month, "Plus · free until…", "Nothing is charged if you do nothing") are left out on purpose.

**Azerbaijani words for plans:** "tarif" is our plan (G72); "abunəlik" is the store's subscription (what App Store and Google Play manage, G81); "Plus" never takes a suffix ("Plus tarifi", G70).

### 6.1 The paywall screen

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 153 | `paywall.offerTitle` | Try Plus free for 1 month | Plus tarifini 1 ay pulsuz sınayın | Plusを1か月、無料で試せます | Title of the one-time free month offer, max 34 | JA as a calm statement ("you can try it"), not a command. AZ "sınayın" is fine; "Sınaq müddəti" (probation) is avoided (G73) | GL G70, G73 | 1 |
| 154 | `paywall.benefit.familyCovers` | Covers up to {count} people, including you | Siz də daxil olmaqla {count} nəfərədək | ご自身を含めて、最大{count}人まで | Benefit row (Family selected), wrap. **Key proposed**; replaces `paywall.benefit.familyPlan` (batch 1 row 136) if Halimat agrees | "{count} nəfərədək": the suffix is on "nəfər", not on the number | GL G71 | 2 |
| 155 | `paywall.compareLink` | Compare Free and Plus | Pulsuz və Plus tariflərini müqayisə edin | 無料プランとPlusを比べる | Link, max 24 | AZ 40 characters (+90%), wraps. Shorter: "Pulsuz və Plus: fərqlər"? | GL G78, LEN | 2 |
| 156 | `paywall.cell.included` | Included | Daxildir | あり | Comparison table cell (a word, never a tick) | AZ "Daxildir" / "Daxil deyil", or the shorter "Var" / "Yoxdur"? JA 「あり」「なし」 are the usual comparison-table words | — | 2 |
| 157 | `paywall.cell.notIncluded` | Not included | Daxil deyil | なし | Table cell | As row 156 | — | 2 |
| 158 | `paywall.cell.perDay` | {count} a day | Gündə {count} | 1日{count}回 | Table cell ("3 a day") | Fine | GL G49 | 2 |
| 159 | `paywall.cell.unlimited` | Unlimited | Limitsiz | 無制限 | Table cell | AZ "Limitsiz" (as batch 1 row 134) or "Məhdudiyyətsiz"? | GL G49 | 2 |
| 160 | `paywall.who.justMe` | Just me | Yalnız mən | 自分だけ | Two-option switch | Fine | — | 2 |
| 161 | `paywall.who.family` | Family | Ailə | 家族 | Switch option | Same word as the JA tab (row 1). AZ "Ailə" here (paid plan for family) and "Yaxınlar" for the tab: OK together? | GL G71 | 2 |
| 162 | `paywall.plan.monthly` | Monthly | Aylıq | 月額 | Plan option, max 20 | Fine | GL G72 | 3 |
| 163 | `paywall.plan.familyMonthly` | Family monthly | Ailə tarifi · aylıq | ファミリー・月額 | Plan option, max 20 | Same pattern as batch 1 row 140 | GL G71 | 3 |
| 164 | `paywall.plan.perYear` | {price} a year | İldə {price} | 年額{price} | First line of the yearly card (the billed amount) | Fine | LIC | 2 |
| 165 | `paywall.plan.perMonthPrice` | {price} a month | Ayda {price} | 月額{price} | Monthly card (the billed amount) | JA: 月額 = billed monthly; batch 1 row 139 uses 「月あたり」 for the yearly price shown per month. Different on purpose | LIC | 2 |
| 166 | `paywall.plan.saves` | Saves {amount} a year | İldə {amount} qənaət | 1年で{amount}安くなります | Second line of the yearly card | A true calculation, allowed. JA avoids 「お得」 (sounds like a sale). Calm enough? | — | 1 |
| 167 | `paywall.plan.yourPlan` | Your plan | Cari tarifiniz | 現在のプラン | Label on the current plan in "Change plan" | Fine | GL G72 | 3 |
| 168 | `paywall.close` | Close | Bağlayın | 閉じる | Screen reader label of ✕ | Fine | A11Y | 3 |
| 169 | `paywall.subscribe` | Subscribe | Abunə olun | 申し込む | Primary button when no free month applies, max 24 | **New term G79.** Must read as a payment action. JA: 「申し込む」 or 「購入する」? Japanese counsel to confirm for 特商法 | GL G79, LEGAL | 1 |
| 170 | `paywall.summary.trialYearly` | Free for 1 month, then {price} a year | 1 ay pulsuz, sonra ildə {price} | 1か月無料、その後は年額{price} | Line under the button (yearly selected), wrap at 200% | Spec has one key with "a {period}"; that can't work in AZ or JA, so it's split into rows 170-173 (10.1). Clear when the money starts? | LEGAL | 1 |
| 171 | `paywall.summary.trialMonthly` | Free for 1 month, then {price} a month | 1 ay pulsuz, sonra ayda {price} | 1か月無料、その後は月額{price} | As row 170, monthly | As row 170 | LEGAL | 1 |
| 172 | `paywall.summary.paidYearly` | {price} a year, renews every year | İldə {price}, hər il yenilənir | 年額{price}・毎年自動更新 | Line under "Subscribe" | JA states 自動更新 (auto-renewal), as Japanese buyers expect | LEGAL | 1 |
| 173 | `paywall.summary.paidMonthly` | {price} a month, renews every month | Ayda {price}, hər ay yenilənir | 月額{price}・毎月自動更新 | As row 172 | Fine | LEGAL | 1 |
| 174 | `paywall.terms.trialYearly` | Your free month starts today. On {renewDate} you'll be charged {price}, and your plan renews every year until you cancel. We'll remind you 3 days before. Cancel any time in your {store} subscriptions. | Pulsuz ayınız bu gün başlayır. {renewDate} tarixində hesabınızdan {price} tutulacaq və tarifiniz siz ləğv edənə qədər hər il yenilənəcək. 3 gün əvvəl sizə xatırladacağıq. İstənilən vaxt {store} abunəliklərinizdə ləğv edə bilərsiniz. | 無料期間は今日から始まります。{renewDate}に{price}が請求され、解約するまで毎年自動で更新されます。更新の3日前にお知らせします。解約はいつでも{store}の設定からできます。 | Terms block, 15 pt, wrap. {store} = App Store or Google Play | AZ: suffixes go on "tarix" and "abunəlik", never on the placeholders. JA breaks only at 「。」「、」. Your test: **after reading it, can you say what you'll pay and when?** | LEGAL | 1 |
| 175 | `paywall.terms.trialMonthly` | Your free month starts today. On {renewDate} you'll be charged {price}, and your plan renews every month until you cancel. We'll remind you 3 days before. Cancel any time in your {store} subscriptions. | Pulsuz ayınız bu gün başlayır. {renewDate} tarixində hesabınızdan {price} tutulacaq və tarifiniz siz ləğv edənə qədər hər ay yenilənəcək. 3 gün əvvəl sizə xatırladacağıq. İstənilən vaxt {store} abunəliklərinizdə ləğv edə bilərsiniz. | 無料期間は今日から始まります。{renewDate}に{price}が請求され、解約するまで毎月自動で更新されます。更新の3日前にお知らせします。解約はいつでも{store}の設定からできます。 | As row 174, monthly | As row 174 | LEGAL | 1 |
| 176 | `paywall.terms.paidYearly` | You'll be charged {price} today. Your plan renews every year on this date until you cancel. Cancel any time in your {store} subscriptions. | Bu gün hesabınızdan {price} tutulacaq. Tarifiniz siz ləğv edənə qədər hər il bu tarixdə yenilənəcək. İstənilən vaxt {store} abunəliklərinizdə ləğv edə bilərsiniz. | 本日{price}が請求されます。解約するまで、毎年この日に自動で更新されます。解約はいつでも{store}の設定からできます。 | Terms block, no free month | Fine? | LEGAL | 1 |
| 177 | `paywall.terms.paidMonthly` | You'll be charged {price} today. Your plan renews every month on this date until you cancel. Cancel any time in your {store} subscriptions. | Bu gün hesabınızdan {price} tutulacaq. Tarifiniz siz ləğv edənə qədər hər ay bu tarixdə yenilənəcək. İstənilən vaxt {store} abunəliklərinizdə ləğv edə bilərsiniz. | 本日{price}が請求されます。解約するまで、毎月この日に自動で更新されます。解約はいつでも{store}の設定からできます。 | As row 176, monthly | Fine? | LEGAL | 1 |
| 178 | `paywall.terms.iosCancel` | To avoid the charge, cancel at least 24 hours before {renewDate}. | Ödəniş tutulmasın deyə, {renewDate} tarixindən ən azı 24 saat əvvəl ləğv edin. | 請求を避けるには、{renewDate}の24時間前までに解約してください。 | iPhone only, added to rows 174-177 | Clear? | LEGAL | 1 |
| 179 | `paywall.restore` | Restore purchases | Alışları bərpa edin | 購入を復元 | Link, 48 pt target | **New term G80.** JA is Apple's own wording. AZ avoids "satınalma" (Turkish-looking) | GL G80 | 2 |
| 180 | `paywall.termsOfUse` | Terms of use | İstifadə şərtləri | 利用規約 | Link | Fine | LEGAL | 3 |
| 181 | `paywall.privacy` | Privacy policy | Məxfilik siyasəti | プライバシーポリシー | Link | Fine | LEGAL | 3 |

### 6.2 Loading, errors, purchase and restore

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 182 | `paywall.loading` | Loading plans… | Tariflər yüklənir… | プランを読み込んでいます… | After 1 second of skeleton | Fine | — | 3 |
| 183 | `paywall.error.load` | Couldn't load plans. Check your connection and try again. | Tarifləri yükləmək mümkün olmadı. İnternet bağlantınızı yoxlayıb yenidən cəhd edin. | プランを読み込めませんでした。インターネット接続を確認して、もう一度お試しください。 | Error, wrap | Fine | — | 2 |
| 184 | `paywall.error.offline` | Plans need an internet connection. Everything else works offline. | Tarifləri görmək üçün internet lazımdır. Qalan hər şey internetsiz də işləyir. | プランの表示にはインターネット接続が必要です。そのほかの機能はオフラインでも使えます。 | Offline, wrap | Fine | — | 2 |
| 185 | `paywall.error.paymentFailed` | The payment didn't go through, and nothing was charged. Try again, or check your payment details in {store}. | Ödəniş alınmadı, heç bir məbləğ tutulmayıb. Yenidən cəhd edin və ya {store} hesabınızda ödəniş məlumatlarını yoxlayın. | お支払いが完了しなかったため、料金は請求されていません。もう一度お試しいただくか、{store}でお支払い情報をご確認ください。 | Error, wrap | Must not suggest the user did something wrong. OK? | — | 1 |
| 186 | `paywall.pending` | Waiting for the payment to be approved. Plus turns on as soon as it's done. You can keep using the app. | Ödənişin təsdiqini gözləyirik. Təsdiqlənən kimi Plus tarifi aktiv olacaq. Tətbiqdən istifadəyə davam edə bilərsiniz. | お支払いの承認を待っています。承認されると、すぐにPlusが使えるようになります。アプリはこのままお使いいただけます。 | Pending payment (Ask to Buy, Google pending), wrap | Fine | — | 2 |
| 187 | `paywall.success.title` | Plus is on | Plus tarifi aktivdir | Plusが有効になりました | Success screen title | Quiet, no celebration. OK? | GL G70 | 2 |
| 188 | `paywall.success.body` | Unlimited photo and voice logging from now on | Artıq şəkil və səs qeydləri limitsizdir | これから、写真と声の記録が回数無制限になります | Success line | Fine | GL G49 | 2 |
| 189 | `paywall.success.trialBody` | Your free month ends on {renewDate}. We'll remind you 3 days before. | Pulsuz ayınızın bitmə tarixi: {renewDate}. 3 gün əvvəl sizə xatırladacağıq. | 無料期間は{renewDate}に終了します。終了の3日前にお知らせします。 | Success line with the free month | AZ uses the batch 1 row 157 form (no suffix on the date) | GL G73 | 1 |
| 190 | `paywall.restore.checking` | Checking your purchases… | Alışlarınız yoxlanılır… | 購入履歴を確認しています… | Restore in progress | Fine | GL G80 | 3 |
| 191 | `paywall.restore.found` | Your Plus plan is back. | Plus tarifiniz bərpa olundu. | Plusが復元されました。 | Restore result | Fine | GL G70 | 2 |
| 192 | `paywall.restore.notFoundIos` | We didn't find a To-the-100 plan for this Apple ID. If you bought it with a different account, sign in to that account on this phone and try again. | Bu Apple ID üçün To-the-100 tarifi tapılmadı. Tarifi başqa hesabla almısınızsa, bu telefonda həmin hesaba daxil olub yenidən cəhd edin. | このApple IDでは、To-the-100のプランが見つかりませんでした。別のアカウントで購入した場合は、このスマートフォンでそのアカウントにサインインして、もう一度お試しください。 | Restore result, wrap. Spec had "{Apple ID / Google account}" in one key; split into rows 192-193 | Fine? | LIC | 2 |
| 193 | `paywall.restore.notFoundAndroid` | We didn't find a To-the-100 plan for this Google account. If you bought it with a different account, sign in to that account on this phone and try again. | Bu Google hesabı üçün To-the-100 tarifi tapılmadı. Tarifi başqa hesabla almısınızsa, bu telefonda həmin hesaba daxil olub yenidən cəhd edin. | このGoogleアカウントでは、To-the-100のプランが見つかりませんでした。別のアカウントで購入した場合は、このスマートフォンでそのアカウントにサインインして、もう一度お試しください。 | As row 192 | Fine? | LIC | 2 |
| 194 | `paywall.restore.signedInAs` | Signed in as {account} | Daxil olduğunuz hesab: {account} | サインイン中：{account} | Under the restore button | Fine | — | 3 |

### 6.3 Me → Plan and family

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 195 | `settings.plan.free` | Free | Pulsuz tarif | 無料プラン | Line under the user's name, max 30; also the table header (short form AZ "Pulsuz", JA 「無料」) | **New term G78.** Must not sound second-class. Fine? | GL G78 | 1 |
| 196 | `settings.plan.seePlans` | See plans | Tariflərə baxın | プランを見る | Primary on Free | Fine | GL G72 | 2 |
| 197 | `settings.plan.trialUntil` | Plus · free month until {date} | Plus · {date} tarixinədək pulsuz | Plus・{date}まで無料 | Under the name during the store trial, max 30 | AZ suffix on "tarix", not on the date | GL G73, LEN | 2 |
| 198 | `settings.plan.renews` | Plus · renews {date} | Plus · yenilənmə tarixi: {date} | Plus・{date}に更新 | Under the name, max 30 (inventory 350) | AZ 34 characters with a date: may wrap at 200% | LEN | 2 |
| 199 | `settings.plan.ends` | Plus · ends {date} | Plus · bitmə tarixi: {date} | Plus・{date}に終了 | Cancelled but still on | Fine | — | 2 |
| 200 | `settings.plan.wontRenew` | Your plan won't renew. Plus stays on until {date}. | Tarifiniz yenilənməyəcək. Plus tarifi {date} tarixinədək aktiv qalır. | プランは更新されません。{date}まではPlusを使えます。 | Plan screen, wrap | Fine | — | 2 |
| 201 | `settings.plan.paymentProblem` | Plus · payment problem | Plus · ödənişlə bağlı problem | Plus・お支払いの確認が必要です | Grace period, under the name | Must not blame the user. JA softened to "payment needs checking". AZ: is "problem" neutral enough? | — | 1 |
| 202 | `settings.plan.graceBody` | There's a problem with your payment. Plus stays on until {graceEnd} while {store} tries again. | Ödənişinizlə bağlı problem var. {store} yenidən cəhd edərkən Plus tarifi {graceEnd} tarixinədək aktiv qalır. | お支払いを確認できませんでした。{store}が再度お支払いを試みている間、{graceEnd}まではPlusを使えます。 | Plan screen and one sheet, wrap | Calm? | — | 1 |
| 203 | `settings.plan.updatePayment` | Update payment | Ödəniş məlumatlarını yeniləyin | お支払い情報を更新 | Primary, opens the store, max 24 | AZ 30 characters (+100%), wraps | LEN | 2 |
| 204 | `settings.plan.paused` | Plus is paused | Plus tarifi dayandırılıb | Plusは一時停止中です | Account hold (Google), under the name | Fine | — | 2 |
| 205 | `settings.plan.pausedBody` | Plus is paused because the payment didn't go through. Your score, check-ins and buddies work as usual. | Ödəniş alınmadığı üçün Plus tarifi dayandırılıb. Balınız, gündəlik qeydlər və sağlamlıq yoldaşlarınız əvvəlki kimi işləyir. | お支払いが完了しなかったため、Plusを一時停止しています。スコア、今日のチェック、仲間の機能はこれまでどおり使えます。 | Plan screen, wrap | Fine | GL G39, G64 | 2 |
| 206 | `settings.plan.endedLine` | Your Plus plan ended on {date}. | Plus tarifiniz başa çatıb. Bitmə tarixi: {date}. | Plusは{date}に終了しました。 | Small line on Free after expiry | AZ needs two sentences to keep the suffix off the date. Natural? | — | 2 |
| 207 | `settings.plan.familyCovered` | Plus · {name}'s family plan | Plus · ailə tarifi ({name}) | Plus・{name}さんのファミリープラン | Under the name (member) | AZ puts the name in brackets to avoid "{name}-ın" (G71). Natural enough? | NAME, GL G71 | 1 |
| 208 | `settings.plan.familyPaidBy` | Your plan is paid by {name}. Your health data stays private: they see only that you're on the plan. | Tarifinizi {name} ödəyir. Sağlamlıq məlumatlarınız başqalarına görünmür: o, yalnız tarifə daxil olduğunuzu görür. | このプランの料金は{name}さんが支払っています。健康データは共有されません。{name}さんに見えるのは、このプランに入っていることだけです。 | Plan screen (member), wrap | Important for trust (usability test: "Will your mother see your weight?"). Clear? | NAME, HW | 1 |
| 209 | `settings.plan.leaveFamily` | Leave the family plan | Ailə tarifindən çıxın | ファミリープランから抜ける | Link | Fine | GL G71 | 2 |
| 210 | `settings.plan.changePlan` | Change plan | Tarifi dəyişin | プランを変更 | Button | Fine | GL G72 | 3 |
| 211 | `settings.plan.manage` | Manage subscription | Abunəliyi idarə edin | サブスクリプションを管理 | Opens the store's subscription page, max 24 | **New term G81.** AZ "abunəlik" (the store's word), not "tarif". JA: Apple says 「サブスクリプション」, Google Play says 「定期購入」; one word for both is fine? | GL G81 | 1 |
| 212 | `settings.plan.pendingLine` | Plus · waiting for payment | Plus · ödəniş gözlənilir | Plus・お支払いの承認待ち | Under the name while a payment is pending | Fine | — | 3 |

### 6.4 Family plan

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 213 | `family.plan.invite` | Invite your family | Ailənizi dəvət edin | 家族を招待する | Primary after buying the family plan | Fine | — | 2 |
| 214 | `family.plan.later` | Later | Sonra | あとで | Secondary | Fine | — | 3 |
| 215 | `family.plan.coversThem` | Your family plan covers them | Ailə tarifiniz onları da əhatə edir | ファミリープランの対象に含める | Switch on the invite screen | JA as a switch label (an action), not a sentence. OK? | GL G71 | 2 |
| 216 | `family.plan.coveredBy` | Covered by your plan: {names} | Tarifinizə daxildir: {names} | プランの対象：{names} | Family tab, names only | JA: each name in {names} needs 「さん」 (Sulaman, 10.1) | NAME | 2 |
| 217 | `family.plan.full` | Your family plan is full ({count} of {total}). You can still invite buddies. | Ailə tarifinizdə boş yer qalmayıb ({count}/{total}). Sağlamlıq yoldaşlarını yenə də dəvət edə bilərsiniz. | ファミリープランの枠がいっぱいです（{total}人中{count}人）。仲間の招待は引き続きできます。 | Invite screen, wrap | Fine | GL G64 | 2 |
| 218 | `family.plan.leftLine` | You're on Free now. Your data is all still here. | İndi Pulsuz tarifdəsiniz. Bütün məlumatlarınız yerindədir. | 現在は無料プランです。データはすべてそのまま残っています。 | One line in Me after leaving | Calm? | GL G78 | 2 |
| 219 | `family.plan.alreadyPlus` | You already have Plus. To avoid paying twice, cancel your own plan in {store} after joining. | Sizdə artıq Plus tarifi var. İki dəfə ödəməmək üçün qoşulduqdan sonra öz tarifinizi {store} hesabınızda ləğv edin. | すでにPlusをお使いです。二重にお支払いにならないよう、参加したあとに{store}でご自身のプランを解約してください。 | Invite screen, wrap | Fine | — | 2 |

### 6.5 Free month ended and the AI limit sheet

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 220 | `paywall.ended.title` | Your free month has ended | Pulsuz ayınız başa çatdı | 無料期間が終了しました | Sheet once (user cancelled during the trial) | Fine | GL G73 | 2 |
| 221 | `paywall.ended.body` | You're on Free now. Your score, check-ins and buddies work as before, with {count} photo or voice logs a day. | İndi Pulsuz tarifdəsiniz. Balınız, gündəlik qeydlər və sağlamlıq yoldaşlarınız əvvəlki kimi işləyir. Gündə {count} şəkil və ya səs qeydi edə bilərsiniz. | 現在は無料プランです。スコア、今日のチェック、仲間の機能はこれまでどおり使えます。写真か声での記録は1日{count}回までです。 | Sheet body, wrap. "3" in the spec becomes `{count}` | AZ split into two sentences (the "with…" ending doesn't carry over) | GL G78, G49 | 2 |
| 222 | `checkIn.snap.limitTrialLine` | Plus is free for your first month. | Plus tarifi ilk ay pulsuzdur. | Plusは最初の1か月無料です。 | Extra line on the AI limit sheet (trial-eligible users) | Must not feel like a sales push after the limit message (batch 1 row 118) | GL G70, G73 | 1 |

---

## 7. Proposals: permission screens

**Not in the app yet.** Tone: plain, short, reassuring. Rule 5 of [permissions](../design/permissions.md#1-rules-for-every-permission): never name the system's buttons, because the system screen may be in another language.

**Settings paths (my decision, for you to confirm):**
- **Android** has Azerbaijani, so AZ paths use the Azerbaijani system names (Ayarlar → Tətbiqlər → İcazələr). Sulaman or Malik to check on a Samsung and a Pixel set to Azerbaijani.
- **iPhone** has no Azerbaijani, so AZ paths keep the English names, with the Azerbaijani meaning in brackets. Tell us if Russian names would help more.
- **Japanese** uses the Japanese system names (**verify** on current iOS and Android).

### 7.1 Health primer (later entry points)

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 223 | `permissions.health.titleApple` | Bring in your data from Apple Health | Apple Health məlumatlarınızı qoşun | ヘルスケアのデータを取り込む | Sheet title (iPhone), max 40 | AZ avoids a literal "gətirin" (bring), which sounds physical | LIC, GL G86 | 1 |
| 224 | `permissions.health.titleHealthConnect` | Bring in your data from Health Connect | Health Connect məlumatlarınızı qoşun | ヘルスコネクトのデータを取り込む | Sheet title (Android) | As row 223 | LIC, GL G87 | 1 |
| 225 | `permissions.health.readIntro` | We read these to build your score: | Balınızı hesablamaq üçün bunları oxuyuruq: | スコアの計算のため、次のデータを読み取ります： | Above the list | Fine | — | 2 |
| 226 | `permissions.health.item.steps` | Steps and workouts | Addımlar və məşqlər | 歩数とワークアウト | List item | JA uses Apple's words | LIC | 2 |
| 227 | `permissions.health.item.sleep` | Sleep | Yuxu | 睡眠 | List item | Fine | — | 3 |
| 228 | `permissions.health.item.weightHeight` | Weight and height | Çəki və boy | 体重と身長 | List item | Fine | HW | 3 |
| 229 | `permissions.health.item.bloodPressure` | Blood pressure | Qan təzyiqi | 血圧 | List item | Fine | HW, GL G59 | 3 |
| 230 | `permissions.health.item.mindful` | Mindful minutes | Meditasiya dəqiqələri | マインドフルネス | List item | AZ: "Meditasiya" is clearer than a calque of "mindful"; is it too narrow (Apple counts breathing too)? JA: Apple's name **(verify)** | LIC | 2 |
| 231 | `permissions.health.item.vo2` | Fitness level (VO2 max) | Dözümlülük səviyyəsi (VO2 max) | 心肺機能（VO2 Max） | List item | AZ reuses the G12 root "dözümlülük". JA: Apple's name **(verify)** | LIC, GL G12 | 2 |
| 232 | `permissions.health.item.stateOfMind` | State of Mind | Əhval qeydləri (State of Mind) | 心の状態 | List item (iOS 17+) | **Must not sound like a mental-health check.** AZ "Əhval qeydləri" = "mood entries" (what it is), with Apple's English name in brackets. JA is Apple's name **(verify)** | HW, LIC | 1 |
| 233 | `permissions.health.item.whereAvailable` | where your phone has them | (telefonunuzda varsa) | （端末に記録がある場合） | After the last items | Fine | — | 3 |
| 234 | `permissions.health.readOnlyApple` | We only read. We never change anything in Apple Health. | Biz yalnız oxuyuruq. Apple Health tətbiqində heç nəyi dəyişmirik. | 読み取るだけです。ヘルスケアのデータを変更することはありません。 | Point | Fine | LIC | 2 |
| 235 | `permissions.health.readOnlyHealthConnect` | We only read. We never change anything in Health Connect. | Biz yalnız oxuyuruq. Health Connect tətbiqində heç nəyi dəyişmirik. | 読み取るだけです。ヘルスコネクトのデータを変更することはありません。 | Point | Fine | LIC | 2 |
| 236 | `permissions.health.rawStays` | Detailed records stay on your phone. Only daily totals are saved to your account. | Ətraflı qeydlər telefonunuzda qalır. Hesabınızda yalnız günlük cəmlər saxlanılır. | 詳しい記録はスマートフォンに残り、アカウントには1日ごとの合計だけが保存されます。 | Point, wrap | EN changed from "Raw data" (hard to translate) to the rationale screen's "detailed records"; Halimat to confirm | LEGAL | 1 |
| 237 | `permissions.health.chooseNext` | On the next screen, you can choose each item. | Növbəti ekranda hər birini ayrıca seçə bilərsiniz. | 次の画面で、項目ごとに選べます。 | Last line before "Continue" | Fine | — | 2 |

### 7.2 Apple Health: no data and turning it on later

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 238 | `permissions.apple.noStepsYet` | No steps from Apple Health yet. Check that To-the-100 can read Steps. | Apple Health tətbiqindən hələ addım məlumatı gəlməyib. To-the-100 tətbiqinin addımları oxumağa icazəsi olduğunu yoxlayın. | ヘルスケアからまだ歩数が届いていません。To-the-100が「歩数」を読み取れるか確認してください。 | Areas to add item, wrap | AZ 117 characters; wraps to 3-4 lines. OK for a list item? | LIC, LEN | 2 |
| 239 | `permissions.apple.helpTitle` | Turn on Apple Health access | Apple Health icazələrini açın | ヘルスケアへのアクセスをオンにする | Help screen title | Fine | LIC | 2 |
| 240 | `permissions.apple.helpStep1` | Open the Health app. | Health tətbiqini açın (ağ fonda qırmızı ürək nişanı). | 「ヘルスケア」アプリを開きます。 | Step 1 | AZ describes the icon, because the app's name depends on the phone language (Health, Здоровье). Helpful or cluttered? | LIC | 1 |
| 241 | `permissions.apple.helpStep2` | Tap your picture or initials at the top. | Yuxarıdakı şəklinizə və ya adınızın baş hərflərinə toxunun. | 上にある自分の写真またはイニシャルをタップします。 | Step 2 | Fine | — | 2 |
| 242 | `permissions.apple.helpStep3` | Tap Apps, then To-the-100. | “Apps” (Tətbiqlər) bölməsinə, sonra To-the-100 tətbiqinə toxunun. | 「App」、「To-the-100」の順にタップします。 | Step 3 **(verify the menu name on iOS 18 and 26)** | AZ keeps the English menu name (iPhone has no Azerbaijani) | LIC | 1 |
| 243 | `permissions.apple.helpStep4` | Turn on the items you want to share. | Paylaşmaq istədiyiniz məlumatları aktiv edin. | 共有したい項目をオンにします。 | Step 4 | Fine | — | 2 |
| 244 | `permissions.apple.openHealthApp` | Open Health app | Health tətbiqini açın | ヘルスケアを開く | Secondary button (only if allowed) | Fine | LIC | 3 |

### 7.3 Health Connect states

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 245 | `permissions.hc.needsUpdate` | Health Connect needs an update before it can share your steps. | Addımlarınızı paylaşmaq üçün Health Connect tətbiqini yeniləmək lazımdır. | 歩数を共有するには、ヘルスコネクトのアップデートが必要です。 | State, wrap | Fine | LIC | 2 |
| 246 | `permissions.hc.updateButton` | Update Health Connect | Health Connect tətbiqini yeniləyin | ヘルスコネクトをアップデート | Primary, max 24 | AZ 34 characters, wraps | LIC, LEN | 2 |
| 247 | `permissions.hc.unsupported` | This phone doesn't work with Health Connect. You can add your steps and sleep by hand. | Bu telefon Health Connect ilə işləmir. Addımlarınızı və yuxunuzu özünüz əlavə edə bilərsiniz. | このスマートフォンはヘルスコネクトに対応していません。歩数や睡眠は、ご自分で記録できます。 | State (e.g. Huawei), wrap | Same idea as row 74; Halimat to pick one sentence | LIC | 2 |
| 248 | `permissions.hc.bringingIn` | Bringing in your last {days} days… | Son {days} günün məlumatları əlavə olunur… | 過去{days}日分のデータを取り込んでいます… | Progress text | "30" in the spec becomes `{days}` | — | 2 |
| 249 | `permissions.hc.cancelledTwiceTitle` | Turn on access in Health Connect | Health Connect tətbiqində icazəni açın | ヘルスコネクトでアクセスをオンにする | Title after 2 cancels | **Replaced by [batch 20](native-review-batch-20.md) row 6 (23 Dec): don't review here** | LIC | — |
| 250 | `permissions.hc.cancelledTwiceBody` | To bring in your steps and sleep, open Health Connect and allow To-the-100. | Addımlarınızın və yuxunuzun əlavə olunması üçün Health Connect tətbiqini açın və To-the-100 tətbiqinə icazə verin. | 歩数と睡眠を取り込むには、ヘルスコネクトを開いて、To-the-100を許可してください。 | Body, wrap | **Replaced by [batch 20](native-review-batch-20.md) row 7 (23 Dec): don't review here** | LIC | — |
| 251 | `permissions.hc.open` | Open Health Connect | Health Connect tətbiqini açın | ヘルスコネクトを開く | Primary, max 24 | **Replaced by [batch 20](native-review-batch-20.md) row 8 (23 Dec): don't review here** | LIC, LEN | — |
| 252 | `permissions.hc.addByHand` | Add things by hand | Özünüz əlavə edin | 自分で記録する | Secondary | Fine | — | 2 |
| 253 | `permissions.hc.removedRow` | Steps · Off in Health Connect | Addımlar · Health Connect tətbiqində bağlıdır | 歩数・ヘルスコネクトでオフ | Row in Me → Connected data | AZ 44 characters (+52%) | LIC, LEN | 2 |
| 254 | `permissions.hc.noData` | No steps in Health Connect yet. Many phones need an app such as Samsung Health or Google Fit to record steps. | Health Connect tətbiqində hələ addım məlumatı yoxdur. Bir çox telefonda addımları qeyd etmək üçün Samsung Health və ya Google Fit kimi tətbiq lazımdır. | ヘルスコネクトにまだ歩数の記録がありません。多くのスマートフォンでは、歩数の記録にSamsung HealthやGoogle Fitなどのアプリが必要です。 | Areas to add item, wrap | Fine | LIC | 2 |

### 7.4 Health Connect rationale screen ("How To-the-100 uses your health data")

Opens from Health Connect's "Read privacy policy" link, even when our app isn't running. It's in the phone's language if the user hasn't chosen one in the app, so **an Azerbaijani user with a Russian phone will see English here** until they open the app once. Legal and Dr. Fatima check this text against the privacy policy and the Play declarations; it must match them word for word.

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 255 | `permissions.rationale.back` | Back to Health Connect | Health Connect tətbiqinə qayıdın | ヘルスコネクトに戻る | Back arrow label | Fine | LIC, A11Y | 3 |
| 256 | `permissions.rationale.title` | How To-the-100 uses your health data | To-the-100 sağlamlıq məlumatlarınızdan necə istifadə edir | To-the-100による健康データの使い方 | Title, wrap | AZ: the brand stands at the start with no suffix | GL G01, LEGAL | 1 |
| 257 | `permissions.rationale.whatHeading` | What we read and why | Nəyi oxuyuruq və nə üçün | 読み取るデータとその理由 | Heading | Fine | LEGAL | 2 |
| 258 | `permissions.rationale.steps` | Steps, exercise and active minutes: for your Activity and Fitness and strength areas | Addımlar, məşqlər və aktiv dəqiqələr: «Hərəkət» və «Dözümlülük və güc» sahələri üçün | 歩数、エクササイズ、アクティブな時間：「活動量」と「体力と筋力」の項目に使います | Row | Area names in quotes: "Hərəkət və Dözümlülük və güc" without them is hard to parse (EN too: Halimat). JA type names must match Health Connect's **(verify)** | LEGAL, GL G09, G12 | 1 |
| 259 | `permissions.rationale.sleep` | Sleep: for your Sleep area | Yuxu: «Yuxu» sahəsi üçün | 睡眠：「睡眠」の項目に使います | Row | Fine | LEGAL | 2 |
| 260 | `permissions.rationale.weight` | Weight and height: for your Body area | Çəki və boy: «Bədən» sahəsi üçün | 体重と身長：「体格」の項目に使います | Row | Fine | HW, LEGAL, GL G17 | 2 |
| 261 | `permissions.rationale.bloodPressure` | Blood pressure: to show that you've measured it recently. We never say whether a reading is high or low. | Qan təzyiqi: bu yaxınlarda ölçdüyünüzü göstərmək üçün. Ölçmənin yüksək və ya aşağı olduğunu heç vaxt demirik. | 血圧：最近測ったかどうかを表示するために使います。数値が高いか低いかを判断することはありません。 | Row, wrap | **Contains flagged words** (yüksək, aşağı, 高い, 低い), on purpose and only in a "we never" sentence. Dr. Fatima to approve; the forbidden-words scan will flag it. AZ "bu yaxınlarda" (recently) shouldn't be confused with "Yaxınlar" (the tab) | HW, LEGAL | 1 |
| 262 | `permissions.rationale.mindful` | Mindfulness sessions: for your Mood area | Meditasiya seansları: «Əhval» sahəsi üçün | マインドフルネス：「気分」の項目に使います | Row (only if requested) | Same AZ word as row 230 | HW, LEGAL | 2 |
| 263 | `permissions.rationale.vo2` | VO2 max: for your Fitness and strength area, where your phone records it | VO2 max: telefonunuz qeyd edirsə, «Dözümlülük və güc» sahəsi üçün | VO2 Max（最大酸素摂取量）：端末に記録がある場合、「体力と筋力」の項目に使います | Row | Fine | LEGAL | 2 |
| 264 | `permissions.rationale.neverHeading` | What we never do | Heç vaxt etmədiklərimiz | 行わないこと | Heading | Fine | LEGAL | 2 |
| 265 | `permissions.rationale.neverBody` | We never sell your health data. We never use it for ads. We never write anything to Health Connect. | Sağlamlıq məlumatlarınızı heç vaxt satmırıq. Onlardan heç vaxt reklam üçün istifadə etmirik. Health Connect tətbiqinə heç nə yazmırıq. | 健康データを販売することはありません。広告に使うこともありません。ヘルスコネクトにデータを書き込むこともありません。 | Body, wrap | Fine | LEGAL | 1 |
| 266 | `permissions.rationale.whereHeading` | Where it's kept | Harada saxlanılır | 保存場所 | Heading | Fine | LEGAL | 3 |
| 267 | `permissions.rationale.whereBody` | The detailed records stay on your phone. Only daily totals are saved to your account, encrypted. | Ətraflı qeydlər telefonunuzda qalır. Hesabınızda yalnız günlük cəmlər şifrələnmiş şəkildə saxlanılır. | 詳しい記録はスマートフォンに残ります。アカウントには、1日ごとの合計だけが暗号化して保存されます。 | Body, wrap. Region sentence waits for the hosting decision | Fine | LEGAL | 1 |
| 268 | `permissions.rationale.howLongHeading` | How long | Nə qədər müddətə | 保存期間 | Heading | Fine | LEGAL | 3 |
| 269 | `permissions.rationale.howLongBody` | We keep daily totals while you have an account. Delete your account in Me and everything is deleted within 30 days. | Hesabınız olduğu müddətcə günlük cəmləri saxlayırıq. Hesabınızı Profil bölməsində silsəniz, hər şey 30 gün ərzində silinir. | アカウントがある間は、1日ごとの合計を保存します。マイページでアカウントを削除すると、30日以内にすべて削除されます。 | Body, wrap | Fine | LEGAL, GL G38 | 1 |
| 270 | `permissions.rationale.stopHeading` | How to stop | Necə dayandırmaq olar | やめたいとき | Heading | Fine | LEGAL | 3 |
| 271 | `permissions.rationale.stopBody` | You can turn off any item here in Health Connect at any time, or in To-the-100 under Me → Connected data. | İstənilən vaxt istənilən məlumatı burada, Health Connect tətbiqində, və ya To-the-100 tətbiqində Profil → Qoşulmuş məlumatlar bölməsində söndürə bilərsiniz. | どの項目も、ここヘルスコネクトでいつでもオフにできます。To-the-100のマイページ →「連携中のデータ」からもオフにできます。 | Body, wrap | "Connected data" is new glossary term G88 | LEGAL, GL G38, G88 | 2 |
| 272 | `permissions.rationale.policyLink` | Full privacy policy | Tam məxfilik siyasəti | プライバシーポリシー全文 | Link (opens the browser) | Fine | LEGAL | 3 |

### 7.5 Camera and microphone

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 273 | `aiConsent.agree` | Agree and continue | Razıyam, davam edin | 同意して続ける | AI consent button; goes straight to the camera or microphone prompt | Fine | LEGAL | 1 |
| 274 | `permissions.camera.titleMeal` | Take a photo of your meal | Yeməyinizin şəklini çəkin | 食事の写真を撮る | Primer title, max 30 | Fine | — | 2 |
| 275 | `permissions.camera.titleLab` | Take a photo of your lab report | Analiz cavabınızın şəklini çəkin | 検査結果の用紙を撮る | Primer title for lab import | JA 「検査結果」 is banned only as the Health numbers label (G13); here it names the paper, with 「用紙」 to make that clear. AZ: is "analiz cavabı" what people call the printout? | HW | 1 |
| 276 | `permissions.camera.body1` | To-the-100 uses your camera only when you take a photo. | To-the-100 tətbiqi kameradan yalnız siz şəkil çəkəndə istifadə edir. | To-the-100がカメラを使うのは、写真を撮るときだけです。 | Primer point | Fine | — | 2 |
| 277 | `permissions.camera.body2` | The photo is read by AI, then deleted. Only the foods you check are saved. | Şəkli süni intellekt oxuyur, sonra şəkil silinir. Yalnız təsdiqlədiyiniz yeməklər saxlanılır. | 写真はAIが読み取ったあとに削除されます。保存されるのは、確認した食べ物だけです。 | Primer point, wrap | For the lab variant "foods" is wrong; Halimat to add a lab line (10.2) | GL G48 | 2 |
| 278 | `permissions.camera.offTitle` | The camera is off for To-the-100 | To-the-100 üçün kamera bağlıdır | カメラへのアクセスがオフです | Sheet title | Fine | — | 2 |
| 279 | `permissions.camera.offBody` | You can choose a photo from your gallery or choose the foods instead. To use the camera, turn it on in your phone's settings. | Əvəzində qalereyadan şəkil və ya yeməkləri özünüz seçə bilərsiniz. Kameradan istifadə etmək üçün onu telefonun ayarlarında açın. | 代わりに、アルバムから写真を選ぶか、食べ物を選んで記録できます。カメラを使うには、スマートフォンの設定でオンにしてください。 | Sheet body, wrap | JA 「アルバム」 is neutral between iPhone 「写真」 and Android 「ギャラリー」 | — | 2 |
| 280 | `permissions.camera.chooseFromGallery` | Choose from gallery | Qalereyadan seçin | アルバムから選ぶ | Secondary button | Fine (if already in the check-in strings, same text) | — | 2 |
| 281 | `permissions.camera.pathIos` | Settings → To-the-100 → Camera | Settings (Ayarlar) → To-the-100 → Camera (Kamera) | 設定 → To-the-100 → カメラ | Under "Open settings"; arrows read as "then" | See the settings-path note above | LIC | 1 |
| 282 | `permissions.camera.pathAndroid` | Settings → Apps → To-the-100 → Permissions → Camera | Ayarlar → Tətbiqlər → To-the-100 → İcazələr → Kamera | 設定 → アプリ → To-the-100 → 権限 → カメラ | As row 281 **(verify per brand)** | Fine | LIC | 1 |
| 283 | `permissions.mic.title` | Say what you ate, drank or did | Nə yediyinizi, içdiyinizi və ya etdiyinizi deyin | 食べたもの、飲んだもの、したことを話す | Primer title | Fine | — | 2 |
| 284 | `permissions.mic.body1` | To-the-100 listens only while the microphone button is on. | To-the-100 tətbiqi yalnız mikrofon düyməsi aktiv olanda dinləyir. | To-the-100が音声を聞き取るのは、マイクボタンがオンのときだけです。 | Primer point | Fine | — | 2 |
| 285 | `permissions.mic.body2` | The recording is turned into text, then deleted. We use your words only, never the sound of your voice. | Səs yazısı mətnə çevrilir, sonra silinir. Yalnız dediyiniz sözlərdən istifadə edirik, səsinizdən heç vaxt. | 録音は文字に変換したあとに削除されます。使うのは話した言葉だけで、声そのものは使いません。 | Primer point, wrap | Compliance 2.2 rule 5 (content, never tone). Clear that we don't analyse the voice? | HW, LEGAL | 1 |
| 286 | `permissions.mic.offTitle` | The microphone is off for To-the-100 | To-the-100 üçün mikrofon bağlıdır | マイクへのアクセスがオフです | Sheet title | Fine | — | 2 |
| 287 | `permissions.mic.offBody` | You can type it or choose the foods instead. To speak, turn on the microphone in your phone's settings. | Əvəzində yaza və ya yeməkləri seçə bilərsiniz. Danışmaq üçün telefonun ayarlarında mikrofonu açın. | 代わりに、文字で入力するか、食べ物を選んで記録できます。話して記録するには、スマートフォンの設定でマイクをオンにしてください。 | Sheet body, wrap | Fine | — | 2 |
| 288 | `permissions.mic.typeIt` | Type it | Yazın | 文字で入力 | Primary | Fine | — | 3 |
| 289 | `permissions.mic.pathIos` | Settings → To-the-100 → Microphone | Settings (Ayarlar) → To-the-100 → Microphone (Mikrofon) | 設定 → To-the-100 → マイク | As row 281 | Fine | LIC | 2 |
| 290 | `permissions.mic.pathAndroid` | Settings → Apps → To-the-100 → Permissions → Microphone | Ayarlar → Tətbiqlər → To-the-100 → İcazələr → Mikrofon | 設定 → アプリ → To-the-100 → 権限 → マイク | As row 282 | Fine | LIC | 2 |

### 7.6 Notifications

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 291 | `permissions.notifications.card` | Turn on reminders? | Xatırlatmalar açılsın? | お知らせをオンにしますか？ | Home card, once after day 7 | JA 「お知らせ」 matches row 146 (not 「リマインダー」) | N | 1 |
| 292 | `permissions.turnOn` | Turn on | Açın | オンにする | Button (card, Me rows) | AZ: "Açın" or "Aktiv edin"? | — | 2 |
| 293 | `permissions.notifications.offInSettings` | Reminders are off in your phone's settings | Xatırlatmalar telefonun ayarlarında bağlıdır | お知らせはスマートフォンの設定でオフになっています | Sheet title and line in Me | Fine | N | 2 |
| 294 | `permissions.notifications.pathIos` | Settings → To-the-100 → Notifications | Settings (Ayarlar) → To-the-100 → Notifications (Bildirişlər) | 設定 → To-the-100 → 通知 | Path in words | As row 281 | LIC | 2 |
| 295 | `permissions.notifications.pathAndroid` | Settings → Apps → To-the-100 → Notifications | Ayarlar → Tətbiqlər → To-the-100 → Bildirişlər | 設定 → アプリ → To-the-100 → 通知 | Path in words | As row 282 | LIC | 2 |

### 7.7 Me: phone permissions and connected data

"Connected" and "Not connected" reuse the health data check words (batch 1 rows 23 and 25).

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 296 | `settings.phonePermissions` | Phone permissions | Telefon icazələri | スマートフォンのアクセス許可 | Row in Me → Privacy and data | Fine | — | 2 |
| 297 | `settings.connectedData` | Connected data | Qoşulmuş məlumatlar | 連携中のデータ | Row in Me | **New glossary term G88** (also in rows 271, 253) | GL G88 | 1 |
| 298 | `settings.permission.checkAccess` | Check access | İcazəni yoxlayın | アクセスを確認 | Status (Apple Health, asked but no data) | Fine | — | 2 |
| 299 | `settings.permission.on` | On | Açıq | オン | Status word | AZ: "Açıq" / "Bağlı" or "Aktiv" / "Deaktiv" (what Android shows in Azerbaijani)? | — | 2 |
| 300 | `settings.permission.someOn` | Some items on | Bəziləri açıqdır | 一部オン | Status (Health Connect) | Fine | — | 2 |
| 301 | `settings.permission.off` | Off | Bağlı | オフ | Status word | As row 299 | — | 2 |
| 302 | `settings.permission.notInstalled` | Not installed | Quraşdırılmayıb | 未インストール | Status | Fine | — | 3 |
| 303 | `settings.permission.notAskedYet` | Not asked yet | Hələ soruşulmayıb | まだ設定していません | Status (no button) | JA: 「まだ確認していません」 could read as "we haven't checked". 「まだ設定していません」 = not set yet. Better? | — | 2 |
| 304 | `settings.permission.connect` | Connect | Qoşun | 連携する | Button | Fine | — | 3 |
| 305 | `settings.permission.check` | Check | Yoxlayın | 確認する | Button | Fine | — | 3 |
| 306 | `settings.permission.manageHealthConnect` | Manage in Health Connect | Health Connect tətbiqində idarə edin | ヘルスコネクトで管理 | Button | AZ 36 characters, wraps | LIC, LEN | 2 |
| 307 | `settings.permission.install` | Install | Quraşdırın | インストール | Button | Fine | — | 3 |

### 7.8 iPhone permission prompt text (`InfoPlist.strings`)

Shown inside Apple's own system prompt. **Verify:** whether iOS shows our Azerbaijani text at all, given that iOS doesn't offer Azerbaijani as a system language (Sulaman to test with the app language set to Azerbaijani).

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 308 | `NSHealthShareUsageDescription` | To-the-100 reads the items you choose, such as steps and sleep, to build your score. Detailed records stay on your phone. | To-the-100 tətbiqi balınızı hesablamaq üçün seçdiyiniz məlumatları, məsələn, addımları və yuxunu oxuyur. Ətraflı qeydlər telefonunuzda qalır. | To-the-100は、スコアの計算のために、歩数や睡眠など、選んだ項目を読み取ります。詳しい記録はスマートフォンに残ります。 | System prompt, wrap | App Review reads this; must say what and why | LIC, LEGAL | 1 |
| 309 | `NSCameraUsageDescription` | To-the-100 uses the camera when you take a photo of a meal or a lab report. Photos are deleted after they're read. | To-the-100 tətbiqi siz yeməyin və ya analiz cavabının şəklini çəkəndə kameradan istifadə edir. Şəkillər oxunduqdan sonra silinir. | To-the-100は、食事や検査結果の用紙の写真を撮るときにカメラを使います。写真は読み取ったあとに削除されます。 | System prompt | Fine | LIC, LEGAL | 1 |
| 310 | `NSMicrophoneUsageDescription` | To-the-100 uses the microphone while you say what you ate, drank or did. Recordings are deleted after they're turned into text. | To-the-100 tətbiqi siz nə yediyinizi, içdiyinizi və ya etdiyinizi deyərkən mikrofondan istifadə edir. Səs yazıları mətnə çevrildikdən sonra silinir. | To-the-100は、食べたもの、飲んだもの、したことを話すときにマイクを使います。録音は文字に変換したあとに削除されます。 | System prompt | Fine | LIC, LEGAL | 1 |

---

## 8. New glossary terms G78-G83

Halimat added these six terms in English; I've filled in Azerbaijani and Japanese in the [glossary](../process/glossary.md). Please approve each **term** once (it changes everywhere). Row 311 is the only string not already listed above.

| ID | English | AZ | JA | Used in rows | Seima's note | Review |
|---|---|---|---|---|---|---|
| G78 | Free (plan name) | Pulsuz tarif (table header: Pulsuz) | 無料プラン (table header: 無料) | 155, 195, 218, 221 | AZ needs "tarif" because "Pulsuz" alone is an adjective ("free of charge"). Not second-class? | Normal |
| G79 | Subscribe | Abunə olun | 申し込む | 169 | Must read as paying. JA alternative 「購入する」; counsel decides for 特商法 | **High** |
| G80 | Restore purchases | Alışları bərpa edin | 購入を復元 | 179, 190 | JA is Apple's standard wording | Normal |
| G81 | Manage subscription | Abunəliyi idarə edin | サブスクリプションを管理 | 211 | **Decided:** AZ "abunəlik" = the store's subscription; "tarif" = our plan (G72) | Normal |
| G82 | Open settings | Ayarları açın | 設定を開く | 311 (and batch 1 row 14) | Same as the health data check button | Normal |
| G83 | Message someone you trust | Etibar etdiyiniz birinə yazın | 信頼できる人にメッセージを送る | 2 | Matches the Need help heading. **Dr. Fatima to check** | **High** |

| # | Key | English | AZ | JA | Context | Seima's review | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 311 | `permissions.openSettings` | Open settings | Ayarları açın | 設定を開く | Text link on the camera, microphone and notification sheets | AZ: "Ayarlar" or "Parametrlər" on your phone (batch 1 row 14)? | GL G82 | 2 |

**Count:** every number from 1 to 311 is one string (rows 58-61 share one table row because they are the four market versions of the consent checkbox). Rows 1 and 5-152 are in the app now; rows 2-4 and 153-311 are proposals.

---

## 9. Comment sheet

Copy this table (or use Kataoka's spreadsheet) and add one line per row you want to comment on. Rows you don't list count as `OK`. Same rules as [batch 1](native-review-batch-1.md#how-to-return-comments): `OK`, `→ new text` with a reason, or `?` with a question; English back-translation for every **HW** row.

| # | AZ native | AZ back-translation (HW rows) | JA native | JA back-translation (HW rows) |
|---|---|---|---|---|
| | | | | |

---

## 10. For the team

### 10.1 For Sulaman: locale-file fixes (`az.ts`, `ja.ts`; I haven't edited them)

**Text changes** (the AZ/JA columns above are the target text):
- **AZ, rule breaks (fix before testers see it):** rows 55 ("tövsiyə" is a Do-not-use word), 66, 67, 68, 69, 70 (suffixes on brand names), 119 (suffixes on placeholders), 88 (sen form), 76 and 82 ("hədəf" is reserved for focus), 123 and 124 ("Başlanğıc" is the level word), 35, 122 and 125 ("üzərindən" calque), 28 (drink size: "a glass of vodka").
- **AZ, wording:** rows 14, 25, 29, 32, 42, 50, 56, 63, 71, 73, 81, 89, 92, 100, 108, 111, 128, 131, 132, 136, 137, 138, 146.
- **JA, rule breaks:** rows 1 (Family tab 「家族」; also update the pinned value in `apps/mobile/src/components/PlaceholderScreen/PlaceholderScreen.test.tsx`), 76 and 82 (「目標」 is reserved for focus), 27, 28 and 29 (杯 instead of ドリンク, and drink sizes).
- **JA, wording:** rows 10, 30, 31, 35, 44, 45, 46-50 (all 〜たい), 54, 62, 64, 69, 70, 81, 94, 97, 109, 112, 116, 122, 126, 127, 128, 131, 132, 140.
- **EN and all languages:** rows 90 and 110 once Halimat and Dr. Fatima confirm the English (10.3).

**Key changes:**
1. `onboarding.progress`: add `onboarding.progressA11yLabel` for the screen reader: EN "Step {step} of {total}", AZ "Addım {step}, cəmi {total}", JA 「全{total}ステップ中{step}ステップ目」.
2. `onboarding.tobacco.howMany`: one key per product (cigarettes 本, others no counter), as the inventory already says.
3. `onboarding.rhythm.lockApp`: build the method list from the phone (no "Face ID" on Android).
4. Paywall: no "a {period}" or "{Apple ID / Google account}" inside a sentence. Use separate keys per period and per platform, as in rows 170-178 and 192-193.
5. `needHelp.messageBuddy` → `needHelp.messageTrusted` (row 2).
6. `family.plan.coveredBy`: JA adds 「さん」 to each name in the list, not just the last.

### 10.2 For Halimat: English
- `checkIn.drinks.helper` in `en.ts` lost the ml amounts; G52 and batch 1 row 112 have them (row 28).
- `onboarding.consent.tickBoxError` still says "connect Health" (row 73).
- `onboarding.profile.note` / `sexNotSayHint`: "targets" may read as goals; consider "to make your score fair for your age" (rows 76, 82).
- One sentence for "this phone can't use Health Connect" (rows 74 and 247).
- "Raw data" → "Detailed records" in the Health primer (row 236).
- Rationale row: put area names in quotes, "your 'Activity' and 'Fitness and strength' areas" (row 258).
- Camera primer for lab reports needs its own second line; "Only the foods you check are saved" doesn't fit (row 277).
- "Start free month" vs "Start your free month": pick one (row 4).
- "Covers up to 5 people, including you" needs a key; this file proposes `paywall.benefit.familyCovers` (row 154).

### 10.3 For Dr. Fatima: health wording
- **Rows 90 and 110 (most important).** The English and both translations of the tobacco and alcohol "Why we ask" texts say tobacco and alcohol are "linked to a longer, healthier life". My rewrite: "Being smoke-free is…" and "How much you drink is…".
- Row 28: AZ drink helper said "a glass of vodka" instead of a 30 ml rümkə.
- Row 108: should hookah count as smoking inside the home?
- Row 261: "we never say whether a reading is high or low" uses flagged words on purpose; please approve the exception.
- Rows 232, 285: State of Mind and voice wording (no mental-health or voice-analysis reading).
- Row 2 and row 3: Need help button and the pre-filled message.

### 10.4 Decisions needed
1. **G43 wording:** change the AZ reassurance line from "aşağı salmır" to "azaltmır" (row 131), shorter and without a flagged word. If yes, batch 1 row 129 and Home follow.
2. **G39 in JA:** allow 「毎日のチェック」 when talking about the schedule (row 140).
3. **AZ settings paths on iPhone:** English names with Azerbaijani in brackets (rows 281, 289, 294), or add Russian?
4. **JA Subscribe:** 「申し込む」 or 「購入する」 (G79), with Japanese counsel.

### 10.5 Strings that most need the native reviewer
1. Health wording: rows 90, 110, 28, 108, 261, 232 (with Dr. Fatima).
2. Money: rows 169-178 (terms and button), 201-202, 207-208 (with counsel for JA).
3. Need help: rows 2-3.
4. AZ placeholder grammar: rows 119, 122, 128, 174-178, 197-200, 206-207.
5. Words that sound like a calque or the wrong register: rows 39, 42, 50, 71, 81, 87, 92 (AZ); 45-50, 54, 81, 107 (JA).
6. Longest AZ labels at 200% text: rows 68, 155, 203, 238, 246, 251, 253, 306.
7. Permission screens on real phones (settings paths, Apple's and Google's Japanese names): rows 230-232, 240-242, 258, 281-282.

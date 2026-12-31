# To-the-100: native review, batch 3 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 1 |
| Owner | Seima (localisation). Health rows also go to Dr. Fatima; English questions to Halimat; locale-file fixes to Sulaman |
| Last updated | 30 November 2026 |
| Strings | **225** (226 until 26 Dec 2026: row 95 `snap.edit.back` is gone, the app has one Back text, `common.back`), all already in the app's locale files on `main` and marked NEEDS NATIVE REVIEW: Snap or say (`snap.*`, 128), AI messages (`ai.*`, 4), sign-in and the email code (`onboarding.signIn.*`, `onboarding.emailSignIn.*`, 14), four new Need help lines (`help.*`, 4) and Home (`home.*`, 75) |
| Status | Everything here is `seima-reviewed` at most. **Nothing is native-approved.** **Corrected 6 Dec 2026 (RF-48):** the proposed fixes were applied to `az.ts` and `ja.ts` after this batch was written (for example `snap.screen.intro`, `snap.title.meal`; found in the 5 Dec review, Seima S-07). So the "AZ now" / "JA now" columns are older than the app: reviewers read the app or the "Proposed fix" column. State per batch: [batch register](batch-register.md) |
| Related | [Batch 1](native-review-batch-1.md) (reviewer brief), [batch 2](native-review-batch-2.md), [glossary](../process/glossary.md), [string inventory](string-inventory.md), [snap-confirm](../design/snap-confirm.md), [need help 7.1](../design/need-help.md#71-final-wording-en-approved-az-and-ja-are-drafts-for-seima-and-the-native-reviewers), [compliance 2.3](../compliance/compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads) |

This is the third set of strings for our two native reviewers. It covers what Sulaman and Gunduz added since batch 2:
- **Snap or say**: the capture screen, reading, the confirm sheet, the item and drink editors, errors and the AI limit messages ([snap-confirm](../design/snap-confirm.md));
- **Sign-in** with Apple, Google or an emailed code (Gunduz, PR #57);
- **Need help**: four new lines (police button, "Open until", the いのちの電話 monthly line, "In many countries this is 112");
- **Home** with a score (today rows, score card, focus card, areas).

The Azerbaijani and Japanese drafts are Sulaman's and Gunduz's; the review and proposed fixes are from an AI language reviewer (Seima). **A native speaker has to check all of it before anything ships to users.**

---

## 0. Re-check against the files, 14 Dec 2026 (Seima): not ready to send yet

**Rows 20, 21 and 22 are replaced by [batch 33](native-review-batch-33.md) rows 3, 5 and 4, don't send them** (31 Dec 2026: new English, AZ and JA, without activity, other people or alcohol). Don't use their "Proposed fix" either: it has the old text.

I compared all 226 rows with `en.ts`, `az.ts`, `ja.ts` on `main` (after #171) and with the glossary (v1.10). **The English of 222 rows is unchanged** (two only switched to curly quotes, below), and most "Proposed fix" values are now the app text. Five things stop the batch going as it is:

1. **Row 36 `snap.audioDeleted` no longer exists.** No audio is kept or sent any more (RF-05, batch 11). Drop the row.
2. **Rows 211-213 (`home.focus.days`, `.startsToday`, `.reached`) changed on 1 Dec.** The English is now an ICU plural ("{done} of {target, plural, one {# day} other {# days}}"), AZ is "{target, plural, one {Gün: {done}/#} other {Günlər: {done}/#}}" (plus " · bu gün başlayır" / " · bu həftəlik tamamlandı"), JA "{target, plural, other {#日中{done}日}}" (plus 「・今日から」 / 「・今週は達成」). Batch 8 rows 37-40 already show them as context; the rows here need the new text.
3. **Proposed fixes not in the files**, so for these rows "AZ now" / "JA now" is still the app text and "Proposed fix" is still a proposal (the header's "the proposed fixes were applied" is true for the rest):
   - AZ rows **74** (`otherAlcohol` "Başqa içki", HW, G16), **122 and 125** (discard dialog, decision 13.4 item 4 not taken), **131** (`fairUseReached` "çox", HW), **150** (`openLongerOn10th` "onuncu günü", HW).
   - JA rows **34, 85, 86, 93, 100, 114** (「項目」 on the confirm sheet, decision 13.4 item 2 not taken), **64, 65** (milk and juice chips, waiting for Dr. Fatima and Halimat), **131** (`fairUseReached`), **150** (hard-coded いのちの電話 hours, HW: Dr. Fatima's most important point, 13.3).
4. **Glossary IDs clash.** Section 11 proposes G91 "item", G92 "Sign in" and G93 "Needs internet", but the glossary already uses G91-G96 for the AI reading consent (G92 is "lab report"). The Flags column cites G91-G93 in that proposed sense. When these terms go into the glossary they need new IDs (next free: G115-G117), and the Flags column here should follow.
5. **Two keys in this batch's areas are in no batch:** `snap.unavailable.line` (AZ "… hələ hazır deyil", the calque row 136 removed; JA 「この端末」, where the app says 「スマートフォン」) and `home.review.finish` (JA 「週のふりかえりを終える」 has the 「終える」 problem of row 160). Add them here or to the next batch.

Unchanged but worth knowing: rows 21 and 38 now use curly quotes in English (“…”); the AZ «…» and JA 「…」 are the same. AZ quote marks stay open (G109). `home.focus.change`, `.startsTomorrow` (batch 8) and `home.areas.quitPlanDay*` (batch 5) are covered elsewhere.

**To make it ready:** fix items 1, 2 and 4 in this file (Seima), decide 13.4 items 2 and 4 or leave them as proposals, and get Dr. Fatima's written check of the HW rows (21, 60, 64-65, 68-70, 74, 102, 106, 109, 131, 148-151, 177, 179, 223), since the register's rule says a batch with HW rows goes only after her check.

---

## 1. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users, register Siz and です/ます, glossary, the no-suffix rule for names, placeholders and brands, how to send comments back). New in this batch:

1. **It's all in the test build.** Read Snap or say and Home **on the phone**, at default text and at 200%. Rows marked **LEN** matter most there.
2. **The confirm sheet is where people check what the AI read.** The words must make clear the AI might be wrong and that it's fine to fix it. No praise or blame for food, no calories, no "bad" or "healthy".
3. **Drinks rows (section 5) are health wording.** "1 drink" means 10 g of alcohol (glossary G52). Check that nothing sounds like approval or a warning.
4. **Sign-in errors (section 8)** should never sound like the person did something wrong.
5. **Need help lines (section 9)** follow English approved by Dr. Fatima. Keep them calm and plain, and send an English back-translation of any change.

## 2. How to read the tables

- **AZ now / JA now** is the text in the app today.
- **Proposed fix** is the exact text I'd like Sulaman to put in, or "—" if I'd keep the current text. **Review the proposed text where there is one**, and the current text where there isn't.
- **Flags:** HW = health wording (Dr. Fatima), LEN = length risk, GL = glossary term, LIC = official platform or store name, A11Y = screen reader only (heard, not seen), PH = placeholder grammar.
- **Length:** characters, EN vs AZ (and JA where it matters). "max" is the limit from the [string inventory](string-inventory.md); "wrap" means body text that may wrap.
- **Pri:** 1 = check first, 2 = normal, 3 = quick check.

**Placeholder and brand check (AZ):** I found **no suffix on a placeholder or a brand name** in these drafts. Sulaman and Gunduz used the colon pattern ("Silindi: {name}"), "üçün" ("To-the-100 üçün") and "Plus tarifi" throughout. The only new placeholder suffix I propose follows glossary rule 2, where a noun after the placeholder takes the suffix ("{email} ünvanına", row 139).

---

## 3. Snap or say: start screen, camera and voice

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `snap.screen.title` | Snap or say a meal | Şəkil və ya səslə qeyd | 写真か声で記録 | Matches glossary | — | Screen title | 18 / 22 | GL G47 | 3 |
| 2 | `snap.screen.intro` | We'll pick out the foods. You check them. | Yeməkləri biz seçəcəyik. Siz yoxlayın. | 食べ物はAIが読み取ります。内容はご自身でご確認ください。 | **Fix AZ.** "seçəcəyik" (we'll choose) is the same verb as the user's own "Yeməkləri seçin" (choose foods by tap), so it sounds as if the app picks for you. "tanımaq" (recognise) says what the AI does. JA: fine | AZ → `Yeməkləri biz tanıyacağıq, siz isə yoxlayın.` | Line under the two big buttons | wrap | — | 1 |
| 3 | `snap.takePhoto` | Take a photo | Şəkil çəkin | 写真を撮る | Matches glossary | — | Large button, max 20 | 12 / 11 | GL G47 | 3 |
| 4 | `snap.sayIt` | Say it | Danışın | 声で入力 | Matches glossary | — | Large button, max 20 | 6 / 7 | GL G47 | 3 |
| 5 | `snap.chooseFoodsInstead` | Choose foods instead | Əvəzində yeməkləri seçin | 自分で食べ物を選ぶ | **Fix AZ.** "Əvəzində" at the start is a word-for-word "instead". "Özünüz" (yourself) is what people say, matches JA 「自分で」 and batch 1 row 118 | AZ → `Yeməkləri özünüz seçin` | Text button under the two big buttons | 20 / 22 | — | 2 |
| 6 | `snap.chooseFoods` | Choose foods | Yeməkləri seçin | 食べ物を選ぶ | Fine | — | Button (offline, errors), max 20 | 12 / 15 | — | 3 |
| 7 | `snap.gallery` | Choose a photo | Şəkil seçin | 写真を選ぶ | Fine | — | Photo alternative | 14 / 11 | — | 3 |
| 8 | `snap.close` | Close | Bağlayın | 閉じる | Fine | — | Close button label | short | — | 3 |
| 9 | `snap.checking` | One moment… | Bir az gözləyin… | お待ちください… | Fine | — | Brief wait before capture | short | — | 3 |
| 10 | `snap.offline.button` | Needs internet | İnternet lazımdır | インターネットが必要です | **Fix JA.** Need help already says 「インターネット接続が必要です」 for the same English (`help.chat.offline`). One wording everywhere; proposed glossary G93. Wraps to 2 lines on the big button at 200%, which is fine | JA → `インターネット接続が必要です` | On the dimmed photo and voice buttons | 14 / 17; JA 15 | GL G93, LEN | 2 |
| 11 | `snap.offline.line` | Photo and voice logging need internet. You can still choose the foods. | Şəkil və səslə qeyd üçün internet lazımdır. Yeməkləri yenə də özünüz seçə bilərsiniz. | 写真と声での記録にはインターネットが必要です。食べ物はタップで選べます。 | AZ fine. **Fix JA** as row 10 | JA → `写真と声での記録にはインターネット接続が必要です。食べ物はタップで選べます。` | Shown when a dimmed button is tapped | wrap | GL G93 | 2 |
| 12 | `snap.offline.a11yLabel` | {label}. Needs internet. Unavailable. | {label}. İnternet lazımdır. Hazırda əlçatan deyil. | {label}。インターネットが必要です。現在使えません。 | AZ fine. **Fix JA** as row 10 | JA → `{label}。インターネット接続が必要です。現在使えません。` | Screen reader for a dimmed button | — | A11Y, GL G93 | 3 |
| 13 | `snap.cameraOff.title` | The camera is off for To-the-100 | To-the-100 üçün kamera bağlıdır | To-the-100のカメラがオフになっています | AZ fine (no suffix on the name). **Fix JA.** 「To-the-100のカメラ」 sounds as if the app has its own camera. Use batch 2 row 278 | JA → `カメラへのアクセスがオフです` | Sheet title | 32 / 31 | LIC | 2 |
| 14 | `snap.cameraOff.body` | You can choose a photo from your gallery or choose the foods instead. To use the camera, turn it on in your phone's settings. | Qalereyadan şəkil seçə və ya əvəzində yeməkləri seçə bilərsiniz. Kameradan istifadə etmək üçün onu telefonun ayarlarında açın. | ギャラリーから写真を選ぶか、食べ物を選んでください。カメラを使うには、端末の設定でオンにしてください。 | **Fix both** to batch 2 row 279, which already went through review: AZ says "seçə" once; JA uses 「アルバム」 (neutral between iPhone and Android) and 「スマートフォン」, as onboarding does. Sulaman: these keys repeat `permissions.camera.*`; could they point to one set? | AZ → `Əvəzində qalereyadan şəkil və ya yeməkləri özünüz seçə bilərsiniz. Kameradan istifadə etmək üçün onu telefonun ayarlarında açın.` JA → `代わりに、アルバムから写真を選ぶか、食べ物を選んで記録できます。カメラを使うには、スマートフォンの設定でオンにしてください。` | Sheet body | wrap | — | 2 |
| 15 | `snap.cameraOff.gallery` | Choose from gallery | Qalereyadan seçin | ギャラリーから選ぶ | AZ fine. **Fix JA** to batch 2 row 280 | JA → `アルバムから選ぶ` | Secondary button, max 24 | 19 / 17 | LIC | 2 |
| 16 | `snap.cameraOff.openSettings` | Open settings | Ayarları açın | 設定を開く | Matches glossary | — | Link | short | GL G82 | 3 |
| 17 | `snap.cameraOff.iosPath` | Settings → To-the-100 → Camera | Ayarlar → To-the-100 → Kamera | 設定 → To-the-100 → カメラ | **Fix AZ.** iPhone has no Azerbaijani, so the user sees English (or Russian) menu names. Glossary G82 and batch 2 row 281: English names with Azerbaijani in brackets. JA fine | AZ → `Settings (Ayarlar) → To-the-100 → Camera (Kamera)` | Path under "Open settings" | 30 / 49 | LIC, LEN | 1 |
| 18 | `snap.cameraOff.androidPath` | Settings → Apps → To-the-100 → Permissions → Camera | Ayarlar → Tətbiqlər → To-the-100 → İcazələr → Kamera | 設定 → アプリ → To-the-100 → 権限 → カメラ | Fine; same as batch 2 row 282 **(verify per phone brand)** | — | Path | wrap | LIC | 2 |
| 19 | `snap.voice.title` | Say it | Danışın | 声で入力 | Matches glossary | — | Voice screen title | short | GL G47 | 3 |
| 20 | `snap.voice.prompt` | Tell us what you ate, drank or did | Nə yediyinizi, içdiyinizi və ya etdiyinizi deyin | 食べた物、飲んだ物、したことを教えてください | AZ fine. **Fix JA**: 「もの」 in kana for "things you ate", as in batch 2 rows 283 and 310; 「食べた物」 in kanji looks like a form | JA → `食べたもの、飲んだもの、したことを教えてください` | Prompt above the text field | 34 / 47 | — | 2 |
| 21 | `snap.voice.examples` | For example: "Lentil soup, bread and a salad" · "Two beers with friends" · "Walked for 40 minutes" | Məsələn: «Mərci şorbası, çörək və salat» · «Dostlarla iki pivə» · «40 dəqiqə gəzdim» | 例：「味噌汁とご飯」・「友人とビール2杯」・「40分歩いた」 | Natural in both, with local food. **Dr. Fatima:** one of three examples is beer with friends, in all three languages. Is an alcohol example fine on this screen, or should it be tea ("Çay və qoğal" / 「お茶とおにぎり」)? | — (unless Dr. Fatima changes the English) | Example line | wrap | HW | 2 |
| 22 | `snap.voice.fieldLabel` | What you ate, drank or did | Nə yediniz, içdiniz və ya etdiniz | 食べた物、飲んだ物、したこと | **Fix both.** AZ is a question without a question mark; a field label wants a noun phrase. JA: kana as row 20 | AZ → `Yediyiniz, içdiyiniz və ya etdiyiniz` JA → `食べたもの、飲んだもの、したこと` | Text field label | 26 / 36 | — | 2 |
| 23 | `snap.voice.hint` | Tap the microphone on your keyboard and speak. Your phone turns it into text. | Klaviaturadakı mikrofona toxunub danışın. Telefon bunu mətnə çevirəcək. | キーボードのマイクをタップして話してください。端末が文字にします。 | AZ fine. **Fix JA**: 「端末が文字にします」 is stiff. Say what happens to the words | JA → `キーボードのマイクをタップして話してください。話した言葉が文字になります。` | Hint under the field | wrap | — | 2 |
| 24 | `snap.voice.empty` | Say or type something first. | Əvvəlcə nəsə deyin və ya yazın. | まず話すか、入力してください。 | Fine | — | Inline message | short | — | 3 |
| 25 | `snap.reading.photo` | Reading your meal… | Yeməyiniz oxunur… | 食事を読み取っています… | Fine. AZ "oxumaq" for the AI follows G48 ("oxuyub") | — | Under the photo, max 30 | 18 / 17 | GL G48 | 3 |
| 26 | `snap.reading.voice` | Reading what you said… | Dedikləriniz oxunur… | 話した内容を読み取っています… | Fine | — | Under the transcript | short | — | 3 |
| 27 | `snap.reading.slow` | Still reading. This can take a few more seconds. | Hələ oxunur. Bu, bir neçə saniyə də çəkə bilər. | まだ読み取っています。あと数秒かかることがあります。 | Fine | — | After 5 seconds | wrap | — | 3 |
| 28 | `snap.reading.cancel` | Cancel | Ləğv edin | キャンセル | Fine | — | Button | short | — | 3 |

---

## 4. Snap or say: the confirm sheet

**Japanese 「項目」.** Glossary G04 reserves 項目 for the 11 habit **areas** (「11項目中8項目を記録済み」, 「あと2項目を追加」). The JA drafts also use it for each food or drink on the confirm sheet (「項目を追加」「この項目を削除」「確認が必要な項目」). An older user could read 「項目を追加」 here as "add an area". I propose 「もの」 or 「内容」 for sheet items and a new glossary row G91 (section 11). Rows 34, 85, 86, 93, 100 and 114.

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 29 | `snap.title.meal` | Your meal | Yeməyiniz | あなたの食事 | AZ fine. **Fix JA**: we removed 「あなた」 from titles in batch 2 (rows 44, 54, 62); it sounds too direct | JA → `食事の内容` | Sheet title (photo) | short | — | 2 |
| 30 | `snap.title.drink` | Your drink | İçkiniz | あなたの飲み物 | **Fix JA** as row 29. AZ: "İçkiniz" can lean towards alcohol in speech; fine here because the photo was of drinks? | JA → `飲み物の内容` | Sheet title (drinks only) | short | — | 2 |
| 31 | `snap.title.voice` | What you told us | Bizə dedikləriniz | 話した内容 | Fine | — | Sheet title (voice) | short | — | 3 |
| 32 | `snap.aiTag` | AI | AI | AI | AZ: the glossary spells out "süni intellekt" in sentences (G48). Is "AI" clear as a small tag on its own, or should the tag say "Sİ"? I'd keep "AI": it's what users see in other apps | — | Small tag beside the label | 2 | GL G48 | 2 |
| 33 | `snap.aiLabel` | AI read this. Check it looks right. | Bunu süni intellekt oxuyub. Düzgün olub-olmadığını yoxlayın. | AIが読み取りました。内容が正しいかご確認ください。 | Matches glossary in both | — | AI label box, never truncated | 35 / 60 (+71%); wraps to 3 lines in AZ at 200% | GL G48, LEN | 1 |
| 34 | `snap.checkLine` | {count, plural, one {# item to check} other {# items to check}} | Yoxlanmalı: {count, plural, other {#}} | 確認が必要な項目：{count, plural, other {#件}} | AZ: correct and suffix-free; is "Yoxlanmalı: 2" natural, or would you say it another way? **Fix JA** (項目, see note above) | JA → `確認が必要なもの：{count, plural, other {#件}}` | Line under the AI label when items are "Not sure" | short | GL G04, G91 | 2 |
| 35 | `snap.photoDeleted` | Photo deleted after reading. | Şəkil oxunduqdan sonra silindi. | 写真は読み取り後に削除されました。 | Fine | — | Small text by the thumbnail | wrap | — | 3 |
| 36 | `snap.audioDeleted` | Audio deleted after reading. | Səs yazısı oxunduqdan sonra silindi. | 音声は読み取り後に削除されました。 | Fine | — | Small text by the transcript | wrap | — | 3 |
| 37 | `snap.photoA11yLabel` | Your photo | Şəkliniz | あなたの写真 | AZ fine. **Fix JA** (あなた, as row 29) | JA → `読み取った写真` | Screen reader for the thumbnail | — | A11Y | 3 |
| 38 | `snap.transcript` | "{text}" | «{text}» | 「{text}」 | Fine; the right quote marks for each language | — | Transcript | — | — | 3 |
| 39 | `snap.section.food` | Food | Yemək | 食べ物 | Fine | — | Section heading | short | GL G10 | 3 |
| 40 | `snap.section.drinks` | Drinks | İçkilər | 飲み物 | AZ: "içki" alone often means alcohol. As a heading over water, tea and beer, does "İçkilər" read as "drinks" (like a menu), or should it be "İçkilər və su"? | — | Section heading | short | — | 2 |
| 41 | `snap.section.activity` | Activity | Hərəkət | 活動 | Fine. AZ matches the area (G09); JA 「活動」 is the plain word for the list (the area is 「活動量」) | — | Section heading | short | GL G09 | 3 |
| 42 | `snap.section.people` | Time with people | Yaxınlarla vaxt | 人と過ごした時間 | **Fix AZ.** "Yaxınlar" is now the Family **tab** (G37), so this heading can look like a link to buddies. EN is "people", which includes a phone call with anyone. Native: is "Başqaları ilə vaxt" natural, or is there a better everyday phrase? | AZ → `Başqaları ilə vaxt` | Section heading | 16 / 18 | GL G37 | 2 |
| 43 | `snap.item.countsAs` | Counts as: {groups} | Aid olduğu qrup: {groups} | {groups} | Matches the G90 drafts. AZ: "qrup" is singular even when two groups follow ("Paxlalı və ya soya · Tərəvəz"). Is that fine, or "Aid olduğu qruplar:"? (Most items have one group.) JA: groups only, no prefix | — | Line 2 of a food chip | wrap | GL G90 | 2 |
| 44 | `snap.item.groupSeparator` | " · " | " · " | 「・」 | Fine | — | Between group names | — | — | 3 |
| 45 | `snap.item.noGroup` | Not in a food group | Heç bir qida qrupuna aid deyil | 食品グループなし | Fine. Neutral, no "bad" | — | Line 2 for neutral foods | 19 / 30 (+58%); wraps under the name | LEN | 3 |
| 46 | `snap.item.unsure` | Not sure · check this | Əmin deyilik · yoxlayın | 自信がありません・ご確認ください | AZ matches the G89 draft. **Fix JA.** 「自信がありません」 sounds as if the app lacks confidence as a person, and in usability tests it may read as a fault. 「はっきりしません」 ("it's not clear") is calm and points to checking. Glossary G89 to follow | JA → `はっきりしません・ご確認ください` | Mark on a low-confidence item, with dashed border and "?" icon | 21 / 23; JA 16 | GL G89 | 1 |
| 47 | `snap.item.unsureA11y` | Not sure, check this | Əmin deyilik, yoxlayın | 自信がありません。ご確認ください | **Fix JA** as row 46 | JA → `はっきりしません。ご確認ください` | Screen reader | — | A11Y, GL G89 | 2 |
| 48 | `snap.item.change` | Change | Dəyişin | 変更 | Fine | — | Text button on a chip | short | — | 3 |
| 49 | `snap.item.changeA11yLabel` | Change {name} | Dəyişin: {name} | {name}を変更 | Fine; AZ colon pattern, no suffix on the name | — | Screen reader | — | A11Y, PH | 3 |
| 50 | `snap.item.remove` | Remove | Silin | 削除 | Fine | — | Icon button label | short | — | 3 |
| 51 | `snap.item.removeA11yLabel` | Remove {name} | Silin: {name} | {name}を削除 | Fine | — | Screen reader | — | A11Y, PH | 3 |
| 52 | `snap.item.removed` | {name} removed | Silindi: {name} | {name}を削除しました | Fine | — | Row left in place of a removed item | short | PH | 3 |
| 53 | `snap.item.undo` | Undo | Geri qaytarın | 元に戻す | Fine | — | Text button | short | — | 3 |
| 54 | `snap.item.undoA11yLabel` | Undo: {name} | Geri qaytarın: {name} | {name}を元に戻す | Fine | — | Screen reader | — | A11Y | 3 |
| 55 | `snap.item.minutes` | {count, plural, one {# minute} other {# minutes}} | {count, plural, other {# dəqiqə}} | {count, plural, other {#分}} | Fine (no plural after a number in AZ) | — | Activity line 2 | short | — | 3 |
| 56 | `snap.item.minutesUnknown` | Minutes not said | Dəqiqə deyilməyib | 時間の指定なし | **Fix AZ**: "Dəqiqə deyilməyib" reads as "a minute wasn't said". "Müddət" (how long) is the natural word. JA fine | AZ → `Müddət deyilməyib` | Activity line 2 when no minutes | 16 / 17 | — | 2 |

---

## 5. Snap or say: drinks, activities and people

Drinks rows are **HW**: the count is information, never a judgement ([snap-confirm 5.1](../design/snap-confirm.md#51-drink-count)). Sulaman: the `#` in AZ drink counts must format with a decimal comma ("təxminən 1,4 içki"); JA uses a point (「約1.4ドリンク」).

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 57 | `snap.drink.times` | {kind} × {count} | {kind} × {count} | {kind} × {count}杯 | Fine. JA 杯 counts glasses or cans here, as the spec says; the 10 g unit stays 「ドリンク」 (row 60) | — | Drink chip line 1 ("Beer × 2") | short | GL G52 | 2 |
| 58 | `snap.drink.size` | {ml} ml | {ml} ml | {ml} ml | Fine | — | Size | — | — | 3 |
| 59 | `snap.drink.sizeEach` | {ml} ml each | hər biri {ml} ml | 各{ml} ml | Fine | — | Size for several | short | — | 3 |
| 60 | `snap.drink.line` | {size} · about {count, plural, one {# drink} other {# drinks}} | {size} · təxminən {count, plural, other {# içki}} | {size}・約{count, plural, other {#ドリンク}} | Fine; matches G52 in both. Decimal comma in AZ (note above) | — | Drink chip line 2 ("500 ml · about 2 drinks") | short | HW, GL G52 | 1 |
| 61 | `snap.drinkKind.water` | Water | Su | 水 | Fine | — | Kind chip | short | — | 3 |
| 62 | `snap.drinkKind.tea` | Tea | Çay | お茶 | Fine | — | Kind chip | short | — | 3 |
| 63 | `snap.drinkKind.coffee` | Coffee | Qəhvə | コーヒー | Fine | — | Kind chip | short | — | 3 |
| 64 | `snap.drinkKind.milkOrAyran` | Milk or ayran | Süd və ya ayran | 牛乳・アイラン | AZ fine. **Fix JA.** Few Japanese users know アイラン. The everyday swap, 飲むヨーグルト, is usually sweetened, which would put it in another food group, so I'd show milk only. **Dr. Fatima / Halimat:** agree? | JA → `牛乳` | Kind chip | short | HW | 2 |
| 65 | `snap.drinkKind.fruitJuice` | Juice | Şirə | ジュース | AZ fine. **Fix JA.** 「ジュース」 in Japan often means any soft drink, including soda (a sugary drink, row 66). Make it clear it's fruit juice | JA → `果物のジュース` | Kind chip | short | HW | 2 |
| 66 | `snap.drinkKind.sugaryDrink` | Sugary drink | Şirin içki | 甘い飲み物 | Fine; neutral, no "bad" (G51) | — | Kind chip | short | GL G51 | 3 |
| 67 | `snap.drinkKind.dietSoftDrink` | Diet soft drink | Şəkərsiz qazlı içki | 無糖の炭酸飲料 | Fine. Avoids "calorie" words (rule 5) | — | Kind chip | 15 / 19 | — | 3 |
| 68 | `snap.drinkKind.beer` | Beer | Pivə | ビール | Fine | — | Kind chip | short | HW | 3 |
| 69 | `snap.drinkKind.wine` | Wine | Şərab | ワイン | Fine | — | Kind chip | short | HW | 3 |
| 70 | `snap.drinkKind.spirits` | Spirits | Araq, konyak və s. | ウイスキーなどの蒸留酒 | Both name local drinks, good. AZ: is "və s." fine on a chip, or "Araq və ya konyak"? | — | Kind chip | 7 / 18; JA 11 | HW, LEN | 2 |
| 71 | `snap.drinkKind.sake` | Sake | Sake | 日本酒 | Fine (JA chip; AZ only if the AI returns it) | — | Kind chip | short | — | 3 |
| 72 | `snap.drinkKind.shochu` | Shochu | Şoçu | 焼酎 | Fine | — | Kind chip | short | — | 3 |
| 73 | `snap.drinkKind.chuhaiOrHighball` | Chuhai or highball | Çuhay və ya haybol | チューハイ・ハイボール | Fine. AZ rarely seen (JA chip list) | — | Kind chip | short | — | 3 |
| 74 | `snap.drinkKind.otherAlcohol` | Something else | Başqa içki | その他のお酒 | **Fix AZ.** In the alcohol list, "Başqa içki" could be any drink, and "Not alcohol" is a separate chip. JA already says 「お酒」 | AZ → `Başqa spirtli içki` | Kind chip | 14 / 18 | HW | 2 |
| 75 | `snap.activityKind.walk` | Walk | Gəzinti | 散歩 | Fine | — | Activity chip | short | — | 3 |
| 76 | `snap.activityKind.cycling` | Cycling | Velosiped | サイクリング | AZ fine. **Fix JA**: 「サイクリング」 sounds like a leisure ride; most older users ride a 自転車 to the shops | JA → `自転車` | Activity chip | short | — | 3 |
| 77 | `snap.activityKind.housework` | Housework | Ev işləri | 家事 | Fine | — | Activity chip | short | — | 3 |
| 78 | `snap.activityKind.gardening` | Gardening | Bağ işləri | 庭仕事 | Fine | — | Activity chip | short | — | 3 |
| 79 | `snap.activityKind.swimming` | Swimming | Üzgüçülük | 水泳 | Fine | — | Activity chip | short | — | 3 |
| 80 | `snap.activityKind.strength` | Strength | Güc məşqi | 筋トレ | AZ matches onboarding. **Fix JA** to the onboarding wording (「筋力トレーニング」, batch 2 row 115) so one word is used. Native: or is 「筋トレ」 everyday enough for 65+? | JA → `筋力トレーニング` | Activity chip | 8 / 9; JA 8 | GL G12 | 3 |
| 81 | `snap.activityKind.other` | Other | Başqa | その他 | Fine | — | Activity chip | short | — | 3 |
| 82 | `snap.people.family` | With family | Ailə ilə | 家族と | Fine | — | People chip | short | — | 3 |
| 83 | `snap.people.friends` | With friends | Dostlarla | 友人と | Fine | — | People chip | short | — | 3 |
| 84 | `snap.people.call` | On a call | Telefonla danışıq | 電話で | Fine (covers video calls too?) | — | People chip | 9 / 17 | — | 3 |

---

## 6. Snap or say: add and edit

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 85 | `snap.add.button` | Add an item | Nəsə əlavə edin | 項目を追加 | AZ "Nəsə" (something) is natural. **Fix JA** (項目, section 4 note) | JA → `ほかに追加する` | Secondary button under the list | 11 / 15 | GL G91 | 1 |
| 86 | `snap.add.title` | Add an item | Nəsə əlavə edin | 項目を追加 | **Fix JA** as row 85 | JA → `ほかに追加する` | Add view title | short | GL G91 | 2 |
| 87 | `snap.add.fieldLabel` | Type it | Yazın | 入力する | Fine | — | Field label | short | — | 3 |
| 88 | `snap.add.placeholder` | For example: dolma, salad, tea | Məsələn: dolma, salat, çay | 例：味噌汁、サラダ、お茶 | Local examples in both | — | Field placeholder | short | — | 3 |
| 89 | `snap.add.suggestions` | Suggestions | Təkliflər | 候補 | Fine (not "tövsiyə", G42) | — | List heading | short | GL G42 | 3 |
| 90 | `snap.add.countsAs` | Counts as | Aid olduğu qrup | 食品グループ | Fine (G90) | — | Chip group heading | short | GL G90 | 3 |
| 91 | `snap.add.add` | Add | Əlavə edin | 追加 | Fine | — | Primary button | short | — | 3 |
| 92 | `snap.add.needsName` | Type a name first. | Əvvəlcə adını yazın. | まず名前を入力してください。 | Fine | — | Inline message | short | — | 3 |
| 93 | `snap.edit.title` | Change item | Dəyişin | 項目を変更 | AZ: the title is the same word as the button; acceptable? **Fix JA** (項目) | JA → `内容を変更` | Editor title | short | GL G91 | 2 |
| 94 | `snap.edit.drinkTitle` | Change drink | İçkini dəyişin | 飲み物を変更 | Fine | — | Editor title | short | — | 3 |
| 96 | `snap.edit.name` | Name | Ad | 名前 | Fine | — | Field label | short | — | 3 |
| 97 | `snap.edit.countsAs` | Counts as | Aid olduğu qrup | 食品グループ | Fine | — | Chip group heading | short | GL G90 | 3 |
| 98 | `snap.edit.anyOfThese` | Any of these? | Bunlardan hansısa? | この中にありますか？ | **Fix AZ** to the glossary pattern for the same limit chips (G51: "Bu gün bunlardan nəsə oldu?"). "hansısa" (any particular one) is a little odd | AZ → `Bunlardan nəsə var?` | Heading over the 5 limit chips | short | GL G51 | 2 |
| 99 | `snap.edit.done` | Done | Hazırdır | 完了 | Matches the G75 button | — | Primary button | short | GL G75 | 3 |
| 100 | `snap.edit.removeItem` | Remove this item | Bunu silin | この項目を削除 | AZ fine. **Fix JA** (項目) | JA → `これを削除` | Text button | short | GL G91 | 2 |
| 101 | `snap.edit.kind` | Kind | Növ | 種類 | Fine | — | Label | short | — | 3 |
| 102 | `snap.edit.notAlcohol` | Not alcohol | Spirtsiz | お酒ではない | AZ: "Spirtsiz" also means "alcohol-free" (alcohol-free beer), which here gives the right result. Clear enough, or "Spirtli deyil"? | — | Kind chip | short | HW | 2 |
| 103 | `snap.edit.size` | Size | Həcm | 量 | Fine | — | Label | short | — | 3 |
| 104 | `snap.edit.otherSize` | Other size | Başqa həcm | その他の量 | Fine | — | Chip | short | — | 3 |
| 105 | `snap.edit.otherSizeLabel` | Size in ml | Həcm, ml | 量（ml） | Fine | — | Number pad label | short | — | 3 |
| 106 | `snap.edit.strength` | Strength | Spirt dərəcəsi | 度数 | Fine | — | Label (chuhai, other) | short | HW | 3 |
| 107 | `snap.edit.strengthNotSure` | Not sure | Bilmirəm | わからない | **Fix both** to the app-wide "Not sure" (`common.notSure`, G60): AZ "Əmin deyiləm", JA 「わかりません」 (batch 2 row 10) | AZ → `Əmin deyiləm` JA → `わかりません` | Strength chip | short | GL G60 | 2 |
| 108 | `snap.edit.howMany` | How many | Neçə | 杯数 | Fine | — | Stepper label | short | — | 3 |
| 109 | `snap.edit.total` | About {count, plural, one {# drink} other {# drinks}} | Təxminən {count, plural, other {# içki}} | 約{count, plural, other {#ドリンク}} | Fine; decimal comma in AZ | — | Live line under the stepper | short | HW, GL G52 | 2 |
| 110 | `snap.edit.activity` | Activity | Hərəkət | 活動 | Fine | — | Label | short | — | 3 |
| 111 | `snap.edit.minutes` | Minutes | Dəqiqə | 分 | Fine | — | Stepper label | short | — | 3 |
| 112 | `snap.edit.who` | Who | Kiminlə | 誰と | Fine | — | Label | short | — | 3 |
| 113 | `snap.edit.percent` | {value}% | {value}% | {value}% | Fine | — | Strength chip | — | — | 3 |

---

## 7. Snap or say: errors, saving and limits

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 114 | `snap.empty` | Nothing left to save. Add an item, or close to discard. | Saxlanacaq heç nə qalmadı. Nəsə əlavə edin və ya bağlayıb imtina edin. | 保存する項目がありません。項目を追加するか、閉じて破棄してください。 | AZ fine. **Fix JA** (項目 twice) | JA → `保存するものがありません。追加するか、閉じて破棄してください。` | Every item removed | wrap | GL G91 | 2 |
| 115 | `snap.retake` | Retake photo | Yenidən çəkin | 撮り直す | Fine | — | Secondary footer button | short | — | 3 |
| 116 | `snap.sayAgain` | Say it again | Yenidən deyin | もう一度話す | Fine | — | Secondary footer button | short | — | 3 |
| 117 | `snap.error.dropped` | The connection dropped, so we couldn't read it. Nothing was saved. | Bağlantı kəsildi, ona görə oxuya bilmədik. Heç nə saxlanmadı. | 接続が切れたため、読み取れませんでした。何も保存されていません。 | Fine | — | Error | wrap | — | 3 |
| 118 | `snap.error.voice` | Didn't catch that. Try again or type it. | Yaxşı eşitmədik. Yenidən deyin və ya yazın. | うまく聞き取れませんでした。もう一度話すか、入力してください。 | Fine; no blame | — | Error | wrap | — | 3 |
| 119 | `snap.error.typeIt` | Type it | Yazın | 入力する | Fine | — | Secondary button | short | — | 3 |
| 120 | `snap.error.notCounted` | This doesn't count toward today's AI logs. | Bu, bugünkü süni intellekt qeydlərinə sayılmır. | これは今日のAI記録の回数に含まれません。 | **Fix AZ.** "qeydlərinə sayılmır" mixes two constructions. "sayına daxil deyil" (isn't included in the count) is clear and calm. JA fine | AZ → `Bu, bugünkü süni intellekt qeydlərinin sayına daxil deyil.` | Free users, under an error | wrap | GL G49 | 2 |
| 121 | `snap.error.saveFailed` | Couldn't save this. Try again. | Saxlamaq alınmadı. Yenidən cəhd edin. | 保存できませんでした。もう一度お試しください。 | Fine | — | Error | short | — | 3 |
| 122 | `snap.discard.title` | Discard this log? | Bu qeyddən imtina edilsin? | この記録を破棄しますか？ | **Fix AZ.** "imtina edilsin" is bureaucratic. "Bu qeyd saxlanmasın?" ("shall this log not be saved?") says what happens. Native: natural, or does the negative question confuse? JA: 「破棄」 is standard in apps; is it too technical for 65+? | AZ → `Bu qeyd saxlanmasın?` | Dialog title after edits | short | — | 1 |
| 123 | `snap.discard.bodyPhoto` | Nothing from this photo will be saved. | Bu şəkildən heç nə saxlanmayacaq. | この写真の内容は何も保存されません。 | Fine | — | Dialog body | wrap | — | 3 |
| 124 | `snap.discard.bodyVoice` | Nothing from this will be saved. | Bundan heç nə saxlanmayacaq. | この内容は何も保存されません。 | Fine | — | Dialog body | wrap | — | 3 |
| 125 | `snap.discard.yes` | Discard | İmtina edin | 破棄する | **Fix AZ** to match row 122 | AZ → `Saxlamayın` | Outline button | short | — | 1 |
| 126 | `snap.discard.no` | Keep checking | Yoxlamağa davam edin | 確認を続ける | Fine | — | Primary button | 13 / 20 | — | 3 |
| 127 | `snap.saved` | Saved to today. | Bugünə saxlandı. | 今日の記録に保存しました。 | **Fix AZ.** "Bugünə saxlandı" ("saved to today", dative) isn't natural. JA fine. Neutral toast, no food words | AZ → `Bugünkü qeydlərə əlavə olundu.` | Toast | short | — | 2 |
| 128 | `snap.limit.trial` | Plus is free for your first month. | Plus tarifi ilk ay pulsuzdur. | Plusは最初の1か月無料です。 | Fine; "Plus tarifi" (G70), "ilk ay pulsuz" (G73) | — | Limit sheet, trial-eligible only | short | GL G70, G73, LEGAL | 2 |
| 129 | `snap.limit.seePlus` | See Plus | Plus tarifinə baxın | Plusを見る | Fine; suffix on "tarif", not on "Plus" | — | Secondary button, max 16 | 8 / 19 | GL G70, LEN | 2 |
| 130 | `ai.limit.freeReached` | You've used today's {count} AI logs. Choose the foods instead, or get up to {paidCount} AI logs a day with Plus. | Bugünkü {count} süni intellekt qeydindən istifadə etdiniz. Yeməkləri yenə də özünüz seçə bilərsiniz. Plus tarifində isə gündə {paidCount} süni intellekt qeydinədək mümkündür. | 今日のAI記録{count}回分を使い切りました。食べ物はタップで選べます。Plusなら、AI記録を1日{paidCount}回まで使えます。 | **Changed 25 Dec (RF-192): no Plus offer until the paywall is built.** Please review these texts, not the ones in this row. EN "You've used today's {count} AI logs. You can still choose the foods yourself." AZ "Bugünkü {count} süni intellekt qeydindən istifadə etdiniz. Yeməkləri yenə də özünüz seçə bilərsiniz." JA 「今日のAI記録{count}回分を使い切りました。食べ物はタップで選べます。」 Seima confirmed the AZ and JA meaning. The Plus sentence and its question wait for the paywall. **Updated 30 Nov.** The limits now come from config (`{count}` is 3 today, `{paidCount}` is 30), and decision 39 removed "unlimited", so the old fix is gone. Both drafts in the app already follow G49, with no "limitsiz" or 「無制限」. AZ: no suffix on either placeholder. The noun after the number carries it ("qeydindən", "qeydinədək"), and there's no plural after a number. JA: counters follow the placeholders (回分, 回). Both split the English into two kind statements, which reads less like a sales push. **Native question (AZ):** is "…qeydinədək mümkündür" natural, or would you say "…qeydinədək istifadə edə bilərsiniz"? Check on the phone with `{count}` = 3 and `{paidCount}` = 30 | — (keep the app text unless the native reviewer prefers the alternative above) | Limit sheet, Free plan | wrap | GL G49, G70, PH | 1 |
| 131 | `ai.limit.fairUseReached` | You've logged a lot today. Photo and voice logging is back tomorrow. You can still choose the foods. | Bu gün çox qeyd etdiniz. Şəkil və səslə qeyd sabah yenə mümkün olacaq. Yeməkləri yenə də özünüz seçə bilərsiniz. | 今日はたくさん記録しました。写真と声での記録は明日また使えます。食べ物はタップで選べます。 | **Fix both.** AZ "çox" can also mean "too much", which sounds like a telling-off; "xeyli" (quite a lot) doesn't. JA 「たくさん記録しました」 has no subject and can read as "I logged a lot". Kind, no upsell (founder decision 36) | AZ → `Bu gün xeyli qeyd etdiniz. Şəkil və səslə qeyd sabah yenə mümkün olacaq. Yeməkləri yenə də özünüz seçə bilərsiniz.` JA → `今日はたくさん記録されています。写真と声での記録は、明日またご利用いただけます。食べ物はタップで選べます。` | Plus fair-use sheet (31st read) | wrap | HW | 1 |
| 132 | `ai.read.couldNotRead` | Couldn't read this photo. Try again in better light, or choose the foods instead. | Bu şəkli oxuya bilmədik. Daha yaxşı işıqda yenidən cəhd edin və ya əvəzində yeməkləri seçin. | この写真を読み取れませんでした。明るい場所でもう一度撮るか、食べ物を選んでください。 | Fine in both. AZ "əvəzində" is acceptable mid-sentence | — | Error | wrap | — | 3 |
| 133 | `ai.read.nothingFound` | We didn't find food or drinks in this photo. | Bu şəkildə yemək və ya içki tapmadıq. | この写真に食べ物や飲み物は見つかりませんでした。 | Fine | — | Error | wrap | — | 3 |

---

## 8. Sign-in and the email code

**Japanese: 「ログイン」 or 「サインイン」?** The new keys say 「ログイン」, but `onboarding.consent.details.where` (in the app) and batch 2 rows 193-194 say 「サインイン」. One word for the whole app: I propose **「ログイン」**, which more older Japanese users know, as glossary G92. Apple's own "Sign in with Apple" button is drawn by Apple and keeps its wording. Sulaman: change `onboarding.consent.details.where` to 「…ログインするまで、スマートフォンの外には出ません。」 at the same time.

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 134 | `onboarding.signIn.title` | Sign in | Daxil olun | ログイン | Fine | — | Screen title | short | GL G92 | 2 |
| 135 | `onboarding.signIn.body` | Sign in to the account you already have. | Mövcud hesabınıza daxil olun. | お持ちのアカウントにログインします。 | Fine | — | Body | short | GL G92 | 3 |
| 136 | `onboarding.signIn.unavailable` | Signing in isn't ready yet. Go back and tap Continue to start on this phone. | Hesaba daxil olmaq hələ hazır deyil. Geri qayıdın və bu telefonda başlamaq üçün "Davam edin" düyməsinə toxunun. | ログインはまだご利用いただけません。戻って「次へ」をタップし、このスマートフォンで始めてください。 | **Fix AZ.** "hazır deyil" (isn't ready) is a calque; "mümkün deyil" (isn't possible) is what people say. Use «» quotes, as elsewhere in the app. Button name matches `common.continue` in both | AZ → `Hesaba daxil olmaq hələ mümkün deyil. Geri qayıdın və bu telefonda başlamaq üçün «Davam edin» düyməsinə toxunun.` | Shown until sign-in is built | wrap | — | 2 |
| 137 | `onboarding.emailSignIn.emailLabel` | Email address | E-poçt ünvanı | メールアドレス | Fine | — | Field label | short | — | 3 |
| 138 | `onboarding.emailSignIn.sendCode` | Send code | Kodu göndərin | コードを送信 | Fine | — | Button | short | — | 3 |
| 139 | `onboarding.emailSignIn.codeSent` | We sent a code to {email}. Enter it here. | Kodu bu ünvana göndərdik: {email}. Onu buraya yazın. | {email} にコードを送信しました。ここに入力してください。 | **Fix both.** AZ "Onu" (it) is a calque of English "it". "{email} ünvanına" follows glossary rule 2 (the noun after the placeholder takes the suffix), and "Məktubdakı kodu" says which code. JA: no space between the placeholder and 「に」 (batch 2 rule); 「宛てに」 and 「届いた」 read more warmly | AZ → `Kodu {email} ünvanına göndərdik. Məktubdakı kodu buraya yazın.` JA → `{email}宛てにコードを送りました。届いたコードを入力してください。` | Line above the code field; long addresses wrap | wrap | PH | 1 |
| 140 | `onboarding.emailSignIn.codeLabel` | Code from the email | E-poçtdakı kod | メールに記載のコード | AZ fine. **Fix JA**: 「記載の」 is formal-document style | JA → `メールに届いたコード` | Field label | short | — | 2 |
| 141 | `onboarding.emailSignIn.verify` | Sign in | Daxil olun | ログイン | Fine | — | Primary button | short | GL G92 | 3 |
| 142 | `onboarding.emailSignIn.resend` | Send a new code | Yeni kod göndərin | 新しいコードを送信 | Fine | — | Text button | short | — | 3 |
| 143 | `onboarding.emailSignIn.invalidEmail` | Check the email address and try again. | E-poçt ünvanını yoxlayın və yenidən cəhd edin. | メールアドレスを確認して、もう一度お試しください。 | Fine | — | Error | wrap | — | 3 |
| 144 | `onboarding.emailSignIn.rateLimited` | Too many tries. Wait a few minutes, then try again. | Çox cəhd oldu. Bir neçə dəqiqə gözləyin, sonra yenidən cəhd edin. | 試行回数が多すぎます。数分待ってから、もう一度お試しください。 | **Fix both.** AZ "Çox cəhd oldu" isn't natural, and "cəhd" comes three times. JA 「試行回数が多すぎます」 is technical and can sound like a reprimand | AZ → `Çox sayda cəhd edildi. Bir neçə dəqiqə gözləyib yenidən cəhd edin.` JA → `何度も試されたため、一時的に使えません。数分待ってから、もう一度お試しください。` | Error | wrap | — | 2 |
| 145 | `onboarding.emailSignIn.sendFailed` | We couldn't send the code. Check your connection and try again. | Kodu göndərə bilmədik. İnternet bağlantınızı yoxlayın və yenidən cəhd edin. | コードを送信できませんでした。接続を確認して、もう一度お試しください。 | AZ fine. **Fix JA**: 「接続」 alone is vague for older users; say 「インターネット接続」 (as AZ does) | JA → `コードを送れませんでした。インターネット接続を確認して、もう一度お試しください。` | Error | wrap | — | 2 |
| 146 | `onboarding.emailSignIn.invalidCode` | That code didn't work. Check it, or send a new code. | Bu kod işləmədi. Onu yoxlayın və ya yeni kod göndərin. | このコードは使えませんでした。確認するか、新しいコードを送信してください。 | **Fix AZ.** "Bu kod işləmədi" is a calque, and "Onu" again. JA fine; no blame | AZ → `Kod uyğun gəlmədi. Yoxlayın və ya yeni kod göndərin.` | Error | wrap | — | 2 |
| 147 | `onboarding.emailSignIn.verifyFailed` | We couldn't sign you in. Check your connection and try again. | Sizi daxil edə bilmədik. İnternet bağlantınızı yoxlayın və yenidən cəhd edin. | ログインできませんでした。接続を確認して、もう一度お試しください。 | **Fix both.** AZ "daxil etmək" means to enter or type in data, so "Sizi daxil edə bilmədik" reads as "we couldn't type you in". JA: 「インターネット接続」 as row 145 | AZ → `Hesabınıza daxil olmaq alınmadı. İnternet bağlantınızı yoxlayın və yenidən cəhd edin.` JA → `ログインできませんでした。インターネット接続を確認して、もう一度お試しください。` | Error | wrap | — | 1 |

---

## 9. Need help: four new lines

All **HW**. English approved by Dr. Fatima ([need help 7.1](../design/need-help.md#71-final-wording-en-approved-az-and-ja-are-drafts-for-seima-and-the-native-reviewers)). An Azerbaijani-language user sees the Japanese services only after choosing Japan as their country, so AZ rows 149-150 are rare but still needed.

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 148 | `help.emergency.police` | Call {number} (police) | Zəng edin: {number} (polis) | {number}（警察）に電話する | Fine in both; same pattern as the main button and the planned AZ ambulance button. No suffix on the number | — | Second, smaller button (Japan: 110) | 22 / 27 | HW, PH | 2 |
| 149 | `help.card.openUntil` | Open until {time} | Açıqdır, bağlanma vaxtı: {time} | {time}まで対応 | AZ: correct and suffix-free ("saat 08:00-dək" would put a suffix on the time). It's long for a card line; keep it unless the native has a shorter natural form. **Native question:** for a phone line, do people say "açıqdır" (open, like a shop) or "işləyir" (works)? If "işləyir", change `open24`, `reopens`, this row and row 150 together. JA fine (matches 「24時間対応」) | — | Card hours line, inside a window that ends after midnight | 16 / 31 (+94%) | HW, PH, LEN | 1 |
| 150 | `help.card.openLongerOn10th` | Open longer on the 10th of each month | Hər ayın onuncu günü daha uzun açıqdır | 毎月10日は朝8時から翌朝8時まで対応 | **Fix both.** **JA says more than the approved English:** it hard-codes the hours (08:00 to 08:00 the next day), which are still **(verify)** and would go out of date without anyone noticing in the other languages. Keep the same meaning in all three; if the team wants the hours shown, Halimat and Dr. Fatima should change the English and make them data. AZ: "ayın 10-da" is how a date is said (a fixed numeral, so the suffix is fine; there's no placeholder) | AZ → `Hər ayın 10-da daha uzun açıqdır` JA → `毎月10日は対応時間が長くなります` | Card line for いのちの電話 | 37 / 32; JA 15 | HW | 1 |
| 151 | `help.fallback.usually112` | In many countries this is {number}. | Bir çox ölkədə bu, {number} nömrəsidir. | 多くの国では{number}です。 | Fine. AZ: Sulaman fixed the 7.1 draft ("112-dir" put a suffix on the number); "nömrəsidir" carries it now | — | Line under "Call your local emergency number." | wrap | HW, PH | 2 |

---

## 10. Home

Max lengths from the [string inventory](string-inventory.md) rows 211-239. **Inventory note for Sulaman and Halimat:** the inventory has the greetings with a name ("Good evening, Leyla"); the app keys have none. If the name comes back, the JA key needs 「さん」 and the AZ name must stand alone (glossary 1).

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 152 | `home.todayTitle` | Today | Bu gün | 今日 | Fine | — | Section heading | short | — | 3 |
| 153 | `home.checkInLabel` | Check-in | Gündəlik qeyd | 今日のチェック | Matches glossary | — | Today row label, max 16 | 8 / 13 | GL G39 | 3 |
| 154 | `home.questions` | {count, plural, one {# question} other {# questions}} | {count, plural, other {# sual}} | {count, plural, other {#問}} | Fine | — | Row value, max 16 | short | — | 3 |
| 155 | `home.questionsLeft` | {count, plural, one {# question left} other {# questions left}} | {count, plural, other {# sual qalıb}} | {count, plural, other {残り#問}} | Fine | — | Row value, max 16 | 15 / 12 | — | 3 |
| 156 | `home.checkInDone` | Done | Hazırdır | 完了 | **Fix AZ.** "Hazırdır" is right for the Done **button** (G75), but as a status it means "ready". The glossary toast already says "Qeyd tamamlandı" (G39). Proposed glossary note on G75: button "Hazırdır", status "Tamamlandı" | AZ → `Tamamlandı` | Row value | short | GL G75, G39 | 1 |
| 157 | `home.checkInRowA11yLabel` | Check-in, {value} | Gündəlik qeyd: {value} | 今日のチェック、{value} | Fine | — | Screen reader | — | A11Y | 3 |
| 158 | `home.checkInDoneA11yLabel` | Check-in, done. Change answers | Gündəlik qeyd hazırdır. Cavabları dəyişin | 今日のチェック、完了。回答を変更する | **Fix AZ** as row 156 | AZ → `Gündəlik qeyd tamamlandı. Cavabları dəyişin` | Screen reader | — | A11Y | 2 |
| 159 | `home.startCheckIn` | Start check-in | Gündəlik qeydə başlayın | チェックをはじめる | Matches glossary | — | Primary button, max 24 | 14 / 23 (+64%) | GL G39, LEN | 1 |
| 160 | `home.finishCheckIn` | Finish check-in | Gündəlik qeydi bitirin | チェックを終える | AZ fine. **Fix JA.** 「終える」 can read as "stop the check" (leave it unfinished). The button takes you back in to answer the rest | JA → `チェックの続きをする` | Primary button when part-answered, max 24 | 15 / 22 (+47%) | GL G39, LEN | 1 |
| 161 | `home.doneMessage` | All done for today. See you tomorrow. | Bu günlük hər şey hazırdır. Sabah görüşərik. | 今日はすべて完了です。また明日。 | **Fix AZ.** "hazırdır" (ready) again, and "Bu günlük" is colloquial | AZ → `Bu gün üçün hər şey tamamlandı. Sabah görüşərik.` | Replaces the button | wrap | — | 2 |
| 162 | `home.greeting.morning` | Good morning | Sabahınız xeyir | おはようございます | Fine | — | Header, max 30 | short | — | 3 |
| 163 | `home.greeting.afternoon` | Good afternoon | Günortanız xeyir | こんにちは | **Fix AZ.** "Günortanız xeyir" is rarely said; "Gününüz xeyir" is the everyday daytime greeting | AZ → `Gününüz xeyir` | Header | short | — | 2 |
| 164 | `home.greeting.evening` | Good evening | Axşamınız xeyir | こんばんは | Fine | — | Header | short | — | 3 |
| 165 | `home.greeting.welcomeBack` | Welcome back | Yenidən xoş gəlmisiniz | おかえりなさい | Matches glossary | — | Header after 3+ days away | 12 / 22 | GL G76 | 3 |
| 166 | `home.offline` | Offline · will sync | Oflayn · sonra sinxronlaşdırılacaq | オフライン・あとで同期します | **Fix both.** "sinxronlaşdırılacaq" and 「同期」 are technical words most 65-year-olds don't use (glossary G88 avoids 同期 too). AZ "yenilənəcək" (will be updated); JA 「反映」 (will show up) | AZ → `Oflayn · sonra yenilənəcək` JA → `オフライン・接続後に反映します` | Header note | 19 / 26 | LEN | 2 |
| 167 | `home.score.label` | To-the-100 score | To-the-100 balı | To-the-100スコア | Matches glossary | — | Score card label | short | GL G02 | 3 |
| 168 | `home.score.outOf100` | out of 100 | 100 baldan | / 100点 | AZ matches G84. **Fix JA** to onboarding's 「/ 100」 (batch 2 row 125), so the first score and Home look the same | JA → `/ 100` | Beside the big number | short | GL G84 | 2 |
| 169 | `home.score.ringTotal` | of {total} | / {total} | / {total} | Fine; no suffix on the number | — | Under the number in the ring ("5 / 11") | short | PH | 3 |
| 170 | `home.score.building` | Building your score · add {missing, plural, one {# more area} other {# more areas}} | Balınız formalaşır · daha {missing, plural, other {# sahə}} əlavə edin | スコアを準備中・あと{missing, plural, other {#項目}}を追加 | Matches glossary G06 in both | — | Status line, max 40 | 38 / 43 | GL G06, LEN | 2 |
| 171 | `home.score.baseline` | Building your baseline · day {day} of {total} | İlk həftə · gün {day}/{total} | はじめの1週間・{day}日目（{total}日中） | Fine; AZ avoids suffixes on the numbers. Glossary G07's own AZ example ("7 gündən 3-cü gün") breaks the placeholder rule; I'll fix the glossary | — | Status line, days 1-7, max 40 | short | GL G07, PH | 2 |
| 172-174 | `home.score.waiting.sat` · `.sun` · `.mon` | First comparison after your review on Saturday / Sunday / Monday | İlk müqayisə şənbə günü icmaldan sonra (bazar günü, bazar ertəsi) | 土曜日のふりかえりのあとに、はじめて比べます (日曜日, 月曜日) | **Fix both.** AZ reads as "first comparison on Saturday after review"; a comma makes the order clear without new suffixes. JA 「はじめて比べます」 has no object (compare what?) | AZ → `İlk müqayisə şənbə günü, icmaldan sonra` · `İlk müqayisə bazar günü, icmaldan sonra` · `İlk müqayisə bazar ertəsi, icmaldan sonra` JA → `はじめての比較は、土曜日のふりかえりのあとです` · `…日曜日…` · `…月曜日…` (same sentence, day changed) | Status line, max 50 | 46 / 39 | GL G40 | 2 |
| 175 | `home.score.updated` | Scoring updated | Hesablama yeniləndi | スコアの計算を更新しました | **Fix both.** This line means the **method** changed (with "See what changed"). AZ and JA read as "your score was recalculated" | AZ → `Hesablama qaydası yeniləndi` JA → `スコアの計算方法を更新しました` | Status line, max 40 | 15 / 27 | — | 2 |
| 176 | `home.score.seeWhatChanged` | See what changed | Nə dəyişdiyinə baxın | 変更点を見る | Fine | — | Link | short | — | 3 |
| 177 | `home.score.trendUp` | {count} higher than last week | Keçən həftədən {count} bal çox | 先週より{count}点アップ | Matches glossary | — | Trend line | short | GL G08, HW | 2 |
| 178 | `home.score.trendSame` | Same as last week | Keçən həftə ilə eyni | 先週と同じ | Matches glossary | — | Trend line | short | GL G08 | 3 |
| 179 | `home.score.trendDown` | {count} lower than last week | Keçən həftədən {count} bal az | 先週より{count}点ダウン | Matches glossary; neutral ("az", not "aşağı"; 「ダウン」, not 「低下」) | — | Trend line | short | GL G08, HW | 2 |
| 180 | `home.score.seeWhy` | See why | Səbəbinə baxın | 理由を見る | Matches G08 | — | Link inside the trend line, max 12 | 7 / 14 | GL G08, LEN | 3 |
| 181 | `home.score.off` | Your score is off · Turn it on | Balınız söndürülüb · Aktiv edin | スコアはオフです・オンにする | **Fix AZ.** Elsewhere the app pairs "söndürmək" with "açmaq" (batch 2 rows 72, 138); "Aktiv edin" is a loanword | AZ → `Balınız söndürülüb · Açın` | Score card when the score is off | 30 / 25 | — | 2 |
| 182 | `home.score.areas` | {count} of {total} areas · How it works | Sahələr: {count}/{total} · Necə işləyir | {total}項目中{count}項目・しくみ | AZ fine (and suffix-free). **Fix JA**: 「しくみ」 alone is abrupt; use the glossary name G46 | JA → `{total}項目中{count}項目・スコアのしくみ` | Score card third line, max 34 | 28 / 28; JA 16 | GL G46 | 2 |
| 183 | `home.score.howItWorks` | How it works | Necə işləyir | スコアのしくみ | Fine | — | Link, max 16 | 12 / 12 | GL G46 | 3 |
| 184 | `home.score.loadingA11yLabel` | Loading your score | Balınız yüklənir | スコアを読み込んでいます | Fine | — | Screen reader | — | A11Y | 3 |
| 185 | `home.score.a11y.number` | To-the-100 score {score} out of 100. | To-the-100 balı: 100-dən {score}. | To-the-100スコア、100点中{score}点。 | Matches glossary G02 | — | Screen reader | — | A11Y, GL G02 | 2 |
| 186 | `home.score.a11y.baseline` | Building your baseline, day {day} of {total}. | İlk həftə, gün {day}/{total}. | はじめの1週間、{day}日目（{total}日中）。 | AZ: read aloud, "3/7" may come out as "3 slash 7". Use the batch 2 pattern ", cəmi" | AZ → `İlk həftə, gün {day}, cəmi {total}.` | Screen reader | — | A11Y, PH | 2 |
| 187-189 | `home.score.a11y.waiting.sat` · `.sun` · `.mon` | (as rows 172-174, with a full stop) | (as rows 172-174, with a full stop) | (as rows 172-174, with 「。」) | **Fix both** as rows 172-174 | Same text as rows 172-174 plus "." / 「。」 | Screen reader | — | A11Y | 3 |
| 190 | `home.score.a11y.updated` | Scoring updated. | Hesablama yeniləndi. | スコアの計算を更新しました。 | **Fix both** as row 175 | AZ → `Hesablama qaydası yeniləndi.` JA → `スコアの計算方法を更新しました。` | Screen reader | — | A11Y | 3 |
| 191 | `home.score.a11y.trendUp` | {count} higher than last week. | Keçən həftədən {count} bal çox. | 先週より{count}点アップ。 | Fine | — | Screen reader | — | A11Y | 3 |
| 192 | `home.score.a11y.trendSame` | Same as last week. | Keçən həftə ilə eyni. | 先週と同じ。 | Fine | — | Screen reader | — | A11Y | 3 |
| 193 | `home.score.a11y.trendDown` | {count} lower than last week. | Keçən həftədən {count} bal az. | 先週より{count}点ダウン。 | Fine | — | Screen reader | — | A11Y | 3 |
| 194 | `home.score.a11y.areas` | {count} of {total} areas measured. | Ölçülən sahələr: {count}, cəmi {total}. | {total}項目中{count}項目を記録済み。 | Fine (batch 2 pattern) | — | Screen reader | — | A11Y | 3 |
| 195 | `home.score.a11y.building` | To-the-100 score not shown yet. {count} of {total} areas measured. Add {missing, plural, one {# more area} other {# more areas}} to see your score. | Bal hələ göstərilmir. Ölçülən sahələr: {count}, cəmi {total}. Balınızı görmək üçün daha {missing, plural, other {# sahə}} əlavə edin. | スコアはまだ表示されません。{total}項目中{count}項目を記録済み。あと{missing, plural, other {#項目}}を追加するとスコアが表示されます。 | **Fix both** (small): the English names the score ("To-the-100 score"); the AZ and JA drop the name, unlike row 185 | AZ → `To-the-100 balı hələ göstərilmir. Ölçülən sahələr: {count}, cəmi {total}. Balınızı görmək üçün daha {missing, plural, other {# sahə}} əlavə edin.` JA → `To-the-100スコアはまだ表示されません。{total}項目中{count}項目を記録済み。あと{missing, plural, other {#項目}}を追加するとスコアが表示されます。` | Screen reader | — | A11Y, GL G02 | 3 |
| 196 | `home.score.a11y.off` | To-the-100 score is off. Turn it on | To-the-100 balı söndürülüb. Aktiv edin | To-the-100スコアはオフです。オンにする | **Fix AZ** as row 181 | AZ → `To-the-100 balı söndürülüb. Açın` | Screen reader | — | A11Y | 3 |
| 197 | `home.review.card` | Your weekly review is ready · about 1 minute | Həftəlik icmalınız hazırdır · təxminən 1 dəqiqə | 週のふりかえりの準備ができました・約1分 | Fine; here "hazırdır" (ready) is the right word | — | Review card, max 50 | 44 / 47 | GL G40, LEN | 2 |
| 198 | `home.review.a11yLabel` | Your weekly review is ready, about 1 minute | Həftəlik icmalınız hazırdır, təxminən 1 dəqiqə | 週のふりかえりの準備ができました。約1分 | Fine | — | Screen reader | — | A11Y | 3 |
| 199 | `home.sleepLabel` | Sleep | Yuxu | 睡眠 | Fine | — | Today row label | short | GL G14 | 3 |
| 200 | `home.sleepValue` | {hours} h {minutes} min | {hours} saat {minutes} dəq | {hours}時間{minutes}分 | Fine | — | Row value | short | — | 3 |
| 201 | `home.sleepConfirm` | Confirm in check-in | Gündəlik qeyddə təsdiqləyin | チェックで確認 | AZ is over the max (27 vs 24); keep the glossary words and let Malik check it wraps at 200%, or use the short form "Qeyddə təsdiqləyin" if the row truncates. **Fix JA** to the glossary name | JA → `今日のチェックで確認` | Sleep value when no data, max 24 | 19 / 27 (+42%) | GL G39, LEN | 2 |
| 202 | `home.stepsLabel` | Steps | Addımlar | 歩数 | Fine | — | Today row label | short | — | 3 |
| 203 | `home.stepsValue` | {steps} / {goal} | {steps} / {goal} | {steps} / {goal} | Fine. "goal" is only the placeholder name; users see numbers. JA could add the counter (「6,240 / 8,000歩」); native to say if it helps | — (JA option `{steps} / {goal}歩`) | Row value | short | — | 3 |
| 204 | `home.stepsNotInYet` | Not in yet | Hələ gəlməyib | まだ届いていません | Fine | — | Row value | short | — | 3 |
| 205 | `home.stepsNoData` | No step data | Addım məlumatı yoxdur | 歩数データがありません | Fine | — | Row value | short | — | 3 |
| 206 | `home.checkSettings` | Check settings | Ayarları yoxlayın | 設定を確認 | Fine | — | Link | short | GL G82 | 3 |
| 207 | `home.rowA11yLabel` | {label}, {value} | {label}: {value} | {label}、{value} | Fine | — | Screen reader | — | A11Y | 3 |
| 208 | `home.snapOrSay` | Snap or say a meal | Şəkil və ya səslə qeyd | 写真か声で記録 | Matches glossary | — | Home button | short | GL G47 | 3 |
| 209 | `home.focus.title` | This week's focus · {area} | Həftənin hədəfi · {area} | 今週の目標・{area} | Matches glossary G41 ("hədəf" and 「目標」 are reserved for focus, and that's what they're used for here) | — | Focus card heading, max 40 | short | GL G41 | 2 |
| 210 | `home.focus.titleNone` | This week's focus | Həftənin hədəfi | 今週の目標 | Fine | — | Heading with no focus | short | GL G41 | 3 |
| 211 | `home.focus.days` | {done} of {target} days | Günlər: {done}/{target} | {target}日中{done}日 | Fine; suffix-free | — | Under the bar, max 16 | short | PH | 3 |
| 212 | `home.focus.startsToday` | {done} of {target} days · starts today | Günlər: {done}/{target} · bu gün başlayır | {target}日中{done}日・今日から | Fine | — | Under the bar | short | — | 3 |
| 213 | `home.focus.reached` | {done} of {target} days · done for this week | Günlər: {done}/{target} · bu həftə üçün hazırdır | {target}日中{done}日・今週は達成 | **Fix AZ** ("hazırdır" again, row 156). JA 「達成」 is a little stronger than "done" but warm; native to say if 「今週の分は完了」 is better | AZ → `Günlər: {done}/{target} · bu həftəlik tamamlandı` | Under the bar | 40 / 44 | — | 2 |
| 214 | `home.focus.pick` | Pick one small step for this week. | Bu həftə üçün bir kiçik addım seçin. | 今週の小さな一歩を選びましょう。 | **Fix AZ**: "bir kiçik addım" is English word order; Azerbaijani says "kiçik bir addım" (batch 2 row 35). JA fine | AZ → `Bu həftə üçün kiçik bir addım seçin.` | Empty focus card | wrap | GL G42 | 2 |
| 215 | `home.focus.choose` | Choose a focus | Hədəf seçin | 目標を選ぶ | Fine (G41) | — | Button | short | GL G41 | 3 |
| 216 | `home.focus.a11yLabel` | This week's focus, {area}. {progress}. | Həftənin hədəfi: {area}. {progress}. | 今週の目標、{area}。{progress}。 | Fine | — | Screen reader | — | A11Y | 3 |
| 217 | `home.areas.title` | Your areas | Sahələriniz | あなたの項目 | AZ fine. **Fix JA** (あなた, as row 29) | JA → `項目` | Heading below the fold, max 20 | short | GL G04 | 2 |
| 218 | `home.areas.group.physical` | Physical | Fiziki sağlamlıq | からだ | Matches glossary | — | Group heading | 8 / 16 | GL G20, LEN | 2 |
| 219 | `home.areas.group.dailyHabits` | Daily habits | Gündəlik vərdişlər | 毎日の習慣 | Matches glossary | — | Group heading | short | GL G21 | 3 |
| 220 | `home.areas.group.mindPeople` | Mind and people | Ruh halı və ünsiyyət | こころとつながり | Matches glossary | — | Group heading | 15 / 20 | GL G22 | 2 |
| 221 | `home.areas.levelA11yLabel` | {area}, {level} | {area}: {level} | {area}、{level} | Fine | — | Screen reader | — | A11Y | 3 |
| 222 | `home.areas.notAddedA11yLabel` | {area}, not added yet | {area}: hələ əlavə olunmayıb | {area}、まだ追加していません | Matches G27 | — | Screen reader | — | A11Y, GL G27 | 3 |
| 223 | `home.areas.quitPlan` | Quit plan | Tərk etmə planı | 禁煙プラン | Matches glossary G53 | — | Link on the Smoke-free row, max 16 | 9 / 15 | GL G53, HW | 2 |
| 224 | `home.areas.quitPlanA11yLabel` | {area}. Quit plan | {area}. Tərk etmə planı | {area}。禁煙プラン | Fine | — | Screen reader | — | A11Y | 3 |
| 225 | `home.notBuilt.title` | This part isn't built yet | Bu hissə hələ hazır deyil | この画面はまだできていません | Fine (development builds only) | — | Stub screen | short | — | 3 |
| 226 | `home.notBuilt.body` | It comes in a later build. | Sonrakı versiyada gələcək. | のちのバージョンで追加されます。 | Fine. JA 「今後のバージョン」 is more usual, but it's a stub | — | Stub screen | short | — | 3 |
**Count:** every number from 1 to 226 is one string. Rows 172-174 and 187-189 each share one table row because they're the same sentence with a different weekday. Snap or say 1-129, AI 130-133, sign-in 134-147, Need help 148-151, Home 152-226.

---

## 11. Glossary: new terms and changes

To add to the [glossary](../process/glossary.md) after the native reviewers agree (all `proposed`):

| ID | English | AZ | JA | Definition | Do not use | Rows |
|---|---|---|---|---|---|---|
| G91 | item (on the AI confirm sheet) | no noun needed: "nəsə", "bu" ("Nəsə əlavə edin", "Bunu silin") | 「もの」「内容」(「ほかに追加する」「内容を変更」「これを削除」) | One food, drink, activity or "time with people" line on the confirm sheet | JA 「項目」 (reserved for areas, G04); AZ "sahə" (area), "maddə", "bənd" (bureaucratic) | 34, 85-86, 93, 100, 114 |
| G92 | Sign in | Daxil olun; noun "hesaba daxil olmaq" | ログイン (Apple's own button keeps Apple's wording) | Signing in to an existing account | JA 「サインイン」 in our own text (pick one; it's already mixed); AZ "Sizi daxil etmək" (means typing data in) | 134-147, batch 2 rows 63, 193-194 |
| G93 | Needs internet | İnternet lazımdır | インターネット接続が必要です | Offline state on buttons and lines | JA 「オフラインです」 alone on a button; AZ "Oflayn rejim" | 10-12, `help.chat.offline` |

**Changes to existing terms:**
- **G89** JA: 「自信がありません・ご確認ください」 → **「はっきりしません・ご確認ください」** (row 46). AZ "Əmin deyilik · yoxlayın" stays.
- **G75** note: AZ **button** "Hazırdır", AZ **status** "Tamamlandı" (rows 156, 158, 161, 213).
- **G84 / G02** JA: "out of 100" beside the number is 「/ 100」 on both onboarding and Home (row 168).
- **G04 and G07** AZ examples ("11 sahədən 8-i", "7 gündən 3-cü gün") put suffixes on numbers that the app fills in, which breaks glossary rule 2. Replace with "Sahələr: 8/11" and "İlk həftə · gün 3/7" (rows 171, 182).
- **G37** note: don't reuse "Yaxınlar" outside the tab (row 42).

---

## 12. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments): one line per row you want to comment on. Rows you don't list count as `OK`. Write `OK`, `→ new text` with a reason, or `?` with a question. Give an English back-translation for every **HW** row.

| # | AZ native | AZ back-translation (HW rows) | JA native | JA back-translation (HW rows) |
|---|---|---|---|---|
| | | | | |

---

## 13. For the team

### 13.1 For Sulaman: locale-file fixes (`az.ts`, `ja.ts`; I haven't edited them)

The "Proposed fix" column has the exact values.

- **AZ, rule or glossary breaks (fix before testers):** rows 17 (iPhone path in Azerbaijani; iOS has none), 42 ("Yaxınlar" is the tab), 147 ("Sizi daxil edə" = "type you in"), 156, 158, 161, 213 ("hazırdır" as a status).
- **AZ, wording:** rows 2, 5, 14, 22, 56, 74, 98, 107, 120, 122, 125, 127, 130, 131, 136, 139, 144, 146, 150, 163, 166, 172-174, 175, 181, 186, 187-190, 195, 196, 214.
- **JA, rule or glossary breaks:** rows 34, 85, 86, 93, 100, 114 (「項目」 is the area word), 46-47 (G89), 150 (hours not in the approved English), 168 (「/ 100」), 29, 30, 37, 217 (「あなた」).
- **JA, wording:** rows 10-15, 20, 22, 23, 64, 65, 76, 80, 107, 130, 131, 139, 140, 144, 145, 147, 160, 166, 172-175, 182, 187-190, 195, 201.
- **Outside this batch, same change:** `onboarding.consent.details.where` JA 「サインインするまで」 → 「ログインするまで」 (G92).
- **Keys:** `snap.cameraOff.*` repeats `permissions.camera.offTitle`, `offBody`, `chooseFromGallery`, `pathIos`, `pathAndroid` (batch 2 rows 278-282). One set would stop them drifting apart.
- **Formatting:** the `#` in AZ drink counts (rows 60, 109) must use a decimal comma.

### 13.2 For Halimat: English
- Row 21: an alcohol example ("Two beers with friends") on the voice screen; your call with Dr. Fatima.
- Row 150: if you want the いのちの電話 hours shown, change the English so all three languages match, and make the hours data, not text.
- Inventory rows 211-212 have greetings with a name; the app keys don't. Which is right?
- Row 175: "Scoring updated" is easy to read as "your score was recalculated". "How we score has changed"?

### 13.3 For Dr. Fatima: health wording
- **Row 150 (most important):** JA hard-codes the いのちの電話 monthly hours, which are still (verify), and says more than the English you approved.
- Row 149: "Open until" wording; and whether AZ should say "açıqdır" or "işləyir" for phone lines.
- Row 21: the beer example.
- Rows 64-65: JA milk and juice chips (ayran dropped; 「ジュース」 can mean soda).
- Rows 60, 74, 102, 109: drink count and alcohol chips.
- Row 131: the fair-use message (kind, no upsell).

### 13.4 Decisions needed
1. **JA sign-in word:** 「ログイン」 everywhere (G92), or 「サインイン」?
2. **JA confirm-sheet items:** 「もの」 / 「内容」 instead of 「項目」 (G91).
3. **AZ helplines:** "açıqdır" or "işləyir" for all hours lines (row 149).
4. **AZ discard dialog:** "Bu qeyd saxlanmasın? · Saxlamayın" (rows 122, 125), or keep "imtina".

### 13.5 Strings that most need the native reviewer
1. **Need help:** rows 149-150 (with Dr. Fatima, back-translation required).
2. **The AI words people must understand:** rows 33, 46 (JA 「はっきりしません」), 2, 130, 131.
3. **Sign-in errors:** rows 139, 144, 146, 147 (AZ calques; JA register).
4. **Home words seen every day:** rows 156 and 161 ("Tamamlandı"), 160 (JA 「チェックの続きをする」), 163 (AZ greeting), 166 (offline line).
5. **Longest AZ labels at 200% text:** rows 17, 33, 159, 160, 170, 201, 129, 149.
6. **Words that may sound like a calque:** rows 2, 5, 120, 136, 146 (AZ); 20, 23, 140, 144 (JA).

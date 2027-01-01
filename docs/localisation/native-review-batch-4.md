# To-the-100: native review, batch 4 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 1 |
| Owner | Seima (localisation). Health rows also go to Dr. Fatima; English questions to Halimat; locale-file fixes to Sulaman |
| Last updated | 2 December 2026 |
| Strings | **98**, all in the app's locale files on `main` (3c928a6) and marked as needing native review: the health-off message (`me.privacy.healthOff.bodyWithDelete`, 1), Delete my health information (`me.privacy.deleteHealth.*`, 36), Delete my account (`me.privacy.deleteAccount.*`, 45), app lock (`appLock.*`, `me.privacy.appLock.*`, `common.ok`, 8) and the Day 1 and Smoke-free lines (8) |
| Status | Everything here is `seima-reviewed` at most. **Nothing is native-approved.** Every deletion line is also **LEGAL** (section 2.1). I haven't edited `az.ts` or `ja.ts` for this batch. The "Proposed fix" column gives the exact new value for Sulaman |
| Related | [Batch 1](native-review-batch-1.md) (reviewer brief), [batch 2](native-review-batch-2.md), [batch 3](native-review-batch-3.md), [glossary](../process/glossary.md), [string inventory](string-inventory.md) rows 517-532a, 585-631, [other-screens: Health-off and deleting](../design/other-screens.md#health-off-and-deleting-health-information-decision-51-1-dec-2026), [other-screens: App lock](../design/other-screens.md), [compliance 2.3](../compliance/compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads) |

This is the fourth set of strings for our two native reviewers. It covers what the team added in F15 and for the quit plan's first day:
- **Turning off health information**: the new message that also says you can delete what you saved;
- **Delete my health information**: the two-step screens (what's deleted, what stays, confirm, done, failed);
- **Delete my account**: the two-step screens, the paid-plan notice, and the offline, failed, "couldn't check", done and "partly deleted" states;
- **App lock**: the lock screen, its setting in Me and two notices;
- **Smoke-free**: the Day 1 lines and the other lines about when points start.

The English is final: Halimat wrote it and Dr. Fatima signed it off. The Azerbaijani and Japanese drafts are mine (Seima, an AI language reviewer). **A native speaker has to check all of it before anything ships to users.**

---

## 0. Re-check against the files, 14 Dec 2026 (Seima): current

I compared all 98 rows with `en.ts`, `az.ts`, `ja.ts` on `main` (after #171) and with the glossary (v1.10, including G109-G114 added after this batch).

- **English:** unchanged for all 98 rows. Rows 93, 94 and 98 stay superseded by batch 5 (section 7 note).
- **AZ / JA:** the "AZ now" / "JA now" columns match the files word for word. The only "Proposed fix" values (rows 72, 74, 85: AZ «…») are not applied, by design: they wait for the AZ reviewer's answer to Q7 (glossary G109).
- **Glossary:** no clash with G109-G114. "reminders" is "xatırlatmalar" / 「お知らせ」 (G112) in rows 18 and 51; JA 「取り消せません」 for "can't be undone" is what G114 keeps for the delete flows. One label to read correctly: row 49 cites "G92" for 「ログイン」; that is batch 3's proposed sign-in term, not glossary G92 ("lab report"). Batch 3 section 0 item 4 renumbers it.
- **Newer keys next to these rows, in no batch:** the RF-08 signed-in health-delete lines `me.privacy.deleteHealth.introSignedIn`, `confirmBodySignedIn` and `doneServerPending` (Dr. Fatima's English, #233; AZ/JA by Seima, 6 Dec; HW, LEGAL, signed-in builds only). They need their own rows (and her AZ/JA check) before signed-in builds leave the team. `healthOff.aiLine` is in batch 11; `deleteHealth.exportLine` in batch 6; the receipt states in batch 7.

**Row 74 is replaced by [batch 21](native-review-batch-21.md) row 17, don't send it** (23 Dec 2026, RF-145: new English, AZ and JA). Don't use its "Proposed fix" either: it has the old text. Question Q7 (AZ quote marks) stays open for rows 72 and 85, and its answer also counts for batch 21 rows 17-19.

**The other 97 rows are ready to send** as far as the text goes. The register's rule still applies: rows 1, 5, 7-13, 21 and 91-97 are HW, and there is no written AZ/JA check by Dr. Fatima for this batch yet.

---

## 1. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, register Siz and です/ます, glossary, the no-suffix rule for names, placeholders and brands, how to send comments back). New in this batch:

1. **This is about people's data and, for some, their money.** Someone deleting their account or their health information must understand exactly what goes, what stays, and that it can't be undone. Read every row asking: "could a careful 70-year-old misread this?"
2. **Meaning first, then naturalness.** If a natural phrase changes the meaning even slightly (for example "straight away" becoming "soon"), keep the meaning and tell us. Give an **English back-translation** for every change to a row marked **LEGAL** or **HW**.
3. **You are not the legal reviewer.** A lawyer in each market checks the legal effect later (section 2.1). Your job is that the words are correct, natural and say the same as the English.
4. **Not everything is in the test build.** Rows marked **SI** (signed-in builds only) and **LATER** (waits for Family or Export) can't be seen on the phone yet; read them here. Everything else you can see in the test build: Me → Privacy and data. Read it at default text and at 200%.
5. **Quote marks around button names** (rows 72, 74, 85): see question Q7.

### 1.1 Specific questions in this batch

Answer these in the comment sheet (section 9) with the question number. They are also marked in the rows.

| Q | Rows | Language | Question |
|---|---|---|---|
| Q1 | 21 | AZ, JA | **Two time points in `restartLine`.** After deleting, sleep is copied again **from now on**, and steps **from the next full day, starting at midnight**. The two must stay clearly apart, and nothing may say "tomorrow" (between 00:00 and 03:59 "tomorrow" points to the wrong day). AZ: "yuxu məlumatları bundan sonra, addım məlumatları isə gecə yarısından başlayan növbəti tam gündən etibarən". Is this clear, or too long? JA: 「睡眠のデータは今から、歩数のデータは次の午前0時からの分を」. Is 「次の午前0時からの分」 clear? Do you prefer 「午前0時」 or 「深夜0時」? AZ also: is "Balınız əvvəldən formalaşmağa başlayacaq" natural for "Your score will start again from the beginning"? |
| Q2 | 71 | AZ, JA | **What `unknownTitle` must mean.** "We couldn't check if your account was deleted": the app sent the request but got no answer, so the account **may or may not** be deleted. The title must not sound like "we checked and it wasn't deleted", or like "it failed". AZ "Hesabınızın silinib-silinmədiyini yoxlaya bilmədik"; JA 「アカウントが削除されたかどうか確認できませんでした」. Does each keep both possibilities open? |
| Q3 | 26, 62, 63, 77 | AZ, JA | **"Straight away" vs "within 30 days".** Data goes from the phone (and, when signed in, our servers) immediately; backup copies go within 30 days. AZ "dərhal … ehtiyat nüsxələrdən isə 30 gün ərzində"; JA 「すぐに削除され、バックアップからも30日以内に削除されます」. (a) Does "dərhal" / 「すぐに」 mean "immediately", not "soon"? Would 「直ちに」 be clearer, or too stiff? (b) Could anyone read the backups as deleted immediately too (for example because of 「も」)? |
| Q4 | 40, 41, 80 | AZ, JA | **"The welcome screen".** After deleting the account, the app starts again from its very first screen, as if newly installed. There is no natural AZ word for "welcome screen" ("salamlama ekranı" is a calque), so AZ says "ilk dəfə açdığınız kimi" (as when you first opened it). JA says 「最初の画面から」. Is the AZ natural? Could 「最初の画面」 be read as the first screen of the app's normal start (Home)? If so, would 「アプリは、はじめて開いたときの画面に戻ります」 be better? |
| Q5 | 46 | JA | **サブスクリプション vs 定期購入.** The link opens the store's own subscriptions page. Apple's Japanese App Store says 「サブスクリプション」; Google Play's Japanese UI says 「定期購入」. One key is used for both stores. Will Android users recognise 「サブスクリプション」, or should we use separate wording per store? (AZ: neither store has Azerbaijani UI on most phones, so "abunəliklər" just describes the page.) |
| Q6 | 47 | JA | **ご家族 in the family-plan line.** A family plan can include people who are not relatives (a friend, a carer). Is 「参加しているご家族」 fine, or does it exclude them? Alternative: 「ファミリープランは終了し、参加している方は無料プランに戻ります。それぞれの方の情報は削除されません。」 |
| Q7 | 72, 74, 85 | AZ | **Quote marks.** Three AZ lines quote a button name with “…” ("“Kilidi açın” düyməsinə toxunun"); three other AZ strings in the app use «…» (for example «Davam edin»). Which is standard for Azerbaijani app text? I recommend «…» everywhere and have put it in "Proposed fix". JA always uses 「…」. |
| Q8 | 28, 65 | AZ | **The "keep" button in a delete dialog.** Health delete says "Silməyin" (Don't delete); account delete says "Hesab qalsın" (Let the account stay). "Saxlayın" alone was avoided because it can mean "stop" and "Yadda saxlayın" means "save". Should both dialogs use one style? Which one? |
| Q9 | 90 | AZ | **"OK" on a one-line notice.** "Oldu" or "Aydındır"? (Not "OK", not "Bəli", which answers a question.) |

---

## 2. How to read the tables

- **AZ now / JA now** is the text in the app today.
- **Proposed fix** is the exact text I'd like Sulaman to put in, or "—" if I'd keep the current text. **Review the proposed text where there is one**, and the current text where there isn't.
- **Flags:** HW = health wording (Dr. Fatima), LEGAL = legal wording (section 2.1), LEN = length risk, GL = glossary term, LIC = official platform or store name, A11Y = screen reader only, PH = placeholder grammar, SI = signed-in builds only (not in the test build), LATER = waits for Family or Export my data (not in the test build).
- **Length:** characters, EN / AZ (and JA where it matters), approximate. "wrap" means body text that may wrap.
- **Pri:** 1 = check first, 2 = normal, 3 = quick check.
- **Placeholders:** `{healthApp}` is "Apple Health" or "Health Connect" (JA 「ヘルスケア」 or 「ヘルスコネクト」); `{store}` is "App Store" or "Google Play". Never translated, and in AZ never given a suffix: the noun after them carries it ("{healthApp} tətbiqindən", "{store} vasitəsilə", "{store} abunəliklərini"). I found **no suffix on a placeholder or brand** in these drafts.

### 2.1 Legal wording note

- **Every line in sections 3 to 5 is LEGAL** until counsel answers in each market (other-screens W10, L6; EU Q28, Japan Q23, Azerbaijan Q17). The English is signed off for health wording by Dr. Fatima, not yet by lawyers.
- Native reviewers check language and meaning only. If you think a line could **promise more than the English** (for example that something is deleted "everywhere", "permanently" or "from all devices"), say so: that is exactly what counsel will look for.
- **Words that must not drift:** "this phone" (never "all your phones"), "our servers", "backup copies within 30 days", "doesn't cancel your paid plan", "can't be undone", "We only delete our copy". Don't soften or strengthen them.
- "From this phone" (rows 5, 26, 40, 62) is true only for the phone-only beta. Halimat changes the English before any hosted backend; we'll send the new lines then.
- The "30" in rows 63 and 77 is tied to our backup rule. If the rule changes, all three languages change.

---

## 3. Turning off health information

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `me.privacy.healthOff.bodyWithDelete` | Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. People you share with won't see your score. What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me. | Balınız, sahələrin səviyyələri, həftəlik icmal və sağlamlıq göstəriciləri söndürüləcək, {healthApp} tətbiqindən addım və yuxu məlumatları da artıq oxunmayacaq. Məlumat paylaşdığınız insanlar balınızı görməyəcək. Artıq saxladıqlarınız bu telefonda qalır, amma istifadə olunmur. Profil bölməsində onları silə və ya bunu yenidən aça bilərsiniz. | スコア、各項目のレベル、週のふりかえり、健康の数値はオフになり、{healthApp}から歩数と睡眠のデータを読み込むこともなくなります。共有している相手にも、スコアは表示されなくなります。すでに保存した記録はこのスマートフォンに残りますが、使われることはありません。マイページから、保存した記録を削除することも、またオンにすることもできます。 | AZ passive "oxunmayacaq" avoids "tətbiq … tətbiqindən". "Məlumat paylaşdığınız insanlar", not "Yaxınlar" (that's the tab, G37). Last sentence: "onları" = what you saved, "bunu" = the setting. JA repeats 「保存した記録」 so 「これ」 can't point to the setting. **Native:** is it clear in both which thing is deleted and which is turned back on? | — | Body of the "Turn off use of your health information?" dialog, Me → Privacy and data. Everyone who turns health information off | 305 / 340; JA 165. Dialog scrolls at 200% | LEGAL, HW, PH, LEN, GL G101 | 1 |

---

## 4. Delete my health information

Flow: Me → Privacy and data → "Delete my health information" → step 1 (screen: what's deleted, what stays) → step 2 (confirm dialog) → working → done or failed. Seen by anyone who opens the row. The account stays.

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 2 | `me.privacy.deleteHealth.row` | Delete my health information | Sağlamlıq məlumatlarınızı silin | 健康情報を削除する | AZ Siz imperative without "my" ("məlumatlarımı silin" would mix persons), G102 | — | Row in Privacy and data | 28 / 31 | LEGAL, GL G102 | 2 |
| 3 | `me.privacy.deleteHealth.rowHelper` | Your account and settings stay. | Hesabınız və ayarlarınız qalır. | アカウントと設定は残ります。 | Fine | — | Helper under the row | short | LEGAL | 3 |
| 4 | `me.privacy.deleteHealth.title` | Delete your health information? | Sağlamlıq məlumatlarınız silinsin? | 健康情報を削除しますか？ | Same pattern as the health-off title | — | Step 1 title | 31 / 34 | LEGAL, GL G102 | 2 |
| 5 | `me.privacy.deleteHealth.intro` | This deletes your health information from this phone. Your account stays, so you can keep using the app. | Bu, sağlamlıq məlumatlarınızı bu telefondan silir. Hesabınız qalır, ona görə tətbiqdən istifadəyə davam edə bilərsiniz. | この操作で、健康情報がこのスマートフォンから削除されます。アカウントは残るので、アプリは引き続きお使いいただけます。 | Fine. "from this phone" must stay (section 2.1) | — | Step 1, under the title | wrap | LEGAL, HW | 2 |
| 6 | `me.privacy.deleteHealth.deletedTitle` | What's deleted | Nələr silinir | 削除されるもの | Fine | — | Heading | short | — | 3 |
| 7 | `me.privacy.deleteHealth.deleted.answers` | Your answers from check-ins, weekly reviews and other questions | Gündəlik qeydlərdə, həftəlik icmallarda və digər suallarda verdiyiniz cavablar | 今日のチェック、週のふりかえり、その他の質問への回答 | Matches G39, G40 | — | List item (no full stop) | 62 / 80 | LEGAL, HW, GL G39 | 2 |
| 8 | `me.privacy.deleteHealth.deleted.logs` | Meals, activities and extras you logged | Qeyd etdiyiniz yeməklər, fəaliyyətlər və xırda vərdişlər | 記録した食事、活動、ちょっといい習慣 | "extras" = the small habits (water, sunscreen) | — | List item | short | LEGAL, HW | 2 |
| 9 | `me.privacy.deleteHealth.deleted.numbers` | Health numbers, lab reports, waist and weight you added | Əlavə etdiyiniz sağlamlıq göstəriciləri, analiz cavabları, bel ölçüsü və çəki | 追加した健康の数値、検査結果の用紙、腹囲、体重 | G92 ("analiz cavabı", 「検査結果の用紙」) | — | List item | wrap | LEGAL, HW, GL G92 | 2 |
| 10 | `me.privacy.deleteHealth.deleted.fromHealthApp` | Steps, sleep and other data copied from {healthApp} | {healthApp} tətbiqindən köçürülmüş addım, yuxu və digər məlumatlar | {healthApp}から取り込んだ歩数・睡眠などのデータ | "copied" = "köçürülmüş" / 「取り込んだ」, also rows 20 and 21 | — | List item | wrap | LEGAL, HW, PH | 2 |
| 11 | `me.privacy.deleteHealth.deleted.tobacco` | Your tobacco answers and your quit plan | Tütünlə bağlı cavablarınız və tərk etmə planınız | たばこに関する回答と禁煙プラン | G11, G53 | — | List item | short | LEGAL, HW, GL G53 | 2 |
| 12 | `me.privacy.deleteHealth.deleted.wheelchair` | Your answer about using a wheelchair | Təkərli kreslodan istifadə barədə cavabınız | 車いすの使用についての回答 | Same words as onboarding. AZ changed 31 Dec 2026 ([batch 37](native-review-batch-37.md) row 13). **Native:** respectful and neutral? | — | List item | short | LEGAL, HW | 1 |
| 13 | `me.privacy.deleteHealth.deleted.focusAndWhy` | Your main focus and what you want to stay healthy for | Ən çox yaxşılaşdırmaq istədiyiniz şey və sağlam qalmaq istəməyinizin səbəbi | いちばん良くしたいことと、何のために健康でいたいか | Echoes the onboarding questions (G103), not "hədəf" / 「目標」 (weekly focus, G41). **Native:** does the AZ read as one clear item? | — | List item | 53 / 75 (+42%) | LEGAL, HW, GL G103, LEN | 2 |
| 14 | `me.privacy.deleteHealth.deleted.history` | Your score history and focus history | Balınızın və həftəlik hədəflərinizin tarixçəsi | これまでのスコアと週ごとの目標の履歴 | "focus" here is the weekly focus, so G41 is right | — | List item | short | LEGAL, GL G41 | 2 |
| 15 | `me.privacy.deleteHealth.keptTitle` | What stays | Nələr qalır | 残るもの | Fine | — | Heading | short | — | 3 |
| 16 | `me.privacy.deleteHealth.kept.account` | Your account, and your paid plan if you have one. Deleting doesn't cancel it. | Hesabınız və varsa, ödənişli tarifiniz. Silmək tarifinizi ləğv etmir. | アカウントと、ご利用中の有料プラン。削除しても、有料プランは解約されません。 | Repeats "tarif" / 「有料プラン」 instead of "it", so "cancel" can't be read as the account. "tarif" can't be confused with the quit plan (G72 vs G53) | — | List item | wrap | LEGAL, GL G72 | 1 |
| 17 | `me.privacy.deleteHealth.kept.profile` | Your birth year, sex, height and typical day | Doğum iliniz, cinsiniz, boyunuz və adi gününüz | 生まれた年、性別、身長、ふだんの1日 | Onboarding labels | — | List item | short | LEGAL | 2 |
| 18 | `me.privacy.deleteHealth.kept.settings` | Your settings, reminders and buddies | Ayarlarınız, xatırlatmalarınız və sağlamlıq yoldaşlarınız | 設定、お知らせ、仲間 | G64. JA is short but complete. **1 Jan 2027:** not shown until Family is on; the app shows [batch 40](native-review-batch-40.md) row 3 | — | List item | short | LEGAL, GL G64 | 3 |
| 19 | `me.privacy.deleteHealth.kept.choices` | A record of what you agreed to and turned off. We keep it to show we followed your choices. | Nəyə razılıq verdiyinizin və nəyi söndürdüyünüzün qeydi. Seçimlərinizə əməl etdiyimizi göstərmək üçün onu saxlayırıq. | 同意したことと、オフにしたことの記録。ご希望どおりに対応したことを示すために保管します。 | Must not claim a legal duty. **Native:** does either sound like "the law requires us to"? | — | List item | wrap | LEGAL | 1 |
| 20 | `me.privacy.deleteHealth.kept.healthApp` | Everything in {healthApp}. We only delete our copy. | {healthApp} tətbiqindəki hər şey. Biz yalnız öz nüsxəmizi silirik. | {healthApp}のデータすべて。削除するのは、このアプリに取り込んだ分だけです。 | Same words as row 55 | — | List item | short | LEGAL, PH | 2 |
| 21 | `me.privacy.deleteHealth.restartLine` | Your score will start again from the beginning. The app will copy sleep from {healthApp} again from now on, and steps from the next full day, starting at midnight. To stop that, turn off health information first. | Balınız əvvəldən formalaşmağa başlayacaq. {healthApp} tətbiqindən yuxu məlumatları bundan sonra, addım məlumatları isə gecə yarısından başlayan növbəti tam gündən etibarən yenidən köçürüləcək. Bunu istəmirsinizsə, əvvəlcə sağlamlıq məlumatlarından istifadəni söndürün. | スコアはもう一度はじめから計算されます。{healthApp}から、睡眠のデータは今から、歩数のデータは次の午前0時からの分を、再び取り込みます。これを止めたい場合は、先に健康情報の利用をオフにしてください。 | **Q1.** No "sabah" / 「明日」. AZ avoids "sıfırdan" (could read as "score 0") and "Başlanğıc" (a level word, G24). JA 「からの分」 = the steps counted from that midnight | — | Step 1, only while health information is on | 215 / 270 (+26%); JA 120. AZ about 8 lines at 200% (scrolls) | HW, PH, LEN | 1 |
| 22 | `me.privacy.deleteHealth.undoLine` | This can't be undone. | Bunu geri qaytarmaq mümkün deyil. | この操作は取り消せません。 | Fine | — | Last line before the buttons | short | LEGAL | 2 |
| 23 | `me.privacy.deleteHealth.continue` | Continue | Davam edin | 次へ | G75 | — | Footer button | short | GL G75 | 3 |
| 24 | `me.privacy.deleteHealth.cancel` | Cancel | Ləğv edin | キャンセル | Fine | — | Footer button | short | — | 3 |
| 25 | `me.privacy.deleteHealth.confirmTitle` | Delete your health information now? | Sağlamlıq məlumatlarınız indi silinsin? | 健康情報を今すぐ削除しますか？ | Fine | — | Step 2 dialog title | 35 / 39 | LEGAL | 2 |
| 26 | `me.privacy.deleteHealth.confirmBody` | It's deleted from this phone straight away. This can't be undone. | Məlumatlar bu telefondan dərhal silinəcək. Bunu geri qaytarmaq mümkün deyil. | このスマートフォンからすぐに削除されます。この操作は取り消せません。 | **Q3 (a).** AZ names "Məlumatlar" because a bare subject would be unclear | — | Step 2 dialog body | wrap | LEGAL | 1 |
| 27 | `me.privacy.deleteHealth.confirm` | Delete | Silin | 削除する | Fine | — | Dialog button (destructive) | short | LEGAL | 3 |
| 28 | `me.privacy.deleteHealth.keep` | Keep it | Silməyin | 残しておく | **Q8.** JA fine | — | Dialog button, as visible as Delete | short | LEGAL | 1 |
| 29 | `me.privacy.deleteHealth.working` | Deleting your health information… | Sağlamlıq məlumatlarınız silinir… | 健康情報を削除しています… | Fine | — | Working state | short | — | 3 |
| 30 | `me.privacy.deleteHealth.doneTitle` | Your health information is deleted | Sağlamlıq məlumatlarınız silindi | 健康情報を削除しました | Fine | — | Done state title | short | LEGAL | 2 |
| 31 | `me.privacy.deleteHealth.doneBody` | Your account and settings are still here. You can start adding again whenever you like. | Hesabınız və ayarlarınız yerindədir. İstədiyiniz vaxt yenidən məlumat əlavə etməyə başlaya bilərsiniz. | アカウントと設定はそのまま残っています。いつでも、また記録をはじめられます。 | Warm, no pressure | — | Done state body | wrap | — | 2 |
| 32 | `me.privacy.deleteHealth.doneOffLine` | Your score stays off. You can turn it back on in Me. | Balınız hələlik söndürülüb. Onu Profil bölməsində yenidən aça bilərsiniz. | スコアはオフのままです。マイページから、またオンにできます。 | **Native (AZ):** "hələlik söndürülüb" (is off for now) for "stays off": natural, and not a hint that it turns on by itself? | — | Done state, only while health information is off | wrap | — | 2 |
| 33 | `me.privacy.deleteHealth.done` | Done | Hazırdır | 完了 | G75 button | — | Button | short | GL G75 | 3 |
| 34 | `me.privacy.deleteHealth.failedTitle` | Your health information wasn't deleted | Sağlamlıq məlumatlarınız silinmədi | 健康情報は削除されませんでした | Fine | — | Failed state title | short | LEGAL | 2 |
| 35 | `me.privacy.deleteHealth.failedBody` | Something stopped it, and nothing was changed. You can try again. | Nəsə buna mane oldu və heç nə dəyişmədi. Yenidən cəhd edə bilərsiniz. | 何らかの理由で完了できなかったため、何も変更されていません。もう一度お試しください。 | No blame, no "xəta" / 「エラー」 | — | Failed state body | wrap | LEGAL | 2 |
| 36 | `me.privacy.deleteHealth.retry` | Try again | Yenidən cəhd edin | もう一度試す | Fine | — | Button | 9 / 17 | LEN | 3 |
| 37 | `me.privacy.deleteHealth.notNow` | Not now | İndi yox | あとで | G74 | — | Button | short | GL G74 | 3 |

---

## 5. Delete my account

Flow: Me → Privacy and data → "Delete my account" (last row) → step 1 (what's deleted, what stays, paid-plan notice) → step 2 (confirm dialog) → working → done, or offline, failed, "couldn't check", or "partly deleted" → onboarding screen 1. **Phone-only builds** (the test build) use the plain keys; **SI** rows are for signed-in builds and **LATER** rows wait for Family or Export.

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 38 | `me.privacy.deleteAccount.row` | Delete my account | Hesabınızı silin | アカウントを削除する | As row 2 | — | Last row in Privacy and data | short | LEGAL | 3 |
| 39 | `me.privacy.deleteAccount.title` | Delete your account? | Hesabınız silinsin? | アカウントを削除しますか？ | Fine | — | Step 1 title | short | LEGAL | 2 |
| 40 | `me.privacy.deleteAccount.intro` | This deletes everything To-the-100 has saved on this phone. Afterwards, the app starts again from the welcome screen. | Bu, To-the-100 tətbiqinin bu telefonda saxladığı hər şeyi silir. Sonra tətbiq, ilk dəfə açdığınız kimi, yenidən başlayır. | この操作で、To-the-100がこのスマートフォンに保存したデータがすべて削除されます。そのあと、アプリは最初の画面からはじまります。 | **Q4.** Phone only, so no "account" is said to be deleted anywhere else | — | Step 1, phone-only builds | 117 / 125 | LEGAL | 1 |
| 41 | `me.privacy.deleteAccount.introSignedIn` | This deletes your account and everything in it, from this phone and from our servers. Afterwards, the app starts again from the welcome screen. | Bu, hesabınızı və içindəki hər şeyi həm bu telefondan, həm də serverlərimizdən silir. Sonra tətbiq, ilk dəfə açdığınız kimi, yenidən başlayır. | この操作で、アカウントとその中のすべてのデータが、このスマートフォンと当社のサーバーから削除されます。そのあと、アプリは最初の画面からはじまります。 | **Q4.** "our servers" = "serverlərimiz" / 「当社のサーバー」 as in the AI consent | — | Step 1, signed-in builds | wrap | LEGAL, SI | 1 |
| 42 | `me.privacy.deleteAccount.storeNotice` | Deleting your account doesn't cancel your paid plan. To stop paying, cancel it in {store} first. | Hesabınızı silmək ödənişli tarifinizi ləğv etmir. Ödənişi dayandırmaq üçün əvvəlcə tarifi {store} vasitəsilə ləğv edin. | アカウントを削除しても、有料プランは解約されません。お支払いを止めるには、先に{store}で解約してください。 | AZ "{store} vasitəsilə" keeps the brand bare ("{store} mağazasında" would say "store" twice). **Native:** is "vasitəsilə" (through) natural for cancelling in a store? | — | Step 1, straight after the intro; only when the plan and its store are known | wrap | LEGAL, PH, GL G72 | 1 |
| 43 | `me.privacy.deleteAccount.storeNoticeAnyStore` | If you have a paid plan, deleting your account doesn't cancel it. To stop paying, cancel it in the store where you bought it, before you delete. | Ödənişli tarifiniz varsa, hesabınızı silmək onu ləğv etmir. Ödənişi dayandırmaq üçün hesabı silməzdən əvvəl tarifi aldığınız tətbiq mağazasında ləğv edin. | 有料プランをご利用中の場合、アカウントを削除しても解約されません。お支払いを止めるには、削除する前に、購入したストアで解約してください。 | AZ "tətbiq mağazası" so it isn't read as a shop. JA 「ストア」 is the everyday word | — | Step 1, everyone else (including free users) | 140 / 165 | LEGAL, GL G72 | 1 |
| 44 | `me.privacy.deleteAccount.storeApple` | App Store | App Store | App Store | Store name, never translated | — | Value of `{store}` | short | LIC | 3 |
| 45 | `me.privacy.deleteAccount.storeGoogle` | Google Play | Google Play | Google Play | Store name, never translated | — | Value of `{store}` | short | LIC | 3 |
| 46 | `me.privacy.deleteAccount.manageSubscription` | Open subscriptions in {store} | {store} abunəliklərini açın | {store}のサブスクリプションを開く | **Q5.** AZ suffix on "abunəlik", not on the brand. Not "tarif": this is the store's page, not our plan | — | Link that opens the store's subscriptions page (this phone's store) | 33 / 31; JA 22 | LIC, PH, GL G72 | 1 |
| 47 | `me.privacy.deleteAccount.familyPayerLine` | Your family plan ends, and the people in it go back to the free plan. Their own information isn't deleted. | Ailə tarifiniz bitir və ona daxil olanlar Pulsuz tarifə qayıdır. Onların öz məlumatları silinmir. | ファミリープランは終了し、参加しているご家族は無料プランに戻ります。ご家族ご自身の情報は削除されません。 | **Q6.** AZ G71, G78 | — (JA alternative in Q6 if the native prefers) | Step 1, family plan payers only | wrap | LEGAL, LATER, GL G71, G78 | 2 |
| 48 | `me.privacy.deleteAccount.deletedTitle` | What's deleted | Nələr silinir | 削除されるもの | As row 6 | — | Heading | short | — | 3 |
| 49 | `me.privacy.deleteAccount.deleted.account` | Your account and sign-in | Hesabınız və giriş məlumatlarınız | アカウントとログイン情報 | JA 「ログイン」 (G92) | — | List item | short | LEGAL, SI, GL G92 | 2 |
| 50 | `me.privacy.deleteAccount.deleted.health` | Your health information, score history, check-ins and logs | Sağlamlıq məlumatlarınız, bal tarixçəniz, gündəlik qeydləriniz və digər qeydləriniz | 健康情報、スコアの履歴、今日のチェックの回答、日々の記録 | AZ "digər qeydləriniz" so "qeyd" isn't used twice with the same meaning | — | List item | 58 / 85 (+47%) | LEGAL, GL G39, LEN | 2 |
| 51 | `me.privacy.deleteAccount.deleted.profile` | Your profile and settings, including reminders and app lock | Profiliniz və ayarlarınız, o cümlədən xatırlatmalar və tətbiq kilidi | お知らせやアプリのロックを含む、プロフィールと設定 | G104 | — | List item | wrap | LEGAL, GL G104 | 2 |
| 52 | `me.privacy.deleteAccount.deleted.buddies` | Your buddy connections | Sağlamlıq yoldaşlarınızla bağlantılarınız | 仲間とのつながり | The connection goes, not the buddy's own account. "bağlantı" rather than "əlaqə" (also "contact") | — | List item | 22 / 41 | LEGAL, SI, GL G64 | 2 |
| 53 | `me.privacy.deleteAccount.deleted.family` | Your family plan membership | Ailə tarifinə üzvlüyünüz | ファミリープランへの参加 | Fine | — | List item | short | LEGAL, LATER, GL G71 | 3 |
| 54 | `me.privacy.deleteAccount.keptTitle` | What stays | Nələr qalır | 残るもの | As row 15 | — | Heading | short | — | 3 |
| 55 | `me.privacy.deleteAccount.keptHealthApp` | Everything in {healthApp}. We only delete our copy. | {healthApp} tətbiqindəki hər şey. Biz yalnız öz nüsxəmizi silirik. | {healthApp}のデータすべて。削除するのは、このアプリに取り込んだ分だけです。 | Same as row 20 | — | List item | short | LEGAL, PH | 3 |
| 56 | `me.privacy.deleteAccount.keptPaidPlan` | Your paid plan, if you have one, until you cancel it in the store | Varsa, ödənişli tarifiniz – onu tətbiq mağazasında ləğv edənə qədər | ご利用中の有料プラン（ストアで解約するまで） | AZ dash keeps it a noun phrase. **Native:** is the dash natural, or would a comma read better? | — | List item | wrap | LEGAL, GL G72 | 2 |
| 57 | `me.privacy.deleteAccount.exportLine` | To keep a copy, export your data first. | Nüsxəsini saxlamaq istəsəniz, əvvəlcə məlumatlarınızı ixrac edin. | 控えを残したい場合は、先にデータを書き出してください。 | Link text: AZ "məlumatlarınızı ixrac edin", JA 「データを書き出して」. **Native:** is "ixrac" (export) understood by older users? | — | Line with a link to Export my data | wrap | LEGAL, LATER | 2 |
| 58 | `me.privacy.deleteAccount.undoLine` | This can't be undone. | Bunu geri qaytarmaq mümkün deyil. | この操作は取り消せません。 | As row 22 | — | Last line before the buttons | short | LEGAL | 3 |
| 59 | `me.privacy.deleteAccount.continue` | Continue | Davam edin | 次へ | G75 | — | Footer button | short | GL G75 | 3 |
| 60 | `me.privacy.deleteAccount.cancel` | Cancel | Ləğv edin | キャンセル | Fine | — | Footer button | short | — | 3 |
| 61 | `me.privacy.deleteAccount.confirmTitle` | Delete your account now? | Hesabınız indi silinsin? | アカウントを今すぐ削除しますか？ | Fine | — | Step 2 dialog title | short | LEGAL | 2 |
| 62 | `me.privacy.deleteAccount.confirmBody` | Everything is deleted from this phone straight away. This can't be undone. | Hər şey bu telefondan dərhal silinəcək. Bunu geri qaytarmaq mümkün deyil. | このスマートフォンから、すべてのデータがすぐに削除されます。この操作は取り消せません。 | **Q3 (a)** | — | Step 2 body, phone-only builds | wrap | LEGAL | 1 |
| 63 | `me.privacy.deleteAccount.confirmBodySignedIn` | Your information is deleted from this phone and our servers straight away, and from backup copies within 30 days. This can't be undone. | Məlumatlarınız bu telefondan və serverlərimizdən dərhal, ehtiyat nüsxələrdən isə 30 gün ərzində silinəcək. Bunu geri qaytarmaq mümkün deyil. | データは、このスマートフォンと当社のサーバーからすぐに削除され、バックアップからも30日以内に削除されます。この操作は取り消せません。 | **Q3 (a) and (b).** The two time points must stay apart | — | Step 2 body, signed-in builds | wrap | LEGAL, SI | 1 |
| 64 | `me.privacy.deleteAccount.confirm` | Delete account | Hesabı silin | アカウントを削除する | Fine | — | Dialog button (destructive) | 14 / 12; JA 10 full-width, may wrap at 200% if side by side | LEGAL, LEN | 2 |
| 65 | `me.privacy.deleteAccount.keep` | Keep account | Hesab qalsın | アカウントを残す | **Q8.** JA fine | — | Dialog button, as visible as Delete | short | LEGAL | 1 |
| 66 | `me.privacy.deleteAccount.working` | Deleting your account… | Hesabınız silinir… | アカウントを削除しています… | Fine | — | Working state | short | — | 3 |
| 67 | `me.privacy.deleteAccount.offlineTitle` | No internet connection | İnternet bağlantısı yoxdur | インターネットに接続されていません | Fine; about the phone, not the person | — | Offline state title | short | — | 3 |
| 68 | `me.privacy.deleteAccount.offlineBody` | To delete your account, connect to the internet and try again. Nothing was changed. | Hesabınızı silmək üçün internetə qoşulun və yenidən cəhd edin. Heç nə dəyişmədi. | アカウントを削除するには、インターネットに接続して、もう一度お試しください。何も変更されていません。 | Fine | — | Offline state body | wrap | LEGAL | 2 |
| 69 | `me.privacy.deleteAccount.failedTitle` | Your account wasn't deleted | Hesabınız silinmədi | アカウントは削除されませんでした | Fine | — | Failed state title | short | LEGAL | 2 |
| 70 | `me.privacy.deleteAccount.failedBody` | Something stopped it, and nothing was changed. You can try again. | Nəsə buna mane oldu və heç nə dəyişmədi. Yenidən cəhd edə bilərsiniz. | 何らかの理由で完了できなかったため、何も変更されていません。もう一度お試しください。 | As row 35 | — | Failed state body | wrap | LEGAL | 3 |
| 71 | `me.privacy.deleteAccount.unknownTitle` | We couldn't check if your account was deleted | Hesabınızın silinib-silinmədiyini yoxlaya bilmədik | アカウントが削除されたかどうか確認できませんでした | **Q2.** No full stop, like the other state titles | — | "Couldn't check" state title (no answer from the server) | 46 / 50; JA 25. AZ title 3 lines at 200% | LEGAL, SI, LEN | 1 |
| 72 | `me.privacy.deleteAccount.unknownBody` | We didn't hear back from our servers, so your account may already be deleted. Check your internet connection, then tap Try again to finish. | Serverlərimizdən cavab gəlmədi, ona görə hesabınız artıq silinmiş ola bilər. İnternet bağlantınızı yoxlayın, sonra başa çatdırmaq üçün “Yenidən cəhd edin” düyməsinə toxunun. | 当社のサーバーから応答がなかったため、アカウントはすでに削除されている可能性があります。インターネット接続を確認してから、「もう一度試す」をタップして完了してください。 | **Q2, Q7.** No "nothing was changed", no "error". Button name quoted exactly | AZ → `Serverlərimizdən cavab gəlmədi, ona görə hesabınız artıq silinmiş ola bilər. İnternet bağlantınızı yoxlayın, sonra başa çatdırmaq üçün «Yenidən cəhd edin» düyməsinə toxunun.` | "Couldn't check" state body | 145 / 190 (+31%) | LEGAL, SI, LEN | 1 |
| 73 | `me.privacy.deleteAccount.wipeFailedTitle` | Your account is deleted | Hesabınız silindi | アカウントを削除しました | Same as row 75 | — | "Partly deleted" state title | short | LEGAL | 2 |
| 74 | **Replaced by [batch 21](native-review-batch-21.md) row 17, don't send.** `me.privacy.deleteAccount.wipeFailedBody` | Some of your information is still on this phone. Tap Try again to finish deleting it. If you close the app instead, it finishes the next time you open it. | Məlumatlarınızın bir hissəsi hələ də bu telefondadır. Silməni başa çatdırmaq üçün “Yenidən cəhd edin” düyməsinə toxunun. Tətbiqi bağlasanız, silmə onu növbəti dəfə açanda başa çatacaq. | 一部の情報が、まだこのスマートフォンに残っています。「もう一度試す」をタップすると、削除が完了します。アプリを閉じた場合は、次に開いたときに完了します。 | **Q7.** AZ last sentence: is "silmə onu növbəti dəfə açanda başa çatacaq" clear about who opens what? | AZ → `Məlumatlarınızın bir hissəsi hələ də bu telefondadır. Silməni başa çatdırmaq üçün «Yenidən cəhd edin» düyməsinə toxunun. Tətbiqi bağlasanız, silmə onu növbəti dəfə açanda başa çatacaq.` | "Partly deleted" state body | 155 / 190 (+23%) | LEGAL, LEN | 1 |
| 75 | `me.privacy.deleteAccount.doneTitle` | Your account is deleted | Hesabınız silindi | アカウントを削除しました | Fine | — | Done state title | short | LEGAL | 2 |
| 76 | `me.privacy.deleteAccount.doneBody` | Everything To-the-100 saved on this phone has been deleted. | To-the-100 tətbiqinin bu telefonda saxladığı hər şey silindi. | To-the-100がこのスマートフォンに保存していたデータは、すべて削除されました。 | Fine | — | Done state body, phone-only builds | wrap | LEGAL | 2 |
| 77 | `me.privacy.deleteAccount.doneBodySignedIn` | Your information has been deleted from this phone and our servers. Backup copies are deleted within 30 days. | Məlumatlarınız bu telefondan və serverlərimizdən silindi. Ehtiyat nüsxələr 30 gün ərzində silinir. | データは、このスマートフォンと当社のサーバーから削除されました。バックアップは30日以内に削除されます。 | **Q3 (b).** AZ "silinir" (present): does it read as "will be deleted within 30 days" for this account, not as a general habit? | — | Done state body, signed-in builds | wrap | LEGAL, SI | 1 |
| 78 | `me.privacy.deleteAccount.donePlanLine` | Your paid plan in {store} is still active. To stop paying, cancel it there. | {store} vasitəsilə aldığınız ödənişli tarif hələ də aktivdir. Ödənişi dayandırmaq üçün tarifi orada ləğv edin. | {store}で購入した有料プランは、まだ有効です。お支払いを止めるには、{store}で解約してください。 | JA names the store twice instead of 「そちらで」, which is vaguer | — | Done state, only when a paid plan is known | wrap | LEGAL, PH, GL G72 | 1 |
| 79 | `me.privacy.deleteAccount.done` | Done | Hazırdır | 完了 | G75 button | — | Button | short | GL G75 | 3 |
| 80 | `me.privacy.deleteAccount.deletedNotice` | Your account is deleted. | Hesabınız silindi. | アカウントを削除しました。 | **Q4** context: shown once on the first onboarding screen, only if deletion finished when the app started | — | Notice on onboarding screen 1 | short | LEGAL | 2 |
| 81 | `me.privacy.deleteAccount.retry` | Try again | Yenidən cəhd edin | もう一度試す | Must match the quoted name in rows 72 and 74 exactly | — | Button | 9 / 17 | LEN | 3 |
| 82 | `me.privacy.deleteAccount.notNow` | Not now | İndi yox | あとで | G74 | — | Button | short | GL G74 | 3 |

---

## 6. App lock

App lock is an optional setting in Me → Privacy and data. When it's on, the app asks for the phone's own screen lock (passcode, face or fingerprint) when it opens, or after 1 minute away. Everyone can see the row; only people who turn it on see the lock screen.

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 83 | `appLock.title` | To-the-100 is locked | To-the-100 kilidlidir | To-the-100はロックされています | AZ "kilidlidir" (a state), not "kilidlənib" or "bloklanıb" (sounds like a ban) | — | Lock screen heading | short | GL G104 | 2 |
| 84 | `appLock.unlock` | Unlock | Kilidi açın | ロックを解除する | Never used for payment (G79) | — | Lock screen button, full width | 6 / 11 | GL G104 | 2 |
| 85 | `appLock.stillLocked` | Still locked. Tap Unlock to try again. | Hələ də kilidlidir. Yenidən cəhd etmək üçün “Kilidi açın” düyməsinə toxunun. | まだロックされています。もう一度試すには、「ロックを解除する」をタップしてください。 | **Q7.** No blame, no count of tries | AZ → `Hələ də kilidlidir. Yenidən cəhd etmək üçün «Kilidi açın» düyməsinə toxunun.` | Lock screen, after a cancelled or failed unlock | 38 / 78 (+105%); 3 lines at 200%: the button must still be on the first screen at 360 × 800 | LEN | 1 |
| 86 | `appLock.needsScreenLock` | To use app lock, first set up a screen lock on your phone. | Tətbiq kilidindən istifadə etmək üçün əvvəlcə telefonunuzda ekran kilidi quraşdırın. | アプリのロックを使うには、先にスマートフォンの画面ロックを設定してください。 | **Native (JA):** 「画面ロック」 is the Android word; iPhone users say 「パスコード」. Is 「画面ロック」 clear to both (G105)? | — | Under the setting, when the phone has no screen lock | 58 / 85 (+47%) | GL G104, G105, LEN | 1 |
| 87 | `appLock.turnedOffNotice` | App lock is off because this phone has no screen lock now. You can turn it on again in Me after you set one up. | Bu telefonda artıq ekran kilidi olmadığı üçün tətbiq kilidi söndürülüb. Ekran kilidini quraşdırandan sonra onu Profil bölməsində yenidən aça bilərsiniz. | このスマートフォンに現在、画面ロックが設定されていないため、アプリのロックはオフになっています。画面ロックを設定したあと、マイページから、またオンにできます。 | "now" = "artıq" (no longer) / 「現在」. "Me" = "Profil bölməsində" / 「マイページから」 | — | One-time notice with an OK button, after the phone's screen lock was removed | 113 / 150 | GL G95, G104, G105, LEN | 2 |
| 88 | `me.privacy.appLock.row` | App lock | Tətbiq kilidi | アプリのロック | G104 | — | Setting row label | short | GL G104 | 3 |
| 89 | `me.privacy.appLock.helper` | Asks for your phone's screen lock when you open the app, or come back after 1 minute away. | Tətbiqi açanda və ya ondan çıxıb ən azı 1 dəqiqə sonra qayıdanda telefonunuzun ekran kilidini istəyir. | アプリを開いたときや、1分以上離れてから戻ったときに、スマートフォンの画面ロックを求めます。 | It locks at exactly 60 seconds, so "ən azı 1 dəqiqə" / 「1分以上」 is exact | — | Helper under the row | 88 / 103 | GL G105, LEN | 2 |
| 90 | `common.ok` | OK | Oldu | OK | **Q9.** JA 「OK」 is what Japanese system dialogs use | — | Single button on one-line notices (first use: row 87) | short | GL G106 | 2 |

---

## 7. Smoke-free: Day 1 and when points start

All **HW**: Dr. Fatima needs an English back-translation of any change. Nothing here may sound like a judgement about smoking, or like a test the person could fail. Points rise in steps (at 1, 5 and 15 years), not every year.

**Superseded (2 Dec 2026):** rows 93, 94 and 98 changed in #140. Review [batch 5](native-review-batch-5.md) rows 9, 10 and 16 instead, and skip these three here.

**Replaced (1 Jan 2027, RF-285):** the text of row 91 changed. Review [batch 36](native-review-batch-36.md) row 3 instead, and skip it here.

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 91 | **Replaced by [batch 36](native-review-batch-36.md) row 3 (1 Jan 2027), don't send it.** `pillar.smokeFree.risesEachYear` | Your points go up at 1, 5 and 15 years after quitting. Nothing else to add here. | Tərk etdikdən 1, 5 və 15 il keçəndə xallarınız artır. Burada başqa heç nə əlavə etməyiniz lazım deyil. | やめてから1年、5年、15年の節目に、点数が上がります。ここで追加するものは、ほかにありません。 | "keçəndə" / 「節目に」 say it happens at those points. No suffix on the numbers | — | Smoke-free area detail, people who have quit | wrap | HW | 2 |
| 92 | `pillar.smokeFree.pointsFromQuit` | Points start the day after your quit date and rise over the years after. | Xallar tərk etmə tarixinizin ertəsi günü başlayır və sonrakı illərdə artır. | 点数は禁煙開始日の翌日から入りはじめ、その後、年がたつにつれて上がっていきます。 | "ertəsi günü" / 「翌日から」 = from the next day, not "until the end of the next day" | — | Smoke-free area detail, quit plan running | wrap | HW, GL G53 | 1 |
| 93 | `pillar.smokeFree.quitDayOne` | Day 1 of your quit plan. Your Smoke-free points start tomorrow, after your first full day. | Tərk etmə planınızın 1-ci günü. Tütünsüz sahəsi üzrə xallarınız sabah, ilk tam gününüz bitəndən sonra başlayır. | 禁煙プラン1日目です。明日から、「たばこなし」の点数が入りはじめます。最初のまる1日を終えてからのスタートです。 | Area name "Tütünsüz" / 「たばこなし」 (G11) with no suffix on it. JA 「〜からのスタートです」 keeps it a start, not a wait. **Native:** warm and encouraging without praise? | — | Smoke-free area detail, on the quit date | 90 / 111; JA 3-4 lines at 200% | HW, GL G11, G53, LEN | 1 |
| 94 | `pillar.smokeFree.pointsStartTomorrow` | Points start tomorrow, after your first full smoke-free day. | Xallar sabah, ilk tam tütünsüz gününüz bitəndən sonra başlayır. | 明日から、点数が入りはじめます。禁煙して最初のまる1日を終えてからのスタートです。 | Replaces row 92 on day 1 only. AZ "tütünsüz gün" lower case (G54). JA avoids 「たばこを吸わずに過ごす最初の1日」, which reads like a condition | — | Smoke-free area detail, on the quit date | 60 / 63 | HW, GL G54 | 1 |
| 95 | `pillar.smokeFree.home.noOne` | Your answer: no one smokes inside your home | Cavabınız: evinizdə heç kim tütün çəkmir | 回答：家の中でたばこを吸う人はいません | "tütün", not "siqaret" (includes hookah, G11). Lower case after the AZ colon | — | Smoke-free area detail | short | HW | 2 |
| 96 | `pillar.smokeFree.home.someone` | Your answer: someone smokes inside your home | Cavabınız: evinizdə kimsə tütün çəkir | 回答：家の中でたばこを吸う人がいます | As row 95; neutral, no blame | — | Smoke-free area detail | short | HW | 2 |
| 97 | `focusIdea.smokeFree.smokeFreeHome` | Talk with the people you live with about smoking outside | Evdəkilərlə bayırda tütün çəkmək barədə danışın | 一緒に暮らす人と、たばこは家の外で吸うよう話し合う | "evdəkilər" / 「一緒に暮らす人」 cover people who aren't family. **Native (AZ):** does "bayırda" clearly go with "tütün çəkmək" (smoking outside), not with "danışın" (talk outside)? | — | Weekly focus idea, only when someone smokes at home. Never in notifications | 57 / 48; JA 26 | HW, GL G11, G41 | 1 |
| 98 | `scoreInfo.smokeFreeQuit` | For people who smoke, this area counts 0 points until the day after their quit date. From then it gives part of the points, with more after 1, 5 and 15 years. | Tütün çəkənlər üçün bu sahə tərk etmə gününə qədər, o gün də daxil olmaqla, 0 xal verir. Ertəsi gündən etibarən xalların bir hissəsini verir. Tərk etmə tarixindən 1, 5 və 15 il keçəndə xal daha da artır. | たばこを吸う人の場合、この項目は禁煙開始日の当日まで0点です。翌日から点数の一部が入り、1年、5年、15年たつと、さらに増えます。 | Translated by meaning, as Dr. Fatima asked: 0 up to and including the quit date, points from the next day. A literal "until the day after" could be read as "until the end of the next day" | — | How your score works, Smoke-free row. General method text | 170 / 205 | HW, LEN | 1 |

---

## 8. Length at 200% text

AZ runs up to about 40% longer than English, and more on short lines. Malik, please screenshot these at 200% on a 360 × 800 phone, in AZ and JA:

| Row | Where | Risk |
|---|---|---|
| 85 | Lock screen | AZ +105%, 3 lines under the title; the Unlock button must stay on the first screen |
| 86, 87, 89 | App lock row and notices | AZ +17% to +47%; wraps, check nothing is cut |
| 1 | Health-off dialog | AZ 340 characters; the dialog must scroll and both buttons stay reachable |
| 21 | Delete health, step 1 | AZ about 8 lines; scrolls |
| 13, 50 | Deletion lists | AZ +42% and +47%; list items wrap |
| 42, 43 | Delete account, step 1 | The paid-plan notice must be on the first screen at 200%, above the fold |
| 71, 72, 74 | "Couldn't check" and "partly deleted" | AZ title 3 lines; bodies +23% to +31% |
| 64, 65 | Delete account dialog | JA 「アカウントを削除する」 may wrap if the buttons sit side by side |
| 36, 81 | Try again | AZ 17 vs 9 characters; full-width footer button, should fit |
| 93, 98 | Smoke-free | JA 3-4 lines; AZ 205 characters |

---

## 9. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments): one line per row you want to comment on. Rows you don't list count as `OK`. Write `OK`, `→ new text` with a reason, or `?` with a question. Answer Q1-Q9 by number. Give an English back-translation for every **LEGAL** or **HW** row you change.

| # or Q | AZ native | AZ back-translation (LEGAL, HW rows) | JA native | JA back-translation (LEGAL, HW rows) |
|---|---|---|---|---|
| | | | | |

---

## 10. For the team

### 10.1 For Sulaman: locale-file fixes (`az.ts`; after the AZ reviewer answers Q7)

- **AZ quote marks** (Q7): rows 72, 74, 85, from “…” to «…». The "Proposed fix" column has the exact values.
- **Outside this batch, same change:** `aiConsent` agreement line in `az.ts` ("“Razıyam, davam edin” düyməsinə toxunmaqla …") → «Razıyam, davam edin». It's LEGAL text, so change it in the same PR as the others.
- Rows 28 and 65 (Q8) and 90 (Q9) may change after review; I'll send the values.

### 10.2 For Halimat: English

- **Row 93-94 ("tomorrow"):** `restartLine` drops "tomorrow" because between 00:00 and 03:59 it points to the wrong day. The Day 1 lines still say "tomorrow". If someone sets their quit date to "Today" at 01:00, is "tomorrow" still right for when Smoke-free points start? Please check with Hirao (#118: "quit date scores 0 until the next check-in day") and Dr. Fatima. Not a question for the native reviewers.
- **Q4:** if the JA reviewer finds 「最初の画面」 unclear, should the English also say "as if you'd just installed it"? Your call.

### 10.3 For Dr. Fatima: health wording

- Back-translations will come for any change to rows 1, 7-14, 21 and 91-98.
- Row 12 (wheelchair) and row 97 (smoking at home): neutral and respectful in both languages?

### 10.4 Proposed glossary addition (I'll add it once the AZ reviewer answers Q7; batch 5 Q10 covers the same question)

| ID | English | Azerbaijani | Japanese | Rule |
|---|---|---|---|---|
| G109 (was proposed as G107; G107 and G108 are now "vape-free", #140) | Quoting a button name in a sentence ("Tap Try again") | «Yenidən cəhd edin» düyməsinə toxunun | 「もう一度試す」をタップ | Quote the button text exactly as on the button. AZ «…» (to be confirmed, Q7), JA 「…」, EN no quotes |

### 10.5 Decisions needed (after review)

1. **AZ quote marks:** «…» everywhere (Q7).
2. **AZ "keep" button style** for delete dialogs: "Silməyin" or "… qalsın" (Q8).
3. **JA store-page word:** one 「サブスクリプション」, or per-store wording (Q5).
4. **JA family-plan line:** 「ご家族」 or 「参加している方」 (Q6; ships with Family).

### 10.6 Strings that most need the native reviewer

1. **Money:** rows 42, 43, 46, 56, 78 (the paid plan isn't cancelled by deleting; how to stop paying).
2. **What can't be undone and when:** rows 26, 62, 63, 77 (Q3), and 71-72 (Q2, "couldn't check").
3. **Time points:** row 21 (Q1) and rows 92-94, 98 (when Smoke-free points start).
4. **Lists people read before they delete:** rows 7-20 and 49-56.
5. **App lock:** rows 85-87 (the lock screen and why it turned off).
6. **Longest AZ lines at 200%:** rows 85, 1, 21, 50, 72, 74 (section 8).

# To-the-100: native review, batch 8 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 2 (6 Dec 2026: status corrected and the batch applied, RF-46, RF-07, RF-48). 1 (4 Dec 2026, round 26) |
| Owner | Seima (localisation). Health wording also goes to Dr. Fatima; English questions to Halimat; locale-file changes to Seima, string keys to Sulaman |
| Last updated | 6 December 2026 |
| Strings | **36 rows to review** (plus 4 existing lines for context, rows 37-40). Section 3: the two reminder texts, the Android channel name and the weekly review time lines (rows 1-5). Section 4: the onboarding version of the automatic Need help sheet (rows 6-7) and a check of the log version already in the app (rows 8-9). Section 5: focus detail, the change-focus picker lines and two focus ideas (rows 10-40) |
| English | Final. Halimat wrote it; Dr. Fatima signed it off on 4 Dec ([rulings 5](../compliance/self-harm-sheet-rulings-2026-12-04.md#5-sign-offs-on-halimats-round-26-copy-pr-194) for sections 3 and 5). **Section 4 (rows 6-7) was signed only on 6 Dec** ([review sprint rulings 1](../compliance/review-sprint-rulings-2026-12-06.md#1-rf-07-the-onboarding-answer-sheet-english-signed)); before that, need-help 4.3.1 still said it was waiting (corrected 6 Dec, RF-48) |
| Status | **Drafts by Seima (AI language reviewer). In `az.ts` / `ja.ts` since 6 Dec** (RF-46, RF-07): rows 1-3, 6-7 and 10-36. **Not applied:** rows 4-5 (the `timeHelper` / `timeOutside` keys aren't in `en.ts` yet; I add them when Sulaman adds the keys), and rows 8-9 (text already in the app; the AZ change in row 8 waits for Dr. Fatima). **Row 6 AZ went in differently** (see section 4 note). **Dr. Fatima checks the AZ/JA of rows 1-2, 6-9, 21, 35 and 36 before this goes to the reviewers** (rulings 5.1 condition 3; review sprint rulings 1). **Not sent. Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Related | [Batch 1](native-review-batch-1.md) (reviewer brief), [batch 7](native-review-batch-7.md) (Need help country lines), [glossary](../process/glossary.md) G16, G39, G40, G41, G74, G75, G109, [notifications "Reminder copy (round 26)"](../design/notifications.md#reminder-copy-round-26), [need-help 4.3.1 and 7.1](../design/need-help.md#431-onboarding-screen-1-the-sheet-over-an-answer-not-a-log-answers-maliks-sf2-4-dec-2026), [focus detail 8-10](../design/focus-detail.md#9-english-copy-for-dr-fatimas-sign-off), [compliance 2.3](../compliance/compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads) |

This is the eighth set of strings for our two native reviewers. It has three parts:

1. **Reminders** (section 3): the text that shows on the lock screen for the daily check-in and the weekly review. Short, neutral, the same for everyone.
2. **Need help sheet in onboarding** (section 4): if someone types explicit self-harm words in the "Something else" answer on the first onboarding screen, the Need help sheet opens. These two lines say their answer is safe and lead back to it.
3. **Focus detail** (section 5): the screen where someone marks this week's focus as done, sees which days counted, undoes a wrong tap and changes the focus.

The English is final. The Azerbaijani and Japanese are mine (Seima, an AI language reviewer). **A native speaker has to check all of it before anything ships to users.**

---

## 1. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary, no suffix on placeholders, how to send comments back). New in this batch:

1. **Reminders are read on a lock screen, maybe by someone else.** They must say nothing about health, drinks, smoking, mood, sleep, weight or the score; no numbers, names, "missed" or exclamation marks. They should feel like a calm, open door, never a nudge or a telling-off. Length limits: **AZ 65, JA 30 characters**, one full sentence ending in a full stop (JA 「。」), so it still reads as complete if the phone cuts it.
2. **Section 4 is read in a very hard moment.** Calm, plain, warm; nothing that says "we noticed" or "we detected"; nothing clinical. Rows 6-9 are **health wording (HW)**: give an **English back-translation** for every change, for Dr. Fatima.
3. **Focus detail must never make anyone feel behind.** No "missed", "only", "left", "streak", "goal", no praise ("great job", "well done"), no exclamation marks. "0 of 5 days" is a plain fact.
4. **Glossary words:** check-in = "gündəlik qeyd" / 「今日のチェック」 (G39); weekly review = "həftəlik icmal" / 「週のふりかえり」 (G40); this week's focus = "həftənin hədəfi" / 「今週の目標」 (G41); alcohol = "spirtli içki" / 「お酒」 (G16). Undo is already "Geri qaytarın" / 「元に戻す」 in the app (snap confirm), and reminders are "xatırlatma" / 「お知らせ」 everywhere else.
5. **Button names in sentences** (G109): AZ uses “…” here, as in the newest AZ lines; the «…» question from batches 4 and 5 is still open and will change all of them at once. JA always 「…」.
6. **Where to see it:**
   - Reminders: Me → Notifications, set the check-in reminder to a minute from now, lock the phone. Malik can show the weekly review one.
   - Section 4: a test build, first onboarding screen, "Something else", a test phrase from Malik's list. Malik will show it; please don't try phrases on your own phone.
   - Focus detail: Home → this week's focus card. Malik can seed a focus with counted days and steps.

---

## 2. How to read the tables

As [batch 6 section 2](native-review-batch-6.md#2-how-to-read-the-tables). Flags: HW = health wording (Dr. Fatima), NR = needs native review first, GL = glossary term, LEN = length risk, PZ = placeholder. Length = characters EN / AZ / JA, approximate. Pri: 1 = check first. "Proposed" columns are my drafts; nothing here is in the files except rows 8-9.

---

## 3. Reminders and the weekly review time

Rulings 5.1: no title (the phone shows "To-the-100" above the text); the same text every time, for everyone, even when "Show details in notifications" is on. The text is in the app's language.

| # | Key | English | AZ proposed | JA proposed | Seima's notes | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `notifications.checkIn.body` | Your check-in is ready when you are. | Hazır olanda gündəlik qeydinizi doldura bilərsiniz. | 今日のチェックは、いつでも始められます。 | **R1, R2.** AZ puts "when you're ready" first, so the choice is the person's. Back-translation AZ: "When you're ready, you can fill in your daily check-in." JA: "You can start today's check any time." JA has no 準備 here so the two reminders don't sound identical, and ます keeps it polite without 「ください」 (no request) | Lock screen, daily at the person's time | 36 / 51 (limit 65) / 20 (limit 30) | GL G39 | 1 |
| 2 | `notifications.weeklyReview.body` | Your week is ready to look back on. | Həftənizə nəzər salmaq üçün icmalınız hazırdır. | 週のふりかえりの準備ができました。 | **R3.** Both avoid "this week" (bu həftə, 今週): the review can come on a Monday, about the week before. Back-translation AZ: "Your review is ready for looking back on your week." JA: "Your weekly look-back is ready." | Lock screen, review day 18:00 or the person's time (08:00-21:29) | 35 / 47 / 17 | GL G40 | 1 |
| 3 | `notifications.channel.reminders` | Reminders | Xatırlatmalar | お知らせ | **R4.** Android shows it in the phone's notification settings for this app. Same words the app already uses for reminders (`me.privacy.deleteHealth.deleted.settings`, `account.signOut.settingsLine`) | Android settings only | 9 / 13 / 4 | GL | 2 |
| 4 | `settings.notifications.review.timeHelper` (renamed F7Q1, 12 Dec) | Any time between {from} and {to} | {from} ilə {to} arası istənilən vaxt | {from}から{to}までのお好きな時間 | **R5.** No full stop (a helper line, as EN). AZ uses the glossary range pattern "{from} ilə {to} arası" (rule 4), so no ending touches a time. `{from}` 08:00, `{to}` 21:30, in the locale's time format | Under the time row in Me → Notifications, always shown | 32 / 36 / 21 (with times) | PZ | 2 |
| 5 | `settings.notifications.review.timeOutside` (renamed F7Q1, 12 Dec) | Choose a time between {from} and {to}. | {from} ilə {to} arası bir vaxt seçin. | {from}から{to}までの時間を選んでください。 | **R5.** Android only, replaces row 4 after a pick outside the window; read aloud by the screen reader. Not an error: no AZ "xəta", "yanlış"; no JA 「エラー」「無効」 | Same place as row 4 | 38 / 38 / 22 (with times) | PZ | 2 |

### 3.1 Questions for these rows

| Q | Rows | Language | Question |
|---|---|---|---|
| R1 | 1 | AZ | (a) On a lock screen, with no app around it, is "Gündəlik qeydiniz" clear as the app's daily check-in? (b) Is "doldura bilərsiniz" (fill in) natural, or would "edə bilərsiniz" / "keçə bilərsiniz" fit better? (c) Could "Hazır olanda" be read as "when it (the check-in) is ready"? The other option keeps "is ready" but is near the limit: "Gündəlik qeydiniz hazırdır, istədiyiniz vaxt doldura bilərsiniz." (64 of 65; "Your daily check-in is ready; you can fill it in whenever you like"). Which feels calmer, with no pressure? |
| R2 | 1 | JA | (a) 「いつでも始められます」: open and kind, or does it read like an advert? (b) Would 「ご都合のよいときに、今日のチェックができます。」 (22) sound better for someone of 65? (c) Is 「今日のチェック」 clear on a lock screen? |
| R3 | 2 | AZ, JA | AZ "nəzər salmaq" (to look over) or "geri baxmaq" (to look back)? JA 「準備ができました」: natural for an app, or too formulaic? Alternative 「週のふりかえりを、いつでも始められます。」 (20), parallel to row 1 |
| R4 | 3 | JA | 「お知らせ」 matches the app's other reminder lines, but many apps call this channel 「リマインダー」. In Android's list for one app, which is clearer? (If we add a second channel later, 「お知らせ」 may be too general.) |
| R5 | 4, 5 | AZ, JA | AZ "08:00 ilə 21:30 arası istənilən vaxt": natural? JA 「お好きな時間」 or 「08:00〜21:30の間で設定できます」? |

---

## 4. Need help sheet: onboarding answer (new) and the log version (check)

Need-help 4.3.1: on the first onboarding screen the person is answering "What do you want to stay healthy for?", not logging food, so the sheet says "answer" where the log version says "log". The sheet is otherwise the same. The two versions **must match word for word apart from that noun**, in every language.

**Applied 6 Dec (RF-07), with one difference for AZ.** Row 8's proposed AZ change waits for Dr. Fatima, so the AZ log line in the app still opens "Özünüzü indi çox çətin hiss edirsinizsə". To keep the two versions matching, the files have row 6 and row 7 built from the lines in the app now: `lineAnswer` "Özünüzü indi çox çətin hiss edirsinizsə, kiminləsə danışa bilərsiniz. Cavabınız yerindədir, istədiyiniz vaxt ona qayıda bilərsiniz." and `backAnswer` "Cavaba qayıdın" (as "Qeydə qayıdın"). If Dr. Fatima and the reviewer accept the row 8 proposal (A1) or "your" (A2), all four AZ keys change in one PR to the texts in rows 6-9. JA went in exactly as rows 6-7.

| # | Key | English | AZ | JA | Seima's notes | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 6 | `help.auto.lineAnswer` **new** | If things feel very hard right now, you can talk to someone. Your answer will be here when you're ready. | İndi hər şey sizə çox ağır gəlirsə, kiminləsə danışa bilərsiniz. Cavabınız burada qalır, hazır olanda ona qayıda bilərsiniz. | いま、とても苦しいと感じているなら、話を聞いてくれる人がいます。回答はそのまま残っているので、いつでも戻れます。 | **A1, A3.** AZ follows my proposed fix to row 8 (below), with "Cavabınız" for "Qeydiniz" (Halimat's hint). Back-translation AZ: "If everything feels very heavy for you now, you can talk to someone. Your answer stays here; you can come back to it when you're ready." JA: "If you feel it's very hard right now, there are people who will listen. Your answer is kept as it is, so you can go back any time." JA 「回答」 as onboarding already uses (「回答はこのスマートフォンに残っています」) | First line read when the sheet opens over onboarding screen 1 | 104 / 124 (+19%) / 55. AZ about 4 lines at 200% | HW, NR, LEN | 1 |
| 7 | `help.auto.backAnswer` **new** | Back to my answer | Cavabınıza qayıdın | 回答に戻る | **A2.** Back-translation AZ "Go back to your answer"; JA "Go back to the answer". Goes back to screen 1 with the text as typed, editable | Secondary button, bottom of the sheet | 17 / 18 / 5 | HW, NR | 1 |
| 8 | `help.auto.line` (in the app, Sulaman's draft) | If things feel very hard right now, you can talk to someone. Your log will be here when you're ready. | **Now:** Özünüzü indi çox çətin hiss edirsinizsə, kiminləsə danışa bilərsiniz. Qeydiniz yerindədir, istədiyiniz vaxt ona qayıda bilərsiniz. **Proposed:** İndi hər şey sizə çox ağır gəlirsə, kiminləsə danışa bilərsiniz. Qeydiniz burada qalır, hazır olanda ona qayıda bilərsiniz. | **Now (keep):** いま、とても苦しいと感じているなら、話を聞いてくれる人がいます。記録はそのまま残っているので、いつでも戻れます。 | **A1.** AZ: "Özünüzü … çətin hiss edirsinizsə" is a calque of "feel hard" and reads oddly ("if you feel yourself difficult"); "özünüzü pis hiss etmək" would mean feeling physically unwell. "hər şey sizə çox ağır gəlirsə" ("if everything feels very heavy to you") is how people say it. "hazır olanda" brings back "when you're ready", which the draft lost. Back-translation of the proposal: "If everything feels very heavy for you now, you can talk to someone. Your log stays here; you can come back to it when you're ready." JA: natural and calm; keep (苦しい on purpose, need-help 7.1 note) | Voice and "Type it" logs | 102 / 123 / 55 | HW, NR, LEN | 1 |
| 9 | `help.auto.back` (in the app, Sulaman's draft) | Back to my log | **Now:** Qeydə qayıdın. **Option:** Qeydinizə qayıdın | **Now (keep):** 記録に戻る | **A2.** AZ is fine as it is. If the reviewer prefers "Cavabınıza qayıdın" in row 7 (with "your"), row 9 should become "Qeydinizə qayıdın" so the pair matches | As row 7, log version | 14 / 13 or 17 / 5 | HW, NR | 2 |

### 4.1 Questions for these rows

| Q | Rows | Language | Question |
|---|---|---|---|
| A1 | 6, 8 | AZ | (a) Which opening is more natural and gentle: "Özünüzü indi çox çətin hiss edirsinizsə" (in the app now) or "İndi hər şey sizə çox ağır gəlirsə" (proposed)? (b) "…burada qalır, hazır olanda ona qayıda bilərsiniz": calm, and clear that nothing is lost? (c) Anything that sounds like the app noticed or judged something? |
| A2 | 7, 9 | AZ | "Cavaba qayıdın" / "Qeydə qayıdın" (no "your") or "Cavabınıza qayıdın" / "Qeydinizə qayıdın" (with "your")? One style for both |
| A3 | 6, 7 | JA | 「回答」 for the "why" answer in onboarding: natural, or does it sound like a survey form? Alternative 「入力した内容」 (what you typed). If you change it, change both rows |

---

## 5. Focus detail, the change-focus picker and two focus ideas

Dr. Fatima signed off all of focus-detail section 9 (rulings 5.2-5.4), including the 7,000-step idea and "An alcohol-free day". Keys without a prefix start with `focusDetail.`. Existing words reused: "Həftənin hədəfi" / 「今週の目標」, "Hədəfi dəyişin" / 「目標を変更する」 (`pillar.changeFocus.confirm`), "Geri qaytarın" / 「元に戻す」, "Yenidən cəhd edin" / 「もう一度お試しください」, "Yadda saxlayın" / 「保存」, and the progress line `home.focus.days` ("Günlər: 3/5" / 「5日中3日」).

### 5.1 Done, counted, undo

| # | Key | English | AZ proposed | JA proposed | Seima's notes | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 10 | `.doneToday` | Done today | Bu gün etdim | 今日やりました | **F1.** The person's own words, like "Hesabım qalsın". Not G75 "Hazırdır" (that is the Done button that closes a step) and not "Tamamlandı" (a status) | Primary button, full width | 10 / 12 / 7 | GL G75 | 1 |
| 11 | `.doneYesterday` | Done yesterday | Dünən etdim | 昨日やりました | **F1.** Same pattern as row 10 | Secondary button, mornings only (until 12:00) | 14 / 11 / 7 | — | 1 |
| 12 | `.countedToday` | Counted for today | Bu gün sayıldı | 今日の分を数えました | **F2.** Not 「カウント」 katakana (spec 8). 「数えた日」 is already the app's phrase for counted days (`pillar.changeFocus.body`) | Line with a tick, after the tap | 17 / 14 / 10 | — | 2 |
| 13 | `.countedTodaySteps` | Counted for today from your steps | Addımlarınıza görə bu gün sayıldı | 歩数から今日の分を数えました | **F2.** Back-translation AZ "Today was counted from your steps"; JA "Counted today's from your step count" | Line with a tick, no Undo | 33 / 33 / 13 | — | 2 |
| 14 | `.countedYesterday` | Counted for yesterday | Dünən sayıldı | 昨日の分を数えました | **F2** | Line with a tick, mornings only | 21 / 13 / 10 | — | 2 |
| 15 | `.undo` | Undo | Geri qaytarın | 元に戻す | Same word as the Undo on the snap confirm sheet | Small text link, 48 pt touch area | 4 / 13 / 4 | — | 3 |
| 16 | `.undoTodayA11y` | Undo today | Geri qaytarın: bu gün | 今日の分を元に戻す | AZ follows the existing pattern "Geri qaytarın: {name}" | Screen reader label of row 15 | 10 / 21 / 9 | — | 3 |
| 17 | `.undoYesterdayA11y` | Undo yesterday | Geri qaytarın: dünən | 昨日の分を元に戻す | As row 16 | Screen reader label | 14 / 20 / 9 | — | 3 |
| 18 | `.announceCounted` | Counted. {progress} | Sayıldı. {progress} | 数えました。{progress} | `{progress}` is the rendered progress line: "Günlər: 4/5", 「5日中4日」 | Spoken after a Done tap | 19 / 19 / 6 + progress | PZ | 2 |
| 19 | `.announceUndone` | Not counted. {progress} | Geri qaytarıldı. {progress} | 元に戻しました。{progress} | **F3.** Not a literal "not counted" (AZ "Sayılmadı" can sound like "it failed to count"; JA 「数えませんでした」 the same). Both echo the Undo link. Back-translation: "Undone. {progress}" | Spoken after Undo | 23 / 27 / 8 + progress | PZ | 2 |

### 5.2 How it counts, dates, days

| # | Key | English | AZ proposed | JA proposed | Seima's notes | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 20 | `.howTap` | On each day you do it, tap Done today. | Etdiyiniz hər gün “Bu gün etdim” düyməsinə toxunun. | やった日は、「今日やりました」をタップしてください。 | Quotes row 10 exactly (G109). If row 10 changes, rows 20-22 change with it | Secondary line, tap habits | 38 / 51 / 25 | GL G109, LEN | 2 |
| 21 | `.howSteps` | Counts by itself on days with {steps} steps or more. You can also tap Done today. | {steps} və ya daha çox addım atdığınız günlər öz-özünə sayılır. “Bu gün etdim” düyməsinə də toxuna bilərsiniz. | {steps}歩以上歩いた日は、自動で数えます。「今日やりました」をタップすることもできます。 | **F4.** Signed off as written (rulings 5.2). `{steps}` is a formatted number (AZ from `Intl` "7.000", JA "7,000"); AZ puts "addım" after it, so no ending on the number. No "tövsiyə", 「推奨」 | Secondary line, step idea only | 81 / 109 (+35%) / 43 | HW, PZ, LEN | 1 |
| 22 | `.howOnce` | When you've done it, tap Done today. | Etdikdən sonra “Bu gün etdim” düyməsinə toxunun. | やったら、「今日やりました」をタップしてください。 | One-off ideas | Secondary line | 36 / 48 / 24 | GL G109 | 2 |
| 23 | `.until` | Until {date} | {date} tarixinədək | {date}まで | **F6.** AZ glossary pattern ("{date} tarixinədək"), no ending on the date. `{date}` weekday, day, month from `Intl` (AZ like "6 dekabr, bazar", JA 「12月6日(日)」 or 「12月6日日曜日」, Sulaman's format) | Secondary line | 12 / 18 + date / 2 + date | PZ | 2 |
| 24 | `.daysCounted` | Days counted: {days} | Sayılan günlər: {days} | 数えた日：{days} | AZ weekday names stay lower case after the colon ("bazar ertəsi, çərşənbə") | Secondary line, only with 1+ days | 20 / 22 / 6 + days. AZ wraps with long day names | PZ, LEN | 2 |
| 25 | `.daySeparator` | ", " | ", " | 「、」 | JA: no space after 「、」; no line break inside a weekday name | Joins weekday names | — | — | 3 |
| 26 | `.headerA11y` | This week's focus, {area}. {action}. | Həftənin hədəfi, {area}. {action}. | 今週の目標、{area}。{action}。 | As `home.focus.a11yLabel` | Screen reader heading | — | GL G41, PZ | 3 |

### 5.3 Errors and the change-focus picker

| # | Key | English | AZ proposed | JA proposed | Seima's notes | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 27 | `.saveError` | Couldn't save that. Try again. | Yadda saxlamaq alınmadı. Yenidən cəhd edin. | 保存できませんでした。もう一度お試しください。 | Same pattern as other save errors in the app | Line above the Done block, read aloud | 30 / 43 / 22 | — | 3 |
| 28 | `.loadError` | Couldn't load your focus. Try again. | Həftənin hədəfini açmaq alınmadı. Yenidən cəhd edin. | 今週の目標を読み込めませんでした。もう一度お試しください。 | As `pillar.detail.error` ("Bu sahəni açmaq alınmadı") | Load error state | 36 / 52 / 28 | GL G41 | 3 |
| 29 | `.nextSavedToast` | Next week's focus: {action} | Gələn həftənin hədəfi: {action} | 来週の目標：{action} | As `pillar.detail.focusSavedToast` | Toast after changing next week's focus | 27 / 31 / 6 + action | PZ | 3 |
| 30 | `home.focus.change` | Change focus | Hədəfi dəyişin | 目標を変更する | Same as `pillar.changeFocus.confirm` | Secondary button, end of the screen | 12 / 14 / 7 | GL G41 | 2 |
| 31 | `weeklyReview.focus.changeTitle` | Change this week's focus | Bu həftənin hədəfini dəyişin | 今週の目標を変更する | Heading in plain/imperative form, like the other picker titles | Picker title, change mode | 24 / 28 / 10 | GL G41 | 2 |
| 32 | `weeklyReview.focus.changeTitleNext` | Change next week's focus | Gələn həftənin hədəfini dəyişin | 来週の目標を変更する | — | Picker title after "Save my week" | 24 / 31 / 10 | GL G41 | 3 |
| 33 | `weeklyReview.focus.changeHelper` | Your new focus starts today. Days already counted stay counted. | Yeni hədəfiniz bu gün başlayır. Artıq sayılan günlər olduğu kimi qalır. | 新しい目標は今日から始まります。すでに数えた日は、そのまま残ります。 | Same message as `pillar.changeFocus.body` without the action. Back-translation AZ: "…Days already counted stay as they are." | Helper under the title | 63 / 71 / 33 | GL G41 | 2 |
| 34 | `weeklyReview.focus.changeHelperTomorrow` | Your new focus starts tomorrow. | Yeni hədəfiniz sabah başlayır. | 新しい目標は明日から始まります。 | — | Helper, after "Save my week" | 31 / 30 / 16 | — | 3 |

### 5.4 Two focus ideas (signed off with conditions)

Idea labels are plain strings (no placeholder) shown on Home, in the picker, area detail and the weekly review. JA ideas are verb phrases (「夕食後に10分歩く」); AZ ideas mix short phrases and Siz imperatives.

| # | Key | English | AZ proposed | JA proposed | Seima's notes | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 35 | `focusIdea.activity.steps` **new** | 7,000 steps or more in a day | Gündə 7.000 və ya daha çox addım | 1日7,000歩以上歩く | **F4.** Number written in each language's own format, and it must look the same as `{steps}` in row 21 on the same screen. AZ: `Intl` for Azerbaijani groups with a full stop (CLDR: "7.000"), not the "7 000" in focus-detail 10.4; I wrote "7.000" to match what the app shows. Sulaman's content test compares the digits with `measure.atLeast`, so it must ignore "." and ",". Dr. Fatima's condition: no "for a longer life", "linked to", "recommended" next to it (AZ "tövsiyə olunur", "uzun ömür"; JA 「推奨」「長生き」) | Idea label, Activity | 28 / 32 / 11 | HW, NR | 1 |
| 36 | `focusIdea.alcohol.oneMoreFreeDay` **changed** | An alcohol-free day | Spirtli içkisiz bir gün | お酒を飲まない日をつくる | **F5.** Was "One more alcohol-free day this week" (AZ "Bu həftə daha bir alkoqolsuz gün", JA 「今週、お酒を飲まない日を1日増やす」). Target is now 2 days, so it must read right with "Bu gün etdim" / 「今日やりました」 and "Günlər: 0/2" / 「2日中0日」. G16 "spirtli içki", お酒. Neutral: no "should", no AZ "içkini atın", "tərgidin"; no JA 「禁酒」「断酒」 (sound like quitting or treatment) | Idea label, Alcohol; not offered to the daily-drinking group (rulings 5.4) | 19 / 23 / 12 | HW, NR, GL G16 | 1 |

Rows 37-40 are the existing lines this section depends on, for context only (no change): `home.focus.days` "Günlər: {done}/#" / 「#日中{done}日」, `.startsToday`, `.reached` "… · bu həftəlik tamamlandı" / 「…・今週は達成」, `.startsTomorrow` "Sabah başlayır" / 「明日から」. Please read rows 10-14 and 18-19 next to them.

### 5.5 Questions for these rows

| Q | Rows | Language | Question |
|---|---|---|---|
| F1 | 10, 11 | AZ, JA | The main button records that the person did it today. AZ "Bu gün etdim" ("I did it today", first person) or "Bu gün edildi" ("done today")? JA 「今日やりました」, 「今日できた」 or 「今日は完了」? It should feel like a small, kind tick, not homework |
| F2 | 12-14 | AZ, JA | AZ "Bu gün sayıldı": clear that today counts towards the focus, or could it read "it was counted today"? JA 「今日の分を数えました」: natural, or 「今日の分を記録しました」 (記録 is also the word for food logs)? |
| F3 | 19 | AZ, JA | After Undo the screen reader says "Geri qaytarıldı. Günlər: 3/5" / 「元に戻しました。5日中3日」. Clear and neutral? |
| F4 | 21, 35 | AZ | Which do people in Azerbaijan read most easily for seven thousand: "7.000", "7 000" or "7000"? (The app's other step numbers come from the phone's number format; we'll match whatever you choose in both rows.) Is "addım atdığınız günlər" natural for "days with … steps"? |
| F5 | 36 | AZ, JA | AZ "Spirtli içkisiz bir gün" or "Alkoqolsuz bir gün" / "İçki içmədiyiniz bir gün"? ("alkoqolsuz" also means alcohol-free beer.) JA 「お酒を飲まない日をつくる」 or just 「お酒を飲まない日」? Both must sound supportive, never like a rule |
| F6 | 23 | AZ | "bazar, 6 dekabr tarixinədək" natural, or "Son gün: {date}" ("Last day: …") easier? |

---

## 6. Rows that depend on each other

| If a reviewer changes… | …then also change | Why |
|---|---|---|
| Row 10 (Done today) | Rows 20, 21, 22 (they quote it) | G109: the quoted name must be the button's exact text |
| Row 6 | Row 8, and the other way round | Same sentence, only "Cavabınız" / "Qeydiniz" (JA 「回答」 / 「記録」) differ |
| Row 7 (AZ "your" or not) | Row 9 | One style for the pair |
| AZ number format in row 35 | Row 21's `{steps}` (Sulaman formats it) | The two sit on the same screen |
| Row 15 (Undo) | Rows 16, 17, 19 and snap confirm's Undo | One word for Undo |
| Row 12 verb (数える / 記録) | Rows 13, 14, 18, 24, 33 and `pillar.changeFocus.body` | One verb for "counted" |
| Row 2 AZ "icmal" | Nothing new; it is G40 | Glossary |

---

## 7. For the team

- **Sulaman:** (1) when #196 merges, tell me; I apply rows 1-5 over your drafts, and rows 6-7 (and the row 8 change, if Dr. Fatima agrees) in the same PR. (2) Rows 21 and 35: format `{steps}` with `Intl.NumberFormat(locale)`; for `az` that should give "7.000" (CLDR group separator is "."). Please check what Hermes gives on a phone; if it is "7000" or "7 000", tell me and I'll match row 35. The content test that compares the label with `measure.atLeast` should strip "." "," and spaces. (3) Rows 20-22 quote row 10; if you build them from a shared button key, the quotes must still come from the string.
- **Dr. Fatima:** please check rows 1-2 (neutral, NT4), 6-9 (HW; row 8 has a proposed AZ change to text already in the app, with a back-translation) and 21, 35, 36 (HW) before the batch goes out. The alcohol safety note from rulings 5.4 isn't in this batch: I'll translate it once the advisor confirms the English.
- **Malik:** screenshots at 200% on 360 × 800: AZ rows 1-2 on a real lock screen (and the 64-character option in R1(c): does iOS or Android cut it?), AZ row 6 and 8 on the sheet, AZ rows 10 and 21 on focus detail ("Bu gün etdim" must be fully visible on the first screen, spec 8). JA: no break inside a weekday name in row 24.
- **Halimat:** row 19 and F3: AZ and JA say "Undone" rather than "Not counted". Fine with you? Row 2: both languages avoid "this week" because the review can land on a Monday.
- **Glossary (I'll add as `proposed` with the apply PR):** **G112** reminders (the setting and the Android channel) = AZ "xatırlatmalar", JA 「お知らせ」 (avoid AZ "bildiriş" for this; JA 「通知」 is the phone's word for all notifications). **G113** Done today / counted (focus days) = AZ "Bu gün etdim" · "sayıldı", JA 「今日やりました」 · 「数えました」 (avoid 「カウント」, "Hazırdır", "Tamamlandı"). **G114** Undo = AZ "Geri qaytarın", JA 「元に戻す」 (avoid AZ "Ləğv edin", JA 「取り消す」 as the link; 「取り消せません」 stays for "can't be undone"). G111 from batch 7 is still pending Q1.

### 7.1 Strings that most need the native reviewer

1. **Rows 6 and 8 (AZ):** the automatic Need help line, read at the hardest moment; the line in the app now has an unnatural opening (A1).
2. **Rows 1 and 2, both languages:** what people see on the lock screen every day; calm, no pressure, and row 1 AZ is near the 65-character limit (R1-R3).
3. **Row 36, both languages:** "An alcohol-free day" must sound supportive, never like a rule or treatment (F5).
4. **Rows 10-11, both languages:** the main button on focus detail; tone of a kind tick (F1).
5. **Rows 21 and 35 (AZ):** the number format for 7,000 (F4).

---

## 8. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments): one line per row you want to comment on. Rows you don't list count as `OK`. Write `OK`, `→ new text` with a reason, or `?` with a question. Answer R1-R5, A1-A3 and F1-F6 by number. Give an English back-translation for every **HW** row you change (rows 6-9, 21, 35, 36), and for rows 1-2.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

# To-the-100: native review, batch 5 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 1.1 (23 Dec 2026). **Ready to send, all 73 rows.** Rows 2 (AZ, JA) and 72 (JA): meaning checked by Dr. Fatima, 23 Dec 2026. Row 2 AZ depends on the reviewer's answer to Q11 (a), before the AZ text leaves the team: if "gündən-günə" reads as "more and more each day", use "Hazır olanda tərk etmə planı sizə hər gün kömək edəcək." Not a native-language approval. All 73 rows compared with `en.ts`, `az.ts` and `ja.ts` on 23 Dec: the text matches the app |
| Owner | Seima (localisation). Health rows also go to Dr. Fatima; English questions to Halimat; locale-file fixes to Sulaman |
| Last updated | 23 December 2026 |
| Strings | **73 rows**, all in the app's locale files on `main` (22a1faf, PR #140) and marked as needing native review: area detail and Home lines for the quit plan (16, including 3 that replace batch 4 rows 93, 94 and 98), setting the quit date and changing it (20), the plan screen (16), the stop sheet (13), the vaper lines in the check-in and weekly review (4), and four older weekly review lines whose AZ doesn't match the glossary (4, Dr. Fatima's S3, PR #144). Keys with a smoker and a vaper version (`{product, select, …}`) have one row for each version |
| Status | Everything here is `seima-reviewed` at most. **Nothing is native-approved.** I haven't edited `az.ts` or `ja.ts` for this batch. The "Proposed fix" column gives the exact new value for Sulaman, to apply after the reviewers answer |
| Related | [Batch 1](native-review-batch-1.md) (reviewer brief), [batch 4](native-review-batch-4.md) (Q7 quote marks, Q8 "keep" buttons), [glossary](../process/glossary.md) G11, G24, G39, G53-G55, G107, G108, [string inventory](string-inventory.md) rows 421, 518-523b, 585, 632-662, [quit-plan spec](../design/quit-plan.md) (sections 4, 5, 6, 7, 12), [vape quit-plan ruling](../compliance/vape-quit-plan-ruling-2026-12-02.md), [compliance 2.3](../compliance/compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads) |

This is the fifth set of strings for our two native reviewers. It covers the **quit plan**: a person who smokes or vapes picks a quit date, sees which day of the plan they are on, answers one daily question, and can change or stop the plan. From decision 59, the plan is for **vapers too**, with their own words.

The English is final: Halimat wrote it and Dr. Fatima signed off every health line (marked **HW**). The Azerbaijani and Japanese drafts are mine (Seima, an AI language reviewer). **A native speaker has to check all of it before anything ships to users.**

**Round 21 check:** I compared every key added or changed in round 21 with batch 4. The app lock strings are all in batch 4 (rows 83-90); the lock screen's "Need help?" link reuses `help.link` (batch 3). "Export my data" has no strings yet. So, apart from the quit plan, the only round 21 changes are the three lines that replace batch 4 rows 93, 94 and 98 (rows 9, 10 and 16 here). I've also added three older entry-point lines (rows 1-3) that no batch has covered so far, because reviewers need them to follow the flow.

---

## 1. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, register Siz and です/ます, glossary, the no-suffix rule for placeholders, how to send comments back). New in this batch:

1. **People who are trying to stop smoking or vaping read these lines, often on a hard day.** Nothing may sound like a judgement, a test they could fail, or praise. A slip is not a failure: no word for "failed", "relapse", "start over", "addiction", "treatment" or "therapy" (AZ "Uğursuz", "Müalicə", "Asılılıq"; JA 「失敗」「再発」「依存」「治療」). Read every row asking: "how would this feel to someone who smoked yesterday?"
2. **Smokers and vapers get different words.** A vaper (someone who uses only e-cigarettes) never sees "smoke-free days"; they see "vape-free days" (AZ "elektron siqaretsiz", JA 「電子たばこを吸わなかった日」, G107, G108). **JA:** 電子たばこ (liquid vapes) and 加熱式たばこ (IQOS and similar, which is tobacco) must never be mixed. People with heated tobacco get the smoker lines.
3. **Nothing about vaping may sound like advice to vape.** Never "safer", "less harmful" or "switch to vaping"; no brands, flavours or nicotine strengths. If a vaper line could be read as "e-cigarettes help you quit", tell us (Q2, row 3).
4. **Meaning first, then naturalness.** Give an **English back-translation** for every change you suggest to a row marked **HW**.
5. **Where to see it.** The quit plan screens are in the app's code now. If you don't see them, your test build is an older one, so read the rows here. Section 9 says where each line appears.
6. **The date and time come ready-made.** `{date}` is a full date (AZ "3 dekabr, cümə axşamı"; JA 「12月3日（木）」), `{time}` is the time a new day starts in the app (04:00; AZ "04:00", JA 「4:00」), `{day}` is the plan's day number. In AZ nothing is attached to `{date}` or `{time}`: a colon or a word comes first. The AZ day endings (1-ci, 2-ci, 3-cü, 6-cı, 9-cu) are made by the app from the number.

### 1.1 Specific questions in this batch

Answer these in the comment sheet (section 11) with the question number. They are also marked in the rows.

| Q | Rows | Language | Question |
|---|---|---|---|
| Q1 | 3, 18, 32, 34, 42, 46, 49, 55, 59, 66-69 | AZ | **"elektron siqaret" for vapes.** Onboarding already says "Elektron siqaret" (batch 2 row 100 replaced "Veyp", which many people over 50 don't know). So the quit plan says "elektron siqaretsiz" (vape-free), written as one word like "tütünsüz". (a) Is "elektron siqaretsiz" natural, for example "Bu günü elektron siqaretsiz keçirdiniz?" (row 66)? (b) Would most people your age say "elektron siqaret çəkmək" (to smoke an e-cigarette)? The slip button "Bir az çəkdim" (I smoked a little) is used for vapers too. |
| Q2 | 3, 5, 9, 11-13, 18, 37, 51-52 | JA | **「禁煙」 for someone who only vapes.** The plan's names are 「禁煙プラン」 (quit plan, G53) and 「禁煙開始日」 (quit date) for everyone, because they are names. Lines only a vaper sees say 電子たばこ outright. (a) Does 「禁煙プラン」 read as "for cigarettes only" to someone who uses only 電子たばこ? (b) Row 3: does 「電子たばこをやめるときにも禁煙プランを使えます」 say "you can use the plan to stop e-cigarettes too", and never "you can use e-cigarettes in the plan"? |
| Q3 | 15, 34, 38 | AZ | **"Başlanğıc" is a level name.** In the app "Başlanğıc" is the lowest area level (Getting started, G24). Three drafts use it for other things: "başlanğıc səviyyəsinə qayıdıb" (back to the starting level) and "Başlanğıc: {date}" (Starts: {date}). Someone could read the first as "your level is now Getting started". I propose "başladığı yerə qayıdıb" (back to where they started) and "Başlayır: {date}". Natural? |
| Q4 | 9-11, 13 | AZ, JA | **Day 2 and the time.** Points start "on day 2 of your quit plan, from 04:00", because a new day in the app starts at 04:00, not midnight ("tomorrow" was wrong between 00:00 and 03:59). AZ "planın 2-ci günü, saat {time} olanda" (on the plan's 2nd day, when it is 04:00); JA 「2日目の{time}から」. (a) Is it clear that "day 2" is the plan's day, not the 2nd of the month? (b) Does "saat 04:00 olanda" read naturally? (c) Does 04:00 sound odd or worrying to an older reader (as if they must be awake)? |
| Q5 | 14, 15, 16 | AZ, JA | **Points "paused".** After 3 or more days with smoking in 7, points stop for a while and come back by themselves. No blame, no count. AZ "Xallar hələlik fasilədədir … öz-özünə geri qayıdır"; JA 「一時的に止まっています … 自然に戻ります」. (a) Does either sound like a punishment, or like someone stopped them? (b) JA 「何日かあると」 must not mean "in a row". Correct? (c) Row 16 (AZ): "Son 7 günün ən azı 3 günündə tütün çəkildiyi qeyd olunsa": clear, and names no one? |
| Q6 | 50 | AZ, JA | **The support line (nicotine patch and gum).** "Nicotine replacement" is said as plain products (patch, gum), not as a therapy. (a) AZ "nikotin plastırı və ya saqqızı": are these the words people use at the pharmacy? Is the sentence order clear ("help for quitting, including … , talk to …")? (b) JA: I propose 「サポートについては」 instead of 「サポートは」, because "the support … please consult" doesn't join up. Do you agree? |
| Q7 | 58-63 | AZ, JA | **The stop question and its answers.** On day 2 and later, stopping asks "Are you smoke-free now?" (vapers: "vape-free and smoke-free"). It's a positive question so that "Yes" can't be misread. AZ "Hazırda tütünsüz yaşayırsınız?": is "yaşayırsınız" (are you living) natural, or would "Hazırda tütün çəkmirsiniz?" be clearer even though "Bəli" then becomes unclear? Do both answers sound equally neutral, with no "unfortunately" or relief in either? |
| Q8 | 47 | AZ | **A line with nothing to point to.** "Gündəlik qeyddə bu sual hər gün olur" (this question is in the check-in every day). From day 2 this line replaces the line that names the question, so "bu sual" points to nothing. I propose "Gündəlik qeyddə hər gün soruşulur." (it's asked every day in the daily check-in), as the Japanese does. Natural, or too vague? |
| Q9 | 54, 55 | AZ | **The two stop-sheet versions don't match.** Smoker: "gündəlik Tütünsüz sualı" (the daily Smoke-free question, area name with a capital); vaper: "gündəlik elektron siqaret sualı" (the daily e-cigarette question). Dr. Fatima (S2, PR #144) suggests quoting the check-in question itself, as the "How your plan works" lines do (rows 45-46). My proposal: quote it in **both** versions, "gündəlik qeyddəki «Bu günü tütünsüz keçirdiniz?» sualı" / "«Bu günü elektron siqaretsiz keçirdiniz?» sualı". Fallback if that's too long or heavy in a dialog: "gündəlik tütün sualı" / "gündəlik elektron siqaret sualı" (the JA way). Which reads better? |
| Q10 | 45, 46, 48, 49 | AZ | **Quote marks**, as batch 4 Q7. These four lines quote the check-in question or the "Bir az çəkdim" button with “…”. If «…» is standard, the "Proposed fix" column has the values. |
| Q12 | 70-73 | AZ | **"tərgitmə" and "tüstüsüz" in older lines.** Four weekly review lines say "tərgitmə planı" and "tüstüsüz günlər"; the glossary and everything else in the app say "tərk etmə planı" (G53) and "tütünsüz günlər" (G54). I propose the glossary words so a person sees one name for one thing. (a) Agree? (b) Onboarding has the answer "Tərgitmişəm" (I've given it up). In someone's own voice that sounds natural to me, and it isn't the plan's name, so I'd keep it. Do you agree, or should it be "Tərk etmişəm"? |
| Q11 | 2, 48, 49 | AZ | **Two small phrases.** (a) Row 2: "gündən-günə kömək edəcək" for "helps one day at a time": does "gündən-günə" mean "a day at a time", or "more and more each day"? (b) Rows 48-49: "Bir az çəksəniz" (if you smoke a little) for "If you slip": natural, and kind to someone who smoked a lot? |

---

## 2. How to read the tables

- **AZ now / JA now** is the text in the app today.
- **Proposed fix** is the exact text I'd like Sulaman to put in, or "—" if I'd keep the current text. **Review the proposed text where there is one**, and the current text where there isn't.
- **Context** says where the line shows, who sees it, and the register. Register is the batch 1 default unless the row says otherwise: AZ Siz form (buttons in the Siz imperative, "-in/-ın/-un/-ün"), JA です/ます (buttons in the plain form, 〜する, as elsewhere in the app).
- **Flags:** HW = health wording (Dr. Fatima), GL = glossary term, LEN = length risk, PZ = placeholder, plural or select, A11Y = screen reader only, SUP = replaces a batch 4 row, LATER = vaper "go up" lines that ship with the scoring change (quit-plan 11.3).
- **Length:** characters EN / AZ (and JA where it matters), approximate, with the limit where the spec sets one. "wrap" = body text that may wrap; the plan screen scrolls, so wrapping is fine unless a row says otherwise.
- **Pri:** 1 = check first, 2 = normal, 3 = quick check.
- **Placeholders:** no AZ ending is attached to `{date}`, `{time}` or `{area}` in this batch. I checked each row.

---

## 3. Area detail and Home

Smoke-free area detail is the screen behind the Smoke-free row on Home. It shows a "next step" line and button, and a points line. Home's Smoke-free row shows a small pill. Phases: **ahead** (quit date not yet reached), **day 1**, **day N** (2 and later). Smokers see 0 points up to the quit date; vapers keep 3 points and see them rise from day 2.

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `pillar.smokeFree.startQuit` | Start a quit plan | Tərk etmə planına başlayın | 禁煙プランを始める | Not in any batch before. G53 | — | Button on area detail, people who smoke or vape and have no plan | 17 / 26; JA 9 | GL G53 | 2 |
| 2 | `pillar.smokeFree.quitBody` | When you're ready, a quit plan helps one day at a time. | Hazır olanda tərk etmə planı sizə gündən-günə kömək edəcək. | 準備ができたら、禁煙プランが1日ずつ支えます。 | **Q11 (a).** No pressure: "when you're ready". JA 「1日ずつ支えます」 fine | — | Next-step line above row 1, smokers with no plan | 55 / 59; JA 22 | HW, GL G53 | 2 |
| 3 | `pillar.smokeFree.vapeQuit` | A quit plan works for vaping too, when you're ready. | Hazır olanda tərk etmə planı elektron siqaret üçün də işləyir. | 準備ができたら、電子たばこをやめるときにも禁煙プランを使えます。 | **Q1, Q2 (b).** JA changed in #140: was 「禁煙プランは電子たばこにも使えます」, which could read "you can use e-cigarettes in the plan". The AZ "elektron siqaret üçün də işləyir" (works for e-cigarettes too) has the same risk, so Dr. Fatima (S1, PR #144) asks for "to stop e-cigarettes", as the JA now says. **Native (AZ):** natural? | AZ → `Hazır olanda elektron siqareti tərk etmək üçün də bu plandan istifadə edə bilərsiniz.` (back-translation: "When you're ready, you can use this plan to stop e-cigarettes too.") | Next-step line above row 1, vapers with no plan | 52 / 62 (fix 84, +62%, wraps); JA 31 | HW, GL G53, G107, LEN | 1 |
| 4 | `pillar.smokeFree.openQuit` | Open your quit plan | Tərk etmə planınızı açın | 禁煙プランを開く | Fine | — | Button on area detail when a plan is active | 19 / 24 | GL G53 | 3 |
| 5 | `pillar.smokeFree.quitDate` | Your quit date is {date}. | Tərk etmə tarixiniz: {date}. | 禁煙開始日は{date}です。 | AZ colon so no ending touches `{date}`. **Q2** for 禁煙開始日 | — | Next-step line, ahead | wrap | PZ | 2 |
| 6 | `pillar.smokeFree.quitDay` | Day {day} of your quit plan. | Tərk etmə planınızın {day}-ci/-cü/-cı/-cu günü. | 禁煙プラン{day}日目です。 | AZ ending from the number (G53). Check "Tərk etmə planınızın 3-cü günü" and "6-cı günü" read right | — | Next-step line, day 2 and later | short | PZ, GL G53 | 2 |
| 7 | `home.areas.quitPlanDay` | Quit plan · day {day} | Tərk etmə planı · {day}-ci gün | 禁煙プラン・{day}日目 | Batch 3 row 223 had the pill without the day | — | Pill on Home's Smoke-free row and in the area detail header, day 1 and later | 18 / 27 for day 12; JA 10. Pill wraps at 200%, must not cut | PZ, GL G53, LEN | 2 |
| 8 | `home.areas.quitPlanDayA11yLabel` | {area}. Quit plan, day {day} | {area}. Tərk etmə planı, {day}-ci gün | {area}。禁煙プラン、{day}日目 | `{area}` = "Tütünsüz" / 「たばこなし」 | — | Screen reader only, Home row | — | PZ, A11Y | 3 |
| 9 | `pillar.smokeFree.quitDayOne` | Day 1 of your quit plan. Your Smoke-free points start on day 2, from {time}. | Tərk etmə planınızın 1-ci günü. Tütünsüz sahəsi üzrə xallarınız planın 2-ci günü, saat {time} olanda başlayır. | 禁煙プラン1日目です。「たばこなし」の点数は、2日目の{time}から入りはじめます。 | **Q4.** Replaces batch 4 row 93 ("…start tomorrow…"). Area name with "sahəsi üzrə" after it (AZ) and in 「」 (JA), G11. A start, not a wait | — | Next-step line on day 1, smokers | 76 / 112; JA 38. 3-4 lines at 200% | HW, PZ, GL G11, G53, LEN, SUP | 1 |
| 10 | `pillar.smokeFree.pointsStartTomorrow` | Points start on day 2 of your quit plan, from {time}. | Xallar tərk etmə planınızın 2-ci günü, saat {time} olanda başlayır. | 点数は、禁煙プラン2日目の{time}から入りはじめます。 | **Q4.** Replaces batch 4 row 94. Key name still says "Tomorrow"; the text doesn't | — | Points line on day 1, smokers; also on the plan screen | 52 / 66; JA 26 | HW, PZ, GL G53, SUP | 1 |
| 11 | `pillar.smokeFree.quitDayOneVape` | Day 1 of your quit plan. Your Smoke-free points go up on day 2, from {time}. | Tərk etmə planınızın 1-ci günü. Tütünsüz sahəsi üzrə xallarınız planın 2-ci günü, saat {time} olanda artır. | 禁煙プラン1日目です。「たばこなし」の点数は、2日目の{time}から上がります。 | **Q4.** "go up" (artır / 上がります), not "start": a vaper already has 3 points | — | Next-step line on day 1, vapers | 77 / 108; JA 36 | HW, PZ, GL G11, G53, LEN, LATER | 1 |
| 12 | `pillar.smokeFree.pointsFromQuitVape` | Your Smoke-free points stay as they are until your quit date. From the next day, they go up. | Tütünsüz sahəsi üzrə xallarınız tərk etmə tarixinizə qədər olduğu kimi qalır. Ertəsi gündən isə artır. | 「たばこなし」の点数は、禁煙開始日までは今のままです。翌日から上がります。 | "Ertəsi gündən" / 「翌日から」 = from the next day, as batch 4 row 92 | — | Points line ahead (area detail, setup screen, plan screen), vapers | 92 / 118; JA 37 | HW, GL G11, LATER | 1 |
| 13 | `pillar.smokeFree.pointsUpTomorrowVape` | Your Smoke-free points go up on day 2 of your quit plan, from {time}. | Tütünsüz sahəsi üzrə xallarınız tərk etmə planınızın 2-ci günü, saat {time} olanda artır. | 「たばこなし」の点数は、禁煙プラン2日目の{time}から上がります。 | **Q4.** Pattern of row 10 | — | Points line on day 1, vapers; also on the plan screen | 69 / 92; JA 32 | HW, PZ, GL G11, LATER | 1 |
| 14 | `pillar.smokeFree.pointsPaused` | Points are paused for now. They come back by themselves after a few smoke-free days. | Xallar hələlik fasilədədir. Bir neçə tütünsüz gündən sonra öz-özünə geri qayıdır. | 点数は今、一時的に止まっています。たばこを吸わない日が何日かあると、自然に戻ります。 | **Q5.** AZ "fasilədədir" (is on a break), not "dayandırılıb" (someone stopped it). JA 「何日かあると」, not 「続くと」 (the days needn't be in a row). No count, no blame | — | Points line, smokers on day 2 and later with 3+ days of smoking in the last 7. Ships only with row 16 | 85 / 82; JA 43 | HW, GL G54 | 1 |
| 15 | `pillar.smokeFree.pointsPausedVape` | Your Smoke-free points are back where they started for now. They go up again by themselves after a few vape-free days. | Tütünsüz sahəsi üzrə xallarınız hələlik başlanğıc səviyyəsinə qayıdıb. Bir neçə elektron siqaretsiz gündən sonra öz-özünə yenə artır. | 「たばこなし」の点数は今、はじめの点数に戻っています。電子たばこを吸わない日が何日かあると、自然にまた上がります。 | **Q3, Q5.** "başlanğıc səviyyəsi" can be read as the level "Başlanğıc" (G24). JA fine (levels are これから / 順調) | AZ → `Tütünsüz sahəsi üzrə xallarınız hələlik başladığı yerə qayıdıb. Bir neçə elektron siqaretsiz gündən sonra öz-özünə yenə artır.` (back-translation: "Your Smoke-free points have gone back to where they started for now. After a few e-cigarette-free days they go up again by themselves.") | Points line, vapers on day 2 and later with 3+ slip days in 7 (back to 3, never 0) | 118 / 135 (fix 124); JA 57 | HW, GL G11, G24, G108, LEN | 1 |
| 16 | `scoreInfo.smokeFreeQuit` | For people who smoke, this area counts 0 points until the day after their quit date. From then it gives part of the points, with more after 1, 5 and 15 years. If smoking is reported on 3 or more of the last 7 days, it counts 0 again until that changes. | Tütün çəkənlər üçün bu sahə tərk etmə gününə qədər, o gün də daxil olmaqla, 0 xal verir. Ertəsi gündən etibarən xalların bir hissəsini verir. Tərk etmə tarixindən 1, 5 və 15 il keçəndə xal daha da artır. Son 7 günün ən azı 3 günündə tütün çəkildiyi qeyd olunsa, bu dəyişənə qədər sahə yenə 0 xal verir. | たばこを吸う人の場合、この項目は禁煙開始日の当日まで0点です。翌日から点数の一部が入り、1年、5年、15年たつと、さらに増えます。直近7日のうち3日以上たばこを吸ったと記録された場合は、その状況が変わるまで、また0点になります。 | **Q5 (c).** Replaces batch 4 row 98: the last sentence is new. Translated by meaning: 0 up to and including the quit date, points from the next day. Passive "qeyd olunsa" / 「記録された場合」 names no one. Smokers only | — | How your score works, Smoke-free row. General method text, not the user's own state | 235 / 285; JA 105, 5-6 lines at 200% | HW, LEN, SUP | 1 |

Unchanged and already in batch 4: `pillar.smokeFree.pointsFromQuit` (batch 4 row 92), now also shown on the setup screen and the plan screen.

---

## 4. Set your quit date, and change it

One screen with a title, three answer buttons ("Today", "Tomorrow", "Another day") each with its date under it, a list of 13 dates after "Another day", a points line and one button. Nothing is chosen when it opens. In change mode the same screen has a different title and two notes.

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 17 | `quitPlan.setup.title` (smoke) | When do you want to stop smoking? | Tütün çəkməyi nə vaxt tərk etmək istəyirsiniz? | たばこをやめる日を、いつにしますか？ | AZ "tütün", not "siqaret" (G11: also hookah and heated tobacco). JA "which day shall it be" is softer than 「いつやめたいですか」 | — | Setup title (heading, 22 pt), smokers. Must fit on the first screen at 200% with the helper, Today and Tomorrow | 33 / 46; JA 18 | PZ, GL G11, LEN | 1 |
| 18 | `quitPlan.setup.title` (vape) | When do you want to stop vaping? | Elektron siqareti nə vaxt tərk etmək istəyirsiniz? | 電子たばこをやめる日を、いつにしますか？ | **Q1, Q2** | — | As row 17, vapers | 32 / 51 (+59%); JA 20 | PZ, GL G107, LEN | 1 |
| 19 | `quitPlan.setup.helper` | Pick a day that feels right. You can change it later. | Özünüzə uyğun bir gün seçin. Sonra dəyişə bilərsiniz. | ご自身に合う日を選んでください。あとから変更できます。 | No pressure. Fine | — | Under the title | 53 / 53 | — | 2 |
| 20 | `quitPlan.setup.today` | Today | Bu gün | 今日 | The date shows under it | — | Answer button | short | — | 3 |
| 21 | `quitPlan.setup.tomorrow` | Tomorrow | Sabah | 明日 | The date shows under it, so 02:00 is never ambiguous | — | Answer button | short | — | 3 |
| 22 | `quitPlan.setup.anotherDay` | Another day | Başqa gün | 別の日 | Fine | — | Answer button | short | — | 3 |
| 23 | `quitPlan.setup.anotherDayHelper` | Up to 2 weeks from today | Bu gündən etibarən 2 həftəyə qədər | 今日から2週間先まで | Fine | — | Under "Another day" | 24 / 34 | — | 3 |
| 24 | `quitPlan.setup.datesA11y` | 13 dates below (plural) | Aşağıda 13 tarix var | 下に13日分の日付があります | AZ noun stays singular after a number | — | Screen reader only, after "Another day" | — | PZ, A11Y | 3 |
| 25 | `quitPlan.setup.chooseFirst` | Choose a day first. | Əvvəlcə bir gün seçin. | 先に日にちを選んでください。 | Not an error tone. Fine | — | Line above the button if nothing is chosen | short | — | 2 |
| 26 | `quitPlan.setup.confirm` | Set my quit date | Tərk etmə tarixini təyin edin | 禁煙開始日を決める | AZ drops "my" (Siz imperative). **Native (AZ):** is "təyin edin" (set, assign) too formal? "seçin" would repeat row 25 | — | Footer button, full width; label may wrap to 2 lines, never shrinks | 16 / 29 (+81%); JA 8 | LEN | 2 |
| 27 | `quitPlan.setup.savedToast` | Your quit plan is set. | Tərk etmə planınız hazırdır. | 禁煙プランを設定しました。 | No praise. Fine | — | Toast after saving (at least 4 s) | short | GL G53 | 2 |
| 28 | `quitPlan.setup.saveError` | Couldn't save your quit date. Try again. | Tərk etmə tarixi yadda saxlanılmadı. Yenidən cəhd edin. | 禁煙開始日を保存できませんでした。もう一度お試しください。 | No "xəta" / 「エラー」 | — | Line above the button, rare | 40 / 56 | — | 3 |
| 29 | `quitPlan.change.title` | Change your quit date | Tərk etmə tarixinizi dəyişin | 禁煙開始日の変更 | JA a noun phrase for a title (row 51 is the verb) | — | Title in change mode | short | — | 3 |
| 30 | `quitPlan.change.current` | Your quit date now: {date} | Hazırkı tərk etmə tarixiniz: {date} | 現在の禁煙開始日：{date} | Colon before `{date}` | — | Under the title | wrap | PZ | 3 |
| 31 | `quitPlan.change.restartNote` (smoke) | Your day count starts again from the new date. The smoke-free days you've had stay in your check-ins. | Günlərin sayı yeni tarixdən yenidən başlayır. İndiyədək tütünsüz keçən günləriniz gündəlik qeydlərinizdə qalır. | 日数は新しい日付から数えなおします。これまでにたばこを吸わなかった日は、今日のチェックの記録に残ります。 | "starts again", never "reset" or "lost". **Native:** does anyone read it as "you've lost your progress"? | — | Note above the button, change mode, day 2 and later | 107 / 125; JA 55 | PZ, GL G39, G54 | 1 |
| 32 | `quitPlan.change.restartNote` (vape) | Your day count starts again from the new date. The vape-free days you've had stay in your check-ins. | Günlərin sayı yeni tarixdən yenidən başlayır. İndiyədək elektron siqaretsiz keçən günləriniz gündəlik qeydlərinizdə qalır. | 日数は新しい日付から数えなおします。これまでに電子たばこを吸わなかった日は、今日のチェックの記録に残ります。 | **Q1.** As row 31 | — | As row 31, vapers | 106 / 135; JA 58 | PZ, GL G39, G108, LEN | 2 |
| 33 | `quitPlan.change.pointsRestart` (smoke) | Smoke-free points start again the day after your new quit date. | Tütünsüz sahəsi üzrə xallar yeni tərk etmə tarixinizin ertəsi günü yenidən başlayır. | 「たばこなし」の点数は、新しい禁煙開始日の翌日から、また入りはじめます。 | Honest: a new date sets points back to 0 until the day after | — | Second note, change mode, when points are showing | 63 / 84; JA 38 | HW, PZ, GL G11 | 1 |
| 34 | `quitPlan.change.pointsRestart` (vape) | Your Smoke-free points go back to where they started until the day after your new quit date. | Tütünsüz sahəsi üzrə xallarınız başlanğıc səviyyəsinə qayıdır və yeni tərk etmə tarixinizin ertəsi günündən yenidən artır. | 「たばこなし」の点数は、いったんはじめの点数に戻り、新しい禁煙開始日の翌日から、また上がります。 | **Q3.** Reordered in both ("go back, then go up from the day after"): a literal "until the day after" can be read as "until the end of the next day". Same facts | AZ → `Tütünsüz sahəsi üzrə xallarınız başladığı yerə qayıdır və yeni tərk etmə tarixinizin ertəsi günündən yenidən artır.` (back-translation: "Your Smoke-free points go back to where they started and go up again from the day after your new quit date.") | As row 33, vapers | 92 / 125 (fix 115); JA 50 | HW, PZ, GL G11, G24, LEN | 1 |
| 35 | `quitPlan.change.confirm` | Save new date | Yeni tarixi yadda saxlayın | 新しい日付を保存する | Fine | — | Footer button, change mode | 13 / 26 | LEN | 3 |
| 36 | `quitPlan.change.savedToast` | Quit date changed. | Tərk etmə tarixi dəyişdirildi. | 禁煙開始日を変更しました。 | Fine | — | Toast | short | — | 3 |

---

## 5. The plan screen ("Your quit plan")

One scrolling screen: title; a large day line ("Starts {date}" before the date, then "Day 12") with the quit date under it; the number of smoke-free (or vape-free) days so far; "How your plan works" with two or three lines; one support line; "Change quit date"; "Stop the quit plan". No colours, streaks or slip counts.

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 37 | `quitPlan.title` | Your quit plan | Tərk etmə planınız | 禁煙プラン | JA without 「あなたの」 (unnatural). **Q2** | — | Screen title (heading) | short | GL G53 | 2 |
| 38 | `quitPlan.startsOn` | Starts {date} | Başlanğıc: {date} | {date}に始まります | **Q3.** "Başlanğıc" is the G24 level name, in the biggest text on the screen | AZ → `Başlayır: {date}` | Large day line (28 pt bold, up to 1.5x), before the quit date | 13+date / 10+date | PZ, GL G24 | 1 |
| 39 | `quitPlan.dayHero` | Day {day} | {day}-ci/-cü/-cı/-cu gün | {day}日目 | AZ "120-ci gün" must not break inside a word | — | Large day line, day 1 and later. Capped at 1.5x text | short | PZ, GL G53 | 2 |
| 40 | `quitPlan.quitDateLine` | Quit date: {date} | Tərk etmə tarixi: {date} | 禁煙開始日：{date} | Fine | — | Under the day line | short | PZ | 3 |
| 41 | `quitPlan.freeDays` (smoke) | 8 smoke-free days so far (plural) | İndiyədək tütünsüz günlər: 8 | これまでにたばこを吸わなかった日：8日 | Colon so no ending touches the number (G108 pattern). Never a streak | — | Day 2 and later, only when the count is 1 or more | 24 / 28; JA 20 | PZ, GL G54 | 2 |
| 42 | `quitPlan.freeDays` (vape) | 8 vape-free days so far (plural) | İndiyədək elektron siqaretsiz günlər: 8 | これまでに電子たばこを吸わなかった日：8日 | **Q1** | — | As row 41, vapers | 23 / 40; JA 23 | PZ, GL G108, LEN | 2 |
| 43 | `quitPlan.freeDaysHelper` | Counted from your daily check-in. | Gündəlik qeydlərinizə əsasən sayılır. | 今日のチェックの回答から数えています。 | G39 | — | Under rows 41-42 | short | GL G39 | 3 |
| 44 | `quitPlan.howTitle` | How your plan works | Planınız necə işləyir | プランのしくみ | Same style as 「スコアのしくみ」 | — | Section heading | short | — | 3 |
| 45 | `quitPlan.how.checkIn` (smoke) | From your quit date, your daily check-in asks “Smoke-free today?” | Tərk etmə tarixinizdən etibarən gündəlik qeyddə bu sual olacaq: “Bu günü tütünsüz keçirdiniz?” | 禁煙開始日からは、今日のチェックで「今日はたばこを吸わずに過ごせましたか？」とおたずねします。 | **Q10.** Quotes the check-in question exactly (G54) | AZ → `Tərk etmə tarixinizdən etibarən gündəlik qeyddə bu sual olacaq: «Bu günü tütünsüz keçirdiniz?»` | "How" line, ahead and day 1 | 70 / 100; JA 50 | PZ, GL G39, G54 | 2 |
| 46 | `quitPlan.how.checkIn` (vape) | From your quit date, your daily check-in asks “Vape-free today?” | Tərk etmə tarixinizdən etibarən gündəlik qeyddə bu sual olacaq: “Bu günü elektron siqaretsiz keçirdiniz?” | 禁煙開始日からは、今日のチェックで「今日は電子たばこを吸わずに過ごせましたか？」とおたずねします。 | **Q1, Q10** | AZ → `Tərk etmə tarixinizdən etibarən gündəlik qeyddə bu sual olacaq: «Bu günü elektron siqaretsiz keçirdiniz?»` | As row 45, vapers | 69 / 110; JA 52 | PZ, GL G39, G107, LEN | 2 |
| 47 | `quitPlan.how.everyDay` | Your check-in asks every day. Answering takes a few seconds. | Gündəlik qeyddə bu sual hər gün olur. Cavab vermək bir neçə saniyə çəkir. | 今日のチェックで毎日おたずねします。答えるのは数秒で終わります。 | **Q8.** JA fine | AZ → `Gündəlik qeyddə hər gün soruşulur. Cavab vermək bir neçə saniyə çəkir.` | "How" line, day 2 and later (replaces rows 45-46) | 59 / 70 | GL G39 | 2 |
| 48 | `quitPlan.how.slips` (smoke) | If you slip, tap “I slipped”. Your plan carries on, and every smoke-free day still counts. | Bir az çəksəniz, “Bir az çəkdim” düyməsinə toxunun. Planınız davam edir və tütünsüz keçən hər gün yenə də sayılır. | 吸った日があれば、「少し吸いました」をタップしてください。プランはそのまま続きます。たばこを吸わなかった日は、どの日もちゃんと数に入ります。 | **Q10, Q11 (b).** Button name exactly as G55. JA avoids 「吸ってしまったら」 (guilt). The only place the plan talks about slips | AZ → `Bir az çəksəniz, «Bir az çəkdim» düyməsinə toxunun. Planınız davam edir və tütünsüz keçən hər gün yenə də sayılır.` | "How" line, always | 108 / 135; JA 70 | HW, PZ, GL G54, G55 | 1 |
| 49 | `quitPlan.how.slips` (vape) | If you slip, tap “I slipped”. Your plan carries on, and every vape-free day still counts. | Bir az çəksəniz, “Bir az çəkdim” düyməsinə toxunun. Planınız davam edir və elektron siqaretsiz keçən hər gün yenə də sayılır. | 吸った日があれば、「少し吸いました」をタップしてください。プランはそのまま続きます。電子たばこを吸わなかった日は、どの日もちゃんと数に入ります。 | **Q1, Q10, Q11 (b)** | AZ → `Bir az çəksəniz, «Bir az çəkdim» düyməsinə toxunun. Planınız davam edir və elektron siqaretsiz keçən hər gün yenə də sayılır.` | As row 48, vapers | 107 / 150 (+40%); JA 73 | HW, PZ, GL G55, G108, LEN | 1 |
| 50 | `quitPlan.support` | For help with quitting, including nicotine replacement, talk to a pharmacist or your doctor. | Tərk etmək üçün kömək, o cümlədən nikotin plastırı və ya saqqızı barədə əczaçı və ya həkiminizlə danışın. | やめるためのサポートは、ニコチンパッチやガムのことも含めて、薬剤師や医師に相談してみてください。 | **Q6.** Patch and gum as plain products; never "terapiya" / 「置換療法」, never a brand. 「やめるための」 so it reads for vapers too | JA → `やめるためのサポートについては、ニコチンパッチやガムのことも含めて、薬剤師や医師に相談してみてください。` (back-translation: "About help for quitting, including nicotine patches and gum, try talking to a pharmacist or a doctor." Same meaning; grammar fix only) | Support line (secondary text), always, smokers and vapers, all markets | 91 / 104; JA 50 | HW, LEN | 1 |
| 51 | `quitPlan.changeDate` | Change quit date | Tərk etmə tarixini dəyişin | 禁煙開始日を変更する | Fine | — | Secondary button | 16 / 26 | LEN | 3 |
| 52 | `quitPlan.stopLink` | Stop the quit plan | Tərk etmə planını dayandırın | 禁煙プランを終了する | JA 終了 (neutral end), not 中止 (giving up) or やめる (clashes with "quit") | — | Text button at the very end | 18 / 27 | GL G53 | 2 |

---

## 6. Stop the quit plan

A bottom sheet. **Ahead and day 1:** title, body, "Stop the plan", "Keep my plan". **Day 2 and later:** title, a question with two answers (each with a helper line), and "Keep my plan". Neither answer is judged.

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 53 | `quitPlan.stop.title` | Stop your quit plan? | Tərk etmə planınız dayandırılsın? | 禁煙プランを終了しますか？ | AZ pattern of "Hesabınız silinsin?" (batch 4) | — | Sheet title | short | GL G53 | 2 |
| 54 | `quitPlan.stop.body` (smoke) | Your quit date is removed and the daily Smoke-free question stops. You can start a new plan any time. | Tərk etmə tarixiniz silinəcək və gündəlik Tütünsüz sualı artıq verilməyəcək. İstədiyiniz vaxt yeni plana başlaya bilərsiniz. | 禁煙開始日は削除され、毎日のたばこについての質問も終わります。新しいプランはいつでも始められます。 | **Q9, Q10.** JA "the question about tobacco" | AZ → `Tərk etmə tarixiniz silinəcək və gündəlik qeyddəki «Bu günü tütünsüz keçirdiniz?» sualı artıq verilməyəcək. İstədiyiniz vaxt yeni plana başlaya bilərsiniz.` (fallback: `… gündəlik tütün sualı …`) | Sheet body, ahead and day 1, smokers | 100 / 150 (+50%); JA 48. Sheet scrolls at 150% and up | PZ, GL G39, G54, LEN | 2 |
| 55 | `quitPlan.stop.body` (vape) | Your quit date is removed and the daily Vape-free question stops. You can start a new plan any time. | Tərk etmə tarixiniz silinəcək və gündəlik elektron siqaret sualı artıq verilməyəcək. İstədiyiniz vaxt yeni plana başlaya bilərsiniz. | 禁煙開始日は削除され、毎日の電子たばこについての質問も終わります。新しいプランはいつでも始められます。 | **Q1, Q9, Q10.** Dr. Fatima's S2 | AZ → `Tərk etmə tarixiniz silinəcək və gündəlik qeyddəki «Bu günü elektron siqaretsiz keçirdiniz?» sualı artıq verilməyəcək. İstədiyiniz vaxt yeni plana başlaya bilərsiniz.` (fallback: keep the current text) | As row 54, vapers | 99 / 160 (+62%); JA 50. Sheet scrolls at 150% and up | PZ, GL G39, G107, LEN | 2 |
| 56 | `quitPlan.stop.confirm` | Stop the plan | Planı dayandırın | プランを終了する | Fine | — | Button, ahead and day 1 | short | — | 3 |
| 57 | `quitPlan.stop.keep` | Keep my plan | Plan qalsın | プランを続ける | AZ follows batch 4 Q8 ("Hesab qalsın"); changes with it | — | Button, every version of the sheet | short | — | 2 |
| 58 | `quitPlan.stop.question` (smoke) | Are you smoke-free now? | Hazırda tütünsüz yaşayırsınız? | 今、たばこを吸わずに過ごせていますか？ | **Q7.** Positive question so "Yes" is clear | — | Sheet, day 2 and later, smokers | 23 / 30; JA 19 | HW, PZ, GL G54 | 1 |
| 59 | `quitPlan.stop.question` (vape) | Are you vape-free and smoke-free now? | Hazırda elektron siqaretsiz və tütünsüz yaşayırsınız? | 今、電子たばこもたばこも吸わずに過ごせていますか？ | **Q1, Q7.** Asks about both on purpose (Dr. Fatima: a vaper's "quit" means no tobacco or nicotine) | — | As row 58, vapers | 37 / 53; JA 25 | HW, PZ, GL G54, G107, LEN | 1 |
| 60 | `quitPlan.stop.yes` | Yes, keep my quit date | Bəli, tərk etmə tarixim qalsın | はい、禁煙開始日はそのままにする | **Q7.** First person is right here: it's the person's own answer, not a command | — | Answer button | 22 / 30; JA 16 | — | 2 |
| 61 | `quitPlan.stop.yesHelper` | The daily question stops. Your quit date stays {date}. | Gündəlik sual artıq verilməyəcək. Tərk etmə tarixiniz dəyişmir: {date}. | 毎日の質問は終わります。禁煙開始日は{date}のままです。 | Colon before `{date}` (AZ) | — | Helper under row 60 | wrap | PZ | 2 |
| 62 | `quitPlan.stop.no` | No, not right now | Xeyr, hələlik yox | いいえ、今はまだ | **Q7.** Neutral, leaves the door open | — | Answer button | short | — | 1 |
| 63 | `quitPlan.stop.noHelper` | Your quit date is removed. You can start a new plan any time. | Tərk etmə tarixiniz silinəcək. İstədiyiniz vaxt yeni plana başlaya bilərsiniz. | 禁煙開始日は削除されます。新しいプランはいつでも始められます。 | Same tone as row 61 | — | Helper under row 62 | wrap | — | 2 |
| 64 | `quitPlan.stop.toast` | Quit plan stopped. | Tərk etmə planı dayandırıldı. | 禁煙プランを終了しました。 | Fine | — | Toast | short | GL G53 | 3 |
| 65 | `quitPlan.stop.keptToast` | Your quit date is kept. | Tərk etmə tarixiniz saxlanıldı. | 禁煙開始日はそのままです。 | Fine | — | Toast after "Yes" | short | — | 3 |

---

## 7. Vaper lines in the check-in and weekly review

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 66 | `checkIn.smokeFree.questionVape` | Vape-free today? | Bu günü elektron siqaretsiz keçirdiniz? | 今日は電子たばこを吸わずに過ごせましたか？ | **Q1.** Pattern of G54 ("Bu günü tütünsüz keçirdiniz?") | — | Daily check-in card, vapers with a plan, from 12:00 on the quit date | 16 / 39 (+140%); JA 22. 2 lines on the card at 200% | GL G107, LEN | 1 |
| 67 | `checkIn.smokeFree.questionVapeYesterday` | Vape-free yesterday? | Dünəni elektron siqaretsiz keçirdiniz? | 昨日は電子たばこを吸わずに過ごせましたか？ | As row 66 | — | Same card, morning, asking about yesterday | 20 / 38; JA 22 | GL G107, LEN | 2 |
| 68 | `checkIn.smokeFree.slippedReplyVape` | That's okay. Every vape-free day still counts. | Eybi yoxdur. Elektron siqaretsiz keçən hər gün yenə də sayılır. | 大丈夫です。電子たばこを吸わなかった日は、ちゃんと記録に残っています。 | Same as the G55 reply (batch 1 row 115) with G108 | — | Reply after "I slipped", vapers | 46 / 63; JA 34 | HW, GL G55, G108 | 1 |
| 69 | `weeklyReview.week.vapeFreeDays` | 6 vape-free days this week (plural) | Bu həftə elektron siqaretsiz günlər: 6 | 今週電子たばこを吸わなかった日：6日 | Pattern of `smokeFreeDays` | — | Weekly review, "What went well", vapers with a plan | 26 / 38 | PZ, GL G108 | 2 |

### 7.1 Older weekly review lines that lead to the quit plan (Dr. Fatima's S3, PR #144)

These were drafted before the glossary settled, so the AZ still says "tərgitmə planı" and "tüstüsüz". JA is fine and stays. **Q12.**

| # | Key | English | AZ now | JA now | Seima's review | Proposed fix | Context | Length | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|---|
| 70 | `weeklyReview.week.smokeFreeDays` | 6 smoke-free days this week (plural) | Bu həftə tüstüsüz günlər: 6 | 今週たばこを吸わなかった日：6日 | **Q12.** G54 is "tütünsüz günlər"; "tüstüsüz" (smokeless) appears nowhere else, and row 69 is the vaper twin | AZ → `Bu həftə tütünsüz günlər: {count, plural, one {#} other {#}}` | Weekly review, "What went well", smokers with a plan | 27 / 27 | PZ, GL G54 | 2 |
| 71 | `weeklyReview.q.quitOffer` | Fewer cigarettes than last time. Would a quit plan help? | Keçən dəfədən az siqaret. Tərgitmə planı kömək edərmi? | 前回より本数が減っています。禁煙プランを使ってみますか？ | **Q12.** G53. An offer, no pressure | AZ → `Keçən dəfədən az siqaret. Tərk etmə planı kömək edərmi?` | Weekly review, cigarettes step, smokers without a plan whose number went down | 56 / 57 | GL G53 | 2 |
| 72 | `weeklyReview.q.quitOfferZero` | No cigarettes this week. Would a quit plan help you stay smoke-free? | Bu həftə siqaret yoxdur. Tüstüsüz qalmaq üçün tərgitmə planı kömək edərmi? | 今週はたばこを吸いませんでした。吸わない毎日を続けるために禁煙プランを使ってみますか？ | **Q12.** G53, G54. "stay smoke-free" = "tütünsüz qalmaq", as everywhere else | AZ → `Bu həftə siqaret yoxdur. Tütünsüz qalmaq üçün tərk etmə planı kömək edərmi?` (back-translation: "No cigarettes this week. Would a quit plan help you stay tobacco-free?") | As row 71, when the number is 0 | 68 / 74 | HW, GL G53, G54 | 2 |
| 73 | `weeklyReview.q.quitOfferOpen` | See the quit plan | Tərgitmə planına baxın | 禁煙プランを見る | **Q12.** Opens "Set your quit date" (quit-plan 2.2) | AZ → `Tərk etmə planına baxın` | Button under rows 71-72 | 17 / 23 | GL G53 | 2 |

---

## 8. Rows that replace batch 4

| Batch 5 row | Batch 4 row | Why |
|---|---|---|
| 9 | 93 `quitDayOne` | "tomorrow" was wrong between 00:00 and 03:59; now "on day 2, from {time}" |
| 10 | 94 `pointsStartTomorrow` | Same change |
| 16 | 98 `scoreInfo.smokeFreeQuit` | New last sentence (3 or more days of smoking in 7) |

Reviewers: skip batch 4 rows 93, 94 and 98 and review these instead. Batch 4's note to Halimat about "tomorrow" (its section 10.2) is settled by this change.

---

## 9. Where each part shows (for reading without the screen)

| Rows | Screen | Who sees it |
|---|---|---|
| 1-3 | Smoke-free area detail, no plan | 1-2 smokers, 3 vapers |
| 4-6, 9-15 | Smoke-free area detail, plan active | Smokers or vapers, by phase |
| 7-8 | Home, Smoke-free row | Anyone with a plan on day 1 or later |
| 16 | Me → How your score works | Everyone |
| 17-28 | Set your quit date | Anyone starting a plan |
| 29-36 | Change your quit date | Anyone with a plan |
| 37-52 | Your quit plan | Anyone with a plan |
| 53-65 | Stop sheet | Anyone stopping a plan |
| 66-69 | Daily check-in, weekly review | Vapers with a plan |
| 70-73 | Weekly review ("What went well"; cigarettes step) | 70 smokers with a plan; 71-73 smokers without one |

---

## 10. Length at 200% text

AZ runs up to about 40% longer than English, and much more on short lines. Malik, please screenshot these at 200% on a 360 × 800 phone, in AZ and JA, once Sulaman's screen is in a build:

| Row | Where | Risk |
|---|---|---|
| 17, 18, 19-21 | Setup, first screen | AZ title +40% to +59%; the title, helper, "Today" and "Tomorrow" with their dates must all be on the first screen (spec 8) |
| 26 | Setup footer button | AZ +81%; wraps to 2 lines, must not shrink or cut |
| 38, 39 | Plan screen day line | Capped at 1.5x; AZ "120-ci gün" must not break inside a word |
| 7 | Home pill | AZ 27 vs 18 characters; wraps, nothing cut |
| 66, 67 | Check-in card | AZ +140%; 2 lines on the card |
| 9, 11, 15, 16 | Area detail, How your score works | AZ 108-285 characters; JA 16 is 5-6 lines |
| 48, 49 | Plan screen, slips line | AZ up to 150 characters |
| 58-63 | Stop sheet | Becomes full height and scrolls at 150% and up; buttons stack |

---

## 11. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments): one line per row you want to comment on. Rows you don't list count as `OK`. Write `OK`, `→ new text` with a reason, or `?` with a question. Answer Q1-Q12 by number. Give an English back-translation for every **HW** row you change.

| # or Q | AZ native | AZ back-translation (HW rows) | JA native | JA back-translation (HW rows) |
|---|---|---|---|---|
| | | | | |

---

## 12. For the team

### 12.1 Translation-file changes I'll make next (one PR, after the reviewers answer)

I'm the translation-file editor this round, so I make these in `az.ts` and `ja.ts`. Each waits for the named question. HW rows also wait for Dr. Fatima to check the back-translation. String checks must pass before the PR.

| Rows | File | Change | Waits for |
|---|---|---|---|
| 3 | `az.ts` `pillar.smokeFree.vapeQuit` | "…elektron siqareti tərk etmək üçün də bu plandan istifadə edə bilərsiniz." (Dr. Fatima S1) | AZ reviewer (Q1); HW back-translation in the row |
| 15, 34 | `az.ts` `pointsPausedVape`, `change.pointsRestart` (vape) | "başlanğıc səviyyəsinə" → "başladığı yerə" | Q3; HW |
| 38 | `az.ts` `quitPlan.startsOn` | "Başlayır: {date}" | Q3 |
| 45, 46, 48, 49 | `az.ts` `how.checkIn`, `how.slips` | “…” → «…» | Q10 (and batch 4 Q7) |
| 47 | `az.ts` `how.everyDay` | "Gündəlik qeyddə hər gün soruşulur. …" | Q8 |
| 54, 55 | `az.ts` `quitPlan.stop.body` | Quote the check-in question in both versions (Dr. Fatima S2), or the fallback | Q9, Q10 |
| 50 | `ja.ts` `quitPlan.support` | 「サポートは」 → 「サポートについては」 | Q6; HW |
| 70 | `az.ts` `weeklyReview.week.smokeFreeDays` | "tüstüsüz" → "tütünsüz" (Dr. Fatima S3) | Q12 |
| 71-73 | `az.ts` `weeklyReview.q.quitOffer`, `.quitOfferZero`, `.quitOfferOpen` | "tərgitmə planı" → "tərk etmə planı"; "Tüstüsüz qalmaq" → "Tütünsüz qalmaq" (Dr. Fatima S3) | Q12; row 72 HW |
| — | `az.ts` `aiConsent` agreement line | “…” → «…» (batch 4 section 10.1) | batch 4 Q7 |
| — | Glossary | Add G109 (quote marks); notes on G24 and G53 (section 12.4) | Q2, Q3, Q10 |

Sulaman: nothing for you here unless a reviewer changes a button label. If that happens, I'll tell you which tests quote it.

### 12.2 Onboarding AZ checked against "elektron siqaret" (Halimat's question)

**Result: consistent; nothing to change in the app.**
- `onboarding.tobacco.vape` in `az.ts` is "Elektron siqaret", and `pillar.smokeFree.tobaccoStatus.status.vape` is "Yalnız elektron siqaret, tütün yox".
- No AZ string in the app says "Veyp" any more. Batch 2 row 100 recorded the fix: the app said "Veyp" then, and it was replaced because many users over 50 don't know the word.
- The quit plan's "elektron siqaretsiz" (G107, G108) matches onboarding. The heated-tobacco answer is "Qızdırılan tütün" and goes to the smoker flow, as the spec says.
- **Docs to fix (Halimat and Dr. Fatima):** the quit-plan spec (sections 7 and 12.5) and the vape ruling (section 4, Azerbaijan) still say AZ uses "Veyp" "as in onboarding". Please change these to "elektron siqaret" the next time you edit them, so nobody brings "Veyp" back.
- One related word goes to the reviewer: onboarding's "Tərgitmişəm" (Q12 b). I'd keep it.

### 12.2a Retired

- String inventory row 336, `quitPlan.screen.tellBuddy` ("Tell a buddy you're quitting?"), is retired under decision 62: smoking is never shareable. It is not translated and not in this pack. **Kataoka:** row 337 `quitPlan.share.dayLine` ("Quit plan day 12", what a buddy would see) looks retired by the same decision. Confirm and I'll mark it too.

### 12.3 For Dr. Fatima: health wording

- Back-translations for the proposed HW changes are in rows 3 (your S1), 15, 34, 50 and 72 (your S3). None changes the meaning. Your S2 is in rows 54-55 (not HW).
- Rows 48, 49, 50, 58, 59, 68: back-translations will come for any reviewer change.

### 12.4 Glossary

- **Renumbering:** batch 4 section 10.4 proposed **G107** for quoting a button name. G107 and G108 are now "vape-free" and "vape-free days" (#140). The quote-mark entry becomes **G109** when the AZ reviewer answers batch 4 Q7 (and Q10 here). I've corrected batch 4. **Update 3 Dec:** G109 is now in the glossary (1.9) as `proposed`; the AZ «…» choice still waits for these answers.
- **G53 note:** after the reviewers answer Q2, I'll add to G53 whether 「禁煙プラン」 is fine for vapers.
- **G24 note:** after Q3, I'll add "Don't use 'başlanğıc səviyyəsi' for points; it reads as the level name" to G24's notes.

### 12.5 Strings that most need the native reviewer

1. **Slips and stopping, the tone:** rows 14, 15, 48, 49, 58-63, 68 (no blame, no praise, both stop answers equally neutral).
2. **Vaper words:** rows 3, 18, 66 (Q1, Q2): "elektron siqaretsiz" in AZ and 「禁煙」 for vapers in JA, and nothing that reads as advice to vape.
3. **Time points:** rows 9-13, 16, 34 (Q4, Q5): day 2 and 04:00, "until the day after".
4. **The support line:** row 50 (Q6): pharmacy words for patch and gum.
5. **The AZ level-name clash:** rows 15, 34, 38 (Q3).
6. **Longest AZ lines at 200%:** rows 17, 18, 26, 66 (section 10).
7. **One name for one thing (AZ):** rows 70-73 (Q12), the older "tərgitmə" and "tüstüsüz" lines.

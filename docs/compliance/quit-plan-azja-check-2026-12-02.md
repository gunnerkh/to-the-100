# Quit-plan AZ/JA text: health-wording check

| | |
|---|---|
| Checked by | Dr. Fatima (clinical and compliance advisor), 2 December 2026 |
| Checked | Seima's AZ and JA quit-plan keys from #140 in `packages/core-i18n/src/consts/az.ts` and `ja.ts`, against the English in `en.ts` |
| Against | [Vape quit-plan ruling](vape-quit-plan-ruling-2026-12-02.md) sections 4 and 6; [compliance](compliance.md) 2.2-2.3 and 6.4; glossary G11, G53-G55, G107, G108 |
| Result | **Pass. Nothing has to change before shipping.** Two optional wording suggestions and one consistency note for Seima are listed in section 3 |

**This is not medical or legal advice.** It checks health wording and claims only. Grammar, register and naturalness are Seima's call and go to the native reviewers (decision 33). I read the AZ and JA through back-translation. Items marked **(verify)** need someone in that market to check them.

## 1. What I checked in every key

1. **No cure or treatment claims.** No 治療, 療法, 依存, 離脱, 再発 or 失敗. No "müalicə", "terapiya", "asılılıq", "abstinensiya" or "uğursuz". These words appear only in code comments that tell translators not to use them.
2. **No "smoke-free days" shown to a vaper.** Every vaper branch says "elektron siqaretsiz" or 電子たばこを吸わなかった/吸わずに. "Tütünsüz" and 「たばこなし」 appear in vaper lines only as the area name (G11, "Smoke-free points"). That use is approved in the ruling and in the English.
3. **No comparative, lifespan or disease claims.** No "safer", no "harm reduction" and no message about switching to vapes. JA never pairs 電子たばこ with 禁煙 as a way to quit (「電子たばこで禁煙」). 加熱式たばこ never appears in the vaper flow.
4. **Support and crisis lines.** The only support line in the quit plan is `quitPlan.support` (pharmacist or doctor). It has no phone numbers or quitlines, so there is nothing per country to verify. The plan has no crisis content, which is correct: stopping nicotine is not a crisis trigger (ruling 4). If a quitline number is added later, it needs the per-country verification used for crisis lines.
5. **Register.** AZ uses the polite "siz" and imperatives throughout ("açın", "seçin"). JA uses です/ます and 「〜してみてください」 for suggestions. Neither judges the user: slips use the neutral "Bir az çəksəniz" and 「吸った日があれば」.
6. **Timing claims.** None of the day-1 lines uses "sabah" or 「明日」. All of them name day 2 and `{time}`, as signed off in ruling section 6, item 6.

## 2. Result per key

P = pass. P\* = pass with an optional suggestion in section 3.

| Key | AZ | JA | Note |
|---|---|---|---|
| `checkIn.smokeFree.questionVape`, `questionVapeYesterday` | P | P | G107. "Bir az çəkdim" and 「少し吸いました」 cover vaping too (ruling 4, markets) |
| `checkIn.smokeFree.slippedReplyVape` | P | P | Uses the vape term. No blame |
| `home.areas.quitPlanDay`, `quitPlanDayA11yLabel` | P | P | Plan name G53. The AZ ordinal endings are Seima's call |
| `weeklyReview.week.vapeFreeDays` | P | P | G108 |
| `pillar.smokeFree.vapeQuit` | P\* | P | The JA fix removes the reading "you can use e-cigarettes in the plan". Approved |
| `pillar.smokeFree.quitDayOne`, `pointsStartTomorrow` | P | P | Day 2 and `{time}`. No "tomorrow" |
| `pillar.smokeFree.openQuit`, `quitDate`, `quitDay` | P | P | |
| `pillar.smokeFree.pointsPaused` (smokers) | P | P | Ships only together with `scoreInfo.smokeFreeQuit` sentence 3, which is present in both languages (K5) |
| `pillar.smokeFree.pointsPausedVape` | P | P | "Başlanğıc səviyyəsinə" and 「はじめの点数」 mean "back to where they started" (3, never 0) |
| `pillar.smokeFree.quitDayOneVape`, `pointsUpTomorrowVape` | P | P | "Artır" and 「上がります」 mean "go up", which is correct for vapers |
| `pillar.smokeFree.pointsFromQuitVape` | P | P | "Qədər" and 「まで」 followed by "the next day" match ruling 2.1 |
| `scoreInfo.smokeFreeQuit` | P | P | Sentence 3 is checked in section 4 |
| `quitPlan.title`, `startsOn`, `dayHero`, `quitDateLine` | P | P | |
| `quitPlan.freeDays`, `freeDaysHelper` | P | P | Vaper branch: G108 |
| `quitPlan.howTitle`, `how.checkIn`, `how.everyDay`, `how.slips` | P | P | The slip line says what happens, with no blame |
| `quitPlan.support` | P | P | See below the table |
| `quitPlan.changeDate`, `stopLink` | P | P | |
| `quitPlan.setup.*` | P | P | The vaper title names the vape only. The AZ smoker title says "tütün" (includes hookah, G11) |
| `quitPlan.change.*` | P | P | The vaper `pointsRestart` in AZ and JA adds "and go up again from the day after". This is true (ruling 2.2) and matches `pointsFromQuitVape` |
| `quitPlan.stop.title`, `body`, `confirm`, `keep` | P\* | P | |
| `quitPlan.stop.question` | P | P | The vaper branch asks about vaping **and** tobacco, which meets condition (d) in ruling section 6, item 3 |
| `quitPlan.stop.yes`, `yesHelper`, `no`, `noHelper`, `toast`, `keptToast` | P | P | Neither answer is judged |

**`quitPlan.support`.** The English says "nicotine replacement". AZ "nikotin plastırı və ya saqqızı" and JA 「ニコチンパッチやガム」 name two types of nicotine replacement. They name no brand, strength or dose and avoid "terapiya", 療法 and 治療. That is still signposting to a pharmacist or doctor, not treatment advice (ruling 6, item 2b), so it is approved. The line doesn't promise that either product is sold. Whether patches and gum are available over the counter in Azerbaijan and which classes apply in Japan is still **(verify)**, as in the ruling.

**JA 「禁煙プラン」 and 「禁煙開始日」 shown to vapers.** These are names, not counts of days (G107), so the "smoke-free days" rule doesn't apply. As I said in ruling 6, item 5, this is a wording question, not a health claim, and it is Seima's call. The native reviewers may suggest 「やめる日」. That is fine with me.

## 3. For Seima (none blocking)

| # | Key | What | Why |
|---|---|---|---|
| S1 | AZ `pillar.smokeFree.vapeQuit` | Optional: make it say "to stop e-cigarettes", as in the JA fix. For example: "Hazır olanda elektron siqareti tərk etmək üçün də bu plandan istifadə edə bilərsiniz." | The current "planı elektron siqaret üçün də işləyir" ("the plan works for e-cigarettes too") is much less ambiguous than the old JA, because "tərk etmə" is in the name. But it has the same shape, and the safest reading is the one that names stopping |
| S2 | AZ `quitPlan.stop.body`, vaper branch | Optional: "gündəlik elektron siqaret sualı" ("the daily e-cigarette question") could match the check-in wording, for example "“Bu günü elektron siqaretsiz keçirdiniz?” sualı" | Consistency only. The current text is accurate |
| S3 | AZ `weeklyReview.questions.quitOffer`, `quitOfferZero`, `quitOfferOpen`, `weeklyReview.week.smokeFreeDays` (older keys, not from #140) | These say "tərgitmə planı" and "tüstüsüz günlər", where G53 and G54 use "tərk etmə planı" and "tütünsüz günlər". Put them in the native-review pack | A user should see one name for the plan. This is not a health issue |

## 4. Sentence 3 of `scoreInfo.smokeFreeQuit` (3 or more smoking days in 7)

**Still pre-approved as worded**, in all three languages:

- EN: "If smoking is reported on 3 or more of the last 7 days, it counts 0 again until that changes."
- AZ: "Son 7 günün ən azı 3 günündə tütün çəkildiyi qeyd olunsa, bu dəyişənə qədər sahə yenə 0 xal verir." "Ən azı 3" means 3 or more. The passive form names nobody.
- JA: 「直近7日のうち3日以上たばこを吸ったと記録された場合は、その状況が変わるまで、また0点になります。」 「3日以上」 means 3 or more.

Why decisions 61 and 62 don't change it:
- After the first anniversary (decision 61), the plan has finished, so there is no daily question and no slips are reported. The sentence is a condition ("if ... reported"), so it stays true. The engine stops the 3-of-7 rule at the same point (`quitModeYears` = 1).
- The sentence only applies to people who smoke. A vaper goes back to 3, not 0 (ruling 2.3), which is why vapers never see this sentence.
- A person who uses both tobacco and a vape follows the smoker rules. A slip day for them might have been vaping. "Smoking is reported" still fits, because the slip answer they tap is "Bir az çəkdim" / 「少し吸いました」 ("I smoked a bit"). No change is needed.

## 5. Decisions 61 and 62

Recorded as an addendum in [ruling section 7](vape-quit-plan-ruling-2026-12-02.md#7-addendum-decisions-61-and-62-2-dec-2026). None of the keys above has to change because of either decision.

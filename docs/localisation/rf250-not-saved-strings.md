# Not saved, because the health agreement doesn't count (RF-250): Azerbaijani and Japanese, native review batch 34

| | |
|---|---|
| Version | 0.1, 1 January 2027. **NEEDS NATIVE REVIEW.** AZ and JA of all three rows approved for meaning, for team builds: Dr. Fatima (clinical and compliance advisor), 1 January 2027. Not legal or medical advice |
| Owner | Seima (localisation). Keys: Sulaman |
| English | Dr. Fatima, signed for team builds: [ruling, last section](../compliance/rulings-2026-12-31-setup-profile.md#health-answers-after-setup-saving-needs-a-valid-agreement-rf-250-1-january-2027) |
| Where | Right after a tap on save: a short message at the bottom (toast) when the page closes, or a line on the page when it stays, for example under the quit date. Nothing was saved, and saving again can't work yet, so no text says "try again" |
| Status | In the app as drafts, for team builds. State: [batch register](batch-register.md) |

## 1. Texts

All three are health wording (HW). No placeholders.

| # | When | English | AZ | Back-translation | JA | Back-translation |
|---|---|---|---|---|---|---|
| 1 | The answer to the agreement is "no" | That wasn't saved, because health information is off. | Yadda saxlanılmadı, çünki sağlamlıq məlumatlarınızdan istifadə söndürülüb. | It wasn't saved, because the use of your health information is turned off. | 健康情報の利用がオフになっているため、保存できませんでした。 | Because the use of health information is off, it couldn't be saved. |
| 2 | Must be asked again, or never answered | That wasn't saved. Answer the health agreement first. | Yadda saxlanılmadı. Əvvəlcə sağlamlıq məlumatları üzrə razılıq mətninə cavab verin. | It wasn't saved. First answer the consent text about health information. | 保存できませんでした。先に、健康情報の同意文にお答えください。 | It couldn't be saved. First, please answer the health information consent text. |
| 3 | The app must be updated first | That wasn't saved. Update the app first, then answer the health agreement. | Yadda saxlanılmadı. Əvvəlcə tətbiqi yeniləyin, sonra sağlamlıq məlumatları üzrə razılıq mətninə cavab verin. | It wasn't saved. First update the app, then answer the consent text about health information. | 保存できませんでした。先にアプリを更新してから、健康情報の同意文にお答えください。 | It couldn't be saved. Please update the app first, then answer the health information consent text. |

## 2. Notes

- **Same words as the app:** the opening is that of `common.saveError`, without "try again". Row 1 follows the sharing text for when health information is off. Row 3 follows `me.privacy.healthPausedUpdate`.
- **"Answer", not "agree":** rows 2 and 3 leave the choice open. "No" is an answer too.
- **"Please":** out of the English of rows 2 and 3 since 1 January 2027 (Dr. Fatima), as in the rest of the app. AZ and JA stay as approved: Azerbaijani never had it, and 「お答えください」 is the normal polite form in Japanese.
- **JA 「保存できませんでした」** is literally "couldn't be saved". It is the app's usual phrase for "wasn't saved".
- **Dr. Fatima's check, 1 January 2027: no changes.** 「保存できませんでした」 is right: it says clearly that nothing was saved, and the same or the next sentence says why or what to do. "Answer" is right in rows 2 and 3: "agree" would push people towards "yes".

**Length.** Azerbaijani is about 33 to 40% longer than the English (counted by hand: 74, 83 and 108 characters). **Row 3 AZ is the longest:** look at it first, at 200% text on a 360 wide phone. The message must wrap, never be cut off, and stay long enough to read. If row 3 doesn't fit, tell me; "sağlamlıq məlumatları üzrə" shouldn't simply be dropped, because the app has other agreements.

**Japanese: words that must not break across two lines**

| Row | Keep whole |
|---|---|
| 1 | 健康情報, オフ, 保存 |
| 2 | 保存, 先に, 健康情報, 同意文, お答え |
| 3 | 保存, 先に, アプリ, 更新, 健康情報, 同意文, お答え |

Good places for a break: after 「、」 and 「。」, and after 「健康情報の」. The texts have no word joiners (U+2060) yet: by [architecture 4.1](../architecture/architecture.md#41-japanese-line-breaks-no-budoux-in-version-1-20-dec-2026-hirao), one goes in only where a bad split is seen at 200% and a native reader confirms it.

## 3. For the native reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) applies.

1. **All rows, both:** is it clear that what the person just entered is not saved? Does it sound calm, and not like a reproach?
2. **Row 1, AZ:** is it fine that the sentence doesn't name what wasn't saved, or is "Bu, yadda saxlanılmadı" better?
3. **Rows 2 and 3, both:** does "cavab verin" / 「お答えください」 leave the person free to say no?
4. **Row 2, JA:** is 「先に、」 natural here, or is 「まず、」 better?

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

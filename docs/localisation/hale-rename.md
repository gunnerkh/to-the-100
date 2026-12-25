# Hale in English, Azerbaijani and Japanese

Seima (AI reviewer), 25 Dec 2026. Drafts for native review.

## 1. Writing and sound

| | Written | Read | Watch out |
|---|---|---|---|
| EN | Hale | "hail" | None known |
| AZ | Hale | "ha-le" | Looks like *hələ* ("still", "not yet"), the name *Halə*, and *halə* ("halo"). May look misspelt |
| JA | ハレ | "hare" | Meant as 晴れ (sunny), but 腫れ (**swelling**) is also "hare". Awkward for a health app |

**Only native speakers can confirm:** first impression, slang (Russian too), whether *Hale* looks misspelt, and whether ハレ suggests swelling.

## 2. Grammar

Use one value per language: Hale, Hale, ハレ. Never add an AZ ending to it (no "Hale-nin"): write "Hale tətbiqinin". Most AZ lines already do. JA particles (は, が, を, で) fit any name. Other lines can take the name as they are.

`{app}` is the name. Line numbers are from `en.ts`.

| Text | EN | AZ | JA |
|---|---|---|---|
| Score label (397) | Your score | Balınız | スコア |
| Score, spoken (421) | Your score: {score} out of 100. | Balınız: 100-dən {score}. | スコア、100点中{score}点。 |
| Not shown, off, paused, spoken (434-436): change the start only | Your score… | Balınız… | スコア… |
| Score intro (987) | Your score adds up… | Balınız uzun və… | スコアは、… |
| Buddy's score (1547) | {name}'s score, {score} out of 100 | {name}: bal, 100-dən {score} | {name}さんのスコア、100点中{score}点 |
| Not a medical service (1184) | no change | {app} tətbiqi tibbi… | no change |
| Invite (1575) | no change | no change | アプリ「{app}」で、一緒に… |
| Locked (1769) | no change | {app} tətbiqi kilidlidir | アプリ「{app}」はロックされています |
| Can't open (2126) | no change | {app} tətbiqi hazırda açılmır | 今はアプリ「{app}」を開けません |

Without "tətbiqi" or 「」, the name can read as a person or as "sunny".

**For Sulaman:**
- Settings paths (225-226) and "allow {app}" lines (1784, 2223) must match the name under the phone's icon. If that stays "Hale" in Japanese, those JA lines need "Hale", not ハレ.
- Fill `{app}` once, in `buildResources` (`createI18n.ts`), so saved agreement copies hold the finished name (Hirao).
- The name is also in `app.config.ts`, `locales/*.json`, `scoreText.ts`, the AZ endings check and the sign-in email (`config.toml`, `sign-in-code.html`). `app.config.ts`, `locales/*.json` and the email can't read `{app}`: a test checks that they match.

## 3. Score label and glossary

"Your score" is **Balınız** in AZ. In JA use **スコア**: あなたのスコア sounds translated. Halimat: "Your score" above "Your score is paused" repeats itself.

Proposed lines:

- **G01:** Hale / Hale / ハレ. Working name. Never add an AZ ending. Not "Halə", "ヘイル" or "晴れ".
- **G02:** Your score / Balınız / スコア. Never "Hale score", "health score", "sağlamlıq balı" or 「健康スコア」.

## 4. For Dr. Fatima

- **Agreements:** health checkbox, 4 versions (1281-1284); AI reading (1724, 1727). Dr. Fatima ruled on 25 Dec 2026: these are drafts (0.x), so it is a correction. Run `agreements:refresh`; no new version, and nobody is asked again. The saved copies hold the finished name. After 1.0, a change of name alone is a new minor version, without asking again; counsel confirms.
- **Health and safety:** score intro (987), "not a medical or emergency service" (1184).
- **Deletion:** 1948, 1998, 2093, 2120.
- **Access to health data:** 1784, 2223, and the phone's four permission questions in `locales/*.json` (health, camera, photos, Face ID).
- **Product improvement:** not asked yet, so no text.
- **The name:** ハレ is accepted inside the team. Native reviewers must answer before outsiders see the Japanese app (Dr. Fatima, 25 Dec 2026).

## 5. For the founder's message, 28 December

> The files call our app "To-the-100". Its new working name is Hale (ハレ in Japanese), so read "To-the-100" as Hale everywhere.
>
> One question: what does this name make you think of, and could it sound bad, funny or medical in your language?

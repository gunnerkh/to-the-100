# UX/UI review: To-the-100

> **Superseded (languages):** this review's language recommendation (launch in Azerbaijani and Russian, with Arabic and right-to-left after testing; see finding 11, "Usability tests to run" and decision 7) was replaced by the founder's decision. The launch languages are **English, Azerbaijani and Japanese** (see the [PRD](../../product/prd.md) and [design foundations, localisation](../../design/README.md#6-localisation)). Layouts still use start and end so right-to-left can be added later. The rest of this review stands.

## Verdict

The behavioural design is strong: passive data first, one-tap confirms, "unknown is not zero" and the one-nudge budget are better than most apps in the category. The information architecture is not. It asks a 40-70-year-old to understand 11 metaphorical pillars, two scores, a bonus, a completeness percentage, streaks and circles, and few of those pillar names survive translation. Fix the hierarchy and the naming before anyone opens Figma, because every screen inherits them.

## Findings (ranked)

### 1. Too many numbers: two scores, a bonus and a percentage
**Severity:** critical
**Problem:** Home may show a To-the-100 score (say 61), a daily score "74 +2", "based on 70% of inputs" and pillar points out of 13, 15 or 6. Users will ask which number is me, whether it is 76, and why today is higher than my total.
**Reasoning:** Older users read any number out of 100 as a grade. Two grades that disagree erode trust, and the transparency positioning depends on trust. A percentage beside a score reads as a third grade ("I got 70%").
**Recommendation:** Make To-the-100 the only number out of 100. Show the daily layer as today's progress (a ring or "Today: 4 of 5 done"), not a second 0-100 score. Show Extras as ticks or badges, not "+2". Replace "70% of inputs" with "Measured: 8 of 11 areas" and list what is missing.

### 2. Pillar names do not work for this audience or in translation
**Severity:** critical
**Problem:** Alcohol is called "Clear Mind", which sounds like mental health and collides with "Calm". "Balance" means body weight and waist, but a 65-year-old will read it as balance and falls. "Clean Air" sounds like air pollution. "Power" could mean energy or electricity. "Moai" is the Easter Island statues to most people. "Fuel" and "Recharge" are tech-marketing English.
**Reasoning:** These metaphors are untranslatable or misleading in Azerbaijani, Russian, Turkish and Arabic, so translators will either go literal or lose the meaning. Users who cannot tell what a pillar measures cannot act on it.
**Recommendation:** Use plain labels with an icon in the UI: Activity, Food, Smoke-free, Fitness & strength, Health numbers, Body, Sleep, Alcohol, Family & friends, Mood, Purpose. Keep Moai and Ikigai as story names in marketing. Card-sort the labels in every launch language.

### 3. Eleven pillars is too many for navigation
**Severity:** high
**Problem:** An 11-tile grid with uneven maximums (13 vs 3) has no hierarchy and makes pillars hard to compare.
**Reasoning:** Scanning and working memory favour about 4-5 groups, especially in this age range.
**Recommendation:** Group the pillars into Body (Activity, Fitness, Body), Daily habits (Food, Sleep, Alcohol, Smoke-free), Mind & people (Mood, Family & friends, Purpose) and Health numbers. Show each pillar as a 5-step level of its own maximum, not raw points. Home shows the focus pillar plus one action; everything else is one tap down.

### 4. The day-1 score will feel arbitrary
**Severity:** high
**Problem:** A never-smoker who doesn't drink starts with 19 free points. A smoker sees 0/13. Vital Signs is mostly "unknown", and Power is estimated for phone-only users.
**Reasoning:** Screen 11 is the "aha" moment. An unexplained 52 gets either distrusted or felt as judgement, and smokers see their biggest pillar at zero in minute two.
**Recommendation:** Design the first score as "what we know / what we estimated / what's missing", with a "why" tap-through. Show smokers a quit-path preview instead of a bare 0. Label week 1 as "Building your baseline", with no trends until day 7.

### 5. The daily check-in is longer than "3 taps" claims
**Severity:** high
**Problem:** The cards plus the conditional cards, two AI buttons and Done add up to two scrolling screens at large font sizes. An untapped food chip is ambiguous ("no" or "forgot"?). A list of "limit" foods sits on screen every day.
**Reasoning:** Ambiguous chips produce unreliable data, a daily list of bad foods feels like being judged, and the AI buttons compete with Done.
**Recommendation:** Ask "What did you have today?" (6 positive chips plus "None of these"), then one question: "Any processed meat, sweets, fried food or sugary drinks?" (No / Yes, then chips). Every card needs an explicit answer. Put a single "Snap or say it" entry inside the food card. Use a sticky "Done (3 of 3)" button. At 200% font, the core cards must fit in about 1.5 screens.

### 6. Accessibility is not specified anywhere
**Severity:** high
**Problem:** The concept relies on sliders (sleep, sitting/TV, cigarettes), emoji faces, chip rows and a bonus shown in colour. Many older Android users already run the largest system font size.
**Reasoning:** Sliders are hard with tremor or arthritis. Emoji look and read differently across vendors and cultures. Colour-only cues fail for colour-blind users.
**Recommendation:**
- 18sp body text, 48dp minimum targets (56dp for primary actions), 8dp spacing between chips.
- Replace sliders with steppers or preset buttons.
- Use custom face illustrations with text labels instead of system emoji.
- Keep 4.5:1 contrast and never rely on colour alone.
- Scale to 200% font without truncation.
- Full TalkBack labels, including "61 out of 100".
- Copy at a 6th-grade reading level.

### 7. Sensitive data on shared phones
**Severity:** high
**Problem:** In the target markets, phones are often shared with a spouse or handed to grandchildren. A notification preview reading "Drinks today?" or "Smoke-free today?" can out a user to their family.
**Reasoning:** That is a real harm in markets where alcohol is socially or religiously sensitive, and it drives uninstalls.
**Recommendation:** Neutral notification text by default ("Your check-in is ready"). Offer an optional PIN or biometric lock at onboarding. Show a "What your circle sees" preview before anyone joins a circle, with nothing sensitive shared by default.

### 8. Tone needs a copy system, not good intentions
**Severity:** medium
**Problem:** The report sets tone rules, but red/green pillar states, a smoker's 0 and the daily "limit" foods still judge users visually.
**Recommendation:** Write a tone guide with banned and approved phrases in each language. Use a neutral-to-warm scale and no red for health states. Respect "hide weight" everywhere, including trends and circles. After a low mood answer, show a supportive line, not a score change.

### 9. Consent and permissions will feel like legal walls
**Severity:** medium
**Problem:** Screen 4 stacks GDPR consent with Health Connect's long, system-styled permission list. On Android 13 and below, Health Connect may need a separate install.
**Recommendation:** Use layered consent: a short summary, "What we never do" (ads, selling), then the full text. Add a pre-permission screen that names the 3-4 data types that matter. Design the not-installed and denied paths as full flows.

### 10. Onboarding is 14 screens, and "90 seconds" is optimistic
**Severity:** medium
**Problem:** With AUDIT-C, 4 baseline questions, sign-in and a possible Health Connect install, expect 3-5 minutes for an older user.
**Recommendation:** Cut to about 9 screens. Merge Welcome with "Your why". Move "Typical day" and "Invite" to days 2-3. Add a progress indicator and "skip for now" everywhere except the legal consent.

### 11. Localisation goes beyond translation
**Severity:** medium
**Problem:** The food chips assume a Western Mediterranean diet; bread, sweetened tea, plov and dolma are missing. Ramadan breaks the sleep-regularity and meal scoring. A Sunday review clashes with a Friday/Saturday weekend. RTL mirrors the score, trends and the "+" sign.
**Recommendation:** Build the food chips per locale, with local dish photos. Add a fasting mode that pauses regularity scoring. Default the review day to the local weekend. Build RTL-ready layouts and Eastern Arabic numerals from day one, and allow for 30-40% text expansion.

## Key screens to design first

1. **Home / Today**, in three states: day 1, a typical day, and the smoker or low-completeness case.
2. **Daily check-in and result**, at 200% font, in Russian and in Arabic RTL.
3. **First score (onboarding screen 11)**, showing what's known, estimated and missing.
4. **Pillar detail**, covering measured, estimated, unknown and stale values, plus "why it moved".
5. **Consent + Health Connect permission**, including the not-installed and denied paths.
6. **Weekly review** in week 1 (thin data) and in a quarterly week (longest session).
7. **Circle privacy preview** and the notification copy spec.

## Usability tests to run

- **5-second Home test**: "What is your score? What does +2 mean?" Target 80% correct.
- **Card sort of pillar labels**, with 8-10 people aged 40-70 per launch language.
- **Moderated onboarding test** on low/mid-range Android phones, using each participant's own font settings. Measure time and drop-off per screen.
- **2-week diary study** of the check-in with phone-only users. Measure real time spent, data ambiguity and reactions to the alcohol, smoking and food screens.
- **Accessibility pass**: TalkBack, 200% font, colour-blindness simulation, and participants with tremor or low vision.
- **RTL review** with native Arabic speakers before committing to an Arabic launch.

## Decisions the founder must make

1. **One score or two?** Recommended: one 0-100 score; the daily layer becomes "today's progress".
2. **Pillar names.** Recommended: plain labels in the UI; Moai and Ikigai for storytelling only.
3. **Pillar display.** Recommended: 4 groups, each pillar shown as a level, not raw points.
4. **Completeness.** Recommended: "8 of 11 areas measured", never a percentage.
5. **Extras reward.** Recommended: badges and ticks, with no numeric bonus next to the score.
6. **Check-in structure.** Recommended: 3 required cards with explicit "none" answers, limit foods as one yes/no question, and one AI entry point.
7. **Languages.** Recommended: launch in Azerbaijani and Russian, build RTL-ready layouts now, add Arabic after RTL testing.
8. **Shared-phone privacy.** Recommended: neutral notifications and an optional app lock, both offered at onboarding.
9. **Onboarding length.** Recommended: about 9 screens, with "typical day" and "invite" deferred.

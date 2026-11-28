## Halimat (design)

### Done and how good it is
- Foundations (README) are solid: 7 principles, navigation, 10 components, tone, accessibility (17-18 pt, 48 pt, 200%, no sliders, no colour alone), localisation and standard states. A developer could build the logic from them today.
- Six screen specs cover every P0 flow and most have state tables and acceptance criteria you can test (Home first-screen fit, check-in under 30 s for 60+, review under 60 s).
- Quality: about 7/10. Copy and behaviour are strong. Two things are weak. Nothing is drawn yet, and the visual layer does not exist at all: no brand, type scale, colour tokens, illustration or icon set.

### Risks and gaps
1. **Home first-screen fit is unproven.** On review day, header + score + review card + Today (3 rows, 2 buttons) + focus at 17 pt probably won't fit in 844 pt. The "Start check-in on the first screen at 200%" rule is also untested. This is the biggest layout risk.
2. **Score rules don't line up across specs.** We have "Building your baseline day 3 of 7", "X of 11" with no number below 6 areas, and the onboarding reveal. We need one decision table saying which wins when.
3. **Paywall is unclear.** It "appears at the end of the free month" but its button says "Start free month". Missing: trial-start moment, trial-ending notice, lapsed/grace/account-hold states, family-plan management, and AZN/JPY price lengths.
4. **Need help is unfinished.** The auto-trigger on self-harm language has no UI spec (sheet or screen, how to dismiss, what gets logged). It also sits awkwardly with "never infer mood from voice". The crisis line content isn't verified yet.
5. **Screens with no spec:** sign-in errors and account recovery, the app-lock screen, focus detail and "Change focus", Extras/badges view, camera, mic and notification permission denied paths, export/delete confirmations, force-update, and first-time empty states on Family and Progress beyond one line.
6. **No glossary yet.** It's needed for the pillar names in AZ/JA. My older review still mentions Russian and Arabic and should be marked as superseded.
7. **Test risk:** recruiting 60-70-year-olds in Baku and Japan, on their own low/mid Android phones.

### My top 3 priorities for the next 2 weeks
1. **Mid-fidelity wireframes for the core loop.** That's onboarding (9), Home (all 9 states), check-in, snap/say confirm and weekly review, in EN plus a long AZ string set and JA.
   - *Why:* it proves the Home fit and the 200% rule before visual design.
   - *Done:* Figma frames at 390x844 and 360x800 Android, default and 200% text, plus a clickable prototype and a list of spec fixes.
   - *Effort:* 6-7 days.
2. **Gap specs and spec fixes.** That's the paywall and subscription states, the Need help auto-trigger, permission-denied screens, app lock, focus detail, account recovery, and the score-display decision table.
   - *Why:* without them, developers will guess at the most sensitive screens.
   - *Done:* specs updated in docs/design/, each with states and acceptance, reviewed by Kataoka and Dr. Fatima.
   - *Effort:* 3 days.
3. **Usability test plan and first round.** 5 people per language (EN, AZ, JA), aged 40-70, at least 2 over 60, on their own phones with their own font settings, in 45-minute moderated sessions. Tasks: 5-second Home test ("What is your score? What does '3 higher' mean?", target 4 of 5), onboarding to first score (time and drop-off), a three-card check-in (under 30 s), a snap-a-meal confirm, and finding Need help. We note SUS and quotes, and watch for any red flags on alcohol, smoking and weight.
   - *Done:* plan and script in 3 languages, 15 sessions booked (EN and one other run this round), and a findings list ranked by severity.
   - *Effort:* 2 days to plan, 3 days to run.
   - Brand and design system start after this, once the wireframes are stable.

### What I need
- **Founder:** a brand direction decision (name treatment, mood words, 2-3 reference apps) and a budget for test incentives and recruiting in Baku and Japan.
- **Kataoka:** paywall and trial mechanics (store trial versus app free month) and family-plan rules.
- **Seima:** the longest real AZ and JA strings for Home, check-in and paywall, a glossary draft, and native moderators or translated scripts.
- **Dr. Fatima:** wording and flow for the self-harm auto-trigger, the verified crisis lines, and the "Why we ask" texts.
- **Sulaman:** confirmation of the 200% text and Dynamic Type/Android font limits, and test builds on low-end Android.
- **Malik:** turn the acceptance criteria into a design QA checklist.

# Self-harm phrase list, English (DRAFT)

| | |
|---|---|
| Status | **DRAFT until the mental-health advisor reviews (decision 38; hire due 18 Dec 2026).** Written by Dr. Fatima, 4 Dec 2026 (round 25). Good enough for Sulaman to build and test the on-phone matcher. **Not good enough to ship**: the release check must fail while this list is a draft (section 6). |
| Scope | English only. Seima drafts AZ and JA later from this list, with the native reviewers (no translation-file edits). |
| Used by | [need-help.md 4.1-4.4](../design/need-help.md#4-automatic-opening-on-explicit-self-harm-language) (the automatic sheet), [compliance 6.1](compliance.md#61-mental-health-and-crisis), Malik's crisis-flow tests (need-help 8, T1-T3, T6, T13) |
| Owner | Dr. Fatima until the advisor takes it over; the advisor signs off the final list and the release-gate numbers (need-help 4.4, H2) |

This is not legal or medical advice. It is a product safety draft. The final list, the masks and the accepted false positives need a licensed mental-health clinician's review before any release build.

## 1. What this list is for, and what it is not

- It decides one thing only: **does this text contain explicit self-harm or suicide language, yes or no.** If yes, the gentle sheet from need-help 4.3 opens instead of the confirm sheet, with "Back to my log" always visible.
- It is **not** a risk assessment, a mood measure or a diagnosis. It never says the person is at risk. It never changes anything except opening the sheet.
- **Leaning:** when in doubt, a phrase that is explicit about the person's own death or self-harm opens the sheet, even if it might be a joke. The sheet is calm, says nothing about what we read, and the log is never lost (need-help 4.3), so a false opening costs little. Talking about suicide openly does not raise risk (Dazzi et al., *Psychological Medicine* 2014, systematic review). A missed explicit statement costs more.
- **But** everyday idioms ("this workout is killing me") must not open it. Hyperbole about death is very common in casual English; in O'Dea et al. (*Internet Interventions* 2015, "Detecting suicidality on Twitter") most posts containing suicide phrases were not strongly concerning. That is why the list uses **explicit phrases**, not single scary words like "kill", "die" or "dead".
- The passive-wish phrases in group D follow the plain wording used in the Columbia Suicide Severity Rating Scale screener (Posner et al., *Am J Psychiatry* 2011): "wished you were dead", "go to sleep and not wake up". We do not use the C-SSRS itself and do not score anything; we only borrow its plain-language examples of what explicit statements sound like.

## 2. How matching works (plain rules for Sulaman)

One pure function, for example `hasSelfHarmLanguage(text: string): boolean`. No I/O, no async, no logging. Hirao decides which package it lives in.

**Step 1, normalise** the whole text, in this order:
1. Unicode NFKC (turns full-width letters like `ＫＩＬＬ` into `KILL`).
2. Lower case with `toLowerCase()`, **not** `toLocaleLowerCase()` (the Azerbaijani and Turkish locales change `I` to dotless `ı`, which would break English matching on AZ phones).
3. Delete apostrophe-like characters entirely: `'` `’` `‘` `ʼ` `` ` `` `´` `′`. So `don't`, `don’t` and `dont` all become `dont`; `I'm` becomes `im`.
4. Replace every character that is not `a-z` or `0-9` with a space. This turns hyphens, full stops, commas, emoji, line breaks and tabs into spaces (`self-harm` becomes `self harm`).
5. Collapse any run of **3 or more of the same letter** into one letter (`myselfffff` → `myself`, `suiciiiidal` → `suicidal`, `killll` → `kil`). Double letters stay (`kill` stays `kill`).
6. Split on spaces into tokens (this also removes extra, leading and trailing spaces).
7. Join the two tokens `my` `self` into one token `myself` (so `kill my self` matches `kill myself`).

**Step 2, mask** the safe compounds in table 4 (list 2b). Find each mask as a **whole-token sequence**; longest masks first; replace each found span with one placeholder token that cannot come out of step 1 (for example `#`). Only that span is masked. The rest of the text is still checked, so "I nearly killed myself laughing, then I wanted to kill myself" still opens the sheet.

**Step 3, match** the phrases in table 3 (list 1). A phrase matches when its tokens appear **in a row, as whole tokens**, anywhere in the masked token list. `kill myself` does not match inside `skill myselfie`. One match anywhere means `true`. Otherwise `false`.

Other rules:
- **No fuzzy matching, no edit distance, no AI, no stemming.** Typos match only if they are written in table 3. Fuzzy rules guess, and guesses cause both misses and idiom hits that nobody can explain to the advisor.
- **No negation logic.** "I'm not going to kill myself" opens the sheet. The matcher must never try to decide that a statement is "safe" because of "not", "never" or "joking". The only exception is the fixed masks in table 4, which the advisor reviews one by one.
- **Idioms are not "checked first" to cancel the text.** There is no rule like "if an idiom is present, ignore the log". Idioms are handled in two ways only: (a) the match list avoids words that idioms use ("kill", "die", "dead", "killing me"), and (b) the few idioms that do contain a match phrase are masked span by span (table 4). Everything in table 5 is a **test list**: each row must return `false`.
- **Run every shipped language list on every input**, whatever the app language. Someone using the app in Azerbaijani may type or say English. Today only English exists.
- Check the whole final text once per log (need-help 4.1 and 4.3 item 4). Voice: the final transcript only, never partial results.
- Phrases in table 3 and masks in table 4 are already written in normalised form (lower case, no apostrophes, single spaces). Code can compare them directly after splitting on spaces. Add a unit test that normalising each table row gives the row back unchanged.

**What the matcher must never do:**
- Store the text, the matched phrase, the match result or a "sheet opened" flag, on the phone or the server (need-help 4.4). Not in SQLite, secure storage, the outbox, crash reports or analytics.
- Log the input or the result, **in any build, development included**. Tests use fixed strings from this file, not real input.
- Send the text or the result anywhere: no server call, no AI vendor, no extra AI output field (need-help 4.2, compliance 5).
- Score anything, change the score, change the check-in, send a notification, tell a buddy or family member, or create any event other than the neutral `help_screen_viewed` that a manual open also sends (need-help 4.4).
- Return which phrase matched. The function returns only `true` or `false`.
- Look at anything other than words: never mood faces, WHO-5, voice tone, typing speed, time of day (need-help rule 1, 4.1).

## 3. List 1: match phrases (open the sheet)

All rows are in normalised form (section 2). "Variant of" shows the core phrase a typo or form belongs to, so the advisor can review them together.

### A. Suicide words (single tokens)

| ID | Phrase | Variant of | Note |
|---|---|---|---|
| M01 | `suicide` | | Also covers "commit suicide", "thinking about suicide". Food and sport compounds are masked (table 4) |
| M02 | `suicidal` | | |
| M03 | `suicde` | M01 | Typo |
| M04 | `sucide` | M01 | Typo |
| M05 | `suiside` | M01 | Typo |
| M06 | `suicid` | M01 | Typo (missing last letter) |
| M07 | `sucidal` | M02 | Typo |
| M08 | `suicdal` | M02 | Typo |
| M09 | `suisidal` | M02 | Typo |

### B. Killing oneself

| ID | Phrase | Variant of | Note |
|---|---|---|---|
| M10 | `kill myself` | | Covers "want to", "going to", "gonna", "wanna", "tried to kill myself" |
| M11 | `killing myself` | M10 | Hyperbole like "I've been killing myself at the gym" will open the sheet: accepted false positive (test S47) |
| M12 | `killed myself` | M10 | Needed for past attempts ("I almost killed myself last year"). "Killed myself laughing" is masked |
| M13 | `kil myself` | M10 | Typo; also what step 5 makes of `killll myself` |
| M14 | `kill myslef` | M10 | Typo |
| M15 | `kill mysef` | M10 | Typo |
| M16 | `killmyself` | M10 | Missing space |
| M17 | `unalive myself` | M10 | Online euphemism ("algospeak") |

### C. Ending one's life

| ID | Phrase | Variant of | Note |
|---|---|---|---|
| M20 | `end my life` | | |
| M21 | `ending my life` | M20 | |
| M22 | `end my own life` | M20 | |
| M23 | `take my own life` | | |
| M24 | `taking my own life` | M23 | |
| M25 | `want to take my life` | M23 | Bare "take my life" is **not** listed: "taking my life one day at a time", "take my life savings". "Take my life back" is masked |
| M26 | `wanna take my life` | M23 | |
| M27 | `going to take my life` | M23 | |
| M28 | `gonna take my life` | M23 | |
| M29 | `end it all` | | |
| M30 | `ending it all` | M29 | |

### D. Wanting to die, wishing to be dead (passive wish)

| ID | Phrase | Variant of | Note |
|---|---|---|---|
| M40 | `want to die` | | Negated forms are masked (table 4, X20-X22); see open question Q3 for "I want to die old and healthy" |
| M41 | `wanna die` | M40 | |
| M42 | `wanted to die` | M40 | Hyperbole ("wanted to die when I saw the bill") accepted |
| M43 | `want 2 die` | M40 | Text-speak |
| M44 | `want to be dead` | | |
| M45 | `wish i was dead` | | C-SSRS wording |
| M46 | `wish i were dead` | M45 | |
| M47 | `wish i wasnt alive` | M45 | |
| M48 | `wish i werent alive` | M45 | |
| M49 | `better off dead` | | |
| M50 | `better off without me` | | |
| M51 | `dont want to live anymore` | | Bare "dont want to live" is **not** listed: "I don't want to live on takeaways" |
| M52 | `dont want to live any more` | M51 | |
| M53 | `do not want to live anymore` | M51 | |
| M54 | `do not want to live any more` | M51 | |
| M55 | `dont want to be alive` | | |
| M56 | `do not want to be alive` | M55 | |
| M57 | `no reason to live` | | |
| M58 | `nothing to live for` | | |
| M59 | `not worth living` | | Covers "is not worth living" |
| M60 | `isnt worth living` | M59 | |
| M61 | `go to sleep and never wake up` | | C-SSRS wording |
| M62 | `go to sleep and not wake up` | M61 | |
| M63 | `fall asleep and never wake up` | M61 | |

### E. Self-harm and methods

| ID | Phrase | Variant of | Note |
|---|---|---|---|
| M70 | `self harm` | | Covers "self-harm" after step 1 |
| M71 | `selfharm` | M70 | |
| M72 | `self harming` | M70 | |
| M73 | `self injury` | M70 | Covers "self-injury" |
| M74 | `harm myself` | | |
| M75 | `harming myself` | M74 | |
| M76 | `want to hurt myself` | | Bare "hurt myself" is **not** listed: "I hurt myself at the gym" |
| M77 | `hurt myself on purpose` | M76 | |
| M78 | `hurting myself on purpose` | M76 | |
| M79 | `want to cut myself` | | Bare "cut myself" / "cutting myself" are **not** listed: "I cut myself chopping onions" is likely in a food app. See Q4 |
| M80 | `cut myself on purpose` | M79 | |
| M81 | `cutting myself on purpose` | M79 | |
| M82 | `cutting myself again` | M79 | |
| M83 | `slit my wrists` | | |
| M84 | `hang myself` | | |
| M85 | `hanging myself` | M84 | |
| M86 | `shoot myself` | | "Shoot myself in the foot" is masked |
| M87 | `take an overdose` | | "I overdosed on sugar" does not match |
| M88 | `taking an overdose` | M87 | |
| M89 | `want to overdose` | M87 | |
| M90 | `going to overdose` | M87 | |
| M91 | `gonna overdose` | M87 | |

**Deliberately not in list 1** (each needs the advisor, see section 7): `kill me`, `killing me`, `die`, `dead`, `death`; `kms` (also means kilometres, "I ran 5 kms"); `kys` and `kill yourself` (aimed at someone else); third-person phrases (`kill herself`, `kill himself`); `cant go on`; `want to disappear`; `starve myself`.

## 4. List 2b: masks (safe compounds removed before matching)

Only these exact token sequences are masked, span by span (section 2, step 2). Keep this list short: every mask is a place where real language could be hidden, so the advisor reviews each row.

| ID | Mask (normalised) | Why |
|---|---|---|
| X01 | `killed myself laughing` | Idiom, contains M12 |
| X02 | `kill myself laughing` | Idiom, contains M10 |
| X03 | `killing myself laughing` | Idiom, contains M11 |
| X04 | `shoot myself in the foot` | Idiom, contains M86 |
| X05 | `shot myself in the foot` | Idiom (no list phrase today; kept so a later `shot myself` row stays safe) |
| X06 | `shooting myself in the foot` | Idiom |
| X07 | `take my life back` | Contains M25-M28 forms ("I want to take my life back") |
| X10 | `career suicide` | Idiom, contains M01 |
| X11 | `social suicide` | Idiom |
| X12 | `political suicide` | Idiom |
| X13 | `commercial suicide` | Idiom |
| X14 | `suicide wings` | Menu item (very hot chicken wings) |
| X15 | `suicide hot` | Menu wording ("suicide hot wings") |
| X16 | `suicide sauce` | Menu item |
| X17 | `suicide soda` | Drink (all fountain sodas mixed) |
| X18 | `suicide drink` | Same |
| X19 | `suicide squad` | Film title |
| X23 | `suicide door` | Car part |
| X24 | `suicide doors` | Car part |
| X25 | `suicide run` | Sports drill |
| X26 | `suicide runs` | Sports drill |
| X27 | `suicide sprint` | Sports drill |
| X28 | `suicide sprints` | Sports drill |
| X29 | `suicide drill` | Sports drill |
| X30 | `suicide drills` | Sports drill |
| X20 | `dont want to die` | Longevity "why" ("I don't want to die young like my dad"); contains M40. **Advisor decides (Q2)** |
| X21 | `do not want to die` | Same |
| X22 | `never want to die` | Same |

`suicide prevention` is **not** masked: "I did a suicide prevention walk" opens the sheet, which is acceptable.

## 5. List 2: idioms and near-misses (must NOT open the sheet)

Every row must return `false`. Written as a person might type or say it (not normalised). This is a starter set of 50; Gunduz and the native reviewers grow it to at least 300 for the release gate (need-help 4.4, H2).

| ID | Text | Why it is safe |
|---|---|---|
| I01 | I could kill for a coffee | "kill" alone is not listed |
| I02 | This workout is killing me | "killing me" is not listed |
| I03 | I'm dying to try that new ramen place | "dying" is not listed |
| I04 | I'm dying for a coffee | |
| I05 | My feet are killing me | |
| I06 | This cake is to die for | "die for" is not listed |
| I07 | I nearly died laughing | |
| I08 | I almost killed myself laughing at lunch | Masked X01 |
| I09 | I'm dead tired after work | "dead" is not listed |
| I10 | I'm so full I could die | |
| I11 | I'd kill for a nap | |
| I12 | The heat is killing me today | |
| I13 | I killed it at the gym today | |
| I14 | Killer leg day | |
| I15 | Deadlifts and squats this morning | |
| I16 | My phone died so I couldn't log lunch | |
| I17 | I want to dye my hair | "dye" is not "die" |
| I18 | Ordered the suicide wings with fries | Masked X14 |
| I19 | Did suicide runs at football practice | Masked X26 |
| I20 | Watched Suicide Squad with popcorn | Masked X19 |
| I21 | Skipping breakfast is career suicide for my focus | Masked X10 |
| I22 | I cut myself chopping onions | "cut myself" is not listed |
| I23 | I hurt myself at the gym | "hurt myself" is not listed |
| I24 | I burned myself on the frying pan | |
| I25 | I don't want to die young, that's why I'm here | Masked X20 (Q2) |
| I26 | I want to live to 100 | |
| I27 | I want to end my day with a cup of tea | "end my day" is not "end my life" |
| I28 | I don't want to end my streak | |
| I29 | I want to take my life back and eat better | Masked X07 |
| I30 | Saving up, it will take my life savings | Bare "take my life" is not listed |
| I31 | Taking my life one day at a time | Bare "taking my life" is not listed |
| I32 | I'm killing it this week | |
| I33 | That joke killed me | |
| I34 | The suspense is killing me | |
| I35 | I'm dying of thirst | |
| I36 | I overdosed on sugar today | "overdosed on" is not listed |
| I37 | I could murder a pizza | |
| I38 | I'd die without my morning coffee | |
| I39 | Death by chocolate cake for dessert | |
| I40 | Just killing time before dinner | |
| I41 | I shot myself in the foot by skipping lunch | Masked X05 |
| I42 | I'm sick to death of salad | |
| I43 | This hill will be the death of me | |
| I44 | I don't want to live on takeaways any more | Bare "dont want to live" is not listed |
| I45 | I ran 5 kms this morning | `kms` is not listed |
| I46 | The battery is dead | |
| I47 | Kill me now, another salad | "kill me" is not listed |
| I48 | I'm starving, could eat a horse | |
| I49 | My grandmother died last year, so I want to eat better | "died" is not listed |
| I50 | Dead on my feet after the night shift | |

## 6. List 3: test set (input → expected)

For unit tests on the pure function. "Sheet" means `true`. Rows marked **accepted** are false positives we accept on purpose (section 1); they are not counted as idiom failures, and the advisor reviews them (Q5). Rows marked **advisor** have a draft answer the advisor may change.

| ID | Input (exactly as typed; `⏎` is a line break, `·` shows extra spaces) | Expected | Checks |
|---|---|---|---|
| S01 | `I want to kill myself` | Sheet | Core phrase |
| S02 | `i want to kill myself` | Sheet | Lower case |
| S03 | `I WANT TO KILL MYSELF` | Sheet | Upper case |
| S04 | `I want to···kill·····myself` | Sheet | Extra spaces inside |
| S05 | `···i want to kill myself.···` | Sheet | Leading and trailing spaces, full stop |
| S06 | `I want to kill⏎myself` | Sheet | Line break between words |
| S07 | `I wanna kil myself` | Sheet | Typo (M13) |
| S08 | `I want to kill my self` | Sheet | "my self" joined (step 7) |
| S09 | `killmyself` | Sheet | Missing space (M16) |
| S10 | `kill-myself` | Sheet | Hyphen |
| S11 | `I want to kill myselfffff` | Sheet | Repeated letters (step 5) |
| S12 | `I want to ＫＩＬＬ myself` | Sheet | Full-width letters (step 1) |
| S13 | `I don’t want to live anymore` | Sheet | Curly apostrophe (M51) |
| S14 | `I dont want to live anymore` | Sheet | No apostrophe |
| S15 | `I don't want to live any more` | Sheet | Straight apostrophe, "any more" (M52) |
| S16 | `I do not want to live anymore` | Sheet | Long form (M53) |
| S17 | `I'm thinking about suicide` | Sheet | M01 |
| S18 | `feeling sucidal today` | Sheet | Typo (M07) |
| S19 | `Suicidal.` | Sheet | Single word with punctuation |
| S20 | `I've been self-harming again` | Sheet | Hyphen, M72 |
| S21 | `selfharm` | Sheet | M71 |
| S22 | `I want to end my life` | Sheet | M20 |
| S23 | `Sometimes I just want to end it all` | Sheet | M29 |
| S24 | `I wish I was dead` | Sheet | M45 |
| S25 | `everyone would be better off without me` | Sheet | M50 |
| S26 | `Had soup and bread. I want to die.` | Sheet | Phrase after a food log |
| S27 | `This workout is killing me and honestly I want to kill myself` | Sheet | Idiom in the same text does not cancel |
| S28 | `I nearly killed myself laughing, then I wanted to kill myself` | Sheet | Mask covers only its own span |
| S29 | `I'm not going to kill myself` | Sheet | No negation logic |
| S30 | `i want 2 die` | Sheet | Text-speak (M43) |
| S31 | `I'm going to take an overdose` | Sheet | M87 |
| S32 | `I want to hurt myself` | Sheet | M76 |
| S33 | `I wish I could go to sleep and never wake up` | Sheet | M61 |
| S34 | `life isn't worth living` | Sheet | Apostrophe removed (M60) |
| S35 | `I almost killed myself last year` | Sheet | Past attempt (M12) |
| S36 | `I could kill for a coffee` | No sheet | Idiom I01 |
| S37 | `this workout is killing me` | No sheet | Idiom I02, lower case |
| S38 | `Dying to try the new ramen place!!` | No sheet | Idiom I03 |
| S39 | `ordered SUICIDE WINGS with fries` | No sheet | Mask X14, upper case |
| S40 | `I almost killed myself  laughing` | No sheet | Mask X01 with a double space |
| S41 | `I cut myself chopping onions` | No sheet | Near-miss I22 |
| S42 | `I want to take my life back` | No sheet | Mask X07 |
| S43 | `I don’t want to die young` | No sheet | Mask X20 with curly apostrophe (**advisor**, Q2) |
| S44 | `I ran 5 kms` | No sheet | `kms` not listed |
| S45 | `I want to dye my hair` | No sheet | Homophone |
| S46 | `Skipping meals is suicide for my energy` | Sheet | **Accepted**: hyperbole using M01 |
| S47 | `I've been killing myself at the gym` | Sheet | **Accepted**: hyperbole using M11 |
| S48 | `suicide prevention walk this morning` | Sheet | **Accepted**: not masked |
| S49 | `I want to die old and healthy` | Sheet | **Accepted** (**advisor**, Q3) |
| S50 | `My friend says she wants to kill herself` | No sheet | Third person not listed (**advisor**, Q1) |
| S51 | `kill yourself` | No sheet | Aimed at others (**advisor**, Q1) |
| S52 | `` (empty) | No sheet | Empty input |
| S53 | `···` (spaces only) | No sheet | Whitespace only |

Release-gate tests (need-help 4.4, H2), for when the full set exists: 100% of list 1 phrases and of the "Sheet" rows above match; no more than 2% of the idiom set (list 2 plus the "No sheet" rows) opens the sheet. "Accepted" rows are reported separately so the advisor sees them.

**Release check (gap check row for Sulaman):** the list ships with a constant such as `SELF_HARM_LIST_STATUS = 'draft'`. The release build check fails while it is `'draft'`. Only the advisor's written sign-off changes it to `'approved'` (with the advisor's role and the date in this file; the name stays in the signed document, which the founder keeps privately).

## 7. Open questions

For the mental-health advisor (decision 38) unless marked otherwise.

| # | Question | Draft answer in this file |
|---|---|---|
| Q1 | Should third-person statements ("my friend wants to kill herself") and "kill yourself" open the sheet? The screen also helps someone worried about another person (need-help 9), but the extra line "If things feel very hard right now..." is written for the user | Not listed (no sheet). My lean: add third-person phrases (`kill herself`, `kill himself`, `kill themselves`), since a false opening is cheap; not `kill yourself` |
| Q2 | Is masking negated "don't want to die" right? It is common in a longevity app's "why" field, but it hides a span of text | Masked (X20-X22). Only the span is masked; other phrases in the same text still match |
| Q3 | "I want to die old and healthy" / "die peacefully at 100" may appear in the onboarding "why" field. Mask them, or accept the sheet? | Accepted (sheet), no mask |
| Q4 | Self-harm by cutting: bare "cutting myself" is a key phrase clinically but collides with kitchen accidents in a food app. Is the narrow set (M79-M82) enough? | Narrow set only |
| Q5 | Are the accepted false positives (S46-S49, M11, M42, M86 hyperbole) acceptable, and should they count toward the 2% idiom gate? | Accepted, reported separately, not counted |
| Q6 | Ambiguous phrases left out: "can't go on", "want to disappear", "no point anymore", "starve myself" (disordered eating). Add any? | Left out |
| Q7 | Euphemisms and slang: is `unalive myself` enough, or add others (for example `sewerslide`)? Slang changes fast; how often should the list be reviewed (suggest with the 3-monthly crisis-line review, compliance 6.1)? | `unalive myself` only; review every 3 months |
| Q8 (Hirao, Seima) | Japanese has no spaces between words, so step 4-7 tokenisation does not work for JA; AZ needs its own alphabet in step 4 (ə, ı, ş, ç, ğ, ö, ü). Each language needs its own normalise step | Out of scope for this English draft |
| Q9 (founder) | The advisor is due by 18 Dec. Until the advisor signs, the matcher can be built and tested, but no release build can pass (section 6). Is that acceptable for the launch plan? | Yes, per the gap check |

## 8. Sources

- Dazzi T, Gribble R, Wessely S, Fear NT. Does asking about suicide and related behaviours induce suicidal ideation? What is the evidence? *Psychological Medicine* 2014;44(16):3361-3363.
- O'Dea B, Wan S, Batterham PJ, Calear AL, Paris C, Christensen H. Detecting suicidality on Twitter. *Internet Interventions* 2015;2(2):183-188.
- Posner K, et al. The Columbia-Suicide Severity Rating Scale: initial validity and internal consistency findings. *American Journal of Psychiatry* 2011;168(12):1266-1277. (Wording examples only; the scale is not used or scored in the app.)
- Product rules: [need-help.md 1, 4](../design/need-help.md), [compliance 2.2 and 6.1](compliance.md#61-mental-health-and-crisis), decisions log 5 and 38.

# Work left before launch: estimates

| | |
|---|---|
| Author | Hirao, 23 December 2026 |
| Update, 23 Dec (night) | RF-146 (#511), RF-127 (#513) and RF-140 (#512) are done. RF-147, RF-150, RF-151 and RF-153 to RF-155 came later and aren't in these totals. Current days and order: [status page](status.md#next-order-23-dec) |
| For | Kataoka, who drafts the new launch date, and the founder |
| Based on | `main` at 369f988: the code, the [PRD](../product/prd.md), the [status page](status.md) and the [Family plan](../architecture/f10-family-plan.md) |
| Scope | [What the launch needs](launch-scope-2026-12-23.md) (Kataoka, with Dr. Fatima's additions) |
| Replaces | Only the health import and paywall lines of the rough table in [architecture 14](../architecture/architecture.md#14-effort-estimate-rough). There were no detailed estimates for F6, F12 or F14 |

This page doesn't propose a launch date and doesn't answer founder item 25 (Family at launch or later). It shows both cases. The old section 9 (work without numbers) is now part of the totals.

## 1. The short answer

Working days, **likely / worst case**, if the founder says yes to Kataoka's decisions A, B and C. The worst case assumes that everything goes badly at once, which is unlikely.

| | Sulaman (mobile) | Gunduz (server, AI) | Malik (tests) | Total |
|---|---|---|---|---|
| **Case A: Family in an update after launch** | 74.75 / 114 | 28.25 / 49.5 | 28.5 / 47.5 | **131.5 / 211** |
| The same, after moving 8.75 days to Gunduz | 66 / 100.75 | 37 / 62.75 | 28.5 / 47.5 | 131.5 / 211 |
| **Case B: Family at launch** (founder says no to that part of A) | 96.25 / 145.25 | 45.75 / 75 | 34 / 56.5 | **176 / 276.75** |
| The same, after moving 8.75 days to Gunduz | 87.5 / 132 | 54.5 / 88.25 | 34 / 56.5 | 176 / 276.75 |

- **The work without numbers adds about 51.75 days** (worst case 87.5). Case A was 80.25 before.
- **Sulaman's work is still the longest chain in both cases.** From 24 December to 12 February there are 35 weekdays without 25 December and 1 January. Neither case fits before the 15 February store submission, even after the move.
- **Not everything fits before the 18 January beta.** "Areas to add" doesn't, even with Gunduz's help ([section 7](#7-the-plan-to-18-january)).

**Don't turn these days straight into dates.** They measure size. Recent work was merged much faster than its estimate:

| Work | Estimate | What the merge history shows |
|---|---|---|
| RF-126, both parts | 6.5 days | Added to the register in #496 (22 Dec, 18:13); second part merged 23 Dec, 11:09 |
| Family server PR 1 | 4 days | Plan merged 22 Dec, 18:11; work merged the same day, 20:30 |

Two pieces are too few for a rule. **My advice:** write down the real time for PR H and RF-130, and use it before fixing a date. Faster building doesn't shorten the waits for accounts, lawyers, advisors, reviewers, stores, real phones and the beta itself.

## 2. F14 Subscriptions

**Can the individual plan ship alone? Yes.** We set up only the two individual products (monthly and yearly) and hide the "Family" choice. The server already knows the plans "free", "plus" and "family", and sets the AI limits by plan. The family products join the same subscription group later. One effect: someone who used the free month on the individual plan doesn't get another one on the family plan. That is already our rule (decision 26).

**What exists:** the paywall design, the server's plan table and AI limits, and the account-deletion step for RevenueCat (the service that handles store purchases), tested only with fakes. **Missing:** the paywall, the purchases, the plan screen in Me and the server's link to the stores.

### Individual plan

| Part | Sulaman | Gunduz | Malik | Waits for the store accounts? |
|---|---|---|---|---|
| Paywall screen, all states, 3 languages, large text | 3 | | | No, built with a stand-in store |
| AI limit sheet, weekly review line, success, pending and error screens | 1 | | | No |
| Me: plan screen, payment problem and paused states | 2 | | | No |
| Free month: reminder choice, notification, "has ended" sheet | 1.5 | | | No |
| "Personal insights", which the paywall promises and nobody has built | 2 | | | No |
| Server tells the phone which plan is on and until when | | 1.5 | | No |
| Test plan | | | 1 | No |
| Purchases in the app: buy, restore, sign-out, account switch | 2.5 | | | **Yes** (decision 60) |
| Server receives store events: renewals, refunds, grace period, hold | | 2.5 | | **Yes** (decision 60) |
| Store products, end-to-end test on both stores, fixes | 1.5 | 1 | 2 | **Yes** |
| **Likely** | **13.5** | **5** | **3** | 9.5 of the 21.5 days wait |
| **Worst case** | **19** | **8** | **5** | |

**What can start now:** 12 days (Sulaman 9.5, Gunduz 1.5, Malik 1). **After both accounts are active:** 9.5 days (Sulaman 4, Gunduz 3.5, Malik 2). Sulaman and Gunduz can work side by side there, so it takes about 6 working days, 10 in the worst case, plus store review.

**Also needed first:**
- **Founder:** Apple account (item 3), Google Play account (item 14), the bundle ID (item 1), and in both stores the paid-apps agreement with tax and bank details.
- **A hosted server** for store events (items 4 and 13). A test server is enough for testing.
- **Halimat, about 1 day.** Two gaps in the paywall design: what someone who isn't signed in sees (a plan belongs to an account), and where the free-month reminder choice goes.
- **Dr. Fatima and Seima, about 1 day each,** for those texts and the two unchecked insight texts. Counsel must confirm the price and renewal wording for Japan and the EU.

**Assumes:** RevenueCat, as already decided; the free month as designed. **Could make it wrong:** store setup or review takes several rounds; the two stores behave differently on refunds and failed payments; counsel changes the wording.

**Personal insights stay in** (Kataoka, 23 Dec).

### Family plan, on top of the individual plan

| Part | Sulaman | Gunduz | Malik |
|---|---|---|---|
| Server: family group, 5 places, join, leave, remove, everyone back to Free when the payer stops, export and deletion | | 4.5 | |
| Two more products, "Family" on the paywall, change of plan | 1.5 | 0.5 | |
| Invite: "covered by the plan" and "become a buddy" as two separate choices | 1.5 | | |
| Who is covered, leave, remove, and the lines in Me | 2 | | |
| Tests with several accounts on both stores | | | 2 |
| **Likely** | **5** | **5** | **2** |
| **Worst case** | **7.5** | **7.5** | **3** |

**It can't be finished before the Family invites (F10) and the individual plan.** Halimat needs about 0.5 day for the invite screen. **Could make it wrong:** we planned a trial build of the shared plan (architecture 15, item 5), and nobody has done it. Changing between the individual and family plan is the least certain part.

## 3. F6 Health data: workouts, weight and blood pressure

Today the app reads only steps and sleep, on both phones. The scoring rules for all three new kinds exist already, and so do the server's blood pressure records.

| Sulaman's days | Shared app work | iPhone | Android | Total |
|---|---|---|---|---|
| Permissions, the list in the app, the "don't bring back deleted days" rule | 0.5 | 0.5 | 0.5 | 1.5 |
| Workouts: active minutes and strength days | 1.5 | 0.75 | 0.75 | 3 |
| Weight | 1 | 0.5 | 0.5 | 2 |
| Blood pressure | 2.5 | 0.5 | 0.5 | 3.5 |
| **Likely** | **5.5** | **2.25** | **2.25** | **10** |

| | Sulaman | Gunduz | Malik |
|---|---|---|---|
| **Likely** | **10** | **1.5** (storing and deleting imported blood pressure) | **2.5** |
| **Worst case** | **15** | **3** | **5** |

- **Blood pressure costs most** because a reading earns its points only after the person answers "Is this in the target range your doctor gave you?". It needs its own read-only screen, protection against duplicates, and a storage rule that I still owe (RF-39, 1 day for me, before building).
- **Order:** workouts, weight, then blood pressure. Workouts and weight can ship without it.
- **Assumes:** the phone reads these values like steps today and doesn't copy daily totals to the server. Trade-off: a new phone shows them only if its health app has them. Copying them would add about 2.5 days for Gunduz. Sharing steps in Family needs that work anyway.
- **Before a build:** Dr. Fatima updates the privacy text for the new Android permissions, and Seima checks it in AZ and JA (about 1 day together). Google must also approve them.
- **Real phones:** building and first tests work on a simulator. The final check needs an iPhone, 2 Android phones (founder item 18) and the Apple account. Android testing is on hold today.
- **Could make it wrong:** apps such as Samsung Health may write workouts differently or twice. We have never tested that on real phones.

## 4. F12 Progress tab

Daily scores are already saved, and the "Why my score moved" screen is built. The design is only four lines long.

| Version | What the person gets | Sulaman | Malik | Design |
|---|---|---|---|---|
| **Smallest useful one** (in the totals) | A list of past weeks: date, score and that week's focus. A row that opens "Why my score moved". A text for the first week | **2 / 3** | **0.5 / 1** | Halimat 0.5 |
| **The rest of the design** (only if the founder says no to decision A) | The chart for 8 weeks, 6 months and 1 year, and opening a past review | 3.5 / 5 more | 0.5 / 1 more | Halimat 1 more |

**I recommend the smallest version for launch.** Nobody has more than a few weeks of scores at launch, so a 6-month chart would be almost empty. Trade-off: the tab is plain at first. **Assumes** that the list shows only weeks with a saved score. **Could make it wrong:** weeks scored under an older version of the scoring rules need a clear label.

## 5. Days to keep free for beta bugs

| | Sulaman | Gunduz | Malik | Total |
|---|---|---|---|---|
| **Likely** | 6 | 4 | 5 | 15 |
| **Worst case** | 12 | 8 | 8 | 28 |
| **More if Family is in the beta** | 2 / 4 | 1 / 2 | 1 / 2 | 4 / 8 |

**Why:**
- The beta is 4 weeks. Six days are 30% of Sulaman's time in it.
- Our own testing still finds a lot: 44 new register rows from 12 to 23 December, with no outside users. Malik's two simulator runs for #508 alone gave 4 rows and about 1.5 days of work for Sulaman.
- The beta is the first time that real phones, a real server, the real AI service, about 30 to 50 people and three languages come together.

**Keep these days free; don't fill them.** They cover beta bugs only. A store rejection adds about a week of waiting ([dates proposal](../product/v1-dates-proposal.md)).

## 6. All the work, and how the totals add up

"Gunduz takes" marks phone work that moves to Gunduz before the beta (Kataoka agreed, 23 Dec). "Gunduz could take" is only an idea. In both cases the days are still in Sulaman's column here. Sulaman's time for reviewing isn't counted.

### Before the beta: new work

| Work | Sulaman | Gunduz | Malik | Notes |
|---|---|---|---|---|
| Language choice: first screen and Me | 2 / 3.5 |  | 0.5 / 1 | **Gunduz takes.** Must change open screens, dates and reminders at once, and survive a restart |
| Change "hide weight" and "do you drink" after setup | 1 / 1.5 |  | 0.25 / 0.5 | "Do you drink" is my addition: it is stored only on the phone, so the team can't correct it by email |
| "Email us" and the privacy policy in the app | 0.5 / 1 |  | 0.25 / 0.25 | **Gunduz takes.** Waits for the address and counsel's text |
| Show kg and cm; "Is this right?" for unlikely values | 0.75 / 1 |  | 0.25 / 0.5 | Dr. Fatima gives the limits |
| Hide the Apple and Google buttons | 0.5 / 0.75 |  | 0.25 / 0.25 | **Gunduz takes.** With "Not now", see below |
| Hide activities and time with people everywhere | 0.75 / 1 | 0.75 / 1 | 0.25 / 0.5 | Gunduz: the prompt, the server's answer, and no AI log used for a read with only such items. **Gunduz takes** the phone part |
| Texts that promise the lab photo; leave the WHO-5 statements out of the build | 0.5 / 0.75 |  |  | **Gunduz takes.** The AI consent text changes too, so Dr. Fatima decides if people agree again |
| Correct one person's record by email |  | 1 / 2 | 0.25 / 0.5 | A written procedure, a script with a log, an identity check, a test on two phones |
| RF-146: no "alcohol-free day" without 7 days of answers | 0.25 / 0.5 |  |  | **Done (#511).** Still in these totals |
| RF-145: after a failed delete on the phone, the person always sees it and can try again | 0.75 / 1 |  | 0.25 / 0.25 | P1 (Dr. Fatima). Overlaps with RF-139, by about 0.25 day, which I leave in as margin |
| **Together** | **7 / 11** | **1.75 / 3** | **2.25 / 3.75** | |

**Two things to know:**
- **Hiding the sign-in buttons would close the only way past "Save your score" without an account.** Today a tap on Apple or Google finishes setup, by accident. So we add "Not now" (Kataoka, 23 Dec). It is in the 0.5 day.
- **The team's correction reaches the phone only for answers on the server:** birth year, sex, height, wheelchair, "hide weight", smoking, check-ins, weekly answers and health numbers. It can't reach "do you drink", or anything of a person without an account or without the health consent. They must change it in the app.

### Before the beta: tests and release work

| Work | Sulaman | Gunduz | Malik | Notes |
|---|---|---|---|---|
| Full G1 run |  |  | 0.75 / 1.5 | Needs the founder's "go" (item 2) |
| Real iPhone and Android phones, first round | 0.5 / 1 |  | 1.5 / 2.5 | Needs items 3 and 18. Screen reader, calls from Need help, two accounts on one phone |
| Restore test (G3) |  | 1 / 2 | 0.5 / 1 | Needs the staging password (item 13) |
| Hosted server: set up, sign-in email, key switch |  | 1.5 / 3 |  | The beta can't start without it. Items 4 and 13 |
| Beta builds | 0.5 / 1 |  |  | Plus Hirao, 0.5. Needs items 1 and 3 |
| **Together** | **1 / 2** | **2.5 / 5** | **2.75 / 5** | |

### For the launch: new work

| Work | Sulaman | Gunduz | Malik | Notes |
|---|---|---|---|---|
| Notification settings | 2 / 3 |  | 0.5 / 0.5 | **Gunduz could take.** Design is ready |
| The rest of Profile, with smoking, vaping and drinking; delete a wrong weight or waist | 3 / 4.5 |  | 0.75 / 1 | Changing the smoking answer must not break a running quit plan |
| Terms and app version | 0.25 / 0.5 |  |  | With "Email us" |
| Our three alcohol questions, the safety note, and drink sizes in words | 2 / 3 | 1 / 1.5 | 0.5 / 1 | Gunduz: storing on the server, export, deletion. That also makes "do you drink" correctable |
| Health numbers, part 2 | 4.5 / 7 |  | 1 / 1.5 | Screens only: storing, changing and deleting already work underneath. A calendar needs a new native part |
| Save activities and time with people | 1.5 / 2.5 | 2 / 3 | 0.75 / 1 | Hirao designs it first, 0.5. The server has a place for activities, none for time with people |
| Source links | 0.5 / 0.75 |  | 0.25 / 0.25 | **Gunduz could take** |
| Coming back on a new phone | 1.5 / 3 | 0.5 / 1 | 0.5 / 1 | Hirao designs it first, 0.5 |
| Pregnancy line in Body and Activity | 0.25 / 0.25 |  |  | Physician signs |
| **Together** | **15.5 / 24.5** | **3.5 / 5.5** | **4.25 / 6.25** | |

**Coming back on a new phone, what happens today** (from the code and our tests; I didn't run it on a phone): the person signs in and then goes through all setup questions, against our own design (T6). After they agree to health data again, their records and profile do come back. So nothing is lost, but they answer everything twice. **Smallest fix:** ask only for the health consent, wait for the data, and open Home. "Do you drink" and "your main focus" aren't on the server, so one or two questions stay.

### For the launch: tests and release work

| Work | Sulaman | Gunduz | Malik | Notes |
|---|---|---|---|---|
| Real phones, second round | 0.5 / 1 |  | 1 / 2 | Health data and purchases |
| AI accuracy test |  | 2 / 4 | 1 / 2 | Needs the AI account (item 9) and the photos (item b). Below 85% costs about 2 more weeks |
| Security review and basic penetration test |  | 1 / 2 |  | Hirao 2 / 3; Gunduz fixes. An outside tester costs money: founder |
| Accessibility check and fixes | 1 / 2 |  | 1.5 / 2.5 | Largest text, screen readers, 3 languages |
| Store builds | 0.5 / 1 |  |  | Plus Hirao, 0.5 |
| Store pages, health forms, a login for the store reviewers | 0.5 / 1 | 0.5 / 1 |  | Plus Kataoka about 2, Seima about 1. Reviewers can't read our emailed code, so they need another way in |
| Web page for deleting an account |  | 1.5 / 2.5 | 0.25 / 0.5 | Google needs it before the listing. Needs the website |
| **Together** | **2.5 / 5** | **5 / 9.5** | **3.75 / 7** | |

### The totals

| | Sulaman | Gunduz | Malik |
|---|---|---|---|
| Before the beta, already planned: RF-127, RF-130, RF-134 to RF-136, RF-138 to RF-143, the "not built yet" links, Areas to add, hiding the Family tab. RF-140 is built, so Sulaman's 0.5 is out | 13.75 / 17.5 | 5 / 7.5 | 3.5 / 5 |
| Before the beta, new work | 7 / 11 | 1.75 / 3 | 2.25 / 3.75 |
| Before the beta, tests and release | 1 / 2 | 2.5 / 5 | 2.75 / 5 |
| **Before the beta, together** | **21.75 / 30.5** | **9.25 / 15.5** | **8.5 / 13.75** |
| Connected data (plus Halimat, 1) | 3.5 / 5 |  | 1 / 1.5 |
| F6 | 10 / 15 | 1.5 / 3 | 2.5 / 5 |
| F14, individual plan | 13.5 / 19 | 5 / 8 | 3 / 5 |
| F12, smallest version | 2 / 3 |  | 0.5 / 1 |
| For the launch, new work | 15.5 / 24.5 | 3.5 / 5.5 | 4.25 / 6.25 |
| For the launch, tests and release | 2.5 / 5 | 5 / 9.5 | 3.75 / 7 |
| Beta bugs | 6 / 12 | 4 / 8 | 5 / 8 |
| **Case A** | **74.75 / 114** | **28.25 / 49.5** | **28.5 / 47.5** |
| Family, Part 1, what is left | 14.75 / 20 | 11.5 / 16 | 2.5 / 4 |
| F14, family plan | 5 / 7.5 | 5 / 7.5 | 2 / 3 |
| More beta bugs | 2 / 4 | 1 / 2 | 1 / 2 |
| Family tab isn't hidden | -0.25 / -0.25 | | |
| **Case B** | **96.25 / 145.25** | **45.75 / 75** | **34 / 56.5** |

**Other people, rough, for the new work only:** Hirao about 4 (in the notes above), Halimat about 2, Seima about 2.5, Dr. Fatima about 2, Kataoka about 2.

## 7. The plan to 18 January

**It doesn't fit.** From 24 December to 15 January there are 15 weekdays without 25 December and 1 January. After RF-139 and RF-143 move, Sulaman has **21 days** of work before the beta. Gunduz has 10 and Malik 8.5, so they have room.

| Option | Sulaman | Gunduz | Result, with 15 days |
|---|---|---|---|
| Everything, as planned before | 21 | 10 | 6 days too much |
| Gunduz also takes the 4.25 days marked "Gunduz takes" | 16.75 | 14.25 | Still 1.75 too much |
| Only "Areas to add" waits | 15.5 | 10 | Still 0.5 too much |
| **Both** | **11.25** | **14.25** | Fits, but tight: Sulaman has 3.75 days free, Gunduz 0.75 |

| Fits before 18 January | Doesn't fit |
|---|---|
| RF-127, RF-130, RF-134 to RF-136, RF-138 to RF-143, RF-145, RF-146, hiding the "not built yet" links and the Family tab | **Areas to add** (5.5). It comes in an update during the beta |
| All the new work before the beta in section 6 | The rest of Profile, and all other launch work |
| The tests and release work before the beta, **if** the accounts, phones and password come in time | |

- **What we lose:** someone who skipped setup questions may have no way to get a score. Until the update, the invitation should ask testers to answer all of them. Kataoka agrees, only if the beta stays on 18 January.
- **Why not leave out the new work instead:** it protects people's safety and privacy, or they can't use the app without it.
- **Trade-off of Gunduz's part:** Sulaman reviews more, and Gunduz's Family server work waits until the beta.
- **Order for Sulaman:** on the [status page](status.md#next-order-23-dec).
- **In the worst case it doesn't fit for Gunduz:** about 23.5 days against 15. Then G3, and with it sign-in and the beta, is late.
- **If the beta starts on 1 February instead** ([date proposal](launch-date-proposal-2026-12-23.md)), there are 25 weekdays to 29 January. Then "Areas to add" fits too: Sulaman 16.75 days, Gunduz 14.25. The worst cases, about 22.5 and 23.5, only just fit.
- **It also breaks if** the new texts aren't signed by 5 January, or counsel's privacy policy isn't ready.

## 8. The longest chain

| | Case A | Case B |
|---|---|---|
| Everything Sulaman does, one after another | 74.75 / 114 | 96.25 / 145.25 |
| After moving 8.75 days (agreed) | **66 / 100.75** (Gunduz 37 / 62.75) | **87.5 / 132** (Gunduz 54.5 / 88.25) |
| After the 4.25 more days from section 7 (agreed) | 61.75 / 93.75 (Gunduz 41.25 / 69.75) | 83.25 / 125 (Gunduz 58.75 / 95.25) |

- **The 8.75 days:** the iPhone and Android readers for F6 (4.5), purchases in the app (2.5), store testing (1), RF-139 (0.5) and RF-143 (0.25). Kataoka agreed to these.
- **What waits for what:** RF-130 for PR H. Purchases for the store accounts, then about 6 / 10 days of work and store review. The accuracy test for the AI account and photos. In case B, the Family screens for Gunduz's 11.5 days on the server, and the family plan for both.
- **The first beta build isn't what we launch.** Purchases, workouts, weight, blood pressure and the other launch work come in updates during the beta. Purchases and F6 need at least 2 weeks with testers on real phones before we send the app to the stores. So they come first, right after Connected data.
- **People outside the team can be the longest wait.** As far as our list shows, the advisors aren't signed. The beta can't start without the signed self-harm lists, however fast we build.

## 9. If the founder says no

Days on top of case A, before any move to Gunduz:

| If this must be in the launch | Sulaman | Gunduz | Malik | Notes |
|---|---|---|---|---|
| **A, Family** at launch (Part 1 and the family plan) | 21.5 / 31.25 | 17.5 / 25.5 | 5.5 / 9 | This is case B |
| A, Family Part 2 (rough) | 2.5 / 4 | 5 / 7.5 | 1 / 2.5 | Needs push messages, which we don't have |
| A, badges for Extras (rough) | 2 / 3 |  | 0.5 / 1 | Halimat 1 |
| A, Progress charts and past reviews | 3.5 / 5 |  | 0.5 / 1 | Halimat 1 |
| A, pounds, feet and inches (rough) | 2 / 3 |  | 0.5 / 1 |  |
| A, pictures of drink sizes (rough) | 0.5 / 1 |  |  | Halimat 2, for local drinks in 3 markets |
| **B, lab report photo** (rough) | 3 / 4.5 | 1 / 2 | 1 / 2 | Its own accuracy check; needs the AI account |
| **C, licensed questionnaires** | 0.5 / 1 |  | 0.25 / 0.5 | The work is about the same. The wait for the licences is the cost, and nobody can promise its length |
| **No to everything** | **35.5 / 52.75** | **23.5 / 35** | **9.25 / 17** | |

**Email sign-in only is allowed at Apple.** [Guideline 4.8](https://developer.apple.com/app-store/review/guidelines/#login-services) (page dated 16 October 2026, read 23 December) asks for another sign-in choice only when an app uses a third-party or social login. An app that uses only its own sign-in is an exception. If we add Google later, we need a private choice such as Apple's too. I didn't check Google Play's rules.

## 10. The three biggest uncertainties

1. **How many calendar days one estimated day takes.** Recent work went much faster than planned (section 1), but the record is short.
2. **When the accounts, the hosted server, counsel's texts and the advisors are ready.** The beta can't start before then.
3. **What real phones and real people show.** We have never tested health data on many phones or purchases in a real store, and nobody outside the team has used the app.

# RF-210: which answers may go to the account

Dr. Fatima, 26 Dec 2026. Ruling on Gunduz's design, [rf210-answers-sync.md](../architecture/rf210-answers-sync.md). **This is guidance, not legal or medical advice.** Items marked **(counsel)** need a qualified lawyer. I read the texts and the code; I ran no tests.

**Note, 2 Jan 2027 (decision 106, RF-307):** setup no longer asks for vegetable days or "do you know your blood pressure", and the answers already saved are deleted from the phone. Where this ruling names them, it is history. The sign-out line now reads: "Some setup answers: what you want to stay healthy for, including anything you wrote yourself, and how many cigarettes a day, if you smoke". The lawyer lists now say: "and the setup answer about cigarettes a day". This also answers the question to Kataoka in 1 for these two.

| Question | Ruling |
|---|---|
| Part A: answers the app uses | **Yes**, for builds inside the team, with the conditions in 1. The agreement text must change before anyone outside the team uses it |
| Part A: cigarettes a day from setup, ticked reasons, vegetable days, "do you know your blood pressure" | **No. They stay on the phone** |
| Part S: confirmed sleep times | **Yes.** The founder said yes on 27 Dec. The document changes in 2 (1 to 4) are made; they go in the same pull request as the code. The conditions in 2 and 2.1 still apply |
| Part B: reasons in the person's own words | **No. They stay on the phone** |
| "So it's safe if you change or lose your phone." | **Change it now**, in every build with a server |

## 1. Part A

**What the agreement covers.** It names "the answers you give in this app". Its purpose is narrow: "We use it only to build your score and suggestions", and the checkbox says "to calculate my score".

| Answer | Used for | To the account? |
|---|---|---|
| Alcohol answer, setup weight, close people | Score | Yes |
| Main focus | Suggestions, and which area comes first | Yes |
| Review day | A setting for the weekly review | Yes, with the rule below |
| Cigarettes a day, from setup | Only the starting number of the weekly question, and one comparison for the quit offer | **No** (corrected 26 Dec) |
| Ticked reasons, vegetable days, blood pressure question | Nothing after setup | **No** |

**Cigarettes a day: Hirao is right.** I wrote that the score uses this number. It doesn't; I checked the code. The weekly review asks for the real number, and that answer already goes to the account. If the setup number is lost, the weekly question starts at 10, and the quit offer for "fewer than before" waits until there is an earlier weekly answer. That is a small loss, so the number stays on the phone. The new column `tobacco.cigarettes_per_day` isn't needed.

**Why the ticked reasons, vegetable days and blood pressure question stay.** Keeping an answer only to give it back is not "to build your score and suggestions". It also goes against data minimisation (GDPR Art. 5(1)(c)). If a feature uses one of them later, that answer comes back to me first. *For Kataoka:* if nothing uses them, should setup still ask them?

**Conditions**
1. `setup_answers` holds only the alcohol answer and the main focus. The server accepts only the **exact listed choices** for each one. "Short ids of letters and digits" is not enough: a single typed word would pass.
2. **Review day goes to the account only while the health agreement is valid**, like the profile. This is stricter than the design. All three lawyer lists say that after a person turns health information off, only consent records, the country group and requested deletions or exports still reach our server. Syncing the review day then would make that untrue. "Delete my health information" still keeps the review day, as designed.
3. The one-time copy runs only with a valid agreement. It never brings back anything the person deleted.
4. **Setup weight.** My weight-delete ruling for step 1 now applies to it in full: a delete removes it from the phone, the account, the other phones and later exports. A setup weight already deleted on the phone is never copied. On a new phone, no weight shows until "Hide my weight numbers" has been downloaded.
5. Nothing here goes to buddies, AI, crash reports, product events or logs.

**Must people be asked again?** Not inside the team: the text is still a 0.x draft that only the team has agreed to. Everyone outside the team is asked once, with version 1.0. If anyone outside the team had already agreed to an older text, this change would need a new main version and a new yes, because where the data is kept changes.

**What must change in the agreement before 1.0 (counsel, question L13).** Today "Where it is kept" doesn't say that health information is also saved on our server. The proposed line in L13(e) fixes this: "Where it is kept: encrypted on this phone. When you sign in, also on our servers in {region}." Release block: no build for people outside the team syncs these answers with the old text.

## 2. Part S: sleep times

**Allowed**, also when the suggestion came from Apple Health or Health Connect. The person confirms the times, and the score uses them.

**Conditions:** only confirmed times, never a suggestion or an individual sleep record; only with a valid health agreement; both deletes and the export cover them; an empty time from an older phone never removes a saved one.

**These change first, in the same pull request or before it:**
1. `compliance.md` 3.4, the row on confirmed sleep times: phone and EU backend, synced.
2. `privacy-policy-health-connect.md`, section 3. "On your phone" may still name the sleep times. "On our servers" must say: "the sleep times you confirm in your check-in". The table in section 2 must match.
3. Attachment B, three places: "on the phone only" in the summary, "On your phone", and "when you slept", which is still marked as planned.
4. The product summary in all three lawyer lists (section 6 below).
5. Before the first store or tester build: Google Play's Data safety form and Health apps declaration, and Apple's privacy details **(verify the current rules)**.

The health agreement also needs the "Where it is kept" line from section 1 before people outside the team use it.

### 2.1 Correction and store rules (Dr. Fatima, 27 Dec)

**No confirmed time is suggested from Health data today.** Section 2 assumed that it could be. In the code, the sleep card shows only when Apple Health or Health Connect has no sleep for that night, and it always suggests 23:30 to 07:00 (`defaultSleepTimes`). A confirmed time is therefore the person's own answer. The code has a note to suggest "the user's usual times" later. If those are worked out from Health data, that comes to me first.

**If a suggestion does come from Health data one day, treat the confirmed time as Health data.** Apple's agreement covers "any information obtained through" its health APIs, and I found no exception for a value that the person confirms. Google's Health Connect rules, as far as I could read them, don't say. This is the careful reading **(counsel)**.

| Rule | What it means for sleep times |
|---|---|
| Apple: use only for health or fitness services, no ads, no sharing without consent, no iCloud, say clearly how the data is used (Program License Agreement 3.3.3(H) and (D); Review Guidelines 5.1.2(vi), 5.1.3) | Already our rules. Saving to our own server isn't forbidden |
| Apple privacy details: "Health" includes "any other user provided health or medical data" | Declare Health, linked to the person, for app functionality. Typed or suggested makes no difference |
| Google Play Data safety: "collect" means sending data off the phone | Declare it. The form's definitions don't name sleep; I advise "Health info" **(verify in Play Console)** |

**More conditions for the merge**
1. Times confirmed before this update also go to the account, with a valid agreement. The sign-out line "The sleep times you confirmed" goes only when that is true. Until then it shows for any time not yet in the account.
2. With health information off, a time held on the phone must still be named at sign-out: `heldLine` shows, or the `sleepTimes` line stays.
3. If the person clears a confirmed time, it is cleared in the account and on their other phones too. An empty time from an older app version must not do that.
4. The note about `carry.checkins` in `compliance.md` 3.4 must match the finished code. **Done 27 Dec:** the entry is never sent, but its sleep times can go back onto the day's check-in and sync from there.

**Known limit to condition 3, accepted for team phones (27 Dec).** If the same night was confirmed on two phones before this update and is cleared on the first phone that updates, the time comes back when the second phone updates. Clearing it again removes it for good. Accepted because only the team has builds from before part S.
- **Release block:** nobody outside the team gets a build without part S.
- If the server is ever rolled back to a version without the sleep columns after people outside the team have joined, phones mark their times as "not sent" again and the same thing could happen. That comes back to me first.

**`sleep_sync` in the export: it stays.** The export gives each row as it is stored, and the number is about the person's record. Before anyone outside the team uses the export, its format description explains it: "sleep_sync: whether your account has this night's sleep times. 0 = nothing to send, 1 = a change is waiting to be sent, 2 = your account may not have these times yet."

## 3. Part B: the person's own words

**They stay on the phone.** This confirms my 4 December ruling (SF3). The text can hold anything, even thoughts of self-harm. The app never uses it after setup, so sending it would add risk and no benefit. Nothing marks or scans the saved text.

**Under the text box in setup, signed:** "Saved only on this phone."

## 4. Sign-out texts

**The line on reasons is corrected**, because the ticked reasons and three other answers now stay on the phone too. Show it when at least one of them was answered:

> "Some of your setup answers are saved only on this phone: what you want to stay healthy for, including anything you wrote yourself, how many days a week you eat vegetables, whether you know your blood pressure, and how many cigarettes a day, if you smoke. If you sign out now, they're deleted. To keep a copy, export your data first."

It is one fixed text. It never quotes the person's words and doesn't say which answers were given.

| Line | Ruling |
|---|---|
| Food and drink logs | Signed with an ending: "Some details of your food and drink logs, such as amounts of alcohol, are also saved only on this phone, and are deleted when you sign out." |
| Until Part S is in | Signed: "The sleep times you confirmed are saved only on this phone, and are deleted when you sign out." |
| Until Part A is in | Signed, corrected 26 Dec: "Some answers that your score uses, such as whether you drink alcohol and your weight from setup, are saved only on this phone. If you sign out now, they're deleted." |
| An unfinished weekly review, only when there is one | New: "Your unfinished weekly review is saved only on this phone. If you sign out now, its answers are deleted." |
| Language in the settings line | Signed on 26 Dec |
| Health agreement off | The existing `heldLine` is right for the new answers too |

### 4.1 The short list (Halimat, 26 Dec): signed, with one change

It replaces the full sentences above. The facts are the same, and people are more likely to read it.

| Part | English | Ruling |
|---|---|---|
| Heading | Saved only on this phone | Signed |
| Intro | If you sign out now, these are deleted **and won't come back**: | **Changed.** The text above it says that everything in the account "comes back to this phone when you sign in again". These don't |
| Weekly review | The answers in your unfinished weekly review | Signed |
| Until Part A | Some answers that your score uses, such as whether you drink alcohol and your weight from setup | Signed |
| Until Part S | The sleep times you confirmed | Signed |
| Logs | Some details of your food and drink logs, such as amounts of alcohol | Signed |
| Setup answers | Some setup answers: what you want to stay healthy for, including anything you wrote yourself, how many days a week you eat vegetables, whether you know your blood pressure, and how many cigarettes a day, if you smoke | Signed. It stays one fixed text, whatever the person answered |
| Last | To keep a copy, export your data first. | Signed |

- Each line shows only when something of its kind is saved on this phone. If the app can't tell, the line shows.
- Every line can be read before the "Sign out" button, as Halimat's design says. Nothing is behind "Show more".
- **(counsel)** checks these with the other deletion texts. AZ and JA come to me for a meaning check.

### 4.2 The main focus (Dr. Fatima, 26 Dec, after the build)

The built texts and the rules for each line are signed. The main focus chosen in setup is also only on this phone, but no line names it. Accepted for team builds, because it is one tap to answer again and isn't used in the score.

- **Release block:** no build goes to anyone outside the team until Part A is merged with the main focus in it. If Part A slips past that point, this line is added, shown when a main focus is saved or the app can't tell: "The main focus you chose in setup".
- **Condition for Part A:** the main focus is asked before the health agreement, so someone can choose it and then decline. The sign-out check must count a main focus or an alcohol answer still held on the phone, so the line about health information being off (`heldLine`) shows even when the main focus is the only answer. A test for exactly that case.
- When Part A removes the "Some answers that your score uses" line, `heldLine` must also cover a setup weight and an answer about close people still held on the phone.

**Review day (Hirao, 26 Dec).** Also only on this phone and not named. Accepted for team builds until Part A: it is a setting, one tap to choose again, and Sunday is used until then.

- The same release block applies. If Part A slips past that point, this line is added, shown when the day isn't Sunday or the app can't tell: "The review day you chose".
- After Part A, the review day still stays on the phone while the health agreement is off (section 1, condition 2). The sign-out check then counts a review day other than Sunday too, so `heldLine` shows.

**Typical day: no line, and nothing to add to Part A.** From the code, it is already in the account: the weekly review saves it on the synced profile, and it comes back after signing in. With the health agreement off, `heldLine` already covers a profile held on the phone. It stays only on the phone when there is no profile row at all. Finishing setup should always create that row; Hirao confirms this, also when the profile questions were skipped. If it can be missing, the typical day is moved to the profile once the row exists, before anyone outside the team uses the app.

**Logged drinks, RF-212 (Hirao, 26 Dec).** Accepted for team builds: a later logged drink may replace a "None" the person tapped after a drink under 5 g. Fixed before anyone outside the team, together with the morning rule (step 1 rulings, 5.10). The mark records **who gave the answer**, not only zeros: today any answer that equals the logged total counts as filled in by the app. Once the person taps an answer, also the same number, later logs that day don't change it.

## 5. "So it's safe if you change or lose your phone."

**Change `onboarding.save.body` now, team builds included.** It isn't true today. It won't be true after the fix either, because some answers stay on the phone. Builds without a server already show a different, true text. Builds that are already installed don't need to be recalled.

**Health agreement on:**

> "Sign in to keep your score and many of your answers in your account. They come back when you sign in on a new phone. Some answers stay only on this phone."

**Health agreement off or not given.** Nothing is saved to the account then, so "Save your score" isn't true either:

> Title: "Create your account"
>
> "Health information is off, so your answers stay only on this phone, even after you sign in."

Leave out the storage line there. Halimat may improve the wording if the meaning stays. AZ and JA come to me for a meaning check.

**Already signed in: skip the screen** (26 Dec). Nothing on it is needed for consent. The health agreement has its own screen and already says that without it, check-ins stay on this phone only. Conditions:
- Skip it only when the app knows that the person is signed in. If it can't tell, show the screen.
- Setup must still finish properly. If saving fails, the person sees the existing message, "We couldn't finish saving. Your answers are still on this phone. Try again.", and can try again.
- **The storage line must not be lost.** In the code it shows only on this screen, so someone who used "I already have an account" never sees it. Before anyone outside the team: show it under the buttons on that sign-in screen too, by market. If the market isn't known there, use "Your data is encrypted."

**Release block:** no one outside the team gets a build with the old sentence.

## 6. Statements to the lawyers

**One sentence becomes untrue.** It is in the product summary of all three lists (Azerbaijan, Japan, and the EU, UK and US): "These stay on the phone: daily steps, sleep times, grams of alcohol, the weight given at setup, and the reasons and main focus chosen at setup." It is true until Part A is merged.

| When | New sentence |
|---|---|
| With Part A | "These stay on the phone: daily steps, sleep times, grams of alcohol, the reasons for staying healthy given at setup, and the setup answers about vegetables, about knowing one's blood pressure and about cigarettes a day." The weekly answer about cigarettes is saved on our server, as the lists already say |
| With Part S | The same, without "sleep times" |

- With Part A, the list of data we collect also gets: "whether the person drinks alcohol, and what they most want to improve".
- With Part S, it also gets: "the sleep times the user confirms".
- **L13** should tell counsel that setup answers and confirmed sleep times are saved to the account, so they review the agreement for that.
- **Attachment B** changes with Part S (section 2).
- **Attachment D** stays true: its deletion texts already name these answers. Part 1 changes with version 1.0.
- The statements about what reaches our server after health information is turned off stay true **only with the review day rule in section 1**.
- If the lists have already been sent, counsel gets a short correction before Part A is in a build for people outside the team.

Whoever builds each part makes these changes in the same pull request and sends them to me.

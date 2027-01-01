# Dr. Fatima: health rules, safety and privacy, 1 January 2027

Not legal or medical advice. **[code]** = I read it in the code. **[doc]** = taken from a document or the merge list. I ran nothing.

**In short: no outside advisor or lawyer has signed anything. Everything below is for team builds only.**

## 1. Done since 27 December [doc, unless marked]

- **Agreement:** a "no" counts (#588, #604); setup asks no health questions without a "yes" (#608, #618); every later save checks the agreement (RF-250: #627, #639 to #642).
- **Score rules:** "No"/"Not sure" readings left out (#591); blood sugar can be left out (#616); food counts up to 14 days (#615); steps count only after "No" to the wheelchair question (#620) [code].
- **Safety:** our alcohol questions (#607); the low-weight protection survives a wrong date (#635, #636, #638, #644).

## 2. Not finished: who must sign before anyone outside the team

| Who | What the team uses unsigned |
|---|---|
| **Physician** | The five rules in the gate: "No"/"Not sure" readings, alcohol questions, blood sugar choice, wheelchair rule, 14 days of food. Also all provisional score values, alcohol limits and safety note, drinks logged after "No or rarely", low-weight protection, "Is this right?" limits and the reading safety lines. Before they are switched on: workouts, blood pressure from the health app |
| **Mental-health advisor** | Self-harm phrase lists (4 languages), help screen and its test cases, crisis lines, tone of the alcohol questions, purpose and social questions, meal photos while weight is hidden |
| **Lawyers, per country** | Health and AI agreements, privacy policy, deletion and "start again" texts, whether we stay outside medical-device rules, licence question for our alcohol questions, what happens to server copies after a "no" |

Time: our advisor brief plans 6 weeks from signing to the crisis sign-off. Signed on 4 January, that is about 15 February [doc]. The lawyers have given no time.

**What the gate refuses today [code].** Preview and production builds stop on:
1. the five rules above, and RF-246 (needs a fix, not a signature);
2. all four self-harm lists (drafts);
3. Azerbaijani and Japanese: no native review, and the reading safety texts are unchecked;
4. health agreements: all six are test texts (0.1);
5. a missing real support address, privacy page or terms page;
6. with a server: the AI agreement (test text, no company name) and the untested server deletion.

**What the gate does not list [code]:** the other physician items in the table, meal photos while weight is hidden, and the privacy policy text inside the app. If points 1 to 6 were solved, a build could leave without these.

## 3. Risks and faults

1. **Alcohol answers (RF-246, RF-212, RF-214, open).** Old or missing answers can count wrongly. At worst the app suggests an alcohol-free day to someone who drinks a lot.
2. **Deletion promises (RF-239, RF-256, RF-258, open; server test not done).** Our texts say when the server copy goes, but a request can fail, and in rare cases be lost.
3. **Smaller, before outsiders:** export doesn't say that hidden weights are in the file (RF-221); a health read can still start just after a "no" (RF-241); the account access check has no written record (RF-159).

**Legal drafts that are wrong or incomplete [doc]:**
- **Attachment B (marked ready to send) is out of date.** It says we keep only the date of a blood pressure reading. The plan: numbers on the phone; time, answer and source in the account. It also plans saved daily steps, shared steps and an in-app switch per item, which we dropped or postponed.
- **Attachment A** leaves out our alcohol questions. It says people with diabetes aren't scored on blood sugar; in fact anyone can leave it out, and we never ask about diabetes.
- **Attachment D and the app's own delete page [code]** list steps as copied data; we don't save them. Both have the RF-239 promise too.
- **Health agreement:** says only "to calculate my score", which doesn't cover the alcohol questions. It doesn't say that check-ins made after a "no" are used and sent after a later "yes".
- **Missing:** the general privacy policy and its iPhone part (RF-289), and the page Health Connect opens.

**Other documents:** the advisor brief lacks the 14-day food rule, and its wheelchair proposal differs from what we built. The status page is from 27 December.

## 4. Next

1. I correct attachments A, B and D and the later addition **before** they are sent, and the advisor brief. This is under an hour of my own writing; Hirao then checks the facts.
2. I write new English for RF-239 and the steps line; Seima translates.
3. Hirao adds the missing items to the gate. Gunduz fixes RF-246; Hirao RF-212 and RF-214.

**From the founder, by Monday 4 January:** sign both advisors and hire the lawyers. Please send the lawyers the corrected files, not today's.

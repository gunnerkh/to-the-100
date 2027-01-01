# Attachment D: consent texts, deletion texts and deletion by email

| | |
|---|---|
| Status | Draft, 1 January 2027. It replaces the draft of 25 December 2026. For counsel in all markets |
| Goes with | The question lists for Azerbaijan, Japan, and the EU, UK and US |
| What it is | The English texts as the first version for people outside our team will show them. Part 2 is our draft for version 1.0. Sharing with family and friends ("buddies") isn't in that version, so these texts don't mention it. When sharing comes, the texts in parts 1, 3 and 4 will also say what happens to it, and we will send you those versions before anyone outside our team can use it. The Azerbaijani and Japanese versions can be sent on request (see question L15) |
| Our proposals | Texts marked **[Proposed, not in the app]** aren't in any version yet. We need your answer first |
| Not here yet | The texts for signing out, and for starting again when the information on a phone can't be opened. We will add them later |
| Name | The app shows the name Hale today. It is a working name and can still change. To-the-100 is our project name |

**Changed on 1 January 2027**
- **The quoted app texts are the same as before,** with two exceptions. The app says Hale, not To-the-100. And the three lines about buddies are left out, because sharing isn't in the first version for people outside our team.
- **Steps and sleep aren't copied data (part 3).** The delete screen says "Steps, sleep and other data copied from {healthApp}". The app doesn't save steps or sleep from the health app. We propose other words.
- **Deletion from our servers (part 3).** Three texts promise it for "the next time the app is open". It can take more than one try. We describe what really happens and propose other words.
- **New in part 1:** what the app says after "Continue without agreeing", and what it says when it finds two different answers.
- **New: part 6,** with questions D1 to D6.

**This is not legal advice.** Words in `{braces}` are filled in by the app or not decided yet. `{healthApp}` is Apple Health or Health Connect.

## 1. The health agreement (setup)

- **Title:** "Your health data belongs to you"
- **Three points:** "We use it only to build your score and suggestions." "We never use it for ads, and we never sell it." "You can delete everything at any time."
- **"Read more":**
  - "What we use: the answers you give in this app, and the health data you allow us to read."
  - "Where it is kept: encrypted on this phone. Nothing leaves the phone until you sign in, except crash reports if you turn them on."
  - "How long: until you delete it."
  - "Your choice: you can turn this off, export your data or delete it at any time in Me."
- **Checkbox, not ticked in advance:** "I agree that Hale may process my health information to calculate my score." It is the same in every market today. Question D1 asks if it covers our alcohol questions.
- **Buttons:** "Connect Apple Health" or "Connect to Health Connect", and "Continue without agreeing".
- **After "Continue without agreeing":** "No problem. We won't read your health app or calculate a score. Check-ins you add stay on this phone only. You can change this any time in Me." Question D2 is about this text.

Question L13 proposes new "What we use" and "Where it is kept" lines.

**When a person changes their country** (question L14)
- "Change your country?" "The health agreement can be different there, so we'll ask you again. Until you agree, your score is paused." Buttons: "Change country" and "Cancel".
- On the agreement: "You changed your country, so we're asking you again. Until you agree, your score is paused." "“Continue without agreeing” turns off your health information, and AI reading if it's on. To answer later, close this screen." The three points, "Read more" and the checkbox are the same as at setup. Buttons: "Agree and continue" and "Continue without agreeing".

**When the agreement has changed** (question L14)
- "This agreement has changed, so we're asking you again. Until you agree, your score is paused." With each new main version, we will add a sentence here that starts "What's new:". It isn't in the app yet, because there has been no such change.

**Until the person answers** (question L14)
- The home screen shows "Your score is paused · See why". "See why" opens the agreement.

**When a person turns health information off** (EU, UK and US question 28, Japan 23, Azerbaijan 17)
- "Turn off use of your health information?" "Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me." If AI reading is on: "AI reading of photos and text will turn off too." Buttons: "Turn off" and "Keep on".
- This text doesn't say that copies stay on our server. Your answer to the question decides that line.

**When two answers differ and the app can't tell which came last,** for example from two phones, it turns health information off and says: "We have different answers from you about using your health information. To be safe, we've turned this off. What you've already saved stays, but isn't used for your score or suggestions. You can delete it, or turn this back on, in Me." Button: "OK".

## 2. The AI reading agreement (first use of photo or voice logging)

- **Title:** "Photo and voice logging uses AI"
- "To read your meal photos, and the text of what you say or type, we send them to an AI service."
- **Who reads it:** "Google Cloud, which works for us. It reads them in the European Union."
- **What it reads:** "only what you send, to pick out foods and drinks. It never judges your mood and never receives a recording of your voice."
- **What's kept:** "the photo or text is deleted straight after reading. Neither we nor Google Cloud keep it, and it is never used to train AI. We save only what you check and confirm."
- **Your choice:** "you can always choose foods yourself instead. You can turn this off at any time in Me → Privacy and data."
- **Agreement line, directly above the button:** "By tapping "Agree and continue", I agree that Hale sends my meal photos and text I say or type for reading, which can show health information, to Google Cloud to be read, as described above."
- **In Azerbaijan, a checkbox instead of that line:** "I agree that Hale sends my meal photos and text I say or type for reading, which can show health information, to Google Cloud to be read, as described above."
- **"Read more":**
  - **Why we use AI:** "so you can log a meal or a drink in a few seconds. AI reading is optional; every log can also be made by tapping or typing."
  - **What is sent:** "the photo, or the text you say or type for reading, and the app language. Not your name, email, score or Apple Health or Health Connect data."
  - **Who and where:** "Google Cloud, {company name and address from the contract}. It processes your request in the European Union under a contract (a data processing agreement) that allows no other use. {transfer line if needed}"
  - **How long:** "the photo or text is deleted from our servers and by Google Cloud straight after reading, usually within a minute. Only the items you confirm are saved to your account. The app doesn't keep a copy on your phone or in your account. We keep a count of AI logs (date, kind, your plan and whether it worked, never the content) for 35 days, for the daily limits and support questions."
  - **Your rights:** "you can turn this off at any time in Me → Privacy and data. Turning it off stops new reads straight away; it doesn't undo reads already made. The logs you confirmed stay until you delete them or your account."
  - **Legal basis:** "your explicit consent. {market legal line}"

Lab report photos and activities come later. We will then change this text and ask everyone again.

The AI service we plan to use is Google Cloud (Vertex AI) in an EU region. The AI model running there may be made by Google or by another company; this is being confirmed. The account and the contract aren't in place yet. The sentence about not keeping data and not training AI is used only if the contract guarantees it.

## 3. "Delete my health information" (question L6)

The texts below are for a person who is signed in.

**Step 1: "Delete your health information?"**

- "This deletes your health information from this phone, your other phones and our servers. Your account stays, so you can keep using the app."
- "On your other phones, your health information is deleted the next time you open the app there, signed in and with an internet connection. If you're giving a phone away, delete the app from it first."
- **What's deleted:**
  - "Your answers from check-ins, weekly reviews and other questions"
  - "Meals, activities and extras you logged"
  - "Health numbers, lab reports, waist and weight you added"
  - "Steps, sleep and other data copied from {healthApp}"
  - "Your tobacco answers and your quit plan"
  - "Your answer about using a wheelchair"
  - "Your main focus and what you want to stay healthy for"
  - "Your score history and focus history"
- **What stays:**
  - "Your account, and your paid plan if you have one. Deleting doesn't cancel it."
  - "Your birth year, sex, height and typical day"
  - "Your settings and reminders"
  - "A record of what you agreed to and turned off. We keep it to show we followed your choices."
  - "Everything in {healthApp}. We only delete our copy."
- **Only while health information is on:** "Your score will start again from the beginning. The app will copy sleep from {healthApp} again from now on, and steps from the next full day, starting at midnight. To stop that, turn off health information first."
- "To keep a copy, export your data first." "This can't be undone." Buttons: "Continue" and "Cancel".

**Step 2: "Delete your health information now?"**

- "It's deleted from this phone and our servers straight away. Backup copies are removed within 30 days. This can't be undone." Buttons: "Delete" and "Keep it".

**If the phone is offline, the sign-in has ended, or our servers can't be reached (question L12):** "Your health information is deleted from this phone. It will be deleted from our servers the next time the app is open on this phone, signed in and with an internet connection, and from backup copies within 30 days after that. Health information you add on another phone before it's deleted from our servers will be deleted too."

**If a file couldn't be deleted from the phone (question L6):** one or both of these lines show directly under "Your health information is deleted", the export file first:
- "The app's copy of an export file with personal information couldn't be deleted from this phone yet. The app tries again the next time it starts. Deleting the app also removes this copy."
- "A photo used for AI reading couldn't be deleted from this phone yet. The app tries again the next time it starts. Deleting the app also removes the photo."

**If our servers also still have to delete their copy (question L12):** both lines leave out their last sentence, because the deletion is sent from this phone and may not reach us if the app is deleted first. The text for our servers is then: "Your health information will be deleted from our servers the next time the app is open on this phone, signed in and with an internet connection, and from backup copies within 30 days after that. Health information you add on another phone before it's deleted from our servers will be deleted too."

**What really happens, and the words we propose (questions D3 and D4)**

*Deletion from our servers.* The phone sends the request right after the second step. If our servers don't confirm it, the request stays waiting on the phone. This can also happen on a phone that is online. The app sends it again each time it opens, and when it syncs, until our servers confirm it. The person's other phones delete their copy only after our servers have deleted theirs. So "the next time the app is open" can be too early.

*Steps and sleep.* The app reads them when it is used and doesn't save them. What is saved are the results worked out from them, which the line "Your score history and focus history" covers, and the sleep times the person confirms, which are check-in answers. Today the app saves nothing that it copied from {healthApp}. Later it will save the latest weight, and blood pressure readings (attachment B).

| In the app today | **[Proposed, not in the app]** |
|---|---|
| "On your other phones, your health information is deleted the next time you open the app there, signed in and with an internet connection. If you're giving a phone away, delete the app from it first." | "Once your health information is deleted from our servers, your other phones delete it too, the next time you open the app there, signed in, and it can reach our servers. If you're giving a phone away, delete the app from it first." |
| "Your health information is deleted from this phone. It will be deleted from our servers the next time the app is open on this phone, signed in and with an internet connection, and from backup copies within 30 days after that. Health information you add on another phone before it's deleted from our servers will be deleted too." | "Your health information is deleted from this phone, but not from our servers yet. The app tries again each time you open it on this phone, signed in and with an internet connection, until it's deleted. Backup copies are deleted within 30 days after that. Health information you add on another phone before it's deleted from our servers will be deleted too." |
| "Your health information will be deleted from our servers the next time the app is open on this phone, signed in and with an internet connection, and from backup copies within 30 days after that. Health information you add on another phone before it's deleted from our servers will be deleted too." | "Your health information isn't deleted from our servers yet. The app tries again each time you open it on this phone, signed in and with an internet connection, until it's deleted. Backup copies are deleted within 30 days after that. Health information you add on another phone before it's deleted from our servers will be deleted too." |
| "Steps, sleep and other data copied from {healthApp}" | Today: no line. Once the app saves weight and blood pressure: "Weight and blood pressure copied from {healthApp}" |
| "Everything in {healthApp}. We only delete our copy." (also in part 4) | "Everything in {healthApp}. We don't delete anything there." |
| "Your score will start again from the beginning. The app will copy sleep from {healthApp} again from now on, and steps from the next full day, starting at midnight. To stop that, turn off health information first." | "Your score will start again from the beginning. The app will use sleep from {healthApp} again from now on, and steps from the next full day, starting at midnight. To stop that, turn off health information first." |

**Question (L6):** Is the title "Your health information is deleted" acceptable when an export file is still on the phone?

**Not in the text:** our count of AI logs (part 2) isn't deleted with health information. It is deleted after 35 days or with the account.

## 4. "Delete my account" (question L6)

The texts below are for a person who is signed in.

**Step 1: "Delete your account?"**

- "This deletes your account and everything in it, from this phone and from our servers. Afterwards, the app starts again from the welcome screen."
- "If you have a paid plan, deleting your account doesn't cancel it. To stop paying, cancel it in the store where you bought it, before you delete."
- **What's deleted:** "Your account and sign-in", "Your health information, score history, check-ins and logs", "Your profile and settings, including reminders and app lock".
- **What stays:** "Everything in {healthApp}. We only delete our copy." "Your paid plan, if you have one, until you cancel it in the store".
- "To keep a copy, export your data first." "This can't be undone." Buttons: "Continue" and "Cancel".

**Step 2: "Delete your account now?"**

- "Your information is deleted from this phone and our servers straight away, and from backup copies within 30 days. This can't be undone." Buttons: "Delete account" and "Keep account".

**After it:** Title: "Your account is deleted" Text: "Your information has been deleted from this phone and our servers. Backup copies are deleted within 30 days."

**If something couldn't be deleted from the phone:** the account is already deleted on our servers. Title: "Your account is deleted" Text: "Some of your information is still on this phone. Tap Try again to finish deleting it. If you close the app instead, it tries again the next time you open it. Deleting the app also removes this information." The last sentence is left out if a deletion of health information may still have to be sent from this phone, for example for another account used on it (question L12).

**If the phone is offline:** "No internet connection" "To delete your account, connect to the internet and try again. Nothing was changed."

**If the app can't finish it (question L11):** "This can't be finished from the app, and nothing was changed. Email us at {support email} and we'll delete your account for you."

## 5. Deleting an account by email: our draft process (question L11)

1. **Mailbox.** One support address. Only the owner and a backup person can read it, with two-step sign-in. It is checked at least every 2 working days. We confirm that we received the request within 2 working days, in the language of the request.
2. **Identity check.** We never act on the sender's address alone, and we never ask for ID documents, health information or payment details. We send a link or code, valid for 7 days, to the address stored on the account. The request is confirmed when the person uses it. Signing in on our deletion web page, once it exists, also counts. Our reply never says whether an account exists.
3. **Deletion.** We then run the same deletion as in the app: our live data at once, backup copies within 30 days.
4. **Time limit.** We aim for 7 days after the confirmation. The latest is one month from the day the email arrived. If the person doesn't confirm, we send one reminder after 3 days.
5. **Reply to the person** (question L11(d)): "Your Hale account is deleted. Your information has been deleted from our servers, and backup copies are deleted within 30 days. If you have a paid plan, it isn't cancelled: to stop paying, cancel it in the App Store or Google Play. To remove the copy on your phone, delete the app."
6. **Records.** One log line per request: request number, dates received, confirmed and deleted, and who handled it. After the deletion, the log has no health information, email address or account ID. We delete the emails 90 days after the reply in step 5.
7. **Other requests by email** (a copy of the data, a correction, an objection, a complaint) use the same identity check and time limit.

## 6. New questions (1 January 2027)

Please answer D1 to D4 together with L12 and L13, and all of them before anyone outside our team gets the app.

- **D1. Our three questions about alcohol** (attachment A, section 4). The health agreement says "to calculate my score". These answers never change the score. The app uses them only to hold back the idea "An alcohol-free day" and to decide where a safety note shows. They are health information, and they are saved in the account of signed-in people who agreed. (a) Does the agreement cover this use? A line above the checkbox says: "We use it only to build your score and suggestions." (b) If not, what must it say, and must we ask people again who already agreed? For example: **[Proposed, not in the app]** "I agree that Hale may process my health information to calculate my score and to choose suggestions and safety notes for me."
- **D2. Check-ins made after a "no".** After "Continue without agreeing", or while an agreement must be asked again, the app still saves these answers on the phone: mood, food, sleep, the "Extras", and meal logs without alcohol. It doesn't use them for a score or send them. It refuses all other health answers, such as alcohol, smoking, weight and readings. If the person agrees later, the saved answers are used and, if the person is signed in, sent to our server. Past days that had no score don't get one. The app says only: "Check-ins you add stay on this phone only." (a) May we use and send these earlier answers after a later "yes"? This is also question 29 (EU, UK), 24 (Japan) and 17(c) (Azerbaijan). (b) If we may, must the agreement say so before the person agrees? For example: **[Proposed, not in the app]** "If you agree, we also use the check-ins you added before. If you're signed in, they're saved in your account too."
- **D3. Deletion from our servers.** Part 3 describes what really happens. (a) Are the proposed texts clear and accurate enough? (b) Step 2 says: "It's deleted from this phone and our servers straight away." If our servers don't confirm, the next screen says that the information isn't deleted there yet. Is that enough, or must step 2 say that it can take longer?
- **D4. Steps and sleep.** May the line "Steps, sleep and other data copied from {healthApp}" stay until we change it, or must it change before anyone outside our team gets the app? It names more than we save.
- **D5. Dates we keep with a reading.** For each blood pressure, blood sugar or cholesterol reading that a person types, we save the date measured. We also save the day on which the person entered or last changed that date, and when the reading was saved. The app needs these to decide from which day a reading counts in the score. It never shows the day of entry. For "Leave blood sugar out of my score", we save the date of that choice. For signed-in people who agreed, these dates are also on our server. They are in the export, and they are removed with the health information. Must the agreement or the privacy policy name them?
- **D6. A note of the days to score again.** When a person deletes a reading, a weight, a waist measurement or the sleep times of a night, the phone keeps a small note: the day, what kind of thing it was, and when the note was made. It never has the value or the answer. It is also made each time a reading is added, and when check-in, weekly or other answers, such as weight, change the scores of past days. The app uses it to work out the scores of the last 7 days again. Usually it is gone after that. At the latest, it is removed the first time the app starts more than 7 days after the note was made. It never leaves the phone, and "Delete my health information" and signing out remove it. The export doesn't have it. May we keep this note, may we leave it out of the export, and must the privacy policy name it?

---

## Not for sending (delete this part first)

Source: parts 1, 3 and 4 from `packages/core-i18n/src/consts/en.ts`, 23 December 2026; with the texts of RF-130, RF-156, RF-158 and RF-162. All of part 2 is Dr. Fatima's draft, 23 December 2026 (if founder decision B is no, the lab report parts go back in). Before part 2 is used, the contract must rule out training and keeping data, including Google's logs for abuse checks, and caching must be off. Part 5 from `docs/compliance/f15-consent-checklist.md`, section 10. If an original changes, change this copy too. Lines about buddies left out on 1 January 2027 (RF-299, Dr. Fatima): the app shows them only when the family feature is switched on. Before that, send counsel the buddy versions from `docs/design/family.md`, section 13.

**Changed 1 January 2027 (Dr. Fatima).** Parts 1, 3 and 4 were compared again with `en.ts`; `{app}` is written as Hale. The proposed texts are for RF-239 and for the lines about copied steps and sleep. They are drafts: the app changes only in a pull request of its own, with Azerbaijani and Japanese. D2 is RF-250, D5 is RF-238, D6 is RF-272 and RF-243 (check-in and weekly answers; true once that pull request is merged). Still in no attachment: the sign-out and account-mismatch texts (RF-189), and the second step of "start again" (RF-191, RF-253). Kataoka and Dr. Fatima add them.

**A lawyer with an older copy needs this one:** part 3 has facts that the old copy got wrong, and part 6 is new.

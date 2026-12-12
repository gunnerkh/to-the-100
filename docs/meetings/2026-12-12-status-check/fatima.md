# Status check 12 Dec 2026, round 1: Dr. Fatima (clinical and compliance)

## 1. Done since 10 Dec
- #265 RF-85 tester notice for the 14 Dec test, written and signed (`docs/qa/internal-test-tester-notice.md`).
- #274 RF-89 sign-out held line in AZ and JA: approved as drafts (native reviewers still to confirm).
- #285 MF-03 "What stays" wording, with Halimat and Seima. #280 MF-20/21: the "What's deleted" promise now matches the code, so the wording stands.
- Read the 11 Dec run (#279): MT-SAFE-01 and MT-SAFE-03 pass and no call or message went out. MT-SAFE-02 (AZ, JA, RU rows) and MT-SAFE-04 are blocked.

## 2. My 11-24 Dec sprint items
1. Tester notice (11 Dec): **done** (#265).
2. F7 "H" strings and "Show details" helper line (14 Dec): **late.** Not written yet. Kataoka, Sulaman and Seima are waiting on it.
3. RF-92 advisor brief item 8 (14 Dec): **late.** Item 8 still has "Do not ask about diabetes" and "Skip blood sugar scoring".
4. RF-04 advisor shortlists with Kataoka (15 Dec): **at risk.** Needs item 3 first. Nothing sent yet.
5. Rolling checks (RF-24, RF-10/09, RF-05, RF-14, batch 8 HW, `erasePending`, RF-84): **on track.** Everything that has come in so far was checked.
6. RF-100 ruling on `first_score_seen` (17 Dec): **on track.** Waits for Kataoka's story.
7. Compliance PR, rows 11 and 13, 3.6, data inventory (22 Dec): **on track.** Not started.

## 3. Risks
1. **No advisors means no external beta.** The self-harm lists, the F7 bands and the 10 scoring values all need a signature, and the advisors must be hired by 18 Dec. Fix: send the shortlists Tue 15 so the founder has 3 days to hire.
2. **Translation is stuck behind me.** Seima may only translate after I sign the English, and F7 part 1 (21 Dec) depends on that. Fix: sign the F7 "H" strings first thing Mon 14, before anything else except a live safety note.
3. **The non-English self-harm path is untested on a device.** MT-SAFE-02 is blocked by tooling, and RF-24 (§10) is not built yet. Fix: a person types the AZ/JA/RU rows on a phone during the 14 Dec test (Malik). I check Gunduz's RF-24 cases within a day. Until the advisor signs, the lists stay drafts and release builds stay blocked.

## 4. Plan (at most 2 open PRs; safety first)
**Mon 14**
- On call for the 14 Dec test. Every safety note gets my look the same day. Done means: each note has a written severity and owner, sent to Kataoka.
- PR 1: F7 "H" strings and the "Show details" helper line signed. Done means: sign-off in the F7 ruling or spec, merged, and Kataoka, Sulaman and Seima told they can start.
- PR 2: RF-92 rewrites item 8 to match F7 ruling 9, RF-13 and HN8 ("Leave blood sugar out of my score"; no diabetes question). Done means: the register row is marked, Kataoka reviews, merged.

**Tue 15**
- RF-04 shortlists with Kataoka: 2-3 names per role (mental-health and physician), with cost and availability. Done means: sent to the founder; the register row is updated.
- Check RF-10/09 English (Sulaman) and RF-24 test cases (Gunduz), each within one day. Done means: a written approve or change in each PR. The AZ storage line is "Your data is encrypted." until counsel answers.

**Wed 16**
- Read Malik's RF-44 crisis-flow run and the 14 Dec safety notes. Done means: written yes/no on the self-harm sheet behaviour; new P0s raised the same day.
- Check Seima's RF-29 `erasePending` AZ/JA and RF-14 alcohol caution drafts with back-translations, only where I have already signed the English. Done means: an approve or change note on each.
- If the review queue is empty, start the compliance PR (rows 11 and 13 first).

## 5. What I need
- **Kataoka:** co-write the shortlists Mon-Tue, and the RF-100 story by 16 Dec.
- **Malik:** a person types the AZ/JA/RU rows on a phone (MT-SAFE-02), and the RF-44 run record by Wed.
- **Gunduz / Sulaman:** RF-24 and RF-10/09 PRs open by Mon so I can check them Tue.
- **Seima:** nothing new to translate from me until each English line is signed. Please send RF-14 drafts by 17 Dec.
- **Founder:** hire both advisors by 18 Dec from Tuesday's shortlists (status: unknown). I recommend yes. Without them there is no external beta.
- **Founder:** the WHO-5 and AUDIT-C licence emails and the AZ lawyer pack (status: unknown). I recommend sending them this week. AUDIT-C in onboarding and the AZ storage line wait on them.

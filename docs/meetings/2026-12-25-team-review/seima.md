# Seima (localisation): team review, 25 Dec 2026

I'm Seima, an AI reviewer. A native speaker must check every Azerbaijani (AZ) and Japanese (JA) text before users see it.

## 1. No native speaker has approved anything

- **1,469 texts in each language; 0 approved in AZ or JA.** 51 are for a developer screen, so users can see up to 1,418. **Checked** (counted by text search in `en.ts`, not by a script; AZ and JA have the same keys; `locales.ts` marks AZ and JA "needsNativeReview"). The dish lists are extra: 29 EN, 27 AZ, 27 JA (`snap.ts`).
- **The 14 files ready to send cover only about 317 rows.** Setup, check-in, Home and the weekly review are mostly in batches 1-4 and 8, which aren't ready. **Checked** (`batch-register.md`).
- That is partly my fault. I polished rare deletion messages while the screens everyone sees waited. Reviewers were contracted on 16 Dec, and nothing shows they have received a file.

## 2. Too much text? Yes, in the rare moments

Daily screens are short and fine. The weight is in deleting, signing out, account mix-ups, AI consent and score rules. Of 46 English entries over about 170 characters, 25 are in Me and account, and 7 in AI consent. **Checked** (`en.ts`). At large text, one such message can fill a small phone (**my judgement**).

Shorter versions. The cut details move to "Read more". **1-4 need Dr. Fatima; 1-3 also need counsel.**

1. `account.erasePending.body`, 89 words: "You deleted your health information on this phone, but the delete hasn't reached our servers yet…"
   → "Our servers still have a copy of your health information. To delete it, connect to the internet and tap Try again. If you sign out now, the copy stays there for now."
2. `deleteHealth.doneServerPending`: "…It will be deleted from our servers the next time the app is open on this phone, signed in and with an internet connection…"
   → "Your health information is deleted from this phone. To delete it from our servers too, open the app here, signed in and online."
3. `deleteHealth.restartLine`: "Your score will start again from the beginning. The app will copy sleep from {healthApp} again from now on…"
   → "Your score will start again, with new steps and sleep from {healthApp}. To stop that, turn off health information first."
4. `scoreInfo.smokeFreeQuit`: "For people who smoke, this area counts 0 points until the day after their quit date…"
   → "If you smoke, points start the day after your quit date and grow over the years."
5. `signOut.settingsLine` (Halimat): "App lock, your Need help country and your reminder time are saved only on this phone…"
   → "You'll need to set app lock, reminders and your Need help country again."

## 3. Does it still sound human?

**My judgement:** mostly. "That's okay. Every smoke-free day still counts." is warm. The deletion texts are accurate but sound like a contract, and AZ and JA copy that. I can't promise the AZ or JA sounds natural.

Me also shows a raw `{AI_VENDOR_NAME}`. **Checked** (screenshots). A release check exists for it, but testers on local builds would see it.

## 4. Three languages at once?

**No. Keep all three in the app, but open them one by one** (**my judgement**; the founder decides, as this changes decision 8).

1. **Azerbaijani first, with English in the app.**
2. **English-speaking countries** when their lawyers clear the texts.
3. **Japanese last.** The quote from Japanese counsel is only due by 8 Jan.

**Start real testing in Azerbaijani:** 5 people aged 40 to 80, sitting with us, using made-up answers. It is our longest-text language and the least covered by phone makers. If the founder or family speak it, we can start soon. Before that, the team runs through the app in English to find crashes. Testing with real health data waits for the lawyer and the hosting answer.

## 5. What is missing

- **Language choice.** The app only follows the phone. **Checked** (`i18n.ts`). Needed before that test.
- **Russian.** Not in the app, by decision 66; only a draft self-harm phrase list exists. **Checked.** Don't add it now. Ask the Azerbaijani testers which language they'd choose.
- **Food.** Dolma, plov, qutab, miso soup and natto are there. Bozbaş, piti, dovğa, soba, udon, curry and onigiri aren't. **Checked** (`snap.ts`).
- **Store texts.** I found rules, but no draft in any language. **Checked** (`docs`).

## 6. Stop doing

- Stop writing a new message for every rare failure. Reuse one short pattern.
- Stop translating English that isn't final, Family included.
- Stop making small batches with long notes. Reviewers should get one list per screen, with screenshots.

## 7. My next steps

1. Founder: send the 14 files by Mon 28 Dec.
2. Me: prepare setup, check-in and Home for review next, before any new text.
3. Dr. Fatima and Halimat: decide on the five shorter texts.

# To-the-100: native review, batch 39 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (1 Jan 2027). **Don't send yet** (section 1) |
| Owner | Seima (localisation). Meaning goes to Dr. Fatima first; keys to Sulaman |
| Last updated | 1 January 2027 |
| Strings | **1 row:** what `sleep_sync` means, in the file "Export my data" makes (RF-224) |
| Status | The row is in `az.ts` / `ja.ts` as a draft. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Read with | [String inventory](string-inventory.md) row 669a |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | **Done 1 Jan:** the English is signed | Dr. Fatima | |
| 2 | **Done 1 Jan:** the meaning of the AZ and JA is approved | Dr. Fatima | |
| 3 | **Done 1 Jan:** the back-translations in section 3 | Seima | |
| 4 | The text is merged, so the row here is the text in the app | Kataoka | Sending |
| 5 | Founder sends it, together with other batches | Founder | Answers |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies. New here:

1. **Where it is.** Not on a screen: at the top of the file a person gets from "Export my data". In the file, each check-in has a line `sleep_sync` with the number 0, 1 or 2. This sentence explains it.
2. **`sleep_sync` is the name in the file.** It stays as it is, in every language.
3. **2 isn't a mistake.** The account may have the times or not; the app doesn't know yet.

## 3. Rows

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `me.privacy.export.sleepSyncNote` | sleep_sync: whether your account has this night's sleep times. 0 = nothing to send, 1 = a change is waiting to be sent, 2 = your account may not have these times yet. | sleep_sync: bu gecənin yuxu vaxtlarının hesabınızda olub-olmadığını göstərir. 0 = göndəriləcək heç nə yoxdur, 1 = göndərilməyi gözləyən dəyişiklik var, 2 = bu vaxtlar hələ hesabınızda olmaya bilər. | sleep_sync: shows whether this night's sleep times are in your account or not. 0 = there is nothing to send, 1 = there is a change waiting to be sent, 2 = these times may not be in your account yet. | sleep_sync：この夜の寝た時間と起きた時間が、アカウントにあるかどうかを示します。0 = 送るものはありません。1 = 送信を待っている変更があります。2 = これらの時間は、まだアカウントにない可能性があります。 | sleep_sync: shows whether the time you fell asleep and the time you woke up on this night are in the account. 0 = there is nothing to send. 1 = there is a change waiting to be sent. 2 = there is a possibility that these times are not in the account yet. | In the exported file | | 3 |

## 4. Questions for the native reviewer

1. **AZ:** does "göndərilməyi gözləyən dəyişiklik" sound natural to someone who isn't technical?
2. **JA:** does 「送信を待っている変更」 sound natural to someone who isn't technical?

## 5. Comment sheet

Same as in [batch 1](native-review-batch-1.md).

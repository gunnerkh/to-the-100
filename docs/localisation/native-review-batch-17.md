# To-the-100: native review, batch 17 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (22 Dec 2026, F10 Family tab). **Applied as drafts, apart from row 110 (held). Dr. Fatima checked the AZ and JA on 22 Dec: no changes, apart from row 114 JA (last sentence). Waiting for native review** |
| What to send | **Send now:** every row apart from rows 110 and 115. **First:** rows 111-113, with batch 18. **Hold:** row 110, until F10's flag is on. Reviewers: skip rows 110 and 115, and section 4 |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 22 December 2026 |
| Strings | **120 rows** (row 68 has two keys): Family tab, invites, sharing, cheers, remove and block, Home card, Me, sign-out, "update the app" (F10); the Family tab dot (RF-110); two health-delete lines from RF-08 (rows 114-115); "Family isn't open in your country" (rows 116-120) |
| English | Signed by Dr. Fatima, 22 Dec 2026 ([family.md 13](../design/family.md#13-strings); rows 116-120 in its section 13.7). RF-110 rows from [other-screens](../design/other-screens.md) (no health wording) |
| Status | In `az.ts` / `ja.ts` as drafts. Rows 8, 69-72, 109, 112 and 120 are marked "HW checked by Dr. Fatima 22 Dec 2026". **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Related | [glossary](../process/glossary.md) G64-G69, G109, G113, G115-G118; [batch 18](native-review-batch-18.md) (RF-130, ships first; rows 111-113 here go with it) |
| Not to be sent | **Row 115** (23 Dec 2026, RF-162): its text is being replaced. The new text is row 15 in [batch 21](native-review-batch-21.md) |

---

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | AZ/JA check of the rows flagged **HW** or **DF** | Dr. Fatima | **Done** 22 Dec: no row promises more or less than the English, and "in some countries" (rows 118, 119) is fine in both languages. Row 114 JA changed: 「これまでどおり使えます」 (as before) promised too much |
| 2 | Counsel's answers on the lines in section 5 | Counsel, through Kataoka | Those lines' AZ and JA (a later batch) |
| 3 | Founder sends the batch | Founder | Answers |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **What Family is.** A person links up to 5 family members or friends ("buddies"). Nothing is shared until they turn it on, for each buddy. A buddy can send a short ready-made cheer or a heart.
2. **Names in sentences.** `{name}` is a name someone typed. AZ: never an ending on it, so it is the subject, stands before "ilə", or follows a colon or " · ". JA: the text adds 「さん」 after another person's name, never after the reader's own (row 35).
3. **Who is speaking.** Rows 41 and 84-86 go from one person to another: a son to his mother, or two friends. They should be warm, not childish, and not like a teacher's praise. Every other row is the app speaking.
4. **Nothing may sound like blame or a break-up** (rows 27, 94-103).
5. **"May still see" is a fact, not a warning** (rows 76-81, 107-108): the change hasn't reached our servers yet.
6. **Not open in a country** (rows 116-119): no reason is given, and nothing may read as "yet" or "soon".

## 3. Rows

Flags: **HW** health or consent wording, gated until Dr. Fatima checks it; **DF** privacy or sharing line Dr. Fatima wrote, please check the meaning too; **NAME** a name in the sentence; **LEN** check length at 200% text; **LEGAL** consent or deletion wording; **A11Y** read aloud only.

`family.share.row` ("{name} · {items}"; JA 「{name}さん・{items}」) and `family.share.separator` (", "; JA 「、」) hold no words, so they have no row.

### 3.1 Tab and Home

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 1 | `tabs.a11y.labelNew` | {label}, new, tab, {position} of {count} | {label}, yenilik var, bölmə {position}, cəmi {count} | {label}, there is something new, section {position}, {count} in all | {label}、新着あり、タブ、{count}個中{position}個目 | {label}, new arrivals, tab, number {position} of {count} | A11Y | 2 |
| 2 | `tabs.a11y.labelNewAndroid` | {label}, new | {label}, yenilik var | {label}, there is something new | {label}、新着あり | {label}, new arrivals | A11Y | 2 |
| 3 | `home.family.update` | {name} · {items} | {name} · {items} | same | {name}さん・{items} | {name}-san · {items} | NAME | 3 |
| 4 | `home.family.cheer` | {name} sent you a cheer: {cheer} | {name} sizə dəstək göndərdi: {cheer} | {name} sent you support: {cheer} | {name}さんから応援が届きました：{cheer} | A cheer has arrived from {name}-san: {cheer} | NAME | 1 |
| 5 | `home.family.heart` | {name} sent you a heart | {name} sizə ürək göndərdi | {name} sent you a heart | {name}さんからハートが届きました | A heart has arrived from {name}-san | NAME | 2 |
| 6 | `home.family.seeBuddies` | See your buddies | Sağlamlıq yoldaşlarınıza baxın | Look at your health buddies | 仲間を見る | See buddies | LEN | 2 |
| 7 | `home.family.opensA11yHint` | Opens Family | Yaxınlar bölməsini açır | Opens the Family section | 「家族」を開きます | Opens "Family" | A11Y | 3 |

### 3.2 Family tab and buddy row

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 8 | `family.intro` | Health habits stick better with someone you know. | Tanıdığınız biri ilə birlikdə sağlam vərdişlərə sadiq qalmaq daha asandır. | It is easier to stick to healthy habits together with someone you know. | 健康のための習慣は、身近な人と一緒だと続けやすくなります。 | Habits for health are easier to keep up together with someone close to you. | HW | 1 |
| 9 | `family.signInToInvite` | Sign in to invite a buddy | Sağlamlıq yoldaşı dəvət etmək üçün daxil olun | Sign in to invite a health buddy | ログインして仲間を招待する | Log in and invite a buddy | LEN | 2 |
| 10 | `family.inviteButton` | Invite a buddy | Sağlamlıq yoldaşı dəvət edin | Invite a health buddy | 仲間を招待する | Invite a buddy | LEN | 1 |
| 11 | `family.gotInvite` | Got an invite? Open the link again on this phone. | Dəvət almısınız? Linki bu telefonda yenidən açın. | Have you received an invite? Open the link again on this phone. | 招待を受け取りましたか？このスマートフォンで、もう一度リンクを開いてください。 | Have you received an invite? Open the link once more on this smartphone. | | 2 |
| 12 | `family.limit` | You can have up to 5 buddies, including invites you're waiting on. | Ən çoxu 5 sağlamlıq yoldaşınız ola bilər. Cavabını gözlədiyiniz dəvətlər də bu saya daxildir. | You can have at most 5 health buddies. Invites whose answer you're waiting for are included in this number. | 仲間は5人までです。返事を待っている招待も、この人数に含まれます。 | Buddies: up to 5 people. Invites waiting for a reply are included in this number. | | 2 |
| 13 | `common.actionError` (was `family.actionError`) | That didn't go through. Check your internet connection, then try again. | Bu alınmadı. İnternet bağlantınızı yoxlayın, sonra yenidən cəhd edin. | This didn't work. Check your internet connection, then try again. | 完了できませんでした。インターネット接続を確認してから、もう一度お試しください。 | It couldn't be completed. Check the internet connection, then try once more. | | 2 |
| 14 | `family.cancel` | Cancel | Ləğv edin | Cancel | キャンセル | Cancel | | 3 |
| 15 | `family.newTag` | New | Yeni | New | 新着 | New arrival | | 2 |
| 16 | `family.state.updatesWhenOnline` | Updates show when you're online. | Yeniliklər internetə qoşulanda görünəcək. | News will show when connected to the internet. | 最新の情報は、インターネットにつながると表示されます。 | The latest information is shown when connected to the internet. | | 3 |
| 17 | `family.state.signInForUpdates` | Sign in to see updates. | Yenilikləri görmək üçün daxil olun. | Sign in to see the news. | 最新の情報を見るには、ログインしてください。 | To see the latest information, log in. | | 3 |
| 18 | `family.state.loadError` | Couldn't load your buddies. | Sağlamlıq yoldaşlarınızın siyahısını yükləmək mümkün olmadı. | It wasn't possible to load the list of your health buddies. | 仲間の一覧を読み込めませんでした。 | The list of buddies couldn't be loaded. | | 3 |
| 19 | `family.state.updateError` | Couldn't load updates. | Yenilikləri yükləmək mümkün olmadı. | It wasn't possible to load the news. | 最新の情報を読み込めませんでした。 | The latest information couldn't be loaded. | | 3 |
| 20 | `family.buddy.score` | Score {score} | Bal: {score} | Score: {score} | スコア {score} | Score {score} | | 2 |
| 21 | `family.buddy.scoreA11yLabel` | {name}'s To-the-100 score, {score} out of 100 | {name}: To-the-100 balı, 100-dən {score} | {name}: To-the-100 score, {score} out of 100 | {name}さんのTo-the-100スコア、100点中{score}点 | {name}-san's To-the-100 score, {score} points out of 100 | NAME, A11Y | 2 |
| 22 | `family.buddy.checkedIn` | Checked in today | Bugünkü gündəlik qeyd tamamlanıb | Today's daily check-in is completed | 今日のチェックが完了 | Today's check completed | | 1 |
| 23 | `family.buddy.focusDays` | {count, plural, one {# focus day} other {# focus days}} this week | Bu həftə hədəf üzrə sayılan günlər: {count, plural, one {#} other {#}} | Days counted for the focus this week: 3 | 今週、目標に取り組んだ日：{count, plural, other {#日}} | Days worked on the focus this week: 3 days | LEN | 1 |
| 24 | `family.buddy.acceptedInvite` | Accepted your invite | Dəvətinizi qəbul etdi | Accepted your invite | 招待を受けてくれました | (They) kindly accepted the invite | | 2 |
| 25 | `family.buddy.more` | More | Daha çox | More | その他 | Other | | 3 |
| 26 | `family.buddy.moreA11yLabel` | More for {name} | {name}: daha çox seçim | {name}: more options | {name}さんについてのその他の操作 | Other actions about {name}-san | NAME, A11Y | 3 |
| 27 | `family.buddy.remove` | Remove | Siyahıdan çıxarın | Take off the list | 一覧から外す | Take off the list | LEN | 1 |
| 28 | `family.buddy.block` | Block | Bloklayın | Block | ブロックする | Block | | 2 |

### 3.3 Names

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 29 | `family.name.yours` | Your name | Adınız | Your name | ご自分の名前 | Your own name | | 2 |
| 30 | `family.name.yoursHelper` | Your buddies see this name. A first name or nickname is fine. | Sağlamlıq yoldaşlarınız bu adı görür. Yalnız adınızı və ya ləqəbinizi yazsanız, kifayətdir. | Your health buddies see this name. It is enough to write only your first name or nickname. | この名前が仲間に表示されます。下の名前だけでも、ニックネームでもかまいません。 | This name is shown to buddies. Only the given name, or a nickname, is fine. | | 2 |
| 31 | `family.name.theirs` | Their name | Dəvət etdiyiniz şəxsin adı | The name of the person you're inviting | 相手の名前 | The other person's name | LEN | 2 |
| 32 | `family.name.errorEmpty` | Add a name first. | Əvvəlcə ad yazın. | Write a name first. | 先に名前を入力してください。 | Enter a name first. | | 3 |
| 33 | `family.name.errorLong` | Use up to 40 characters. | Ən çoxu 40 simvol yazın. | Write at most 40 characters. | 40文字以内で入力してください。 | Enter within 40 characters. | | 3 |
| 34 | `family.name.errorCharacters` | Names can't include / or @. | Adda / və ya @ işarəsi ola bilməz. | A name can't have the sign / or @. | 名前に「/」や「@」は使えません。 | "/" and "@" can't be used in names. | | 3 |
| 35 | `family.name.shown` | Your buddies see you as {name} | Sağlamlıq yoldaşlarınız sizi bu adla görür: {name} | Your health buddies see you under this name: {name} | 仲間に表示される名前：{name} | Name shown to buddies: {name} | NAME | 2 |
| 36 | `family.name.change` | Change your name | Adınızı dəyişin | Change your name | 名前を変更する | Change the name | | 3 |
| 37 | `family.name.save` | Save | Yadda saxlayın | Save | 保存する | Save | | 3 |
| 38 | `family.name.remove` | Remove my name | Adınızı silin | Delete your name | 名前を削除する | Delete the name | | 3 |

### 3.4 Invites

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 39 | `family.invite.linkNote` | The link works for one person, for 7 days. | Link bir nəfər üçündür və 7 gün işləyir. | The link is for one person and works for 7 days. | リンクを使えるのは1人だけで、7日間有効です。 | Only one person can use the link, and it is valid for 7 days. | | 2 |
| 40 | `family.invite.share` | Share link | Linki paylaşın | Share the link | リンクを送る | Send the link | | 2 |
| 41 | `family.invite.shareMessage` | Join me on To-the-100, and we can support each other: {link} | Gəlin To-the-100 tətbiqində bir-birimizə dəstək olaq: {link} | Let's support each other in the To-the-100 app: {link} | To-the-100で、一緒に応援し合いませんか？ {link} | Shall we cheer each other on together with To-the-100? {link} | leaves the app | 1 |
| 42 | `family.invite.createError` | Couldn't make the invite. Check your internet connection. | Dəvəti yaratmaq mümkün olmadı. İnternet bağlantınızı yoxlayın. | It wasn't possible to make the invite. Check your internet connection. | 招待を作成できませんでした。インターネット接続を確認してください。 | The invite couldn't be made. Check the internet connection. | | 3 |
| 43 | `family.invite.pending` | Waiting for {name} | Cavab gözlənilir · {name} | An answer is awaited · {name} | {name}さんの返事を待っています | Waiting for {name}-san's reply | NAME | 1 |
| 44 | `family.invite.shareAgain` | Share link again | Linki yenidən paylaşın | Share the link again | リンクをもう一度送る | Send the link once more | | 3 |
| 45 | `family.invite.cancel` | Cancel invite | Dəvəti ləğv edin | Cancel the invite | 招待を取り消す | Withdraw the invite | | 2 |
| 46 | `family.invite.expired` | Your invite to {name} has expired | Dəvətin vaxtı bitib · {name} | The invite's time has ended · {name} | {name}さんへの招待は、期限が切れました | The invite to {name}-san has expired | NAME | 2 |
| 47 | `family.invite.again` | Invite again | Yenidən dəvət edin | Invite again | もう一度招待する | Invite once more | | 3 |
| 48 | `family.invite.againA11yLabel` | Invite {name} again | Yenidən dəvət edin: {name} | Invite again: {name} | {name}さんをもう一度招待する | Invite {name}-san once more | NAME, A11Y | 3 |
| 49 | `family.invite.removeA11yLabel` | Remove the invite to {name} | Dəvəti siyahıdan çıxarın: {name} | Take the invite off the list: {name} | {name}さんへの招待を一覧から外す | Take the invite to {name}-san off the list | NAME, A11Y | 3 |
| 50 | `family.invite.signInFirst` | Sign in to see your invite. | Dəvəti görmək üçün daxil olun. | Sign in to see the invite. | 招待を見るには、ログインしてください。 | To see the invite, log in. | | 2 |
| 51 | `family.invite.received` | {name} invited you to be health buddies | {name} sizi sağlamlıq yoldaşı olmağa dəvət edir | {name} invites you to be a health buddy | {name}さんから、健康仲間へのお誘いが届きました | An invitation to be health buddies has arrived from {name}-san | NAME | 1 |
| 52 | `family.invite.nothingShared` | If you accept, {name} sees your name. Nothing else is shared unless you turn it on. | Qəbul etsəniz, {name} adınızı görəcək. Özünüz açmasanız, başqa heç nə paylaşılmır. | If you accept, {name} will see your name. Unless you turn it on yourself, nothing else is shared. | 招待を受けると、{name}さんにご自分の名前が表示されます。ご自分でオンにしない限り、ほかの情報は共有されません。 | If you accept the invite, your own name is shown to {name}-san. Unless you turn it on yourself, no other information is shared. | DF, NAME | 1 |
| 53 | `family.invite.accept` | Accept | Qəbul edin | Accept | 招待を受ける | Accept the invite | | 2 |
| 54 | `family.invite.decline` | No, thanks | Xeyr, sağ olun | No, thank you | いいえ、けっこうです | No, that's all right | | 2 |
| 55 | `family.invite.declineNote` | If you say no, {name} isn't told. | İmtina etsəniz, {name} bu barədə xəbər almayacaq. | If you decline, {name} won't get news of it. | お断りになっても、{name}さんにお知らせすることはありません。 | Even if you decline, we don't tell {name}-san. | NAME | 1 |
| 56 | `family.invite.unavailable` | This invite can't be used any more. Ask for a new one. | Bu dəvətdən artıq istifadə etmək olmur. Yeni dəvət istəyin. | This invite can't be used any more. Ask for a new invite. | この招待は、もう使えません。新しい招待を送ってもらってください。 | This invite can't be used any more. Have a new invite sent to you. | | 2 |
| 57 | `family.invite.own` | This is your own invite. Send it to someone you know. | Bu, öz dəvətinizdir. Onu tanıdığınız birinə göndərin. | This is your own invite. Send it to someone you know. | これは、ご自分で作った招待です。お知り合いに送ってください。 | This is an invite you made yourself. Send it to someone you know. | | 3 |
| 58 | `family.invite.already` | You and {name} are already buddies. | {name} ilə artıq sağlamlıq yoldaşısınız. | You are already health buddies with {name}. | {name}さんとは、すでに仲間です。 | You and {name}-san are already buddies. | NAME | 3 |
| 59 | `family.invite.full` | You can have up to 5 buddies. Remove a buddy or cancel an invite to accept. | Ən çoxu 5 sağlamlıq yoldaşınız ola bilər. Dəvəti qəbul etmək üçün onlardan birini siyahıdan çıxarın və ya göndərdiyiniz bir dəvəti ləğv edin. | You can have at most 5 health buddies. To accept the invite, take one of them off the list or cancel an invite you sent. | 仲間は5人までです。招待を受けるには、仲間を1人一覧から外すか、送った招待を1つ取り消してください。 | Buddies: up to 5 people. To accept the invite, take one buddy off the list or withdraw one invite you sent. | LEN | 2 |
| 60 | `family.invite.openErrorOffline` | Couldn't open the invite. Check your internet connection. | Dəvəti açmaq mümkün olmadı. İnternet bağlantınızı yoxlayın. | It wasn't possible to open the invite. Check your internet connection. | 招待を開けませんでした。インターネット接続を確認してください。 | The invite couldn't be opened. Check the internet connection. | | 3 |
| 61 | `family.invite.openError` | Couldn't open the invite. Try again in a moment. | Dəvəti açmaq mümkün olmadı. Bir azdan yenidən cəhd edin. | It wasn't possible to open the invite. Try again in a little while. | 招待を開けませんでした。少し待ってから、もう一度お試しください。 | The invite couldn't be opened. Wait a little, then try once more. | | 3 |

### 3.5 Sharing

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 62 | `family.share.title` | What I share | Paylaşdıqlarım | What I share | 共有する内容 | What is shared | | 2 |
| 63 | `family.share.titleFor` | What I share with {name} | {name} ilə paylaşdıqlarım | What I share with {name} | {name}さんと共有する内容 | What is shared with {name}-san | NAME | 2 |
| 64 | `family.share.score` | Score | Bal | Score | スコア | Score | | 3 |
| 65 | `family.share.checkInDone` | Check-in done | Gündəlik qeydin tamamlanması | Completion of the daily check-in | 今日のチェックの完了 | Completion of today's check | LEN | 2 |
| 66 | `family.share.focusProgress` | Focus progress | Həftənin hədəfi üzrə irəliləyiş | Progress on the week's focus | 今週の目標の進み具合 | How this week's focus is going | LEN | 2 |
| 67 | `family.share.nothing` | Nothing yet | Hələ heç nə | Nothing yet | まだありません | None yet | | 3 |
| 68 | `family.share.rowA11yLabel` · `.rowNothingA11yLabel` | {name}. You share: {items} · {name}. You share nothing yet | {name}. Paylaşdıqlarınız: {items} · {name}. Hələ heç nə paylaşmırsınız | {name}. What you share: {items} · {name}. You don't share anything yet | {name}さん。共有している内容：{items} · {name}さん。まだ何も共有していません | {name}-san. What you're sharing: {items} · {name}-san. Not sharing anything yet | NAME, A11Y | 3 |
| 69 | `family.share.neverShared` | Buddies never see your answers about smoking, vaping, drinking, mood, weight or health numbers. Your score is partly worked out from them, but buddies see only the number. | Sağlamlıq yoldaşlarınız tütün, elektron siqaret, spirtli içki, əhval, çəki və sağlamlıq göstəriciləri barədə cavablarınızı heç vaxt görmür. Balınız qismən bu cavablar əsasında hesablanır, amma sağlamlıq yoldaşlarınız yalnız rəqəmin özünü görür. | Your health buddies never see your answers about tobacco, e-cigarettes, alcoholic drinks, mood, weight and health numbers. Your score is partly worked out from these answers, but your health buddies see only the number itself. | たばこ、電子たばこ、お酒、気分、体重、健康の数値についての回答が、仲間に見えることはありません。スコアの一部はこれらの回答をもとに計算されますが、仲間に見えるのは数字だけです。 | Your answers about tobacco, e-cigarettes, alcohol, mood, weight and health numbers are never visible to buddies. Part of the score is worked out from these answers, but what buddies see is only the number. | HW, DF, LEN | 1 |
| 70 | `family.share.focusNote` | Focus progress shows only a number of days, never what your focus is. It isn't shared while your focus is Smoke-free, Alcohol, Mood, Body or Health numbers. | Həftənin hədəfi üzrə irəliləyiş yalnız günlərin sayını göstərir, hədəfinizin nə olduğunu isə heç vaxt göstərmir. Hədəfiniz Tütünsüz, Spirtli içkilər, Əhval, Bədən və ya Sağlamlıq göstəriciləri sahəsindədirsə, bu irəliləyiş paylaşılmır. | Progress on the week's focus shows only the number of days, never what your focus is. If your focus is in the Smoke-free, Alcohol, Mood, Body or Health numbers area, this progress isn't shared. | 今週の目標の進み具合で見えるのは日数だけで、目標の内容が見えることはありません。目標が「たばこなし」「お酒」「気分」「体格」「健康の数値」のいずれかの間は、共有されません。 | What shows in this week's focus progress is only the number of days; what the focus is, is never visible. While the focus is any of Smoke-free, Alcohol, Mood, Body or Health numbers, it isn't shared. | HW, DF, LEN | 1 |
| 71 | `family.share.healthOff` | Sharing is off because your health information is off. To share again, turn it on, then choose what each buddy sees. | Sağlamlıq məlumatlarınızdan istifadə söndürüldüyü üçün paylaşım da söndürülüb. Yenidən paylaşmaq üçün bu istifadəni açın, sonra hər sağlamlıq yoldaşınızın nəyi görəcəyini seçin. | Sharing is off too because use of your health information is off. To share again, turn that use on, then choose what each health buddy will see. | 健康情報の利用がオフになっているため、共有もオフになっています。もう一度共有するには、健康情報の利用をオンにしてから、仲間ごとに見せる内容を選んでください。 | Because use of health information is off, sharing is off too. To share again, turn use of health information on, then choose what to show each buddy. | HW, DF | 1 |
| 72 | `family.share.agreementPaused` | Sharing is paused until you answer the updated health agreement. | Sağlamlıq məlumatları üzrə yenilənmiş razılıq mətninə cavab verənə qədər paylaşım müvəqqəti dayandırılıb. | Sharing is temporarily stopped until you answer the updated consent text about health information. | 更新された健康情報の同意文にお答えいただくまで、共有は一時停止しています。 | Sharing is paused until you answer the updated consent text about health information. | HW, DF, LEGAL | 1 |
| 73 | `family.share.readAgreement` | Read the agreement | Razılıq mətnini oxuyun | Read the consent text | 同意文を読む | Read the consent text | LEGAL | 2 |
| 74 | `family.share.updatePaused` | Sharing is paused until you update the app. | Tətbiqi yeniləyənə qədər paylaşım müvəqqəti dayandırılıb. | Sharing is temporarily stopped until you update the app. | アプリを更新するまで、共有は一時停止しています。 | Sharing is paused until the app is updated. | | 3 |
| 75 | `family.share.updateToShare` | Update the app to share this. | Bunu paylaşmaq üçün tətbiqi yeniləyin. | To share this, update the app. | これを共有するには、アプリを更新してください。 | To share this, update the app. | | 3 |
| 76 | `family.share.offPending` | {name} may still see this until you're online. | Siz internetə qoşulana qədər {name} bunu hələ də görə bilər. | Until you connect to the internet, {name} may still see this. | インターネットにつながるまで、{name}さんにはまだこれが見える可能性があります。 | Until connected to the internet, this may still be visible to {name}-san. | NAME | 1 |
| 77 | `family.share.offPendingSignIn` | {name} may still see this until you sign in. | Siz daxil olana qədər {name} bunu hələ də görə bilər. | Until you sign in, {name} may still see this. | ログインするまで、{name}さんにはまだこれが見える可能性があります。 | Until you log in, this may still be visible to {name}-san. | NAME | 2 |
| 78 | `family.share.endPending` | {name} may still see what you shared until you're online. | Siz internetə qoşulana qədər {name} paylaşdıqlarınızı hələ də görə bilər. | Until you connect to the internet, {name} may still see what you shared. | インターネットにつながるまで、{name}さんには共有した内容がまだ見える可能性があります。 | Until connected to the internet, what you shared may still be visible to {name}-san. | NAME | 2 |
| 79 | `family.share.endPendingSignIn` | {name} may still see what you shared until you sign in. | Siz daxil olana qədər {name} paylaşdıqlarınızı hələ də görə bilər. | Until you sign in, {name} may still see what you shared. | ログインするまで、{name}さんには共有した内容がまだ見える可能性があります。 | Until you log in, what you shared may still be visible to {name}-san. | NAME | 2 |
| 80 | `family.share.healthOffPending` | Your buddies may still see what you shared until you're online. | Siz internetə qoşulana qədər sağlamlıq yoldaşlarınız paylaşdıqlarınızı hələ də görə bilər. | Until you connect to the internet, your health buddies may still see what you shared. | インターネットにつながるまで、仲間には共有した内容がまだ見える可能性があります。 | Until connected to the internet, what you shared may still be visible to buddies. | DF | 1 |
| 81 | `family.share.healthOffPendingSignIn` | Your buddies may still see what you shared until you sign in. | Siz daxil olana qədər sağlamlıq yoldaşlarınız paylaşdıqlarınızı hələ də görə bilər. | Until you sign in, your health buddies may still see what you shared. | ログインするまで、仲間には共有した内容がまだ見える可能性があります。 | Until you log in, what you shared may still be visible to buddies. | DF | 2 |

### 3.6 Cheers, remove, block

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 82 | `family.cheer.button` | Cheer | Dəstək olun | Give support | 応援する | Cheer on | | 1 |
| 83 | `family.cheer.title` | Cheer {name} | Dəstək olun: {name} | Give support: {name} | {name}さんを応援する | Cheer {name}-san on | NAME | 2 |
| 84 | `family.cheer.wellDone` | Well done | Afərin | Well done, bravo | すごいですね | That's great | person to person | 1 |
| 85 | `family.cheer.keepGoing` | Keep going | Belə davam | Keep on like this | その調子です | You're doing well, keep it like that | person to person | 1 |
| 86 | `family.cheer.thinkingOfYou` | Thinking of you | Fikrimdəsiniz | You are in my thoughts | いつも気にかけています | I always have you in my thoughts | person to person | 1 |
| 87 | `family.cheer.heart` | Send a heart | Ürək göndərin | Send a heart | ハートを送る | Send a heart | | 2 |
| 88 | `family.cheer.sent` | Cheer sent | Dəstək göndərildi | Support was sent | 応援を送りました | The cheer was sent | | 3 |
| 89 | `family.cheer.waiting` | Will be sent when you're online | İnternetə qoşulanda göndəriləcək | Will be sent when connected to the internet | インターネットにつながると送られます | Is sent when connected to the internet | | 3 |
| 90 | `family.cheer.waitingSignIn` | Will be sent when you sign in | Daxil olanda göndəriləcək | Will be sent on signing in | ログインすると送られます | Is sent when you log in | | 3 |
| 91 | `family.cheer.error` | Your cheer wasn't sent. | Dəstəyiniz göndərilmədi. | Your support wasn't sent. | 応援を送れませんでした。 | The cheer couldn't be sent. | | 3 |
| 92 | `family.cheer.received` | Sent you a cheer: {cheer} | Sizə dəstək göndərdi: {cheer} | Sent you support: {cheer} | 応援が届きました：{cheer} | A cheer has arrived: {cheer} | | 1 |
| 93 | `family.cheer.receivedHeart` | Sent you a heart | Sizə ürək göndərdi | Sent you a heart | ハートが届きました | A heart has arrived | | 2 |
| 94 | `family.remove.title` | Remove {name}? | {name} siyahınızdan çıxarılsın? | Should {name} be taken off your list? | {name}さんを一覧から外しますか？ | Take {name}-san off the list? | NAME | 1 |
| 95 | `family.remove.body` | You and {name} will stop being buddies, and sharing stops both ways. {name} doesn't get a message. | {name} ilə artıq sağlamlıq yoldaşı olmayacaqsınız və paylaşım hər iki tərəfdən dayanacaq. {name} bu barədə mesaj almayacaq. | You will no longer be health buddies with {name}, and sharing will stop from both sides. {name} won't get a message about this. | {name}さんとの仲間としてのつながりが終わり、お互いの共有も止まります。{name}さんにメッセージは届きません。 | Your link as buddies with {name}-san ends, and sharing between you stops too. No message reaches {name}-san. | NAME | 1 |
| 96 | `family.block.title` | Block {name}? | {name} bloklansın? | Should {name} be blocked? | {name}さんをブロックしますか？ | Block {name}-san? | NAME | 2 |
| 97 | `family.block.body` | You and {name} will stop being buddies, and sharing stops both ways. Invites between you won't work until you unblock. {name} doesn't get a message. | {name} ilə artıq sağlamlıq yoldaşı olmayacaqsınız və paylaşım hər iki tərəfdən dayanacaq. Siz blokdan çıxarana qədər bir-birinizə göndərdiyiniz dəvətlər işləməyəcək. {name} bu barədə mesaj almayacaq. | You will no longer be health buddies with {name}, and sharing will stop from both sides. Until you unblock, invites you send each other won't work. {name} won't get a message about this. | {name}さんとの仲間としてのつながりが終わり、お互いの共有も止まります。ブロックを解除するまで、お互いへの招待は使えません。{name}さんにメッセージは届きません。 | Your link as buddies with {name}-san ends, and sharing between you stops too. Until you unblock, invites to each other can't be used. No message reaches {name}-san. | NAME | 1 |
| 98 | `family.blocked.title` | Blocked | Bloklananlar | Those blocked | ブロック中の人 | People being blocked | | 3 |
| 99 | `family.blocked.note` | Unblocking doesn't bring a buddy back. You can invite each other again. | Blokdan çıxardığınız şəxs yenidən sağlamlıq yoldaşınız olmur. Bir-birinizi yenidən dəvət edə bilərsiniz. | A person you unblock doesn't become your health buddy again. You can invite each other again. | ブロックを解除しても、仲間には戻りません。お互いに、あらためて招待できます。 | Even if you unblock, you don't go back to being buddies. You can each invite the other afresh. | | 2 |
| 100 | `family.blocked.noName` | Someone you blocked | Blokladığınız şəxs | The person you blocked | ブロックした人 | The person you blocked | | 3 |
| 101 | `family.blocked.unblock` | Unblock | Blokdan çıxarın | Unblock | ブロックを解除する | Remove the block | | 2 |
| 102 | `family.blocked.unblockA11yLabel` | Unblock {name} | Blokdan çıxarın: {name} | Unblock: {name} | {name}さんのブロックを解除する | Remove the block on {name}-san | NAME, A11Y | 3 |
| 103 | `family.blocked.unblockNoNameA11yLabel` | Unblock someone you blocked | Blokladığınız şəxsi blokdan çıxarın | Unblock the person you blocked | ブロックした人のブロックを解除する | Remove the block on the person you blocked | A11Y | 3 |

### 3.7 Me, sign-out, "update the app"

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 104 | `me.privacy.shareHelper` | Choose what each buddy sees. | Hər sağlamlıq yoldaşınızın nəyi görəcəyini seçin. | Choose what each of your health buddies will see. | 仲間ごとに、見せる内容を選べます。 | You can choose what to show, buddy by buddy. | | 2 |
| 105 | `me.privacy.deleteHealth.kept.settingsAndSharing` | Your settings, reminders and buddies, and what you chose to share with them | Ayarlarınız, xatırlatmalarınız, sağlamlıq yoldaşlarınız və onlarla nəyi paylaşmağı seçdiyiniz | Your settings, your reminders, your health buddies and what you chose to share with them | 設定、お知らせ、仲間と、仲間に共有すると選んだ内容 | Settings, reminders, buddies, and what you chose to share with buddies | DF, LEGAL | 1 |
| 106 | `account.signOut.buddiesLine` | Your buddies can still see anything you share with them. To stop, turn it off in Family first. | Paylaşdığınız nə varsa, sağlamlıq yoldaşlarınız onu yenə də görə bilər. Bunu dayandırmaq üçün əvvəlcə Yaxınlar bölməsində paylaşımı söndürün. | Whatever you share, your health buddies can still see it. To stop this, first turn off sharing in the Family section. | 共有している内容があれば、仲間は引き続きそれを見ることができます。止めるには、先に「家族」タブで共有をオフにしてください。 | If there is anything you share, buddies can go on seeing it. To stop, first turn sharing off in the "Family" tab. | DF | 1 |
| 107 | `account.unsynced.buddyLine` | {name} may still see what you shared. If you sign out now, this change won't be made. | {name} paylaşdıqlarınızı hələ də görə bilər. İndi hesabdan çıxsanız, bu dəyişiklik edilməyəcək. | {name} may still see what you shared. If you sign out now, this change won't be made. | {name}さんには、共有した内容がまだ見える可能性があります。今ログアウトすると、この変更は行われません。 | What you shared may still be visible to {name}-san. If you log out now, this change isn't made. | DF, NAME | 1 |
| 108 | `account.unsynced.buddiesLine` | Your buddies may still see what you shared. If you sign out now, this change won't be made. | Sağlamlıq yoldaşlarınız paylaşdıqlarınızı hələ də görə bilər. İndi hesabdan çıxsanız, bu dəyişiklik edilməyəcək. | Your health buddies may still see what you shared. If you sign out now, this change won't be made. | 仲間には、共有した内容がまだ見える可能性があります。今ログアウトすると、この変更は行われません。 | What you shared may still be visible to buddies. If you log out now, this change isn't made. | DF | 1 |
| 109 | `me.privacy.healthOff.bodyWithDeleteNoBuddies` | Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me. | Balınız, sahələrin səviyyələri, həftəlik icmal və sağlamlıq göstəriciləri söndürüləcək, {healthApp} tətbiqindən addım və yuxu məlumatları da artıq oxunmayacaq. Artıq saxladıqlarınız bu telefonda qalır, amma istifadə olunmur. Profil bölməsində onları silə və ya bunu yenidən aça bilərsiniz. | Your score, area levels, weekly review and health numbers will be turned off, and step and sleep data will no longer be read from the {healthApp} app. What you've already saved stays on this phone but isn't used. In the Profile section you can delete it or turn this back on. | スコア、各項目のレベル、週のふりかえり、健康の数値はオフになり、{healthApp}から歩数と睡眠のデータを読み込むこともなくなります。すでに保存した記録はこのスマートフォンに残りますが、使われることはありません。マイページから、保存した記録を削除することも、またオンにすることもできます。 | Score, level of each area, weekly review and health numbers turn off, and step and sleep data is no longer read from {healthApp}. Records already saved stay on this smartphone but aren't used. From My page you can delete the saved records, or turn it on again. | HW, DF, LEGAL, LEN | 1 |
| 110 | `me.privacy.healthOff.bodyWithDelete` | **Held, see section 4** | | | | | HW, DF, LEGAL, LEN | 1 |
| 111 | `healthConsent.updateApp.title` | Update the app to keep using your score | Balınızdan istifadəyə davam etmək üçün tətbiqi yeniləyin | To continue using your score, update the app | スコアを引き続き使うには、アプリを更新してください | To go on using the score, update the app | DF, LEN | 2 |
| 112 | `healthConsent.updateApp.body` | The health agreement has changed, and this version of the app can't show the new one. Until you update, your score is paused. What you've already saved is kept. | Sağlamlıq məlumatları üzrə razılıq mətni dəyişib və tətbiqin bu versiyası yeni mətni göstərə bilmir. Tətbiqi yeniləyənə qədər balınız müvəqqəti dayandırılıb. Artıq saxladıqlarınız qalır. | The consent text about health information has changed, and this version of the app can't show the new text. Until you update the app, your score is temporarily stopped. What you've already saved stays. | 健康情報の同意文が変わりましたが、このバージョンのアプリでは新しい同意文を表示できません。アプリを更新するまで、スコアは一時停止しています。すでに保存した記録はそのまま残ります。 | The consent text about health information has changed, but this version of the app can't show the new text. Until the app is updated, the score is paused. Records already saved stay as they are. | HW, DF, LEGAL | 1 |
| 113 | `healthConsent.updateApp.open` | Open {store} | {store} mağazasını açın | Open the {store} store | {store}を開く | Open {store} | DF | 3 |

### 3.8 RF-08: delete health information while signed in (already in the files; row 114 JA changed 22 Dec)

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 114 | `me.privacy.deleteHealth.introSignedIn` | This deletes your health information from this phone, your other phones and our servers. Your account stays, so you can keep using the app. | Bu, sağlamlıq məlumatlarınızı bu telefondan, digər telefonlarınızdan və serverlərimizdən silir. Hesabınız qalır, ona görə tətbiqdən istifadəyə davam edə bilərsiniz. | This deletes your health information from this phone, from your other phones and from our servers. Your account stays, so you can go on using the app. | この操作で、健康情報がこのスマートフォン、お使いのほかのスマートフォン、当社のサーバーから削除されます。アカウントは残るので、アプリは引き続きお使いいただけます。 | With this action, health information is deleted from this smartphone, the other smartphones you use and our servers. The account stays, so you can continue to use the app. | HW, LEGAL | 1 |
| 115 | **Replaced by [batch 21](native-review-batch-21.md) row 15, don't send.** `me.privacy.deleteHealth.confirmBodySignedIn` | It's deleted straight away. Backup copies are removed within 30 days. This can't be undone. | Məlumatlar dərhal silinəcək. Ehtiyat nüsxələr 30 gün ərzində silinəcək. Bunu geri qaytarmaq mümkün deyil. | The information will be deleted immediately. Backup copies will be deleted within 30 days. It isn't possible to undo this. | すぐに削除されます。バックアップからも、30日以内に削除されます。この操作は取り消せません。 | It is deleted at once. It is also deleted from backups within 30 days. This action can't be undone. | HW, LEGAL | 1 |

Rows 114-115 had no written AZ/JA check before this batch. Dr. Fatima checked them on 22 Dec.

### 3.9 Not open in your country

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 116 | `family.closed.body` | Buddies aren't available in your country. Everything else in the app works as usual. | Sağlamlıq yoldaşları imkanı ölkənizdə mövcud deyil. Tətbiqdə qalan hər şey həmişəki kimi işləyir. | The health buddies feature isn't available in your country. Everything else in the app works as always. | お住まいの国では、仲間の機能をご利用いただけません。アプリのほかの機能は、これまでどおり使えます。 | In the country you live in, the buddies feature can't be used. The app's other features work as before. | | 1 |
| 117 | `family.closed.updateFirst` | Update the app to use Family. | Yaxınlar bölməsindən istifadə etmək üçün tətbiqi yeniləyin. | To use the Family section, update the app. | 「家族」を使うには、アプリを更新してください。 | To use "Family", update the app. | DF | 3 |
| 118 | `family.invite.countryNote` | Buddies aren't available in every country, so the link may not work for everyone. | Sağlamlıq yoldaşları imkanı bəzi ölkələrdə mövcud deyil, ona görə link bəzi şəxslərdə işləməyə bilər. | The health buddies feature isn't available in some countries, so the link may not work for some people. | 仲間の機能は、一部の国ではご利用いただけません。そのため、相手によってはリンクを使えないことがあります。 | The buddies feature can't be used in some countries. So, depending on the person, the link may not be usable. | LEN | 1 |
| 119 | `family.closed.notEverywhere` | Buddies aren't available in every country. | Sağlamlıq yoldaşları imkanı bəzi ölkələrdə mövcud deyil. | The health buddies feature isn't available in some countries. | 仲間の機能は、一部の国ではご利用いただけません。 | The buddies feature can't be used in some countries. | | 2 |
| 120 | `family.share.countryChanged` | Sharing is off because you changed your country. To share again, first agree to the health agreement. Then choose what each buddy sees. | Ölkənizi dəyişdiyiniz üçün paylaşım söndürülüb. Yenidən paylaşmaq üçün əvvəlcə sağlamlıq məlumatları üzrə razılıq mətnini qəbul edin. Sonra hər sağlamlıq yoldaşınızın nəyi görəcəyini seçin. | Sharing is off because you changed your country. To share again, first accept the consent text about health information. Then choose what each of your health buddies will see. | 国を変更したため、共有はオフになっています。もう一度共有するには、まず健康情報の同意文に同意してください。そのあと、仲間ごとに見せる内容を選んでください。 | Because you changed the country, sharing is off. To share again, first agree to the consent text about health information. After that, choose what to show each buddy. | HW, DF, LEGAL | 1 |

### Notes

- **Row 8:** the comparison stays general ("easier"), as in the English. It must not become a promise about health.
- **Row 23:** not "Bu həftənin hədəfi: 3 gün" / 「今週の目標：3日」, which would read as a target of 3 days.
- **Row 27:** one button for a buddy and for an expired invite, so "from the list". JA avoids 「仲間から外す」, which is close to 仲間外れ (leaving someone out).
- **Row 21:** in AZ the name comes first, so a screen reader may say the name twice in a row (once for the row, once for the score). Correct, only a little repetitive.
- **Row 40:** JA 「送る」 (send) because 「共有」 is the word for sharing health information on the same screen.
- **Rows 4, 92:** `{cheer}` is one of rows 84-86, never free text.
- **Rows 72, 73, 112, 120:** "agreement" = AZ "razılıq mətni", JA 「同意文」 (the text you agree to), not a contract ("müqavilə", 「契約」).
- **Rows 116, 118, 119:** "buddies" is the feature here, so AZ "imkanı" and JA 「の機能」; without them the lines would be about the people. "Not in every country" is "not in some countries", because AZ "bütün ölkələrdə mövcud deyil" can be read as "in no country".

**Length (at 200% text on 360 pt).** Buttons that must wrap to two lines and never cut off: rows 6, 9, 10 and 27 in AZ (row 10: 28 characters against 14; row 27: 17 against 6). Row titles 65-66 in AZ are about twice the English and sit beside a switch: **Malik**, please check them. The long texts (69-71, 109) wrap and scroll.

## 4. Held: `me.privacy.healthOff.bodyWithDelete` (row 110)

The app shows this key today. The English changes only when F10's flag is on, so `en.ts`, `az.ts` and `ja.ts` keep the old text. The F10 change that turns the flag on swaps all three together, with the tests that quote it. Two sentences are new; the rest is the live text.

| | Text |
|---|---|
| English (signed) | Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. Sharing with your buddies will stop too, and won't start again by itself. If you turn this back on, you choose again what each buddy sees. What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me. |
| AZ (draft) | Balınız, sahələrin səviyyələri, həftəlik icmal və sağlamlıq göstəriciləri söndürüləcək, {healthApp} tətbiqindən addım və yuxu məlumatları da artıq oxunmayacaq. Sağlamlıq yoldaşlarınızla paylaşım da dayanacaq və öz-özünə yenidən başlamayacaq. Bunu yenidən açsanız, hər birinin nəyi görəcəyini yenidən seçəcəksiniz. Artıq saxladıqlarınız bu telefonda qalır, amma istifadə olunmur. Profil bölməsində onları silə və ya bunu yenidən aça bilərsiniz. |
| AZ back-translation, new sentences | Sharing with your health buddies will stop too and won't start again by itself. If you turn this back on, you will choose again what each of them will see. |
| JA (draft) | スコア、各項目のレベル、週のふりかえり、健康の数値はオフになり、{healthApp}から歩数と睡眠のデータを読み込むこともなくなります。仲間への共有も止まり、自動で再開することはありません。またオンにした場合は、仲間ごとに見せる内容をもう一度選びます。すでに保存した記録はこのスマートフォンに残りますが、使われることはありません。マイページから、保存した記録を削除することも、またオンにすることもできます。 |
| JA back-translation, new sentences | Sharing with buddies stops too, and doesn't restart automatically. If you turn it on again, you choose once more what to show each buddy. |

## 5. Not in this batch

Not added in any language. They stay English inside the team until the answer comes.

| Keys | Why |
|---|---|
| `family.name.theirsHelper` | For counsel |
| `family.shareConsent.scoreTitle`, `scoreBody`, `checkInTitle`, `checkInBody`, `focusTitle`, `focusBody`, `share`, `tickBox` | For counsel |
| `family.closed.bodyWithBuddies`, `family.closed.answerFirst`, `family.closed.shareWith`, `family.invite.closed` | For counsel |
| `healthConsent.sharing.title`, `change`, `unknown`, `declineNote`, `changeOnboarding`, `unknownOnboarding`, `declineNoteOnboarding` | For counsel |
| `healthConsent.changed` | For counsel |
| `me.privacy.deleteAccount.deleted.buddies` (changed text) | For counsel; the live key keeps its old text |
| `healthConsent.whatsNew` | Not written, not signed |
| The two invite web page lines | No key name yet |
| The cheer notification | Part 2 |

## 6. Strings that most need the native reviewer

1. **Rows 84-86, both (register):** would a 45-year-old son send these to his mother, and two friends to each other? AZ: does "Afərin" sound like praise for a child? Is "Fikrimdəsiniz" too stiff in a family, and would "Fikrim sizdədir" be warmer? JA: is 「いつも気にかけています」 warm or heavy?
2. **Row 41, both:** would you send this message on WhatsApp or LINE to a parent and to a friend? AZ "Gəlin … olaq" could address one person or several.
3. **Rows 10, 51, AZ "sağlamlıq yoldaşı"; JA 「仲間」「健康仲間」:** clear at first sight for someone aged 65?
4. **Rows 27, 94-95:** is it clear, calm and not hurtful? JA: is 「一覧から外す」 clear enough as a button under a person's name?
5. **Row 23, both:** does it read as days already done, not as a target?
6. **Rows 39-40, AZ "link":** or "keçid"?
7. **Rows 28, 96-103:** AZ "Bloklayın" and "Blokdan çıxarın": the usual words on phones in Azerbaijan?
8. **Rows 29, 52, JA 「ご自分の名前」:** natural as a field label, or 「お名前」?
9. **Row 55, JA 「お断りになっても」:** kind, or too formal?
10. **Rows 72, 112, AZ "razılıq mətni", JA 「同意文」:** the clearest everyday words?
11. **Rows 76-81:** calm and factual, not alarming?
12. **Rows 116, 118, 119, AZ "Sağlamlıq yoldaşları imkanı … mövcud deyil":** natural, or too official? Is there a plainer way to say the feature isn't offered in a country?
13. **Row 116, JA 「お住まいの国」** means "the country you live in", but the person may have chosen another country. Same question as [batch 18](native-review-batch-18.md) row 1; the answer there applies to this row too.

## 7. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every **HW** or **DF** row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |

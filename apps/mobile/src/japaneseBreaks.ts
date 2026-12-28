// Japanese has no spaces, so a line can break inside a word. These stay in one piece where they are drawn (Halimat,
// looks-2026-12-25, notes.md 24): two words on Home and Sleep, Need help's title and emergency sentence, Home's first
// week, "（7日中）", and the sign-out title.
const wholeWords = /スコアのしくみ|数えられます|大丈夫です|ください|ログアウト|（\d+日中）/g

const wordJoiner = '\u2060'

export const joinCharacters = (text: string): string => [...text].join(wordJoiner)

// For drawing only: a screen reader gets the plain text.
export const keepWordsWhole = (text: string): string => text.replace(wholeWords, joinCharacters)

// Words of Help and contact and its row in Me: at 200% text a line breaks between them, not inside them (other-screens, 1f).
// "e-poçtla": Azerbaijani breaks at the hyphen like English. Only there, or other screens would break differently.
const helpContactWords = /プライバシー|ポリシー|ヘルプと|お問い合わせ|メールで|連絡する|アプリの|バージョン：\S+|e-poçtla/g

export const keepHelpContactWhole = (text: string): string => text.replace(helpContactWords, joinCharacters)

// English breaks at the hyphen and leaves "in" alone on a line. For the lines of Areas to add and its card on Home
// (Halimat, 26 Dec); for drawing only, like the above.
export const keepCheckInWhole = (text: string): string => text.replace(/check-in/gi, joinCharacters)

// The words of Areas to add and its card on Home, in Japanese and English (Halimat, 26 Dec). Not in `wholeWords`: there
// they would change how other screens break. With their full stop, so it never starts a line.
const areasToAddWords = /連携する|下がりません。|ください。|数値/g

export const keepAreasToAddWhole = (text: string): string => keepCheckInWhole(text).replace(areasToAddWords, joinCharacters)

// The switches in Me → Notifications: the line breaks before お知らせ, not inside it (founder, 26 Dec). Only there, for the
// same reason.
export const keepReminderWordWhole = (text: string): string => text.replace(/お知らせ/g, joinCharacters)

// The weekday of a weight or waist in Profile, in its row and its window (Halimat, 28 Dec 2026): 「土曜日」, not 「土 / 曜日」.
// Only there, for the same reason.
export const keepWeekdayWhole = (text: string): string => text.replace(/[月火水木金土日]曜日/g, joinCharacters)

// The help row of Connected data and the title of its page: the line breaks before データを選ぶ, not inside it, and ぶ never
// stands alone (Halimat, 27 Dec). Only there, for the same reason.
export const keepChooseDataWhole = (text: string): string => text.replace(/データを選ぶ/g, joinCharacters)

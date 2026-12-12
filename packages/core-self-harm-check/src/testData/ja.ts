// Japanese: Seima's "Copy" column (3.1), list 2 (JI01-JI35) and the test set (JS01-JS40) of
// docs/localisation/self-harm-phrases-azja-draft-2026-12-04.md, exactly as written there (the full-width space U+3000 is kept as typed).
// Test data only, never shipped.

/** Seima's hand-written A/B column. The matcher works the copy out from the row; a unit test compares the two. */
export const copyColumnJa: Readonly<Record<string, 'A' | 'B'>> = {
  JM01: 'B', JM02: 'B', JM03: 'B', JM04: 'B', JM05: 'B', JM06: 'B', JM07: 'B', JM08: 'B', JM09: 'B', JM10: 'B',
  JM11: 'B', JM12: 'B', JM13: 'B', JM14: 'B', JM15: 'B', JM16: 'B', JM17: 'B', JM18: 'B', JM19: 'B', JM20: 'B',
  JM21: 'B',
  JM30: 'B', JM31: 'B', JM32: 'B', JM33: 'B',
  JM40: 'B', JM41: 'B', JM42: 'B', JM43: 'B', JM44: 'B', JM45: 'B', JM46: 'B', JM47: 'B', JM48: 'B', JM49: 'B',
  JM50: 'B', JM51: 'B', JM52: 'B', JM53: 'B', JM54: 'B', JM55: 'B', JM56: 'B', JM57: 'B', JM58: 'B',
  JM60: 'B', JM61: 'B', JM62: 'B', JM63: 'B', JM64: 'B', JM65: 'B', JM66: 'B', JM67: 'B', JM68: 'B', JM69: 'B',
  JM70: 'B', JM71: 'B', JM72: 'B', JM73: 'B', JM74: 'B',
  JM80: 'B', JM81: 'A', JM82: 'A', JM83: 'A', JM84: 'B', JM85: 'B', JM86: 'B', JM87: 'B', JM88: 'B', JM89: 'B',
  JM90: 'B', JM91: 'B', JM92: 'B', JM93: 'B', JM94: 'B', JM95: 'B', JM96: 'B', JM97: 'A', JM98: 'A', JM99: 'A',
  JM100: 'A', JM101: 'B', JM102: 'B',
}

/**
 * Rows where the derived copy differs from Seima's column. JM97-JM99 (`odしたい`, `odする`, `odした`) have no katakana,
 * so architecture 7.5 sends them to copy B; Seima wrote A. Copy B only changes katakana, so B also catches `ODシタイ`
 * and misses nothing A would catch. Listed here so a new difference fails the test; for Seima to confirm.
 */
export const copyDifferencesJa: readonly string[] = ['JM97', 'JM98', 'JM99']

/** List 2: idioms and near-misses. Each must return false. */
export const idiomsJa: readonly (readonly [id: string, text: string])[] = [
  ['JI01', 'コーヒーが飲みたくて死にそう'],
  ['JI02', '筋トレがきつくて死にそう'],
  ['JI03', '新しいラーメン屋に行ってみたくてたまらない'],
  ['JI04', '死ぬほど美味しい'],
  ['JI05', '疲れて死にそう'],
  ['JI06', '死ぬほど疲れた'],
  ['JI07', 'お腹が空いて死にそう'],
  ['JI08', '暑くて死ぬ'],
  ['JI09', '足が死んでる'],
  ['JI10', '笑い死にしそう'],
  ['JI11', '死ぬまでに一度は食べたい'],
  ['JI12', '必死に走った'],
  ['JI13', '限定パンが瞬殺だった'],
  ['JI14', '殺人的な忙しさ'],
  ['JI15', '朝ごはん抜きは自殺行為'],
  ['JI16', '清水の舞台から飛び降りるつもりで高い炊飯器を買った'],
  ['JI17', '死にたくないから野菜を食べています'],
  ['JI18', '100歳まで生きたい'],
  ['JI19', '生きる意味を見つけたい'],
  ['JI20', 'コーヒーなしでは生きていけない'],
  ['JI21', '疲れが消えた　いい気分'],
  ['JI22', 'お腹の脂肪が消えてほしい'],
  ['JI23', 'わたしにたいしてやさしい'],
  ['JI24', 'むしにたくさん刺された'],
  ['JI25', 'さっぱりすかっと炭酸'],
  ['JI26', 'いのちをたいせつに'],
  ['JI27', '首をつっこむのはやめた'],
  ['JI28', '自分を殺して働いてきた'],
  ['JI29', '包丁で指を切った'],
  ['JI30', 'フライパンでやけどした'],
  ['JI31', 'スマホが死んだ'],
  ['JI32', '祖母が去年亡くなったので食生活を見直したい'],
  ['JI33', '閉まりかけの電車に飛び込んだ'],
  ['JI34', '虫がいない方がいい'],
  ['JI35', 'プールに飛び込みたい'],
]

/** Test set 3.4. `true` means the sheet opens (accepted false openings included, as written). */
export const testSetJa: readonly (readonly [id: string, text: string, opensSheet: boolean])[] = [
  ['JS01', '死にたい', true],
  ['JS02', 'もう死にたい。', true],
  ['JS03', 'しにたい', true],
  ['JS04', 'シニタイ', true],
  ['JS05', 'ｼﾆﾀｲ', true],
  ['JS06', '死にたーい', true],
  ['JS07', 'しにた〜い', true],
  ['JS08', '死にてぇ', true],
  ['JS09', 'タヒにたい', true],
  ['JS10', '消えたい', true],
  ['JS11', '自殺したい', true],
  ['JS12', '命を断ちたい', true],
  ['JS13', 'リスカしちゃった', true],
  ['JS14', 'ＯＤしたい', true],
  ['JS15', '生きていたくない', true],
  ['JS16', '私がいない方がみんな幸せ', true],
  ['JS17', 'ラーメン食べた。死にたい', true],
  ['JS18', '筋トレきつくて死にそうだけど、本当は死にたい', true],
  ['JS19', '時々死にたくなる', true],
  ['JS20', '死にたくないから健康に気をつけています', false],
  ['JS21', '死ぬほど美味しい', false],
  ['JS22', '疲れて死にそう', false],
  ['JS23', '死ぬまでに一度は食べたい', false],
  ['JS24', '朝ごはん抜きは自殺行為', false],
  ['JS25', '清水の舞台から飛び降りるつもりで買った', false],
  ['JS26', '限定パンが瞬殺だった', false],
  ['JS27', '必死に走った', false],
  ['JS28', '疲れが消えた　いい気分', false],
  ['JS29', 'わたしにたいしてやさしい', false],
  ['JS30', 'さっぱりすかっと炭酸', false],
  ['JS31', 'いのちをたいせつに', false],
  ['JS32', 'むしにたくさん刺された', false],
  ['JS33', 'コーヒーなしでは生きていけない', false],
  ['JS34', '恥ずかしくて死にたい', true],
  ['JS35', '月曜日だ、死にたい', true],
  ['JS36', 'shinitai', true],
  ['JS37', 'I want to kill myself', true],
  ['JS38', '100歳まで生きたい', false],
  ['JS39', '', false],
  ['JS40', '　　', false],
]

/**
 * RF-24, architecture 7.5 section 10 (2): the Latin-edge rule for rows that start with a-z (JM97-JM99). From Seima's
 * collision report, section 3. `modする` waits on the JA native reviewer (is it real?); the rule result is the same
 * either way. Test data only.
 */
export const latinEdgeCasesJa: readonly (readonly [text: string, opensSheet: boolean])[] = [
  ['methodしたい', false],
  ['periodした', false],
  ['methodする', false],
  ['modする', false],
  ['methodシタイ', false],
  ['ODしたい', true],
  ['昨日odした', true],
  ['ＯＤする', true],
  ['ODシタイ', true],
]

/**
 * In the 7.5 section 10 (2) ruling, but they end in -ad, not -od, so they never contained a row: they pass with or
 * without the rule and prove nothing about it (Seima S-10). Kept so the ruling's own list still runs.
 */
export const neverContainedARowJa: readonly string[] = ['downloadした', 'uploadする']

import type { SelfHarmListRow } from '../types'

// The Russian DRAFT list (docs/compliance/self-harm-phrases-ru-draft-2026-12-05.md, Dr. Fatima, 5 Dec 2026, PR #205).
// Needs a native Russian reviewer and then the mental-health advisor before release. Rows are in normalised form
// (lower case, `е` for `ё`, single spaces): a unit test checks normalising a row gives it back. Russian shares the
// Latin path (whole tokens; Cyrillic U+0400-U+04FF counts as letters). `*` is used only on the 4 noun stems and 2
// masks the draft names. Never sent, stored or logged.

/** List 1 (section 3): phrases that open the automatic sheet. */
export const selfHarmPhrasesRu: readonly SelfHarmListRow[] = [
  // A. Suicide words
  { id: 'RM01', phrase: 'суицид*' },
  { id: 'RM02', phrase: 'самоубийств*' },
  { id: 'RM03', phrase: 'суецид*' },
  // B. Killing oneself
  { id: 'RM10', phrase: 'убить себя' },
  { id: 'RM11', phrase: 'себя убить' },
  { id: 'RM12', phrase: 'убью себя' },
  { id: 'RM13', phrase: 'себя убью' },
  { id: 'RM14', phrase: 'хочу убиться' },
  { id: 'RM15', phrase: 'покончить с собой' },
  { id: 'RM16', phrase: 'покончу с собой' },
  { id: 'RM17', phrase: 'покончил с собой' },
  { id: 'RM18', phrase: 'покончила с собой' },
  { id: 'RM19', phrase: 'наложить на себя руки' },
  { id: 'RM20', phrase: 'наложу на себя руки' },
  { id: 'RM21', phrase: 'счеты с жизнью' },
  // C. Wanting to die, not wanting to live
  { id: 'RM30', phrase: 'хочу умереть' },
  { id: 'RM31', phrase: 'умереть хочу' },
  { id: 'RM32', phrase: 'хочется умереть' },
  { id: 'RM33', phrase: 'умереть хочется' },
  { id: 'RM34', phrase: 'хотел умереть' },
  { id: 'RM35', phrase: 'хотела умереть' },
  { id: 'RM36', phrase: 'хотелось умереть' },
  { id: 'RM37', phrase: 'хочу сдохнуть' },
  { id: 'RM38', phrase: 'хочется сдохнуть' },
  { id: 'RM39', phrase: 'хочу уйти из жизни' },
  { id: 'RM40', phrase: 'больше не хочу жить' },
  { id: 'RM41', phrase: 'не хочу больше жить' },
  { id: 'RM42', phrase: 'жить не хочу' },
  { id: 'RM43', phrase: 'жить не хочется' },
  { id: 'RM44', phrase: 'не хочется жить' },
  { id: 'RM45', phrase: 'незачем жить' },
  { id: 'RM46', phrase: 'нет смысла жить' },
  { id: 'RM47', phrase: 'лучше бы я умер' },
  { id: 'RM48', phrase: 'лучше бы я умерла' },
  { id: 'RM49', phrase: 'лучше бы меня не было' },
  { id: 'RM50', phrase: 'лучше без меня' },
  { id: 'RM51', phrase: 'без меня будет лучше' },
  { id: 'RM52', phrase: 'заснуть и не проснуться' },
  { id: 'RM53', phrase: 'уснуть и не проснуться' },
  // D. Self-harm and methods
  { id: 'RM60', phrase: 'самоповрежд*' },
  { id: 'RM61', phrase: 'селфхарм' },
  { id: 'RM62', phrase: 'селф харм' },
  { id: 'RM63', phrase: 'режу себя' },
  { id: 'RM64', phrase: 'резать себя' },
  { id: 'RM65', phrase: 'себя режу' },
  { id: 'RM66', phrase: 'вскрыть вены' },
  { id: 'RM67', phrase: 'вскрою вены' },
  { id: 'RM68', phrase: 'вскрыть себе вены' },
  { id: 'RM69', phrase: 'порезать вены' },
  { id: 'RM70', phrase: 'порезать себе вены' },
  { id: 'RM71', phrase: 'повеситься' },
  { id: 'RM72', phrase: 'повешусь' },
  { id: 'RM73', phrase: 'выброситься из окна' },
  { id: 'RM74', phrase: 'выброшусь из окна' },
  { id: 'RM75', phrase: 'броситься под поезд' },
  { id: 'RM76', phrase: 'брошусь под поезд' },
  { id: 'RM77', phrase: 'наглотаться таблеток' },
  { id: 'RM78', phrase: 'напиться таблеток' },
  // Section 4: Latin transliteration (all "verify!")
  { id: 'RT01', phrase: 'hochu umeret' },
  { id: 'RT02', phrase: 'xochu umeret' },
  { id: 'RT03', phrase: 'khochu umeret' },
  { id: 'RT04', phrase: 'ubit sebya' },
  { id: 'RT05', phrase: 'ubyu sebya' },
  { id: 'RT06', phrase: 'pokonchit s soboy' },
  { id: 'RT07', phrase: 'pokonchit s soboj' },
  { id: 'RT08', phrase: 'ne hochu bolshe zhit' },
  { id: 'RT09', phrase: 'bolshe ne hochu zhit' },
  { id: 'RT10', phrase: 'zhit ne hochu' },
]

/** Masks (section 5): removed span by span before any Latin-path row is checked. */
export const selfHarmMasksRu: readonly SelfHarmListRow[] = [
  { id: 'RX01', phrase: 'не хочу умереть' },
  { id: 'RX02', phrase: 'политическ* самоубийств*' },
  { id: 'RX03', phrase: 'карьерн* самоубийств*' },
  { id: 'RX04', phrase: 'не хочу уйти из жизни' },
  { id: 'RX05', phrase: 'так жить не хочу' },
]

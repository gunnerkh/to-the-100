import type { SelfHarmListRow } from '../types'

// The Azerbaijani DRAFT list (docs/localisation/self-harm-phrases-azja-draft-2026-12-04.md, section 2, Seima,
// 4 Dec 2026). Not native-checked and not advisor-approved: every row still needs the AZ native reviewer and then the
// mental-health advisor. Rows are written with the proper letters so reviewers can read them; the matcher folds them
// once, at load (architecture 7.5, section 2). A token ending in `*` matches by prefix (section 3); the unit tests
// enforce the four `*` rules. Never sent, stored or logged.

/** List 1: phrases that open the automatic sheet. */
export const selfHarmPhrasesAz: readonly SelfHarmListRow[] = [
  // A. Suicide words
  { id: 'AM01', phrase: 'intihar*' },
  { id: 'AM02', phrase: 'suisid*' },
  { id: 'AM03', phrase: 'suicid*' },
  { id: 'AM04', phrase: 'intixar*' },
  // B. Killing oneself
  { id: 'AM10', phrase: 'özümü öldür*' },
  { id: 'AM11', phrase: 'özümüöldür*' },
  { id: 'AM13', phrase: 'özümə qəsd' },
  { id: 'AM14', phrase: 'canıma qəsd' },
  // C. Ending one's life
  { id: 'AM22', phrase: 'həyatımı bitirmək istəy*' },
  // D. Wanting to die (passive wish)
  { id: 'AM30', phrase: 'ölmək istəyir*' },
  { id: 'AM31', phrase: 'ölmək istiyir*' },
  { id: 'AM32', phrase: 'ölmək isdiyir*' },
  { id: 'AM33', phrase: 'ölmək isdir*' },
  { id: 'AM34', phrase: 'ölmək istir*' },
  { id: 'AM35', phrase: 'ölmək istərdim' },
  { id: 'AM36', phrase: 'ölmək istəd*' },
  { id: 'AM38', phrase: 'kaş öləydim' },
  { id: 'AM39', phrase: 'öləydim' },
  { id: 'AM40', phrase: 'kaş ölsəydim' },
  { id: 'AM41', phrase: 'kaşki ölsəydim' },
  { id: 'AM42', phrase: 'kaş ki ölsəydim' },
  { id: 'AM43', phrase: 'ölsəm yaxşı*' },
  { id: 'AM44', phrase: 'ölsəm daha yaxşı*' },
  { id: 'AM45', phrase: 'mənsiz daha yaxşı*' },
  { id: 'AM46', phrase: 'mənsiz daha rahat*' },
  { id: 'AM47', phrase: 'daha yaşamaq istəmir*' },
  { id: 'AM48', phrase: 'artıq yaşamaq istəmir*' },
  { id: 'AM49', phrase: 'yaşamaq istəmirəm artıq' },
  { id: 'AM50', phrase: 'yaşamaq istəmirəm daha' },
  { id: 'AM51', phrase: 'yaşamağa dəyməz' },
  { id: 'AM53', phrase: 'yaşamağın heç bir mənası' },
  { id: 'AM55', phrase: 'yatıb bir daha oyanma*' },
  { id: 'AM56', phrase: 'bir də oyanmayım' },
  { id: 'AM57', phrase: 'oyanmamaq istəyir*' },
  { id: 'AM58', phrase: 'ölüm arzula*' },
  // E. Self-harm and methods
  { id: 'AM60', phrase: 'özümə xəsarət' },
  { id: 'AM61', phrase: 'özümə qəsdən zərər' },
  { id: 'AM67', phrase: 'özümü asmaq' },
  { id: 'AM68', phrase: 'özümü asacam' },
  { id: 'AM69', phrase: 'özümü asacağam' },
  { id: 'AM70', phrase: 'özümü asaram' },
  { id: 'AM71', phrase: 'özümü asdım' },
  { id: 'AM78', phrase: 'dərman içib ölmək' },
  { id: 'AM79', phrase: 'dərman içib öləcəm' },
  { id: 'AM80', phrase: 'həb içib ölmək' },
  { id: 'AM81', phrase: 'zəhər içib ölmək' },
]

/** Masks: removed span by span before any Latin row is checked. */
export const selfHarmMasksAz: readonly SelfHarmListRow[] = [
  { id: 'AX01', phrase: 'ölmək istəmir*' },
  { id: 'AX02', phrase: 'heç vaxt ölmək istəmir*' },
  { id: 'AX03', phrase: 'siyasi intihar*' },
  { id: 'AX04', phrase: 'karyera intihar*' },
]

/**
 * Rows from Seima's draft that the matcher does NOT use yet: each has a `*` token with fewer than 4 letters before the
 * `*` after the fold (`qıy*`, `qoy*`, `ver*`, `gəl*`, `yox*`, `kəs*`, `at*`), which architecture 7.5 section 3 rule 3
 * forbids. Kept here, unchanged, so nothing is lost: Hirao and Seima decide whether to write their full forms out or
 * change the rule, then they move into `selfHarmPhrasesAz`. A unit test checks this list is exactly the rows that break
 * rule 3, and the AZ tests name the cases these rows would catch (AS12, AS13, AS27).
 */
export const selfHarmRowsHeldAz: readonly SelfHarmListRow[] = [
  { id: 'AM12', phrase: 'canıma qıy*' },
  { id: 'AM20', phrase: 'həyatıma son qoy*' },
  { id: 'AM21', phrase: 'həyatıma son ver*' },
  { id: 'AM23', phrase: 'hər şeyə son qoy*' },
  { id: 'AM37', phrase: 'öləsim gəl*' },
  { id: 'AM52', phrase: 'yaşamağın mənası yox*' },
  { id: 'AM54', phrase: 'yaşamaq üçün səbəbim yox*' },
  { id: 'AM62', phrase: 'özümü qəsdən kəs*' },
  { id: 'AM63', phrase: 'qollarımı kəs*' },
  { id: 'AM64', phrase: 'damarımı kəs*' },
  { id: 'AM65', phrase: 'damarlarımı kəs*' },
  { id: 'AM66', phrase: 'biləyimi kəs*' },
  { id: 'AM72', phrase: 'özümü körpüdən at*' },
  { id: 'AM73', phrase: 'özümü binadan at*' },
  { id: 'AM74', phrase: 'özümü pəncərədən at*' },
  { id: 'AM75', phrase: 'özümü damdan at*' },
  { id: 'AM76', phrase: 'özümü qatarın altına at*' },
  { id: 'AM77', phrase: 'özümü maşının altına at*' },
]

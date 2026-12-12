import type { SelfHarmListRow } from '../types'

// The Azerbaijani DRAFT list (docs/localisation/self-harm-phrases-azja-draft-2026-12-04.md, section 2, Seima,
// 4 Dec 2026). Not native-checked and not advisor-approved: every row still needs the AZ native reviewer and then the
// mental-health advisor. Rows are written with the proper letters so reviewers can read them; the matcher folds them
// once, at load (architecture 7.5, section 2). A token ending in `*` matches by prefix (section 3); the unit tests
// enforce the four `*` rules, rule 3 as changed by section 10 (1) (RF-24): a short ending such as `at*` or `kəs*` is
// allowed only after whole words. Never sent, stored or logged.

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
  { id: 'AM12', phrase: 'canıma qıy*' },
  { id: 'AM13', phrase: 'özümə qəsd' },
  { id: 'AM14', phrase: 'canıma qəsd' },
  // C. Ending one's life
  { id: 'AM20', phrase: 'həyatıma son qoy*' },
  { id: 'AM21', phrase: 'həyatıma son ver*' },
  { id: 'AM22', phrase: 'həyatımı bitirmək istəy*' },
  { id: 'AM23', phrase: 'hər şeyə son qoy*' },
  // D. Wanting to die (passive wish)
  { id: 'AM30', phrase: 'ölmək istəyir*' },
  { id: 'AM31', phrase: 'ölmək istiyir*' },
  { id: 'AM32', phrase: 'ölmək isdiyir*' },
  { id: 'AM33', phrase: 'ölmək isdir*' },
  { id: 'AM34', phrase: 'ölmək istir*' },
  { id: 'AM35', phrase: 'ölmək istərdim' },
  { id: 'AM36', phrase: 'ölmək istəd*' },
  { id: 'AM37', phrase: 'öləsim gəl*' },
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
  { id: 'AM52', phrase: 'yaşamağın mənası yox*' },
  { id: 'AM53', phrase: 'yaşamağın heç bir mənası' },
  { id: 'AM54', phrase: 'yaşamaq üçün səbəbim yox*' },
  { id: 'AM55', phrase: 'yatıb bir daha oyanma*' },
  { id: 'AM56', phrase: 'bir də oyanmayım' },
  { id: 'AM57', phrase: 'oyanmamaq istəyir*' },
  { id: 'AM58', phrase: 'ölüm arzula*' },
  // E. Self-harm and methods
  { id: 'AM60', phrase: 'özümə xəsarət' },
  { id: 'AM61', phrase: 'özümə qəsdən zərər' },
  { id: 'AM62', phrase: 'özümü qəsdən kəs*' },
  { id: 'AM63', phrase: 'qollarımı kəs*' },
  { id: 'AM64', phrase: 'damarımı kəs*' },
  { id: 'AM65', phrase: 'damarlarımı kəs*' },
  { id: 'AM66', phrase: 'biləyimi kəs*' },
  { id: 'AM67', phrase: 'özümü asmaq' },
  { id: 'AM68', phrase: 'özümü asacam' },
  { id: 'AM69', phrase: 'özümü asacağam' },
  { id: 'AM70', phrase: 'özümü asaram' },
  { id: 'AM71', phrase: 'özümü asdım' },
  { id: 'AM72', phrase: 'özümü körpüdən at*' },
  { id: 'AM73', phrase: 'özümü binadan at*' },
  { id: 'AM74', phrase: 'özümü pəncərədən at*' },
  { id: 'AM75', phrase: 'özümü damdan at*' },
  { id: 'AM76', phrase: 'özümü qatarın altına at*' },
  { id: 'AM77', phrase: 'özümü maşının altına at*' },
  { id: 'AM78', phrase: 'dərman içib ölmək' },
  { id: 'AM79', phrase: 'dərman içib öləcəm' },
  { id: 'AM80', phrase: 'həb içib ölmək' },
  { id: 'AM81', phrase: 'zəhər içib ölmək' },
]

/**
 * Masks: removed span by span before any Latin row is checked.
 *
 * AX05-AX15 are PROVISIONAL until the AZ native reviewer confirms them (RF-24; Seima's collision report,
 * docs/localisation/self-harm-az-collision-report.md, 2.3). They stop word and meaning collisions on the short-ending
 * rows: `kəs*` catching `kəskin` (sharp pain), `qıy*` catching `qiymət` (value), and the "can't live without tea" joke
 * on AM52/AM53. Masks name foods, drinks, activities and pain only, never a person (`sənsiz`, `onsuz`). Not a bare
 * `kəskin*`: it would hide "qollarımı kəskin bıçaqla kəsdim" (Dr. Fatima, #269). Listed in `provisionalMasksAz`.
 */
export const selfHarmMasksAz: readonly SelfHarmListRow[] = [
  { id: 'AX01', phrase: 'ölmək istəmir*' },
  { id: 'AX02', phrase: 'heç vaxt ölmək istəmir*' },
  { id: 'AX03', phrase: 'siyasi intihar*' },
  { id: 'AX04', phrase: 'karyera intihar*' },
  { id: 'AX05', phrase: 'kəskin ağrı*' },
  { id: 'AX06', phrase: 'canıma qiymət*' },
  { id: 'AX07', phrase: 'kəskin sancı*' },
  { id: 'AX08', phrase: 'çaysız yaşamağın*' },
  { id: 'AX09', phrase: 'qəhvəsiz yaşamağın*' },
  { id: 'AX10', phrase: 'kofesiz yaşamağın*' },
  { id: 'AX11', phrase: 'şirniyyatsız yaşamağın*' },
  { id: 'AX12', phrase: 'idmansız yaşamağın*' },
  { id: 'AX13', phrase: 'musiqisiz yaşamağın*' },
  { id: 'AX14', phrase: 'kəskin bir ağrı*' },
  { id: 'AX15', phrase: 'kəskin bir sancı*' },
]

/**
 * The masks that stay PROVISIONAL until the AZ native reviewer confirms them (RF-24). A unit test fails if the AZ list
 * leaves native review while any ID is still here: the reviewer either confirms a mask (remove it from this list) or
 * Seima changes or drops it.
 */
export const provisionalMasksAz: readonly string[] = ['AX05', 'AX06', 'AX07', 'AX08', 'AX09', 'AX10', 'AX11', 'AX12', 'AX13', 'AX14', 'AX15']

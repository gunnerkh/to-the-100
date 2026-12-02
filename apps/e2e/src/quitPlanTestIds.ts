// Quit plan flows (decision 59: vapers too; decision 61: the plan ends quietly at the first anniversary; decision 62:
// no buddy prompt). Written before the screen: the quit-plan screen comes after app lock and Export (decision 60).
// quitPlanFlows.test.ts checks these against Halimat's spec (docs/design/quit-plan.md 10), the flows, core-i18n and
// apps/mobile/src. Plan: docs/qa/quit-plan-test-plan.md.

/**
 * IDs the quit-plan flows select that the app does not set yet, with what each waits for. quitPlanFlows.test.ts fails
 * when one appears in apps/mobile/src, so each entry goes in the change that adds it (Sulaman's quit-plan PR).
 */
export const quitPlanIdsAwaitingApp: Readonly<Record<string, string>> = Object.fromEntries(
  [
    'area.detail.nextStep.openQuit',
    'quit.screen',
    'quit.screen.back',
    'quit.screen.changeDate',
    'quit.screen.freeDays',
    'quit.screen.hero',
    'quit.screen.how',
    'quit.screen.phase.ahead',
    'quit.screen.phase.dayN',
    'quit.screen.phase.dayOne',
    'quit.screen.stop',
    'quit.screen.support',
    'quit.setup',
    'quit.setup.chooseFirst',
    'quit.setup.confirm',
    'quit.setup.current',
    'quit.setup.mode.change',
    'quit.setup.option.today',
    'quit.setup.option.tomorrow',
    'quit.setup.pointsNote',
    'quit.setup.pointsRestart',
    'quit.setup.restartNote',
    'quit.setup.title',
    'quit.stop',
    'quit.stop.answer.yes',
    'quit.stop.confirm',
    'quit.stop.keep',
    'quit.toast',
  ].map((testId) => [testId, 'the quit-plan screen (quit-plan.md 10)']),
)

/**
 * Development-only links the quit-plan flows open that the app doesn't have yet. Ask for Sulaman (quit-plan test plan
 * finding QF1):
 *   tothe100://debug/seed-quit-plan?tobacco=…&quitDate=YYYY-MM-DD&today=YYYY-MM-DD&slips=…&yes=…
 *     writes the onboarding tobacco answer (`vape`: vape only; `cigarettes`; `vapeAndCigarettes`; `heatedTobacco`:
 *     vape and heated tobacco), score consent on, an `active` plan with that quit date, and check-in Smoke-free answers
 *     ("I slipped" on `slips`, "Yes" on `yes`, each a comma list of check-in days before `today`); moves the dev clock
 *     to the check-in day `today` keeping the time of day (devClock.ts, as the reviewDay seed); recalculates; Home.
 *   tothe100://debug/seed-quit-plan?today=YYYY-MM-DD
 *     moves the dev clock only and keeps the data, so the anniversary finish (decision 61) is checked the way the app
 *     really meets it: on the next read of the plan after a restart.
 * Gated like the seed link (`__DEV__` and EXPO_PUBLIC_E2E_SEED=1, otherwise Home); a release build never reads it.
 */
export const quitPlanDebugLinksAwaitingApp: Readonly<Record<string, string>> = {
  'seed-quit-plan': 'seed for quit-plan phases, vaper points and the anniversary (finding QF1)',
}

/** Values and parameters of the seed-quit-plan link (see above). */
export const seedQuitPlanTobacco = ['vape', 'cigarettes', 'vapeAndCigarettes', 'heatedTobacco'] as const
export const seedQuitPlanParams = ['tobacco', 'quitDate', 'today', 'slips', 'yes'] as const

/**
 * Dr. Fatima's ruling tests 13-18 (vape quit-plan ruling, section 3 table) as the flows check them on area detail.
 * `points` is the Smoke-free points the screen must show; null means the points lines are hidden (smoker rules, K5).
 * quitPlanFlows.test.ts checks each row is in the ruling and that quitplan-vaper-scores.yaml asserts it.
 */
export const rulingScoreCases = [
  { test: 13, flowCase: 'QV13', situation: 'Vape only, quit date tomorrow', points: 3 },
  { test: 14, flowCase: 'QV14', situation: 'Vape only, quit date 2 Dec; check-in day 3 Dec (04:00), no slips', points: 6 },
  { test: 15, flowCase: 'QV15', situation: 'Vape only, quit date passed 10 days ago, slips on 3 of the last 7 days', points: 3 },
  { test: 16, flowCase: 'QV16', situation: 'Vape only, quit date 2 years ago, no recent slips', points: 9 },
  { test: 17, flowCase: 'QV17', situation: 'Vape and cigarettes, quit date tomorrow', points: null },
  { test: 18, flowCase: 'QV18', situation: 'Vape only, slip on the quit date and 2 more in the window', points: 6 },
] as const

/**
 * "Smoke-free days" wording a vaper must never see (ruling 4 "Accuracy"; glossary G54 vs G107/G108; pillar-detail 22c).
 * The area name stays for everyone ("Smoke-free", AZ "Tütünsüz", JA 「たばこなし」, G11), so the bare area word never
 * matches. AZ and JA patterns from Seima (round 22): AZ also has the older "tüstüsüz günlər" in
 * `weeklyReview.week.smokeFreeDays` (her S3, not a vaper string). The vaper stop question 「電子たばこもたばこも吸わずに」
 * asks about both on purpose (ruling 6 item 1f) and is not matched.
 */
export const smokerDayWording: Readonly<Record<'en' | 'az' | 'ja', readonly RegExp[]>> = {
  en: [/smoke-free days?\b/i, /smoke-free (today|yesterday)\?/i],
  az: [/tütünsüz (gün|keçən)/i, /tüstüsüz gün/i, /Bu günü tütünsüz|Dünəni tütünsüz/i],
  ja: [/(?<!電子)たばこを吸わ(なかった|ない)日/, /禁煙日数/, /(?<!電子)たばこを吸わずに過ごせましたか/],
}

/** Wording that marks a string as the smoker version (heated tobacco is tobacco, so it is never in a vaper string). */
export const heatedTobaccoWording: readonly RegExp[] = [/加熱式たばこ/, /heated tobacco/i]

/**
 * Decision 61 and ruling 7.1 row 4: nothing may announce the finish. Checked over every quit-plan string in all
 * three languages (the flows check the screen in English).
 */
export const anniversaryMessageWording: readonly RegExp[] = [
  /congratulat/i,
  /well done/i,
  /milestone/i,
  /anniversary/i,
  /one year/i,
  /təbrik/i,
  /おめでとう/,
  /記念日/,
]

/** Decision 62 and ruling 7.2: no prompt to tell, share with or invite anyone, in any language. */
export const buddyPromptWording: readonly RegExp[] = [
  /\bbudd(y|ies)\b/i,
  /\bshare\b/i,
  /\binvite\b/i,
  /\btell a\b/i,
  /sağlamlıq yoldaşı/i,
  /dəvət/i,
  /paylaş/i,
  /仲間/,
  /共有/,
  /招待/,
]

/**
 * The first anniversary of a quit date as a check-in day (decision 61; ruling 7.1 row 1; quit-plan 6.3): the same day
 * and month one year later, and 1 March for a 29 February quit date. A date, never "day 365 + 1". The test oracle for
 * the flows; the app's own maths is `yearsSinceQuit` in core-scoring (Hirao).
 */
export const firstAnniversary = (quitDate: string): string => {
  const [year = 0, month = 0, day = 0] = quitDate.split('-').map(Number)
  const next = new Date(Date.UTC(year + 1, month - 1, day))
  // 29 Feb + 1 year rolls to 1 Mar in Date.UTC, which is the rule; any other day stays as it is.
  return next.toISOString().slice(0, 10)
}

/** Retired by decision 62 (string inventory row 336): must not exist in any translation file. */
export const retiredQuitPlanKeys = ['quitPlan.screen.tellBuddy'] as const

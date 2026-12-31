// Test IDs for F8, area detail and How your score works (docs/design/pillar-detail.md section 19). Written before the
// screens; F8 is on main now and areaFlows.test.ts checks every ID the flows select against section 19 and against
// apps/mobile/src (RF-41). Only IDs that a flow uses are listed; the rest follow section 19.

/** The 11 areas (`PillarId` in @tothe100/core-scoring), in Home order. */
export const areaPillarIds = [
  'activity',
  'fitness',
  'sleep',
  'body',
  'food',
  'smokeFree',
  'alcohol',
  'mood',
  'familyFriends',
  'purpose',
  'healthNumbers',
] as const

const perArea = (prefix: string): string[] => areaPillarIds.map((pillarId) => `${prefix}.${pillarId}`)

/** Area detail, its sheets and Why this matters (first segment `area`). */
export const areaDetailTestIds: readonly string[] = [
  'area.back',
  ...perArea('area.detail.pillar'),
  'area.detail.title',
  'area.detail.level',
  // One state marker on the state's container.
  'area.detail.state.scoreOff',
  'area.detail.state.quitPlan',
  'area.detail.state.notAdded',
  'area.detail.state.building',
  'area.detail.state.partial',
  'area.detail.state.full',
  'area.detail.needHelp',
  // The Smoke-free quit-mode points line, whichever text shows (pillar-detail 11 and 19; used by the quit-plan flows).
  'area.detail.pointsFromQuit',
  // Next step card and its one action.
  'area.detail.nextStep',
  'area.detail.nextStep.addNow',
  'area.detail.nextStep.addReading',
  'area.detail.nextStep.allPoints',
  'area.detail.nextStep.checkSettings',
  'area.detail.nextStep.connectHealth',
  'area.detail.nextStep.isFocus',
  'area.detail.nextStep.makeFocus',
  'area.detail.nextStep.openQuit',
  'area.detail.nextStep.seeFocus',
  'area.detail.nextStep.startCheckIn',
  'area.detail.nextStep.startQuit',
  'area.detail.nextStep.turnOn',
  // What counts, Your data, Points.
  'area.detail.part.duration',
  'area.detail.part.pattern',
  'area.detail.part.tobaccoStatus',
  'area.detail.data',
  'area.detail.data.row3',
  'area.detail.points.part.duration',
  'area.detail.points.part.purpose',
  'area.detail.points.part.tobaccoStatus',
  'area.detail.weight',
  'area.detail.source',
  'area.detail.latest',
  'area.detail.howScoreWorks',
  'area.detail.reading.cholesterol',
  // Change focus sheet.
  'area.changeFocus',
  'area.changeFocus.confirm',
  'area.changeFocus.keep',
]

/** How your score works (first segment `scoreInfo`). */
export const scoreInfoTestIds: readonly string[] = [
  'scoreInfo.screen',
  'scoreInfo.back',
  'scoreInfo.screen.title',
  'scoreInfo.screen.measured',
  'scoreInfo.turnOn',
  'scoreInfo.section.whatItIsnt',
  'scoreInfo.section.addsUp',
  'scoreInfo.section.levels',
  'scoreInfo.section.evidence',
  'scoreInfo.section.whatChanged',
  'scoreInfo.group.physical',
  'scoreInfo.group.dailyHabits',
  'scoreInfo.group.mindPeople',
  'scoreInfo.group.healthNumbers',
  ...perArea('scoreInfo.area'),
  'scoreInfo.screen.version',
  'scoreInfo.screen.footer',
  // K4: never shown in v1; flows only assert that it is not there.
  'scoreInfo.screen.methodLink',
]

/**
 * Elements outside the two screens that F8 adds (Me row, shared toast) or that are not built yet (the quit plan screen,
 * `quit.screen` in docs/design/quit-plan.md 10; it replaced the sketch's `quit.plan`).
 */
export const areaEntryTestIds: readonly string[] = ['tabs.me.howScoreWorks', 'home.toast.focusSaved', 'quit.screen']

export const proposedAreaFlowTestIds: readonly string[] = [...areaDetailTestIds, ...scoreInfoTestIds, ...areaEntryTestIds]

/**
 * Areas to add: the list and the entry screens (docs/design/home-and-pillars.md A7), the IDs the flows use. `.save`,
 * `.field`, `.back`, `.whyWeAsk` and `.answer.<value>` are the same on every entry screen.
 */
export const areasToAddTestIds: readonly string[] = [
  'area.add.back',
  'area.add.measured',
  'area.add.row.alcohol',
  'area.add.row.alcohol.button',
  'area.add.row.body',
  'area.add.row.body.button',
  'area.add.row.closePeople.button',
  'area.add.fillingIn.alcohol',
  'area.add.fillingIn.food',
  'area.add.strength',
  'area.add.height',
  'area.add.weight',
  'area.add.waist',
  'area.add.alcohol',
  'area.add.alcoholCaution',
  'area.add.whyWeAsk',
  'area.add.answer.yes',
  'area.add.answer.noOrRarely',
  // Our three questions under "Yes" (docs/design/alcohol-questions.md 3): the row and its page.
  ...['Days', 'Usual', 'Most'].flatMap((question) => ['', '.screen'].map((part) => `area.add.alcohol${question}${part}`)),
  'area.add.alcoholUsual.clear',
  'area.add.field',
  'area.add.save',
]

/**
 * Section 19 IDs the app does not set yet, with why. The flows only assert them as NOT visible (areaFlows.test.ts
 * checks that), so the flows can run today; a positive check waits until the element exists. areaFlows.test.ts fails
 * once one appears in apps/mobile/src, so each entry goes in the change that adds it.
 */
export const areaIdsAwaitingApp: Readonly<Record<string, string>> = {
  'area.detail.latest': 'the "Latest data" line on area detail (pillar-detail 19) is not built',
  'scoreInfo.screen.methodLink': 'K4: no "Full method and sources" link in v1, by design; asserted absent',
}

/**
 * Copy the flows assert where a ruling fixed the exact English (pillar-detail 11, 14; Dr. Fatima's #94 replaced
 * both K5 lines on 1 Dec 2026). Flows quote these as regular expressions; areaFlows.test.ts keeps them identical.
 */
export const areaRulingCopy = {
  /**
   * `scoreInfo.smokeFreeQuit`, the K5 co-sign condition, #94 wording, plus the 3-of-7 sentence that is the condition
   * for `pillar.smokeFree.pointsPaused` (vape quit-plan ruling 6, item 1a; placed as the last sentence by Halimat,
   * pillar-detail 14.3, round 22). Unit tests find it by `scoreInfo.screen.smokeFreeQuit`; Maestro reads it inside
   * `scoreInfo.area.smokeFree` (one accessibility element on iOS).
   */
  smokeFreeQuitMethod:
    'For people who smoke, this area counts 0 points until the day after their quit date. From then it gives part of the points, with more after 1, 5 and 15 years. If smoking is reported on 3 or more of the last 7 days, it counts 0 again until that changes.',
  /** `pillar.smokeFree.pointsFromQuit`, #94 wording. */
  smokeFreePointsFromQuit: 'Points start the day after your quit date and rise over the years after.',
  /** `scoreInfo.whatItIsnt`, F2. */
  whatItIsnt:
    "It's a habits score, not a medical test. It doesn't diagnose anything or predict how long you'll live. Talk to your doctor if you have questions about your health.",
} as const

/** Wording that a ruling retired: no flow may expect it on screen. */
export const retiredAreaCopy = ['points rise each year', 'rise each year after', 'Research: Good'] as const

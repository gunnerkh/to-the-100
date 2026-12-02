// PROPOSED test IDs for the daily check-in (docs/design/daily-check-in.md), written before the screens exist.
// Sulaman is building the check-in with IDs `checkIn.<card>.<element>`; the flows tagged `checkIn` + `pending`
// use only the IDs below. When his screens land: compare this list with his IDs, rename here and in the flows in
// one change (checkInFlows.test.ts keeps both in step), run the flows, then remove `pending`.
// Only IDs that a flow uses are listed; the rest follow the same pattern (checkIn.mood.answer.1,
// checkIn.sleep.answer.change, checkIn.food.option.fish, ...).
//
// Element names follow docs/qa/e2e.md section 3: `answer.<value>` for one answer of a single question,
// `option.<value>` for multi-select chips, steppers have `.increase`, `.decrease`, `.value`.

/** The check-in sheet itself (cards A-E in the order of the design spec). */
export const checkInTestIds = [
  // Sheet and sticky footer
  'checkIn.sheet',
  'checkIn.sheet.close',
  'checkIn.footer.done',
  'checkIn.footer.answeredCount',
  // Card A: sleep confirm, only when no sleep data arrived
  'checkIn.sleep',
  'checkIn.sleep.answer.yes',
  // Card B: mood, always. Faces 1 (very low) to 5 (very happy; face 1 is not used by a flow yet); "Need help?" is always on the card
  'checkIn.mood',
  'checkIn.mood.answer.2',
  'checkIn.mood.answer.3',
  'checkIn.mood.answer.4',
  'checkIn.mood.answer.5',
  'checkIn.mood.needHelp',
  // Card C: drinks, drinkers only. "3 or more" opens a stepper
  'checkIn.drinks',
  'checkIn.drinks.answer.none',
  'checkIn.drinks.answer.1',
  'checkIn.drinks.answer.2',
  'checkIn.drinks.answer.3plus',
  'checkIn.drinks.count.increase',
  'checkIn.drinks.count.value',
  // Card D: food, always. Question 1 chips; question 2 "Any of these today?" Yes / No
  'checkIn.food',
  'checkIn.food.option.vegetables',
  'checkIn.food.option.noneOfThese',
  'checkIn.food.limit.answer.yes',
  'checkIn.food.limit.answer.no',
  'checkIn.food.limit.option.sweets',
  'checkIn.food.snapOrSay',
  // Card E: smoke-free, quit mode only
  'checkIn.smokeFree',
  'checkIn.smokeFree.answer.yes',
  'checkIn.smokeFree.answer.slipped',
  'checkIn.smokeFree.slipMessage',
] as const

/** Home and quit plan elements the check-in flows need to get in and out (also not built yet). */
export const checkInEntryTestIds = [
  'home.today.startCheckIn',
  'home.today.checkInRow',
  'home.today.checkInDone',
  'home.toast.checkInDone',
  // K6 (decision 47): the Smoke-free row opens area detail, whose "Start a quit plan" starts the setup
  // (subflows/start-quit-plan.yaml; the area IDs are in areaTestIds.ts). Quit IDs: docs/design/quit-plan.md 10.
  'home.area.smokeFree',
  'quit.setup',
  'quit.setup.option.today',
  'quit.setup.confirm',
] as const

export const proposedCheckInFlowTestIds: readonly string[] = [...checkInTestIds, ...checkInEntryTestIds]

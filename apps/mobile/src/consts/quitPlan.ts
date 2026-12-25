// Quit plan (docs/design/quit-plan.md). Config values, not constants in the screens.

// "Another day" lists today + 2 … today + this many check-in days (3.1, config `quitPlan.maxDaysAhead`).
export const quitPlanMaxDaysAhead = 14

// The plan screen's big line is capped so "Day 120" never breaks inside a word at 200% text (8): 55 pt for the day,
// about 44 for the date.
export const quitPlanHeroMaxFontScales = { day: 1.25, date: 1.5 } as const

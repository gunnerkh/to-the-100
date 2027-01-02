/**
 * Recorded workouts in the score: active minutes and strength days (2a). Off for everybody: the app then reads no workouts
 * and every score is as without them. This is the only switch (`createAppOnboardingServices` reads it).
 *
 * Before it is turned on:
 * - The pull request that saves the strength days on the phone (PR 2) is merged. It loads the saved days before any past day is
 *   scored, and gives weight, waist, purpose and close people a kind of change of their own (scoreChanges.ts): only a weekly
 *   answer may open the Fitness and strength of a finished day. Until then a purpose answer together with a failed reading takes
 *   the area away from a past day for good.
 * - `scoreDaysAfterErase` (healthErase.ts) is 33, not 29: a past score can use recorded strength from that far back, so a score
 *   that isn't sent yet must go for that long after a health erase.
 * - The save of the strength days puts the days that changed on the score-change list (scoreChanges.ts) in its own transaction,
 *   so a stop in between can't lose them.
 * - The pull request that uses the saved days leaves out the weeks that may not count before it scores them, with a test that
 *   has saved rows in such a week. The rule is `strengthWeeksFrom`, and `strengthDaysFrom` for the save (healthWorkouts.ts).
 * - The pull request that turns it on asks for the permission, adds the texts and lists the change in the release notes of the
 *   scoring config.
 */
export const areRecordedWorkoutsOn: boolean = false

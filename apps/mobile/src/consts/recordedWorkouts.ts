/**
 * Recorded workouts in the score: active minutes and strength days (2a). Off for everybody: the app then reads no workouts
 * and every score is as without them. This is the only switch (`createAppOnboardingServices` reads it).
 *
 * Before it is turned on:
 * - The pull request that saves the strength days on the phone (PR 2) is merged. It loads the saved days before any past day is
 *   scored, and gives weight, waist, purpose and close people a kind of change of their own (scoreChanges.ts): only a weekly
 *   answer may open the Fitness and strength of a finished day. Until then a purpose answer together with a failed reading takes
 *   the area away from a past day for good.
 * - The pull request that turns it on asks for the permission, adds the texts and lists the change in the release notes of the
 *   scoring config.
 */
export const areRecordedWorkoutsOn: boolean = false

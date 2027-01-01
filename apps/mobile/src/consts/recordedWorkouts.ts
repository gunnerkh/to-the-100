/**
 * Recorded workouts in the score: active minutes and strength days (2a). Off for everybody: the app then reads no workouts
 * and every score is as without them. This is the only switch (`createAppOnboardingServices` reads it). The pull request that
 * turns it on also asks for the permission, adds the texts and lists the change in the release notes of the scoring config.
 */
export const areRecordedWorkoutsOn: boolean = false

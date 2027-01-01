/**
 * Profile's card that asks before it saves a height, birth year, sex or wheelchair use found in Apple Health or Health Connect
 * (docs/design/profile.md 10). Off for everybody: the app doesn't ask for the permission to read these yet.
 */
export const isProfileFromHealthOn: boolean = false

/** How long Profile waits for the reading when it opens. The card never appears later than that: it is then for the next time. */
export const profileFromHealthWaitMs = 1000

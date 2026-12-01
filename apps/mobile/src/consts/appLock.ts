// F15 app lock (decision 52; Hirao's F15 plan 3). The helper line "come back after 1 minute away"
// (`me.privacy.appLock.helper`) follows this constant: if it changes, the copy changes too.
export const appLockGraceSeconds = 60

// The wall clock and the monotonic clock may disagree a little (the monotonic clock can pause while the phone sleeps).
// More than this, with the wall clock showing less time away, means the phone's clock was moved back: lock.
export const appLockClockToleranceMs = 2000

// The stored value for "on" under `appLockSettingKey`; anything else, or nothing, is off.
export const appLockOnValue = 'on'

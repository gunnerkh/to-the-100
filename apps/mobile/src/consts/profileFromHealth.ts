/**
 * Profile's card that asks before it saves a height, birth year, sex or wheelchair use found in Apple Health or Health Connect
 * (docs/design/profile.md 10). Off for everybody: the app doesn't ask for the permission to read these yet. This is the only
 * switch (`createAppOnboardingServices` reads it).
 *
 * Before it is turned on:
 * - The app asks for the permissions: on an iPhone for all four, on Android only for height. Health Connect has no others.
 * - The new types don't decide whether the health app is "connected", on Android either. `getPermissionStatus` in
 *   healthKitAdapter.ts asks the status of the whole request, so adding them there can make people who are connected look as if
 *   they aren't.
 * - Each detail is read on its own. On an iPhone they are read together (`readProfileDetails`, `Promise.all`), so one that fails
 *   hides all four.
 * - Decided: on Android only a height from the last 30 days is found (`readProfileDetails` in healthConnectAdapter.ts). Accept
 *   that, or ask for older data.
 * - Texts, all together: the iPhone permission text, Health Connect rows 10, 22 and 50, the app texts of 27 December (3.1), the
 *   line for people who are already connected, the privacy policy and the data list.
 * - In the release check: the native review of batch 41, and counsel on leaving the marks out of the export.
 * - The founder has seen the real screen.
 */
export const isProfileFromHealthOn: boolean = false

/** How long Profile waits for the reading when it opens. The card never appears later than that: it is then for the next time. */
export const profileFromHealthWaitMs = 1000

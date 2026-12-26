// Test IDs of Me → Notifications (docs/design/notifications.md NT7 7, and what the app adds to it). First segment `me`.

/**
 * On the screen or in Me today. Not listed: `.picker.decrease`, `.picker.increase` and `.picker.value` in the two time windows.
 * They have 6 segments and the convention allows 5 (testIds.ts), so the flow finds those by their words.
 */
export const reminderTestIds: readonly string[] = [
  'tabs.me.notifications',
  'me.notifications',
  'me.notifications.back',
  'me.notifications.title',
  'me.notifications.saveError',
  'me.notifications.state.allowed',
  'me.notifications.state.blocked',
  'me.notifications.state.canAsk',
  'me.notifications.blockedTitle',
  'me.notifications.openSettings',
  'me.notifications.turnOn',
  'me.notifications.checkIn.switch',
  'me.notifications.checkIn.time',
  'me.notifications.checkIn.time.window',
  'me.notifications.checkIn.time.picker',
  'me.notifications.checkIn.time.morning',
  'me.notifications.checkIn.time.evening',
  'me.notifications.checkIn.time.done',
  'me.notifications.checkIn.time.saveError',
  'me.notifications.review.switch',
  'me.notifications.review.time',
  'me.notifications.review.timeHelper',
  'me.notifications.review.time.window',
  'me.notifications.review.time.picker',
  'me.notifications.review.time.done',
  'me.notifications.review.time.saveError',
  'me.notifications.review.day',
  'me.notifications.review.scoreOff',
  'me.notifications.review.scorePaused',
  'me.notifications.quietHours',
  'me.notifications.details',
]

/** In the code, but on no screen before the review day can be stored (RF-210 R3). Flows may only check they are absent. */
export const reviewDayChoiceTestIds: readonly string[] = [
  'me.notifications.review.day.options',
  'me.notifications.review.day.saturday',
  'me.notifications.review.day.sunday',
  'me.notifications.review.day.monday',
  'me.notifications.review.day.saveError',
  'me.notifications.review.nextOn',
]

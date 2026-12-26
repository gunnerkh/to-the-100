import type { reminderBodyKeys, reminderKinds, reviewWeekdays } from './consts/reminders'

/** A local calendar day, `YYYY-MM-DD`, in the phone's time zone. */
export type LocalDay = string

/** A local wall-clock time, `HH:MM` (24-hour). */
export type LocalTime = string

/** The user-set reminders. Proactive nudges (one a day at most) are not in this package yet. */
export type ReminderKind = (typeof reminderKinds)[number]

/** The weekly review day the user can choose (weekly review, "Review day"): Saturday, Sunday or Monday. */
export type ReviewWeekday = (typeof reviewWeekdays)[number]

/**
 * An i18n key for the notification text. The text is always neutral (notifications.md): no health data, no
 * numbers, no names. The app turns the key into text in the user's language when it schedules.
 */
export type ReminderBodyKey = (typeof reminderBodyKeys)[ReminderKind]

/** One local notification, at a local day and time. Its id is stable for a kind and day, so scheduling it again replaces it. */
export type ReminderRequest = {
  /** `checkIn:2026-12-05`, `weeklyReview:2026-12-06`. Carries no data about the user. */
  id: string
  kind: ReminderKind
  day: LocalDay
  time: LocalTime
  bodyKey: ReminderBodyKey
}

/** What the user set. `null` means that reminder is off. */
export type ReminderSettings = {
  /** The daily check-in time; any time of day, quiet hours do not apply to it. */
  checkIn: { time: LocalTime } | null
  /**
   * The weekly review reminder. Pass `null` when the user has turned it off **or the score consent is off** (weekly
   * review, "Score consent off": no review, no reminder). `time` defaults to 18:00.
   */
  weeklyReview: { weekday: ReviewWeekday; time?: LocalTime; changed?: ReviewDayChange } | null
}

/** A new review day that starts later: `weekday` counts from `from` on, `before` until then. */
export type ReviewDayChange = { from: LocalDay; before: ReviewWeekday }

/** What the planner needs to know about today and what is already done. */
export type ReminderState = {
  today: LocalDay
  /** The local time now; reminders at or before it today are not scheduled. */
  now: LocalTime
  /** Check-in days (`checkIn.dayStartsAt` rule) already done: no reminder for them. */
  checkInDoneDays: readonly LocalDay[]
  /** Review days whose review is saved: no reminder for them. */
  reviewDoneDays: readonly LocalDay[]
  /** Onboarding day 1, or `null` before onboarding is done: then nothing is planned (NT1). No review reminder on day 1 or 2. */
  onboardingDay: LocalDay | null
}

export type ReminderPlanOptions = {
  /** Days planned ahead, today included. Default `reminderHorizonDays`. */
  horizonDays?: number
  /** When a check-in day starts (scoring config `checkIn.dayStartsAt`). Default `04:00`. */
  dayStartsAt?: LocalTime
}

/**
 * What the app supplies: the phone's local notifications (expo-notifications in `apps/mobile`). Local only, nothing
 * goes through a server.
 */
export type LocalNotifier = {
  /** Schedules the request at its local day and time. A request with the id of a waiting one replaces it. */
  schedule: (request: ReminderRequest) => Promise<void>
  /** Cancels a waiting notification; an unknown id is not an error. */
  cancel: (id: string) => Promise<void>
  /** Cancels every notification this app has scheduled (sign-out and wipe). */
  cancelAll: () => Promise<void>
}

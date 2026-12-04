import { planReminders, reminderIdsInHorizon } from './planReminders'
import type { LocalNotifier, ReminderPlanOptions, ReminderRequest, ReminderSettings, ReminderState } from './types'

/**
 * Brings the phone's waiting reminders in line with the plan: cancels the ids over the horizon that are not planned
 * (reminder turned off, day done, review saved, time or review day changed), then schedules the planned ones (same id
 * replaces). The app calls it on start, when the app comes to the foreground, after a check-in or review is saved,
 * after a settings change, and when the time zone changes. Returns what was scheduled.
 */
export const syncReminders = async (
  notifier: LocalNotifier,
  settings: ReminderSettings,
  state: ReminderState,
  options: ReminderPlanOptions = {},
): Promise<ReminderRequest[]> => {
  const plan = planReminders(settings, state, options)
  const planned = new Set(plan.map((reminder) => reminder.id))
  for (const id of reminderIdsInHorizon(state.today, options)) {
    if (!planned.has(id)) await notifier.cancel(id)
  }
  for (const reminder of plan) await notifier.schedule(reminder)
  return plan
}

/**
 * Cancels every scheduled notification. Part of the sign-out wipe and the account-deletion wipe (architecture 5.3.3
 * step "cancel scheduled local notifications"); safe to run again when a wipe is finished at start.
 */
export const cancelAllReminders = async (notifier: LocalNotifier): Promise<void> => {
  await notifier.cancelAll()
}

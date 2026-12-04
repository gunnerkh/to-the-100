import type { LocalNotifier, ReminderRequest } from './types'

export type MemoryNotifier = LocalNotifier & {
  /** Waiting notifications, oldest day and time first. */
  waiting: () => ReminderRequest[]
}

/** In-memory `LocalNotifier`: the reference implementation of the contract, for tests here and in the app. */
export const createMemoryNotifier = (): MemoryNotifier => {
  const scheduled = new Map<string, ReminderRequest>()
  return {
    schedule: async (request) => {
      scheduled.set(request.id, request)
    },
    cancel: async (id) => {
      scheduled.delete(id)
    },
    cancelAll: async () => {
      scheduled.clear()
    },
    waiting: () => [...scheduled.values()].sort((a, b) => a.day.localeCompare(b.day) || a.time.localeCompare(b.time)),
  }
}

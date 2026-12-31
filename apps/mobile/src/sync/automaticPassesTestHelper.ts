import type { AppSync } from './appSync'

/**
 * The app's own passes, which a test can switch off so that every pass is one it started with `syncNow`. Not `sync.stop()`:
 * that is final, and nothing is sent after it (RF-270).
 */
export const createAutomaticPasses = () => {
  let isOn = true
  return {
    timers: {
      setTimeout: (callback: () => void, milliseconds: number) =>
        setTimeout(() => {
          if (isOn) callback()
        }, milliseconds),
      clearTimeout: (handle: ReturnType<typeof setTimeout>) => clearTimeout(handle),
    },
    switchOff: ({ scheduler }: Pick<AppSync, 'scheduler'>) => {
      isOn = false
      scheduler.request = () => undefined
    },
  }
}

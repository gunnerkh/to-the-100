import { isDebugSeedEnabled, type SeedFlags } from './debugSeed'

// Development-only clock offset for the seed link (debugSeed.ts, scenario `reviewDay`; docs/qa/e2e.md, "Weekly
// review flows"). The weekly review runs only on the user's review day (Saturday, Sunday or Monday), and the iOS
// simulator follows the Mac's clock, so the seed moves the app's "now" forward to the next review day instead.
//
// Release safety: the app's services get this clock only through `withDevClock`, which returns them untouched
// unless the seed is enabled (`__DEV__` and EXPO_PUBLIC_E2E_SEED=1). A release build never reads or writes the
// offset (apps/mobile/release/releaseSafety.test.ts).

// Where the offset is kept between launches (a flow restarts the app after "Save my week"). Cleared with the app's
// data, so a fresh install starts with the real clock.
export type DevClockStorage = {
  read: () => string | null
  write: (value: string | null) => void
}

export type DevClock = {
  // The app's "now": the real time plus the offset.
  now: () => Date
  realNow: () => Date
  offsetMs: () => number
  // 0 removes the offset.
  setOffsetMs: (offsetMs: number) => void
}

export type DevClockOptions = {
  storage?: DevClockStorage
  realNow?: () => Date
}

const parseOffset = (value: string | null): number => {
  if (value === null || !/^-?\d+$/.test(value)) return 0
  const offset = Number(value)
  return Number.isSafeInteger(offset) ? offset : 0
}

export const createDevClock = ({ storage, realNow = () => new Date() }: DevClockOptions = {}): DevClock => {
  // Read once, on first use: `now()` is called on every render.
  let offset: number | null = null
  const current = (): number => {
    if (offset === null) {
      try {
        offset = parseOffset(storage?.read() ?? null)
      } catch {
        offset = 0
      }
    }
    return offset
  }
  return {
    now: () => new Date(realNow().getTime() + current()),
    realNow,
    offsetMs: current,
    setOffsetMs: (next) => {
      offset = Number.isSafeInteger(next) ? next : 0
      storage?.write(offset === 0 ? null : String(offset))
    },
  }
}

/** The services with the dev clock as `now`, only in a development build bundled with the seed flag. */
export const withDevClock = <Services extends { now: () => Date }>(services: Services, flags: SeedFlags, clock: DevClock): Services =>
  isDebugSeedEnabled(flags) ? { ...services, now: clock.now } : services

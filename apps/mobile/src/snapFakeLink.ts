import type { AiPlan } from './aiExtractClient'

// Development-only link for the Maestro Snap or say flows (docs/qa/e2e.md, "Snap or say flows", ask 1):
//   tothe100://debug/snap-fake?scenario=notFound|couldNotRead|connectionLost|hang|auto
//                             &plan=plus            the one fake client becomes Plus; today's count is kept (test 6e)
//                             &counted=N            N counted reads now, today (test 6b: 30)
//                             &countedYesterday=N   N counted reads 1 ms before today's local midnight: within
//                                                   the last 24 hours but on the previous local day, the state a
//                                                   time zone change leaves behind (test 6d)
// It acts on the fake AI client the app's Snap or say services use (snapServices.ts), so it works only in a
// development build without a backend. The route (app/debug/snap-fake.tsx) is gated like the seed link (`__DEV__`
// and EXPO_PUBLIC_E2E_SEED=1). The fake client restarts empty with the app, so open the link after a restart.
//
// This module does not import the fake client (only the client chooser does; release/releaseSafety.test.ts): it
// works on any client that has these controls.

export const snapFakeScenarios = ['auto', 'notFound', 'couldNotRead', 'connectionLost', 'hang'] as const
export type SnapFakeScenario = (typeof snapFakeScenarios)[number]

// What the fake client offers the link (fakeAiExtractClient.ts).
export type FakeAiControls = {
  setScenario: (scenario: SnapFakeScenario) => void
  setPlan: (plan: AiPlan) => void
  addCountedReads: (count: number, at: Date, timeZone: string) => void
}

export const isFakeAiControls = (client: unknown): client is FakeAiControls => {
  if (typeof client !== 'object' || client === null) return false
  const candidate = client as Partial<Record<keyof FakeAiControls, unknown>>
  return (
    typeof candidate.setScenario === 'function' &&
    typeof candidate.setPlan === 'function' &&
    typeof candidate.addCountedReads === 'function'
  )
}

export type SnapFakeLink = {
  scenario: SnapFakeScenario | null
  plan: 'plus' | null
  counted: number
  countedYesterday: number
}

// More than any limit (paid: 30 a day, 60 in 24 hours), so a typo cannot hang a flow in a long loop.
const maxReads = 100

const parseCount = (value: string): number | null => {
  if (!/^\d{1,3}$/.test(value)) return null
  const count = Number(value)
  return count <= maxReads ? count : null
}

const isScenario = (value: string): value is SnapFakeScenario => (snapFakeScenarios as readonly string[]).includes(value)

/** The link's query values (Expo Router's search params), or null when anything is unknown or malformed. */
export const parseSnapFakeLink = (params: Record<string, string | string[] | undefined>): SnapFakeLink | null => {
  const link: SnapFakeLink = { scenario: null, plan: null, counted: 0, countedYesterday: 0 }
  let hasAny = false
  for (const [name, raw] of Object.entries(params)) {
    if (raw === undefined) continue
    if (Array.isArray(raw)) return null
    hasAny = true
    if (name === 'scenario') {
      if (!isScenario(raw)) return null
      link.scenario = raw
    } else if (name === 'plan') {
      if (raw !== 'plus') return null
      link.plan = raw
    } else if (name === 'counted' || name === 'countedYesterday') {
      const count = parseCount(raw)
      if (count === null) return null
      link[name] = count
    } else {
      return null
    }
  }
  return hasAny ? link : null
}

// Seconds since local midnight in `timeZone` (the zone the fake client counts days in), else in the phone's zone.
const secondsIntoDay = (now: Date, timeZone: string): number => {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(now)
    const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((entry) => entry.type === type)?.value ?? 0)
    return part('hour') * 3600 + part('minute') * 60 + part('second')
  } catch {
    return now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds()
  }
}

// 1 ms before today's local midnight in `timeZone`: the previous local day, and within 24 hours of any time today
// except its very last millisecond.
export const endOfYesterday = (now: Date, timeZone: string): Date =>
  new Date(now.getTime() - now.getMilliseconds() - secondsIntoDay(now, timeZone) * 1000 - 1)

/** Applies the link to the fake client: the plan first (counts are kept), then the reads, then the scenario. */
export const applySnapFakeLink = (controls: FakeAiControls, link: SnapFakeLink, { now, timeZone }: { now: Date; timeZone: string }): void => {
  if (link.plan) controls.setPlan(link.plan)
  if (link.countedYesterday > 0) controls.addCountedReads(link.countedYesterday, endOfYesterday(now, timeZone), timeZone)
  if (link.counted > 0) controls.addCountedReads(link.counted, now, timeZone)
  if (link.scenario) controls.setScenario(link.scenario)
}

// Every link that still opens the "not built yet" stub (RF-30, Sulaman S-04, Halimat H-07): every "Add now"
// and Home's building card (Areas to add), "Check settings" (Connected data) and every "See Plus" (paywall).
// Every route to the stub goes through `notBuiltHref`, so this list is complete; the release check
// (release/notBuiltGate.ts) refuses a preview or production build while one is live and not on Kataoka's list.
export const notBuiltTargets = ['areasToAdd', 'connectedData', 'paywall'] as const

export type NotBuiltTarget = (typeof notBuiltTargets)[number]

/** The stub's route name, only for the list of gated screens (`routeGate.ts`). To open it, use `notBuiltHref`. */
export const notBuiltRouteName = 'not-built'

export const notBuiltHref = (target: NotBuiltTarget) => ({ pathname: '/not-built', params: { target } }) as const

// The Home link that opened the "not built yet" stub, as a test ID (docs/qa/e2e.md, "Home and Need help test IDs"):
// "areasToAdd" gives home.notBuilt.target.areasToAdd, "area.sleep" gives home.notBuilt.target.area.sleep.
// Anything that would not make a valid test ID gives undefined (no target element).
export const notBuiltTargetTestID = (target: string | undefined): string | undefined => {
  if (!target) return undefined
  const pillar = /^area\.([a-z][a-zA-Z0-9]*)$/.exec(target)?.[1]
  if (!pillar && !/^[a-z][a-zA-Z0-9]*$/.test(target)) return undefined
  const testID = pillar ? `home.notBuilt.target.area.${pillar}` : `home.notBuilt.target.${target}`
  return testID
}

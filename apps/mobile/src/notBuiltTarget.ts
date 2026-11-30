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

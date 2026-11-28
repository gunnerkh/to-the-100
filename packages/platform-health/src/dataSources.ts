import { appleBuiltInSourcePrefix, knownHealthConnectApps } from './consts'
import type { HealthDataSource } from './types'

export const healthKitSource = (source: { name: string; bundleIdentifier: string }): HealthDataSource => ({
  id: source.bundleIdentifier,
  name: source.name,
  isBuiltInDevice: source.bundleIdentifier.startsWith(appleBuiltInSourcePrefix),
})

export const healthConnectSource = (packageName: string): HealthDataSource => ({
  id: packageName,
  name: knownHealthConnectApps[packageName] ?? packageName,
  isBuiltInDevice: false,
})

// One entry per id, sorted by name, so the debug screen and export are stable between reads.
export const uniqueSources = (sources: readonly HealthDataSource[]): HealthDataSource[] => {
  const byId = new Map(sources.map((source) => [source.id, source]))
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
}

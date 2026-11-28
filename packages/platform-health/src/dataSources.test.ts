import { describe, expect, it } from 'vitest'
import { healthConnectSource, healthKitSource, uniqueSources } from './dataSources'

describe('healthKitSource', () => {
  it('flags Apple built-in devices, whose names are device names', () => {
    expect(healthKitSource({ name: "Sam's iPhone", bundleIdentifier: 'com.apple.health.81AF3A5E' })).toEqual({
      id: 'com.apple.health.81AF3A5E',
      name: "Sam's iPhone",
      isBuiltInDevice: true,
    })
  })

  it('keeps third-party apps as they are', () => {
    expect(healthKitSource({ name: 'Oura', bundleIdentifier: 'com.ouraring.oura' }).isBuiltInDevice).toBe(false)
  })
})

describe('healthConnectSource', () => {
  it('names known apps', () => {
    expect(healthConnectSource('com.sec.android.app.shealth').name).toBe('Samsung Health')
  })

  it('falls back to the package name', () => {
    expect(healthConnectSource('com.example.walker')).toEqual({
      id: 'com.example.walker',
      name: 'com.example.walker',
      isBuiltInDevice: false,
    })
  })
})

describe('uniqueSources', () => {
  it('removes duplicates by id and sorts by name', () => {
    const sources = uniqueSources(
      ['com.sec.android.app.shealth', 'com.google.android.apps.fitness', 'com.sec.android.app.shealth'].map(
        healthConnectSource,
      ),
    )

    expect(sources.map((source) => source.name)).toEqual(['Google Fit', 'Samsung Health'])
  })
})

import { requiredDataTypes } from '@tothe100/platform-health'
import type { ConfigContext, ExpoConfig } from 'expo/config'
import appConfig from '../app.config'

// Dr. Fatima, 27 Dec 2026 (rulings 1, 3.1): an item is asked for only by the pull request that uses its data, together with
// the texts that name it. Until then: steps and sleep, and no write permission. What the readers ask the phone for is
// checked in packages/platform-health (healthKitAdapter.test.ts, healthConnectAdapter.test.ts).
describe('health permissions of the build', () => {
  const config = appConfig({ config: {} } as ConfigContext) as ExpoConfig

  it('Android: only steps and sleep, read only', () => {
    expect(requiredDataTypes).toEqual(['steps', 'sleep'])
    expect((config.android?.permissions ?? []).filter((permission) => permission.includes('.health.'))).toEqual([
      'android.permission.health.READ_STEPS',
      'android.permission.health.READ_SLEEP',
    ])
  })
})

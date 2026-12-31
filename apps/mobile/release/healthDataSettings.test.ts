import type { ConfigContext, ExpoConfig } from 'expo/config'
import appConfig from '../app.config'

// Health data stays on the phone, in an encrypted file (architecture, section 11). Expo turns Android backups on and
// SQLCipher off when a setting is missing, so each setting must be there.
describe('app.config.ts protects the health data on the phone', () => {
  const config = appConfig({ config: {} } as ConfigContext) as ExpoConfig

  it('keeps the app out of Android backups', () => {
    expect(config.android?.allowBackup).toBe(false)
  })

  it('builds the database with SQLCipher', () => {
    const plugin = config.plugins?.find((entry) => (Array.isArray(entry) ? entry[0] : entry) === 'expo-sqlite')
    expect(plugin).toEqual(['expo-sqlite', expect.objectContaining({ useSQLCipher: true })])
  })
})

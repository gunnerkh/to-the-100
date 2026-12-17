import type { NeedHelpServices } from './components'

// A Need help? services fake for screens that can open the automatic sheet (snap, onboarding). Test data only.
export const fakeNeedHelpServices = (change: Partial<NeedHelpServices> = {}): NeedHelpServices => ({
  region: 'GB',
  platform: 'ios',
  now: () => new Date(Date.UTC(2026, 10, 30, 3, 0)),
  openUrl: async () => undefined,
  canMakeCalls: async () => true,
  savedCountryNow: () => null,
  readSavedCountry: async () => null,
  saveCountry: async () => undefined,
  share: async () => undefined,
  copyText: async () => undefined,
  ...change,
})

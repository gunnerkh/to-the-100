// Platform services the Need help? screen uses, injected so tests can pass fakes. The screen must work
// offline, without signing in and from the lock screen, so nothing here needs the onboarding store.
export type NeedHelpServices = {
  // The phone's region setting ("AZ", "JP"), not the app language.
  region: string | null
  platform: 'ios' | 'android'
  now: () => Date
  // Opens the dialler, the messages app or the system browser. Nothing is sent by the app itself.
  openUrl: (url: string) => Promise<void>
  // False on a tablet or a phone without a SIM: "Call" buttons are replaced by the number as text.
  canMakeCalls: () => Promise<boolean>
  // The country saved with "Change country" (need-help.md 11.1, T14), or null for "Use my phone's region". Kept on
  // the phone only, in secure storage, until the person picks another one.
  readSavedCountry: () => Promise<string | null>
  saveCountry: (country: string | null) => Promise<void>
  // The phone's share sheet with an editable message; the user picks the person and the app.
  share: (message: string) => Promise<void>
}

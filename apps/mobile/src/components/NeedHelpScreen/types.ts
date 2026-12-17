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
  // The country saved with "Change country" (need-help.md 11.1, T14): a code, "ZZ" for "Another country", or null
  // for "Use my phone's region". Kept on the phone only, in secure storage, until the person picks another one.
  // `savedCountryNow`: the value already in memory (read at app start), or undefined while it isn't known yet.
  savedCountryNow: () => string | null | undefined
  readSavedCountry: () => Promise<string | null>
  saveCountry: (country: string | null) => Promise<void>
  // The phone's share sheet with an editable message; the user picks the person and the app.
  share: (message: string) => Promise<void>
  // Puts a number on the clipboard for "Copy number" on a phone that can't call (need-help.md 6, RF-55). Resolves on a
  // successful copy (the screen then shows "Number copied"); rejects when it fails, and then nothing changes on screen.
  copyText: (text: string) => Promise<void>
}

// need-help.md 3 item 1: a back arrow when the screen is opened from a link (the route), the close ✕ when it is the
// automatic sheet or the lock screen's overlay.
export type NeedHelpPresentation = 'pushed' | 'sheet'

// What the automatic sheet sits over (need-help.md 4.3.1): a food or drink log, or a free-text answer such as
// onboarding "Something else". Only the line above the title and the back button change.
export type AutoHelpKind = 'log' | 'answer'

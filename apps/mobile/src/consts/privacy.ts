import { isFamilyOn } from './family'

// F15: "Delete my health information" step 1 lists, in the spec's display order (other-screens, step 1; Dr. Fatima
// placed `wheelchair` and `focusAndWhy` after `tobacco`, before `history`).
export const deleteHealthDeletedItems = ['answers', 'logs', 'numbers', 'fromHealthApp', 'tobacco', 'wheelchair', 'focusAndWhy', 'history'] as const

export const deleteHealthKeptItems = ['account', 'profile', isFamilyOn ? 'settings' : 'settingsNoBuddies', 'choices', 'healthApp'] as const

// "Deleting is usually under a second": the working line shows only after this, so it doesn't flash.
export const deletingLineDelayMs = 300

// Progress, past weeks: "Loading…" turns into the error text after this. A first sync that holds rows back needs a second
// pass 12 seconds later (syncScheduler `settleHeldDelayMs`), so it is longer than two passes.
export const pastWeeksWaitMs = 30_000

// The buttons of the second step ignore taps this long after it opens, so a double tap on "Start again" does nothing there (RF-191).
export const startOverTapDelayMs = 1_000

// The account gate's cover (other-screens 3, RF-126): the check is usually over before this.
export const checkingLineDelayMs = 1_000

/** How long the cover stays while open screens close under it: longer than iOS takes to close modals (about half a second). */
export const closeScreensMs = 700

// The store's own subscription settings (Hirao's F15 plan 6, step 1: deleting the account doesn't cancel a store
// subscription). Opened in the store, never inside the app.
export const storeSubscriptionUrls = {
  ios: 'https://apps.apple.com/account/subscriptions',
  android: 'https://play.google.com/store/account/subscriptions',
} as const

/** This phone's store, by the name key the screens show ("App Store", "Google Play"; never translated). */
export const storeNameKeys = { ios: 'me.privacy.deleteAccount.storeApple', android: 'me.privacy.deleteAccount.storeGoogle' } as const

/** The app's own store page. Null: no link, as in team builds, and "Update the app" shows no store button (family.md 12.3). */
// TODO(Sulaman): both links, once the store entries exist.
export const appStoreUrls: { ios: string | null; android: string | null } = { ios: null, android: null }

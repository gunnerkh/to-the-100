import type { NativeStackNavigationOptions } from 'expo-router'

import { notBuiltRouteName } from './notBuiltTarget'

type RouteOptions = NativeStackNavigationOptions | ((screen: { route: { params?: object } }) => NativeStackNavigationOptions)

export type GatedRoute = { name: string; options?: RouteOptions }

const modal: NativeStackNavigationOptions = { presentation: 'fullScreenModal' }
// Back is handled inside the screen, step by step, or asks first, so the edge swipe is off.
const noSwipe: NativeStackNavigationOptions = { gestureEnabled: false }

/**
 * Every screen that shows or changes the person's information, or leads to one: closed while this phone's information
 * belongs to another account (RF-126, architecture 5.3.3). A folder with its own layout covers the screens in it. Expo
 * Router doesn't guard a route that is missing here: `routeGate.test.ts` fails for a new file that is in no list.
 */
export const personalRoutes: readonly GatedRoute[] = [
  { name: '(tabs)' },
  { name: 'onboarding' },
  { name: 'check-in', options: modal },
  // Takes the check-in's place after the day's first Done.
  { name: 'check-in-finished', options: modal },
  // Modals too, so they open above the check-in sheet.
  { name: 'snap', options: modal },
  // The AI reading consent from Me (snap-confirm 15.4); Snap or say shows it inside its own modal.
  { name: 'ai-consent', options: modal },
  // The health-data consent from Me when it is off (consent ruling 3).
  { name: 'health-consent', options: modal },
  { name: 'sign-out', options: modal },
  // Pushed screens without the tab bar (weekly review section 3).
  { name: 'weekly-review', options: noSwipe },
  { name: 'focus-picker', options: noSwipe },
  { name: 'focus' },
  // Area detail, Why this matters and How your score works: pushed, Back and the edge swipe pop (pillar-detail 2.2).
  { name: 'area/[pillar]/index' },
  { name: 'area/[pillar]/why' },
  { name: 'how-score-works' },
  // Why your score moved: pushed like How your score works (why-score-moved 2).
  { name: 'why-score-moved' },
  // A past week from Progress (home-and-pillars, Progress tab): read only, Back and the edge swipe go to the list.
  { name: 'past-week/[day]' },
  // The country for the health agreement (RF-130): pushed, Back and the edge swipe go to Me.
  { name: 'country' },
  // The crash report question (RF-196): pushed, Back and the edge swipe go to Me.
  { name: 'crash-reports' },
  // Profile and one answer of it (profile.md 1): pushed, Back and the edge swipe save nothing.
  { name: 'profile/index' },
  { name: 'profile/[field]' },
  { name: 'profile/weights' },
  { name: 'profile/waists' },
  { name: 'profile/alcohol' },
  { name: 'profile/alcohol/[question]' },
  // What arrives from Apple Health or Health Connect (connected-data.md): pushed, Back and the edge swipe go back.
  { name: 'connected-data/index' },
  { name: 'connected-data/help' },
  // The app's language (language-and-units.md 5): pushed, Back and the edge swipe go to Me.
  { name: 'language' },
  // "Show Extras every day" (home-and-pillars, Extras): pushed, Back and the edge swipe go to Me.
  { name: 'extras' },
  // Help and contact (other-screens, 1f): pushed, Back and the edge swipe go to Me.
  { name: 'help-and-contact' },
  // The two reminders (notifications.md, NT7): pushed, Back and the edge swipe go to Me.
  { name: 'notifications' },
  // F15 delete flows: pushed with their own Back arrow. No edge swipe, so Back stays disabled while a delete runs.
  { name: 'delete-health', options: noSwipe },
  { name: 'delete-account', options: noSwipe },
  // The quit plan: pushed with Back and the edge swipe, no tab bar (quit-plan 2.3).
  { name: 'quit-plan/index' },
  { name: 'quit-plan/date' },
  // Past readings (health-numbers 6): pushed, Back and the edge swipe pop.
  { name: 'health-numbers/index' },
  // Adding and changing a reading (health-numbers 3, 5.1 E8, 7): Back asks before discarding typed values.
  { name: 'health-numbers/add', options: noSwipe },
  { name: 'health-numbers/[id]', options: noSwipe },
  // Areas to add: the list (home-and-pillars, A3).
  { name: 'add/index' },
  // One missing answer (home-and-pillars, A4): pushed, Back and the edge swipe save nothing.
  { name: 'add/[question]' },
  { name: 'add/alcohol/[question]' },
  { name: notBuiltRouteName },
  { name: 'debug/account-delete-fake' },
  { name: 'debug/app-lock-fake' },
  { name: 'debug/health' },
  { name: 'debug/photo-fake' },
  { name: 'debug/seed-home' },
  { name: 'debug/seed-quit-plan' },
  { name: 'debug/snap-fake' },
]

/** Open only while the information belongs to another account. It takes the cover's place at once, without a slide. */
export const mismatchRoutes: readonly GatedRoute[] = [
  { name: 'account-mismatch', options: { ...modal, ...noSwipe, animation: 'none' } },
]

export const needHelpPath = '/need-help'

/** Need help opened by a link while the account cover is up: it opens at once, or the slide would show what is under it. */
export const needHelpFromCoverPath = `${needHelpPath}?from=cover`

const isFromCover = (params: object | undefined) => params !== undefined && 'from' in params && params.from === 'cover'

/** Always open: neither shows anything saved on this phone. */
export const alwaysOpenRoutes: readonly GatedRoute[] = [
  { name: 'need-help', options: ({ route }) => (isFromCover(route.params) ? { ...modal, animation: 'none' } : modal) },
  { name: 'sign-in', options: modal },
]

const pathOf = (link: string): string => {
  const [address = ''] = link.split(/[?#]/)
  return `/${address.replace(/^[a-z][a-z0-9+.-]*:/i, '').replace(/^\/+|\/+$/g, '')}`
}

/** A link that arrives while the app runs opens nothing unless the information may be shown. Need help always opens. */
export const canOpenLink = (link: string, isOpen: boolean): boolean => isOpen || pathOf(link) === needHelpPath

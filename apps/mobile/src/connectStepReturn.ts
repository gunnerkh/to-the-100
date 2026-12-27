import type { Href } from 'expo-router'

// After the step "Bring in your steps and sleep" or Connected data closes, the screen under it moves screen-reader focus (permissions 7.1
// part 8). However it was closed (✕, Android Back, a swipe), only that screen knows it is back.

// `link`: opened from the row in Me or a link. `agreement`: opened by itself after a "yes".
export type ConnectStepOpener = 'link' | 'agreement'

// `count` goes up each time the screen comes back into view after the step; 0: not yet.
export type ConnectStepReturn = { count: number; openedFrom: ConnectStepOpener }

export const noConnectStepReturn: ConnectStepReturn = { count: 0, openedFrom: 'link' }

// The step without the agreement, while health information is on.
export const connectStepHref: Href = { pathname: '/health-consent', params: { step: 'connect' } }

let shownFrom: ConnectStepOpener | null = null

export const noteConnectStepShown = (openedFrom: ConnectStepOpener): void => {
  shownFrom = openedFrom
}

/** How the step was opened, once each time it was shown: read by the screen that comes back into view. */
export const takeConnectStepShown = (): ConnectStepOpener | null => {
  const was = shownFrom
  shownFrom = null
  return was
}

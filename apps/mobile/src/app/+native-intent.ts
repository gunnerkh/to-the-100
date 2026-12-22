import { appAccountGate } from '../onboardingServices'
import { canOpenLink } from '../routeGate'

// Expo Router asks here before it opens a link (RF-126). The link that started the app goes on: no screen is mounted
// before the account gate has answered, and the guards in the root layout close it for another account. A later link
// would put a second mismatch screen on top of the first, so it is dropped here.
export const redirectSystemPath = ({ path, initial }: { path: string; initial: boolean }): string | null =>
  initial || canOpenLink(path, appAccountGate().state() === 'open') ? path : null

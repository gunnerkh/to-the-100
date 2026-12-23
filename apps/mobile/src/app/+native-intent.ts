import { appAccountGate } from '../onboardingServices'
import { canOpenLink, needHelpFromCoverPath } from '../routeGate'
import { appScreenLinks } from '../screenLinks'

// Expo Router asks here before it opens a link (RF-126). The link that started the app goes on: no screen is mounted
// before the account gate has answered, and the guards in the root layout close it for another account. A later link
// would put a second mismatch screen on top of the first, so it is dropped here. Only Need help always opens.
// `appScreenLinks` drops links from the start of a wipe until the app has reset, when the gate still says `open` (RF-140).
export const redirectSystemPath = ({ path, initial }: { path: string; initial: boolean }): string | null => {
  const gate = appAccountGate()
  if (!initial && appScreenLinks.take(path)) return null
  if (initial || gate.state() === 'open') return path
  if (!canOpenLink(path, false)) return null
  const isCoverUp = gate.screenState() === 'rechecking' || gate.screenState() === 'unreadable'
  return isCoverUp ? needHelpFromCoverPath : path
}

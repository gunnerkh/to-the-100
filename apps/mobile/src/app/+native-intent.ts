import { appAccountGate } from '../onboardingServices'
import { canOpenLink, needHelpFromCoverPath } from '../routeGate'
import { appScreenLinks } from '../screenLinks'
import { appStartNeedHelp } from '../startNeedHelp'

// Expo Router asks here before it opens a link (RF-126). The link that started the app goes on: no screen is mounted
// before the account gate has answered, and the guards in the root layout close it for another account. A later link
// would put a second mismatch screen on top of the first, so it is dropped here. Only Need help always opens.
// Before the first answer Need help opens inside the cover, without waiting for it (RF-135).
// `appScreenLinks` drops links from a confirmed wipe until the app has reset, when the gate still says `open` (RF-140).
export const redirectSystemPath = ({ path, initial }: { path: string; initial: boolean }): string | null => {
  const gate = appAccountGate()
  const isNeedHelp = canOpenLink(path, false)
  if (isNeedHelp && initial && gate.state() !== 'open' && gate.state() !== 'otherAccount') {
    appStartNeedHelp.ask()
    return '/'
  }
  if (isNeedHelp && !initial && appStartNeedHelp.isBeforeStart()) {
    appStartNeedHelp.ask()
    return null
  }
  if (!initial && appScreenLinks.take(path)) return null
  if (initial || gate.state() === 'open') return path
  if (!isNeedHelp) return null
  const isCoverUp = gate.screenState() === 'rechecking' || gate.screenState() === 'unreadable'
  return isCoverUp ? needHelpFromCoverPath : path
}

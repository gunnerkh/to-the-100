import type { AccountGateState } from './accountGate'

/** What is drawn over the app's screens, or in their place before the first answer (other-screens 3, "RF-126 additions"). */
export type AccountGateLayer = 'none' | 'checking' | 'unreadable'

export type AccountGateView = {
  /** No screen is mounted before this phone has said once whose information it holds. */
  hasAnswer: boolean
  /**
   * The last answer: only the mismatch screen, sign-in and Need help open. It stays while the answer is read again or the
   * earlier account signs in, so no personal screen is mounted under the cover meanwhile.
   */
  isOtherAccount: boolean
  /** Goes up each time the information turns out to be someone else's: what was read into memory is dropped. */
  mismatchCount: number
  layer: AccountGateLayer
  /** "Try again" is running: the unreadable screen stays while the state is already `checking`. */
  isRetrying: boolean
}

export const initialAccountGateView: AccountGateView = {
  hasAnswer: false,
  isOtherAccount: false,
  mismatchCount: 0,
  layer: 'none',
  isRetrying: false,
}

const layerFor = (previous: AccountGateLayer, state: AccountGateState): AccountGateLayer => {
  switch (state) {
    case 'unreadable':
      return 'unreadable'
    case 'checking':
    case 'rechecking':
      return previous === 'unreadable' ? 'unreadable' : 'checking'
    // The sign-in screen shows that it is busy; only a failed read has put something over it.
    case 'switching':
      return previous === 'unreadable' ? 'unreadable' : 'none'
    case 'open':
    case 'otherAccount':
      return 'none'
  }
}

/** Answers `previous` itself when nothing changed. */
export const nextAccountGateView = (previous: AccountGateView, state: AccountGateState): AccountGateView => {
  const isAnswer = state === 'open' || state === 'otherAccount'
  const isOtherAccount = isAnswer ? state === 'otherAccount' : previous.isOtherAccount
  const layer = layerFor(previous.layer, state)
  const next: AccountGateView = {
    hasAnswer: previous.hasAnswer || isAnswer,
    isOtherAccount,
    mismatchCount: previous.mismatchCount + (isOtherAccount && !previous.isOtherAccount ? 1 : 0),
    layer,
    isRetrying: layer === 'unreadable' && state !== 'unreadable',
  }
  const isSame =
    next.hasAnswer === previous.hasAnswer &&
    next.isOtherAccount === previous.isOtherAccount &&
    next.layer === previous.layer &&
    next.isRetrying === previous.isRetrying
  return isSame ? previous : next
}

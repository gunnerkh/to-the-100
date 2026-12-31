import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { AccountGate, AccountGateState } from '../accountGate'
import { initialAccountGateView, nextAccountGateView, type AccountGateView } from '../accountGateView'

/** The account gate's state as it is now (RF-126), for what isn't a screen: reminder taps. */
export const useAccountGateState = (gate: AccountGate): AccountGateState => useSyncExternalStore(gate.onChange, gate.state)

/** What the root layout shows. It changes in the same render as the gate's state, so no old frame is left on screen. */
export const useAccountGateView = (gate: AccountGate): AccountGateView => {
  const state = useSyncExternalStore(gate.onChange, gate.screenState)
  const [view, setView] = useState(initialAccountGateView)
  const next = nextAccountGateView(view, state)
  if (next !== view) setView(next)
  return next
}

/** Whether someone is signed in on this phone, as the gate last read it. */
export const useIsSignedInNow = (gate: AccountGate): boolean => useSyncExternalStore(gate.onChange, gate.isSignedIn)

export type ScreenHolds = {
  /**
   * Keeps the account gate from covering or closing the screens while Need help or the self-harm sheet is on top (RF-126).
   * `path` is the holder's own route; left out: the one on top now. Returns the release.
   */
  holdScreens: (path?: string) => () => void
  /** Whether only the mismatch screen may show now, holds counted. */
  isOtherAccount: () => boolean
}

/** Outside the root layout (component tests) nothing holds and nothing closes. */
const noHolds: ScreenHolds = { holdScreens: () => () => undefined, isOtherAccount: () => false }

export const ScreenHoldsContext = createContext<ScreenHolds>(noHolds)

export const useScreenHolds = (): ScreenHolds => useContext(ScreenHoldsContext)

/** Whether the account gate's or app lock's cover is over the app's screens. Then they say nothing, or two screens would speak. */
export const ScreensCoveredContext = createContext(false)

export const useAreScreensCovered = (): boolean => useContext(ScreensCoveredContext)

type Hold = { path: string; release: () => void }

/**
 * The holds the root layout hands down. One counts only while its own screen is on top: a check-in opened above Need
 * help is covered like any other screen.
 */
export const useScreenHoldsFor = (gate: AccountGate, pathname: string): ScreenHolds => {
  const pathnameRef = useRef(pathname)
  pathnameRef.current = pathname
  const holds = useRef(new Set<Hold>())

  useLayoutEffect(() => {
    holds.current.forEach((hold) => {
      const release = hold.release
      hold.release = hold.path === pathname ? gate.holdScreens() : () => undefined
      release()
    })
  }, [gate, pathname])

  const holdScreens = useCallback(
    (path = pathnameRef.current) => {
      const hold: Hold = { path, release: gate.holdScreens() }
      holds.current.add(hold)
      return () => {
        holds.current.delete(hold)
        hold.release()
      }
    },
    [gate],
  )
  const isOtherAccount = useCallback(() => gate.screenState() === 'otherAccount', [gate])
  return useMemo(() => ({ holdScreens, isOtherAccount }), [holdScreens, isOtherAccount])
}

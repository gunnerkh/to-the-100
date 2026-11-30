import { useNetworkState } from 'expo-network'

// True only when the phone says there is no connection. While the state is still unknown it counts as online, so a
// slow first answer never shows "Offline" by mistake. Home's "Offline · will sync" note (H13), Need help's
// "Needs internet" line and Snap or say's offline state (snap-confirm 7.1) follow this hook.
export const useIsOffline = (): boolean => {
  const { isConnected, isInternetReachable } = useNetworkState()
  return isConnected === false || isInternetReachable === false
}

import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from 'expo-network'

// Offline only when the phone says so: a state that is not known counts as online.
export const isOfflineState = ({ isConnected, isInternetReachable }: NetworkState): boolean => isConnected === false || isInternetReachable === false

export type ConnectionWatch = { isOffline: () => boolean; stop: () => void }

/**
 * Calls `onReturn` when the phone goes from offline to online (MOB-008), not when it was online all along. The phone
 * reports the same state many times, and Android reports nothing at the start, so the first state is asked for.
 */
export const watchConnection = (onReturn: () => void): ConnectionWatch => {
  let isOffline = false
  let hasChanged = false
  const subscription = addNetworkStateListener((state) => {
    hasChanged = true
    const wasOffline = isOffline
    isOffline = isOfflineState(state)
    if (wasOffline && !isOffline) onReturn()
  })
  getNetworkStateAsync().then(
    (state) => {
      if (!hasChanged) isOffline = isOfflineState(state)
    },
    // Not known: counts as online.
    () => undefined,
  )
  return { isOffline: () => isOffline, stop: () => subscription.remove() }
}

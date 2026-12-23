import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback } from 'react'
import { DebugPhotoFakeScreen } from '../../components'
import { appSeedFlags, isDebugSeedEnabled } from '../../debugSeed'
import { storePhotoFake } from '../../photoFakeStore'

// tothe100://debug/photo-fake?photoDelete=fail|work&photoClean=fail|work: makes deleting or cleaning a meal photo fail
// (photoFake.ts, MT-BE-11 and MT-BE-12). Inert unless this is a development build bundled with EXPO_PUBLIC_E2E_SEED=1:
// otherwise it only goes to Home and stores nothing.
const PhotoFakeRoute = () => {
  const params = useLocalSearchParams<Record<string, string | string[]>>()
  const router = useRouter()
  const goHome = useCallback(() => router.replace('/'), [router])

  if (!isDebugSeedEnabled(appSeedFlags())) {
    return <Redirect href="/" />
  }
  return <DebugPhotoFakeScreen params={params} store={storePhotoFake} onFinished={goHome} />
}

// Expo Router requires a default export for route files.
export default PhotoFakeRoute

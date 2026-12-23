import { randomUUID } from 'expo-crypto'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { Linking } from 'react-native'
import { appAiConsentGate } from './aiConsentServices'
import type { AiExtractClient } from './aiExtractClient'
import { snapPhoto } from './consts'
import { withoutCameraData } from './jpegMetadata'
import { appBackend } from './onboardingServices'
import { clearPhotoFiles, clearPhotoFilesOnStart } from './photoFiles'
import { appPhotoFake } from './photoFakeStore'
import { chooseAppAiClient, isAiReadingAvailable } from './supabaseAiExtractClient'
import type { CaptureResult, SnapCapture } from './snapCapture'
import type { SnapServices } from './hooks'

// Resized to about 1024 px and re-encoded as JPEG, without the location and other camera data (architecture 4, 7.1).
const prepare = async (asset: ImagePicker.ImagePickerAsset): Promise<string | null> => {
  const isWide = (asset.width ?? 0) >= (asset.height ?? 0)
  const context = ImageManipulator.manipulate(asset.uri).resize(isWide ? { width: snapPhoto.maxSidePx } : { height: snapPhoto.maxSidePx })
  try {
    const image = await context.renderAsync()
    try {
      const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: snapPhoto.jpegQuality, base64: true })
      return saved.base64 && !appPhotoFake().isCleanFailing ? withoutCameraData(saved.base64) : null
    } finally {
      image.release()
    }
  } finally {
    // The full-size picture leaves memory now, not when the garbage collector gets to it.
    context.release()
  }
}

// One photo, from the camera or the picker. Both libraries leave their copies in the app's cache: they are deleted here,
// before the photo is shown or sent, however this ends (RF-158). After that the photo is only in memory.
const capture = async (launch: () => Promise<ImagePicker.ImagePickerResult>): Promise<CaptureResult> => {
  clearPhotoFilesOnStart()
  let assets: ImagePicker.ImagePickerAsset[] = []
  let base64: string | null
  let isFileLeft: boolean
  try {
    const result = await launch()
    assets = result.assets ?? []
    if (!assets[0]) return { status: 'cancelled' }
    base64 = await prepare(assets[0])
  } catch {
    return { status: 'failed' }
  } finally {
    // The small copy is in the second folder, also when saving it failed and its name is not known.
    isFileLeft = !clearPhotoFiles(assets.map(({ uri }) => uri))
  }
  if (base64 === null) return { status: 'failed' }
  return { status: 'ok', photo: { uri: `data:image/jpeg;base64,${base64}`, base64, mimeType: 'image/jpeg', isFileLeft } }
}

const pickerOptions: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 1,
  exif: false,
  allowsEditing: false,
}

// The system camera and photo picker (expo-image-picker). Nothing is saved to the gallery.
export const createDeviceSnapCapture = (): SnapCapture => ({
  takePhoto: async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync()
    if (!permission.granted) return { status: 'denied' }
    return capture(() => ImagePicker.launchCameraAsync(pickerOptions))
  },
  // The system photo picker needs no library permission on iOS 14+ and Android 13+.
  choosePhoto: () => capture(() => ImagePicker.launchImageLibraryAsync(pickerOptions)),
  openSettings: () => Linking.openSettings(),
})

// A grant at the current consent text's major version (snap-confirm 15.5); an older one is asked again.
const appHasAiConsent = async (): Promise<boolean> => (await appAiConsentGate().status()) === 'granted'

let appClient: AiExtractClient | null = null

// Exported for the development-only snap-fake link (app/debug/snap-fake.tsx), which switches this same client.
export const appAiClient = (): AiExtractClient => {
  appClient ??= chooseAppAiClient({ backend: appBackend(), isDevelopment: __DEV__, hasAiConsent: appHasAiConsent })
  return appClient
}

// MF-07: false in a release build with no backend (the take-home APK). Snap or say then shows its unavailable line
// before any consent screen, and Me hides the AI reading row.
export const isAppAiReadingAvailable = (): boolean => isAiReadingAvailable({ backend: appBackend(), isDevelopment: __DEV__ })

export const createAppSnapServices = (): SnapServices => ({
  isAvailable: isAppAiReadingAvailable(),
  client: appAiClient(),
  capture: createDeviceSnapCapture(),
  consent: appAiConsentGate(),
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  newId: randomUUID,
})

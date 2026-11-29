import { randomUUID } from 'expo-crypto'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { Linking } from 'react-native'
import { snapPhoto } from './consts'
import { createFakeAiExtractClient } from './fakeAiExtractClient'
import type { CaptureResult, SnapCapture } from './snapCapture'
import type { SnapServices } from './hooks'

// Resized to about 1024 px and re-encoded as JPEG, which drops the location and other metadata (architecture 4,
// 7.1). The picker's own copy is not kept: only this copy's file backs the thumbnail.
const prepare = async (result: ImagePicker.ImagePickerResult): Promise<CaptureResult> => {
  if (result.canceled) return { status: 'cancelled' }
  const asset = result.assets[0]
  if (!asset) return { status: 'cancelled' }
  try {
    const isWide = (asset.width ?? 0) >= (asset.height ?? 0)
    const context = ImageManipulator.manipulate(asset.uri).resize(isWide ? { width: snapPhoto.maxSidePx } : { height: snapPhoto.maxSidePx })
    const image = await context.renderAsync()
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: snapPhoto.jpegQuality, base64: true })
    if (!saved.base64) return { status: 'failed' }
    return { status: 'ok', photo: { uri: saved.uri, base64: saved.base64, mimeType: 'image/jpeg' } }
  } catch {
    return { status: 'failed' }
  }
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
    try {
      return await prepare(await ImagePicker.launchCameraAsync(pickerOptions))
    } catch {
      return { status: 'failed' }
    }
  },
  // The system photo picker needs no library permission on iOS 14+ and Android 13+.
  choosePhoto: async () => {
    try {
      return await prepare(await ImagePicker.launchImageLibraryAsync(pickerOptions))
    } catch {
      return { status: 'failed' }
    }
  },
  openSettings: () => Linking.openSettings(),
})

// TODO(Gunduz): replace the fake with the Supabase transport (session token, `ai-extract` and `quota`, using
// toExtractBody / parseExtractResponse / parseQuotaResponse in aiExtractClient.ts) once auth exists. Until then
// nothing leaves the phone: the fake answers with realistic items and the server's counting rules.
const appClient = createFakeAiExtractClient()

export const createAppSnapServices = (): SnapServices => ({
  client: appClient,
  capture: createDeviceSnapCapture(),
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  newId: randomUUID,
})

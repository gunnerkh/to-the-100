import type { ImageMimeType } from '@tothe100/core-ai-extraction'

// Photo capture for Snap or say, behind an interface so the screens can be tested without the camera.
// The photo lives only in memory: the thumbnail and one upload, never the gallery or the database (snap-confirm 1.7).

export type CapturedPhoto = {
  // The same photo as `base64`, as a `data:` address for the thumbnail: no file (RF-158). Dropped when the screen closes.
  uri: string
  base64: string
  mimeType: ImageMimeType
  // A copy of it couldn't be deleted from the app's cache: nothing may say that the photo is deleted (RF-158).
  isFileLeft?: boolean
}

export type CaptureResult =
  | { status: 'ok'; photo: CapturedPhoto }
  | { status: 'cancelled' }
  // The camera permission is off (permissions 4.2).
  | { status: 'denied' }
  | { status: 'failed' }

export type SnapCapture = {
  takePhoto: () => Promise<CaptureResult>
  // "Choose from gallery" when the camera is off.
  choosePhoto: () => Promise<CaptureResult>
  // The app's page in the phone's settings.
  openSettings: () => Promise<void>
}

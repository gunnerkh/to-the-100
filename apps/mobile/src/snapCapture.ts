import type { ImageMimeType } from '@tothe100/core-ai-extraction'

// Photo capture for Snap or say, behind an interface so the screens can be tested without the camera.
// The photo lives only in memory: the thumbnail and one upload, never the gallery or the database (snap-confirm 1.7).

export type CapturedPhoto = {
  // Local file of the resized copy, for the thumbnail only. Dropped when the screen closes.
  uri: string
  base64: string
  mimeType: ImageMimeType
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

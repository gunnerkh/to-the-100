import { Directory, File, Paths } from 'expo-file-system'
import { appPhotoFake } from './photoFakeStore'

// The files a meal photo leaves in the app's cache (RF-158): the full-size copy from the camera or the photo picker
// (expo-image-picker), which can hold the place it was taken, and the small copy (expo-image-manipulator). Both
// libraries write there on iOS and Android and never delete a finished photo. The original in the photo library is
// not touched: only paths inside this app's cache are ever deleted.
const photoFolderNames = ['ImagePicker', 'ImageManipulator']

const isInAppCache = (uri: string): boolean => {
  const cache = Paths.cache.uri.replace(/\/*$/, '/')
  return uri.startsWith(cache) && uri.length > cache.length && !decodeURIComponent(uri).split('/').includes('..')
}

// True once it is gone. One that can't be deleted never keeps the others.
const deleteEntry = (entry: File | Directory): boolean => {
  try {
    if (entry.exists && !appPhotoFake().isDeleteFailing) entry.delete()
    return !entry.exists
  } catch {
    return false
  }
}

const deleteFile = (uri: string): boolean => {
  try {
    // Not a copy of ours: nothing to delete, and nothing of ours is left.
    return !isInAppCache(uri) || deleteEntry(new File(uri))
  } catch {
    return false
  }
}

const emptyFolder = (name: string): boolean => {
  try {
    const folder = new Directory(Paths.cache, name)
    return !folder.exists || folder.list().map(deleteEntry).every(Boolean)
  } catch {
    return false
  }
}

/**
 * Deletes `uris` (only those inside the app's cache) and everything in both photo folders, and tries once more what
 * could not be deleted. True when no photo file is left; false when one is, or when that can't be told, so the app
 * never says that everything is gone when it may not be (Dr. Fatima, 23 Dec 2026). Never throws: a photo that stays
 * doesn't stop a log or a deletion, and the next app start tries again.
 */
export const clearPhotoFiles = (uris: readonly string[] = []): boolean => {
  const clear = () => [...uris.map(deleteFile), ...photoFolderNames.map(emptyFolder)].every(Boolean)
  return clear() || clear()
}

let hasClearedOnStart = false

/** Once per run, before the first photo is taken: photos of an app closed half way, or of an older build. */
export const clearPhotoFilesOnStart = (): void => {
  if (hasClearedOnStart) return
  hasClearedOnStart = true
  clearPhotoFiles()
}

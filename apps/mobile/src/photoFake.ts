import { isDebugSeedEnabled, type SeedFlags } from './debugSeed'

// Development-only link for the photo cases that can't be made to fail by hand (RF-158; MT-BE-11 and MT-BE-12):
//   tothe100://debug/photo-fake?photoDelete=fail|work&photoClean=fail|work
//   - photoDelete=fail: no meal photo file can be deleted, so it really stays on the phone;
//   - photoClean=fail: no photo can be cleaned of its place and other camera data, so none is sent.
// One that is left out works, so each link says everything. The route (app/debug/photo-fake.tsx) is gated like the seed
// link (`__DEV__` and EXPO_PUBLIC_E2E_SEED=1), and the app reads the fake only behind the same gate (`photoFakeFor`).

export type PhotoFake = { isDeleteFailing: boolean; isCleanFailing: boolean }

export const noPhotoFake: PhotoFake = { isDeleteFailing: false, isCleanFailing: false }

type LinkParams = Record<string, string | string[] | undefined>

const isKnown = (value: string | string[] | undefined): boolean => value === undefined || value === 'fail' || value === 'work'

/** The link's query values (Expo Router's search params), or null when nothing is set, or anything is unknown or repeated. */
export const parsePhotoFakeLink = (params: LinkParams): PhotoFake | null => {
  const { photoDelete, photoClean, ...rest } = params
  if (Object.values(rest).some((value) => value !== undefined)) return null
  if (photoDelete === undefined && photoClean === undefined) return null
  if (!isKnown(photoDelete) || !isKnown(photoClean)) return null
  return { isDeleteFailing: photoDelete === 'fail', isCleanFailing: photoClean === 'fail' }
}

export const serializePhotoFake = (fake: PhotoFake): string => JSON.stringify(fake)

/** The stored fake; nothing fails when there is none or it can't be read. */
export const deserializePhotoFake = (stored: string | null): PhotoFake => {
  if (stored === null) return noPhotoFake
  try {
    const value: unknown = JSON.parse(stored)
    if (typeof value !== 'object' || value === null) return noPhotoFake
    const { isDeleteFailing, isCleanFailing } = value as Record<string, unknown>
    return { isDeleteFailing: isDeleteFailing === true, isCleanFailing: isCleanFailing === true }
  } catch {
    return noPhotoFake
  }
}

/** Nothing fails in every build that isn't a seeded development build: the stored fake is never read. */
export const photoFakeFor = (flags: SeedFlags, readStored: () => PhotoFake): PhotoFake =>
  isDebugSeedEnabled(flags) ? readStored() : noPhotoFake

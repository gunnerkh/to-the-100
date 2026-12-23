/**
 * @jest-environment node
 */
import { withoutCameraData } from './jpegMetadata'
import { cameraData, photoWithCameraData, plainPhoto } from './jpegTestHarness'

describe('withoutCameraData (RF-158)', () => {
  it('leaves the picture and drops the place, the time, the phone and everything after the picture', () => {
    expect(withoutCameraData(photoWithCameraData)).toBe(plainPhoto)
  })

  it.each(Object.entries(cameraData))('drops %s', (_name, data) => {
    const photo = atob(plainPhoto)
    expect(withoutCameraData(btoa(`${photo.slice(0, 2)}${data}${photo.slice(2)}`))).toBe(plainPhoto)
  })

  it('leaves a photo without camera data as it is', () => {
    expect(withoutCameraData(plainPhoto)).toBe(plainPhoto)
  })

  it('reads over more than one 0xFF before a marker', () => {
    const photo = atob(plainPhoto)
    expect(withoutCameraData(btoa(`${photo.slice(0, 2)}\xff\xff${photo.slice(2)}`))).toBe(plainPhoto)
  })

  it.each([
    ['nothing', ''],
    ['another format', btoa('\x89PNG\r\n')],
    ['a photo with no end', btoa(atob(plainPhoto).slice(0, -2))],
    ['a photo cut off in its camera data', btoa(`\xff\xd8${cameraData.exif.slice(0, 20)}`)],
    ['a segment of no length', btoa('\xff\xd8\xff\xe1\0\0\xff\xd9')],
    ['bytes between the segments', btoa(`\xff\xd8GPS${atob(plainPhoto).slice(2)}`)],
  ])('refuses %s', (_name, photo) => {
    expect(withoutCameraData(photo)).toBeNull()
  })
})

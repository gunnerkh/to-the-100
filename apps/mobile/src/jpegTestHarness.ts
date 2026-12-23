// Small JPEGs for tests: real segments, no real picture.

const segment = (code: number, content: string) => {
  const length = content.length + 2
  return `\xff${String.fromCharCode(code, length >> 8, length & 0xff)}${content}`
}

export const cameraData = {
  exif: segment(0xe1, 'Exif\0\0GPS 40.4093N 49.8671E 2026:12:23 13:05 PhoneMaker'),
  xmp: segment(0xe1, 'http://ns.adobe.com/xap/1.0/\0<photoshop:City>Baku</photoshop:City>'),
  iptc: segment(0xed, 'Photoshop 3.0\x008BIM Baku'),
  secondImage: segment(0xe2, 'MPF\0 second image'),
  thumbnail: segment(0xe0, 'JFXX\0 small picture'),
  comment: segment(0xfe, 'taken at home'),
}

const jfif = segment(0xe0, 'JFIF\0\x01\x01\0\0\x01\0\x01\0\0')
const colourProfile = segment(0xe2, 'ICC_PROFILE\0\x01\x01 sRGB')
const adobe = segment(0xee, 'Adobe\0\x64\0\0\0\0\x01')
const tables = segment(0xdb, '\0table')
// With an escaped 0xFF and a restart marker: both belong to the picture.
const scan = `${segment(0xda, '\x01\x01\0\0\x3f\0')}picture\xff\0more\xff\xd0rest`
const secondScan = `${segment(0xda, '\x01\x01\0\x01\x3f\0')}finer`

const jpeg = (extra: string, afterTheFirstScan = '', afterTheEnd = '') =>
  btoa(`\xff\xd8${jfif}${extra}${colourProfile}${adobe}${tables}${scan}${afterTheFirstScan}${secondScan}\xff\xd9${afterTheEnd}`)

export const plainPhoto = jpeg('')
/** The same photo with a place, a time and a phone model, in every spot a camera uses. */
export const photoWithCameraData = jpeg(Object.values(cameraData).join(''), cameraData.comment, 'PhoneMaker video')

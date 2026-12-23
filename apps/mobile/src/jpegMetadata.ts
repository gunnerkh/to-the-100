// A JPEG is a list of segments: a marker (0xFF and a code), a length and the content. The picture follows "start of
// scan". Camera data (place, time, phone model) sits in the APP segments and comments.
const marker = { start: 0xd8, end: 0xd9, startOfScan: 0xda, app0: 0xe0, app2: 0xe2, app14: 0xee, app15: 0xef, comment: 0xfe }

// What a decoder needs for the size and the colours. Everything else in APP0-APP15 goes: Exif, XMP, IPTC, a second image.
const neededApps: Readonly<Record<number, string>> = { [marker.app0]: 'JFIF\0', [marker.app2]: 'ICC_PROFILE\0', [marker.app14]: 'Adobe' }

const isRestart = (code: number) => code >= 0xd0 && code <= 0xd7

const isNeeded = (code: number, content: string): boolean => {
  if (code === marker.comment) return false
  if (code < marker.app0 || code > marker.app15) return true
  const name = neededApps[code]
  return name !== undefined && content.startsWith(name)
}

// The next marker after the picture data at `from`: 0xFF followed by 0x00 or a restart code belongs to the picture.
const endOfScan = (bytes: string, from: number): number => {
  let at = bytes.indexOf('\xff', from)
  while (at !== -1 && (bytes.charCodeAt(at + 1) === 0 || isRestart(bytes.charCodeAt(at + 1)))) at = bytes.indexOf('\xff', at + 2)
  return at === -1 ? bytes.length : at
}

/**
 * The same JPEG (base64) without camera data: no place, time, phone model, comment or anything after the picture
 * (RF-158). Resizing already drops these, because both phones draw the photo again; this keeps it true whatever the
 * library does. Null when it isn't a whole JPEG: such a photo is not sent.
 */
export const withoutCameraData = (base64: string): string | null => {
  const bytes = atob(base64)
  if (bytes.charCodeAt(0) !== 0xff || bytes.charCodeAt(1) !== marker.start) return null
  const kept = [bytes.slice(0, 2)]
  let at = 2
  while (at + 3 < bytes.length || bytes.charCodeAt(at + 1) === marker.end) {
    if (bytes.charCodeAt(at) !== 0xff) return null
    const code = bytes.charCodeAt(at + 1)
    // A marker may have more than one 0xFF before its code.
    if (code === 0xff) {
      at += 1
      continue
    }
    if (code === marker.end) return btoa([...kept, bytes.slice(at, at + 2)].join(''))
    const contentEnd = at + 2 + bytes.charCodeAt(at + 2) * 256 + bytes.charCodeAt(at + 3)
    if (contentEnd < at + 4 || contentEnd > bytes.length) return null
    const end = code === marker.startOfScan ? endOfScan(bytes, contentEnd) : contentEnd
    if (isNeeded(code, bytes.slice(at + 4, at + 20))) kept.push(bytes.slice(at, end))
    at = end
  }
  return null
}

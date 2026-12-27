// Times the server wrote, compared to the microsecond (a Date keeps milliseconds only). As a number: exact until the
// year 2255.

const instantPattern = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}:\d{2})$/

/** Microseconds since 1970, or null when it is not a time with an offset. */
export const toMicroseconds = (value: string): number | null => {
  const [, seconds, fraction = '', offset] = instantPattern.exec(value) ?? []
  const milliseconds = Date.parse(`${seconds}${offset}`)
  return Number.isNaN(milliseconds) ? null : milliseconds * 1000 + Number(fraction.padEnd(6, '0'))
}

/** The way the server writes the time in a download position: "2026-12-27T09:00:00.123456Z". */
export const fromMicroseconds = (value: number): string => {
  const iso = new Date(Math.floor(value / 1000)).toISOString()
  return `${iso.slice(0, -1)}${String(value % 1000).padStart(3, '0')}Z`
}

/**
 * Whether the phone wrote this time, not the server: `toISOString` ends in "Z", the server's rows in "+00:00". Only for a
 * row's `updated_at`; a download position also ends in "Z".
 */
export const isPhoneStamp = (updatedAt: string): boolean => updatedAt.endsWith('Z') || toMicroseconds(updatedAt) === null

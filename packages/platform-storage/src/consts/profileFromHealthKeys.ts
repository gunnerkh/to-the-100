/** The details of a profile that the health app can have. The names are those of `ProfileFields`. */
export const profileFromHealthDetails = ['birthYear', 'sex', 'heightCm', 'wheelchair'] as const

export type ProfileFromHealthDetail = (typeof profileFromHealthDetails)[number]

/** `sync_state` key: the person answered the card in Profile about this detail (profileFromHealthMarks.ts). */
export const profileFromHealthKey = (detail: ProfileFromHealthDetail): string => `profile.fromHealth.${detail}`

import type { ProfileAnswers } from './onboardingAnswers'

// The answers with a page of their own (docs/design/profile.md 1).
export type ProfileField = 'birthYear' | 'sex' | 'height' | 'wheelchair'

/** The rows of Profile that open a page: the fields above, the two lists and the alcohol answer. */
export type ProfileRowId = ProfileField | 'weight' | 'waist' | 'alcohol'

export type ProfileChange = Partial<Pick<ProfileAnswers, 'birthYear' | 'sex' | 'heightCm' | 'wheelchair' | 'hideWeight'>>

/** Saves a change made after setup, `null` clears. False: nothing was saved (`editProfile` in useOnboarding). */
export type SaveProfile = (change: ProfileChange) => Promise<boolean>

const profileFields: readonly ProfileField[] = ['birthYear', 'sex', 'height', 'wheelchair']

export const isProfileField = (value: unknown): value is ProfileField => profileFields.some((field) => field === value)

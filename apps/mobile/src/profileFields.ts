import type { ProfileAnswers } from './onboardingAnswers'

// The answers of Profile's first card (docs/design/profile.md 1). Weight, waist and the switch that hides them, tobacco and
// alcohol have their own places.
export type ProfileField = 'birthYear' | 'sex' | 'height' | 'wheelchair'

export type ProfileChange = Partial<Pick<ProfileAnswers, 'birthYear' | 'sex' | 'heightCm' | 'wheelchair'>>

/** Saves a change made after setup, `null` clears. False: nothing was saved (`editProfile` in useOnboarding). */
export type SaveProfile = (change: ProfileChange) => Promise<boolean>

const profileFields: readonly ProfileField[] = ['birthYear', 'sex', 'height', 'wheelchair']

export const isProfileField = (value: unknown): value is ProfileField => profileFields.some((field) => field === value)

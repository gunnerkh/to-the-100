import type { ProfileAnswers } from './onboardingAnswers'

// The answers of Profile's first card (docs/design/profile.md 1). Weight, waist and the switch that hides them, tobacco and
// alcohol have their own places.
export type ProfileField = 'birthYear' | 'sex' | 'height' | 'wheelchair'

export type ProfileChange = Partial<Pick<ProfileAnswers, 'birthYear' | 'sex' | 'heightCm' | 'wheelchair'>>

/** Saves a change made after setup, `null` clears. False: nothing was saved (`editProfile` in useOnboarding). */
export type SaveProfile = (change: ProfileChange) => Promise<boolean>

const profileFields: readonly ProfileField[] = ['birthYear', 'sex', 'height', 'wheelchair']

const isProfileField = (value: unknown): value is ProfileField => profileFields.some((field) => field === value)

// A row of Profile that opens a page: the fields above, and the tobacco answer, which is saved in its own row (tobaccoEdit).
export type ProfilePage = ProfileField | 'tobacco'

export const isProfilePage = (value: unknown): value is ProfilePage => value === 'tobacco' || isProfileField(value)

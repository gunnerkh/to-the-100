import type { ProfileAnswers } from './onboardingAnswers'

// The answers of Profile's first card (docs/design/profile.md 1). Weight, waist and the switch that hides them, tobacco and
// alcohol have their own places.
export type ProfileField = 'birthYear' | 'sex' | 'height' | 'wheelchair'

export type ProfileChange = Partial<Pick<ProfileAnswers, 'birthYear' | 'sex' | 'heightCm' | 'wheelchair'>>

/**
 * Saves a change made in Me: in the account's profile row and in the answers on this phone, both or none. False: nothing was
 * saved. The score and the low-weight protection are worked out again from the answers. `null` clears.
 */
// TODO(Sulaman): build it on RF-210 R3, then add the routes /profile and /profile/[field].
export type SaveProfile = (change: ProfileChange) => Promise<boolean>

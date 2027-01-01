import type { ProfileAnswers } from './onboardingAnswers'

// The answers with a page of their own (docs/design/profile.md 1).
export type ProfileField = 'birthYear' | 'sex' | 'height' | 'wheelchair'

// The pages at /profile/<field>: the fields above, and the tobacco answer, which is saved in its own row (tobaccoEdit).
export type ProfilePage = ProfileField | 'tobacco'

/** Every row of Profile that opens a page. Weight, waist and alcohol have routes of their own. */
export type ProfileRowId = ProfilePage | 'weight' | 'waist' | 'alcohol'

export type ProfileChange = Partial<Pick<ProfileAnswers, 'birthYear' | 'sex' | 'heightCm' | 'wheelchair' | 'hideWeight'>>

/**
 * For "Save" on Profile's card of details found in the health app (docs/design/profile.md 10): the erase count from before they
 * were read. The save then also marks each detail as answered, and needs the health agreement for all of them.
 */
export type FromHealthApp = { healthEraseCount: number }

/**
 * Saves a change made after setup, `null` clears. False: nothing was saved (`editProfile` in useOnboarding). Rejects when the
 * health agreement refused it (`healthSaveRefusalOf`), and `fromHealthApp` also after an erase (`isHealthErasedError`).
 */
export type SaveProfile = (change: ProfileChange, fromHealthApp?: FromHealthApp) => Promise<boolean>

/** Only a new answer about the wheelchair is health information; taking one away is always allowed (RF-250). */
export const needsHealthAgreement = ({ wheelchair }: ProfileChange): boolean => wheelchair !== undefined && wheelchair !== null

const profileFields: readonly ProfileField[] = ['birthYear', 'sex', 'height', 'wheelchair']

const isProfileField = (value: unknown): value is ProfileField => profileFields.some((field) => field === value)

export const isProfilePage = (value: unknown): value is ProfilePage => value === 'tobacco' || isProfileField(value)

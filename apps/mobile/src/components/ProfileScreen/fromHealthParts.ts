import type { TranslationKey } from '@tothe100/core-i18n'
import type { HealthProfileDetail, HealthProfileDetails } from '@tothe100/platform-health'
import type { TFunction } from 'i18next'
import type { NumberQuestion } from '../../measureCheck'
import { measureText, typedFrom, type LengthUnit, type TypedMeasure } from '../../measureUnits'
import type { ProfileAnswers } from '../../onboardingAnswers'
import type { ProfileChange, ProfileField } from '../../profileFields'
import { checkProfileNumber } from '../../profileNumbers'
import { sexLabelKeys } from './consts'

/** One detail on Profile's card of details found in the health app. */
export type FromHealthPart = {
  detail: HealthProfileDetail
  field: ProfileField
  labelKey: TranslationKey
  value: string
  // What stands above the buttons: what is in the profile now, or what a wheelchair answer means for Activity.
  note: string | null
  // What "Save" stores, and the question that comes first, as if the person had typed it.
  change: ProfileChange
  question: NumberQuestion | null
}

export type FromHealthPartsInput = {
  details: HealthProfileDetails
  profile: ProfileAnswers
  unit: LengthUnit
  now: Date
  t: TFunction
  language: string
}

/** The parts the card shows, in the order of Profile's rows (docs/design/profile.md 10, the table). */
export const fromHealthPartsOf = ({ details, profile, unit, now, t, language }: FromHealthPartsInput): FromHealthPart[] => {
  const replaces = (current: string | null) => (current === null ? null : t('profile.fromHealth.replaces', { value: current }))
  const check = (field: 'birthYear' | 'height', typed: TypedMeasure) => {
    const shownUnit = field === 'height' ? unit : null
    const checked = checkProfileNumber(field, { typed, typedUnit: shownUnit, unit: shownUnit, isHidden: false, now, t, language })
    if (checked.outcome === 'save') return { value: checked.value, question: null }
    return checked.outcome === 'ask' ? { value: checked.value, question: checked.question } : null
  }

  const birthYearPart = (year: number): FromHealthPart[] => {
    const value = String(year)
    const current = profile.birthYear === null ? null : String(profile.birthYear)
    const checked = check('birthYear', { main: value, inches: '' })
    if (checked === null || value === current) return []
    return [{ detail: 'birthYear', field: 'birthYear', labelKey: 'onboarding.profile.birthYear', value, note: replaces(current), change: { birthYear: checked.value }, question: checked.question }]
  }

  const sexPart = (sex: 'female' | 'male'): FromHealthPart[] => {
    // "Prefer not to say" is an answer, and it stays.
    if (profile.sex === sex || profile.sex === 'unspecified') return []
    const value = t(sexLabelKeys[sex])
    const current = profile.sex === null ? null : t(sexLabelKeys[profile.sex])
    return [{ detail: 'sex', field: 'sex', labelKey: 'onboarding.profile.sex', value, note: replaces(current), change: { sex }, question: null }]
  }

  const heightPart = (heightCm: number): FromHealthPart[] => {
    const shown = (cm: number) => measureText(t, typedFrom(cm, unit, language), unit, language)
    const value = shown(heightCm)
    const current = profile.heightCm === null ? null : shown(profile.heightCm)
    const checked = check('height', typedFrom(heightCm, unit, language))
    if (checked === null || value === current) return []
    return [{ detail: 'heightCm', field: 'height', labelKey: 'onboarding.profile.height', value, note: replaces(current), change: { heightCm: checked.value }, question: checked.question }]
  }

  const wheelchairPart = (wheelchair: boolean): FromHealthPart[] => {
    // The person's own answer isn't questioned, also not when the health app says something else.
    if (profile.wheelchair !== null) return []
    const value = t(wheelchair ? 'common.yes' : 'common.no')
    const note = t(wheelchair ? 'pillar.activity.wheelchair.notMeasured' : 'profile.fromHealth.wheelchairNo')
    return [{ detail: 'wheelchair', field: 'wheelchair', labelKey: 'profile.wheelchair.row', value, note, change: { wheelchair }, question: null }]
  }

  return [
    ...(details.birthYear === null ? [] : birthYearPart(details.birthYear)),
    ...(details.sex === null ? [] : sexPart(details.sex)),
    ...(details.heightCm === null ? [] : heightPart(details.heightCm)),
    ...(details.wheelchair === null ? [] : wheelchairPart(details.wheelchair)),
  ]
}

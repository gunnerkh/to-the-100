import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Keyboard, type ViewInstance } from 'react-native'
import type { MeasureKind } from '../../consts'
import { cleanNumberText, decimalSeparatorFor, numberText } from '../../healthNumberEntry'
import { useAreasToAdd, useEntrySave, useOnboarding, useWeeklyReview } from '../../hooks'
import { healthNumbersToast } from '../HealthNumbers'
import { MeasureField } from '../MeasureField'
import { AppText } from '../OnboardingParts'
import { ValueCheckDialog } from '../ValueCheckDialog'
import { EntryFooter, EntryStatus } from './EntryFooter'
import { EntryFrame } from './EntryFrame'
import type { EntryProps } from './types'

const titleKeys = { height: 'onboarding.profile.height', weight: 'weeklyReview.weight.title', waist: 'weeklyReview.waist.title' } as const
const refusedKeys = { height: 'valueCheck.heightRefused', weight: 'valueCheck.weightRefused', waist: 'valueCheck.waistRefused' } as const
const unitKeys = { height: 'weeklyReview.waist.unitCm', weight: 'weeklyReview.weight.unitKg', waist: 'weeklyReview.waist.unitCm' } as const
const unitA11yKeys = { height: 'settings.units.cmA11y', weight: 'settings.units.kgA11y', waist: 'settings.units.cmA11y' } as const

export type MeasureEntryProps = EntryProps & {
  kind: MeasureKind
  // Without the agreement nothing shows. The window stays mounted, closed (AppModal).
  isShown: boolean
}

// One height, weight or waist, in kg or cm (profile 5). Save: an empty field, then a refused number, then "Is this
// right?", then saved.
export const MeasureEntry = ({ kind, isShown, onSaved, onBack }: MeasureEntryProps) => {
  const { t, i18n } = useTranslation()
  const { save } = useAreasToAdd()
  const { answers } = useOnboarding()
  const { eraseCountNow } = useWeeklyReview()
  const { run, message, show, clear } = useEntrySave()
  const separator = decimalSeparatorFor(i18n.language)
  const { heightCm, hideWeight } = answers.profile
  const isHidden = hideWeight && kind !== 'height'
  // A weight is always a new one. The height is a fact to correct.
  const [text, setText] = useState(() => (kind === 'height' && heightCm !== null ? numberText(heightCm, i18n.language) : ''))
  const [isRefused, setRefused] = useState(false)
  const [asked, setAsked] = useState<number | null>(null)
  const [isAsking, setAsking] = useState(false)
  // A number typed before a health erase is dropped, one typed after it is saved.
  const typedAtEraseCount = useRef(eraseCountNow())
  const saveRef = useRef<ViewInstance | null>(null)
  const unit = t(unitKeys[kind])

  // The screen goes with its window: the focus must not come back here.
  const leaveSaved = () => {
    saveRef.current = null
    if (isHidden) healthNumbersToast.show('common.saved')
    onSaved()
  }

  const saveNumber = (value: number, isConfirmed: boolean) =>
    run(async () => {
      const result = await save.measure(kind, value, { isConfirmed, typedAtEraseCount: typedAtEraseCount.current })
      setRefused(result === 'refused')
      if (result === 'saved') leaveSaved()
      else if (result === 'ask') {
        Keyboard.dismiss()
        setAsked(value)
        setAsking(true)
      } else show(result === 'refused' ? t(refusedKeys[kind], { unit }) : t('common.saveError'))
    })

  const pressSave = () => {
    clear()
    const value = Number(text.replace(',', '.'))
    if (text.trim() === '' || !Number.isFinite(value)) show(t('profile.needValue'))
    else saveNumber(value, false)
  }

  const confirm = () => {
    setAsking(false)
    if (asked !== null) saveNumber(asked, true)
  }

  return (
    <>
      {isShown ? (
        <EntryFrame testID={`area.add.${kind}`} onBack={onBack} footer={<EntryFooter onSave={pressSave} message={null} saveRef={saveRef} />}>
          <AppText variant="title">{t(titleKeys[kind])}</AppText>
          <MeasureField
            label={t(titleKeys[kind])}
            unitLabel={unit}
            unitA11y={t(unitA11yKeys[kind])}
            value={text}
            onChangeText={(typed) => {
              setText(cleanNumberText(typed, null, separator))
              typedAtEraseCount.current = eraseCountNow()
              setRefused(false)
              clear()
            }}
            isHidden={isHidden}
            isOutlined={isRefused}
            autoFocus
            testID="area.add.field"
          />
          <EntryStatus message={message} />
        </EntryFrame>
      ) : null}
      <ValueCheckDialog
        visible={isShown && isAsking}
        shownValue={asked === null || isHidden ? null : `${numberText(asked, i18n.language)} ${unit}`}
        onConfirm={confirm}
        onChange={() => setAsking(false)}
        returnFocusRef={saveRef}
      />
    </>
  )
}

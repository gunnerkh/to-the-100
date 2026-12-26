import type { ComponentRef, Ref } from 'react'
import { useTranslation } from 'react-i18next'
import type { Text } from 'react-native'
import type { FocusRef } from '../../accessibilityFocus'
import { ConfirmDialog } from '../ConfirmDialog'
import { AppText, PrimaryButton, SecondaryButton } from '../OnboardingParts'

export type ValueCheckContentProps = {
  // "172 kg". Null while weight numbers are hidden: the window then says so.
  shownValue: string | null
  onConfirm: () => void
  // "Change it", Android Back: back to the field, with its number.
  onChange: () => void
  titleRef?: Ref<ComponentRef<typeof Text>>
}

export const ValueCheckContent = ({ shownValue, onConfirm, onChange, titleRef }: ValueCheckContentProps) => {
  const { t } = useTranslation()
  return (
    <>
      <AppText variant="question" ref={titleRef}>
        {t('valueCheck.title')}
      </AppText>
      <AppText>{shownValue === null ? t('valueCheck.bodyHidden') : t('valueCheck.body', { value: shownValue })}</AppText>
      <PrimaryButton label={t('valueCheck.confirm')} onPress={onConfirm} testID="valueCheck.window.confirm" />
      <SecondaryButton label={t('valueCheck.change')} onPress={onChange} testID="valueCheck.window.change" />
    </>
  )
}

export type ValueCheckDialogProps = Omit<ValueCheckContentProps, 'titleRef'> & {
  visible: boolean
  returnFocusRef: FocusRef
}

// "Is this right?" for a height, weight or waist outside what `checkMeasure` saves without asking. It gives no reason and
// no limit (Dr. Fatima's step 1 rulings, 3.1). Always mounted, with `visible` (AppModal).
export const ValueCheckDialog = ({ visible, returnFocusRef, ...content }: ValueCheckDialogProps) => (
  <ConfirmDialog visible={visible} onCancel={content.onChange} returnFocusRef={returnFocusRef} testID="valueCheck.window">
    <ValueCheckContent {...content} />
  </ConfirmDialog>
)

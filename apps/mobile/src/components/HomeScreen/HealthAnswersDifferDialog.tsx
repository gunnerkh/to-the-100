import { useTranslation } from 'react-i18next'
import type { FocusRef } from '../../accessibilityFocus'
import { useHealthAnswersDiffer } from '../../hooks'
import { ConfirmDialog } from '../ConfirmDialog'
import { AppText, PrimaryButton } from '../OnboardingParts'

export type HealthAnswersDifferDialogProps = {
  // Nothing on the screen opened it, so the focus goes to Home.
  returnFocusRef: FocusRef
}

/** Two answers about health information differ and nobody can tell which came last, so its use is off (RF-226). */
export const HealthAnswersDifferDialog = ({ returnFocusRef }: HealthAnswersDifferDialogProps) => {
  const { t } = useTranslation()
  const { isShown, close } = useHealthAnswersDiffer()
  return (
    <ConfirmDialog visible={isShown} onCancel={close} returnFocusRef={returnFocusRef} testID="home.answersDiffer">
      <AppText>{t('me.privacy.healthOff.answersDiffer')}</AppText>
      <PrimaryButton label={t('common.ok')} onPress={close} testID="home.answersDiffer.ok" />
    </ConfirmDialog>
  )
}

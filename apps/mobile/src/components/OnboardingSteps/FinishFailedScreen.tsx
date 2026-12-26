import { useTranslation } from 'react-i18next'
import { deletingLineDelayMs } from '../../consts'
import { useDelayedFlag, type Notice } from '../../hooks'
import { LoadingLine, OnboardingFrame, PrimaryButton, StatusMessage } from '../OnboardingParts'

export type FinishFailedScreenProps = {
  notice: Notice
  isBusy: boolean
  onTryAgain: () => void
}

// Signed in, but finishing setup failed (Dr. Fatima, step 1 rulings 5.11). In place of the save step or the step before
// it, with health information on or off. Only these texts are true in every case, so nothing else is here.
export const FinishFailedScreen = ({ notice, isBusy, onTryAgain }: FinishFailedScreenProps) => {
  const { t } = useTranslation()
  const showsBusyLine = useDelayedFlag(isBusy, deletingLineDelayMs)
  return (
    <OnboardingFrame
      testID="onboarding.finishFailed"
      title={t('onboarding.save.phoneOnly.title')}
      isBusy={isBusy}
      // The message below says it.
      hidesSaveError
      saveErrorReading="never"
      footer={
        <>
          {showsBusyLine ? <LoadingLine testID="onboarding.finishFailed.busy" /> : null}
          <PrimaryButton label={t('common.tryAgain')} onPress={onTryAgain} testID="onboarding.finishFailed.tryAgain" isBusy={isBusy} />
        </>
      }
    >
      <StatusMessage text={t('onboarding.save.finishError')} notice={notice} testID="onboarding.finishFailed.message" />
    </OnboardingFrame>
  )
}

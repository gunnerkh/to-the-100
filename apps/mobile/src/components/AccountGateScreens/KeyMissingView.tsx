import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CoverRetryView, type CoverRetryViewProps } from './CoverRetryView'

export type KeyMissingViewProps = Pick<CoverRetryViewProps, 'isRetrying' | 'onTryAgain' | 'onNeedHelp' | 'isBackFromNeedHelp'> & {
  /** Only after the second step: this deletes what the app has saved on the phone. */
  onStartOver: () => void
}

// The database is on the phone but its key is gone (RF-191), for example after a restore from a backup. "Try again" can't
// help then, so the person may start again. Both steps are inside the cover: a dialog could open behind it.
export const KeyMissingView = ({ onStartOver, isBackFromNeedHelp = false, ...props }: KeyMissingViewProps) => {
  const { t } = useTranslation()
  const [step, setStep] = useState<'shown' | 'confirm' | 'cancelled'>('shown')
  if (step === 'confirm') {
    const testID = 'me.keyMissing.confirm'
    return (
      <CoverRetryView
        {...props}
        key="confirm"
        title={t('account.keyMissing.confirmTitle')}
        body={t('account.keyMissing.confirmBody')}
        readsBodyWithTitle
        main={{ label: t('account.keyMissing.confirm'), onPress: onStartOver, testID: `${testID}.delete` }}
        link={{ label: t('account.signOut.cancel'), onPress: () => setStep('cancelled'), testID: `${testID}.cancel` }}
        testID={testID}
      />
    )
  }
  return (
    <CoverRetryView
      {...props}
      key="shown"
      isBackFromNeedHelp={isBackFromNeedHelp && step === 'shown'}
      title={t('account.keyMissing.title')}
      body={t('account.keyMissing.body')}
      main={{ label: t('account.keyMissing.startOver'), onPress: () => setStep('confirm'), testID: 'me.keyMissing.startOver' }}
      testID="me.keyMissing"
    />
  )
}

import { useTranslation } from 'react-i18next'
import { startOverTapDelayMs } from '../../consts'
import { useDelayedFlag } from '../../hooks'
import { CoverRetryView, type CoverRetryViewProps } from './CoverRetryView'

/** `cancelled`: back from `confirm`, so the title is said again. */
export type KeyMissingStep = 'shown' | 'confirm' | 'cancelled'

export type KeyMissingViewProps = Pick<CoverRetryViewProps, 'isRetrying' | 'onTryAgain' | 'onNeedHelp' | 'isBackFromNeedHelp'> & {
  /** Why it can't be opened: only the first step's text differs. */
  reason: 'keyMissing' | 'damaged'
  /** Only after the second step: this deletes what the app has saved on the phone. */
  onStartOver: () => void
  /** Kept by the caller, because Android Back goes from `confirm` to `cancelled`. */
  step: KeyMissingStep
  onStep: (step: KeyMissingStep) => void
  /** A build where people can sign in: the second step also says what stays in an account. */
  hasAccounts: boolean
}

// The database is on the phone but its key is gone (RF-191), for example after a restore from a backup, or its file can't be
// read (MOB-006). "Try again" is unlikely to help then, so the person may start again. Both steps are inside the cover: a dialog could open behind it.
export const KeyMissingView = ({ reason, onStartOver, step, onStep, hasAccounts, isBackFromNeedHelp = false, ...props }: KeyMissingViewProps) => {
  const { t } = useTranslation()
  const takesTaps = useDelayedFlag(step === 'confirm', startOverTapDelayMs)
  if (step === 'confirm') {
    const testID = 'me.keyMissing.confirm'
    return (
      <CoverRetryView
        {...props}
        key="confirm"
        title={t('account.keyMissing.confirmTitle')}
        body={t(hasAccounts ? 'account.keyMissing.confirmBodyWithAccounts' : 'account.keyMissing.confirmBody')}
        saysFirstParagraph
        // Both ignore the second tap of a double tap on "Start again". Not marked as disabled in that second: a screen
        // reader would say so and not take it back.
        main={{
          label: t('account.signOut.cancel'),
          onPress: () => {
            if (takesTaps) onStep('cancelled')
          },
          testID: `${testID}.cancel`,
        }}
        secondButton={{
          label: t('account.keyMissing.confirm'),
          onPress: () => {
            if (takesTaps) onStartOver()
          },
          testID: `${testID}.delete`,
        }}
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
      body={t(reason === 'damaged' ? 'account.damaged.body' : 'account.keyMissing.body')}
      main={{ label: t('account.keyMissing.startOver'), onPress: () => onStep('confirm'), testID: 'me.keyMissing.startOver' }}
      testID="me.keyMissing"
    />
  )
}

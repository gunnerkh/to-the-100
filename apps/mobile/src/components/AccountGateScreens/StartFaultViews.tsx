import { useTranslation } from 'react-i18next'
import { useOpenStore } from '../OnboardingParts'
import { CoverRetryView, type CoverRetryViewProps } from './CoverRetryView'

export type StartFaultViewProps = Pick<CoverRetryViewProps, 'isRetrying' | 'onTryAgain' | 'onNeedHelp' | 'isBackFromNeedHelp'>

// The database needs a newer app (other-screens 3, MOB-006). Never offers a deletion: what is saved may be sound.
export const NeedsUpdateView = (props: StartFaultViewProps) => {
  const { t } = useTranslation()
  const store = useOpenStore()
  return (
    <CoverRetryView
      {...props}
      title={t('account.needsUpdate.title')}
      body={t('account.needsUpdate.body')}
      main={store ? { ...store, testID: 'me.needsUpdate.openStore' } : undefined}
      testID="me.needsUpdate"
    />
  )
}

// The phone has no space left, so the database can't open (other-screens 3, MOB-006).
export const PhoneFullView = (props: StartFaultViewProps) => {
  const { t } = useTranslation()
  return <CoverRetryView {...props} title={t('account.phoneFull.title')} body={t('account.phoneFull.body')} testID="me.phoneFull" />
}

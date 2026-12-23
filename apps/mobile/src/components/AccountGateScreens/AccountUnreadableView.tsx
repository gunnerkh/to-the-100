import { useTranslation } from 'react-i18next'
import { CoverRetryView, type CoverRetryViewProps } from './CoverRetryView'

export type AccountUnreadableViewProps = Pick<CoverRetryViewProps, 'isRetrying' | 'onTryAgain' | 'onNeedHelp' | 'isBackFromNeedHelp'>

// "To-the-100 can't open right now" (other-screens 3, RF-126): the phone can't tell whose information it holds.
export const AccountUnreadableView = (props: AccountUnreadableViewProps) => {
  const { t } = useTranslation()
  return <CoverRetryView {...props} title={t('account.unreadable.title')} body={t('account.unreadable.body')} testID="me.accountUnreadable" />
}

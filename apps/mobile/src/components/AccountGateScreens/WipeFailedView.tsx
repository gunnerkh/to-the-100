import { useTranslation } from 'react-i18next'
import type { WipeMode } from '../../sync'
import { CoverRetryView, type CoverRetryViewProps } from './CoverRetryView'

export type WipeFailedViewProps = Pick<CoverRetryViewProps, 'isRetrying' | 'onTryAgain' | 'onNeedHelp' | 'isBackFromNeedHelp'> & {
  mode: WipeMode
}

// Never `account.unreadable.body`: it asks people to keep the app so that nothing is lost. After a sign-out or the
// mismatch delete the account still exists, so only a deletion says "Your account is deleted".
const textKeys = {
  deleteAccount: { title: 'me.privacy.deleteAccount.wipeFailedTitle', body: 'me.privacy.deleteAccount.wipeFailedBody' },
  signOut: { title: 'account.unreadable.title', body: 'account.signOut.wipeFailed' },
  keepSession: { title: 'account.unreadable.title', body: 'account.mismatch.wipeFailed' },
} as const

// When deleting from this phone fails (other-screens 3, RF-145), whatever started it.
export const WipeFailedView = ({ mode, ...props }: WipeFailedViewProps) => {
  const { t } = useTranslation()
  return <CoverRetryView {...props} title={t(textKeys[mode].title)} body={t(textKeys[mode].body)} readsBodyWithTitle testID="me.wipeFailed" />
}

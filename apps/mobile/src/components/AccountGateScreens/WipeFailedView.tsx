import { useTranslation } from 'react-i18next'
import type { WipeMode } from '../../sync'
import { CoverRetryView, type CoverRetryViewProps } from './CoverRetryView'

export type WipeFailedViewProps = Pick<CoverRetryViewProps, 'isRetrying' | 'onTryAgain' | 'onNeedHelp' | 'isBackFromNeedHelp'> & {
  mode: WipeMode
  // A health erase may still have to be sent from this phone (RF-183).
  mayEraseWait: boolean
}

// Never `account.unreadable.body`: it asks people to keep the app so that nothing is lost. After a sign-out or the
// mismatch delete the account still exists, so only a deletion says "Your account is deleted". `shortBody` is `body` without
// "Deleting the app also removes this information.": that could stop the erase. Nothing here says why the sentence is
// missing, because the reader may not be the person who asked for the erase (Dr. Fatima, RF-183).
const textKeys = {
  deleteAccount: { title: 'me.privacy.deleteAccount.wipeFailedTitle', body: 'me.privacy.deleteAccount.wipeFailedBody', shortBody: 'me.privacy.deleteAccount.wipeFailedBodyServerPending' },
  signOut: { title: 'account.unreadable.title', body: 'account.signOut.wipeFailed', shortBody: 'account.signOut.wipeFailedServerPending' },
  startOver: { title: 'account.unreadable.title', body: 'account.keyMissing.wipeFailed', shortBody: 'account.keyMissing.wipeFailed' },
  keepSession: { title: 'account.unreadable.title', body: 'account.mismatch.wipeFailed', shortBody: 'account.mismatch.wipeFailedServerPending' },
} as const

// When deleting from this phone fails (other-screens 3, RF-145), whatever started it.
export const WipeFailedView = ({ mode, mayEraseWait, ...props }: WipeFailedViewProps) => {
  const { t } = useTranslation()
  const { title, body, shortBody } = textKeys[mode]
  return <CoverRetryView {...props} title={t(title)} body={t(mayEraseWait ? shortBody : body)} readsBodyWithTitle testID="me.wipeFailed" />
}

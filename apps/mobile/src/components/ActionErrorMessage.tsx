import { useTranslation } from 'react-i18next'
import type { ActionError } from '../hooks'
import { StatusMessage, StatusMessageRoom } from './OnboardingParts'

// "That didn't go through" under a button. Focus stays on the button; the text is read out each time.
export const ActionErrorMessage = ({ message, testID }: { message: ActionError['message']; testID: string }) => {
  const { t } = useTranslation()
  if (!message) return null
  const text = t('common.actionError')
  return message.isHidden ? <StatusMessageRoom text={text} /> : <StatusMessage text={text} notice={message.notice} testID={testID} />
}

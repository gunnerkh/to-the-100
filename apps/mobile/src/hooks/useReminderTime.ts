import { useTranslation } from 'react-i18next'
import { clockText } from '../clockTimes'
import { localeFor } from '../locale'
import { useOnboarding } from './useOnboarding'

/** Writes an "HH:MM" time for the app's language and the phone's region. */
export const useReminderTime = (): ((time: string) => string) => {
  const { i18n } = useTranslation()
  const { services } = useOnboarding()
  const locale = localeFor(i18n.language, services.region)
  return (time) => clockText(locale, time)
}

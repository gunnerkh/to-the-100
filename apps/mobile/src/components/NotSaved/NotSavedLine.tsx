import type { HealthSaveRefusal } from '@tothe100/platform-storage'
import { useTranslation } from 'react-i18next'
import type { Notice } from '../../hooks'
import { notSavedKeys } from '../../notSaved'
import { StatusMessage } from '../OnboardingParts'

// `notice`: a new one each time, so the same reason again is read again.
export type RefusedSave = { refusedAs: HealthSaveRefusal; notice: Notice }

/** For a page that stays after a refused save, in the place of its "Try again" line and never beside it (design README 7.1). */
export const NotSavedLine = ({ refused: { refusedAs, notice } }: { refused: RefusedSave }) => {
  const { t } = useTranslation()
  return <StatusMessage text={t(notSavedKeys[refusedAs])} notice={notice} testID="notSaved.line" />
}

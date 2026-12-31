import { useTranslation } from 'react-i18next'
import type { FocusRef } from '../../accessibilityFocus'
import type { EntryMessage } from '../../hooks'
import { keepWeekdayWhole } from '../../japaneseBreaks'
import { EntryStatus } from '../AreasToAddScreen'
import { ConfirmDialog } from '../ConfirmDialog'
import { AppText, PrimaryButton, SecondaryButton } from '../OnboardingParts'
import type { measureListKeys } from './consts'

export type MeasureDeleteDialogProps = {
  visible: boolean
  keys: (typeof measureListKeys)[keyof typeof measureListKeys]
  // Which one goes: "172 kg · Monday 14 December", with weights hidden the date alone.
  detail: string
  // What the delete does. A weight from the health app has its own text.
  body: string
  message: EntryMessage | null
  onKeep: () => void
  onDelete: () => void
  returnFocusRef: FocusRef
}

// "Delete this weight?" (profile.md 6, ruling 3.5): "Keep it" is the main button and comes first. Always mounted, with
// `visible` (AppModal). It stays open when the delete failed.
export const MeasureDeleteDialog = ({ visible, keys, detail, body, message, onKeep, onDelete, returnFocusRef }: MeasureDeleteDialogProps) => {
  const { t } = useTranslation()
  const drawnDetail = keepWeekdayWhole(detail)
  return (
    <ConfirmDialog visible={visible} onCancel={onKeep} returnFocusRef={returnFocusRef} testID={keys.window}>
      <AppText variant="question">{t(keys.deleteTitle)}</AppText>
      <AppText variant="strong" accessibilityLabel={drawnDetail === detail ? undefined : detail} testID={keys.detail}>
        {drawnDetail}
      </AppText>
      <AppText>{body}</AppText>
      <EntryStatus message={message} testID={keys.error} />
      <PrimaryButton label={t('profile.weights.keep')} onPress={onKeep} testID={keys.keep} />
      <SecondaryButton label={t('profile.weights.delete')} onPress={onDelete} testID={keys.confirm} />
    </ConfirmDialog>
  )
}

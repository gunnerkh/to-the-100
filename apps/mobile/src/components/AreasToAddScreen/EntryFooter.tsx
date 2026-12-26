import type { ComponentRef, Ref } from 'react'
import { useTranslation } from 'react-i18next'
import type { Pressable } from 'react-native'
import type { EntryMessage } from '../../hooks'
import { PrimaryButton, StatusMessage } from '../OnboardingParts'

export const EntryStatus = ({ message, testID = 'area.add.message' }: { message: EntryMessage | null; testID?: string }) =>
  message ? <StatusMessage text={message.text} notice={message.notice} testID={testID} /> : null

export type EntryFooterProps = { onSave: () => void; message: EntryMessage | null; saveRef?: Ref<ComponentRef<typeof Pressable>> }

export const EntryFooter = ({ onSave, message, saveRef }: EntryFooterProps) => {
  const { t } = useTranslation()
  return (
    <>
      <EntryStatus message={message} />
      <PrimaryButton ref={saveRef} label={t('common.save')} onPress={onSave} testID="area.add.save" />
    </>
  )
}

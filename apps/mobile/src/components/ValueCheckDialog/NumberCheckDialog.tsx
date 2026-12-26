import { useEffect, useRef, type ComponentRef, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import type { Text } from 'react-native'
import { focusOn, type FocusRef } from '../../accessibilityFocus'
import type { NumberQuestion } from '../../measureCheck'
import { ConfirmDialog } from '../ConfirmDialog'
import { AppText, SecondaryButton } from '../OnboardingParts'
import { ValueCheckContent } from './ValueCheckDialog'

export type NumberCheckDialogProps = {
  visible: boolean
  // Kept while the window closes. `id`: another question in the window that is already open gets the focus.
  question: (NumberQuestion & { id: string }) | null
  // "Yes, save it", and "Yes" to the age.
  onConfirm: () => void
  onNotAdult: () => void
  // "Change it", Android Back: back to the field, with its number.
  onChange: () => void
  returnFocusRef: FocusRef
}

type AgeContentProps = Pick<NumberCheckDialogProps, 'onConfirm' | 'onNotAdult'> & { titleRef: Ref<ComponentRef<typeof Text>> }

// Yes and No look the same, so that neither is suggested (profile 5).
const AgeContent = ({ onConfirm, onNotAdult, titleRef }: AgeContentProps) => {
  const { t } = useTranslation()
  return (
    <>
      <AppText variant="question" ref={titleRef}>
        {t('ageCheck.title')}
      </AppText>
      <SecondaryButton label={t('common.yes')} onPress={onConfirm} testID="ageCheck.window.yes" />
      <SecondaryButton label={t('common.no')} onPress={onNotAdult} testID="ageCheck.window.no" />
    </>
  )
}

// The questions before a birth year, height or weight is saved, one after the other in one window: iPhone can't open a
// window while another one closes. Always mounted, with `visible` (AppModal).
export const NumberCheckDialog = ({ visible, question, onConfirm, onNotAdult, onChange, returnFocusRef }: NumberCheckDialogProps) => {
  const titleRef = useRef<ComponentRef<typeof Text> | null>(null)
  const readId = useRef<string | null>(null)
  const id = visible ? (question?.id ?? null) : null
  useEffect(() => {
    const isNext = readId.current !== null && id !== null && readId.current !== id
    readId.current = id
    if (!isNext) return undefined
    const frame = focusOn(titleRef)
    return () => cancelAnimationFrame(frame)
  }, [id])
  return (
    <ConfirmDialog visible={visible} onCancel={onChange} returnFocusRef={returnFocusRef} testID={question?.kind === 'age' ? 'ageCheck.window' : 'valueCheck.window'}>
      {question?.kind === 'age' ? (
        <AgeContent onConfirm={onConfirm} onNotAdult={onNotAdult} titleRef={titleRef} />
      ) : (
        <ValueCheckContent shownValue={question?.shownValue ?? null} onConfirm={onConfirm} onChange={onChange} titleRef={titleRef} />
      )}
    </ConfirmDialog>
  )
}

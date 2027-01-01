import { useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View, type Text, type ViewInstance } from 'react-native'
import { focusOn, type FocusRef } from '../../accessibilityFocus'
import { minTapTarget, spacing } from '../../consts'
import { useEntrySave, useReadOnShow, useThemeColors } from '../../hooks'
import { keepFromHealthWhole } from '../../japaneseBreaks'
import type { NumberQuestion } from '../../measureCheck'
import { AppText, StatusMessage } from '../OnboardingParts'
import { NumberCheckDialog } from '../ValueCheckDialog'
import { FromHealthButtons } from './FromHealthButtons'
import type { FromHealthPart } from './fromHealthParts'
import { joinSentences } from './joinSentences'

export type FromHealthResult = 'saved' | 'notSaved'

export type FromHealthItemProps = {
  part: FromHealthPart
  // Null until the person answered.
  result: FromHealthResult | null
  // False: it wasn't saved. True: answered, or the card is gone.
  onSave: () => Promise<boolean>
  onDontSave: () => Promise<boolean>
}

// One detail of the card: read as one element, then its two buttons. Nothing is saved without a tap.
export const FromHealthItem = ({ part, result, onSave, onDontSave }: FromHealthItemProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const { run, message, show, clear } = useEntrySave()
  const [question, setQuestion] = useState<(NumberQuestion & { id: string }) | null>(null)
  const [isAsking, setAsking] = useState(false)
  const saveRef = useRef<ViewInstance | null>(null)
  const resultRef = useRef<ComponentRef<typeof Text> | null>(null)
  // Where the focus goes once iPhone has closed the question: "Save" can be gone by then.
  const returnFocusRef: FocusRef = {
    get current() {
      return resultRef.current ?? saveRef.current
    },
  }
  // From the tap on, the part is never lower than it was: what is below would move up under the finger.
  const height = useRef(0)
  const [heldHeight, setHeldHeight] = useState(0)
  // The same for what stands above the buttons: its note goes after the answer, and the result would move up with it.
  const detailHeight = useRef(0)
  const [heldDetailHeight, setHeldDetailHeight] = useState(0)
  const testID = `me.profile.fromHealth.item.${part.field}`
  const label = t(part.labelKey)
  // What "Save" would do is over once the person answered.
  const note = result === null ? part.note : null
  const detail = `${label}${i18n.language === 'ja' ? '、' : ', '}${part.value}`
  const spoken = note === null ? detail : joinSentences(i18n.language, `${detail}${i18n.language === 'ja' ? '。' : '.'}`, note)

  const store = (save: () => Promise<boolean>) =>
    run(async () => {
      if (!(await save())) show(t('common.saveError'))
    })
  const startAnswer = () => {
    setHeldHeight(height.current)
    setHeldDetailHeight(detailHeight.current)
    clear()
  }
  const pressSave = () => {
    startAnswer()
    if (part.question === null) {
      store(onSave)
      return
    }
    setQuestion({ ...part.question, id: part.detail })
    setAsking(true)
  }
  const pressDontSave = () => {
    startAnswer()
    store(onDontSave)
  }
  const confirm = () => {
    setAsking(false)
    store(onSave)
  }
  const sayNotAdult = () => {
    setAsking(false)
    show(t('ageCheck.adultsOnly'))
  }
  const buttonLabel = (action: string) => t('profile.fromHealth.buttonA11y', { action, item: label, value: part.value })

  return (
    <View
      style={[styles.item, { borderColor: themeColors.divider, minHeight: heldHeight }]}
      onLayout={({ nativeEvent }) => {
        height.current = nativeEvent.layout.height
      }}
      testID={`${testID}.part`}
    >
      <View
        style={{ minHeight: heldDetailHeight }}
        onLayout={({ nativeEvent }) => {
          detailHeight.current = nativeEvent.layout.height
        }}
        accessible
        accessibilityLabel={spoken}
        testID={testID}
      >
        <AppText variant="strong">{label}</AppText>
        <AppText>{part.value}</AppText>
        {note === null ? null : <AppText variant="secondary">{keepFromHealthWhole(note)}</AppText>}
      </View>
      {result === null ? (
        <FromHealthButtons
          saveRef={saveRef}
          saveLabel={t('common.save')}
          saveA11yLabel={buttonLabel(t('common.save'))}
          onSave={pressSave}
          dontSaveLabel={t('profile.fromHealth.dontSave')}
          dontSaveA11yLabel={buttonLabel(t('profile.fromHealth.dontSave'))}
          onDontSave={pressDontSave}
          testID={testID}
        />
      ) : (
        <Result textRef={resultRef} text={t(result === 'saved' ? 'common.saved' : 'profile.fromHealth.notSaved')} testID={`${testID}.result`} />
      )}
      {message ? <StatusMessage text={message.text} notice={message.notice} testID={`${testID}.error`} /> : null}
      <NumberCheckDialog visible={isAsking} question={question} onConfirm={confirm} onNotAdult={sayNotAdult} onChange={() => setAsking(false)} returnFocusRef={returnFocusRef} />
    </View>
  )
}

// In the middle of where the two buttons were, at every text size. Read aloud, and then the focus is on it.
const Result = ({ textRef, text, testID }: { textRef: RefObject<ComponentRef<typeof Text> | null>; text: string; testID: string }) => {
  useReadOnShow(text)
  useEffect(() => {
    const frame = focusOn(textRef)
    return () => cancelAnimationFrame(frame)
  }, [textRef])
  return (
    <View style={styles.result} testID={`${testID}Room`}>
      <AppText ref={textRef} variant="strong" accessibilityLabel={text} testID={testID}>
        {keepFromHealthWhole(text)}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  item: {
    borderTopWidth: 1,
    paddingTop: spacing.cardGap,
    gap: spacing.item,
  },
  result: {
    flexGrow: 1,
    minHeight: minTapTarget,
    justifyContent: 'center',
  },
})

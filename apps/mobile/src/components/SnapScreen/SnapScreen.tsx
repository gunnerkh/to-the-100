import { healthSaveRefusalOf } from '@tothe100/platform-storage'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useAutoHelpSheet, useCheckIn, useIsOffline, useLeaveInFront, useMealLogs, useOnboarding, useSnapFlow, useThemeColors, type CheckInToastPlace, type SnapServices } from '../../hooks'
import type { NeedHelpServices } from '../../needHelpServiceTypes'
import { canCalculateScore } from '../../onboardingFlow'
import { snapLanguageOf } from '../../snapDrinks'
import type { SnapItem, SnapSource } from '../../snapItems'
import { AutoHelpSheet, type ReturnFocusTarget } from '../NeedHelpScreen'
import { AppText, PrimaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { aiConsentUsesCheckbox } from '../../consts'
import { AiConsentView } from './AiConsentView'
import { ChooseView } from './ChooseView'
import { ConfirmView } from './ConfirmView'
import { HealthConsentView } from './HealthConsentView'
import { CameraOffView, CheckingView, FailedView, LimitView, ReadingView, VoiceInputView } from './StateViews'

export type SnapScreenProps = {
  services: SnapServices
  // The automatic Need help sheet on explicit self-harm language in a voice or typed log (need-help.md 4).
  needHelpServices: NeedHelpServices
  // "voice" from the check-in Drinks card microphone; otherwise the Snap or say screen first.
  startWith?: 'choose' | 'voice'
  onClose: () => void
  // "Choose foods" / "Choose foods instead": the check-in Food card chips.
  onChooseFoods: () => void
  // The paywall, from the Free limit sheet only. Left out: no "See Plus".
  onSeePlus?: () => void
  // "Looks right" saved the log: says so, once. The screen closes with `onClose`, unless ✕ or Back closed it before.
  onSaved: () => void
  // Where a message shows once this screen is closed: the check-in it was opened from, if that is still open, else Home.
  messagePlace?: () => CheckInToastPlace
}

// Snap or say (docs/design/snap-confirm.md 0.3). Needs CheckInProvider and MealLogProvider above it: a confirmed log
// is written to the day's check-in and to `food_days`.
export const SnapScreen = (props: SnapScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const checkIn = useCheckIn()
  const mealLogs = useMealLogs()
  const status = checkIn.status === 'ready' && mealLogs ? mealLogs.status : checkIn.status

  if (status === 'ready') return <SnapScreenContent {...props} />
  return (
    <View testID="snap.screen" style={[styles.centered, { backgroundColor: themeColors.background }]} accessibilityLiveRegion="polite">
      {status === 'loading' ? (
        <>
          <ActivityIndicator color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
          <AppText>{t('common.loading')}</AppText>
        </>
      ) : (
        <>
          <StatusMessage text={t('checkIn.loadError')} testID="snap.screen.state.error" />
          <PrimaryButton
            label={t('common.tryAgain')}
            onPress={() => {
              checkIn.retry()
              mealLogs?.retry()
            }}
            testID="snap.screen.tryAgain"
          />
          <TextLink label={t('common.close')} onPress={props.onClose} testID="snap.screen.close" />
        </>
      )}
    </View>
  )
}

// The automatic Need help sheet over the whole flow: "Back to my log" shows the flow exactly where it was, and
// screen-reader focus goes back to where the person was (RF-88): the voice field, or "Add an item" on the list.
const SnapScreenContent = (props: SnapScreenProps) => {
  const helpSheet = useAutoHelpSheet()
  const returnFocusRef = useRef<ReturnFocusTarget>(null)
  const setReturnFocus = (node: ReturnFocusTarget) => {
    returnFocusRef.current = node
  }
  return (
    <AutoHelpSheet services={props.needHelpServices} isOpen={helpSheet.isOpen} onBackToLog={helpSheet.close} returnFocusRef={returnFocusRef}>
      <SnapFlowView {...props} isHelpSheetOpen={helpSheet.isOpen} checkText={helpSheet.check} setReturnFocus={setReturnFocus} />
    </AutoHelpSheet>
  )
}

type SnapFlowViewProps = SnapScreenProps & {
  isHelpSheetOpen: boolean
  // need-help.md 4.1: the final voice transcript and "Type it" text, checked before the confirm sheet. True when it
  // opened the sheet now.
  checkText: (text: string) => boolean
  // A ref for whichever element focus should go back to when the sheet closes.
  setReturnFocus: (node: ReturnFocusTarget) => void
}

const SnapFlowView = ({ services, startWith = 'choose', onClose: closeSnap, onChooseFoods: openFoods, onSeePlus, onSaved, messagePlace = () => 'home', isHelpSheetOpen, checkText, setReturnFocus }: SnapFlowViewProps) => {
  const { leave } = useLeaveInFront()
  const isClosed = useRef(false)
  useEffect(() => {
    isClosed.current = false
    return () => {
      isClosed.current = true
    }
  }, [])
  const onClose = () =>
    leave(() => {
      isClosed.current = true
      closeSnap()
    })
  // It goes back too, so a second tap would close the check-in under it.
  const onChooseFoods = () => leave(openFoods)
  const { i18n } = useTranslation()
  const checkIn = useCheckIn()
  const mealLogs = useMealLogs()
  // Also when the agreement stops while a log is open. What is in the list already stays; "Looks right" then says why not.
  const offersAlcohol = canCalculateScore(useOnboarding().healthConsent)
  const isOffline = useIsOffline()
  const flow = useSnapFlow({ services, isOffline, locale: snapLanguageOf(i18n.language), startWith })
  // The check-in day when the screen opened (04:00-03:59): a read across midnight still lands on that day.
  const [day] = useState(checkIn.checkInDay)
  // "Type it" after a voice read that wasn't understood: the add view, no AI (snap-confirm 7.2).
  const [isTyping, setIsTyping] = useState(false)
  const { phase } = flow

  // A meal can finish saving under a reminder's check-in or the self-harm sheet. It never closes what is on top.
  const [isSaved, setIsSaved] = useState(false)
  useEffect(() => {
    if (isSaved && !isHelpSheetOpen) {
      leave(() => {
        onSaved()
        closeSnap()
      })
    }
  }, [isSaved, isHelpSheetOpen, leave, onSaved, closeSnap])

  // False: nothing in the list can be saved, so nothing was written and the confirm screen says so.
  const save = async (items: SnapItem[], source: SnapSource): Promise<boolean> => {
    if (!mealLogs) throw new Error('MealLogProvider is missing')
    const sayNotSaved = checkIn.watchLogSave()
    try {
      if (!(await mealLogs.confirm(day, items, source, i18n.language))) return false
    } catch (error) {
      // Open: the confirm screen says it, with "Looks right" to try again. Closed: Home or the check-in does.
      if (!isClosed.current) throw error
      sayNotSaved(messagePlace(), healthSaveRefusalOf(error))
      return true
    }
    // Closed with ✕ or Back while it was saving: only the message is left.
    if (isClosed.current) onSaved()
    else setIsSaved(true)
    return true
  }

  if (isTyping) {
    return (
      <ConfirmView
        source="voice"
        imageKind="meal"
        photo={null}
        transcript={null}
        initialItems={[]}
        newId={services.newId}
        offersAlcohol={offersAlcohol}
        onLooksRight={(items) => save(items, 'voice')}
        onRedo={() => {
          setIsTyping(false)
          flow.sayIt()
        }}
        onDiscard={onClose}
        onTypedText={checkText}
        addButtonRef={setReturnFocus}
        startsAdding
      />
    )
  }

  switch (phase.name) {
    case 'choose':
    case 'unavailable':
      return (
        <ChooseView
          // G-13 (Hirao): a build without AI reading never says "Needs internet", since internet wouldn't help. The
          // buttons keep their names and a tap shows the unavailable line, online or offline.
          isOffline={isOffline && services.isAvailable}
          showsOfflineLine={phase.name === 'choose' && phase.showsOfflineLine}
          showsUnavailableLine={phase.name === 'unavailable'}
          onTakePhoto={flow.takePhoto}
          onSayIt={flow.sayIt}
          onChooseFoods={onChooseFoods}
          onClose={onClose}
        />
      )
    case 'consent':
      return (
        <AiConsentView
          // Another country's text starts with an empty box.
          key={phase.market}
          reason={phase.reason}
          usesCheckbox={aiConsentUsesCheckbox(phase.market)}
          // From the Drinks card microphone: "Not now" goes back to the card; otherwise the Food card chips.
          decline={startWith === 'voice' ? 'notNow' : 'chooseFoods'}
          isSaving={phase.isSaving}
          hasSaveError={phase.hasSaveError}
          onAgree={flow.agreeToAi}
          onDecline={() =>
            void flow.declineAi().then((isOpen) => {
              if (isOpen) (startWith === 'voice' ? onClose : onChooseFoods)()
            })
          }
          // ✕ stores nothing and goes back to where the user was: the Snap or say screen, or the Drinks card.
          onClose={startWith === 'voice' ? onClose : flow.backToChoose}
        />
      )
    case 'healthConsent':
      return (
        <HealthConsentView
          key={phase.market}
          market={phase.market}
          needsAppUpdate={phase.needsAppUpdate}
          reason={phase.reason}
          isSaving={phase.isSaving}
          failedAnswer={phase.failedAnswer}
          onAgree={flow.agreeToHealth}
          // Declined: no AI screen; back to where the user was (consent ruling 3): the Snap or say screen, or the
          // Drinks card. ✕ does the same without storing anything.
          onDecline={() =>
            void flow.declineHealth().then((isStored) => {
              if (isStored) (startWith === 'voice' ? onClose : flow.backToChoose)()
            })
          }
          onClose={startWith === 'voice' ? onClose : flow.backToChoose}
        />
      )
    case 'checking':
      return <CheckingView onClose={onClose} />
    case 'limit':
      return <LimitView limitKind={phase.limitKind} onChooseFoods={onChooseFoods} onSeePlus={onSeePlus} onClose={onClose} />
    case 'cameraOff':
      return (
        <CameraOffView
          onChooseFoods={onChooseFoods}
          onGallery={flow.choosePhoto}
          onOpenSettings={() => void services.capture.openSettings().catch(() => undefined)}
          onClose={onClose}
        />
      )
    case 'voiceInput':
      return (
        <VoiceInputView
          initialText={phase.text}
          fieldRef={setReturnFocus}
          // SF1 (self-harm sheet rulings, 4 Dec 2026): on a match nothing is sent, counted or queued, offline too. The
          // voice screen stays underneath with the text as it was; a later Continue is a normal read (the sheet has
          // already opened for this log, so the check lets it through).
          onRead={(text) => {
            if (!checkText(text)) flow.readTranscript(text)
          }}
          onBack={flow.backToChoose}
          onClose={onClose}
        />
      )
    case 'reading':
      return (
        <ReadingView source={phase.source} photo={phase.photo} transcript={phase.transcript} isSlow={phase.isSlow} onCancel={flow.cancelReading} />
      )
    case 'failed':
      return (
        <FailedView
          source={phase.source}
          reason={phase.reason}
          plan={flow.plan}
          onTryAgain={flow.tryAgain}
          onChooseFoods={onChooseFoods}
          onTypeIt={() => setIsTyping(true)}
          onClose={onClose}
        />
      )
    case 'confirm':
      return (
        <ConfirmView
          // A new read starts a fresh list.
          key={phase.items.map((item) => item.id).join('.')}
          source={phase.source}
          imageKind={phase.imageKind}
          photo={phase.photo}
          transcript={phase.transcript}
          initialItems={phase.items}
          hasLeftOut={phase.hasLeftOut}
          newId={services.newId}
          offersAlcohol={offersAlcohol}
          onLooksRight={(items) => save(items, phase.source)}
          onRedo={phase.source === 'photo' ? flow.takePhoto : flow.sayIt}
          onDiscard={onClose}
          onTypedText={checkText}
          addButtonRef={setReturnFocus}
        />
      )
  }
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 16,
  },
})

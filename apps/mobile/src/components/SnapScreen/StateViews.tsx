import { useState, type ComponentRef, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { ActivityIndicator, Image, Platform, StyleSheet, TextInput, View } from 'react-native'
import type { AiLimitKind, AiPlan } from '../../aiExtractClient'
import { aiLogLimits, maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { newNotice, useReducedMotion, useThemeColors, type Notice, type SnapFailure } from '../../hooks'
import type { CapturedPhoto } from '../../snapCapture'
import type { SnapSource } from '../../snapItems'
import { AppText, PrimaryButton, SecondaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { AiLabel } from './AiLabel'
import { SnapFrame } from './SnapFrame'

// The views between the Snap or say screen and the confirm screen (snap-confirm 2.3, 6, 7; permissions 4.2).

export const CheckingView = ({ onClose }: { onClose: () => void }) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  return (
    <SnapFrame title={t('snap.screen.title')} onClose={onClose} testID="snap.checking">
      <View style={styles.centered} accessibilityLiveRegion="polite">
        <ActivityIndicator color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
        <AppText>{t('snap.checking')}</AppText>
      </View>
    </SnapFrame>
  )
}

export type VoiceInputViewProps = {
  initialText: string
  // Where focus goes back to when the automatic Need help sheet closes (RF-88): the field the person was writing in.
  fieldRef?: Ref<ComponentRef<typeof TextInput>>
  onRead: (text: string) => void
  onBack: () => void
  onClose: () => void
}

// "Say it". The words are spoken into the phone's own keyboard microphone, so speech is turned into text on the
// phone and only the text is sent (architecture 7.2). The live transcript is the field itself.
export const VoiceInputView = ({ initialText, fieldRef, onRead, onBack, onClose }: VoiceInputViewProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [text, setText] = useState(initialText)
  const [emptyNotice, setEmptyNotice] = useState<Notice | null>(null)
  return (
    <SnapFrame
      title={t('snap.voice.title')}
      onBack={onBack}
      backTestID="snap.voice.back"
      onClose={onClose}
      testID="snap.voice"
      footer={
        <PrimaryButton
          label={t('common.continue')}
          onPress={() => {
            if (text.trim().length === 0) {
              setEmptyNotice(newNotice())
              return
            }
            onRead(text)
          }}
          testID="snap.voice.continue"
        />
      }
    >
      <AppText variant="question">{t('snap.voice.prompt')}</AppText>
      <AppText variant="secondary">{t('snap.voice.examples')}</AppText>
      <View style={styles.field}>
        <AppText>{t('snap.voice.fieldLabel')}</AppText>
        <TextInput
          ref={fieldRef}
          accessibilityLabel={t('snap.voice.fieldLabel')}
          accessibilityHint={t('snap.voice.hint')}
          testID="snap.voice.field"
          value={text}
          onChangeText={(next) => {
            setText(next)
            setEmptyNotice(null)
          }}
          autoFocus
          multiline
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          style={[styles.input, { color: themeColors.text, borderColor: themeColors.border, backgroundColor: themeColors.card }]}
        />
        <AppText variant="secondary">{t('snap.voice.hint')}</AppText>
      </View>
      {emptyNotice ? <StatusMessage text={t('snap.voice.empty')} notice={emptyNotice} testID="snap.voice.empty" /> : null}
    </SnapFrame>
  )
}

export type ReadingViewProps = {
  source: SnapSource
  photo: CapturedPhoto | null
  transcript: string | null
  isSlow: boolean
  onCancel: () => void
}

// "Reading your meal…", then "Still reading…" after 5 seconds. Text alone shows progress, so reduced motion loses
// nothing; no spinner without words (snap-confirm 2.3).
export const ReadingView = ({ source, photo, transcript, isSlow, onCancel }: ReadingViewProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const isReducedMotion = useReducedMotion()
  const line = isSlow ? t('snap.reading.slow') : t(source === 'photo' ? 'snap.reading.photo' : 'snap.reading.voice')
  return (
    <SnapFrame
      title={t('snap.screen.title')}
      testID="snap.reading"
      footer={<SecondaryButton label={t('snap.reading.cancel')} onPress={onCancel} testID="snap.reading.cancel" />}
    >
      {photo ? <Image source={{ uri: photo.uri }} accessibilityLabel={t('snap.photoA11yLabel')} style={styles.photo} /> : null}
      {transcript ? <AppText>{t('snap.transcript', { text: transcript })}</AppText> : null}
      <View style={styles.readingLine} accessibilityLiveRegion="polite">
        {isReducedMotion ? null : (
          <ActivityIndicator color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
        )}
        <View style={styles.readingText}>
          <AppText testID={isSlow ? 'snap.reading.slow' : 'snap.reading.line'}>{line}</AppText>
        </View>
      </View>
    </SnapFrame>
  )
}

export type FailedViewProps = {
  source: SnapSource
  reason: SnapFailure
  plan: AiPlan | null
  onTryAgain: () => void
  onChooseFoods: () => void
  onTypeIt: () => void
  onClose: () => void
}

// "Couldn't read" states (snap-confirm 7.1, 7.2), inside the sheet with the AI label still on top. No error icon, no
// red. Free users also see that this doesn't count, never how many are left.
export const FailedView = ({ source, reason, plan, onTryAgain, onChooseFoods, onTypeIt, onClose }: FailedViewProps) => {
  const { t } = useTranslation()
  const message = {
    couldNotRead: t('ai.read.couldNotRead'),
    voiceNotUnderstood: t('snap.error.voice'),
    notFound: t('ai.read.nothingFound'),
    leftOut: t(source === 'photo' ? 'ai.read.nothingFound' : 'snap.leftOut'),
    dropped: t('snap.error.dropped'),
  }[reason]
  const isPhotoWithoutFood = reason === 'notFound' || (reason === 'leftOut' && source === 'photo')
  const canType = reason === 'voiceNotUnderstood' || (reason === 'leftOut' && source === 'voice')
  const primaryLabel = isPhotoWithoutFood ? t('snap.retake') : t('common.tryAgain')
  return (
    <SnapFrame
      title={t('snap.screen.title')}
      onClose={onClose}
      testID="snap.failed"
      footer={
        <>
          <PrimaryButton label={primaryLabel} onPress={onTryAgain} testID="snap.failed.tryAgain" />
          {canType ? (
            <SecondaryButton label={t('snap.error.typeIt')} onPress={onTypeIt} testID="snap.failed.typeIt" />
          ) : (
            <SecondaryButton label={t('snap.chooseFoods')} onPress={onChooseFoods} testID="snap.failed.chooseFoods" />
          )}
        </>
      }
    >
      <AiLabel testID="snap.failed.aiLabel" />
      <View accessibilityLiveRegion="polite">
        <AppText testID={`snap.failed.state.${reason}`}>{message}</AppText>
      </View>
      {/* A 'leftOut' read counted: the server gave a result. */}
      {plan === 'free' && reason !== 'leftOut' ? (
        <AppText variant="secondary" testID="snap.failed.notCounted">
          {t('snap.error.notCounted')}
        </AppText>
      ) : null}
    </SnapFrame>
  )
}

export type LimitViewProps = {
  limitKind: AiLimitKind
  onChooseFoods: () => void
  // Left out while the paywall is not built: no "See Plus".
  onSeePlus?: () => void
  onClose: () => void
}

// Free: the limit sheet (paywall 3.1). Paid: the kind fair-use sheet, no "See Plus", no upsell (decision 36).
// Shown before the camera or microphone opens, never on the confirm screen (snap-confirm 6).
// TODO(Sulaman, Gunduz): "Plus is free for your first month." only when the store says the user is trial-eligible;
// RevenueCat is not built, so the line is never shown yet.
export const LimitView = ({ limitKind, onChooseFoods, onSeePlus, onClose }: LimitViewProps) => {
  const { t } = useTranslation()
  const isFairUse = limitKind === 'fair_use'
  return (
    <SnapFrame
      title={t('snap.screen.title')}
      onClose={onClose}
      testID={isFairUse ? 'snap.fairUse' : 'snap.limit'}
      footer={
        <>
          <PrimaryButton label={t('snap.chooseFoods')} onPress={onChooseFoods} testID={isFairUse ? 'snap.fairUse.chooseFoods' : 'snap.limit.chooseFoods'} />
          {isFairUse || !onSeePlus ? null : <SecondaryButton label={t('snap.limit.seePlus')} onPress={onSeePlus} testID="snap.limit.seePlus" />}
        </>
      }
    >
      <View accessibilityLiveRegion="polite">
        <AppText testID={isFairUse ? 'snap.fairUse.body' : 'snap.limit.body'}>
          {isFairUse
            ? t('ai.limit.fairUseReached')
            : t('ai.limit.freeReached', { count: aiLogLimits.freeDaily })}
        </AppText>
      </View>
    </SnapFrame>
  )
}

export type CameraOffViewProps = {
  onChooseFoods: () => void
  onGallery: () => void
  onOpenSettings: () => void
  onClose: () => void
}

// Permissions 4.2: the camera permission is off. Gallery or "Choose foods"; the settings path in words.
export const CameraOffView = ({ onChooseFoods, onGallery, onOpenSettings, onClose }: CameraOffViewProps) => {
  const { t } = useTranslation()
  return (
    <SnapFrame
      title={t('snap.cameraOff.title')}
      onClose={onClose}
      testID="snap.cameraOff"
      footer={
        <>
          <PrimaryButton label={t('snap.chooseFoods')} onPress={onChooseFoods} testID="snap.cameraOff.chooseFoods" />
          <SecondaryButton label={t('snap.cameraOff.gallery')} onPress={onGallery} testID="snap.cameraOff.gallery" />
        </>
      }
    >
      <AppText>{t('snap.cameraOff.body')}</AppText>
      <TextLink label={t('snap.cameraOff.openSettings')} onPress={onOpenSettings} testID="snap.cameraOff.openSettings" />
      <AppText variant="secondary">{t(Platform.OS === 'ios' ? 'snap.cameraOff.iosPath' : 'snap.cameraOff.androidPath')}</AppText>
    </SnapFrame>
  )
}

const styles = StyleSheet.create({
  centered: {
    alignItems: 'center',
    gap: spacing.item,
    paddingVertical: spacing.section,
  },
  field: {
    gap: spacing.item,
  },
  input: {
    minHeight: minTapTarget * 2,
    borderWidth: 1,
    borderRadius: radius.answer,
    padding: spacing.card,
    fontSize: typography.body,
    textAlignVertical: 'top',
  },
  photo: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: radius.card,
  },
  readingLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
  },
  // Beside the spinner the text wraps instead of running off the screen (RF-142).
  readingText: {
    flexShrink: 1,
  },
})

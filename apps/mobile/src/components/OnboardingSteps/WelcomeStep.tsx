import { useRouter } from 'expo-router'
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, TextInput, View, type ViewInstance } from 'react-native'
import { maxFontSizeMultiplier, minTapTarget, radius, reasonOptions, spacing, typography } from '../../consts'
import { useAnnounceOnShow, useAutoHelpSheet, useOnboarding, useOnboardingNavigation, useThemeColors } from '../../hooks'
import { signInPath, toggleChange } from '../../onboardingFlow'
import { GardenDrawing, HareLogo } from '../Drawings'
import { LanguageButton } from '../LanguageChoice'
import { AutoHelpSheet } from '../NeedHelpScreen'
import { AppText, MultiChoice, OnboardingScreen, PrimaryButton, TextLink } from '../OnboardingParts'

type WelcomeNoticeShown = 'deleted' | 'signedOut' | 'mismatchDone'

// Literal test IDs, so the e2e ID check sees each one.
const welcomeNotices = {
  deleted: { key: 'me.privacy.deleteAccount.deletedNotice', testID: 'onboarding.welcome.deletedNotice' },
  signedOut: { key: 'account.signOut.doneNotice', testID: 'onboarding.welcome.signedOutNotice' },
  mismatchDone: { key: 'account.mismatch.doneNotice', testID: 'onboarding.welcome.mismatchDoneNotice' },
} as const

const noFilesLeft = { isExportLeft: false, isPhotoLeft: false, mayEraseWait: false }

// Screen 1: welcome and "your why". Not scored; no Skip because Continue works with nothing chosen.
export const WelcomeStep = () => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { answers, update, services } = useOnboarding()
  const router = useRouter()
  const { goNext } = useOnboardingNavigation('welcome')
  const helpSheet = useAutoHelpSheet()
  // need-help.md 4.1: the "Something else" text is checked once it is final, on Continue. On a match the sheet opens
  // instead of the next screen; "Back to my answer" (4.3.1) returns here with the text as it was, and Continue then goes on.
  const continueOn = () => {
    if (services.needHelp && answers.reasons.includes('other') && helpSheet.check(answers.reasonOther)) return
    goNext()
  }
  const [notice, setNotice] = useState<WelcomeNoticeShown | null>(null)
  const [{ isExportLeft, isPhotoLeft, mayEraseWait }, setFilesLeft] = useState(noFilesLeft)
  const noticeRef = useRef<ViewInstance | null>(null)
  const otherFieldRef = useRef<ComponentRef<typeof TextInput> | null>(null)
  // An export file (RF-183) or a meal photo (RF-158) that couldn't be deleted, also after a wipe that the app start
  // finished. Never next to "The earlier account's information is deleted from this phone." The shorter lines: a deletion
  // may still have to be sent from this phone.
  const shownNotice = (isExportLeft || isPhotoLeft) && notice === 'mismatchDone' ? null : notice
  const noticeLines = [
    ...(shownNotice ? [t(welcomeNotices[shownNotice].key)] : []),
    ...(isExportLeft ? [t(mayEraseWait ? 'me.privacy.deleteHealth.doneExportLeftServerPending' : 'me.privacy.deleteHealth.doneExportLeft')] : []),
    ...(isPhotoLeft ? [t(mayEraseWait ? 'me.privacy.deleteHealth.donePhotoLeftServerPending' : 'me.privacy.deleteHealth.donePhotoLeft')] : []),
  ]
  const fileLeftTestID = isExportLeft ? 'onboarding.welcome.exportLeftNotice' : 'onboarding.welcome.photoLeftNotice'
  useAnnounceOnShow(noticeRef, noticeLines.length > 0 ? noticeLines.join(' ') : null, notice)

  // Once: after the start-up wipe finished an account deletion (other-screens 3; Dr. Fatima 9.5 item 6), or after a
  // sign-out or the account mismatch delete (other-screens, "Sign out and the account mismatch screen").
  useEffect(() => {
    let isActive = true
    const takeNotice = async (): Promise<WelcomeNoticeShown | null> => {
      if (await services.takeDeletedNotice?.()) return 'deleted'
      return (await services.takeWelcomeNotice?.()) ?? null
    }
    const checkFiles = async (): Promise<typeof noFilesLeft> => {
      const isExportGone = await services.clearExportFolder?.()
      const left = { isExportLeft: isExportGone === false, isPhotoLeft: services.clearPhotoFiles?.() === false }
      if (!left.isExportLeft && !left.isPhotoLeft) return noFilesLeft
      return { ...left, mayEraseWait: (await services.mayEraseWait?.()) ?? false }
    }
    // Together, so that the notice is read out once, whole.
    void Promise.all([takeNotice().catch(() => null), checkFiles()]).then(([shown, filesLeft]) => {
      if (!isActive) return
      if (shown) setNotice(shown)
      setFilesLeft(filesLeft)
    })
    return () => {
      isActive = false
    }
  }, [services])

  const welcome = (
    <OnboardingScreen
      step="welcome"
      testID="onboarding.welcome"
      headerEnd={services.language ? <LanguageButton setting={services.language} /> : null}
      footer={
        <>
          <PrimaryButton label={t('common.continue')} onPress={continueOn} testID="onboarding.welcome.continue" />
          {/* Opens sign-in, outside the numbered steps (Kataoka, 29 Nov). Without a server there is nothing to sign in to. */}
          {(services.hasBackend ?? true) ? (
            <TextLink label={t('onboarding.welcome.signInLink')} onPress={() => router.push(signInPath)} testID="onboarding.welcome.haveAccount" />
          ) : null}
        </>
      }
    >
      {noticeLines.length > 0 ? (
        <View
          ref={noticeRef}
          accessible
          accessibilityLiveRegion="polite"
          style={styles.notice}
          testID={shownNotice ? welcomeNotices[shownNotice].testID : fileLeftTestID}
        >
          {noticeLines.map((line) => (
            <AppText key={line}>{line}</AppText>
          ))}
        </View>
      ) : null}
      <View style={styles.intro}>
        <GardenDrawing testID="onboarding.welcome.drawing" />
        <View style={styles.introText}>
          <View style={styles.logoAndTitle}>
            <HareLogo testID="onboarding.welcome.logo" />
            <AppText variant="title">{t('onboarding.welcome.title')}</AppText>
          </View>
          <AppText>{t('onboarding.welcome.body')}</AppText>
        </View>
        <MultiChoice
          question={t('onboarding.why.question')}
          options={reasonOptions.map((option) => ({
            value: option.value,
            label: t(option.labelKey),
            testID: `onboarding.welcome.why.${option.id}`,
          }))}
          selected={answers.reasons}
          onToggle={(reason) => {
            const toggle = toggleChange(reason)
            update((current) => ({ ...current, reasons: toggle(current.reasons) }))
          }}
        />
      </View>
      {answers.reasons.includes('other') ? (
        <View style={styles.field}>
          <AppText>{t('onboarding.why.otherInputLabel')}</AppText>
          <TextInput
            ref={otherFieldRef}
            accessibilityLabel={t('onboarding.why.otherInputLabel')}
            accessibilityHint={t('onboarding.why.otherInputHelper')}
            testID="onboarding.welcome.why.otherText"
            value={answers.reasonOther}
            // The text holds what was typed before too: it goes with its reason when a delete removed that (RF-160).
            onChangeText={(text) => update((current) => (current.reasons.includes('other') ? { ...current, reasonOther: text } : current))}
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            multiline
            style={[styles.input, { color: themeColors.text, borderColor: themeColors.border, backgroundColor: themeColors.card }]}
          />
          <AppText variant="secondary" testID="onboarding.welcome.why.otherNote">
            {t('onboarding.why.otherInputHelper')}
          </AppText>
        </View>
      ) : null}
    </OnboardingScreen>
  )
  if (!services.needHelp) return welcome
  return (
    <AutoHelpSheet services={services.needHelp} isOpen={helpSheet.isOpen} onBackToLog={helpSheet.close} kind="answer" returnFocusRef={otherFieldRef}>
      {welcome}
    </AutoHelpSheet>
  )
}

const styles = StyleSheet.create({
  // Closer together than on the other steps, so that more answers show (looks notes, 16).
  intro: {
    gap: spacing.cardGap,
  },
  introText: {
    gap: 6,
  },
  logoAndTitle: {
    gap: spacing.item,
  },
  notice: {
    gap: spacing.item,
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
})

import type { TranslationKey } from '@tothe100/core-i18n'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, TextInput, View } from 'react-native'
import { deletingLineDelayMs, maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { newNotice, useDelayedFlag, useThemeColors, type EmailSignIn, type Notice } from '../../hooks'
import { AppText, LoadingLine, PrimaryButton, StatusMessage, TextLink } from '../OnboardingParts'

type Phase = 'email' | 'code'

const sendErrors: Record<string, TranslationKey> = {
  invalidEmail: 'onboarding.emailSignIn.invalidEmail',
  rateLimited: 'onboarding.emailSignIn.rateLimited',
  failed: 'onboarding.emailSignIn.sendFailed',
}

const verifyErrors: Record<string, TranslationKey> = {
  invalidCode: 'onboarding.emailSignIn.invalidCode',
  failed: 'onboarding.emailSignIn.verifyFailed',
}

export type EmailSignInFormProps = {
  emailSignIn: EmailSignIn
  onSignedIn: () => void | Promise<void>
  // Signed in, but this phone's information belongs to another account (RF-126): the mismatch screen takes over.
  onOtherAccount: () => void
  // From a tap on a button here until its answer: the screen around the form keeps the person on it meanwhile.
  onBusyChange?: (isBusy: boolean) => void
  // "onboarding.save.email" or "onboarding.signIn.email"
  testID: string
}

// Email, then the code from the email (Supabase Auth). The address and code stay in this component's state
// only; they are never stored on the phone or logged.
export const EmailSignInForm = ({ emailSignIn, onSignedIn, onOtherAccount, onBusyChange, testID }: EmailSignInFormProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [phase, setPhase] = useState<Phase>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<{ key: TranslationKey; notice: Notice } | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const showsLoading = useDelayedFlag(isBusy, deletingLineDelayMs)
  const busyLine = showsLoading ? <LoadingLine testID={`${testID}.busy`} /> : null
  const inputStyle = [styles.input, { color: themeColors.text, borderColor: themeColors.border, backgroundColor: themeColors.card }]

  const changeBusy = (isNowBusy: boolean) => {
    setIsBusy(isNowBusy)
    onBusyChange?.(isNowBusy)
  }

  const sendCode = async () => {
    if (isBusy) return
    changeBusy(true)
    const result = await emailSignIn.sendCode(email).catch(() => 'failed' as const)
    changeBusy(false)
    if (result === 'sent') {
      setError(null)
      setCode('')
      setPhase('code')
    } else {
      setError({ key: sendErrors[result] ?? 'onboarding.emailSignIn.sendFailed', notice: newNotice() })
    }
  }

  const verify = async () => {
    if (isBusy) return
    changeBusy(true)
    const result = await emailSignIn.verifyCode(email, code).catch(() => 'failed' as const)
    // Still busy meanwhile: the save step finishes onboarding here.
    if (result === 'signedIn') await onSignedIn()
    changeBusy(false)
    if (result === 'otherAccount') onOtherAccount()
    else if (result !== 'signedIn') setError({ key: verifyErrors[result] ?? 'onboarding.emailSignIn.verifyFailed', notice: newNotice() })
  }

  return (
    <View style={styles.form} testID={testID}>
      {phase === 'email' ? (
        <>
          <AppText>{t('onboarding.emailSignIn.emailLabel')}</AppText>
          <TextInput
            accessibilityLabel={t('onboarding.emailSignIn.emailLabel')}
            testID={`${testID}.address`}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={inputStyle}
            editable={!isBusy}
            accessibilityState={{ disabled: isBusy }}
          />
          <PrimaryButton label={t('onboarding.emailSignIn.sendCode')} onPress={() => void sendCode()} testID={`${testID}.sendCode`} isBusy={isBusy} />
          {busyLine}
        </>
      ) : (
        <>
          <AppText>{t('onboarding.emailSignIn.codeSent', { email: email.trim() })}</AppText>
          <AppText>{t('onboarding.emailSignIn.codeLabel')}</AppText>
          <TextInput
            accessibilityLabel={t('onboarding.emailSignIn.codeLabel')}
            testID={`${testID}.code`}
            value={code}
            onChangeText={setCode}
            autoComplete="one-time-code"
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={inputStyle}
            editable={!isBusy}
            accessibilityState={{ disabled: isBusy }}
          />
          <PrimaryButton label={t('onboarding.emailSignIn.verify')} onPress={() => void verify()} testID={`${testID}.verify`} isBusy={isBusy} />
          {busyLine}
          <TextLink label={t('onboarding.emailSignIn.resend')} onPress={() => void sendCode()} testID={`${testID}.resend`} isBusy={isBusy} />
        </>
      )}
      {error ? <StatusMessage text={t(error.key)} notice={error.notice} testID={`${testID}.error`} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.item,
  },
  input: {
    minHeight: minTapTarget,
    borderWidth: 1,
    borderRadius: radius.answer,
    paddingHorizontal: spacing.card,
    fontSize: typography.body,
  },
})

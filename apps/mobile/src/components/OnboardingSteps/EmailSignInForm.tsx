import type { TranslationKey } from '@tothe100/core-i18n'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, TextInput, View } from 'react-native'
import { maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useThemeColors, type EmailSignIn } from '../../hooks'
import { AppText, PrimaryButton, StatusMessage, TextLink } from '../OnboardingParts'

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
  onSignedIn: () => void
  // Signed in, but this phone's information belongs to another account (RF-126): the mismatch screen takes over.
  onOtherAccount: () => void
  // "onboarding.save.email" or "onboarding.signIn.email"
  testID: string
}

// Email, then the code from the email (Supabase Auth). The address and code stay in this component's state
// only; they are never stored on the phone or logged.
export const EmailSignInForm = ({ emailSignIn, onSignedIn, onOtherAccount, testID }: EmailSignInFormProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [phase, setPhase] = useState<Phase>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<TranslationKey | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const inputStyle = [styles.input, { color: themeColors.text, borderColor: themeColors.border }]

  const sendCode = async () => {
    if (isBusy) return
    setIsBusy(true)
    const result = await emailSignIn.sendCode(email)
    setIsBusy(false)
    if (result === 'sent') {
      setError(null)
      setCode('')
      setPhase('code')
    } else {
      setError(sendErrors[result] ?? 'onboarding.emailSignIn.sendFailed')
    }
  }

  const verify = async () => {
    if (isBusy) return
    setIsBusy(true)
    const result = await emailSignIn.verifyCode(email, code)
    setIsBusy(false)
    if (result === 'signedIn') onSignedIn()
    else if (result === 'otherAccount') onOtherAccount()
    else setError(verifyErrors[result] ?? 'onboarding.emailSignIn.verifyFailed')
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
          />
          <PrimaryButton label={t('onboarding.emailSignIn.sendCode')} onPress={() => void sendCode()} testID={`${testID}.sendCode`} />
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
          />
          <PrimaryButton label={t('onboarding.emailSignIn.verify')} onPress={() => void verify()} testID={`${testID}.verify`} />
          <TextLink label={t('onboarding.emailSignIn.resend')} onPress={() => void sendCode()} testID={`${testID}.resend`} />
        </>
      )}
      {error ? <StatusMessage text={t(error)} testID={`${testID}.error`} /> : null}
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
    borderRadius: radius.button,
    paddingHorizontal: spacing.card,
    fontSize: typography.body,
  },
})

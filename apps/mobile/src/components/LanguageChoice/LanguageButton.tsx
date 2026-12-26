import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, type ViewInstance } from 'react-native'
import { languageNames, maxFontSizeMultiplier, minTapTarget, spacing, typography } from '../../consts'
import { useLanguageChoice, useThemeColors } from '../../hooks'
import type { LanguageSetting } from '../../languageChoice'
import { ConfirmDialog } from '../ConfirmDialog'
import { AppText, SecondaryButton, StatusMessage } from '../OnboardingParts'
import { SmallIcon } from '../SmallIcon'
import { LanguageAnswers } from './LanguageAnswers'

export type LanguageButtonProps = {
  setting: Pick<LanguageSetting, 'language' | 'choose'>
}

// The language on onboarding screen 1, and the window it opens (language-and-units.md 4). A tap on an answer saves and
// closes; Close stores nothing, so the app then still follows the phone.
export const LanguageButton = ({ setting }: LanguageButtonProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const [isOpen, setIsOpen] = useState(false)
  const buttonRef = useRef<ViewInstance | null>(null)
  const { selected, failed, choose, clearFailed, stopWaiting } = useLanguageChoice({ setting, titleKey: 'onboarding.welcome.title', onSaved: () => setIsOpen(false) })
  const close = () => {
    stopWaiting()
    setIsOpen(false)
  }
  const open = () => {
    clearFailed()
    setIsOpen(true)
  }
  const name = languageNames[selected]
  return (
    <>
      <Pressable
        ref={buttonRef}
        accessibilityRole="button"
        accessibilityLabel={t('settings.language.buttonA11y', { language: name })}
        onPress={open}
        testID="onboarding.welcome.language"
        style={({ pressed }) => [styles.button, { opacity: pressed ? 0.6 : 1 }]}
      >
        <SmallIcon name="globe-outline" size={24} color={themeColors.accent} />
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: themeColors.accent }]}>
          {name}
        </Text>
        <SmallIcon name="chevron-down" size={18} color={themeColors.accent} />
      </Pressable>
      <ConfirmDialog visible={isOpen} onCancel={close} returnFocusRef={buttonRef} testID="language.window">
        <AppText variant="question">{t('settings.language.heading')}</AppText>
        <LanguageAnswers selected={selected} onChoose={choose} />
        {failed ? <StatusMessage text={t('common.saveError')} notice={failed} testID="language.window.saveError" /> : null}
        <SecondaryButton label={t('common.close')} onPress={close} testID="language.window.close" />
      </ConfirmDialog>
    </>
  )
}

const styles = StyleSheet.create({
  button: {
    flexShrink: 1,
    minHeight: minTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
    paddingEnd: spacing.item,
  },
  label: {
    flexShrink: 1,
    fontSize: typography.body,
    fontWeight: '600',
  },
})

import type { SupportedLanguage } from '@tothe100/core-i18n'
import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { languageNames, languageOptions, spacing } from '../../consts'
import { AnswerButton } from '../OnboardingParts'

export type LanguageAnswersProps = {
  selected: SupportedLanguage
  onChoose: (language: SupportedLanguage) => void
}

// The three languages, one ticked: the same in the window on onboarding screen 1 and in Me.
export const LanguageAnswers = ({ selected, onChoose }: LanguageAnswersProps) => {
  const { t } = useTranslation()
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t('settings.language.heading')} style={styles.answers}>
      {languageOptions.map(({ language, testID }) => (
        <AnswerButton
          key={language}
          label={languageNames[language]}
          accessibilityLanguage={language}
          isSelected={selected === language}
          onPress={() => onChoose(language)}
          testID={testID}
        />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  answers: {
    gap: spacing.item,
  },
})

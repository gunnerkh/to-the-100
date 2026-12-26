import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { spacing } from '../../consts'
import { useLanguageChoice, useLeaveOnce, useThemeColors } from '../../hooks'
import type { LanguageSetting } from '../../languageChoice'
import { AppText, StatusMessage } from '../OnboardingParts'
import { TopBar } from '../TopBar'
import { LanguageAnswers } from './LanguageAnswers'

export type LanguageScreenProps = {
  setting: Pick<LanguageSetting, 'language' | 'choose'>
  onDone: () => void
}

// Me → Language (language-and-units.md 5). Each tap saves at once. The units join it with the Profile screen (1e).
export const LanguageScreen = ({ setting, onDone }: LanguageScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const leave = useLeaveOnce()
  const { selected, failed, choose } = useLanguageChoice({ setting, titleKey: 'settings.language.heading' })
  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="me.language" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}>
        <TopBar onBack={() => leave(onDone)} testID="me.language.back">
          <AppText variant="title" testID="me.language.title">
            {t('settings.language.heading')}
          </AppText>
        </TopBar>
        <LanguageAnswers selected={selected} onChoose={choose} />
        {failed ? <StatusMessage text={t('common.saveError')} notice={failed} testID="me.language.saveError" /> : null}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.item,
    gap: spacing.section,
  },
})

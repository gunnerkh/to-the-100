import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { spacing } from '../../consts'
import { useLanguageChoice, useLeaveOnce, useThemeColors, type UnitChoiceSetting } from '../../hooks'
import type { LanguageSetting } from '../../languageChoice'
import { AppText, StatusMessage } from '../OnboardingParts'
import { TopBar } from '../TopBar'
import { UnitChoice } from '../UnitChoice'
import { LanguageAnswers } from './LanguageAnswers'

export type LanguageScreenProps = {
  setting: Pick<LanguageSetting, 'language' | 'choose'>
  units: UnitChoiceSetting
  onDone: () => void
}

// Me → Language and units (language-and-units.md 5). Each tap saves at once.
export const LanguageScreen = ({ setting, units, onDone }: LanguageScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const leave = useLeaveOnce()
  const { selected, failed, choose } = useLanguageChoice({ setting, titleKey: 'settings.language.title' })
  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="me.language" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}>
        <TopBar onBack={() => leave(onDone)} testID="me.language.back">
          <AppText variant="title" testID="me.language.title">
            {t('settings.language.title')}
          </AppText>
        </TopBar>
        <View style={styles.group}>
          <AppText variant="question">{t('settings.language.heading')}</AppText>
          <LanguageAnswers selected={selected} onChoose={choose} />
          {failed ? <StatusMessage text={t('common.saveError')} notice={failed} testID="me.language.saveError" /> : null}
        </View>
        <View style={styles.group}>
          <AppText variant="question">{t('settings.units.weight')}</AppText>
          <UnitChoice setting={units} kind="weight" testID="me.language.weight" />
        </View>
        <View style={styles.group}>
          <AppText variant="question">{t('settings.units.length')}</AppText>
          <UnitChoice setting={units} kind="height" testID="me.language.length" />
        </View>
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
  group: {
    gap: spacing.item,
  },
})

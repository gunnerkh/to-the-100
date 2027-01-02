import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { spacing } from '../../consts'
import type { ExtrasEveryDaySetting } from '../../extrasEveryDay'
import { useExtrasEveryDaySwitch, useLeaveOnce, useThemeColors } from '../../hooks'
import { AppText, DividedCard, StatusMessage, ToggleRow } from '../OnboardingParts'
import { TopBar } from '../TopBar'

export type ExtrasScreenProps = {
  setting: Pick<ExtrasEveryDaySetting, 'isOn' | 'onChange' | 'turn'>
  onDone: () => void
}

// Me → Extras (home-and-pillars.md, "The setting"). It saves at once, deletes nothing and turns on no reminder.
export const ExtrasScreen = ({ setting, onDone }: ExtrasScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const leave = useLeaveOnce()
  const { isOn, failed, turn } = useExtrasEveryDaySwitch(setting)
  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="me.extras" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}>
        <TopBar onBack={() => leave(onDone)} testID="me.extras.back">
          <AppText variant="title" testID="me.extras.title">
            {t('settings.extras.title')}
          </AppText>
        </TopBar>
        <DividedCard>
          <ToggleRow label={t('settings.extras.everyDay')} value={isOn} onChange={turn} testID="me.extras.everyDay" />
        </DividedCard>
        {failed ? <StatusMessage text={t('common.saveError')} notice={failed} testID="me.extras.saveError" /> : null}
        <View style={styles.besideCard}>
          <AppText variant="secondary">{t('settings.extras.helper')}</AppText>
          <AppText variant="secondary">{t('scoreInfo.extras')}</AppText>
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
    gap: spacing.cardGap,
  },
  besideCard: {
    marginHorizontal: 4,
    gap: spacing.cardGap,
  },
})

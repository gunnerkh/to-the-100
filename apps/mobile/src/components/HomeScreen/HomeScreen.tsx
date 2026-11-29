import Ionicons from '@expo/vector-icons/Ionicons'
import { useTranslation } from 'react-i18next'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { answeredCount } from '../../checkInAnswers'
import { maxFontSizeMultiplier, minTapTarget, radius, spacing, typography } from '../../consts'
import { useCheckIn, useThemeColors } from '../../hooks'
import { AppText, PrimaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { PlaceholderScreen } from '../PlaceholderScreen'
import { Toast } from './Toast'

export type HomeScreenProps = {
  onOpenCheckIn: () => void
}

// Home's Today card, check-in part only (docs/design/daily-check-in.md 4.2 and 5). The score card and the rest of
// Home are Halimat's Home spec and come in a later PR.
const TodayCard = ({ onOpenCheckIn }: HomeScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const checkIn = useCheckIn()

  if (checkIn.status === 'loading') return <AppText>{t('common.loading')}</AppText>
  if (checkIn.status === 'error') {
    return (
      <View style={styles.card}>
        <StatusMessage text={t('checkIn.loadError')} testID="home.today.state.error" />
        <TextLink label={t('common.tryAgain')} onPress={checkIn.retry} testID="home.today.tryAgain" />
      </View>
    )
  }

  const plan = checkIn.planNow()
  const answered = answeredCount(plan, checkIn.answersFor)
  const left = plan.cards.length - answered
  const rowValue = checkIn.isDone
    ? t('home.checkInDone')
    : answered === 0
      ? t('home.questions', { count: plan.cards.length })
      : t('home.questionsLeft', { count: left })

  return (
    <View style={[styles.card, { borderColor: themeColors.border }]} testID="home.today">
      <AppText variant="question">{t('home.todayTitle')}</AppText>
      {/* The Check-in row opens the sheet; after Done it is the way to change answers ("Done ›"). */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={checkIn.isDone ? t('home.checkInDoneA11yLabel') : t('home.checkInRowA11yLabel', { value: rowValue })}
        onPress={onOpenCheckIn}
        testID="home.today.checkInRow"
        style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
      >
        <Ionicons
          name={checkIn.isDone ? 'checkmark-circle' : 'ellipse-outline'}
          size={24}
          color={themeColors.accent}
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.rowLabel, { color: themeColors.text }]}>
          {t('home.checkInLabel')}
        </Text>
        <Text
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          testID={checkIn.isDone ? 'home.today.checkInDone' : 'home.today.checkInCount'}
          style={[styles.rowValue, { color: themeColors.secondaryText }]}
        >
          {checkIn.isDone ? `${rowValue} ›` : rowValue}
        </Text>
      </Pressable>
      {checkIn.isDone ? (
        <AppText testID="home.today.doneMessage">{t('home.doneMessage')}</AppText>
      ) : (
        <PrimaryButton
          label={t(answered === 0 ? 'home.startCheckIn' : 'home.finishCheckIn')}
          onPress={onOpenCheckIn}
          testID={answered === 0 ? 'home.today.startCheckIn' : 'home.today.finishCheckIn'}
        />
      )}
    </View>
  )
}

export const HomeScreen = ({ onOpenCheckIn }: HomeScreenProps) => {
  const { t } = useTranslation()
  const { toast, dismissToast } = useCheckIn()
  return (
    <View style={styles.screen}>
      <PlaceholderScreen titleKey="tabs.home" testID="tabs.home">
        <View style={styles.content}>
          <TodayCard onOpenCheckIn={onOpenCheckIn} />
        </View>
      </PlaceholderScreen>
      {toast ? (
        <Toast
          text={t(toast === 'checkInDone' ? 'checkIn.doneToast' : 'checkIn.changesSaved')}
          onHide={dismissToast}
          testID={toast === 'checkInDone' ? 'home.toast.checkInDone' : 'home.toast.changesSaved'}
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingTop: spacing.section,
  },
  card: {
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.card,
  },
  row: {
    minHeight: minTapTarget,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.item,
  },
  rowLabel: {
    flex: 1,
    fontSize: typography.body,
  },
  rowValue: {
    fontSize: typography.body,
  },
})

import { healthSaveRefusalOf } from '@tothe100/platform-storage'
import { useContext, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, ActivityIndicator, ScrollView, StyleSheet, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { spacing } from '../../consts'
import { CheckInContext, newNotice, useAnnounceOnShow, useOnboarding, useQuitPlan, useReadOnShow, useThemeColors, type Notice, type QuitPlanWriteResult } from '../../hooks'
import { daysBetween, quitDateLabel, quitDateOptionsFor, type QuitDateOptions } from '../../quitPlan'
import { localeFor } from '../../locale'
import { notSavedToast } from '../../notSavedToast'
import { NotSavedLine, type RefusedSave } from '../NotSaved'
import { AppText, PrimaryButton, TextLink } from '../OnboardingParts'
import { TopBar } from '../TopBar'
import { ChoiceRow } from './ChoiceRow'

export type QuitDateScreenProps = {
  // `change` only does anything while a plan is active; otherwise the screen is the setup (quit-plan 2.3).
  mode: 'start' | 'change'
  onBack: () => void
  // After saving (or saving the same date), or when the plan ended on its anniversary while the screen was open.
  onDone: (result: QuitPlanWriteResult) => void
}

type Choice = 'today' | 'tomorrow' | 'anotherDay'

const initialChoice = (options: QuitDateOptions, current: string | null): { choice: Choice | null; later: string | null } => {
  if (current === options.today) return { choice: 'today', later: null }
  if (current === options.tomorrow) return { choice: 'tomorrow', later: null }
  if (current && options.later.includes(current)) return { choice: 'anotherDay', later: current }
  return { choice: null, later: null }
}

// Set your quit date (quit-plan 3) and Change your quit date (6.1). Nothing is chosen when the setup opens; the button
// is never disabled. The form opens once the plan is read, so the dates and the ticked one are worked out once and
// nothing moves under the user's eyes.
export const QuitDateScreen = (props: QuitDateScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const quitPlan = useQuitPlan()
  if (quitPlan.status === 'ready') return <QuitDateForm {...props} />
  return (
    <View testID="quit.setup" style={[styles.screen, styles.centered, { backgroundColor: themeColors.background }]}>
      {quitPlan.status === 'loading' ? (
        <ActivityIndicator color={themeColors.accent} />
      ) : (
        <>
          <AppText>{t('quitPlan.setup.saveError')}</AppText>
          <TextLink label={t('common.tryAgain')} onPress={quitPlan.retry} testID="quit.setup.tryAgain" />
        </>
      )}
    </View>
  )
}

const QuitDateForm = ({ mode, onBack, onDone }: QuitDateScreenProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const quitPlan = useQuitPlan()
  const checkIn = useContext(CheckInContext)
  const { services } = useOnboarding()
  const [isChange] = useState(() => mode === 'change' && quitPlan.activeQuitDate !== null)
  const [options] = useState(() => quitDateOptionsFor(quitPlan.today))
  const savedChoice = () => initialChoice(options, isChange ? quitPlan.activeQuitDate : null)
  // Null after a refused save: the stored date, also when another phone's comes in only then.
  const [chosen, setChosen] = useState<ReturnType<typeof initialChoice> | null>(savedChoice)
  const selection = chosen ?? savedChoice()
  // When "Choose a day first." last showed: each tap with nothing chosen announces it and moves focus there again.
  const [chooseFirstAt, setChooseFirstAt] = useState<number | null>(null)
  const [saveError, setSaveError] = useState<Notice | null>(null)
  // The agreement stopped counting before the save: never together with `saveError`.
  const [refused, setRefused] = useState<RefusedSave | null>(null)
  // A ref: two taps in the same moment both see the old state. After a save it stays set, because the page closes then.
  const isSaving = useRef(false)
  const isOpen = useRef(true)
  useEffect(() => {
    isOpen.current = true
    return () => void (isOpen.current = false)
  }, [])
  const chooseFirstRef = useRef<ViewInstance | null>(null)
  useAnnounceOnShow(chooseFirstRef, chooseFirstAt === null ? null : t('quitPlan.setup.chooseFirst'), chooseFirstAt)
  useReadOnShow(saveError ? t('quitPlan.setup.saveError') : null, { notice: saveError })
  // RF-105: the dates follow the phone's region (a GB phone gets "Tuesday 1 December"), as on Home (RF-103).
  const locale = localeFor(i18n.language, services.region)
  const product = quitPlan.product ?? 'smoke'

  const chosenDate = selection.choice === 'today' ? options.today : selection.choice === 'tomorrow' ? options.tomorrow : selection.later
  const isDayN = isChange && quitPlan.phase?.kind === 'dayN'
  // 6.1: the points note only when the day-N points are showing (a smoker after 3 slip days sees none).
  const smokeFree = checkIn?.score.status === 'ready' ? checkIn.score.result.pillars.find((pillar) => pillar.id === 'smokeFree') : undefined
  const pointsShowing = product === 'vape' || (smokeFree !== undefined && smokeFree.level !== 'quitPlan')

  const choose = (next: { choice: Choice; later: string | null }) => {
    setChosen(next)
    setChooseFirstAt(null)
    setSaveError(null)
    setRefused(null)
    if (next.choice === 'anotherDay' && selection.choice !== 'anotherDay') {
      AccessibilityInfo.announceForAccessibility(t('quitPlan.setup.datesA11y', { count: options.later.length }))
    }
  }

  const confirm = async () => {
    if (isSaving.current) return
    if (!chosenDate) {
      setChooseFirstAt((count) => (count ?? 0) + 1)
      return
    }
    isSaving.current = true
    try {
      const result = await quitPlan.setQuitDate(chosenDate)
      // After Back the page under this one would close too.
      if (isOpen.current) onDone(result)
    } catch (error) {
      isSaving.current = false
      const refusedAs = healthSaveRefusalOf(error)
      if (refusedAs && !isOpen.current) {
        // Back was tapped while it was saved.
        notSavedToast.show(refusedAs)
        return
      }
      if (refusedAs) setChosen(null)
      setRefused(refusedAs && { refusedAs, notice: newNotice() })
      setSaveError(refusedAs ? null : newNotice())
    }
  }

  const pointsNoteKey = product === 'vape' ? 'pillar.smokeFree.pointsFromQuitVape' : 'pillar.smokeFree.pointsFromQuit'

  return (
    <View testID="quit.setup" style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="quit.setup.scroll" contentContainerStyle={[styles.content, { paddingTop: spacing.item }]}>
        <TopBar onBack={onBack} testID="quit.setup.back" markerTestID={isChange ? 'quit.setup.mode.change' : undefined}>
          <View style={styles.header}>
            <AppText variant="title" testID="quit.setup.title">
              {isChange ? t('quitPlan.change.title') : t('quitPlan.setup.title', { product })}
            </AppText>
            {isChange && quitPlan.activeQuitDate ? (
              <AppText variant="secondary" testID="quit.setup.current">
                {t('quitPlan.change.current', { date: quitDateLabel(quitPlan.activeQuitDate, locale) })}
              </AppText>
            ) : (
              <AppText variant="secondary">{t('quitPlan.setup.helper')}</AppText>
            )}
          </View>
        </TopBar>

        <View accessibilityRole="radiogroup" style={styles.options}>
          <ChoiceRow
            role="radio"
            label={t('quitPlan.setup.today')}
            detail={quitDateLabel(options.today, locale)}
            isSelected={selection.choice === 'today'}
            onPress={() => choose({ choice: 'today', later: null })}
            testID="quit.setup.option.today"
          />
          <ChoiceRow
            role="radio"
            label={t('quitPlan.setup.tomorrow')}
            detail={quitDateLabel(options.tomorrow, locale)}
            isSelected={selection.choice === 'tomorrow'}
            onPress={() => choose({ choice: 'tomorrow', later: null })}
            testID="quit.setup.option.tomorrow"
          />
          <ChoiceRow
            role="radio"
            label={t('quitPlan.setup.anotherDay')}
            detail={t('quitPlan.setup.anotherDayHelper')}
            isSelected={selection.choice === 'anotherDay'}
            onPress={() => choose({ choice: 'anotherDay', later: selection.later })}
            testID="quit.setup.option.anotherDay"
          />
          {/* 3.1 E: in place, no animation; one full date per row. */}
          {selection.choice === 'anotherDay' ? (
            <View style={styles.options}>
              {options.later.map((day) => (
                <ChoiceRow
                  key={day}
                  role="radio"
                  label={quitDateLabel(day, locale)}
                  isSelected={selection.later === day}
                  onPress={() => choose({ choice: 'anotherDay', later: day })}
                  testID={`quit.setup.date.d${daysBetween(options.today, day)}`}
                />
              ))}
            </View>
          ) : null}
        </View>

        {isChange ? null : (
          <View testID="quit.setup.pointsNote">
            <AppText variant="secondary">{t(pointsNoteKey)}</AppText>
          </View>
        )}
        {isDayN ? (
          <View testID="quit.setup.restartNote">
            <AppText variant="secondary">{t('quitPlan.change.restartNote', { product })}</AppText>
          </View>
        ) : null}
        {isDayN && pointsShowing ? (
          <View testID="quit.setup.pointsRestart">
            <AppText variant="secondary">{t('quitPlan.change.pointsRestart', { product })}</AppText>
          </View>
        ) : null}

        {chooseFirstAt !== null ? (
          <View ref={chooseFirstRef} accessible accessibilityLiveRegion="polite" testID="quit.setup.chooseFirst">
            <AppText>{t('quitPlan.setup.chooseFirst')}</AppText>
          </View>
        ) : null}
        {refused ? <NotSavedLine refused={refused} /> : null}
        {saveError ? (
          <View accessibilityLiveRegion="polite" testID="quit.setup.error" style={styles.error}>
            <AppText>{t('quitPlan.setup.saveError')}</AppText>
            <TextLink label={t('common.tryAgain')} onPress={() => void confirm()} testID="quit.setup.tryAgain" />
          </View>
        ) : null}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.item, borderColor: themeColors.divider, backgroundColor: themeColors.background }]}>
        <PrimaryButton label={t(isChange ? 'quitPlan.change.confirm' : 'quitPlan.setup.confirm')} onPress={() => void confirm()} testID="quit.setup.confirm" />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.item,
    padding: spacing.screenPadding,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    paddingBottom: spacing.section,
    gap: spacing.card,
  },
  header: {
    gap: spacing.item,
  },
  options: {
    gap: spacing.item,
  },
  error: {
    gap: spacing.item,
  },
  footer: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.item,
    borderTopWidth: 1,
  },
})

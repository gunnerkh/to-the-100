import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { focusOn, type FocusTarget } from '../../accessibilityFocus'
import { largeTextFontScale, spacing } from '../../consts'
import { useEntrySave, useLeaveInFront, useMeasureList, useOnboarding, useUnits } from '../../hooks'
import { localeFor } from '../../locale'
import { measureWeekday, type ListedMeasure, type MeasureEntry } from '../../measureList'
import { measureText, measureUnitFor, typedFrom } from '../../measureUnits'
import { canCalculateScore } from '../../onboardingFlow'
import { EntryFrame } from '../AreasToAddScreen'
import { healthNumbersToast } from '../HealthNumbers'
import { AppText, DividedCard, doesFooterScroll, PrimaryButton, TextLink } from '../OnboardingParts'
import { measureListKeys } from './consts'
import { MeasureDeleteDialog } from './MeasureDeleteDialog'
import { MeasuresGate, ProfileGate } from './ProfileGate'

export type MeasureListScreenProps = {
  kind: ListedMeasure
  onAdd: () => void
  onClose: () => void
}

// Me → Profile → Weight or Waist (profile.md 6): every number the person typed, newest first. No change since last time, no
// arrow, no chart and no colour (ruling 3.5).
export const MeasureListScreen = (props: MeasureListScreenProps) => (
  <ProfileGate>
    <MeasuresGate>
      <LoadedList {...props} />
    </MeasuresGate>
  </ProfileGate>
)

const LoadedList = ({ kind, onAdd, onClose }: MeasureListScreenProps) => {
  const { t, i18n } = useTranslation()
  const { answers, healthConsent, services } = useOnboarding()
  const { entries, today, remove } = useMeasureList(kind)
  const unit = measureUnitFor(kind, useUnits())
  const { fontScale } = useWindowDimensions()
  const isLarge = fontScale >= largeTextFontScale
  const insets = useSafeAreaInsets()
  const [footerHeight, setFooterHeight] = useState(0)
  const { run, message, show, clear } = useEntrySave()
  const { leave, openOnTop } = useLeaveInFront()
  const [asked, setAsked] = useState<MeasureEntry | null>(null)
  const [isAsking, setAsking] = useState(false)
  const titleRef = useRef<FocusTarget>(null)
  const addRef = useRef<FocusTarget>(null)
  const links = useRef(new Map<string, FocusTarget>())
  const returnFocusRef = useRef<FocusTarget>(null)
  const isAdding = useRef(false)
  const keys = measureListKeys[kind]
  const { hideWeight } = answers.profile
  const isShown = canCalculateScore(healthConsent)
  const close = useCallback(() => leave(onClose), [leave, onClose])

  // The health agreement went off: these numbers aren't shown. A frame later: an open window closes first (AppModal).
  useEffect(() => {
    if (isShown) return undefined
    const frame = requestAnimationFrame(close)
    return () => cancelAnimationFrame(frame)
  }, [close, isShown])

  // The message about a delete stands above the add button, so it never takes its taps; from 150% text the button scrolls,
  // and the message stands above the phone's own bar. Kept while adding one, which has "Save" in the same place.
  const toastBottom = (doesFooterScroll(fontScale) ? insets.bottom : footerHeight) + spacing.item
  useEffect(() => healthNumbersToast.setBottom(toastBottom), [toastBottom])
  useEffect(() => () => healthNumbersToast.setBottom(null), [])

  // Back from adding one: the button gets the screen reader's focus.
  useFocusEffect(
    useCallback(() => {
      if (!isAdding.current) return undefined
      isAdding.current = false
      const frame = focusOn(addRef)
      return () => cancelAnimationFrame(frame)
    }, []),
  )

  const locale = localeFor(i18n.language, services.region)
  const numberOf = ({ value }: MeasureEntry) => measureText(t, typedFrom(value, unit, i18n.language), unit, i18n.language)
  const dateOf = ({ day }: MeasureEntry) => (day === null ? t('profile.weights.fromSetup') : measureWeekday(day, today, locale))
  const deleteLabel = (entry: MeasureEntry) => {
    if (entry.day === null) return hideWeight ? t('profile.weights.deleteSetupHiddenA11y') : t('profile.weights.deleteSetupA11y', { value: numberOf(entry) })
    return hideWeight ? t(keys.deleteHiddenA11y, { date: dateOf(entry) }) : t('profile.weights.deleteA11y', { value: numberOf(entry), date: dateOf(entry) })
  }

  const ask = (entry: MeasureEntry) => {
    clear()
    returnFocusRef.current = links.current.get(entry.key)
    setAsked(entry)
    setAsking(true)
  }

  const confirm = (entry: MeasureEntry) => {
    clear()
    run(async () => {
      if (!(await remove(entry))) return show(t('profile.weights.deleteError'))
      // Its row is gone, so the focus goes to the title, also on Android, where the window doesn't give it back.
      returnFocusRef.current = titleRef.current
      setAsking(false)
      healthNumbersToast.show(keys.deleted)
      focusOn(titleRef)
    })
  }

  const add = () => {
    isAdding.current = true
    openOnTop(onAdd)
  }

  return (
    <>
      {isShown ? (
        <EntryFrame testID={keys.screen} backTestID={keys.back} onBack={close} onFooterHeight={setFooterHeight} footer={<PrimaryButton ref={(view) => void (addRef.current = view)} label={t(keys.add)} onPress={add} testID={keys.addButton} />}>
          <AppText variant="title" ref={(view) => void (titleRef.current = view)}>
            {t(keys.title)}
          </AppText>
          {entries.length === 0 ? (
            <AppText testID={keys.empty}>{t('pillar.detail.notAddedYet')}</AppText>
          ) : (
            <DividedCard>
              {entries.map((entry, index) => (
                <View key={entry.key} style={[styles.row, isLarge && styles.stacked]} testID={`${keys.screen}.row${index}`}>
                  <View style={isLarge ? null : styles.texts}>
                    {hideWeight ? null : <AppText variant="strong">{numberOf(entry)}</AppText>}
                    <AppText variant={hideWeight ? 'body' : 'secondary'}>{dateOf(entry)}</AppText>
                  </View>
                  <TextLink
                    ref={(view) => void links.current.set(entry.key, view)}
                    label={t('profile.weights.delete')}
                    accessibilityLabel={deleteLabel(entry)}
                    onPress={() => ask(entry)}
                    isFlush={isLarge}
                    testID={`${keys.screen}.row${index}.delete`}
                  />
                </View>
              ))}
            </DividedCard>
          )}
        </EntryFrame>
      ) : null}
      <MeasureDeleteDialog
        visible={isShown && isAsking}
        keys={keys}
        detail={asked === null ? '' : hideWeight ? dateOf(asked) : `${numberOf(asked)} · ${dateOf(asked)}`}
        message={message}
        onKeep={() => setAsking(false)}
        onDelete={() => asked && confirm(asked)}
        returnFocusRef={returnFocusRef}
      />
    </>
  )
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.cardGap,
    paddingVertical: spacing.item,
  },
  stacked: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 0,
  },
  texts: {
    flex: 1,
  },
})

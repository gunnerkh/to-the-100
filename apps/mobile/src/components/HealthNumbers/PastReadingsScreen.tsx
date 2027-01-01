import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { focusNow, focusOn, type FocusTarget } from '../../accessibilityFocus'
import type { HealthNumberId } from '../../areaDetail'
import { isBloodPressureImportOn, longTitleMaxFontSizeMultiplier, pillarLabelKeys, spacing } from '../../consts'
import { useSavedReadings, useStoreRead, useThemeColors } from '../../hooks'
import { pastReadingsSections, type PastReading, type PastReadingsSection, type PastReadingsStore } from '../../pastReadings'
import { AppText, DividedCard, PrimaryButton, TextLink } from '../OnboardingParts'
import { TopBar } from '../TopBar'
import { HealthNumbersGate } from './HealthNumbersGate'
import { useHomeWithoutConsent } from './hooks'
import { PastReadingRow } from './PastReadingRow'
import { PastReadingsSkeleton } from './PastReadingsSkeleton'
import { ReadingsLoadError } from './ReadingsLoadError'
import { replacedReadings } from './replacedReadings'

export type PastReadingsScreenProps = {
  openStore: () => Promise<PastReadingsStore>
  // Blood pressure from the health app is switched on (2b): the line under the list says how those readings are kept.
  isImportOn?: boolean
  // Null: the chooser.
  onAdd: (number: HealthNumberId | null) => void
  onOpen: (id: string) => void
  onBack: () => void
  onHome: () => void
}

const firstRowCount = 20
// How long after the return a late read of the list may still move the focus.
const lateReadMs = 2000

// What was tapped, by its key in `targets`, and where its row was in the list.
type Opened = { key: string; place: string | undefined }

const placeOf = (key: string, sections: readonly PastReadingsSection[] | null): string | undefined =>
  sections?.flatMap(({ number, records }) => records.map(({ id }, index) => ({ id, place: `${number}.${index}` }))).find(({ id }) => id === key)?.place

// Every saved reading (docs/design/health-numbers.md 6), from "See all readings" on the Health numbers page.
export const PastReadingsScreen = (props: PastReadingsScreenProps) => (
  <HealthNumbersGate testID="healthNumbers.list" onHome={props.onHome}>
    <LoadedPastReadings {...props} />
  </HealthNumbersGate>
)

const LoadedPastReadings = ({ openStore, isImportOn = isBloodPressureImportOn, onAdd, onOpen, onBack, onHome }: PastReadingsScreenProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const hasConsent = useHomeWithoutConsent(onHome)
  const { status, data, retry } = useStoreRead(openStore, 'pastReadings')
  const isSugarLeftOut = useSavedReadings()?.readings.bloodSugarLeftOut ?? false
  const sections = useMemo(() => (data ? pastReadingsSections(data) : null), [data])
  const titleRef = useRef<FocusTarget>(null)
  // The controls that open another screen, by record ID or `add.<number>`.
  const targets = useRef(new Map<string, FocusTarget>())
  const openedFrom = useRef<Opened | null>(null)
  const isInFront = useRef(true)

  // Back from adding or changing one: the screen reader's focus goes to what was tapped, or to the title when it is gone.
  // A frame later, when the row is in its place.
  const focusOpened = useCallback(({ key }: Opened) => requestAnimationFrame(() => focusNow({ current: targets.current.get(key) }, titleRef)), [])
  useFocusEffect(
    useCallback(() => {
      isInFront.current = true
      // Another reading took its place while its page was open: the focus goes to that one.
      const successor = openedFrom.current ? replacedReadings.take(openedFrom.current.key) : undefined
      if (successor) openedFrom.current = { key: successor, place: undefined }
      const returnedFrom = openedFrom.current
      const frame = returnedFrom ? focusOpened(returnedFrom) : 0
      // After Back with nothing changed no read comes. Another row opened meanwhile stays remembered.
      const forgetting = setTimeout(() => {
        if (openedFrom.current === returnedFrom) openedFrom.current = null
      }, lateReadMs)
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        onBack()
        return true
      })
      return () => {
        isInFront.current = false
        cancelAnimationFrame(frame)
        clearTimeout(forgetting)
        subscription.remove()
      }
    }, [focusOpened, onBack]),
  )
  // The list can be read again a moment after the return, and the row be gone or in another place only then: the focus
  // goes there once more. After that the row is forgotten, because the focus may be anywhere. Behind another screen it
  // stays there.
  useEffect(() => {
    const opened = openedFrom.current
    if (!opened) return
    const place = placeOf(opened.key, sections)
    const isMoved = place !== opened.place || !targets.current.get(opened.key)
    if (!isInFront.current) {
      openedFrom.current = { ...opened, place }
      return
    }
    openedFrom.current = null
    if (isMoved) focusOpened(opened)
  }, [focusOpened, sections])

  const setTarget = (key: string, target: FocusTarget) => {
    if (target) targets.current.set(key, target)
    else targets.current.delete(key)
  }
  const open = (key: string, go: () => void) => {
    openedFrom.current = { key, place: placeOf(key, sections) }
    go()
  }
  const tryAgain = () => {
    // The button goes while it loads.
    focusNow(titleRef)
    retry()
  }

  if (!hasConsent) return null
  return (
    <View testID="healthNumbers.list" style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="healthNumbers.list.scroll" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section * 3 }]}>
        <TopBar onBack={onBack} testID="healthNumbers.list.back">
          <AppText variant="title" maxScale={longTitleMaxFontSizeMultiplier} ref={(view) => void (titleRef.current = view)} testID="healthNumbers.list.title">
            {t(pillarLabelKeys.healthNumbers)}
          </AppText>
        </TopBar>
        <PrimaryButton
          ref={(view) => setTarget('add', view)}
          label={t('pillar.healthNumbers.addReading')}
          onPress={() => open('add', () => onAdd(null))}
          testID="healthNumbers.list.add"
        />
        {sections ? (
          <>
            {sections.map((section) => (
              <Section
                key={section.number}
                {...section}
                isLeftOut={section.number === 'bloodSugar' && isSugarLeftOut}
                setTarget={setTarget}
                onAdd={() => open(`add.${section.number}`, () => onAdd(section.number))}
                onOpen={(id) => open(id, () => onOpen(id))}
              />
            ))}
            <View style={styles.besideCard}>
              <AppText variant="secondary" testID="healthNumbers.list.label.helper">
                {t(isImportOn || data?.imported.length ? 'healthNumbers.list.helperHealthApp' : 'healthNumbers.list.helper')}
              </AppText>
            </View>
          </>
        ) : status === 'error' ? (
          <ReadingsLoadError onRetry={tryAgain} testID="healthNumbers.list" />
        ) : (
          <PastReadingsSkeleton />
        )}
      </ScrollView>
    </View>
  )
}

type SectionProps = PastReadingsSection & {
  // Blood sugar left out of the score (5.2).
  isLeftOut: boolean
  setTarget: (key: string, target: FocusTarget) => void
  onAdd: () => void
  onOpen: (id: string) => void
}

const Section = ({ number, records, isLeftOut, setTarget, onAdd, onOpen }: SectionProps) => {
  const { t } = useTranslation()
  const [isOlderShown, setOlderShown] = useState(false)
  const firstOlder = useRef<FocusTarget>(null)
  const name = t(`pillar.healthNumbers.${number}.name`)
  const shown = isOlderShown ? records : records.slice(0, firstRowCount)
  const showOlder = () => {
    setOlderShown(true)
    // The link is gone.
    focusOn(firstOlder)
  }

  const rowFor = (reading: PastReading, index: number) => (
    <PastReadingRow
      key={reading.id}
      ref={(view) => {
        setTarget(reading.id, view)
        if (index === firstRowCount) firstOlder.current = view
      }}
      reading={reading}
      onPress={() => onOpen(reading.id)}
      testID={`healthNumbers.list.reading.${number}.${index + 1}`}
    />
  )

  return (
    <View testID={`healthNumbers.list.section.${number}`} style={styles.section}>
      <View style={[styles.besideCard, styles.heading]}>
        <AppText variant="question">{name}</AppText>
        {isLeftOut ? (
          <AppText variant="secondary" testID="healthNumbers.list.sugarLeftOut">
            {t('healthNumbers.sugar.leftOut')}
          </AppText>
        ) : null}
      </View>
      <DividedCard>
        {records.length === 0 ? (
          <View style={styles.empty}>
            <AppText variant="quiet">{t('pillar.detail.notAddedYet')}</AppText>
            <View style={styles.addLink}>
              <TextLink
                ref={(view) => setTarget(`add.${number}`, view)}
                isFlush
                isEndAligned
                label={t('pillar.detail.addPart')}
                accessibilityLabel={t('pillar.detail.addPartA11y', { part: name })}
                onPress={onAdd}
                testID={`healthNumbers.list.section.${number}.add`}
              />
            </View>
          </View>
        ) : (
          shown.map(rowFor)
        )}
        {shown.length < records.length ? (
          <TextLink isFlush label={t('healthNumbers.list.showOlder')} onPress={showOlder} testID={`healthNumbers.list.section.${number}.showOlder`} />
        ) : null}
      </DividedCard>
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
  section: {
    gap: spacing.cardGap,
  },
  besideCard: {
    marginHorizontal: 4,
  },
  heading: {
    gap: 2,
  },
  // "Add" beside "Not added yet" when both fit, else under it, at the end side, as on the Health numbers page.
  empty: {
    minHeight: 56,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.cardGap,
  },
  addLink: {
    marginStart: 'auto',
  },
})

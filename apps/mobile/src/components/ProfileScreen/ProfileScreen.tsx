import { useFocusEffect } from 'expo-router'
import { useCallback, useRef, useState, type ComponentRef } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, View, type Text, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { focusOn } from '../../accessibilityFocus'
import { spacing } from '../../consts'
import { useEntrySave, useLeaveOnce, useMeasureList, useOnboarding, useProfileFromHealth, useQuitPlan, useThemeColors, useUnits, type MeasureList } from '../../hooks'
import { localeFor } from '../../locale'
import { measureAddedText } from '../../measureLine'
import type { ListedMeasure } from '../../measureList'
import { measureText, measureUnitFor, typedFrom } from '../../measureUnits'
import { canCalculateScore } from '../../onboardingFlow'
import type { ProfileRowId } from '../../profileFields'
import type { FoundInHealthApp } from '../../profileFromHealth'
import { EntryStatus } from '../AreasToAddScreen'
import { AppText, DividedCard, ToggleRow } from '../OnboardingParts'
import { alcoholOptions } from '../OnboardingSteps'
import { TopBar } from '../TopBar'
import { measureListKeys, sexLabelKeys, tobaccoLabelKeys } from './consts'
import { FromHealthCard } from './FromHealthCard'
import { ProfileGate, ProfileLoading } from './ProfileGate'
import { ProfileRow } from './ProfileRow'

export type ProfileScreenProps = {
  onBack: () => void
  onOpen: (row: ProfileRowId) => void
}

// Me → Profile (docs/design/profile.md 1). The second and third card only with the health agreement (profile 2).
export const ProfileScreen = (props: ProfileScreenProps) => (
  <ProfileGate hasMeasures hasTobacco>
    <ProfileOpening {...props} />
  </ProfileGate>
)

// The card of details from the health app is there from the start or not at all (profile 10).
const ProfileOpening = (props: ProfileScreenProps) => {
  const { isFinding, found } = useProfileFromHealth()
  return isFinding ? <ProfileLoading /> : <ProfileCards {...props} found={found} />
}

const ProfileCards = ({ onBack, onOpen, found }: ProfileScreenProps & { found: FoundInHealthApp | null }) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const leave = useLeaveOnce()
  const { answers, healthConsent, services, editProfile } = useOnboarding()
  const { row: tobacco } = useQuitPlan()
  const units = useUnits()
  const lengthUnit = measureUnitFor('height', units)
  const weights = useMeasureList('weight')
  const waists = useMeasureList('waist')
  const { message, show, clear } = useEntrySave()
  // The switch at the tap, before it is stored.
  const [chosenHide, setChosenHide] = useState<boolean | null>(null)
  const hideTaps = useRef(0)
  const { birthYear, sex, heightCm, wheelchair } = answers.profile
  const hideWeight = chosenHide ?? answers.profile.hideWeight
  const isHealthOn = canCalculateScore(healthConsent)
  const rowRefs = useRef<Partial<Record<ProfileRowId, ViewInstance | null>>>({})
  const opened = useRef<ProfileRowId | null>(null)
  const titleRef = useRef<ComponentRef<typeof Text> | null>(null)
  const focusTitle = useCallback(() => void focusOn(titleRef), [])

  // Back from an entry screen: its row gets the screen reader's focus.
  useFocusEffect(
    useCallback(() => {
      const field = opened.current
      opened.current = null
      if (field === null) return undefined
      const frame = focusOn({ current: rowRefs.current[field] })
      return () => cancelAnimationFrame(frame)
    }, []),
  )

  // The latest one that still counts (profile 2): the number, or with weights hidden when it was added. The person didn't
  // add one from the health app, so that shows its date alone (6.1).
  const measureValue = (kind: ListedMeasure, { current, today }: MeasureList): string | null => {
    if (current === null) return null
    const unit = measureUnitFor(kind, units)
    if (!hideWeight) return measureText(t, typedFrom(current.value, unit, i18n.language), unit, i18n.language)
    return measureAddedText(t, current, today, localeFor(i18n.language, services.region))
  }

  // At once, both ways, with no question. Taps are saved in order; the last one decides what shows.
  const saveHide = async (isHidden: boolean) => {
    const tap = (hideTaps.current += 1)
    clear()
    setChosenHide(isHidden)
    const isSaved = await editProfile({ hideWeight: isHidden })
    if (tap !== hideTaps.current) return
    setChosenHide(null)
    if (!isSaved) show(t('common.saveError'))
  }

  const alcoholOption = alcoholOptions.find(({ value }) => value === answers.alcohol)

  const row = (field: ProfileRowId, label: string, value: string | null) => (
    <ProfileRow
      key={field}
      ref={(view) => {
        rowRefs.current[field] = view
      }}
      label={label}
      value={value}
      onPress={() => {
        opened.current = field
        onOpen(field)
      }}
      testID={`me.profile.${field}`}
    />
  )

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="me.profile" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}>
        <TopBar onBack={() => leave(onBack)} testID="me.profile.back">
          <AppText variant="title" ref={titleRef}>
            {t('profile.title')}
          </AppText>
        </TopBar>
        <AppText>{t('onboarding.profile.note')}</AppText>
        {found === null ? null : <FromHealthCard found={found} onGone={focusTitle} />}
        <DividedCard>
          {row('birthYear', t('onboarding.profile.birthYear'), birthYear === null ? null : String(birthYear))}
          {row('sex', t('onboarding.profile.sex'), sex === null ? null : t(sexLabelKeys[sex]))}
          {row('height', t('onboarding.profile.height'), heightCm === null ? null : measureText(t, typedFrom(heightCm, lengthUnit, i18n.language), lengthUnit, i18n.language))}
          {/* Without the health agreement only birth year, sex and height are asked (profile 2). */}
          {isHealthOn
            ? row('wheelchair', t('profile.wheelchair.row'), wheelchair === null ? null : t(wheelchair ? 'common.yes' : 'common.no'))
            : null}
        </DividedCard>
        {isHealthOn ? (
          <>
            <DividedCard>
              {row('weight', t(measureListKeys.weight.title), measureValue('weight', weights))}
              {row('waist', t(measureListKeys.waist.title), measureValue('waist', waists))}
              <View style={styles.hideWeight}>
                <ToggleRow
                  label={t('onboarding.profile.hideWeight')}
                  value={hideWeight}
                  onChange={(isHidden) => void saveHide(isHidden)}
                  accessibilityHint={t('profile.hideWeightHelper')}
                  testID="me.profile.hideWeight"
                />
                <AppText variant="secondary">{t('profile.hideWeightHelper')}</AppText>
                <EntryStatus message={message} testID="me.profile.hideWeight.error" />
              </View>
            </DividedCard>
            <DividedCard>
              {row('tobacco', t('profile.tobacco.row'), tobacco === null ? null : t(tobaccoLabelKeys[tobacco.status]))}
              {row('alcohol', t('term.pillar.alcohol'), alcoholOption ? t(alcoholOption.labelKey) : null)}
            </DividedCard>
          </>
        ) : null}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  hideWeight: {
    gap: spacing.item / 2,
    paddingVertical: spacing.item,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.item,
    gap: spacing.card,
  },
})

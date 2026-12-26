import { useFocusEffect } from 'expo-router'
import { useCallback, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { focusOn } from '../../accessibilityFocus'
import { spacing } from '../../consts'
import { useLeaveOnce, useOnboarding, useThemeColors, useUnits } from '../../hooks'
import { measureText, measureUnitFor, typedFrom } from '../../measureUnits'
import { canCalculateScore } from '../../onboardingFlow'
import type { ProfileField } from '../../profileFields'
import { AppText, DividedCard } from '../OnboardingParts'
import { TopBar } from '../TopBar'
import { sexLabelKeys } from './consts'
import { ProfileGate } from './ProfileGate'
import { ProfileRow } from './ProfileRow'

export type ProfileScreenProps = {
  onBack: () => void
  onOpen: (field: ProfileField) => void
}

// Me → Profile (docs/design/profile.md 1): the first card. The other two come with 1e-2.
export const ProfileScreen = (props: ProfileScreenProps) => (
  <ProfileGate>
    <ProfileCard {...props} />
  </ProfileGate>
)

const ProfileCard = ({ onBack, onOpen }: ProfileScreenProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const leave = useLeaveOnce()
  const { answers, healthConsent } = useOnboarding()
  const lengthUnit = measureUnitFor('height', useUnits())
  const { birthYear, sex, heightCm, wheelchair } = answers.profile
  const rowRefs = useRef<Partial<Record<ProfileField, ViewInstance | null>>>({})
  const opened = useRef<ProfileField | null>(null)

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

  const row = (field: ProfileField, label: string, value: string | null) => (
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
          <AppText variant="title">{t('profile.title')}</AppText>
        </TopBar>
        <AppText>{t('onboarding.profile.note')}</AppText>
        <DividedCard>
          {row('birthYear', t('onboarding.profile.birthYear'), birthYear === null ? null : String(birthYear))}
          {row('sex', t('onboarding.profile.sex'), sex === null ? null : t(sexLabelKeys[sex]))}
          {row('height', t('onboarding.profile.height'), heightCm === null ? null : measureText(t, typedFrom(heightCm, lengthUnit, i18n.language), lengthUnit, i18n.language))}
          {/* Without the health agreement only birth year, sex and height are asked (profile 2). */}
          {canCalculateScore(healthConsent)
            ? row('wheelchair', t('profile.wheelchair.row'), wheelchair === null ? null : t(wheelchair ? 'common.yes' : 'common.no'))
            : null}
        </DividedCard>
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
    gap: spacing.card,
  },
})

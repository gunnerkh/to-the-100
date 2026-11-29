import Ionicons from '@expo/vector-icons/Ionicons'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { crisisCountries, maxFontSizeMultiplier, minTapTarget, radius, spacing, typography, type CountryHelp } from '../../consts'
import { useIsOffline, useThemeColors } from '../../hooks'
import { countryFromRegion, helpContentFor, spokenDigits, telUrl, unbreakable, type HelpContent } from '../../needHelp'
import { AppText, SecondaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { CrisisLineCard } from './CrisisLineCard'
import type { NeedHelpServices } from './types'

export type NeedHelpScreenProps = {
  services: NeedHelpServices
  onClose: () => void
  // Development builds show unverified drafts under a banner; production builds never do (need-help.md rule 6).
  showUnverified: boolean
}

// The emergency button uses the normal primary style: calm, no red, no warning icon (rule 5). 56 pt tall,
// full width, the number never breaks across lines, and screen readers hear it digit by digit.
const emergencyButtonHeight = 56

type EmergencyProps = {
  number: string
  canCall: boolean
  services: NeedHelpServices
  secondEmergency: CountryHelp['secondEmergency']
}

const EmergencyBlock = ({ number, canCall, services, secondEmergency }: EmergencyProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()

  if (!canCall) {
    return (
      <View style={styles.block}>
        <AppText testID="needHelp.noCalls">{t('help.noCalls.text')}</AppText>
        <Text
          selectable
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          accessibilityLabel={spokenDigits(number)}
          testID="needHelp.emergency.number"
          style={[styles.bigNumber, { color: themeColors.text }]}
        >
          {unbreakable(number)}
        </Text>
      </View>
    )
  }

  return (
    <View style={styles.block}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('help.emergency.button', { number: spokenDigits(number) })}
        onPress={() => void services.openUrl(telUrl(number))}
        testID="needHelp.emergency.call"
        style={({ pressed }) => [styles.emergencyButton, { backgroundColor: themeColors.accent, opacity: pressed ? 0.8 : 1 }]}
      >
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.emergencyLabel, { color: themeColors.onAccent }]}>
          {t('help.emergency.button', { number: unbreakable(number) })}
        </Text>
      </Pressable>
      {secondEmergency ? (
        <SecondaryButton
          label={t(secondEmergency.labelKey)}
          onPress={() => void services.openUrl(telUrl(secondEmergency.number))}
          testID="needHelp.emergency.second"
        />
      ) : null}
    </View>
  )
}

type SectionProps = { services: NeedHelpServices }

// "Talk to someone you trust" (string 366): the share sheet with an editable message. The app sends nothing.
const TrustSection = ({ services }: SectionProps) => {
  const { t } = useTranslation()
  return (
    <View style={styles.block} testID="needHelp.trust">
      <AppText variant="question">{t('help.trust.heading')}</AppText>
      <SecondaryButton label={t('help.trust.button')} onPress={() => void services.share(t('help.trust.message'))} testID="needHelp.trust.message" />
    </View>
  )
}

type DirectoryProps = SectionProps & { url: string }

// Find A Helpline, in the system browser, with no app or user identifier (3.1, H4).
const DirectoryLink = ({ services, url }: DirectoryProps) => {
  const { t } = useTranslation()
  return (
    <View style={styles.block}>
      <SecondaryButton
        label={t('help.fallback.directory')}
        accessibilityHint={t('help.fallback.directoryNote')}
        onPress={() => void services.openUrl(url)}
        testID="needHelp.directory"
      />
      <AppText variant="secondary">{t('help.fallback.directoryNote')}</AppText>
    </View>
  )
}

type ContentProps = { content: HelpContent; canCall: boolean; isOffline: boolean; services: NeedHelpServices }

const HelpBody = ({ content, canCall, isOffline, services }: ContentProps) => {
  const { t } = useTranslation()

  if (content.kind === 'notCovered') {
    return (
      <View style={styles.body} testID="needHelp.state.notCovered">
        <View style={styles.block}>
          <AppText>{t('help.fallback.text')}</AppText>
          <AppText>{t('help.fallback.usually112')}</AppText>
        </View>
        <EmergencyBlock number={content.emergency} canCall={canCall} services={services} secondEmergency={null} />
        <DirectoryLink services={services} url={content.directoryUrl} />
        <TrustSection services={services} />
      </View>
    )
  }

  const emergency = (
    <>
      <AppText>{t('help.emergency.text', { number: unbreakable(content.emergency) })}</AppText>
      <EmergencyBlock number={content.emergency} canCall={canCall} services={services} secondEmergency={content.secondEmergency} />
    </>
  )

  // 5.1: no "Talk to someone" heading and no empty card area; the trusted-person step moves up, then the directory.
  if (content.kind === 'noVerifiedLine') {
    return (
      <View style={styles.body} testID="needHelp.state.noVerifiedLine">
        {emergency}
        <TrustSection services={services} />
        <DirectoryLink services={services} url={content.directoryUrl} />
      </View>
    )
  }

  return (
    <View style={styles.body} testID="needHelp.state.lines">
      {emergency}
      <View style={styles.block} testID="needHelp.lines">
        <AppText variant="question">{t('help.lines.heading')}</AppText>
        {content.lines.map((line, index) => (
          <CrisisLineCard key={line.name} line={line} canCall={canCall} isOffline={isOffline} services={services} testID={`needHelp.line.${index}`} />
        ))}
      </View>
      <TrustSection services={services} />
    </View>
  )
}

type CountryListProps = { onPick: (country: string | null) => void }

// "Change country": for someone travelling, or helping a parent abroad (3.1).
const CountryList = ({ onPick }: CountryListProps) => {
  const { t } = useTranslation()
  return (
    <View style={styles.block} testID="needHelp.country.list">
      <AppText variant="question">{t('help.country.title')}</AppText>
      {crisisCountries.map((country) => (
        <SecondaryButton
          key={country}
          label={t(`help.country.name.${country.toLowerCase() as Lowercase<typeof country>}`)}
          onPress={() => onPick(country)}
          testID={`needHelp.country.option.${country.toLowerCase()}`}
        />
      ))}
      <SecondaryButton label={t('help.country.other')} onPress={() => onPick(null)} testID="needHelp.country.option.other" />
    </View>
  )
}

// Need help? (docs/design/need-help.md 0.4). One job: connect the person with another human. No mood question,
// no score, no tips. Works offline; nothing is sent anywhere and nothing is recorded about opening it.
// TODO(Sulaman): the automatic sheet for explicit self-harm language (section 4) waits for the first free-text
// or voice input; it adds `help.auto.line` above the title and "Back to my log" at the bottom.
export const NeedHelpScreen = ({ services, onClose, showUnverified }: NeedHelpScreenProps) => {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const themeColors = useThemeColors()
  const isOffline = useIsOffline()
  const [country, setCountry] = useState(() => countryFromRegion(services.region))
  const [isPickingCountry, setIsPickingCountry] = useState(false)
  // Until the phone answers, assume it can call: the emergency button must never wait.
  const [canCall, setCanCall] = useState(true)

  useEffect(() => {
    let isActive = true
    services.canMakeCalls().then(
      (value) => {
        if (isActive) setCanCall(value)
      },
      () => undefined,
    )
    return () => {
      isActive = false
    }
  }, [services])

  const content = helpContentFor(country, { includeUnverified: showUnverified })
  const pickCountry = (picked: string | null) => {
    setCountry(picked)
    setIsPickingCountry(false)
  }

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background }]} testID="needHelp.screen">
      <View style={[styles.topBar, { paddingTop: insets.top }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          onPress={onClose}
          hitSlop={spacing.item}
          testID="needHelp.close"
          style={styles.closeButton}
        >
          <Ionicons name="close" size={28} color={themeColors.text} accessibilityElementsHidden importantForAccessibility="no" />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}>
        {showUnverified ? <StatusMessage text={t('help.debug.notVerified')} testID="needHelp.debugBanner" /> : null}
        <AppText variant="title" testID="needHelp.title">
          {t('help.title')}
        </AppText>
        {isPickingCountry ? (
          <CountryList onPick={pickCountry} />
        ) : (
          <HelpBody content={content} canCall={canCall} isOffline={isOffline} services={services} />
        )}
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} testID="needHelp.footer" style={[styles.footer, { color: themeColors.secondaryText }]}>
          {t('help.footer')}
        </Text>
        {isPickingCountry ? null : (
          <TextLink role="button" label={t('help.country.change')} onPress={() => setIsPickingCountry(true)} testID="needHelp.country.change" />
        )}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: spacing.item,
  },
  closeButton: {
    width: minTapTarget,
    height: minTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    gap: spacing.section,
  },
  body: {
    gap: spacing.section,
  },
  block: {
    gap: spacing.item,
  },
  emergencyButton: {
    minHeight: emergencyButtonHeight,
    borderRadius: radius.button,
    paddingHorizontal: spacing.card,
    paddingVertical: spacing.item,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emergencyLabel: {
    fontSize: typography.body,
    fontWeight: '700',
    textAlign: 'center',
  },
  bigNumber: {
    fontSize: typography.screenTitle,
    fontWeight: '700',
  },
  footer: {
    fontSize: typography.secondary,
    lineHeight: typography.secondary * 1.4,
  },
})

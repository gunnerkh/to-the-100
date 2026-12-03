import Ionicons from '@expo/vector-icons/Ionicons'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { crisisCountries, fallbackEmergencyNumber, maxFontSizeMultiplier, minTapTarget, radius, spacing, typography, type CountryHelp } from '../../consts'
import { useIsOffline, useThemeColors } from '../../hooks'
import { clockFor, countryFromRegion, helpContentFor, spokenDigits, telUrl, unbreakable, type ClockReading, type HelpContent } from '../../needHelp'
import { AppText, SecondaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { CrisisLineCard } from './CrisisLineCard'
import type { NeedHelpServices } from './types'

export type NeedHelpScreenProps = {
  services: NeedHelpServices
  onClose: () => void
  // Development builds show unverified drafts under a banner; production builds never do (need-help.md rule 6).
  showUnverified: boolean
}

// What the blocks of the screen can do. `dial` opens tel: and sms: links and switches the screen to the
// no-calls state when the phone can't open them.
type HelpActions = {
  dial: (url: string) => void
  openUrl: (url: string) => void
  share: (message: string) => void
  platform: NeedHelpServices['platform']
}

// The emergency button uses the normal primary style: calm, no red, no warning icon (rule 5). 56 pt tall,
// full width, the number never breaks across lines, and screen readers hear it digit by digit.
const emergencyButtonHeight = 56

type EmergencyProps = {
  number: string
  canCall: boolean
  actions: HelpActions
  secondEmergency: CountryHelp['secondEmergency']
}

const EmergencyBlock = ({ number, canCall, actions, secondEmergency }: EmergencyProps) => {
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
        {secondEmergency ? (
          <Text
            selectable
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            accessibilityLabel={spokenDigits(secondEmergency.number)}
            testID="needHelp.emergency.secondNumber"
            style={[styles.bigNumber, { color: themeColors.text }]}
          >
            {unbreakable(secondEmergency.number)}
          </Text>
        ) : null}
      </View>
    )
  }

  return (
    <View style={styles.block}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('help.emergency.button', { number: spokenDigits(number) })}
        onPress={() => actions.dial(telUrl(number))}
        testID="needHelp.emergency.call"
        style={({ pressed }) => [styles.emergencyButton, { backgroundColor: themeColors.accent, opacity: pressed ? 0.8 : 1 }]}
      >
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.emergencyLabel, { color: themeColors.onAccent }]}>
          {t('help.emergency.button', { number: unbreakable(number) })}
        </Text>
      </Pressable>
      {secondEmergency ? (
        <SecondaryButton
          label={t(secondEmergency.labelKey, { number: unbreakable(secondEmergency.number) })}
          accessibilityLabel={t(secondEmergency.labelKey, { number: spokenDigits(secondEmergency.number) })}
          onPress={() => actions.dial(telUrl(secondEmergency.number))}
          testID="needHelp.emergency.second"
        />
      ) : null}
    </View>
  )
}

type SectionProps = { actions: HelpActions }

// "Talk to someone you trust" (string 366): the share sheet with an editable message. The app sends nothing.
const TrustSection = ({ actions }: SectionProps) => {
  const { t } = useTranslation()
  return (
    <View style={styles.block} testID="needHelp.trust">
      <AppText variant="question">{t('help.trust.heading')}</AppText>
      <SecondaryButton label={t('help.trust.button')} onPress={() => actions.share(t('help.trust.message'))} testID="needHelp.trust.message" />
    </View>
  )
}

type DirectoryProps = SectionProps & { url: string }

// Find A Helpline, in the system browser, with no app or user identifier (3.1, H4).
const DirectoryLink = ({ actions, url }: DirectoryProps) => {
  const { t } = useTranslation()
  return (
    <View style={styles.block}>
      <SecondaryButton
        label={t('help.fallback.directory')}
        accessibilityHint={t('help.fallback.directoryNote')}
        onPress={() => actions.openUrl(url)}
        testID="needHelp.directory"
      />
      <AppText variant="secondary">{t('help.fallback.directoryNote')}</AppText>
    </View>
  )
}

type ContentProps = {
  content: HelpContent
  canCall: boolean
  isOffline: boolean
  clock: ClockReading | null
  actions: HelpActions
}

const HelpBody = ({ content, canCall, isOffline, clock, actions }: ContentProps) => {
  const { t } = useTranslation()

  if (content.kind === 'notCovered') {
    return (
      <View style={styles.body} testID="needHelp.state.notCovered">
        <View style={styles.block}>
          <AppText>{t('help.fallback.text')}</AppText>
          <AppText accessibilityLabel={t('help.fallback.usually112', { number: spokenDigits(fallbackEmergencyNumber) })}>
            {t('help.fallback.usually112', { number: unbreakable(fallbackEmergencyNumber) })}
          </AppText>
        </View>
        <EmergencyBlock number={content.emergency} canCall={canCall} actions={actions} secondEmergency={null} />
        <DirectoryLink actions={actions} url={content.directoryUrl} />
        <TrustSection actions={actions} />
      </View>
    )
  }

  const emergency = (
    <>
      <AppText accessibilityLabel={t('help.emergency.text', { number: spokenDigits(content.emergency) })} testID="needHelp.emergency.text">
        {t('help.emergency.text', { number: unbreakable(content.emergency) })}
      </AppText>
      <EmergencyBlock number={content.emergency} canCall={canCall} actions={actions} secondEmergency={content.secondEmergency} />
    </>
  )

  // 5.1, and Dr. Fatima's ruling for any covered country without a verified line: the country's own emergency
  // number(s), never 112 instead; no "Talk to someone" heading or empty card area; the trusted-person step
  // moves up, then the directory.
  if (content.kind === 'noVerifiedLine') {
    return (
      <View style={styles.body} testID="needHelp.state.noVerifiedLine">
        {emergency}
        <TrustSection actions={actions} />
        <DirectoryLink actions={actions} url={content.directoryUrl} />
      </View>
    )
  }

  return (
    <View style={styles.body} testID="needHelp.state.lines">
      {emergency}
      <View style={styles.block} testID="needHelp.lines">
        <AppText variant="question">{t('help.lines.heading')}</AppText>
        {content.lines.map((line, index) => (
          <CrisisLineCard
            key={line.name}
            line={line}
            canCall={canCall}
            isOffline={isOffline}
            clock={clock}
            platform={actions.platform}
            dial={actions.dial}
            openUrl={actions.openUrl}
            testID={`needHelp.line.${index}`}
          />
        ))}
      </View>
      <TrustSection actions={actions} />
    </View>
  )
}

// A listed country (saved), "Use my phone's region" (forgets the saved one) or "Another country" (the 3.1 fallback for
// this visit; there is no code to save, so the saved choice stays as it was).
type CountryPick = { kind: 'country'; country: string } | { kind: 'phoneRegion' } | { kind: 'another' }

type CountryListProps = { onPick: (pick: CountryPick) => void }

// "Change country": for someone travelling, or helping a parent abroad (3.1, 11.1).
const CountryList = ({ onPick }: CountryListProps) => {
  const { t } = useTranslation()
  return (
    <View style={styles.block} testID="needHelp.country.list">
      <AppText variant="question">{t('help.country.title')}</AppText>
      <SecondaryButton label={t('help.country.useRegion')} onPress={() => onPick({ kind: 'phoneRegion' })} testID="needHelp.country.option.phoneRegion" />
      {crisisCountries.map((country) => (
        <SecondaryButton
          key={country}
          label={t(`help.country.name.${country.toLowerCase() as Lowercase<typeof country>}`)}
          onPress={() => onPick({ kind: 'country', country })}
          testID={`needHelp.country.option.${country.toLowerCase()}`}
        />
      ))}
      <SecondaryButton label={t('help.country.other')} onPress={() => onPick({ kind: 'another' })} testID="needHelp.country.option.other" />
    </View>
  )
}

// Need help? (docs/design/need-help.md 0.4). One job: connect the person with another human. No mood question,
// no score, no tips. Works offline; nothing is sent anywhere and nothing is recorded about opening it.
// TODO(Sulaman), LAUNCH BLOCKER (Dr. Fatima, PR #51): the automatic sheet for explicit self-harm language
// (section 4) is not built. Onboarding screen 1 already has a free-text field, "Something else"
// (`onboarding.welcome.why.otherText` in WelcomeStep.tsx), which section 4.1 says must be checked; it is not
// checked yet. The sheet adds `help.auto.line` above the title and "Back to my log" at the bottom, and must be
// in place, for that field and for every later voice or typed input, before release.
export const NeedHelpScreen = ({ services, onClose, showUnverified }: NeedHelpScreenProps) => {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const themeColors = useThemeColors()
  const isOffline = useIsOffline()
  // The phone's region at once, so the emergency button never waits; the saved country replaces it when it arrives.
  const [country, setCountry] = useState(() => countryFromRegion(services.region))
  const hasPickedCountry = useRef(false)
  const [isPickingCountry, setIsPickingCountry] = useState(false)
  // Until the phone answers, assume it can call: the emergency button must never wait.
  const [canCall, setCanCall] = useState(true)

  // "Change country" is kept until the person picks another one (need-help.md 11.1, T14). A store that can't be read
  // counts as nothing saved; a pick made before the answer wins.
  useEffect(() => {
    let isActive = true
    services.readSavedCountry().then(
      (saved) => {
        if (isActive && saved !== null && !hasPickedCountry.current) setCountry(saved)
      },
      () => undefined,
    )
    return () => {
      isActive = false
    }
  }, [services])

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

  // A tel: or sms: link the phone can't open means it can't call: show the numbers as text instead.
  const dial = useCallback(
    (url: string) => {
      services.openUrl(url).catch(() => setCanCall(false))
    },
    [services],
  )
  const actions: HelpActions = {
    dial,
    openUrl: (url) => void services.openUrl(url).catch(() => undefined),
    share: (message) => void services.share(message).catch(() => undefined),
    platform: services.platform,
  }

  const content = helpContentFor(country, { includeUnverified: showUnverified })
  const clock = content.kind === 'lines' ? clockFor(content.country, services.region, services.now()) : null
  // A failed save still shows the pick for this visit; nothing to tell the person.
  const pickCountry = (pick: CountryPick) => {
    hasPickedCountry.current = true
    setIsPickingCountry(false)
    if (pick.kind === 'another') {
      setCountry(null)
      return
    }
    setCountry(pick.kind === 'country' ? pick.country : countryFromRegion(services.region))
    services.saveCountry(pick.kind === 'country' ? pick.country : null).catch(() => undefined)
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
          <HelpBody content={content} canCall={canCall} isOffline={isOffline} clock={clock} actions={actions} />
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

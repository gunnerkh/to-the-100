import Ionicons from '@expo/vector-icons/Ionicons'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { crisisCountries, fallbackEmergencyNumber, maxFontSizeMultiplier, minTapTarget, radius, spacing, typography, type CountryHelp } from '../../consts'
import { useIsOffline, useThemeColors } from '../../hooks'
import {
  anotherCountry,
  clockFor,
  countryFromRegion,
  helpContentFor,
  isCrisisCountry,
  spokenDigits,
  telUrl,
  unbreakable,
  type ClockReading,
  type HelpContent,
} from '../../needHelp'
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

// A listed country, "Use my phone's region" (forgets the saved one) or "Another country" (saved as ZZ: every open shows
// the 3.1 fallback until the person changes it; founder, 3 Dec).
type CountryPick = { kind: 'country'; country: string } | { kind: 'phoneRegion' } | { kind: 'another' }

type RegionLabelProps = { region: string | null }

// "Use my phone's region (Japan)", or without the brackets when the region or its name isn't known.
const usePhoneRegionLabel = ({ region }: RegionLabelProps): string => {
  const { t, i18n } = useTranslation()
  const country = countryFromRegion(region)
  if (country === null) return t('help.country.useRegionUnknown')
  const name = isCrisisCountry(country)
    ? t(`help.country.name.${country.toLowerCase() as Lowercase<typeof country>}`)
    : regionDisplayName(country, i18n.language)
  return name ? t('help.country.useRegion', { country: name }) : t('help.country.useRegionUnknown')
}

// Hermes may not have Intl.DisplayNames; then the label goes without the name.
const regionDisplayName = (country: string, language: string): string | null => {
  try {
    if (typeof Intl.DisplayNames !== 'function') return null
    return new Intl.DisplayNames([language], { type: 'region', fallback: 'none' }).of(country) ?? null
  } catch {
    return null
  }
}

type CountryListProps = { region: string | null; onPick: (pick: CountryPick) => void }

// "Change country": for someone travelling, or helping a parent abroad (3.1, 11.1).
const CountryList = ({ region, onPick }: CountryListProps) => {
  const { t } = useTranslation()
  const phoneRegionLabel = usePhoneRegionLabel({ region })
  return (
    <View style={styles.block} testID="needHelp.country.list">
      <AppText variant="question">{t('help.country.title')}</AppText>
      <SecondaryButton label={phoneRegionLabel} onPress={() => onPick({ kind: 'phoneRegion' })} testID="needHelp.country.option.phoneRegion" />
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

type OtherShowingProps = { region: string | null; onUseRegion: () => void; onChange: () => void }

// While "Another country" is the saved choice: says so, with both ways out at the top of the screen.
const OtherCountryShowing = ({ region, onUseRegion, onChange }: OtherShowingProps) => {
  const { t } = useTranslation()
  const phoneRegionLabel = usePhoneRegionLabel({ region })
  return (
    <View style={styles.block} testID="needHelp.country.otherShowing">
      <AppText>{t('help.country.otherShowing')}</AppText>
      <TextLink role="button" label={t('help.country.change')} onPress={onChange} testID="needHelp.country.change" />
      <TextLink role="button" label={phoneRegionLabel} onPress={onUseRegion} testID="needHelp.country.otherShowing.useRegion" />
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
  // The saved country from memory (read at app start) on the first frame; the phone's region when nothing is saved,
  // or while the saved value is still unknown, so the emergency button never waits.
  const [country, setCountry] = useState(() => services.savedCountryNow() ?? countryFromRegion(services.region))
  const hasPickedCountry = useRef(false)
  // A saved country that arrives while a finger is on the screen waits until it lifts: a press that started on the
  // shown layout completes with the number shown.
  const isTouching = useRef(false)
  const pendingCountry = useRef<string | undefined>(undefined)
  const [isPickingCountry, setIsPickingCountry] = useState(false)
  // Until the phone answers, assume it can call: the emergency button must never wait.
  const [canCall, setCanCall] = useState(true)

  // Only when memory didn't have it (no synchronous read, or it failed). A failed read keeps the phone's region (and
  // so the 3.1 fallback when that isn't known); a pick made before the answer wins.
  useEffect(() => {
    if (services.savedCountryNow() !== undefined) return undefined
    let isActive = true
    services.readSavedCountry().then(
      (saved) => {
        if (!isActive || saved === null || hasPickedCountry.current) return
        if (isTouching.current) pendingCountry.current = saved
        else setCountry(saved)
      },
      () => undefined,
    )
    return () => {
      isActive = false
    }
  }, [services])

  const onTouchStart = () => {
    isTouching.current = true
  }
  const onTouchEnd = () => {
    isTouching.current = false
    const pending = pendingCountry.current
    pendingCountry.current = undefined
    if (pending !== undefined && !hasPickedCountry.current) setCountry(pending)
  }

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

  // ZZ is never a crisis country: the 3.1 fallback, the directory's home page, and no time zone (`clock` is only read
  // for a country with lines).
  const content = helpContentFor(country, { includeUnverified: showUnverified })
  const clock = content.kind === 'lines' ? clockFor(content.country, services.region, services.now()) : null
  const isOtherCountry = country === anotherCountry
  // A failed save still shows the pick for this visit (memory holds it for this app run); nothing to tell the person.
  const pickCountry = (pick: CountryPick) => {
    hasPickedCountry.current = true
    pendingCountry.current = undefined
    setIsPickingCountry(false)
    const saved = pick.kind === 'country' ? pick.country : pick.kind === 'another' ? anotherCountry : null
    setCountry(saved ?? countryFromRegion(services.region))
    services.saveCountry(saved).catch(() => undefined)
  }

  return (
    <View
      style={[styles.screen, { backgroundColor: themeColors.background }]}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
      testID="needHelp.screen"
    >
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
        {isOtherCountry && !isPickingCountry ? (
          <OtherCountryShowing region={services.region} onUseRegion={() => pickCountry({ kind: 'phoneRegion' })} onChange={() => setIsPickingCountry(true)} />
        ) : null}
        {isPickingCountry ? (
          <CountryList region={services.region} onPick={pickCountry} />
        ) : (
          <HelpBody content={content} canCall={canCall} isOffline={isOffline} clock={clock} actions={actions} />
        )}
        <Text maxFontSizeMultiplier={maxFontSizeMultiplier} testID="needHelp.footer" style={[styles.footer, { color: themeColors.secondaryText }]}>
          {t('help.footer')}
        </Text>
        {isPickingCountry || isOtherCountry ? null : (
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

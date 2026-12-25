import Ionicons from '@expo/vector-icons/Ionicons'
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { crisisCountries, fallbackEmergencyNumber, lineHeights, maxFontSizeMultiplier, minTapTarget, radius, spacing, typography, type CountryHelp } from '../../consts'
import { useHeldFocus, useIsOffline, useThemeColors } from '../../hooks'
import {
  anotherCountry,
  clockFor,
  countryFromRegion,
  helpContentFor,
  isCrisisCountry,
  messageUrl,
  spokenDigits,
  telUrl,
  unbreakable,
  type ClockReading,
  type HelpContent,
} from '../../needHelp'
import { AppText, SecondaryButton, StatusMessage, TextLink } from '../OnboardingParts'
import { BackButton } from '../TopBar'
import { CopyNumberButton } from './CopyNumberButton'
import { CrisisLineCard } from './CrisisLineCard'
import type { AutoHelpKind, NeedHelpPresentation, NeedHelpServices } from './types'

export type NeedHelpScreenProps = {
  services: NeedHelpServices
  onClose: () => void
  // Development builds show unverified drafts under a banner; production builds never do (need-help.md rule 6).
  showUnverified: boolean
  // The automatic sheet (need-help.md 4.3): `help.auto.line` above the title and "Back to my log" always visible at
  // the bottom. Left out: the screen opened by a tap.
  onBackToLog?: () => void
  // The automatic sheet over an answer, not a log, says "Your answer…" and "Back to my answer" (4.3.1). Default 'log'.
  autoKind?: AutoHelpKind
  // Back arrow ('pushed', the route opened from a link) or close ✕ ('sheet': the automatic sheet and the lock screen's
  // overlay). Default 'sheet' (need-help.md 3 item 1, RF-55).
  presentation?: NeedHelpPresentation
  // Inside a `WindowCover` (app lock, "can't open right now"): on iOS a share sheet would open under it.
  isInsideCover?: boolean
}

const autoTextKeys = {
  log: { line: 'help.auto.line', back: 'help.auto.back' },
  answer: { line: 'help.auto.lineAnswer', back: 'help.auto.backAnswer' },
} as const

// Until Seima's AZ and JA answer lines land, those languages hold the English text as a placeholder. A person
// reading Azerbaijani or Japanese then gets their own language's log lines rather than English on the crisis sheet
// (Malik on #231, RF-07). Once the translation differs from English, it is used.
const autoText = (t: TFunction, language: string, kind: AutoHelpKind, part: 'line' | 'back') => {
  const key = autoTextKeys[kind][part]
  if (kind === 'log' || language.startsWith('en')) return t(key)
  const text = t(key)
  return text === t(key, { lng: 'en' }) ? t(autoTextKeys.log[part]) : text
}

// What the blocks of the screen can do. `dial` opens tel: and sms: links and switches the screen to the
// no-calls state when the phone can't open them.
type HelpActions = {
  dial: (url: string) => void
  openUrl: (url: string) => void
  share: (message: string) => void
  // Messages could not open: the line under the trusted-person button, until the next tap.
  hasMessagesFailed: boolean
  messagesFailedRef: RefObject<ViewInstance | null>
  showMessagesFailed: () => void
  // "Copy number" on a phone that can't call. `target` is the tapped button's test ID: after a successful copy
  // "Number copied" shows under it. A failed copy changes nothing on screen; the number stays as selectable text.
  copy: (number: string, target: string) => void
  copiedTarget: string | null
  platform: NeedHelpServices['platform']
}

// need-help.md 3.1: only screen-reader focus may wait for the saved country's read, and for no longer than this.
const needHelpFocusHoldMs = 300

// The emergency button uses the normal primary style: calm, no red, no warning icon (rule 5). 56 pt tall,
// full width, the number never breaks across lines, and screen readers hear it digit by digit.
const emergencyButtonHeight = 56

type EmergencyProps = {
  number: string
  canCall: boolean
  actions: HelpActions
  secondEmergency: CountryHelp['secondEmergency']
}

type EmergencyCopyProps = { number: string; actions: HelpActions; testID: string }

// "Copy number" under an emergency number. Screen readers hear which number it copies, digit by digit.
const EmergencyCopy = ({ number, actions, testID }: EmergencyCopyProps) => {
  const { t } = useTranslation()
  return (
    <CopyNumberButton
      number={number}
      accessibilityLabel={`${t('help.noCalls.copy')}, ${spokenDigits(number)}`}
      onCopy={actions.copy}
      copiedTarget={actions.copiedTarget}
      testID={testID}
    />
  )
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
        <EmergencyCopy number={number} actions={actions} testID="needHelp.emergency.copy" />
        {/* Without the Call buttons the second number needs a plain label, not the button text (Japan: "Police: 110"). */}
        {secondEmergency ? (
          <AppText
            accessibilityLabel={t(secondEmergency.noCallsLabelKey, { number: spokenDigits(secondEmergency.number) })}
            testID="needHelp.emergency.secondLabel"
          >
            {t(secondEmergency.noCallsLabelKey, { number: unbreakable(secondEmergency.number) })}
          </AppText>
        ) : null}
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
        {secondEmergency ? <EmergencyCopy number={secondEmergency.number} actions={actions} testID="needHelp.emergency.secondCopy" /> : null}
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

// "Talk to someone you trust" (string 366): the share sheet with an editable message, or Messages with the same text
// inside a cover on iOS (need-help.md 3 item 5). The app sends nothing.
const TrustSection = ({ actions }: SectionProps) => {
  const { t } = useTranslation()
  return (
    <View style={styles.block} testID="needHelp.trust">
      <AppText variant="question">{t('help.trust.heading')}</AppText>
      <SecondaryButton label={t('help.trust.button')} onPress={() => actions.share(t('help.trust.message'))} testID="needHelp.trust.message" />
      {actions.hasMessagesFailed ? (
        <View ref={actions.messagesFailedRef} collapsable={false} onLayout={actions.showMessagesFailed}>
          <AppText testID="needHelp.trust.failed">{t('help.trust.messagesNotOpened')}</AppText>
        </View>
      ) : null}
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
  // Only while "Another country" (ZZ) is saved: the line above the emergency block, and the two links under the
  // directory button.
  otherCountryLinks?: ReactNode
}

const HelpBody = ({ content, canCall, isOffline, clock, actions, otherCountryLinks }: ContentProps) => {
  const { t } = useTranslation()

  if (content.kind === 'notCovered') {
    return (
      <View style={styles.body} testID="needHelp.state.notCovered">
        <View style={styles.block}>
          {otherCountryLinks ? <AppText testID="needHelp.country.otherShowing">{t('help.country.otherShowing')}</AppText> : null}
          <AppText>{t('help.fallback.text')}</AppText>
          <AppText accessibilityLabel={t('help.fallback.usually112', { number: spokenDigits(fallbackEmergencyNumber) })}>
            {t('help.fallback.usually112', { number: unbreakable(fallbackEmergencyNumber) })}
          </AppText>
        </View>
        <EmergencyBlock number={content.emergency} canCall={canCall} actions={actions} secondEmergency={null} />
        <DirectoryLink actions={actions} url={content.directoryUrl} />
        {otherCountryLinks}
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
            copy={actions.copy}
            copiedTarget={actions.copiedTarget}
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

type OtherCountryLinksProps = { region: string | null; onUseRegion: () => void; onChange: () => void }

// While "Another country" is the saved choice (Hirao's #171 review): both ways out, inside the 3.1 body directly under
// the directory button, so nothing but the one line sits above the emergency button.
const OtherCountryLinks = ({ region, onUseRegion, onChange }: OtherCountryLinksProps) => {
  const { t } = useTranslation()
  const phoneRegionLabel = usePhoneRegionLabel({ region })
  return (
    <View style={styles.block} testID="needHelp.country.otherShowing.links">
      <TextLink role="button" label={t('help.country.change')} onPress={onChange} testID="needHelp.country.change" />
      <TextLink role="button" label={phoneRegionLabel} onPress={onUseRegion} testID="needHelp.country.otherShowing.useRegion" />
    </View>
  )
}

// Need help? (docs/design/need-help.md 0.4). One job: connect the person with another human. No mood question,
// no score, no tips. Works offline; nothing is sent anywhere and nothing is recorded about opening it.
// Opened by a tap, or as the automatic sheet on explicit self-harm language (section 4, `AutoHelpSheet`).
export const NeedHelpScreen = ({ services, onClose, showUnverified, onBackToLog, autoKind = 'log', presentation = 'sheet', isInsideCover = false }: NeedHelpScreenProps) => {
  const { t, i18n } = useTranslation()
  const insets = useSafeAreaInsets()
  const themeColors = useThemeColors()
  const isOffline = useIsOffline()
  // Read once, never switch under a thumb (need-help.md 3.1; T14 (e)). The saved country from memory (read at app
  // start) on the first frame; the phone's region when nothing is saved or the saved value isn't known yet (the 3.1
  // fallback when the region isn't known either). Only the person's own pick changes the country while it's open.
  const [country, setCountry] = useState(() => services.savedCountryNow() ?? countryFromRegion(services.region))
  const [isPickingCountry, setIsPickingCountry] = useState(false)
  // Until the phone answers, assume it can call: the emergency button must never wait.
  const [canCall, setCanCall] = useState(true)
  // The "Copy number" button whose copy last succeeded; "Number copied" shows under it until the next copy.
  const [copiedTarget, setCopiedTarget] = useState<string | null>(null)

  const [hasMessagesFailed, setHasMessagesFailed] = useState(false)
  const scrollRef = useRef<ScrollViewInstance | null>(null)
  const viewportRef = useRef<ViewInstance | null>(null)
  const scrollOffset = useRef(0)
  const messagesFailedRef = useRef<ViewInstance | null>(null)
  // Scrolls just far enough to show the line.
  const showMessagesFailed = () => {
    viewportRef.current?.measureInWindow((_x, top, _width, height) => {
      messagesFailedRef.current?.measureInWindow((_lineX, lineTop, _lineWidth, lineHeight) => {
        const hidden = lineTop + lineHeight + spacing.item - (top + height)
        if (hidden > 0) scrollRef.current?.scrollTo({ y: scrollOffset.current + hidden, animated: false })
      })
    })
  }

  // Memory didn't have it (the synchronous read failed): read it now only to fill memory for the next open. The
  // answer never changes this open. The screen and its Call button are drawn at once; only screen-reader focus waits
  // for the read, up to 300 ms, so the first thing read out is what stays on screen (3.1; T14 (e)).
  const titleRef = useRef<ViewInstance | null>(null)
  // The automatic sheet is read from its line above the title (need-help.md 4.3 and 4.3.1), so focus starts there.
  const autoLineRef = useRef<ViewInstance | null>(null)
  const isFocusHeld = useHeldFocus(onBackToLog ? autoLineRef : titleRef, services.savedCountryNow() === undefined ? services.readSavedCountry : null, needHelpFocusHoldMs)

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
  // Not `dial`: a phone that can't open Messages may still call, so the Call buttons stay.
  const openMessages = (message: string) => {
    setHasMessagesFailed(false)
    services.openUrl(messageUrl(message)).catch(() => {
      setHasMessagesFailed(true)
      AccessibilityInfo.announceForAccessibility(t('help.trust.messagesNotOpened'))
    })
  }
  const actions: HelpActions = {
    dial,
    openUrl: (url) => void services.openUrl(url).catch(() => undefined),
    share: (message) => {
      if (isInsideCover && services.platform === 'ios') openMessages(message)
      else void services.share(message).catch(() => undefined)
    },
    hasMessagesFailed,
    messagesFailedRef,
    showMessagesFailed,
    copy: (number, target) =>
      void services.copyText(number).then(
        () => {
          setCopiedTarget(target)
          AccessibilityInfo.announceForAccessibility(t('help.noCalls.copied'))
        },
        () => undefined,
      ),
    copiedTarget,
    platform: services.platform,
  }

  // ZZ is never a crisis country: the 3.1 fallback, the directory's home page, and no time zone (`clock` is only read
  // for a country with lines).
  const content = helpContentFor(country, { includeUnverified: showUnverified })
  const clock = content.kind === 'lines' ? clockFor(content.country, services.region, services.now()) : null
  const isOtherCountry = country === anotherCountry
  const isPushed = presentation === 'pushed'
  // A failed save still shows the pick for this visit (memory holds it for this app run); nothing to tell the person.
  const pickCountry = (pick: CountryPick) => {
    setIsPickingCountry(false)
    const saved = pick.kind === 'country' ? pick.country : pick.kind === 'another' ? anotherCountry : null
    setCountry(saved ?? countryFromRegion(services.region))
    services.saveCountry(saved).catch(() => undefined)
  }

  return (
    <View
      accessibilityElementsHidden={isFocusHeld}
      importantForAccessibility={isFocusHeld ? 'no-hide-descendants' : 'auto'}
      style={[styles.screen, { backgroundColor: themeColors.background }]}
      testID="needHelp.screen"
    >
      <View style={[isPushed ? styles.backBar : styles.closeBar, { paddingTop: insets.top }]}>
        {isPushed ? (
          <BackButton onBack={onClose} testID="needHelp.back" />
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            onPress={onClose}
            hitSlop={spacing.item}
            testID="needHelp.close"
            style={styles.closeButton}
          >
            <Ionicons name="close" size={28} color={themeColors.accent} accessibilityElementsHidden importantForAccessibility="no" />
          </Pressable>
        )}
      </View>
      <View ref={viewportRef} collapsable={false} style={styles.viewport}>
        <ScrollView
          ref={scrollRef}
          onScroll={(event) => {
            scrollOffset.current = event.nativeEvent.contentOffset.y
          }}
          scrollEventThrottle={16}
          contentContainerStyle={[styles.content, isPushed && styles.contentUnderBack, { paddingBottom: insets.bottom + spacing.section }]}
        >
          {showUnverified ? <StatusMessage isSilent text={t('help.debug.notVerified')} testID="needHelp.debugBanner" /> : null}
          {onBackToLog ? (
            <View ref={autoLineRef} accessible testID="needHelp.auto.lineGroup">
              <AppText testID="needHelp.auto.line">{autoText(t, i18n.language, autoKind, 'line')}</AppText>
            </View>
          ) : null}
          <View ref={titleRef} accessible accessibilityRole="header">
            <AppText variant="title" testID="needHelp.title">
              {t('help.title')}
            </AppText>
          </View>
          {isPickingCountry ? (
            <CountryList region={services.region} onPick={pickCountry} />
          ) : (
            <HelpBody
              content={content}
              canCall={canCall}
              isOffline={isOffline}
              clock={clock}
              actions={actions}
              otherCountryLinks={
                isOtherCountry ? (
                  <OtherCountryLinks region={services.region} onUseRegion={() => pickCountry({ kind: 'phoneRegion' })} onChange={() => setIsPickingCountry(true)} />
                ) : undefined
              }
            />
          )}
          <Text maxFontSizeMultiplier={maxFontSizeMultiplier} testID="needHelp.footer" style={[styles.footer, { color: themeColors.secondaryText }]}>
            {t('help.footer')}
          </Text>
          {isPickingCountry || isOtherCountry ? null : (
            <TextLink role="button" label={t('help.country.change')} onPress={() => setIsPickingCountry(true)} testID="needHelp.country.change" />
          )}
        </ScrollView>
      </View>
      {onBackToLog ? (
        <View style={[styles.autoFooter, { borderColor: themeColors.divider, paddingBottom: Math.max(insets.bottom, spacing.card) }]}>
          <SecondaryButton label={autoText(t, i18n.language, autoKind, 'back')} onPress={onBackToLog} testID="needHelp.auto.back" />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  viewport: {
    flex: 1,
  },
  backBar: {
    flexDirection: 'row',
    paddingHorizontal: spacing.screenPadding,
  },
  closeBar: {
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
  contentUnderBack: {
    paddingTop: spacing.item,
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
    fontWeight: '600',
    textAlign: 'center',
  },
  bigNumber: {
    fontSize: typography.screenTitle,
    fontWeight: '600',
  },
  autoFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.card,
  },
  footer: {
    fontSize: typography.secondary,
    lineHeight: lineHeights.secondary,
  },
})

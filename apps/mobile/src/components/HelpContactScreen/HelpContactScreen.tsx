import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo, AppState, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { focusOn, type FocusRef } from '../../accessibilityFocus'
import { lineHeights, maxFontSizeMultiplier, spacing, typography, webPageIn } from '../../consts'
import { useIsOffline, useLeaveOnce, useOptionalAppLock, useThemeColors } from '../../hooks'
import { keepHelpContactWhole } from '../../japaneseBreaks'
import { CardRowButton, MenuRow } from '../CardRow'
import { AppText, DividedCard } from '../OnboardingParts'
import { TopBar } from '../TopBar'

export type HelpContactServices = {
  // Null: there is no real address yet (team builds only), and what needs it is hidden.
  contactEmail: string | null
  privacyPolicyUrl: string | null
  termsUrl: string | null
  appVersion: string
  openUrl: (url: string) => Promise<unknown>
  copyText: (text: string) => Promise<void>
}

export type HelpContactScreenProps = {
  services: HelpContactServices
  onNeedHelp: () => void
  onBack: () => void
}

// 「お問い合わせ」, the longest word of the Japanese title.
const longestTitleWord = 6

// Me → Help and contact (other-screens, 1f). The same for everyone. The app sends nothing: the mail app and the browser
// get the address and nothing else (rulings 5.12).
export const HelpContactScreen = ({ services, onNeedHelp, onBack }: HelpContactScreenProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const isOffline = useIsOffline()
  const { width, fontScale } = useWindowDimensions()
  // At 200% on 360 the word is wider than the line. Kept whole it would leave its last character alone on a third line;
  // broken freely the title takes two.
  const isTitleWordFitting = longestTitleWord * typography.screenTitle * Math.min(fontScale, maxFontSizeMultiplier) <= width - 2 * spacing.screenPadding
  const leave = useLeaveOnce()
  const [hasMailFailed, setHasMailFailed] = useState(false)
  const [isCopied, setIsCopied] = useState(false)
  const titleRef = useRef<ComponentRef<typeof Text>>(null)
  const needHelpRef = useRef<ViewInstance>(null)
  const emailRef = useRef<ViewInstance>(null)
  const privacyPolicyRef = useRef<ViewInstance>(null)
  const termsRef = useRef<ViewInstance>(null)
  // Where focus goes when the screen is back in front: the title first, then the row that was used. Kept while app lock is
  // on top, so that it is not lost under the lock screen.
  const nextFocus = useRef<FocusRef | null>(titleRef)
  // An answer that comes after the person has left says nothing.
  const isInFront = useRef(false)
  const isAppActive = useRef(AppState.currentState !== 'background')
  const lock = useOptionalAppLock()?.snapshot
  const isUncovered = !lock || lock.setting === 'off' || (lock.setting === 'on' && !lock.isLocked && !lock.isCovered)
  const isUncoveredNow = useRef(isUncovered)
  isUncoveredNow.current = isUncovered

  const { contactEmail, privacyPolicyUrl, termsUrl } = services

  const moveFocus = useCallback((): number | null => {
    const target = nextFocus.current
    if (!target || !isInFront.current || !isAppActive.current || !isUncoveredNow.current) return null
    nextFocus.current = null
    return focusOn(target)
  }, [])

  useFocusEffect(
    useCallback(() => {
      isInFront.current = true
      const frame = moveFocus()
      return () => {
        isInFront.current = false
        if (frame !== null) cancelAnimationFrame(frame)
        setHasMailFailed(false)
        setIsCopied(false)
      }
    }, [moveFocus]),
  )

  // Back from the mail app or the browser.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      isAppActive.current = state === 'active'
      moveFocus()
    })
    return () => subscription.remove()
  }, [moveFocus])

  // App lock opened.
  useEffect(() => {
    if (isUncovered) moveFocus()
  }, [isUncovered, moveFocus])

  const openOutside = async (url: string, row: RefObject<ViewInstance | null>): Promise<boolean> => {
    nextFocus.current = row
    try {
      await services.openUrl(url)
      return true
    } catch {
      nextFocus.current = null
      return false
    }
  }

  const openMail = async (address: string) => {
    const isOpened = await openOutside(`mailto:${address}`, emailRef)
    if (!isInFront.current) return
    setHasMailFailed(!isOpened)
    if (!isOpened) AccessibilityInfo.announceForAccessibility(t('settings.help.noEmailApp'))
  }

  const copyAddress = (address: string) =>
    services.copyText(address).then(
      () => {
        if (!isInFront.current) return
        setIsCopied(true)
        AccessibilityInfo.announceForAccessibility(t('settings.help.addressCopied'))
      },
      () => setIsCopied(false),
    )

  const openNeedHelp = () => {
    nextFocus.current = needHelpRef
    onNeedHelp()
  }

  const webRow = (label: string, url: string, ref: RefObject<ViewInstance | null>, testID: string) => (
    <MenuRow
      ref={ref}
      role="link"
      label={label}
      drawnLabel={keepHelpContactWhole(label)}
      helper={isOffline ? t('help.chat.offline') : undefined}
      accessibilityLabel={label}
      accessibilityHint={isOffline ? t('help.chat.offline') : undefined}
      onPress={() => {
        if (!isOffline) void openOutside(webPageIn(url, i18n.language), ref)
      }}
      testID={testID}
    />
  )

  const title = t('settings.help.title')
  const emailLabel = t('me.privacy.deleteAccount.emailUs')
  const version = t('settings.help.appVersion', { version: services.appVersion })

  return (
    <View style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView testID="me.helpContact" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}>
        <View style={styles.heading}>
          <TopBar onBack={() => leave(onBack)} testID="me.helpContact.back">
            <AppText ref={titleRef} variant="title" accessibilityLabel={title} testID="me.helpContact.title">
              {isTitleWordFitting ? keepHelpContactWhole(title) : title}
            </AppText>
          </TopBar>
          {contactEmail ? <AppText testID="me.helpContact.beforeEmail">{t('settings.help.beforeEmail')}</AppText> : null}
        </View>
        <DividedCard>
          <MenuRow ref={needHelpRef} label={t('help.link')} icon="hand-left-outline" onPress={openNeedHelp} testID="me.helpContact.needHelp" />
        </DividedCard>
        {contactEmail ? (
          <DividedCard>
            <View>
              <MenuRow
                ref={emailRef}
                label={emailLabel}
                drawnLabel={keepHelpContactWhole(emailLabel)}
                helper={contactEmail}
                accessibilityLabel={`${emailLabel}, ${contactEmail}`}
                onPress={() => void openMail(contactEmail)}
                testID="me.helpContact.emailUs"
              />
              {hasMailFailed ? (
                <View style={styles.note}>
                  <AppText variant="secondary" testID="me.helpContact.noEmailApp">
                    {t('settings.help.noEmailApp')}
                  </AppText>
                </View>
              ) : null}
            </View>
            <View>
              <CardRowButton accessibilityRole="button" onPress={() => void copyAddress(contactEmail)} testID="me.helpContact.copyAddress">
                <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.action, { color: themeColors.accent }]}>
                  {t('settings.help.copyAddress')}
                </Text>
              </CardRowButton>
              {isCopied ? (
                <View style={styles.note}>
                  <AppText variant="secondary" testID="me.helpContact.addressCopied">
                    {t('settings.help.addressCopied')}
                  </AppText>
                </View>
              ) : null}
            </View>
          </DividedCard>
        ) : null}
        <DividedCard>
          {privacyPolicyUrl ? webRow(t('settings.help.privacyPolicy'), privacyPolicyUrl, privacyPolicyRef, 'me.helpContact.privacyPolicy') : null}
          {termsUrl ? webRow(t('settings.help.terms'), termsUrl, termsRef, 'me.helpContact.terms') : null}
          <View style={styles.version}>
            <AppText variant="secondary" accessibilityLabel={version} testID="me.helpContact.appVersion">
              {keepHelpContactWhole(version)}
            </AppText>
          </View>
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
    gap: spacing.cardGap,
  },
  heading: {
    gap: spacing.item,
    marginBottom: spacing.item / 2,
  },
  action: {
    fontSize: typography.body,
    lineHeight: lineHeights.body,
    fontWeight: '600',
  },
  // Under the row it belongs to, inside the card.
  note: {
    paddingBottom: spacing.item,
  },
  version: {
    minHeight: 56,
    justifyContent: 'center',
    paddingVertical: spacing.item,
  },
})

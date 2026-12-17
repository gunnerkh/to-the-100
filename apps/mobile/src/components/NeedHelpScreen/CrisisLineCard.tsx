import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { StyleSheet, Text, View } from 'react-native'
import { maxFontSizeMultiplier, radius, spacing, typography, type CrisisLine } from '../../consts'
import { openStateAt, serviceLanguageNote, smsUrl, spokenDigits, telUrl, unbreakable, type ClockReading } from '../../needHelp'
import { useThemeColors } from '../../hooks'
import { AppText, SecondaryButton } from '../OnboardingParts'
import { CopyNumberButton } from './CopyNumberButton'

export type CrisisLineCardProps = {
  line: CrisisLine
  canCall: boolean
  isOffline: boolean
  // The time in the line's country; null when it can't be known (then only the hours range shows).
  clock: ClockReading | null
  platform: 'ios' | 'android'
  // Opens a tel: or sms: link; the screen switches to the no-calls state if the phone can't open it.
  dial: (url: string) => void
  openUrl: (url: string) => void
  // "Copy number" in place of "Call" on a phone that can't call (need-help.md 6, RF-55).
  copy: (number: string, target: string) => void
  // The "Copy number" button whose copy last succeeded (its test ID), or null.
  copiedTarget: string | null
  testID: string
}

const hoursText = (t: TFunction, line: CrisisLine, clock: ClockReading | null): string => {
  const { hours } = line
  if (hours.kind === 'open24') return t('help.card.open24')
  const state = openStateAt(hours, clock)
  if (state.kind === 'closed') return t('help.card.reopens', { time: state.reopensAt })
  if (state.kind === 'open' && state.until) return t('help.card.openUntil', { time: state.until })
  return t('help.card.hours', { opens: hours.opens, closes: hours.closes })
}

const costText = (t: TFunction, line: CrisisLine): string | null => {
  if (line.call === null) return null
  if (line.cost === 'free') return t('help.card.free')
  if (line.cost === 'charged') return t('help.card.charges')
  return null
}

// One crisis-line card (need-help.md 3, item 4): name as the service writes it, cost, hours, language, the
// number as text (so it can be read out or copied), and its buttons. Read as one group, then its buttons.
export const CrisisLineCard = ({ line, canCall, isOffline, clock, platform, dial, openUrl, copy, copiedTarget, testID }: CrisisLineCardProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const language = serviceLanguageNote(line, i18n.language)
  const shownNumber = line.call ?? line.text?.number ?? null
  const monthlyNote = line.hours.kind === 'daily' && line.hours.monthly ? t(line.hours.monthly.noteKey) : null
  const details = [
    costText(t, line),
    hoursText(t, line, clock),
    monthlyNote,
    language ? t('help.card.language', { language: t(`help.languageName.${language}`) }) : null,
  ].filter((part): part is string => part !== null)
  // The group is one element for screen readers, so its label carries the number digit by digit.
  const groupLabel = [line.name, ...details, shownNumber ? spokenDigits(shownNumber) : null].filter(Boolean).join(', ')

  return (
    <View style={[styles.card, { borderColor: themeColors.border }]} testID={testID}>
      <View accessible accessibilityLabel={groupLabel} style={styles.info}>
        <AppText variant="question">{line.name}</AppText>
        {details.map((detail) => (
          <AppText key={detail} variant="secondary">
            {detail}
          </AppText>
        ))}
        {shownNumber ? (
          <Text
            selectable
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            testID={`${testID}.number`}
            style={[styles.number, { color: themeColors.text }, !canCall && styles.numberLarge]}
          >
            {unbreakable(shownNumber)}
          </Text>
        ) : null}
      </View>
      {line.call && canCall ? (
        <SecondaryButton
          label={t('help.card.call')}
          accessibilityLabel={t('help.card.callA11yLabel', { name: line.name })}
          onPress={() => dial(telUrl(line.call ?? ''))}
          testID={`${testID}.call`}
        />
      ) : null}
      {shownNumber && !canCall ? (
        <CopyNumberButton
          number={shownNumber}
          accessibilityLabel={`${t('help.noCalls.copy')}, ${line.name}, ${spokenDigits(shownNumber)}`}
          onCopy={copy}
          copiedTarget={copiedTarget}
          testID={`${testID}.copy`}
        />
      ) : null}
      {line.text && canCall ? (
        <SecondaryButton
          label={t('help.card.text')}
          accessibilityLabel={t('help.card.textA11yLabel', { name: line.name })}
          onPress={() => dial(smsUrl(line.text?.number ?? '', line.text?.body ?? null, platform))}
          testID={`${testID}.text`}
        />
      ) : null}
      {line.chatUrl ? (
        <>
          <SecondaryButton
            label={t('help.card.chat')}
            accessibilityLabel={t('help.card.chatA11yLabel', { name: line.name })}
            onPress={() => openUrl(line.chatUrl ?? '')}
            testID={`${testID}.chat`}
          />
          {/* Stays visible offline, with a note (need-help.md 6). */}
          {isOffline ? <AppText variant="secondary">{t('help.chat.offline')}</AppText> : null}
        </>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
  info: {
    gap: 2,
  },
  number: {
    fontSize: typography.body,
    lineHeight: typography.body * 1.4,
    fontWeight: '600',
  },
  numberLarge: {
    fontSize: typography.sectionTitle,
    lineHeight: typography.sectionTitle * 1.3,
  },
})

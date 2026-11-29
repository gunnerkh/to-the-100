import { useTranslation } from 'react-i18next'
import { StyleSheet, Text, View } from 'react-native'
import { maxFontSizeMultiplier, radius, spacing, typography, type CrisisLine } from '../../consts'
import { useThemeColors } from '../../hooks'
import { openStateAt, serviceLanguageNote, smsUrl, spokenDigits, telUrl, unbreakable } from '../../needHelp'
import { AppText, SecondaryButton } from '../OnboardingParts'
import type { NeedHelpServices } from './types'

export type CrisisLineCardProps = {
  line: CrisisLine
  canCall: boolean
  isOffline: boolean
  services: NeedHelpServices
  testID: string
}

// One crisis-line card (need-help.md 3, item 4): name as the service writes it, cost, hours, language, the
// number as text (so it can be read out or copied), and its buttons. Read as one group, then its buttons.
export const CrisisLineCard = ({ line, canCall, isOffline, services, testID }: CrisisLineCardProps) => {
  const { t, i18n } = useTranslation()
  const themeColors = useThemeColors()
  const openState = openStateAt(line.hours, services.now())
  const language = serviceLanguageNote(line, i18n.language)
  const shownNumber = line.call ?? line.text?.number ?? null

  const hoursText =
    line.hours.kind === 'open24'
      ? t('help.card.open24')
      : openState.open
        ? t('help.card.hours', { opens: line.hours.opens, closes: line.hours.closes })
        : t('help.card.reopens', { time: openState.reopensAt })
  const costText = line.call === null ? null : line.cost === 'free' ? t('help.card.free') : line.cost === 'charged' ? t('help.card.charges') : null
  const details = [costText, hoursText, language ? t('help.card.language', { language: t(`help.languageName.${language}`) }) : null].filter(
    (part): part is string => part !== null,
  )

  return (
    <View style={[styles.card, { borderColor: themeColors.border }]} testID={testID}>
      <View accessible style={styles.info}>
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
            accessibilityLabel={spokenDigits(shownNumber)}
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
          onPress={() => void services.openUrl(telUrl(line.call ?? ''))}
          testID={`${testID}.call`}
        />
      ) : null}
      {line.text && canCall ? (
        <SecondaryButton
          label={t('help.card.text')}
          accessibilityLabel={t('help.card.textA11yLabel', { name: line.name })}
          onPress={() => void services.openUrl(smsUrl(line.text?.number ?? '', line.text?.body ?? null, services.platform))}
          testID={`${testID}.text`}
        />
      ) : null}
      {line.chatUrl ? (
        <>
          <SecondaryButton
            label={t('help.card.chat')}
            accessibilityLabel={t('help.card.chatA11yLabel', { name: line.name })}
            onPress={() => void services.openUrl(line.chatUrl ?? '')}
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

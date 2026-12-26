import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { radius, spacing } from '../../consts'
import { useAreaItemTexts, useAreasToAdd, useThemeColors } from '../../hooks'
import type { HomeLayout } from '../../homeState'
import { keepAreasToAddWhole } from '../../japaneseBreaks'
import { AppText, SecondaryButton, TextLink } from '../OnboardingParts'
import type { OpenHomeLink } from './types'

export type AreasToAddCardProps = { layout: HomeLayout; onOpen: OpenHomeLink }

// One area to add at a time, under Your areas (home-and-pillars A2). The count holds the ones put off too. Secondary: the
// only primary button on Home is the check-in's.
export const AreasToAddCard = ({ layout, onOpen }: AreasToAddCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const { groups, suggestion, putOff } = useAreasToAdd()
  const textsFor = useAreaItemTexts()
  if (!groups || !suggestion) return null
  const { area, line, buttonLabel, link } = textsFor(suggestion)

  return (
    <View testID="home.areasToAdd" style={[styles.card, { backgroundColor: themeColors.card }]}>
      <AppText variant="question">{t('home.areasToAdd.title', { count: groups.items.length })}</AppText>
      <View testID={`home.areasToAdd.item.${suggestion.id}`} pointerEvents="none" style={styles.marker} />
      <View accessible accessibilityLabel={`${area}. ${line}`}>
        <AppText variant="strong">{area}</AppText>
        <AppText>{keepAreasToAddWhole(line)}</AppText>
      </View>
      <View style={layout === 'large' ? styles.stacked : styles.buttons}>
        {link ? (
          <View style={layout === 'large' ? null : styles.half}>
            <SecondaryButton label={keepAreasToAddWhole(buttonLabel)} accessibilityLabel={buttonLabel} onPress={() => onOpen(link)} testID="home.areasToAdd.add" />
          </View>
        ) : null}
        <View style={[layout === 'large' ? null : styles.half, styles.notNow]}>
          <TextLink label={t('common.notNow')} onPress={() => putOff(suggestion.id)} testID="home.areasToAdd.notNow" />
        </View>
      </View>
      <AppText variant="secondary" accessibilityLabel={t('pillar.detail.addHelper')}>
        {keepAreasToAddWhole(t('pillar.detail.addHelper'))}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing.card,
    gap: spacing.item,
  },
  // For Maestro only: which item the card shows. Takes no room.
  marker: {
    position: 'absolute',
    width: 1,
    height: 1,
  },
  buttons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.card,
  },
  stacked: {
    gap: spacing.item,
  },
  half: {
    flex: 1,
  },
  notNow: {
    alignItems: 'center',
  },
})

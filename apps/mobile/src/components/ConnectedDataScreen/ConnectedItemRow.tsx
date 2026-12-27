import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { addDays } from '../../checkInAnswers'
import type { ConnectedRow } from '../../connectedData'
import { spacing } from '../../consts'
import { useOnboarding } from '../../hooks'
import { localeFor } from '../../locale'
import { measureDay } from '../../measureList'
import { AppText } from '../OnboardingParts'

export type ConnectedItemRowProps = ConnectedRow & {
  healthApp: string
  // The calendar day of the reading.
  today: string
}

// One item: its name, and under it what the latest reading found. Not a button, never a value (connected-data.md 2 and 3).
export const ConnectedItemRow = ({ item, status, healthApp, today }: ConnectedItemRowProps) => {
  const { t, i18n } = useTranslation()
  const { services } = useOnboarding()
  const name = t(item.labelKeys[services.healthAdapter.platform])

  const dateOf = (day: string): string => {
    if (day === today) return t('connectedData.today')
    if (day === addDays(today, -1)) return t('connectedData.yesterday')
    return measureDay(day, today, localeFor(i18n.language, services.region))
  }

  const line = (() => {
    switch (status.kind) {
      case 'off':
        return t('connectedData.offInHealthConnect')
      case 'latest':
        return t('connectedData.latest', { date: dateOf(status.day) })
      case 'found':
        return t('connectedData.found', { healthApp })
      case 'nothingRecent':
        return t('connectedData.nothingRecent')
      case 'nothingYet':
        return t('connectedData.nothingYet')
    }
  })()
  const label = status.kind === 'latest' ? t('connectedData.latestA11y', { item: name, date: dateOf(status.day) }) : `${name}. ${line}`

  return (
    <View accessible accessibilityLabel={label} testID={`connectedData.item.${item.id}`} style={styles.row}>
      <AppText>{name}</AppText>
      <AppText variant="secondary" testID={status.kind === 'off' ? `connectedData.item.${item.id}.off` : undefined}>
        {line}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: spacing.item,
  },
})

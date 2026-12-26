import { useTranslation } from 'react-i18next'
import { StyleSheet, View } from 'react-native'
import { radius, spacing } from '../../consts'
import { useThemeColors } from '../../hooks'
import type { OnlyHereLine } from '../../signOutOnlyHere'
import { BulletList, ExportLine } from '../DeletionParts'
import { AppText } from '../OnboardingParts'

export type OnlyHereCardProps = {
  lines: readonly OnlyHereLine[]
  onOpenExport: () => void
}

// Literal, so the e2e ID check sees each one.
const lineTestIDs: Record<OnlyHereLine, string> = {
  unfinishedReview: 'me.signOut.phoneOnly.review',
  scoreAnswers: 'me.signOut.phoneOnly.score',
  sleepTimes: 'me.signOut.phoneOnly.sleep',
  logDetails: 'me.signOut.phoneOnly.logs',
  setupAnswers: 'me.signOut.phoneOnly.setup',
}

// "Saved only on this phone": what a sign-out deletes for good (other-screens.md, RF-210; Dr. Fatima's ruling 4.1).
export const OnlyHereCard = ({ lines, onOpenExport }: OnlyHereCardProps) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  return (
    <View style={[styles.card, { backgroundColor: themeColors.card }]} testID="me.signOut.phoneOnly">
      <AppText variant="question">{t('account.signOut.onlyHere.heading')}</AppText>
      <AppText>{t('account.signOut.onlyHere.intro')}</AppText>
      <BulletList items={lines.map((line) => ({ text: t(`account.signOut.onlyHere.${line}`), testID: lineTestIDs[line] }))} gap={spacing.cardGap} testID="me.signOut.phoneOnly.list" />
      <ExportLine onPress={onOpenExport} screen="signOut" />
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.card,
    borderRadius: radius.card,
    gap: spacing.item,
  },
})

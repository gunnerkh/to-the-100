import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { HealthNumberId } from '../../areaDetail'
import { spacing } from '../../consts'
import { healthNumberIds } from '../../healthNumberEntry'
import { useLeaveInFront, useLeaveRefused, useThemeColors } from '../../hooks'
import { AppText, SecondaryButton } from '../OnboardingParts'
import { TopBar } from '../TopBar'
import { EntryFlow } from './EntryFlow'
import { HealthNumbersGate, HealthNumbersLoading } from './HealthNumbersGate'
import { useEntryPreferences, useHomeWithoutConsent } from './hooks'
import type { HealthNumberEntryServices } from './types'

export type HealthNumberEntryScreenProps = {
  // The number from the link; null opens the chooser (design 4.1).
  number: HealthNumberId | null
  services: HealthNumberEntryServices
  // After saving, or Back with nothing typed or after "Discard": to where the entry was opened from (design 3).
  onClose: () => void
  // Health information off (decision 51), or setup not finished: closes to Home at once, with no message, discarding
  // input (E10).
  onHome: () => void
}

// Add a reading by number pad (docs/design/health-numbers.md 4 and 5; F7 part 1). Two steps: the reading, then the
// target question; the confirm sheet only for a confirm-band value. Nothing is saved until "Save reading".
export const HealthNumberEntryScreen = (props: HealthNumberEntryScreenProps) => (
  <HealthNumbersGate testID="healthNumbers.add" onHome={props.onHome}>
    <LoadedEntryScreen {...props} />
  </HealthNumbersGate>
)

const LoadedEntryScreen = ({ number: linkedNumber, services, onClose, onHome }: HealthNumberEntryScreenProps) => {
  const { leave: leaveInFront } = useLeaveInFront()
  const { leave, leaveRefused } = useLeaveRefused(leaveInFront)
  const close = useCallback(() => leave(onClose), [leave, onClose])
  const goHome = useCallback(() => leave(onHome), [leave, onHome])
  const hasConsent = useHomeWithoutConsent(goHome)
  const [number, setNumber] = useState<HealthNumberId | null>(linkedNumber)
  const preferences = useEntryPreferences(services, hasConsent)

  if (!hasConsent && (number === null || preferences === null)) return null
  if (number === null) return <Chooser onChoose={setNumber} onBack={close} />
  if (preferences === null) return <HealthNumbersLoading testID="healthNumbers.add" />
  return <EntryFlow key={number} number={number} preferences={preferences} services={services} isOpen={hasConsent} onClose={close} onRefused={(refusedAs) => leaveRefused(refusedAs, onHome)} />
}

// 4.1: one button per number, fixed order, no primary. "Scan a lab report" comes with the lab photo (F7 part 3).
const Chooser = ({ onChoose, onBack }: { onChoose: (number: HealthNumberId) => void; onBack: () => void }) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  return (
    <View testID="healthNumbers.add" style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.section }]}>
        <TopBar onBack={onBack} testID="healthNumbers.add.back">
          <AppText variant="title" testID="healthNumbers.add.title">
            {t('pillar.healthNumbers.addReading')}
          </AppText>
        </TopBar>
        {healthNumberIds.map((id) => (
          <SecondaryButton key={id} label={t(`pillar.healthNumbers.${id}.name`)} onPress={() => onChoose(id)} testID={`healthNumbers.add.choose.${id}`} />
        ))}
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
    gap: spacing.section,
  },
})

import type { HealthNumberRecord, HealthSaveRefusal, ImportedReadingRecord } from '@tothe100/platform-storage'
import { useCallback, useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { spacing } from '../../consts'
import { numberForType } from '../../healthNumberEntry'
import { useLeaveInFront, useLeaveRefused, useStoreRead, useThemeColors } from '../../hooks'
import type { PastReadingsStore } from '../../pastReadings'
import { TopBar } from '../TopBar'
import { EntryFlow } from './EntryFlow'
import { HealthNumbersGate, HealthNumbersLoading } from './HealthNumbersGate'
import { healthNumbersToast } from './healthNumbersToast'
import { useEntryPreferences, useHomeWithoutConsent } from './hooks'
import { ImportedReadingPage } from './ImportedReadingPage'
import { ReadingsLoadError } from './ReadingsLoadError'
import type { HealthNumberEntryServices } from './types'

export type HealthNumberEditScreenProps = {
  // The record ID of the reading.
  id: string
  openStore: () => Promise<PastReadingsStore>
  services: HealthNumberEntryServices
  // To the past readings.
  onClose: () => void
  onHome: () => void
}

// `healthEraseCount`: from the read that found the reading. One saved after an erase belongs to the new count.
type OpenImported = { reading: ImportedReadingRecord; healthEraseCount: number | undefined }

// Change or delete a saved reading (docs/design/health-numbers.md 7): the entry's two steps, filled in, or the page of one from the health app.
export const HealthNumberEditScreen = (props: HealthNumberEditScreenProps) => (
  <HealthNumbersGate testID="healthNumbers.edit" onHome={props.onHome}>
    <LoadedEditScreen {...props} />
  </HealthNumbersGate>
)

const LoadedEditScreen = ({ id, openStore, services, onClose, onHome }: HealthNumberEditScreenProps) => {
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const { leave: leaveInFront } = useLeaveInFront()
  const { leave, leaveRefused } = useLeaveRefused(leaveInFront)
  const goHome = useCallback(() => leave(onHome), [leave, onHome])
  const hasConsent = useHomeWithoutConsent(goHome)
  const preferences = useEntryPreferences(services, hasConsent)
  const { status, data, retry } = useStoreRead(openStore, 'pastReadings', { keepsWhenUnsure: true })
  // As it was when the page opened: a change on another phone doesn't replace what is being typed; the last save wins.
  const [opened, setOpened] = useState<{ reading: HealthNumberRecord; healthEraseCount: number | undefined } | null>(null)
  const reading = opened?.reading ?? null
  const [isDeleting, setDeleting] = useState(false)
  // One from the health app has its own page (7.1). Always as last read: its answer can come from another phone.
  const [imported, setImported] = useState<OpenImported | null>(null)
  const found = data?.records.find((record) => record.id === id)
  if (found && !opened) setOpened({ reading: found, healthEraseCount: data?.healthEraseCount })
  const foundImported = data?.imported.find((record) => record.id === id)
  if (foundImported && foundImported !== imported?.reading) setImported({ reading: foundImported, healthEraseCount: data?.healthEraseCount })
  // Deleted on another phone, or with all health information.
  const isGone = status === 'ready' ? !found && !foundImported : (reading !== null || imported !== null) && data === null

  const close = useCallback(() => leave(onClose), [leave, onClose])
  const closeAsGone = useCallback(
    () =>
      leave(() => {
        healthNumbersToast.show('healthNumbers.edit.gone')
        onClose()
      }),
    [leave, onClose],
  )

  useEffect(() => {
    if (!isGone || !hasConsent || isDeleting || imported) return undefined
    // A frame later: an open window closes first (AppModal).
    const frame = requestAnimationFrame(closeAsGone)
    return () => cancelAnimationFrame(frame)
  }, [closeAsGone, hasConsent, imported, isDeleting, isGone])

  // Asked at "Save": the page may not have heard of it yet.
  const leaveIfGone = async (): Promise<boolean> => {
    const { records, healthEraseCount } = await (await openStore()).load()
    if (records.some((record) => record.id === id)) return false
    if (healthEraseCount === opened?.healthEraseCount) closeAsGone()
    else goHome()
    return true
  }

  const deleteReading = async () => {
    setDeleting(true)
    try {
      await services.deleteReading(id)
    } catch (error) {
      // Deleted on another phone meanwhile: the page closes as gone after all.
      setDeleting(false)
      throw error
    }
  }

  const closeRefused = (refusedAs: HealthSaveRefusal) => leaveRefused(refusedAs, onHome)
  if (imported) {
    return (
      <ImportedReadingPage
        reading={imported.reading}
        healthEraseCount={imported.healthEraseCount}
        isGone={isGone}
        hasConsent={hasConsent}
        openStore={openStore}
        services={services}
        leave={leave}
        onRefused={closeRefused}
        onClose={onClose}
        onHome={onHome}
      />
    )
  }
  if (reading && preferences) {
    return (
      <EntryFlow
        number={numberForType(reading.numberType)}
        preferences={preferences}
        services={services}
        isOpen={hasConsent && !isGone}
        onClose={close}
        onRefused={closeRefused}
        editing={{ reading, onDelete: deleteReading, leaveIfGone }}
      />
    )
  }
  if (!hasConsent || isGone) return null
  if (status !== 'error') return <HealthNumbersLoading testID="healthNumbers.edit" />
  return (
    <View testID="healthNumbers.edit" style={[styles.screen, { backgroundColor: themeColors.background, paddingTop: insets.top }]}>
      <TopBar onBack={close} testID="healthNumbers.edit.back" />
      <ReadingsLoadError onRetry={retry} testID="healthNumbers.edit" />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: spacing.screenPadding,
    gap: spacing.card,
  },
})

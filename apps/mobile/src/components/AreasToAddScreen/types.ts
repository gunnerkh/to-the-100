import type { HealthSaveRefusal } from '@tothe100/platform-storage'

export { isEntryQuestion } from '../../areasToAdd'
export type { EntryQuestion } from '../../areasToAdd'

export type EntryProps = {
  // The health agreement refused the save (RF-250): the page closes, and the toast says why.
  onRefused: (refusedAs: HealthSaveRefusal) => void
  // After the save.
  onSaved: () => void
  // Back: nothing is saved.
  onBack: () => void
}

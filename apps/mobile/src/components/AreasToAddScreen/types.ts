export { isEntryQuestion } from '../../areasToAdd'
export type { EntryQuestion } from '../../areasToAdd'

export type EntryProps = {
  // After the save.
  onSaved: () => void
  // Back: nothing is saved.
  onBack: () => void
}

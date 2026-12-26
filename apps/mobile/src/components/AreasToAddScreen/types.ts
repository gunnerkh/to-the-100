export const entryQuestions = ['strength', 'closePeople', 'groups', 'purpose', 'weight', 'height', 'waist', 'tobacco'] as const

// The last part of the link: /add/<question>. `weight` asks the height first when it is missing too.
export type EntryQuestion = (typeof entryQuestions)[number]

export const isEntryQuestion = (value: unknown): value is EntryQuestion => entryQuestions.some((question) => question === value)

export type EntryProps = {
  // After the save.
  onSaved: () => void
  // Back: nothing is saved.
  onBack: () => void
}

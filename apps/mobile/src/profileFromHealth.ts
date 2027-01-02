import type { HealthAdapter, HealthProfileDetail, HealthProfileDetails } from '@tothe100/platform-health'

/** What the health app has of the details that were asked for; the others are null. */
export type FoundInHealthApp = {
  details: HealthProfileDetails
  /** Read before the details: an answer on the card after a later erase is refused. */
  healthEraseCount: number
}

/** Details for Profile's card (docs/design/profile.md 10). It asks for no permission, and nothing is saved without a tap. */
export type ProfileFromHealth = {
  /**
   * Reads the details among `wanted` that weren't answered on this phone yet. Null: none of them, or not before the first full
   * download from the account. Rejects when the reading is held back or fails. Doesn't start once `isWanted` says no.
   */
  find: (wanted: readonly HealthProfileDetail[], isWanted: () => boolean) => Promise<FoundInHealthApp | null>
  /** "Don't save": only that the person answered. Rejects after an erase since the reading, and without the health agreement. */
  noteNotSaved: (detail: HealthProfileDetail, healthEraseCount: number) => Promise<void>
}

export type ProfileFromHealthDependencies = {
  /** Behind the account gate, the import floor and the health agreement, which is asked for last (healthImportFloor.ts). */
  readerFor: (isWanted: () => boolean) => Pick<HealthAdapter, 'readProfileDetails'>
  /** True without an account too. */
  hasFinishedFirstPull: () => Promise<boolean>
  readHealthEraseCount: () => Promise<number>
  readAnswered: () => Promise<readonly HealthProfileDetail[]>
  noteNotSaved: ProfileFromHealth['noteNotSaved']
}

export const createProfileFromHealth = ({ readerFor, hasFinishedFirstPull, readHealthEraseCount, readAnswered, noteNotSaved }: ProfileFromHealthDependencies): ProfileFromHealth => ({
  find: async (wanted, isWanted) => {
    // Before that, the card could ask about something the account has an answer to.
    if (!(await hasFinishedFirstPull())) return null
    const healthEraseCount = await readHealthEraseCount()
    const answered = await readAnswered()
    const asked = wanted.filter((detail) => !answered.includes(detail))
    if (asked.length === 0) return null
    const details = await readerFor(isWanted).readProfileDetails(asked)
    // What was read before an erase isn't shown after it.
    return (await readHealthEraseCount()) === healthEraseCount ? { details, healthEraseCount } : null
  },
  noteNotSaved,
})

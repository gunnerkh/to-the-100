import { isFirstFullPullDone } from './firstFullPull'
import { addAnswerChange } from './scoreChanges'
import type { SqlDatabase } from './types'

/** A live row with its answers as one text, and the first day they count on. */
type LiveAnswers = { id: string; countsFrom: string | null; answers: string }

/**
 * Runs `apply`, which stores what the server sent, and puts the answers that came, changed or went on the list past scores
 * follow (RF-243), from the earliest day each counted on. Not what the first full pull brings: the account had it already, and
 * its scores come with it (RF-113 2). A new time alone changes no score.
 */
export const noteAnswersFromServer = async (
  transaction: SqlDatabase,
  readLive: (db: SqlDatabase) => Promise<readonly LiveAnswers[]>,
  apply: () => Promise<void>,
): Promise<void> => {
  const before = new Map((await readLive(transaction)).map((row) => [row.id, row]))
  await apply()
  if (!(await isFirstFullPullDone(transaction))) return
  const after = new Map((await readLive(transaction)).map((row) => [row.id, row]))
  const now = new Date().toISOString()
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const was = before.get(id)
    const is = after.get(id)
    if (was?.answers === is?.answers && was?.countsFrom === is?.countsFrom) continue
    const [from] = [was?.countsFrom, is?.countsFrom].filter((day) => typeof day === 'string').sort()
    if (from !== undefined) await addAnswerChange(transaction, { kind: 'weeklyAnswered', day: from }, now)
  }
}

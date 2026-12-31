// Which reading took the place of the open one, so the page under it can send the screen reader's focus there (health-numbers
// 7.1). Record IDs only, never a value.
const successors = new Map<string, string>()

export const replacedReadings = {
  note: (id: string, by: string) => void successors.set(id, by),
  /** Once: the next return is another one. */
  take: (id: string): string | undefined => {
    const successor = successors.get(id)
    successors.delete(id)
    return successor
  },
}

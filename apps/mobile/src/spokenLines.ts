/** Lines of one row for the screen reader: a full stop between two lines, never a second one after a sentence. */
export const spokenLines = (lines: readonly (string | null | undefined)[]): string =>
  lines.filter(Boolean).reduce<string>((spoken, line) => {
    if (!spoken) return line ?? ''
    return `${spoken}${/[.。!?！？]$/.test(spoken) ? ' ' : '. '}${line}`
  }, '')

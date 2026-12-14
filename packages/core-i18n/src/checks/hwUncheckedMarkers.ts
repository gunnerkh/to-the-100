import ts from 'typescript'

// Test-only reader for `HW-UNCHECKED` comments in az.ts and ja.ts (never exported from the package, never shipped).
//
// How a comment maps to a key: the marker starts a comment line directly above a key, in that key's leading
// comments. Above a string key it marks that key; above a group (`focusDetail: {`) it marks every key inside it.
// A marker anywhere else (on the same line after a value, inside a string, after the last key of a group) is "stray":
// the check fails on it, so a marker can never be silently ignored.

export const hwUncheckedMarker = 'HW-UNCHECKED'

export type MarkerReading = {
  /** Every translation key in the file, as dotted paths ("focusDetail.alcoholCaution"). */
  leafKeys: string[]
  /** Keys with a marker above them (or above a group that holds them), sorted, each once. */
  markedKeys: string[]
  /** 1-based line numbers of markers that sit above no key. */
  strayMarkerLines: number[]
}

type Walk = { leafKeys: string[]; markedKeys: Set<string>; attributedMarkers: Set<number> }

const unwrap = (expression: ts.Expression): ts.Expression =>
  ts.isSatisfiesExpression(expression) || ts.isAsExpression(expression) || ts.isParenthesizedExpression(expression)
    ? unwrap(expression.expression)
    : expression

const nameOf = (name: ts.PropertyName, file: ts.SourceFile): string =>
  ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name) ? name.text : name.getText(file)

const markerPositionsIn = (text: string, from = 0, to = text.length): number[] => {
  const found: number[] = []
  for (let at = text.indexOf(hwUncheckedMarker, from); at !== -1 && at < to; at = text.indexOf(hwUncheckedMarker, at + 1)) {
    found.push(at)
  }
  return found
}

// The marker counts only when it starts a comment line (`// HW-UNCHECKED ...`, `/* HW-UNCHECKED`, ` * HW-UNCHECKED`).
// A mention later in a line ("these lines stay HW-UNCHECKED until ...") is prose, so it stays stray and fails the check.
const markerLinePattern = /^\s*(\/\/|\/\*+|\*)\s*HW-UNCHECKED\b/

const lineStartMarkersIn = (text: string, from: number, to: number): number[] => {
  const lines = text.slice(from, to).split('\n')
  const lineStarts = lines.map((_, index) => from + lines.slice(0, index).reduce((length, line) => length + line.length + 1, 0))
  return lines.flatMap((line, index) => (markerLinePattern.test(line) ? [(lineStarts[index] ?? from) + line.indexOf(hwUncheckedMarker)] : []))
}

const markersAbove = (property: ts.ObjectLiteralElementLike, text: string): number[] =>
  (ts.getLeadingCommentRanges(text, property.pos) ?? []).flatMap((range) => lineStartMarkersIn(text, range.pos, range.end))

const leavesUnder = (value: ts.Expression, path: string, file: ts.SourceFile): string[] => {
  const inner = unwrap(value)
  if (!ts.isObjectLiteralExpression(inner)) return [path]
  return inner.properties.flatMap((property) =>
    ts.isPropertyAssignment(property) ? leavesUnder(property.initializer, `${path}.${nameOf(property.name, file)}`, file) : [],
  )
}

const walkObject = (object: ts.ObjectLiteralExpression, prefix: string, file: ts.SourceFile, walk: Walk): void => {
  object.properties.forEach((property) => {
    if (!ts.isPropertyAssignment(property)) return
    const path = prefix ? `${prefix}.${nameOf(property.name, file)}` : nameOf(property.name, file)
    const markers = markersAbove(property, file.text)
    markers.forEach((position) => walk.attributedMarkers.add(position))
    if (markers.length > 0) leavesUnder(property.initializer, path, file).forEach((key) => walk.markedKeys.add(key))
    const value = unwrap(property.initializer)
    if (ts.isObjectLiteralExpression(value)) walkObject(value, path, file, walk)
    else walk.leafKeys.push(path)
  })
}

const exportedObjectsIn = (file: ts.SourceFile): ts.ObjectLiteralExpression[] =>
  file.statements.filter(ts.isVariableStatement).flatMap((statement) =>
    statement.declarationList.declarations.flatMap((declaration) => {
      const value = declaration.initializer && unwrap(declaration.initializer)
      return value && ts.isObjectLiteralExpression(value) ? [value] : []
    }),
  )

const lineOf = (file: ts.SourceFile, position: number): number => file.getLineAndCharacterOfPosition(position).line + 1

/** Reads one translation file's source (az.ts or ja.ts) and maps its `HW-UNCHECKED` comments to keys. */
export const readHwUncheckedMarkers = (source: string): MarkerReading => {
  const file = ts.createSourceFile('translations.ts', source, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS)
  const walk: Walk = { leafKeys: [], markedKeys: new Set(), attributedMarkers: new Set() }
  exportedObjectsIn(file).forEach((object) => walkObject(object, '', file, walk))
  const strayMarkerLines = markerPositionsIn(source)
    .filter((position) => !walk.attributedMarkers.has(position))
    .map((position) => lineOf(file, position))
  return { leafKeys: walk.leafKeys, markedKeys: [...walk.markedKeys].sort(), strayMarkerLines }
}

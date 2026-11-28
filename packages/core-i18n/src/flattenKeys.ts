import type { TranslationTree } from './types'

// Lists every leaf key in dot notation, for example ["app.name", "tabs.home"].
export const flattenKeys = (tree: TranslationTree, prefix = ''): string[] =>
  Object.entries(tree).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof value === 'string' ? [path] : flattenKeys(value, path)
  })

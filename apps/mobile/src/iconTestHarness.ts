// Test helper only: nothing in the app imports this file.
import Ionicons from '@expo/vector-icons/Ionicons'

// The icon font renders its glyph as text: the character for an Ionicons name.
export const glyph = (name: keyof typeof Ionicons.glyphMap): string => {
  const code = Ionicons.glyphMap[name]
  return typeof code === 'number' ? String.fromCodePoint(code) : code
}

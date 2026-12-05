import { hasJapaneseMatch } from './japanesePath'
import { hasLatinMatch } from './latinPath'

/**
 * The on-phone check for explicit self-harm language (need-help.md 4.1-4.4; architecture 7.5). Runs both paths on
 * every input, whatever the app language, and answers only true or false: never which row matched. No fuzzy matching,
 * no negation logic, no AI. Nothing is logged, stored or sent, in any build.
 */
export const hasSelfHarmLanguage = (text: string): boolean => hasLatinMatch(text) || hasJapaneseMatch(text)

import type { SupportedLanguage } from '@tothe100/core-i18n'
import { isSupportedLanguage } from '@tothe100/core-i18n'
import { languageChoiceKey, type WipeMarkerStore } from './sync/localDataWipe'

/** `null`: no choice was made, so the app follows the phone. It is stored as no key, never as the phone's language. */
export type LanguageChoice = SupportedLanguage | null

export type LanguageChoiceStore = WipeMarkerStore

const choiceOf = (stored: string | null): LanguageChoice => (stored !== null && isSupportedLanguage(stored) ? stored : null)

/** The stored choice, for the export. A value this build doesn't know reads as no choice. */
export const readLanguageChoice = async (store: Pick<LanguageChoiceStore, 'getItem'>): Promise<LanguageChoice> =>
  choiceOf(await store.getItem(languageChoiceKey))

export type LanguageSetting = {
  choice: () => LanguageChoice
  /** The language the app is in now. */
  language: () => SupportedLanguage
  /** Saves, then changes the app. Rejects when it could not be saved: nothing changes then (language-and-units.md, rule 10). */
  choose: (language: SupportedLanguage) => Promise<void>
  /** For every return to the app: without a choice it follows a change of the phone's language. It also reads a choice that could not be read. */
  refresh: () => Promise<void>
  /**
   * A wipe removed the key. The language stays until the app closes, so what the wipe still has to say ("Your account is
   * deleted.") is in the language the person reads.
   */
  forgetSaved: () => void
  /** A new setup began in the language that stayed after a wipe: saved again, or the next start would change it. */
  keep: () => Promise<void>
}

export type LanguageSettingDependencies = {
  store: Pick<LanguageChoiceStore, 'getItem' | 'setItem'>
  /** Reads without waiting, so the first frame is already in the right language. May throw. */
  readNow: (key: string) => string | null
  phoneLanguage: () => SupportedLanguage
  onLanguage: (language: SupportedLanguage) => void
}

export const createLanguageSetting = ({ store, readNow, phoneLanguage, onLanguage }: LanguageSettingDependencies): LanguageSetting => {
  let choice: LanguageChoice = null
  // False while secure storage could not be read.
  let isKnown = false
  let isSaved = true
  try {
    choice = choiceOf(readNow(languageChoiceKey))
    isKnown = true
  } catch {
    // The phone's language meanwhile; `refresh` reads it again.
  }
  const languageNow = (): SupportedLanguage => choice ?? phoneLanguage()
  let language = languageNow()
  // One write at a time, so the last choice is the one that stays.
  let lastWrite: Promise<void> = Promise.resolve()

  const apply = () => {
    const next = languageNow()
    if (next === language) return
    language = next
    onLanguage(next)
  }

  const inOrder = (write: () => Promise<void>): Promise<void> => {
    const work = lastWrite.then(write)
    lastWrite = work.catch(() => undefined)
    return work
  }

  return {
    choice: () => choice,
    language: () => language,
    choose: (next) =>
      inOrder(async () => {
        await store.setItem(languageChoiceKey, next)
        choice = next
        isKnown = true
        isSaved = true
        apply()
      }),
    refresh: async () => {
      if (!isKnown) {
        try {
          const stored = await readLanguageChoice(store)
          // A choice made while this read was running wins.
          if (!isKnown) choice = stored
          isKnown = true
        } catch {
          // Still not readable: the next return to the app tries again.
        }
      }
      apply()
    },
    forgetSaved: () => {
      isKnown = true
      isSaved = choice === null
    },
    keep: () =>
      inOrder(async () => {
        if (choice === null || isSaved) return
        await store.setItem(languageChoiceKey, choice)
        isSaved = true
      }),
  }
}

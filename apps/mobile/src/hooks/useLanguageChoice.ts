import type { SupportedLanguage, TranslationKey } from '@tothe100/core-i18n'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AccessibilityInfo } from 'react-native'
import type { LanguageSetting } from '../languageChoice'
import { newNotice, type Notice } from './useReadOnShow'

export type LanguageChoiceOptions = {
  setting: Pick<LanguageSetting, 'language' | 'choose'>
  // The screen's title: read in the new language after a change.
  titleKey: TranslationKey
  onSaved?: () => void
}

export type LanguageChoiceControl = {
  selected: SupportedLanguage
  // Set while the last choice couldn't be saved.
  failed: Notice | null
  choose: (language: SupportedLanguage) => void
  clearFailed: () => void
}

/** One tap saves the language and then changes the app; when it can't be saved, nothing changes (language-and-units.md 2). */
export const useLanguageChoice = ({ setting, titleKey, onSaved }: LanguageChoiceOptions): LanguageChoiceControl => {
  // Also renders again when the language changes.
  const { i18n } = useTranslation()
  const [failed, setFailed] = useState<Notice | null>(null)
  const isShown = useRef(true)
  // Only the answer to the last tap counts.
  const lastTap = useRef(0)
  useEffect(() => {
    isShown.current = true
    return () => {
      isShown.current = false
    }
  }, [])

  const save = async (language: SupportedLanguage) => {
    lastTap.current += 1
    const tap = lastTap.current
    const isLast = () => isShown.current && lastTap.current === tap
    const before = setting.language()
    try {
      await setting.choose(language)
    } catch {
      if (isLast()) setFailed(newNotice())
      return
    }
    if (!isLast()) return
    setFailed(null)
    // In the queue, so that it doesn't cut off the answer that was just tapped.
    if (language !== before) AccessibilityInfo.announceForAccessibilityWithOptions(i18n.getFixedT(language)(titleKey), { queue: true })
    onSaved?.()
  }

  return { selected: setting.language(), failed, choose: (language) => void save(language), clearFailed: () => setFailed(null) }
}
